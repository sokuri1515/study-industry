// Build the interactive study site from the Obsidian vault.
//   node build/build.mjs          -> writes dist/
//   node build/build.mjs --check  -> validates only (broken links, YAML errors), exit 1 on errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { createMarkdown, esc } from './markdown.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
const CHECK = process.argv.includes('--check');
const CONTENT = path.resolve(ROOT, process.env.CONTENT_DIR || config.contentDir);
const OUT = path.resolve(ROOT, config.outDir);
const F = config.folders;
const warnings = [];
const errors = [];

// ---------------------------------------------------------------- collect files
// CONTENT is the Obsidian vault root (here: ./vault mirrors the Mac vault layout;
// on the Mac: CONTENT_DIR="$HOME/Documents/Obsidian Vault").
// Only notes under `include` are published, plus notes they link to (sources, related, [[links]])
// so source notes in 00_Inbox etc. come along without publishing the whole vault.
function walk(dir, rel = '') {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith('.') || config.exclude.includes(ent.name) || ent.name === 'node_modules') continue;
    const r = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) out.push(...walk(path.join(dir, ent.name), r));
    else out.push(r.normalize('NFC'));
  }
  return out;
}
const files = walk(CONTENT);
const mdAll = files.filter((f) => f.endsWith('.md'));
const assetFiles = files.filter((f) => !f.endsWith('.md'));
const INCLUDE = (process.env.INCLUDE ? process.env.INCLUDE.split(',') : config.include || ['']).map((p) => p.normalize('NFC').replace(/\/$/, ''));
const inScope = (rel) => INCLUDE.some((p) => !p || rel.startsWith(p + '/'));
const excludedByPath = (rel) => (config.excludePaths || []).some((p) => rel.startsWith(p));
const mdByKey = new Map();
for (const f of mdAll) {
  const id = f.replace(/\.md$/, '').toLowerCase();
  if (!mdByKey.has(id)) mdByKey.set(id, f);
  const b = path.posix.basename(id);
  if (!mdByKey.has(b)) mdByKey.set(b, f);
}

