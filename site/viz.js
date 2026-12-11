// The landing visualisation: every paragraph of the Constitution as a line, coloured by the event that
// wrote it; a timeline from 1966; a pane with the event or the provision. Data: data/viz.json (tools/gen_viz.py).
(async function () {
  const V = await (await fetch('data/viz.json')).json();
  const E = V.events, P = V.provisions;
  const START = 19660930, END = 20261231, TODAY = +document.body.dataset.today || 20261211;
  const $ = id => document.getElementById(id);
  const canvas = $('text-canvas'), ctx = canvas.getContext('2d'), wrap = $('cw'), tip = $('tip');
  const pane = $('pane'), tl = $('tl');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const fmt = d => `${d % 100} ${MONTHS[Math.floor(d / 100) % 100 - 1]} ${Math.floor(d / 10000)}`;
  const label = p => p.id.startsWith('sch') ? p.num : (p.id === 's20-29' ? 'ss 20–29' : 's ' + p.num);
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  // ---- time ---------------------------------------------------------------------------------------
  const toYear = d => { const y = Math.floor(d / 10000), m = Math.floor(d / 100) % 100, dd = d % 100; return y + (m - 1) / 12 + (dd - 1) / 365; };
  const fromYear = x => { const y = Math.floor(x), f = x - y, m = Math.min(12, Math.floor(f * 12) + 1), dd = Math.min(28, Math.floor((f * 12 - (m - 1)) * 30) + 1); return y * 10000 + m * 100 + dd; };
  let day = TODAY, playing = false, selected = null, hover = null, focusEvent = null;
  const exists = p => (p.from || START) <= day && (!p.until || day < p.until);
  const sorted = E.map((e, i) => [e.day, i]).sort((a, b) => a[0] - b[0]);
  const eventAt = d => { let k = null; for (const [ed, i] of sorted) if (ed <= d) k = i; return k; };

  // ---- colours ------------------------------------------------------------------------------------
  let C = {};
  function palette() {
    C = { base: css('--bar'), notyet: css('--bar-notyet'), unknown: css('--bar-unknown'), bg: css('--bg') };
    for (const er of V.eras) C[er.id] = css('--' + er.id);
  }
  const colourOf = owner => owner < 0 ? C.base : (E[owner].day <= day ? C[E[owner].era] : C.notyet);

  // ---- layout: lines flow left to right like text, wrapping; chapters start a new row ---------------
  let L = { pieces: [], h: 0 };
  let ROW = 4, GAP = 3, BARGAP = 5, CHGAP = 12;
  function layout() {
    const W = wrap.clientWidth, H = wrap.clientHeight;
    const narrow = W < 600; ROW = narrow ? 3 : 4; GAP = narrow ? 2 : 3; BARGAP = narrow ? 2 : 5; CHGAP = narrow ? 8 : 12;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // items: one per paragraph; Chapter III gets ten placeholders (its text before 1983 is not held)
    const items = []; let ch = null;
    for (const p of P) {
      if (p.chapter !== ch) { items.push({ brk: true }); ch = p.chapter; }
      if (p.id === 's20-29') { for (let i = 0; i < 10; i++) items.push({ p, unknown: true, len: 180 }); continue; }
      if (!p.text) continue;
      p.lines.forEach(runs => items.push({ p, runs, len: runs.reduce((a, r) => a + r[0], 0) }));
    }
    const chars = items.reduce((a, it) => a + (it.len || 0), 0), breaks = items.filter(i => i.brk).length;
    const rowsFit = Math.max(20, Math.floor((H - breaks * CHGAP) / (ROW + GAP)));
    let k = (rowsFit * W * 0.93) / chars;
    for (let pass = 0; pass < 6; pass++) {
      const r = place(items, W, k);
      if (r.h <= H || k < 0.01) { L = r; break; }
      k *= H / r.h * 0.98; L = r;
    }
    draw();
  }
  function place(items, W, k) {
    const pieces = []; let x = 0, y = 0, first = true;
    for (const it of items) {
      if (it.brk) { if (!first) { x = 0; y += ROW + GAP + CHGAP; } first = false; continue; }
      let remaining = Math.max(2, it.len * k), offset = 0;
      if (x > 0 && x + Math.min(remaining, 18) > W) { x = 0; y += ROW + GAP; }
      while (remaining > 0) {
        const room = W - x, w = Math.min(room, remaining);
        pieces.push({ it, x, y, w, from: offset / k, to: (offset + w) / k });
        offset += w; remaining -= w; x += w;
        if (remaining > 0) { x = 0; y += ROW + GAP; }
      }
      x += BARGAP; if (x > W - 10) { x = 0; y += ROW + GAP; }
    }
    return { pieces, h: y + ROW, k };
  }

  // ---- drawing ------------------------------------------------------------------------------------
  function draw() {
    palette();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const emph = selected ? new Set([selected]) : hover ? new Set([hover]) : focusEvent !== null ? new Set(E[focusEvent].changed) : null;
    for (const pc of L.pieces) {
      const p = pc.it.p;
      if (!exists(p) && !(pc.it.unknown && day < 19821231)) continue;
      if (pc.it.unknown && day >= 19821231) continue;
      ctx.globalAlpha = emph && !emph.has(p.id) ? 0.28 : 1;
      if (pc.it.unknown) { ctx.fillStyle = C.unknown; ctx.fillRect(pc.x, pc.y, pc.w, ROW); continue; }
      let c0 = 0;
      for (const [n, owner] of pc.it.runs) {
        const a = Math.max(c0, pc.from), b = Math.min(c0 + n, pc.to);
        if (b > a) { ctx.fillStyle = colourOf(owner); ctx.fillRect(pc.x + (a - pc.from) * L.k, pc.y, Math.max(0.6, (b - a) * L.k), ROW); }
        c0 += n; if (c0 >= pc.to) break;
      }
    }
    ctx.globalAlpha = 1;
  }
  function hit(x, y) {
    for (const pc of L.pieces) if (x >= pc.x - 1 && x <= pc.x + pc.w + 1 && y >= pc.y - 2 && y <= pc.y + ROW + 2) {
      const p = pc.it.p; if (exists(p) || (pc.it.unknown && day < 19821231)) return p;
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
    if (!selected && (changed || !fromPlay)) renderPane();
    if (selected) renderPane();
  }
  const oneLine = e => e.summary.split(/(?<=\.)\s/)[0];

  // ---- pane ---------------------------------------------------------------------------------------
  const intro = $('intro').innerHTML;
  function renderPane() {
    if (selected) return renderProvision(P.find(p => p.id === selected));
    if (focusEvent === null) { pane.innerHTML = intro; return; }
    const e = E[focusEvent], i = focusEvent;
    const prev = sorted.filter(([d]) => d < e.day).pop(), next = sorted.find(([d]) => d > e.day);
    const links = e.changed.map(id => { const p = P.find(q => q.id === id); return `<a href="#${id}" data-sel="${id}">${esc(label(p))}</a>`; }).join(', ');
    pane.innerHTML = `<p class="kicker"><span class="sw" style="background:var(--${e.era})"></span>${fmt(e.day)}</p>
      <h2>${esc(e.no)}</h2><p class="act-title">${esc(e.title)}</p><p>${esc(e.summary)}</p>
      ${e.changed.length ? `<p class="meta"><span>Changed</span> ${links}</p>` : ''}
      ${e.asThenNumbered ? `<p class="meta"><span>Also changed, as then numbered</span> ss ${e.asThenNumbered.join(', ')}. Their numbers today are not yet confirmed.</p>` : ''}
      ${e.dateNote ? `<p class="quiet">${esc(e.dateNote)}</p>` : ''}
      ${e.exact ? `<p class="quiet">Every word of this change is replayed by Lean.</p>` : ''}
      ${e.source ? `<p class="quiet"><a href="https://github.com/Zaangazowanie/bw-lean/blob/main/${esc(e.source)}">Source</a></p>` : ''}
      <nav class="stepper">${prev ? `<a href="#" data-day="${prev[0]}">← ${esc(E[prev[1]].no)}</a>` : '<span></span>'}${next ? `<a href="#" data-day="${next[0]}">${esc(E[next[1]].no)} →</a>` : ''}</nav>`;
  }
  function renderProvision(p) {
    if (!p) { selected = null; return renderPane(); }
    const acts = p.acts.map(i => `<li><span class="sw" style="background:var(--${E[i].era})"></span><a href="#" data-day="${E[i].day}">${esc(E[i].no)}</a> <span class="quiet">${fmt(E[i].day)}</span></li>`).join('');
    let html = '';
    if (p.id === 's20-29') html = '<p class="quiet">Chapter III, on citizenship, stood here until 31 December 1982. Its words are not held in this model.</p>';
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
    pane.innerHTML = `<p class="kicker"><a href="#" data-back>← Back</a> · Chapter ${esc(p.chapter)}</p>
      <h2>${esc(label(p))}. ${esc(p.heading)}</h2>
      ${acts ? `<ul class="acts">${acts}</ul>` : '<p class="quiet">No amendment recorded: these words are the 1966 text, as far as the record shows.</p>'}
      <div class="law">${html}</div>
      <p class="quiet">Today's words, coloured by the Act that wrote them. ${day < TODAY ? `Words written after ${fmt(day)} are shown faint.` : ''}</p>
      <p><a href="constitution/${esc(p.slug)}.html">Full page: text on any date since 2019, its Lean definition and theorems</a></p>`;
    pane.scrollTop = 0;
  }
  pane.addEventListener('click', ev => {
    const a = ev.target.closest('a'); if (!a) return;
    if (a.dataset.sel) { ev.preventDefault(); select(a.dataset.sel); }
    else if (a.dataset.day) { ev.preventDefault(); stop(); selected = null; setDay(+a.dataset.day); }
    else if ('back' in a.dataset) { ev.preventDefault(); selected = null; history.replaceState(null, '', location.pathname); draw(); renderPane(); }
  });
  function select(id) { selected = id; history.replaceState(null, '', '#' + id); draw(); renderPane(); }

  // ---- interaction --------------------------------------------------------------------------------
  canvas.addEventListener('mousemove', ev => {
    const r = canvas.getBoundingClientRect(), p = hit(ev.clientX - r.left, ev.clientY - r.top);
    const id = p ? p.id : null;
    if (id !== hover) { hover = id; if (!selected) draw(); canvas.style.cursor = p ? 'pointer' : 'default'; }
    if (p) { tip.hidden = false; tip.textContent = `${label(p)} · ${p.heading}`; tip.style.left = Math.min(ev.clientX - r.left + 12, r.width - 220) + 'px'; tip.style.top = (ev.clientY - r.top + 14) + 'px'; }
    else tip.hidden = true;
  });
  canvas.addEventListener('mouseleave', () => { hover = null; tip.hidden = true; if (!selected) draw(); });
  canvas.addEventListener('click', ev => {
    const r = canvas.getBoundingClientRect(), p = hit(ev.clientX - r.left, ev.clientY - r.top);
    if (p) select(p.id); else if (selected) { selected = null; history.replaceState(null, '', location.pathname); draw(); renderPane(); }
  });
  let dragging = false;
  const scrub = ev => { const r = tl.getBoundingClientRect(); stop(); setDay(dOf(ev.clientX - r.left)); };
  tl.addEventListener('pointerdown', ev => { dragging = true; tl.setPointerCapture(ev.pointerId); selected = null; scrub(ev); });
  tl.addEventListener('pointermove', ev => { if (dragging) scrub(ev); });
  tl.addEventListener('pointerup', () => { dragging = false; });
  tl.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      ev.preventDefault(); stop();
      const n = ev.key === 'ArrowRight' ? sorted.find(([d]) => d > day) : sorted.filter(([d]) => d < day).pop();
      if (n) setDay(n[0]);
    }
  });
  document.addEventListener('keydown', ev => { if (ev.key === ' ' && ev.target === document.body) { ev.preventDefault(); toggle(); } if (ev.key === 'Escape' && selected) { selected = null; draw(); renderPane(); } });

  // ---- play ---------------------------------------------------------------------------------------
  let raf = null, last = 0, dwell = 0;
  const icon = $('play-icon');
  function toggle() { playing ? stop() : start(); }
  function start() {
    playing = true; selected = null; icon.setAttribute('d', 'M4 2.5h3v11H4zM9 2.5h3v11H9z'); $('play').setAttribute('aria-label', 'Pause');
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
  new ResizeObserver(() => { layout(); drawTimeline(); }).observe(wrap);
  layout(); drawTimeline();
  const h = location.hash.slice(1);
  if (/^\d{4}-\d\d-\d\d$/.test(h)) setDay(+h.replaceAll('-', '')); else setDay(TODAY);
  if (P.some(p => p.id === h)) select(h);
})();
