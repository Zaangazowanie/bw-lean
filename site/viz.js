// The landing visualisation: every paragraph of the Constitution as a line, coloured by the event that
// wrote it; a timeline from 1966; a pane with the event or the provision. Data: data/viz.json (tools/gen_viz.py).
(async function () {
  const [V, I] = await Promise.all(['data/viz.json', 'data/info.json'].map(u => fetch(u).then(r => r.json())));
  const E = V.events, P = V.provisions, INFO = I.provisions, F = I.findings, TIERS = I.tiers;
  const byId = Object.fromEntries(P.map(p => [p.id, p]));
  const fById = Object.fromEntries(F.map((f, i) => [f.id, Object.assign(f, { n: i + 1 })]));
  const START = 19660930, END = 20261231, TODAY = +document.body.dataset.today || 20261211;
  const $ = id => document.getElementById(id);
  const canvas = $('text-canvas'), ctx = canvas.getContext('2d'), wrap = $('cw'), tip = $('tip');
  const pane = $('pane'), tl = $('tl'), marks = $('marks');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const fmt = d => `${d % 100} ${MONTHS[Math.floor(d / 100) % 100 - 1]} ${Math.floor(d / 10000)}`;
  const label = p => p.id.startsWith('sch') ? p.num : (p.id === 's20-29' ? 'ss 20–29' : 's ' + p.num);
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  // ---- time ---------------------------------------------------------------------------------------
  const toYear = d => { const y = Math.floor(d / 10000), m = Math.floor(d / 100) % 100, dd = d % 100; return y + (m - 1) / 12 + (dd - 1) / 365; };
  const fromYear = x => { const y = Math.floor(x), f = x - y, m = Math.min(12, Math.floor(f * 12) + 1), dd = Math.min(28, Math.floor((f * 12 - (m - 1)) * 30) + 1); return y * 10000 + m * 100 + dd; };
  let day = TODAY, playing = false, selected = null, hover = null, focusEvent = null, finding = null, hoverFinding = null;
  const exists = p => (p.from || START) <= day && (!p.until || day < p.until);
  const sorted = E.map((e, i) => [e.day, i]).sort((a, b) => a[0] - b[0]);
  const eventAt = d => { let k = null; for (const [ed, i] of sorted) if (ed <= d) k = i; return k; };

  // ---- colours ------------------------------------------------------------------------------------
  let C = {};
  function palette() {
    C = { base: css('--bar'), notyet: css('--bar-notyet'), unknown: css('--bar-unknown'), bg: css('--bg'), ink: css('--ink'), ink2: css('--ink-2'), ink3: css('--ink-3') };
    for (const er of V.eras) C[er.id] = css('--' + er.id);
  }
  const colourOf = owner => owner < 0 ? C.base : (E[owner].day <= day ? C[E[owner].era] : C.notyet);

  // ---- layout: lines flow left to right like text, wrapping; each chapter starts a new row under its
  // label. The height follows the content: thick bars, and the page scrolls. A gutter on the right
  // carries the findings, level with the section each one is about.
  let L = { pieces: [], labels: [], h: 0, k: 1, W: 0 };
  let ROW = 10, GAP = 4, BARGAP = 6, LABEL = 24, GUTTER = 64;
  function layout() {
    const full = wrap.clientWidth, narrow = full < 600;
    ROW = narrow ? 6 : 10; GAP = narrow ? 3 : 4; BARGAP = narrow ? 4 : 6; LABEL = narrow ? 20 : 24; GUTTER = narrow ? 58 : 64;
    const W = full - GUTTER;
    // items: one per paragraph; Chapter III gets ten placeholders (its text before 1983 is not held)
    const items = []; let ch = null;
    for (const p of P) {
      if (p.chapter !== ch) { items.push({ brk: true, ch: p.chapter, title: p.chapterTitle }); ch = p.chapter; }
      if (p.id === 's20-29') { for (let i = 0; i < 10; i++) items.push({ p, unknown: true, len: 180 }); continue; }
      if (!p.text) continue;
      p.lines.forEach(runs => items.push({ p, runs, len: runs.reduce((a, r) => a + r[0], 0) }));
    }
    const target = narrow ? 760 : Math.max(820, Math.min(1500, window.innerHeight * 1.35));
    const chars = items.reduce((a, it) => a + (it.len || 0), 0), breaks = items.filter(i => i.brk).length;
    const rows = Math.max(20, Math.floor((target - breaks * LABEL) / (ROW + GAP)));
    let k = rows * W * 0.92 / chars, r = place(items, W, k);
    for (let pass = 0; pass < 6 && Math.abs(r.h - target) > 30; pass++) { k *= target / r.h; r = place(items, W, k); }
    L = r; L.W = W;
    const dpr = window.devicePixelRatio || 1, H = Math.ceil(L.h) + 2;
    wrap.style.height = H + 'px';
    canvas.width = full * dpr; canvas.height = H * dpr; canvas.style.width = full + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeMarks();
    draw();
  }
  function place(items, W, k) {
    const pieces = [], labels = []; let x = 0, y = 0, first = true;
    for (const it of items) {
      if (it.brk) { if (!first) { y += ROW + GAP; } first = false; x = 0; labels.push({ ch: it.ch, title: it.title, y }); y += LABEL; continue; }
      let remaining = Math.max(2, it.len * k), offset = 0;
      if (x > 0 && x + Math.min(remaining, 24) > W) { x = 0; y += ROW + GAP; }
      while (remaining > 0) {
        const room = W - x, w = Math.min(room, remaining);
        pieces.push({ it, x, y, w, from: offset / k, to: (offset + w) / k });
        offset += w; remaining -= w; x += w;
        if (remaining > 0) { x = 0; y += ROW + GAP; }
      }
      x += BARGAP; if (x > W - 10) { x = 0; y += ROW + GAP; }
    }
    return { pieces, labels, h: y + ROW, k };
  }
  // findings: a numbered mark in the gutter, level with the first line of the section it is about
  function placeMarks() {
    const used = {};
    marks.innerHTML = F.map(f => {
      const pc = L.pieces.find(q => q.it.p.id === f.anchor); if (!pc) return '';
      const slot = used[pc.y] = (used[pc.y] || 0) + 1;
      return `<button type="button" class="fmark" data-f="${f.id}" style="top:${pc.y + ROW / 2}px;right:${(slot - 1) * 25 + 2}px" aria-label="Finding ${f.n}: ${esc(f.title)}">${f.n}</button>`;
    }).join('');
  }

  // ---- drawing ------------------------------------------------------------------------------------
  const live = pc => pc.it.unknown ? day < 19821231 : exists(pc.it.p);
  function emphasis() {
    if (hoverFinding) return new Set(fById[hoverFinding].sections);
    if (selected) return new Set([selected]);
    if (hover) return new Set([hover]);
    if (finding) return new Set(fById[finding].sections);
    if (focusEvent !== null) return new Set(E[focusEvent].changed);
    return null;
  }
  function draw() {
    palette();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const emph = emphasis();
    ctx.font = `600 11px ${css('--sans')}`; ctx.textBaseline = 'alphabetic';
    for (const lb of L.labels) {
      ctx.fillStyle = C.ink3; ctx.fillText(lb.ch === 'Schedules' ? 'SCHEDULES' : `CHAPTER ${lb.ch}`, 0, lb.y + LABEL - 9);
      const w = ctx.measureText(lb.ch === 'Schedules' ? 'SCHEDULES' : `CHAPTER ${lb.ch}`).width;
      if (lb.ch !== 'Schedules') { ctx.fillStyle = C.ink2; ctx.font = `400 12px ${css('--sans')}`;
        let t = lb.title; const room = L.W - w - 10;
        while (t.length > 4 && ctx.measureText(t).width > room) t = t.slice(0, -2).trimEnd() + '…';
        ctx.fillText(t, w + 10, lb.y + LABEL - 9); ctx.font = `600 11px ${css('--sans')}`; }
    }
    for (const pc of L.pieces) {
      if (!live(pc)) continue;
      const p = pc.it.p;
      ctx.globalAlpha = emph && !emph.has(p.id) ? 0.22 : 1;
      if (pc.it.unknown) { ctx.fillStyle = C.unknown; ctx.fillRect(pc.x, pc.y, pc.w, ROW); continue; }
      let c0 = 0;
      for (const [n, owner] of pc.it.runs) {
        const a = Math.max(c0, pc.from), b = Math.min(c0 + n, pc.to);
        if (b > a) { ctx.fillStyle = colourOf(owner); ctx.fillRect(pc.x + (a - pc.from) * L.k, pc.y, Math.max(0.8, (b - a) * L.k), ROW); }
        c0 += n; if (c0 >= pc.to) break;
      }
    }
    ctx.globalAlpha = 1;
    // the selected section gets an outline, so it stays findable after the mouse leaves
    if (selected) {
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1;
      for (const pc of L.pieces) if (pc.it.p.id === selected && live(pc)) ctx.strokeRect(pc.x - 1.5, pc.y - 1.5, pc.w + 3, ROW + 3);
    }
    for (const m of marks.children) m.classList.toggle('on', m.dataset.f === finding || m.dataset.f === hoverFinding);
  }
  function hit(x, y) {
    for (const pc of L.pieces) if (x >= pc.x - 1 && x <= pc.x + pc.w + 1 && y >= pc.y - GAP / 2 && y <= pc.y + ROW + GAP / 2) {
      if (live(pc)) return pc.it.p;
    }
    return null;
  }

  // ---- timeline -----------------------------------------------------------------------------------
  const NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; }
  let TW = 0;
  const xOf = d => 8 + (toYear(d) - toYear(START)) / (toYear(END) - toYear(START)) * (TW - 16);
  const dOf = x => fromYear(toYear(START) + (x - 8) / (TW - 16) * (toYear(END) - toYear(START)));
  let handle;
  function drawTimeline() {
    TW = tl.clientWidth; tl.innerHTML = ''; tl.setAttribute('viewBox', `0 0 ${TW} 64`);
    svg('line', { x1: 8, x2: TW - 8, y1: 40, y2: 40, class: 'axis' }, tl);
    const step = TW < 520 ? 20 : 10;
    for (let y = 1970; y <= 2020; y += 10) {
      svg('line', { x1: xOf(y * 10000 + 101), x2: xOf(y * 10000 + 101), y1: 40, y2: 44, class: 'tick' }, tl);
      if ((y - 1970) % step === 0) svg('text', { x: xOf(y * 10000 + 101), y: 58, class: 'yr' }, tl).textContent = y;
    }
    if (TW >= 520) svg('text', { x: 8, y: 58, class: 'yr', style: 'text-anchor:start' }, tl).textContent = '1966';
    const max = Math.max(...E.map(e => e.chars + 400 * e.changed.length));
    E.forEach((e, i) => {
      const h = 4 + 30 * Math.sqrt((e.chars + 400 * e.changed.length) / max);
      const m = svg('line', { x1: xOf(e.day), x2: xOf(e.day), y1: 40, y2: 40 - h, class: 'ev', stroke: `var(--${e.era})`, 'data-i': i }, tl);
      if (e.noEffect || e.unknown) m.setAttribute('stroke-dasharray', '2 2');
    });
    for (const b of V.pending) svg('line', { x1: xOf(b.day), x2: xOf(b.day), y1: 40, y2: 18, class: 'ev pending' }, tl);
    handle = svg('g', { class: 'handle' }, tl);
    svg('line', { x1: 0, x2: 0, y1: 8, y2: 44, class: 'hline' }, handle);
    svg('rect', { x: -14, y: 0, width: 28, height: 14, rx: 7, class: 'hpill' }, handle);
    svg('text', { x: 0, y: 10.5, class: 'hyr' }, handle);
    moveHandle();
  }
  function moveHandle() {
    if (!handle) return;
    handle.setAttribute('transform', `translate(${Math.max(16, Math.min(TW - 16, xOf(Math.min(day, END))))},0)`);
    handle.querySelector('text').textContent = Math.floor(day / 10000);
    tl.setAttribute('aria-valuenow', Math.floor(day / 10000)); tl.setAttribute('aria-valuetext', fmt(day));
  }

  // ---- state changes ------------------------------------------------------------------------------
  function setDay(d, fromPlay) {
    day = Math.max(START, Math.min(d, END > TODAY ? TODAY : END));
    const ev = eventAt(day);
    const changed = ev !== focusEvent;
    focusEvent = day >= TODAY && !fromPlay && !playing ? null : ev;
    $('date').textContent = fmt(day);
    const shown = P.filter(p => exists(p) && p.text && !p.repealed);
    const words = shown.reduce((a, p) => a + p.text.split(/\s+/).length, 0);
    const pre83 = day < 19821231 ? 10 : 0;
    $('count').textContent = `${shown.length + pre83} provisions, about ${Math.round(words / 100) * 100 > 0 ? (Math.round(words / 100) * 100).toLocaleString('en-GB') : 0} words${day < 20190526 ? ' in their present form' : ''}`;
    $('caption').textContent = focusEvent !== null ? oneLine(E[focusEvent]) : '';
    moveHandle(); draw();
    if (!selected && !finding && (changed || !fromPlay)) renderPane();
    if (selected) renderPane();
  }
  const oneLine = e => e.summary.split(/(?<=\.)\s/)[0];

  // ---- pane ---------------------------------------------------------------------------------------
  const intro = $('intro').innerHTML;
  const secLink = id => `<a href="#${id}" data-sel="${id}">${esc(label(byId[id]))}</a>`;
  const findingList = ids => `<ol class="flist">${ids.map(id => { const f = fById[id]; return `<li><a href="#${f.id}" data-f="${f.id}"><span class="fn">${f.n}</span><span><span class="fk">${esc(f.kind)}</span>${esc(f.title)}</span></a></li>`; }).join('')}</ol>`;
  function renderPane() {
    if (selected) return renderProvision(byId[selected]);
    if (finding) return renderFinding(fById[finding]);
    if (focusEvent === null) { pane.innerHTML = intro + `<h3 class="ph">What formalising it found</h3>${findingList(F.map(f => f.id))}`; return; }
    const e = E[focusEvent], i = focusEvent;
    const prev = sorted.filter(([d]) => d < e.day).pop(), next = sorted.find(([d]) => d > e.day);
    const links = e.changed.map(secLink).join(', ');
    pane.innerHTML = `<p class="kicker"><span class="sw" style="background:var(--${e.era})"></span>${fmt(e.day)}</p>
      <h2>${esc(e.no)}</h2><p class="act-title">${esc(e.title)}</p><p>${esc(e.summary)}</p>
      ${e.changed.length ? `<p class="meta"><span>Changed</span> ${links}</p>` : ''}
      ${e.asThenNumbered ? `<p class="meta"><span>Also changed, as then numbered</span> ss ${e.asThenNumbered.join(', ')}. Their numbers today are not yet confirmed.</p>` : ''}
      ${e.dateNote ? `<p class="quiet">${esc(e.dateNote)}</p>` : ''}
      ${e.exact ? `<p class="quiet">Every word of this change is replayed by Lean.</p>` : ''}
      ${e.source ? `<p class="quiet"><a href="https://github.com/Zaangazowanie/bw-lean/blob/main/${esc(e.source)}">Source</a></p>` : ''}
      <nav class="stepper">${prev ? `<a href="#" data-day="${prev[0]}">← ${esc(E[prev[1]].no)}</a>` : '<span></span>'}${next ? `<a href="#" data-day="${next[0]}">${esc(E[next[1]].no)} →</a>` : ''}</nav>`;
  }
  function renderFinding(f) {
    pane.innerHTML = `<p class="kicker"><a href="#" data-back>← Back</a> · Finding ${f.n} of ${F.length}</p>
      <p class="fk">${esc(f.kind)}</p><h2>${esc(f.title)}</h2>
      <div class="fbody">${f.body}</div>
      <p class="meta"><span>Sections it is about, lit up in the picture</span> ${f.sections.map(secLink).join(', ')}</p>
      ${f.thms.length ? `<p class="meta"><span>Checked by</span> ${f.thms.map(t => `<a href="${esc(t.url)}"><code>${esc(t.name)}</code></a>`).join(' ')}</p>` : ''}
      <nav class="stepper">${f.n > 1 ? `<a href="#${F[f.n - 2].id}" data-f="${F[f.n - 2].id}">← Finding ${f.n - 1}</a>` : '<span></span>'}${f.n < F.length ? `<a href="#${F[f.n].id}" data-f="${F[f.n].id}">Finding ${f.n + 1} →</a>` : ''}</nav>`;
    pane.scrollTop = 0;
  }
  function lawHtml(p) {
    let html = '';
    p.text.split('\n').forEach((ln, li) => {
      let o = 0, out = '';
      for (const [n, owner] of p.lines[li]) {
        const s = esc(ln.slice(o, o + n)); o += n;
        if (owner < 0) out += s;
        else { const e = E[owner]; out += e.day <= day ? `<span class="w" style="--c:var(--${e.era})" title="${esc(e.no)}">${s}</span>` : `<span class="w later" title="${esc(e.no)}, ${fmt(e.day)}">${s}</span>`; }
      }
      const cls = /^\((?:ii|iii|iv|vi|vii|viii|ix|xi|xii)\)/.test(ln) ? 'l2' : /^\([a-z]\)/.test(ln) ? 'l1' : '';
      html += `<p class="${cls}">${out}</p>`;
    });
    return html;
  }
  function renderProvision(p) {
    if (!p) { selected = null; return renderPane(); }
    const x = INFO[p.id], idx = P.indexOf(p), prev = P[idx - 1], next = P[idx + 1];
    const acts = p.acts.map(i => `<li><span class="sw" style="background:var(--${E[i].era})"></span><a href="#" data-day="${E[i].day}">${esc(E[i].no)}</a> <span class="quiet">${fmt(E[i].day)}</span></li>`).join('');
    const tier = TIERS[x.tier];
    const open = x.tier !== x.tierInclusive ? `<p class="quiet">Open question: if lettered sections fall inside the "inclusive" ranges of s 89(3), this section needs ${esc(TIERS[x.tierInclusive].label.toLowerCase())}. <a href="#entrenched" data-f="entrenched">Finding 1</a></p>` : '';
    const law = p.id === 's20-29' ? '<p class="quiet">Chapter III, on citizenship, stood here until 31 December 1982. Its words are not held in this model.</p>' : (p.text ? lawHtml(p) : '<p><i>Repealed.</i></p>');
    pane.innerHTML = `<p class="kicker"><a href="#" data-back>← Back</a> · Chapter ${esc(p.chapter)}${p.chapter !== 'Schedules' ? ' · ' + esc(p.chapterTitle) : ''}</p>
      <h2>${esc(label(p))}. ${esc(p.heading)}</h2>
      <p class="summary">${esc(x.summary)}</p>
      <p class="quiet sumnote">Our summary, which leaves out detail. Lean checks the text below, not this summary.</p>
      ${x.findings.length ? `<h3 class="ph">Findings about it</h3>${findingList(x.findings)}` : ''}
      <dl class="kv">
        <div><dt>To change it</dt><dd>${esc(tier.label)}<span class="quiet"> ${esc(tier.tip.replace(/^To change it: /, ''))}</span>${open}</dd></div>
        ${x.derogable ? `<div><dt>In an emergency</dt><dd>One of only two sections a law may depart from in war or a declared emergency (s 16). <a href="#emergency" data-f="emergency">Finding</a></dd></div>` : ''}
        <div><dt>Checked by Lean</dt><dd>The 2019 text plus ${x.edits} dated change${x.edits === 1 ? '' : 's'} gives today's text, and every reference resolves.</dd></div>
      </dl>
      <details class="exp" open><summary>Text, coloured by the Act that wrote it</summary>
        ${acts ? `<ul class="acts">${acts}</ul>` : '<p class="quiet">No amendment recorded: the 1966 text, as far as the record shows.</p>'}
        <div class="law">${law}</div>
        ${day < TODAY ? `<p class="quiet">Words written after ${fmt(day)} are shown faint.</p>` : ''}
      </details>
      ${x.thms.length ? `<details class="exp"><summary>Theorems about it (${x.thms.length})</summary>${x.thms.map(t => `<div class="thm"><a href="${esc(t.url)}"><code>${esc(t.name)}</code></a>${t.doc ? `<p>${esc(t.doc)}</p>` : ''}</div>`).join('')}</details>` : ''}
      ${x.refs.length || x.refBy.length ? `<details class="exp"><summary>Cross-references (${x.refs.length + x.refBy.length})</summary>
        ${x.refs.length ? `<p class="meta"><span>It refers to</span> ${x.refs.map(secLink).join(', ')}</p>` : ''}
        ${x.refBy.length ? `<p class="meta"><span>Referred to by</span> ${x.refBy.map(secLink).join(', ')}</p>` : ''}</details>` : ''}
      <p><a href="constitution/${esc(p.slug)}.html">Full page: the text on any date since 2019, every replayed change and its Lean definition →</a></p>
      <nav class="stepper">${prev ? `<a href="#${prev.id}" data-sel="${prev.id}">← ${esc(label(prev))}</a>` : '<span></span>'}${next ? `<a href="#${next.id}" data-sel="${next.id}">${esc(label(next))} →</a>` : ''}</nav>`;
    pane.scrollTop = 0;
  }
  function back() { selected = null; finding = null; history.replaceState(null, '', location.pathname); draw(); renderPane(); }
  pane.addEventListener('click', ev => {
    const a = ev.target.closest('a'); if (!a) return;
    if (a.dataset.sel) { ev.preventDefault(); select(a.dataset.sel); }
    else if (a.dataset.f) { ev.preventDefault(); openFinding(a.dataset.f); }
    else if (a.dataset.day) { ev.preventDefault(); stop(); selected = null; finding = null; setDay(+a.dataset.day); }
    else if ('back' in a.dataset) { ev.preventDefault(); back(); }
  });
  pane.addEventListener('mouseover', ev => { const a = ev.target.closest('a[data-f]'); setHoverFinding(a ? a.dataset.f : null); });
  pane.addEventListener('mouseleave', () => setHoverFinding(null));
  function setHoverFinding(id) { if (id !== hoverFinding) { hoverFinding = id; draw(); } }
  function select(id) { selected = id; history.replaceState(null, '', '#' + id); draw(); renderPane(); scrollToPane(); }
  function openFinding(id) { stop(); selected = null; finding = id; hoverFinding = null; history.replaceState(null, '', '#' + id); draw(); renderPane(); scrollToPane(); }
  // on a phone the pane sits under the picture: bring it into view
  const scrollToPane = () => { if (window.innerWidth <= 900) pane.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  // ---- interaction --------------------------------------------------------------------------------
  function card(p) {
    const x = INFO[p.id];
    const eras = [...new Set(p.acts.map(i => E[i]).filter(e => e.day <= day).map(e => e.era))];
    const nActs = p.acts.filter(i => E[i].day <= day).length;
    const facts = [TIERS[x.tier].label + (x.tier !== x.tierInclusive ? ' (or more: open question)' : ''),
      nActs ? `${nActs} amending Act${nActs === 1 ? '' : 's'}` : '1966 text', x.thms.length ? `${x.thms.length} theorem${x.thms.length === 1 ? '' : 's'}` : '',
      x.derogable ? 'can be suspended in an emergency' : ''].filter(Boolean);
    return `<p class="tk">${esc(label(p))} · Chapter ${esc(p.chapter)}</p><p class="th">${esc(p.heading)}</p>
      <p class="ts">${esc(x.short)}</p>
      <p class="tf">${eras.map(er => `<span class="sw" style="background:var(--${er})"></span>`).join('')}${esc(facts.join(' · '))}</p>
      ${x.findings.map(id => `<p class="tfind"><span class="fn">${fById[id].n}</span>${esc(fById[id].title)}</p>`).join('')}
      <p class="tc">Click to open</p>`;
  }
  function findingCard(f) {
    const teaser = f.body.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    return `<p class="tk">Finding ${f.n} · ${esc(f.kind)}</p><p class="th">${esc(f.title)}</p>
      <p class="ts">${esc(teaser.length > 200 ? teaser.slice(0, 200).replace(/\s\S*$/, '') + '…' : teaser)}</p>
      <p class="tf">${f.sections.length} section${f.sections.length === 1 ? '' : 's'} lit up${f.thms.length ? ` · ${f.thms.length} theorem${f.thms.length === 1 ? '' : 's'}` : ''}</p><p class="tc">Click to open</p>`;
  }
  function showTip(html, x, y) {
    tip.innerHTML = html; tip.hidden = false;
    const W = wrap.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight, vh = window.innerHeight, top = wrap.getBoundingClientRect().top;
    tip.style.left = Math.max(0, x + 16 + tw > W ? x - tw - 12 : x + 16) + 'px';
    tip.style.top = Math.max(0, top + y + 16 + th > vh - 8 ? y - th - 10 : y + 16) + 'px';
  }
  canvas.addEventListener('mousemove', ev => {
    const r = canvas.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, p = hit(x, y);
    const id = p ? p.id : null;
    if (id !== hover) { hover = id; draw(); canvas.style.cursor = p ? 'pointer' : 'default'; }
    if (p) showTip(card(p), x, y); else tip.hidden = true;
  });
  canvas.addEventListener('mouseleave', () => { hover = null; tip.hidden = true; draw(); });
  canvas.addEventListener('click', ev => {
    const r = canvas.getBoundingClientRect(), p = hit(ev.clientX - r.left, ev.clientY - r.top);
    tip.hidden = true;
    if (p) select(p.id); else if (selected || finding) back();
  });
  marks.addEventListener('mouseover', ev => {
    const b = ev.target.closest('.fmark'); if (!b) return;
    setHoverFinding(b.dataset.f); showTip(findingCard(fById[b.dataset.f]), b.offsetLeft, b.offsetTop);
  });
  marks.addEventListener('mouseout', ev => { if (!ev.relatedTarget || !ev.relatedTarget.closest || !ev.relatedTarget.closest('.fmark')) { setHoverFinding(null); tip.hidden = true; } });
  marks.addEventListener('click', ev => { const b = ev.target.closest('.fmark'); if (b) { tip.hidden = true; openFinding(b.dataset.f); } });
  let dragging = false;
  const scrub = ev => { const r = tl.getBoundingClientRect(); stop(); setDay(dOf(ev.clientX - r.left)); };
  tl.addEventListener('pointerdown', ev => { dragging = true; tl.setPointerCapture(ev.pointerId); selected = null; finding = null; scrub(ev); });
  tl.addEventListener('pointermove', ev => { if (dragging) scrub(ev); });
  tl.addEventListener('pointerup', () => { dragging = false; });
  tl.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      ev.preventDefault(); stop();
      const n = ev.key === 'ArrowRight' ? sorted.find(([d]) => d > day) : sorted.filter(([d]) => d < day).pop();
      if (n) setDay(n[0]);
    }
  });
  document.addEventListener('keydown', ev => { if (ev.key === ' ' && ev.target === document.body) { ev.preventDefault(); toggle(); } if (ev.key === 'Escape' && (selected || finding)) back(); });

  // ---- play ---------------------------------------------------------------------------------------
  let raf = null, last = 0, dwell = 0;
  const icon = $('play-icon');
  function toggle() { playing ? stop() : start(); }
  function start() {
    playing = true; selected = null; finding = null; icon.setAttribute('d', 'M4 2.5h3v11H4zM9 2.5h3v11H9z'); $('play').setAttribute('aria-label', 'Pause');
    if (day >= TODAY) setDay(START, true);
    last = performance.now(); raf = requestAnimationFrame(tick);
  }
  function stop() { playing = false; cancelAnimationFrame(raf); icon.setAttribute('d', 'M4 2.5v11l9-5.5z'); $('play').setAttribute('aria-label', 'Play'); }
  function tick(t) {
    const dt = (t - last) / 1000; last = t;
    if (dwell > 0) { dwell -= dt; raf = requestAnimationFrame(tick); return; }
    const before = eventAt(day);
    const nd = fromYear(toYear(day) + dt * 2.2);
    const nxt = sorted.find(([d]) => d > day);
    if (nxt && nd >= nxt[0]) { setDay(nxt[0], true); dwell = 2.4; }
    else setDay(nd, true);
    if (day >= TODAY) { stop(); return; }
    raf = requestAnimationFrame(tick);
  }
  $('play').addEventListener('click', toggle);

  // ---- legend, theme, start -----------------------------------------------------------------------
  $('legend').innerHTML = V.eras.map(er => `<li><span class="sw" style="background:var(--${er.id})"></span>${esc(er.label)}</li>`).join('') +
    `<li><span class="sw" style="background:var(--bar-notyet)"></span>not yet written</li><li><span class="sw hatch"></span>text not held</li>`;
  document.addEventListener('themechange', () => { draw(); });
  let lastW = 0;
  new ResizeObserver(() => { if (wrap.clientWidth !== lastW) { lastW = wrap.clientWidth; layout(); drawTimeline(); } }).observe(wrap);
  layout(); drawTimeline();
  const h = location.hash.slice(1);
  if (/^\d{4}-\d\d-\d\d$/.test(h)) setDay(+h.replaceAll('-', '')); else setDay(TODAY);
  if (byId[h]) select(h); else if (fById[h]) openFinding(h);
})();
