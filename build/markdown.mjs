// Obsidian-flavored markdown -> HTML (wikilinks, embeds, callouts, tags, highlights,
// interactive code blocks). The resolver functions are injected by build.mjs.
import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';
import mark from 'markdown-it-mark';
import yaml from 'js-yaml';

export const INTERACTIVE = ['quiz', 'chart', 'calc', 'cards', 'timeline', 'compare'];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function slugifyHeading(s) {
  return String(s).trim().toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s+/g, '-');
}

const CALLOUT_ALIASES = {
  summary: 'abstract', tldr: 'abstract', hint: 'tip', important: 'tip', check: 'success', done: 'success',
  help: 'question', faq: 'question', caution: 'warning', attention: 'warning', fail: 'failure', missing: 'failure',
  error: 'danger', cite: 'quote',
};

/**
 * ctx = {
 *   resolve(target) -> note | null        // wikilink target (without #heading)
 *   resolveAsset(name) -> relUrl | null   // ![[image.png]]
 *   href(note, fromNote) -> string        // relative url to a note page
 *   embed(note, env) -> html              // render a note for transclusion
 *   tagHref(tag, fromNote) -> string
 * }
 */
export function createMarkdown(ctx) {
  const md = new MarkdownIt({ html: true, linkify: true, typographer: false, breaks: false });
  md.use(footnote).use(mark);

  // ---------- [[wikilinks]] and ![[embeds]] ----------
  md.inline.ruler.before('link', 'wikilink', (state, silent) => {
    const src = state.src;
    let pos = state.pos;
    const isEmbed = src.charCodeAt(pos) === 0x21 /* ! */;
    if (isEmbed) pos++;
    if (src.charCodeAt(pos) !== 0x5b || src.charCodeAt(pos + 1) !== 0x5b) return false;
    const end = src.indexOf(']]', pos + 2);
    if (end < 0) return false;
    const inner = src.slice(pos + 2, end);
    if (!inner || inner.includes('\n')) return false;
    if (!silent) {
      const tok = state.push(isEmbed ? 'wiki_embed' : 'wikilink', '', 0);
      tok.content = inner;
    }
    state.pos = end + 2;
    return true;
  });

  function parseTarget(inner) {
    // Inside tables Obsidian users escape the pipe as \|
    const raw = inner.replace(/\\\|/g, '|');
    const [targetPart, ...aliasParts] = raw.split('|');
    const alias = aliasParts.join('|').trim();
    const [name, heading] = targetPart.split('#');
    return { name: name.trim(), heading: (heading || '').trim(), alias };
  }

  md.renderer.rules.wikilink = (tokens, idx, _opts, env) => {
    const { name, heading, alias } = parseTarget(tokens[idx].content);
    if (!name && heading) return `<a class="internal" href="#${esc(slugifyHeading(heading))}">${esc(alias || heading)}</a>`;
    const note = ctx.resolve(name);
    const shown = note && note.title ? note.title : name.split('/').pop();
    const label = alias || shown + (heading ? ` › ${heading}` : '');
    if (!note) return `<span class="unresolved" title="아직 작성되지 않은 노트">${esc(label)}</span>`;
    env.links?.add(note.id);
    const hash = heading ? `#${encodeURIComponent(slugifyHeading(heading))}` : '';
    return `<a class="internal" data-note="${esc(note.id)}" href="${esc(ctx.href(note, env.note))}${hash}">${esc(label)}</a>`;
  };

  md.renderer.rules.wiki_embed = (tokens, idx, _opts, env) => {
    const { name, alias } = parseTarget(tokens[idx].content);
    if (/\.(png|jpe?g|gif|svg|webp|avif)$/i.test(name)) {
      const url = ctx.resolveAsset(name, env.note);
      if (!url) return `<span class="unresolved">${esc(name)}</span>`;
      const width = /^\d+$/.test(alias) ? ` width="${alias}"` : '';
      return `<img src="${esc(url)}" alt="${esc(/^\d+$/.test(alias) ? name : alias || name)}"${width} loading="lazy">`;
    }
    if (/\.pdf$/i.test(name)) {
      const url = ctx.resolveAsset(name, env.note);
      return url ? `<a class="file" href="${esc(url)}">📄 ${esc(name)}</a>` : `<span class="unresolved">${esc(name)}</span>`;
    }
    const note = ctx.resolve(name);
    if (!note) return `<span class="unresolved">${esc(name)}</span>`;
    env.links?.add(note.id);
    return ctx.embed(note, env);
  };

  // ---------- #tags ----------
  md.inline.ruler.after('wikilink', 'hashtag', (state, silent) => {
    const src = state.src;
    const pos = state.pos;
    if (src.charCodeAt(pos) !== 0x23) return false;
    if (pos > 0 && !/\s|\(/.test(src[pos - 1])) return false;
    const m = /^#([\p{L}\p{N}_\-/]+)/u.exec(src.slice(pos));
    if (!m || /^\d+$/.test(m[1])) return false;
    if (!silent) {
      const tok = state.push('hashtag', '', 0);
      tok.content = m[1];
    }
    state.pos += m[0].length;
    return true;
  });
  md.renderer.rules.hashtag = (tokens, idx, _o, env) => {
    const t = tokens[idx].content;
    env.tags?.add(t);
    return `<a class="tag" href="${esc(ctx.tagHref(t, env.note))}">#${esc(t)}</a>`;
  };

  // ---------- heading ids + toc ----------
  md.core.ruler.push('heading_ids', (state) => {
    const seen = new Map();
    const toks = state.tokens;
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].type !== 'heading_open') continue;
      const inline = toks[i + 1];
      const text = inline.children.filter((c) => c.type === 'text' || c.type === 'code_inline').map((c) => c.content).join('')
        || inline.content.replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, '$2');
      let id = slugifyHeading(text) || 'section';
      const n = seen.get(id) || 0;
      seen.set(id, n + 1);
      if (n) id += `-${n}`;
      toks[i].attrSet('id', id);
      const level = Number(toks[i].tag.slice(1));
      if (state.env.toc && level >= 2 && level <= 3 && !state.env.embedDepth) state.env.toc.push({ level, id, text });
    }
  });

  // ---------- callouts: > [!type]+/- title ----------
  md.core.ruler.push('callouts', (state) => {
    const toks = state.tokens;
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].type !== 'blockquote_open') continue;
      if (toks[i + 1]?.type !== 'paragraph_open') continue;
      const inline = toks[i + 2];
      const m = /^\[!([\w-]+)\]([+-]?)[ \t]*([^\n]*)/.exec(inline.content);
      if (!m) continue;
      let type = m[1].toLowerCase();
      type = CALLOUT_ALIASES[type] || type;
      toks[i].meta = { callout: type, fold: m[2], title: m[3] || m[1].charAt(0).toUpperCase() + m[1].slice(1) };
      // strip the first line from the inline children
      const kids = inline.children;
      const br = kids.findIndex((k) => k.type === 'softbreak' || k.type === 'hardbreak');
      inline.children = br >= 0 ? kids.slice(br + 1) : [];
      inline.content = inline.content.split('\n').slice(1).join('\n');
      // find the matching close
      let depth = 0;
      for (let j = i; j < toks.length; j++) {
        if (toks[j].type === 'blockquote_open') depth++;
        if (toks[j].type === 'blockquote_close' && --depth === 0) { toks[j].meta = { callout: type, fold: m[2] }; break; }
      }
    }
  });
  const defaultBqOpen = (t, i, o, e, s) => s.renderToken(t, i, o);
  md.renderer.rules.blockquote_open = (tokens, idx, opts, env, self) => {
    const meta = tokens[idx].meta;
    if (!meta?.callout) return defaultBqOpen(tokens, idx, opts, env, self);
    const title = md.renderInline(meta.title, env);
    if (meta.fold) {
      return `<details class="callout" data-callout="${esc(meta.callout)}"${meta.fold === '+' ? ' open' : ''}><summary class="callout-title"><span class="callout-icon"></span>${title}</summary><div class="callout-body">`;
    }
    return `<div class="callout" data-callout="${esc(meta.callout)}"><div class="callout-title"><span class="callout-icon"></span>${title}</div><div class="callout-body">`;
  };
  md.renderer.rules.blockquote_close = (tokens, idx, opts, env, self) => {
    const meta = tokens[idx].meta;
    if (!meta?.callout) return self.renderToken(tokens, idx, opts);
    return meta.fold ? '</div></details>' : '</div></div>';
  };

  // ---------- fenced blocks: interactive widgets + mermaid ----------
  const defaultFence = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens, idx, opts, env, self) => {
    const tok = tokens[idx];
    const lang = tok.info.trim().split(/\s+/)[0].toLowerCase();
    if (lang === 'mermaid') {
      env.needsMermaid = true;
      return `<div class="mermaid-wrap"><pre class="mermaid">${esc(tok.content)}</pre></div>`;
    }
    if (INTERACTIVE.includes(lang)) {
      try {
        const spec = yaml.load(tok.content);
        // Allow wikilinks / inline markdown inside string values of the spec
        const rendered = renderSpecStrings(spec, (s) => md.renderInline(s, env));
        return `<div class="ix" data-ix="${lang}"><script type="application/json">${JSON.stringify(rendered).replace(/</g, '\\u003c')}</script><noscript><pre>${esc(tok.content)}</pre></noscript></div>`;
      } catch (e) {
        env.errors?.push(`${lang} 블록 YAML 오류: ${e.message.split('\n')[0]}`);
        return `<div class="callout" data-callout="danger"><div class="callout-title"><span class="callout-icon"></span>${lang} 블록을 해석할 수 없습니다</div><div class="callout-body"><pre>${esc(e.message)}</pre></div></div>`;
      }
    }
    return defaultFence(tokens, idx, opts, env, self);
  };

  // External links open in new tab
  md.renderer.rules.link_open = (tokens, idx, opts, _env, self) => {
    const href = tokens[idx].attrGet('href') || '';
    if (/^https?:/i.test(href)) { tokens[idx].attrSet('target', '_blank'); tokens[idx].attrSet('rel', 'noopener'); tokens[idx].attrJoin('class', 'external'); }
    return self.renderToken(tokens, idx, opts);
  };

  return md;
}

// Fields whose string values are rendered as inline markdown (so [[links]], **bold** work)
const RICH_KEYS = new Set(['q', 'question', 'explain', 'explanation', 'front', 'back', 'title', 'body', 'note', 'label', 'options', 'source', 'caption', 'rows', 'columns', 'desc']);
function renderSpecStrings(v, render, key = '') {
  if (Array.isArray(v)) return v.map((x) => renderSpecStrings(x, render, key));
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = renderSpecStrings(x, render, k);
    return out;
  }
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'string' && RICH_KEYS.has(key)) return render(v);
  return v;
}