const slug = (s) => s.normalize('NFC').trim().replace(/[\s/\\?%*:|"<>#]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const toDate = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d ? String(d) : '');
const TYPE_KIND = { book: 'book', chapter: 'chapter', term: 'term', company: 'company', source: 'source' };

// ---------------------------------------------------------------- notes
const notes = [];
const loaded = new Set();
function load(rel, pulled) {
  if (loaded.has(rel)) return null;
  loaded.add(rel);
  if (excludedByPath(rel)) return null;
  const raw = fs.readFileSync(path.join(CONTENT, rel), 'utf8');
  let parsed;
  try { parsed = matter(raw); } catch (e) { errors.push(`${rel}: frontmatter 오류 ${e.message}`); return null; }
  const fm = parsed.data || {};
  if (fm.publish === false) return null;
  const parts = rel.split('/');
  const base = parts[parts.length - 1].replace(/\.md$/, '');
  const stat = fs.statSync(path.join(CONTENT, rel));
  const note = {
    id: rel.replace(/\.md$/, ''), rel, base, fm, body: parsed.content, pulled,
    title: fm.title || base.replace(/^\d+[\s._-]+/, ''),
    tags: [].concat(fm.tags || []).map(String).map((t) => t.replace(/^#/, '')),
    aliases: [].concat(fm.aliases || []).map(String),
    updated: toDate(fm.updated || fm.date_modified || fm.date_created || fm.created) || stat.mtime.toISOString().slice(0, 10),
    kind: TYPE_KIND[fm.type] || (parts[0] === F.inbox ? 'inbox' : pulled ? 'source' : 'note'),
  };
  if (note.kind === 'book' || note.kind === 'chapter') note.book = String(fm.industry || parts[parts.length - 2] || base);
  notes.push(note);
  return note;
}
function linkTargets(n) {
  const strs = [n.body, ...[].concat(n.fm.sources || [], n.fm.related || []).map(String)].join('\n');
  return [...strs.matchAll(/!?\[\[([^\]]+)\]\]/g)].map((m) => m[1].replace(/\\\|/g, '|').split('|')[0].split('#')[0].trim()).filter(Boolean);
}
mdAll.filter(inScope).forEach((f) => load(f, false));
for (let depth = 0, frontier = [...notes]; depth < (config.pullLinkedDepth ?? 1) && frontier.length; depth++) {
  const next = [];
  for (const n of frontier) for (const t of linkTargets(n)) {
    const f = mdByKey.get(t.normalize('NFC').toLowerCase()) || mdByKey.get(t.normalize('NFC').toLowerCase().replace(/\.md$/, ''));
    if (f) { const m = load(f, true); if (m) next.push(m); }
  }
  frontier = next;
}

// URLs (all relative to site root, flat .html files so it works on any static host / file://)
const usedPaths = new Set();
function uniquePath(p) {
  let out = p, i = 2;
  while (usedPaths.has(out)) out = p.replace(/\.html$/, `-${i++}.html`);
  usedPaths.add(out);
  return out;
}
for (const n of notes) {
  if (n.kind === 'book') n.path = uniquePath(`b/${slug(n.book)}/index.html`);
  else if (n.kind === 'chapter') n.path = uniquePath(`b/${slug(n.book)}/${slug(n.base)}.html`);
  else if (n.kind === 'term') n.path = uniquePath(`g/${slug(n.base)}.html`);
  else if (n.kind === 'company') n.path = uniquePath(`c/${slug(n.base)}.html`);
  else n.path = uniquePath(`n/${slug(n.base)}.html`);
}

// Books
const books = new Map();
for (const n of notes) {
  if (n.kind !== 'book' && n.kind !== 'chapter') continue;
  if (!books.has(n.book)) books.set(n.book, { name: n.book, index: null, chapters: [] });
  const b = books.get(n.book);
  if (n.kind === 'book') b.index = n; else b.chapters.push(n);
}
for (const b of books.values()) {
  if (!b.index) {
    // synthesize a cover page
    const n = { id: `_books/${b.name}/_index`, base: b.name, fm: {}, body: '', title: b.name, tags: [], aliases: [], kind: 'book', book: b.name, updated: '', path: uniquePath(`b/${slug(b.name)}/index.html`) };
    notes.push(n); b.index = n;
  }
  b.chapters.sort((a, c) => (a.fm.order ?? 999) - (c.fm.order ?? 999) || a.base.localeCompare(c.base, 'ko'));
  b.chapters.forEach((c, i) => { c.chapterNo = i + 1; c.bookRef = b; });
  b.index.bookRef = b;
  b.title = b.index.fm.title || b.name;
  b.order = b.index.fm.order ?? 999;
}
const bookList = [...books.values()].sort((a, c) => a.order - c.order || a.title.localeCompare(c.title, 'ko'));

// Lookup tables (Obsidian resolves by basename, alias, or full path)
const byKey = new Map();
const addKey = (k, n) => { k = k.normalize('NFC').toLowerCase(); if (!byKey.has(k)) byKey.set(k, n); };
for (const n of notes) { addKey(n.id, n); addKey(n.base, n); addKey(n.title, n); n.aliases.forEach((a) => addKey(a, n)); }
const assetsByName = new Map(assetFiles.map((f) => [path.basename(f).normalize('NFC').toLowerCase(), f]));
const usedAssets = new Set();

// ---------------------------------------------------------------- render
function rel(fromPath, toPath) {
  const fromDir = path.posix.dirname(fromPath || 'index.html');
  let r = path.posix.relative(fromDir, toPath);
  if (!r) r = path.posix.basename(toPath);
  return encodeURI(r);
}
const currentPage = { path: 'index.html' };
const md = createMarkdown({
  resolve: (name) => byKey.get(name.normalize('NFC').toLowerCase()) || byKey.get(name.normalize('NFC').toLowerCase().replace(/\.md$/, '')) || null,
  resolveAsset: (name) => {
    const f = assetsByName.get(path.basename(name).normalize('NFC').toLowerCase());
    if (f) usedAssets.add(f);
    return f ? rel(currentPage.path, `files/${f}`) : null;
  },
  href: (note) => rel(currentPage.path, note.path),
  tagHref: (tag) => `${rel(currentPage.path, 'tags.html')}#${encodeURIComponent(tag)}`,
  embed: (note, env) => {
    if ((env.embedDepth || 0) >= 2 || env.embedStack?.includes(note.id)) return `<a class="internal" href="${rel(currentPage.path, note.path)}">${esc(note.title)}</a>`;
    const sub = { ...env, embedDepth: (env.embedDepth || 0) + 1, embedStack: [...(env.embedStack || []), note.id], toc: null };
    return `<div class="embed"><div class="embed-head"><a class="internal" data-note="${esc(note.id)}" href="${rel(currentPage.path, note.path)}">${esc(note.title)}</a></div>${md.render(note.body, sub)}</div>`;
  },
});

function plain(s) {
  return s.replace(/```[\s\S]*?```/g, ' ').replace(/^---[\s\S]*?---/, '')
    .replace(/!\[\[[^\]]*\]\]/g, '').replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, '$2')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^>\s*\[![^\]]+\][+-]?/gm, '').replace(/[#>*_`=|~-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

for (const n of notes) {
  currentPage.path = n.path;
  const env = { note: n, links: new Set(), tags: new Set(), toc: [], errors: [] };
  let ti = 0;
  n.html = md.render(n.body, env).replace(/<li>\[( |x|X)\]\s?/g, (_m, c) => `<li class="task"><input type="checkbox" data-task="${ti++}"${c.trim() ? ' checked' : ''}> `);
  n.links = env.links; n.toc = env.toc; n.needsMermaid = env.needsMermaid;
  env.tags.forEach((t) => n.tags.includes(t) || n.tags.push(t));
  env.errors.forEach((e) => errors.push(`${n.rel}: ${e}`));
  n.text = plain(n.body);
  n.excerpt = n.fm.summary || n.text.slice(0, 180);
  n.minutes = Math.max(1, Math.round(n.text.length / 500));
  // unresolved links -> warnings
  for (const m of n.body.matchAll(/!?\[\[([^\]]+)\]\]/g)) {
    const name = m[1].replace(/\\\|/g, '|').split('|')[0].split('#')[0].trim();
    if (!name || /\.\w{2,4}$/.test(name) && assetsByName.has(path.basename(name).toLowerCase())) continue;
    if (!byKey.has(name.normalize('NFC').toLowerCase())) warnings.push(`${n.rel}: 미작성 링크 [[${name}]]`);
  }
}
const byId = new Map(notes.map((n) => [n.id, n]));
for (const n of notes) n.backlinks = [];
for (const n of notes) for (const id of n.links) if (id !== n.id) byId.get(id)?.backlinks.push(n);

if (CHECK) {
  warnings.forEach((w) => console.log('  ⚠️ ', w));
  errors.forEach((e) => console.log('  ❌', e));
  console.log(`\n${notes.length}개 노트, 책 ${bookList.length}권, 경고 ${warnings.length}, 오류 ${errors.length}`);
  process.exit(errors.length ? 1 : 0);
}

// ---------------------------------------------------------------- templates
const KIND_LABEL = { book: '책', chapter: '챕터', term: '용어', company: '기업', source: '자료', inbox: 'Inbox', note: '노트' };
const STATUS_LABEL = { seed: '🌱 씨앗', growing: '🌿 성장중', evergreen: '🌳 완성' };

function layout({ page, title, body, sidebar = '', toc = '', mermaid = false, bodyClass = '' }) {
  const r = (p) => rel(page, p);
  return `<!DOCTYPE html>
<html lang="ko" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${esc(config.title)}</title>
<meta name="site-root" content="${r('index.html').replace(/index\.html$/, '')}">
<meta name="page-path" content="${esc(page)}">
<link rel="preconnect" href="https://cdn.jsdelivr.net">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="${r('assets/style.css')}">
<script>try{var t=JSON.parse(localStorage.getItem('si:theme'));if(t)document.documentElement.dataset.theme=t;else if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark'}catch(e){}</script>
</head>
<body class="${bodyClass}">
<div id="progress"></div>
<header class="topbar">
  <button class="icon-btn" id="menu-btn" aria-label="메뉴">☰</button>
  <a class="brand" href="${r('index.html')}">📚 ${esc(config.title)}</a>
  <nav class="topnav">
    <a href="${r('index.html')}">서재</a>
    <a href="${r('glossary.html')}">용어집</a>
    <a href="${r('companies.html')}">기업</a>
    <a href="${r('graph.html')}">지식 그래프</a>
  </nav>
  <button class="search-trigger" id="search-btn"><span>🔍 검색</span><kbd>/</kbd></button>
  <button class="icon-btn" id="theme-btn" aria-label="테마 전환">◐</button>
</header>
<div class="shell">
  ${sidebar ? `<aside class="sidebar" id="sidebar">${sidebar}</aside>` : ''}
  <main class="main">${body}</main>
  ${toc ? `<aside class="toc" id="toc">${toc}</aside>` : ''}
</div>
<div class="search-modal" id="search-modal" hidden>
  <div class="search-box">
    <input id="search-input" placeholder="노트, 용어, 기업 검색…" autocomplete="off">
    <div id="search-results"></div>
    <div class="search-hint">↑↓ 이동 · Enter 열기 · Esc 닫기</div>
  </div>
</div>
<div class="popover" id="popover" hidden></div>
${mermaid ? `<script type="module">import m from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';const dark=document.documentElement.dataset.theme==='dark';m.initialize({startOnLoad:true,theme:dark?'dark':'neutral',fontFamily:'Pretendard Variable, sans-serif'});</script>` : ''}
<script src="${r('assets/index.js')}"></script>
<script src="${r('assets/app.js')}"></script>
</body>
</html>`;
}

function bookSidebar(book, current) {
  const r = (p) => rel(current.path, p);
  const items = book.chapters.map((c) => `<li><a class="chap${c === current ? ' active' : ''}" data-read-key="${esc(c.path)}" href="${r(c.path)}"><span class="chap-no">${c.chapterNo}</span><span class="chap-title">${esc(c.title)}</span><span class="chap-check">✓</span></a></li>`).join('');
  return `<div class="side-book">
    <a class="side-cover" href="${r(book.index.path)}" style="--accent:${esc(book.index.fm.color || '#4f46e5')}">
      <span class="side-emoji">${esc(book.index.fm.icon || '📘')}</span>
      <span><strong>${esc(book.title)}</strong><small class="book-progress-label" data-book="${esc(book.index.path)}" data-chapters="${esc(JSON.stringify(book.chapters.map((c) => c.path)))}"></small></span>
    </a>
    <div class="progress-track"><div class="progress-fill" data-book-fill="${esc(book.index.path)}"></div></div>
    <ol class="chapters">${items}</ol>
  </div>`;
}

function tocHtml(toc) {
  if (toc.length < 2) return '';
  return `<div class="toc-inner"><div class="toc-title">이 페이지에서</div><ul>${toc.map((t) => `<li class="lv${t.level}"><a href="#${encodeURIComponent(t.id)}">${esc(t.text)}</a></li>`).join('')}</ul></div>`;
}

function metaLine(n) {
  const bits = [];
  bits.push(`<span class="kind kind-${n.kind}">${KIND_LABEL[n.kind]}</span>`);
  if (n.fm.status && STATUS_LABEL[n.fm.status]) bits.push(`<span class="status">${STATUS_LABEL[n.fm.status]}</span>`);
  if (n.updated) bits.push(`<span>업데이트 ${esc(n.updated)}</span>`);
  if (n.kind === 'chapter') bits.push(`<span>약 ${n.minutes}분</span>`);
  return `<div class="meta">${bits.join('<span class="dot">·</span>')}</div>`;
}

function tagsHtml(n) {
  if (!n.tags.length) return '';
  return `<div class="tags">${n.tags.map((t) => `<a class="tag" href="${rel(n.path, 'tags.html')}#${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div>`;
}

function sourcesHtml(n) {
  const src = [].concat(n.fm.sources || n.fm.source || []);
  if (!src.length) return '';
  const items = src.map((s) => {
    const str = String(s);
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(str);
    if (m) return `<li><a class="external" target="_blank" rel="noopener" href="${esc(m[2])}">${esc(m[1])}</a></li>`;
    if (/^https?:/.test(str)) return `<li><a class="external" target="_blank" rel="noopener" href="${esc(str)}">${esc(str)}</a></li>`;
    return `<li>${md.renderInline(str, { note: n })}</li>`;
  }).join('');
  return `<section class="sources"><h2>출처</h2><ul>${items}</ul></section>`;
}

function backlinksHtml(n) {
  const bl = n.backlinks.filter((b, i, a) => a.indexOf(b) === i);
  if (!bl.length) return '';
  return `<section class="backlinks"><h2>🔗 이 노트를 언급한 곳 <small>${bl.length}</small></h2><div class="bl-grid">${bl.map((b) => `<a class="bl-card internal" data-note="${esc(b.id)}" href="${rel(n.path, b.path)}"><span class="kind kind-${b.kind}">${KIND_LABEL[b.kind]}</span><strong>${esc(b.title)}</strong><small>${esc(b.excerpt.slice(0, 80))}</small></a>`).join('')}</div></section>`;
}

function renderNotePage(n) {
  currentPage.path = n.path;
  const book = n.bookRef;
  let header = '', footer = '';
  if (n.kind === 'chapter') {
    const i = book.chapters.indexOf(n);
    const prev = book.chapters[i - 1], next = book.chapters[i + 1];
    header = `<div class="eyebrow"><a href="${rel(n.path, book.index.path)}">${esc(book.title)}</a> · Chapter ${n.chapterNo}</div>`;
    footer = `<div class="chapter-end" id="chapter-end" data-read-key="${esc(n.path)}">
      <button class="done-btn" id="done-btn">✓ 이 챕터 다 읽었어요</button>
    </div>
    <nav class="pager">
      ${prev ? `<a class="prev" href="${rel(n.path, prev.path)}"><small>← 이전</small><strong>${esc(prev.title)}</strong></a>` : '<span></span>'}
      ${next ? `<a class="next" href="${rel(n.path, next.path)}"><small>다음 →</small><strong>${esc(next.title)}</strong></a>` : `<a class="next" href="${rel(n.path, book.index.path)}"><small>완독 🎉</small><strong>책 표지로</strong></a>`}
    </nav>`;
  }
  const body = `<article class="note note-${n.kind}">
    ${header}
    <h1 class="title">${esc(n.title)}</h1>
    ${n.fm.subtitle ? `<p class="subtitle">${esc(n.fm.subtitle)}</p>` : ''}
    ${metaLine(n)}
    ${tagsHtml(n)}
    <div class="content">${n.html}</div>
    ${sourcesHtml(n)}
    ${footer}
    ${backlinksHtml(n)}
    <div class="obsidian-path" title="Obsidian 볼트 내 경로">🗂 ${esc(n.rel)}</div>
  </article>`;
  return layout({ page: n.path, title: n.title, body, sidebar: book ? bookSidebar(book, n) : '', toc: tocHtml(n.toc), mermaid: n.needsMermaid, bodyClass: n.kind === 'chapter' ? 'is-chapter' : '' });
}

function renderBookPage(book) {
  const n = book.index;
  currentPage.path = n.path;
  const accent = n.fm.color || '#4f46e5';
  const total = book.chapters.reduce((s, c) => s + c.minutes, 0);
  const chapters = book.chapters.map((c) => `<a class="toc-card" data-read-key="${esc(c.path)}" href="${rel(n.path, c.path)}">
      <span class="toc-no">${String(c.chapterNo).padStart(2, '0')}</span>
      <span class="toc-body"><strong>${esc(c.title)}</strong><small>${esc(c.fm.summary || c.excerpt.slice(0, 90))}</small></span>
      <span class="toc-meta">${c.minutes}분<span class="chap-check">✓</span></span>
    </a>`).join('');
  const first = book.chapters[0];
  const body = `<section class="book-hero" style="--accent:${esc(accent)}">
      <div class="book-cover-lg"><span>${esc(n.fm.icon || '📘')}</span></div>
      <div>
        <div class="eyebrow">산업 스터디북</div>
        <h1 class="title">${esc(book.title)}</h1>
        ${n.fm.subtitle ? `<p class="subtitle">${esc(n.fm.subtitle)}</p>` : ''}
        <div class="meta"><span>${book.chapters.length}개 챕터</span><span class="dot">·</span><span>약 ${total}분</span>${n.updated ? `<span class="dot">·</span><span>업데이트 ${esc(n.updated)}</span>` : ''}</div>
        <div class="progress-track lg"><div class="progress-fill" data-book-fill="${esc(n.path)}"></div></div>
        <div class="hero-actions">
          ${first ? `<a class="btn primary" id="continue-btn" data-chapters="${esc(JSON.stringify(book.chapters.map((c) => c.path)))}" data-base="${esc(rel(n.path, 'index.html').replace(/index\.html$/, ''))}" href="${rel(n.path, first.path)}">읽기 시작</a>` : ''}
          <small class="book-progress-label" data-book="${esc(n.path)}" data-chapters="${esc(JSON.stringify(book.chapters.map((c) => c.path)))}"></small>
        </div>
      </div>
    </section>
    <div class="content intro">${n.html}</div>
    <h2 class="section-h">목차</h2>
    <div class="toc-cards">${chapters || '<p class="muted">아직 챕터가 없습니다. Obsidian에서 이 폴더에 노트를 추가하세요.</p>'}</div>
    ${backlinksHtml(n)}`;
  return layout({ page: n.path, title: book.title, body, sidebar: bookSidebar(book, n) });
}

function listCards(list, from) {
  return list.map((n) => `<a class="note-card internal" data-note="${esc(n.id)}" href="${rel(from, n.path)}"><strong>${esc(n.title)}</strong><small>${esc(n.excerpt.slice(0, 110))}</small>${n.tags.length ? `<span class="mini-tags">${n.tags.slice(0, 3).map((t) => '#' + esc(t)).join(' ')}</span>` : ''}</a>`).join('');
}

function renderHome() {
  const page = 'index.html';
  const covers = bookList.map((b) => {
    const n = b.index;
    return `<a class="book-card" href="${rel(page, n.path)}" style="--accent:${esc(n.fm.color || '#4f46e5')}">
      <div class="book-spine"><span class="book-emoji">${esc(n.fm.icon || '📘')}</span><span class="book-name">${esc(n.fm.short || b.title)}</span></div>
      <div class="book-info">
        <strong>${esc(b.title)}</strong>
        <small>${esc(n.fm.subtitle || n.excerpt.slice(0, 60))}</small>
        <div class="progress-track"><div class="progress-fill" data-book-fill="${esc(n.path)}"></div></div>
        <small class="book-progress-label" data-book="${esc(n.path)}" data-chapters="${esc(JSON.stringify(b.chapters.map((c) => c.path)))}"></small>
      </div>
    </a>`;
  }).join('');
  const recent = notes.filter((n) => n.kind !== 'book' && n.kind !== 'source' && n.kind !== 'inbox' && n.body).sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 8);
  const inbox = notes.filter((n) => n.kind === 'inbox' || n.kind === 'source').sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 12);
  const counts = { term: notes.filter((n) => n.kind === 'term').length, company: notes.filter((n) => n.kind === 'company').length };
  const body = `<section class="home-hero">
      <h1>${esc(config.title)}</h1>
      <p>${esc(config.subtitle)}</p>
      <div class="stats"><span><b>${bookList.length}</b> 산업</span><span><b>${bookList.reduce((s, b) => s + b.chapters.length, 0)}</b> 챕터</span><span><b>${counts.term}</b> 용어</span><span><b>${counts.company}</b> 기업</span></div>
    </section>
    <div class="continue-banner" id="continue-banner" hidden></div>
    <h2 class="section-h">서재</h2>
    <div class="shelf">${covers || '<p class="muted">vault/01_산업/ 아래에 산업 폴더를 만들면 책이 생깁니다.</p>'}</div>
    <div class="home-cols">
      <section><h2 class="section-h">최근 업데이트</h2><div class="note-list">${listCards(recent, page)}</div></section>
      ${inbox.length ? `<section><h2 class="section-h">📎 리서치 자료 <small class="muted">원문 요약 노트</small></h2><div class="note-list">${listCards(inbox, page)}</div></section>` : ''}
    </div>`;
  return layout({ page, title: '서재', body, bodyClass: 'home' });
}

function renderIndex(page, title, kind, desc) {
  const list = notes.filter((n) => n.kind === kind).sort((a, b) => a.title.localeCompare(b.title, 'ko'));
  const initial = (s) => {
    const c = s.charCodeAt(0);
    if (c >= 0xac00 && c <= 0xd7a3) return 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((c - 0xac00) / 588)].replace(/[ㄲ]/, 'ㄱ').replace('ㄸ', 'ㄷ').replace('ㅃ', 'ㅂ').replace('ㅆ', 'ㅅ').replace('ㅉ', 'ㅈ');
    return /[a-z]/i.test(s[0]) ? s[0].toUpperCase() : '#';
  };
  const groups = new Map();
  for (const n of list) { const k = initial(n.title); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n); }
  const body = `<h1 class="title">${title}</h1><p class="subtitle">${desc}</p>
    <input class="filter" id="filter" placeholder="필터…">
    ${[...groups].map(([k, ns]) => `<section class="group" data-group><h2 class="group-h">${k}</h2><div class="note-list grid">${listCards(ns, page)}</div></section>`).join('') || '<p class="muted">아직 없습니다.</p>'}`;
  return layout({ page, title, body });
}

