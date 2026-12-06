/* Study site client: theme, progress, search, popovers, reading tracking, interactive blocks, graph. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ROOT = (document.querySelector('meta[name="site-root"]') || {}).content || './';
  const PAGE = (document.querySelector('meta[name="page-path"]') || {}).content || 'index.html';
  const INDEX = window.__SI_INDEX__ || [];
  const byId = new Map(INDEX.map((n) => [n.id, n]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('si:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('si:' + k, JSON.stringify(v)); } catch (e) {} },
  };
  const href = (p) => ROOT + encodeURI(p);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KIND = { book: '책', chapter: '챕터', term: '용어', company: '기업', source: '자료', inbox: 'Inbox', note: '노트' };

  // ---------------------------------------------------------------- theme & menu
  $('#theme-btn')?.addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; store.set('theme', t);
  });
  $('#menu-btn')?.addEventListener('click', () => document.body.classList.toggle('menu-open'));

  // ---------------------------------------------------------------- reading progress
  const bar = $('#progress');
  const onScroll = () => {
    const h = document.documentElement;
    const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
    if (bar) bar.style.width = (p * 100).toFixed(1) + '%';
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // ---------------------------------------------------------------- read tracking
  const read = () => store.get('read', {});
  function setRead(key, v) { const r = read(); if (v) r[key] = Date.now(); else delete r[key]; store.set('read', r); paintRead(); }
  function paintRead() {
    const r = read();
    $$('[data-read-key]').forEach((el) => el.classList.toggle('is-read', !!r[el.dataset.readKey]));
    $$('.book-progress-label').forEach((el) => {
      const chs = JSON.parse(el.dataset.chapters || '[]');
      const done = chs.filter((c) => r[c]).length;
      el.textContent = chs.length ? `${done}/${chs.length} 챕터 완료` : '';
      $$(`[data-book-fill="${CSS.escape(el.dataset.book)}"]`).forEach((f) => { f.style.width = chs.length ? (done / chs.length * 100) + '%' : '0'; });
    });
    const btn = $('#done-btn');
    if (btn) btn.textContent = r[PAGE] ? '✓ 읽음 (취소하려면 클릭)' : '✓ 이 챕터 다 읽었어요';
    const cont = $('#continue-btn');
    if (cont) {
      const chs = JSON.parse(cont.dataset.chapters);
      const next = chs.find((c) => !r[c]);
      if (chs.some((c) => r[c])) { cont.textContent = next ? '이어 읽기' : '처음부터 다시'; cont.href = cont.dataset.base + encodeURI(next || chs[0]); }
    }
  }
  $('#done-btn')?.addEventListener('click', () => setRead(PAGE, !read()[PAGE]));
  const end = $('#chapter-end');
  if (end && 'IntersectionObserver' in window) {
    new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !read()[PAGE]) { setRead(PAGE, true); toast('챕터 완료로 표시했어요 ✓'); } }), { threshold: 1 }).observe(end);
  }
  if (document.body.classList.contains('is-chapter')) store.set('last', { p: PAGE, t: document.title.split(' · ')[0], at: Date.now() });
  const banner = $('#continue-banner'); const last = store.get('last');
  if (banner && last && byId) { banner.hidden = false; banner.innerHTML = `<span>📖 마지막으로 읽던 곳</span><a href="${href(last.p)}">${esc(last.t)} →</a>`; }
  paintRead();

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10); setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2200);
  }

  // ---------------------------------------------------------------- toc scrollspy
  const tocLinks = $$('#toc a');
  if (tocLinks.length) {
    const heads = tocLinks.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
    const spy = () => {
      let cur = heads[0];
      for (const h of heads) if (h.getBoundingClientRect().top < 120) cur = h;
      tocLinks.forEach((a) => a.classList.toggle('active', cur && decodeURIComponent(a.hash.slice(1)) === cur.id));
    };
    addEventListener('scroll', spy, { passive: true }); spy();
  }

  // ---------------------------------------------------------------- hover popovers
  const pop = $('#popover'); let popTimer;
  function showPop(a) {
    const n = byId.get(a.dataset.note); if (!n) return;
    pop.innerHTML = `<div class="pop-kind kind-${n.k}">${KIND[n.k] || ''}${n.b ? ' · ' + esc(n.b) : ''}</div><div class="pop-title">${esc(n.t)}</div><div class="pop-body">${esc(n.e)}${n.e.length >= 180 ? '…' : ''}</div>`;
    pop.hidden = false;
    const r = a.getBoundingClientRect();
    const w = Math.min(340, innerWidth - 24);
    pop.style.width = w + 'px';
    let left = Math.max(12, Math.min(r.left, innerWidth - w - 12));
    let top = r.bottom + 8;
    if (top + pop.offsetHeight > innerHeight - 12) top = r.top - pop.offsetHeight - 8;
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
  }
  document.addEventListener('mouseover', (e) => {
    const a = e.target.closest('a.internal[data-note]');
    if (!a || a.classList.contains('bl-card') || a.classList.contains('note-card')) return;
    clearTimeout(popTimer); popTimer = setTimeout(() => showPop(a), 250);
  });
  document.addEventListener('mouseout', (e) => { if (e.target.closest('a.internal')) { clearTimeout(popTimer); pop.hidden = true; } });
  addEventListener('scroll', () => { pop.hidden = true; }, { passive: true });

  // ---------------------------------------------------------------- search
  const modal = $('#search-modal'), input = $('#search-input'), results = $('#search-results');
  let sel = 0, hits = [];
  function openSearch() { modal.hidden = false; input.value = ''; doSearch(); setTimeout(() => input.focus(), 0); }
  function closeSearch() { modal.hidden = true; }
  function score(n, terms) {
    let s = 0;
    const t = n.t.toLowerCase(), al = (n.a || []).join(' ').toLowerCase(), tg = n.tags.join(' ').toLowerCase(), x = n.x.toLowerCase();
    for (const q of terms) {
      if (t === q) s += 100; else if (t.startsWith(q)) s += 50; else if (t.includes(q)) s += 30;
      else if (al.includes(q)) s += 25; else if (tg.includes(q)) s += 15; else if (x.includes(q)) s += 5; else return 0;
    }
    return s + (n.k === 'term' ? 2 : 0);
  }
  function snippet(n, q) {
    const i = n.x.toLowerCase().indexOf(q);
    if (i < 0) return esc(n.e.slice(0, 100));
    const s = Math.max(0, i - 40);
    return (s ? '…' : '') + esc(n.x.slice(s, i)) + '<mark>' + esc(n.x.slice(i, i + q.length)) + '</mark>' + esc(n.x.slice(i + q.length, i + 80)) + '…';
  }
  function doSearch() {
    const q = input.value.trim().toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    hits = terms.length ? INDEX.map((n) => [score(n, terms), n]).filter((x) => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 20).map((x) => x[1])
      : INDEX.filter((n) => n.k === 'book' || n.k === 'chapter').slice(0, 10);
    sel = 0;
    results.innerHTML = hits.map((n, i) => `<a class="sr${i === sel ? ' sel' : ''}" href="${href(n.p)}"><span class="kind kind-${n.k}">${KIND[n.k]}</span><span><strong>${esc(n.t)}</strong>${n.b ? `<small class="muted"> · ${esc(n.b)}</small>` : ''}<small>${snippet(n, terms[0] || '')}</small></span></a>`).join('') || '<div class="muted sr-empty">결과 없음 — Obsidian에 새 노트로 추가해보세요.</div>';
  }
  function moveSel(d) { const els = $$('.sr', results); if (!els.length) return; els[sel]?.classList.remove('sel'); sel = (sel + d + els.length) % els.length; els[sel].classList.add('sel'); els[sel].scrollIntoView({ block: 'nearest' }); }
  $('#search-btn')?.addEventListener('click', openSearch);
  input?.addEventListener('input', doSearch);
  modal?.addEventListener('click', (e) => { if (e.target === modal) closeSearch(); });
  document.addEventListener('keydown', (e) => {
    const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
    if ((e.key === '/' && !typing) || (e.key === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); openSearch(); return; }
    if (modal.hidden) return;
    if (e.key === 'Escape') closeSearch();
    else if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); }
    else if (e.key === 'Enter') { const a = $$('.sr', results)[sel]; if (a) location.href = a.href; }
  });

  // ---------------------------------------------------------------- index filter
  $('#filter')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    $$('[data-group]').forEach((g) => {
      let any = false;
      $$('.note-card', g).forEach((c) => { const ok = !q || c.textContent.toLowerCase().includes(q); c.hidden = !ok; any ||= ok; });
      g.hidden = !any;
    });
  });

  // ---------------------------------------------------------------- tags page
  if (document.body.classList.contains('tags-page')) {
    const counts = {};
    INDEX.forEach((n) => n.tags.forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
    const cloud = $('#tag-cloud'), res = $('#tag-results');
    cloud.innerHTML = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([t, c]) => `<a class="tag" href="#${encodeURIComponent(t)}">#${esc(t)} <small>${c}</small></a>`).join('');
    const show = () => {
      const t = decodeURIComponent(location.hash.slice(1));
      $$('.tag', cloud).forEach((a) => a.classList.toggle('active', decodeURIComponent(a.hash.slice(1)) === t));
      const list = t ? INDEX.filter((n) => n.tags.includes(t)) : [];
      res.innerHTML = list.map((n) => `<a class="note-card internal" data-note="${esc(n.id)}" href="${href(n.p)}"><strong>${esc(n.t)}</strong><small>${esc(n.e.slice(0, 100))}</small></a>`).join('') || (t ? '' : '<p class="muted">태그를 선택하세요.</p>');
    };
    addEventListener('hashchange', show); show();
  }

  // ---------------------------------------------------------------- task checkboxes (saved per page)
  const tasks = store.get('tasks:' + PAGE, {});
  $$('input[data-task]').forEach((cb) => {
    if (cb.dataset.task in tasks) cb.checked = tasks[cb.dataset.task];
    cb.addEventListener('change', () => { const t = store.get('tasks:' + PAGE, {}); t[cb.dataset.task] = cb.checked; store.set('tasks:' + PAGE, t); });
  });

  // ================================================================ interactive blocks
  // ---- quiz: list of {q, options[], answer(index|[indexes]), explain}
  function quiz(el, spec, key) {
    const qs = Array.isArray(spec) ? spec : spec.questions || [];
    const title = (!Array.isArray(spec) && spec.title) || '확인 퀴즈';
    const saved = store.get('quiz:' + key, {});
    el.classList.add('ix-quiz');
    el.innerHTML = `<div class="ix-head"><span>🧠 ${title}</span><span class="ix-score"></span></div>` + qs.map((q, qi) => `
      <div class="qz" data-qi="${qi}">
        <div class="qz-q"><span class="qz-n">Q${qi + 1}</span>${q.q || q.question}</div>
        <div class="qz-opts">${(q.options || []).map((o, oi) => `<button class="qz-opt" data-oi="${oi}"><span class="qz-letter">${'ABCDEFG'[oi]}</span><span>${o}</span></button>`).join('')}</div>
        <div class="qz-explain" hidden></div>
      </div>`).join('') + `<div class="ix-foot"><button class="btn ghost sm qz-reset">다시 풀기</button></div>`;
    const updateScore = () => {
      const s = store.get('quiz:' + key, {});
      const done = Object.keys(s).length;
      const right = qs.filter((q, i) => s[i] !== undefined && [].concat(q.answer).includes(s[i])).length;
      $('.ix-score', el).textContent = done ? `${right}/${qs.length} 정답` : `${qs.length}문항`;
    };
    const answer = (qi, oi, silent) => {
      const q = qs[qi], box = $(`.qz[data-qi="${qi}"]`, el);
      const correct = [].concat(q.answer);
      $$('.qz-opt', box).forEach((b) => {
        const i = +b.dataset.oi; b.disabled = true;
        if (correct.includes(i)) b.classList.add('right'); else if (i === oi) b.classList.add('wrong');
      });
      const ex = $('.qz-explain', box);
      ex.hidden = false;
      ex.innerHTML = `<strong>${correct.includes(oi) ? '⭕ 정답!' : '❌ 오답'}</strong> ${q.explain || q.explanation || ''}`;
      if (!silent) { const s = store.get('quiz:' + key, {}); s[qi] = oi; store.set('quiz:' + key, s); }
      updateScore();
    };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('.qz-opt');
      if (b && !b.disabled) answer(+b.closest('.qz').dataset.qi, +b.dataset.oi);
      if (e.target.closest('.qz-reset')) { store.set('quiz:' + key, {}); quiz(el, spec, key); }
    });
    Object.entries(saved).forEach(([qi, oi]) => qs[qi] && answer(+qi, oi, true));
    updateScore();
  }

  // ---- cards: list of {front, back}
  function cards(el, spec) {
    const list = Array.isArray(spec) ? spec : spec.cards || [];
    let i = 0;
    el.classList.add('ix-cards');
    el.innerHTML = `<div class="ix-head"><span>🃏 ${(!Array.isArray(spec) && spec.title) || '플래시카드'}</span><span class="fc-count"></span></div>
      <div class="fc-stage"><div class="fc"><div class="fc-face fc-front"></div><div class="fc-face fc-back"></div></div></div>
      <div class="ix-foot"><button class="btn ghost sm fc-prev">←</button><span class="muted">카드를 클릭해 뒤집기</span><button class="btn ghost sm fc-shuffle">섞기</button><button class="btn ghost sm fc-next">→</button></div>`;
    const card = $('.fc', el);
    const show = () => { card.classList.remove('flipped'); $('.fc-front', el).innerHTML = list[i].front; $('.fc-back', el).innerHTML = list[i].back; $('.fc-count', el).textContent = `${i + 1} / ${list.length}`; };
    card.addEventListener('click', () => card.classList.toggle('flipped'));
    $('.fc-prev', el).onclick = () => { i = (i - 1 + list.length) % list.length; show(); };
    $('.fc-next', el).onclick = () => { i = (i + 1) % list.length; show(); };
    $('.fc-shuffle', el).onclick = () => { for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; } i = 0; show(); };
    show();
  }

  // ---- timeline: list of {date, title, body}
  function timeline(el, spec) {
    const list = Array.isArray(spec) ? spec : spec.events || [];
    el.classList.add('ix-timeline');
    el.innerHTML = `${spec.title ? `<div class="ix-head"><span>🗓 ${spec.title}</span></div>` : ''}<ol class="tl">${list.map((e) => `<li class="tl-item${e.body ? ' has-body' : ''}"><div class="tl-date">${esc(e.date)}</div><div class="tl-card"><div class="tl-title">${e.title || ''}</div>${e.body ? `<div class="tl-body">${e.body}</div>` : ''}</div></li>`).join('')}</ol>`;
    el.addEventListener('click', (e) => { const it = e.target.closest('.tl-item.has-body'); if (it && !e.target.closest('a')) it.classList.toggle('open'); });
  }

  // ---- compare: {title, columns[], rows[[...]]} -> table with column highlight
  function compare(el, spec) {
    el.classList.add('ix-compare');
    const cols = spec.columns || [];
    el.innerHTML = `${spec.title ? `<div class="ix-head"><span>📊 ${spec.title}</span><span class="muted">열 제목 클릭 → 강조</span></div>` : ''}
      <div class="tbl-wrap"><table><thead><tr>${cols.map((c, i) => `<th data-c="${i}">${c}</th>`).join('')}</tr></thead><tbody>${(spec.rows || []).map((r) => `<tr>${r.map((c, i) => `<td data-c="${i}">${c ?? ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${spec.note ? `<div class="ix-note">${spec.note}</div>` : ''}`;
    el.addEventListener('click', (e) => {
      const th = e.target.closest('th'); if (!th) return;
      const c = th.dataset.c, on = !th.classList.contains('hl');
      $$('[data-c]', el).forEach((x) => x.classList.toggle('hl', on && x.dataset.c === c));
    });
  }

  // ---- calc: {title, inputs[{id,label,min,max,step,value,unit}], outputs[{label, expr, unit, digits}], note}
  function calc(el, spec) {
    el.classList.add('ix-calc');
    const ins = spec.inputs || [], outs = spec.outputs || [];
    el.innerHTML = `<div class="ix-head"><span>🎛 ${spec.title || '시나리오 계산기'}</span><button class="btn ghost sm calc-reset">초기화</button></div>
      <div class="calc-grid"><div class="calc-ins">${ins.map((x) => `<label class="calc-in"><span class="calc-label">${x.label || x.id}</span>
        <input type="range" data-id="${esc(x.id)}" min="${x.min ?? 0}" max="${x.max ?? 100}" step="${x.step ?? 1}" value="${x.value ?? 0}">
        <output data-for="${esc(x.id)}"></output></label>`).join('')}</div>
      <div class="calc-outs">${outs.map((o, i) => `<div class="calc-out"><span class="calc-label">${o.label}</span><strong data-out="${i}"></strong></div>`).join('')}</div></div>
      ${spec.note ? `<div class="ix-note">${spec.note}</div>` : ''}`;
    const fns = outs.map((o) => { try { return new Function(...ins.map((x) => x.id), 'Math', `return (${o.expr});`); } catch (e) { return () => NaN; } });
    const fmt = (v, d, u) => (Number.isFinite(v) ? v.toLocaleString('ko-KR', { maximumFractionDigits: d ?? 1, minimumFractionDigits: d ?? 0 }) : '—') + (u ? ` ${u}` : '');
    const run = () => {
      const vals = ins.map((x) => +$(`input[data-id="${CSS.escape(x.id)}"]`, el).value);
      ins.forEach((x, i) => { $(`output[data-for="${CSS.escape(x.id)}"]`, el).textContent = fmt(vals[i], x.digits ?? 2, x.unit); });
      outs.forEach((o, i) => {
        let v; try { v = fns[i](...vals, Math); } catch (e) { v = NaN; }
        const s = $(`[data-out="${i}"]`, el);
        s.textContent = fmt(v, o.digits, o.unit);
        s.classList.toggle('neg', v < 0); s.classList.toggle('pos', v > 0 && o.signed);
      });
    };
    el.addEventListener('input', run);
    $('.calc-reset', el).onclick = () => { ins.forEach((x) => { $(`input[data-id="${CSS.escape(x.id)}"]`, el).value = x.value ?? 0; }); run(); };
    run();
  }

  // ---- chart: {type: line|bar, title, labels[], series[{name, data[]}], unit, source, stacked}
  const PALETTE = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)'];
  function chart(el, spec) {
    el.classList.add('ix-chart');
    const labels = spec.labels || [], series = spec.series || [];
    const hidden = new Set();
    el.innerHTML = `<div class="ix-head"><span>📈 ${spec.title || ''}</span>${spec.unit ? `<span class="muted">단위: ${esc(spec.unit)}</span>` : ''}</div>
      <div class="chart-legend">${series.map((s, i) => `<button class="lg-item" data-i="${i}"><i style="background:${PALETTE[i % 6]}"></i>${esc(s.name)}</button>`).join('')}</div>
      <div class="chart-box"><svg class="chart-svg" preserveAspectRatio="none"></svg><div class="chart-tip" hidden></div></div>
      ${spec.source ? `<div class="ix-note">출처: ${spec.source}</div>` : ''}`;
    const svg = $('svg', el), tip = $('.chart-tip', el), box = $('.chart-box', el);
    const draw = () => {
      const W = box.clientWidth || 600, H = 280, P = { l: 48, r: 12, t: 12, b: 28 };
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
      const vis = series.map((s, i) => ({ ...s, i })).filter((s) => !hidden.has(s.i));
      const all = vis.flatMap((s) => s.data.filter((v) => v != null));
      let min = Math.min(0, ...all), max = Math.max(...all, 1);
      if (spec.type === 'bar' && spec.stacked) max = Math.max(...labels.map((_, j) => vis.reduce((a, s) => a + (s.data[j] || 0), 0)), 1);
      const pad = (max - min) * 0.08; max += pad; if (min < 0) min -= pad;
      const nice = niceTicks(min, max, 5); min = nice[0]; max = nice[nice.length - 1];
      const x = (j) => P.l + (labels.length <= 1 ? (W - P.l - P.r) / 2 : (spec.type === 'bar' ? (j + 0.5) * (W - P.l - P.r) / labels.length : j * (W - P.l - P.r) / (labels.length - 1)));
      const y = (v) => P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b);
      let g = nice.map((t) => `<line class="grid" x1="${P.l}" x2="${W - P.r}" y1="${y(t)}" y2="${y(t)}"/><text class="axis" x="${P.l - 6}" y="${y(t) + 4}" text-anchor="end">${fmtNum(t)}</text>`).join('');
      const step = Math.ceil(labels.length / Math.max(1, Math.floor((W - P.l) / 56)));
      g += labels.map((l, j) => (j % step ? '' : `<text class="axis" x="${x(j)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`)).join('');
      if (spec.type === 'bar') {
        const bw = (W - P.l - P.r) / labels.length * 0.72;
        labels.forEach((_, j) => {
          let acc = 0;
          vis.forEach((s, k) => {
            const v = s.data[j]; if (v == null) return;
            const w = spec.stacked ? bw : bw / vis.length;
            const x0 = spec.stacked ? x(j) - bw / 2 : x(j) - bw / 2 + k * w;
            const y0 = spec.stacked ? y(acc + v) : y(Math.max(0, v)), y1 = spec.stacked ? y(acc) : y(Math.min(0, v));
            g += `<rect class="bar" data-j="${j}" x="${x0}" y="${y0}" width="${Math.max(1, w - 2)}" height="${Math.max(0, y1 - y0)}" rx="2" style="fill:${PALETTE[s.i % 6]}"/>`;
            if (spec.stacked) acc += v;
          });
        });
      } else {
        vis.forEach((s) => {
          const pts = s.data.map((v, j) => (v == null ? null : [x(j), y(v)]));
          let d = ''; pts.forEach((p, j) => { if (p) d += (d && pts[j - 1] ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); });
          g += `<path class="line" d="${d}" style="stroke:${PALETTE[s.i % 6]}"/>`;
          pts.forEach((p) => { if (p) g += `<circle class="pt" cx="${p[0]}" cy="${p[1]}" r="3" style="fill:${PALETTE[s.i % 6]}"/>`; });
        });
      }
      if (min < 0) g += `<line class="zero" x1="${P.l}" x2="${W - P.r}" y1="${y(0)}" y2="${y(0)}"/>`;
      (spec.marks || []).forEach((m) => { const j = labels.indexOf(String(m.at)); if (j >= 0) g += `<line class="mark" x1="${x(j)}" x2="${x(j)}" y1="${P.t}" y2="${H - P.b}"/><text class="mark-t" x="${x(j) + 4}" y="${P.t + 12}">${String(m.label).replace(/<[^>]+>/g, "")}</text>`; });
      g += `<line class="hover-line" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}" style="opacity:0"/>`;
      svg.innerHTML = g;
      svg.onmousemove = (e) => {
        const r = svg.getBoundingClientRect(), mx = (e.clientX - r.left) * (W / r.width);
        let j = 0, best = Infinity; labels.forEach((_, k) => { const d = Math.abs(x(k) - mx); if (d < best) { best = d; j = k; } });
        const hl = $('.hover-line', svg); hl.setAttribute('x1', x(j)); hl.setAttribute('x2', x(j)); hl.style.opacity = 1;
        tip.hidden = false;
        tip.innerHTML = `<strong>${esc(labels[j])}</strong>` + vis.map((s) => `<div><i style="background:${PALETTE[s.i % 6]}"></i>${esc(s.name)}: <b>${s.data[j] == null ? '—' : fmtNum(s.data[j])}</b></div>`).join('');
        const tx = (x(j) / W) * r.width; tip.style.left = Math.min(tx + 12, r.width - tip.offsetWidth - 4) + 'px'; tip.style.top = '8px';
      };
      svg.onmouseleave = () => { tip.hidden = true; const hl = $('.hover-line', svg); if (hl) hl.style.opacity = 0; };
    };
    el.addEventListener('click', (e) => { const b = e.target.closest('.lg-item'); if (!b) return; const i = +b.dataset.i; hidden.has(i) ? hidden.delete(i) : hidden.add(i); b.classList.toggle('off'); draw(); });
    draw();
    if ('ResizeObserver' in window) new ResizeObserver(() => draw()).observe(box);
  }
  function niceTicks(min, max, n) {
    const span = max - min || 1, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    const out = []; for (let v = Math.floor(min / step) * step; v <= max + step * 0.999; v += step) out.push(+v.toFixed(10));
    return out;
  }
  function fmtNum(v) { return Math.abs(v) >= 1e4 ? v.toLocaleString('ko-KR', { maximumFractionDigits: 0 }) : v.toLocaleString('ko-KR', { maximumFractionDigits: 2 }); }

  // ================================================================ graph view
  const cv = $('#graph');
  if (cv) {
    const ctx = cv.getContext('2d');
    const nodes = INDEX.map((n) => ({ ...n, x: Math.random() * 600 - 300, y: Math.random() * 400 - 200, vx: 0, vy: 0 }));
    const idx = new Map(nodes.map((n, i) => [n.id, i]));
    const edges = []; nodes.forEach((n, i) => n.l.forEach((t) => { if (idx.has(t) && idx.get(t) !== i) edges.push([i, idx.get(t)]); }));
    nodes.forEach((n) => { n.deg = 0; }); edges.forEach(([a, b]) => { nodes[a].deg++; nodes[b].deg++; });
    const color = (k) => getComputedStyle(document.documentElement).getPropertyValue({ book: '--c1', chapter: '--c2', term: '--c3', company: '--c4' }[k] || '--muted').trim();
    let scale = 1, ox = 0, oy = 0, drag = null, hover = null, alpha = 1;
    const resize = () => { const r = cv.getBoundingClientRect(); cv.width = r.width * devicePixelRatio; cv.height = r.height * devicePixelRatio; };
    resize(); addEventListener('resize', resize);
    const tick = () => {
      if (alpha > 0.01) {
        for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j]; let dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + 0.01;
          const f = 4000 / d2 * alpha; a.vx += dx * f / Math.sqrt(d2); a.vy += dy * f / Math.sqrt(d2); b.vx -= dx * f / Math.sqrt(d2); b.vy -= dy * f / Math.sqrt(d2);
        }
        edges.forEach(([i, j]) => { const a = nodes[i], b = nodes[j]; const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, f = (d - 95) * 0.02 * alpha; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f; });
        nodes.forEach((n) => { n.vx -= n.x * 0.004 * alpha; n.vy -= n.y * 0.004 * alpha; if (n !== drag) { n.x += n.vx; n.y += n.vy; } n.vx *= 0.6; n.vy *= 0.6; });
        alpha *= 0.995;
      }
      const W = cv.width, H = cv.height, dpr = devicePixelRatio;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, W / 2 + ox * dpr, H / 2 + oy * dpr);
      const nb = hover ? new Set(edges.filter(([a, b]) => nodes[a] === hover || nodes[b] === hover).flat()) : null;
      ctx.lineWidth = 1 / scale;
      edges.forEach(([a, b]) => { ctx.strokeStyle = nb && (nodes[a] === hover || nodes[b] === hover) ? color('book') : 'rgba(128,128,128,.25)'; ctx.beginPath(); ctx.moveTo(nodes[a].x, nodes[a].y); ctx.lineTo(nodes[b].x, nodes[b].y); ctx.stroke(); });
      const txt = getComputedStyle(document.body).color;
      nodes.forEach((n, i) => {
        const r = 3 + Math.sqrt(n.deg) * 1.6 + (n.k === 'book' ? 4 : 0);
        ctx.globalAlpha = nb && !nb.has(i) && n !== hover ? 0.25 : 1;
        ctx.fillStyle = color(n.k); ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 7); ctx.fill();
        if (scale > 0.7 || n.k === 'book' || n === hover) { ctx.fillStyle = txt; ctx.font = `${(n.k === 'book' ? 13 : 11) / Math.max(scale, .8)}px Pretendard Variable, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(n.t, n.x, n.y + r + 12 / Math.max(scale, .8)); }
        ctx.globalAlpha = 1;
      });
      requestAnimationFrame(tick);
    };
    const toWorld = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - r.width / 2 - ox) / scale, (e.clientY - r.top - r.height / 2 - oy) / scale]; };
    const pick = (e) => { const [wx, wy] = toWorld(e); return nodes.find((n) => (n.x - wx) ** 2 + (n.y - wy) ** 2 < 100); };
    let pan = null, moved = false;
    cv.addEventListener('mousedown', (e) => { moved = false; drag = pick(e); if (!drag) pan = [e.clientX - ox, e.clientY - oy]; });
    addEventListener('mousemove', (e) => {
      if (drag) { const [wx, wy] = toWorld(e); drag.x = wx; drag.y = wy; alpha = Math.max(alpha, 0.3); moved = true; }
      else if (pan) { ox = e.clientX - pan[0]; oy = e.clientY - pan[1]; moved = true; }
      else if (e.target === cv) { hover = pick(e) || null; cv.style.cursor = hover ? 'pointer' : 'grab'; }
    });
    addEventListener('mouseup', () => { if (drag && !moved) location.href = href(drag.p); drag = null; pan = null; });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); scale = Math.min(4, Math.max(0.2, scale * (e.deltaY < 0 ? 1.1 : 0.9))); }, { passive: false });
    tick();
  }
  // init after all widget functions/constants are defined
  const widgets = { quiz, chart, calc, cards, timeline, compare };
  $$('.ix').forEach((el, i) => {
    try {
      const spec = JSON.parse(el.querySelector('script').textContent);
      const fn = widgets[el.dataset.ix];
      if (fn) { el.innerHTML = ''; fn(el, spec, `${PAGE}#${i}`); }
    } catch (err) { el.innerHTML = `<div class="ix-error">블록 렌더링 오류: ${esc(err.message)}</div>`; }
  });

})();