function renderTags() {
  const page = 'tags.html';
  const body = `<h1 class="title">태그</h1><div id="tag-cloud" class="tags"></div><div id="tag-results" class="note-list grid"></div>`;
  return layout({ page, title: '태그', body, bodyClass: 'tags-page' });
}

function renderGraph() {
  const page = 'graph.html';
  const body = `<h1 class="title">지식 그래프</h1><p class="subtitle">노트 간 [[링크]] 연결. 노드를 클릭하면 이동, 드래그로 이동, 휠로 확대합니다.</p>
    <div class="graph-legend"><span class="lg-book">책</span><span class="lg-chapter">챕터</span><span class="lg-term">용어</span><span class="lg-company">기업</span><span class="lg-note">기타</span></div>
    <canvas id="graph" class="graph-canvas"></canvas>`;
  return layout({ page, title: '지식 그래프', body, bodyClass: 'graph-page' });
}

// ---------------------------------------------------------------- write
fs.rmSync(OUT, { recursive: true, force: true });
const write = (p, s) => { const f = path.join(OUT, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

for (const n of notes) {
  if (n.kind === 'book') write(n.path, renderBookPage(n.bookRef));
  else write(n.path, renderNotePage(n));
}
write('index.html', renderHome());
write('glossary.html', renderIndex('glossary.html', '용어집', 'term', '본문의 밑줄 친 용어에 마우스를 올리면 정의가 미리 보입니다.'));
write('companies.html', renderIndex('companies.html', '기업', 'company', '산업 노트에서 언급된 기업들.'));
write('tags.html', renderTags());
write('graph.html', renderGraph());

const index = notes.map((n) => ({
  id: n.id, t: n.title, p: n.path, k: n.kind, b: n.bookRef?.title || '', tags: n.tags, a: n.aliases,
  e: n.excerpt.slice(0, 220), x: n.text.slice(0, 4000), l: [...n.links],
}));
write('assets/index.js', `window.__SI_INDEX__=${JSON.stringify(index)};`);
for (const f of ['style.css', 'app.js']) fs.copyFileSync(path.join(ROOT, 'site', f), path.join(OUT, 'assets', f));
for (const f of usedAssets) { const dst = path.join(OUT, 'files', f); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(path.join(CONTENT, f), dst); }
write('.nojekyll', '');

warnings.forEach((w) => console.log('  ⚠️ ', w));
errors.forEach((e) => console.log('  ❌', e));
console.log(`✅ ${notes.length}개 노트 → ${path.relative(ROOT, OUT)}/ (책 ${bookList.length}권, 경고 ${warnings.length}, 오류 ${errors.length})`);
