// Front page: findings as plain questions, a map of every section, the amendment history, and a
// drawer that opens a section or a finding. Data: data/viz.json (tools/gen_viz.py), data/info.json (build.py).
(async function () {
  const [V, I] = await Promise.all(['data/viz.json?v=a613eb4eb8', 'data/info.json?v=a613eb4eb8'].map(u => fetch(u).then(r => r.json())));
  const E = V.events, P = V.provisions, INFO = I.provisions, F = I.findings, TIERS = I.tiers;
  const byId = Object.fromEntries(P.map(p => [p.id, p]));
  const fById = Object.fromEntries(F.map(f => [f.id, f]));
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const fmt = d => `${d % 100} ${MONTHS[Math.floor(d / 100) % 100 - 1]} ${Math.floor(d / 10000)}`;
  const label = p => p.id.startsWith('sch') ? p.num : (p.id === 's20-29' ? 'ss 20–29' : 's ' + p.num);
  const tileText = p => p.id === 'sch-first' ? 'Sch 1' : p.id === 'sch-second' ? 'Sch 2' : p.id === 's20-29' ? '20–29' : p.num;
  const secLink = id => `<a href="#${id}" data-open="${id}">${esc(label(byId[id]))}</a>`;
  const isAct = e => e.id !== 'rev-2026';
  const gone = p => p.repealed || !p.text;

  // ---- 1. findings: the six that matter most as cards, the rest as a list -----------------------
  const TOP = ['entrenched', 's35-duties', 'two-thirds', 'emergency', 'concourt-bill', 'bill-of-rights'];
  const card = f => `<a class="card" href="#${f.id}" data-open="${f.id}"><span class="big">${esc(f.big)}</span>
      <span class="q">${esc(f.q)}</span><span class="plain">${esc(f.plain)}</span><span class="go">Read more</span></a>`;
  $('cards').innerHTML = TOP.map(id => card(fById[id])).join('');
  $('more').innerHTML = F.filter(f => !TOP.includes(f.id)).map(f =>
    `<li><a href="#${f.id}" data-open="${f.id}"><span class="mb">${esc(f.big)}</span><span>${esc(f.q)}</span></a></li>`).join('');
  const acts = E.filter(e => isAct(e) && !e.noEffect);
  $('nacts').textContent = new Set(acts.map(e => e.no.replace(/, part \d$/, ''))).size;

  // ---- 2. the section map ------------------------------------------------------------------------
  let mode = 'tier';
  const lastAct = p => { const k = p.acts.filter(i => isAct(E[i])).sort((a, b) => E[a].day - E[b].day).pop(); return k === undefined ? null : E[k]; };
  const colourOf = p => gone(p) ? 'var(--gone)' : mode === 'tier' ? `var(--t-${INFO[p.id].tier})` : (lastAct(p) ? `var(--${lastAct(p).era})` : 'var(--e1966)');
  function drawGrid() {
    const chapters = [];
    for (const p of P) { if (!chapters.length || chapters.at(-1).ch !== p.chapter) chapters.push({ ch: p.chapter, title: p.chapterTitle, ps: [] }); chapters.at(-1).ps.push(p); }
    $('grid').innerHTML = chapters.map(c => `<div class="row"><div class="rl"><span>${c.ch === 'Schedules' ? 'Schedules' : 'Chapter ' + esc(c.ch)}</span>${c.ch === 'Schedules' ? '' : esc(c.title)}</div>
      <div class="tiles">${c.ps.map(p => `<button type="button" class="tile${gone(p) ? ' gone' : ''}${INFO[p.id].tier !== INFO[p.id].tierInclusive ? ' open' : ''}" data-open="${p.id}" style="--c:${colourOf(p)}" aria-label="${esc(label(p))}: ${esc(p.heading)}">${esc(tileText(p))}</button>`).join('')}</div></div>`).join('');
    const live = P.filter(p => !gone(p));
    if (mode === 'tier') {
      const n = t => live.filter(p => INFO[p.id].tier === t).length;
      $('key').innerHTML = ['referendum', 'twoThirds', 'ordinary'].map(t => `<li><span class="sq" style="--c:var(--t-${t})"></span><b>${n(t)}</b> ${{ referendum: 'need a referendum and two-thirds', twoThirds: 'need two-thirds of all Members', ordinary: 'need only an ordinary Act' }[t]}</li>`).join('') +
        `<li><span class="sq open-k"></span>disputed: <a href="#entrenched" data-open="entrenched">see why</a></li>`;
    } else {
      const eras = V.eras.filter(er => er.id !== 'erev');
      $('key').innerHTML = eras.map(er => `<li><span class="sq" style="--c:var(--${er.id})"></span>${er.id === 'e1966' ? 'never amended' : esc(er.label)}</li>`).join('');
    }
  }
  document.querySelector('.seg').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    mode = b.dataset.mode;
    for (const x of document.querySelectorAll('.seg button')) x.setAttribute('aria-pressed', x === b);
    drawGrid();
  });
  // hover card
  const hov = $('hov'), grid = $('grid');
  grid.addEventListener('mouseover', ev => {
    const t = ev.target.closest('.tile'); if (!t) return;
    const p = byId[t.dataset.open], x = INFO[p.id], la = lastAct(p);
    hov.innerHTML = `<p class="hk">${esc(label(p))}</p><p class="hh">${esc(p.heading)}</p><p class="hs">${esc(x.short)}</p>
      <p class="hf">${gone(p) ? 'Repealed' : esc(TIERS[x.tier].label)}${la ? ' · last changed ' + Math.floor(la.day / 10000) : gone(p) ? '' : ' · never amended'}${x.findings.length ? ' · ' + x.findings.length + ' finding' + (x.findings.length > 1 ? 's' : '') : ''}</p>`;
    hov.hidden = false;
    const r = t.getBoundingClientRect(), g = grid.parentElement.getBoundingClientRect();
    const left = Math.min(r.left - g.left, g.width - 290);
    hov.style.left = Math.max(0, left) + 'px'; hov.style.top = (r.bottom - g.top + 8) + 'px';
  });
  grid.addEventListener('mouseleave', () => { hov.hidden = true; });

  // ---- 3. the history ----------------------------------------------------------------------------
  const items = [...E.filter(isAct), ...V.pending.map(b => ({ ...b, pending: true, no: b.title, era: 'pending', changed: [] }))].sort((a, b) => a.day - b.day);
  $('acts').innerHTML = items.map(e => `<li class="${e.noEffect ? 'noeffect' : ''}${e.pending ? ' pending' : ''}">
      <span class="yr">${Math.floor(e.day / 10000)}</span><span class="dot" style="--c:var(--${e.era})"></span>
      <div><p class="an">${esc(e.no)}${e.pending ? ' <span class="tag">pending</span>' : ''}</p><p class="as">${esc(e.summary)}</p>
      ${e.changed.length ? `<p class="ach">${e.changed.length > 14 ? `${e.changed.length} sections, mostly wording` : 'Changed ' + e.changed.map(secLink).join(', ')}</p>` : ''}</div></li>`).join('');

  // ---- the drawer --------------------------------------------------------------------------------
  const drawer = $('drawer'), body = $('dbody'), scrim = $('scrim');
  function lawHtml(p) {
    return p.text.split('\n').map((ln, li) => {
      let o = 0, out = '';
      for (const [n, owner] of p.lines[li]) {
        const s = esc(ln.slice(o, o + n)); o += n;
        out += owner < 0 ? s : `<span class="w" style="--c:var(--${E[owner].era})" title="${esc(E[owner].no)}">${s}</span>`;
      }
      const cls = /^\((?:ii|iii|iv|vi|vii|viii|ix|xi|xii)\)/.test(ln) ? 'l2' : /^\([a-z]\)/.test(ln) ? 'l1' : '';
      return `<p class="${cls}">${out}</p>`;
    }).join('');
  }
  function sectionHtml(p) {
    const x = INFO[p.id], tier = TIERS[x.tier];
    const history = p.acts.filter(i => isAct(E[i])).map(i => `<li><span class="sq" style="--c:var(--${E[i].era})"></span>${esc(E[i].no)} <span class="quiet">${fmt(E[i].day)}</span></li>`).join('');
    return `<p class="dk">${p.chapter === 'Schedules' ? 'Schedules' : 'Chapter ' + esc(p.chapter) + ' · ' + esc(p.chapterTitle)}</p>
      <h2>${esc(label(p))}. ${esc(p.heading)}</h2>
      <p class="summary">${esc(x.summary)}</p>
      <p class="quiet">Our plain-English summary. It leaves out detail; Lean checks the text below, not this summary.</p>
      ${x.findings.length ? `<div class="dfind">${x.findings.map(id => `<a href="#${id}" data-open="${id}"><b>${esc(fById[id].big)}</b> ${esc(fById[id].q)}</a>`).join('')}</div>` : ''}
      ${gone(p) ? '' : `<dl class="kv"><div><dt>To change it</dt><dd>${esc(tier.label)}. <span class="quiet">${esc(tier.tip.replace(/^To change it: /, ''))}</span>
        ${x.tier !== x.tierInclusive ? `<br><a href="#entrenched" data-open="entrenched">Disputed: it may need ${esc(TIERS[x.tierInclusive].label.toLowerCase())}</a>` : ''}</dd></div>
        ${x.derogable ? `<div><dt>In an emergency</dt><dd>One of only two sections a law may depart from in war or a declared emergency.</dd></div>` : ''}
        <div><dt>Amended by</dt><dd>${history ? `<ul class="hist">${history}</ul>` : 'Never amended, as far as the record shows.'}</dd></div></dl>`}
      ${p.text ? `<details class="exp"><summary>Full text${history ? ', with each amendment\'s words underlined in its colour' : ''}</summary><div class="law">${lawHtml(p)}</div></details>` : ''}
      ${x.thms.length ? `<details class="exp"><summary>Facts Lean proved about it (${x.thms.length})</summary>${x.thms.map(t => `<div class="thm"><a href="${esc(t.url)}"><code>${esc(t.name)}</code></a>${t.doc ? `<p>${esc(t.doc)}</p>` : ''}</div>`).join('')}</details>` : ''}
      ${x.refs.length || x.refBy.length ? `<details class="exp"><summary>Linked sections</summary>
        ${x.refs.length ? `<p>It refers to ${x.refs.map(secLink).join(', ')}.</p>` : ''}${x.refBy.length ? `<p>It is referred to by ${x.refBy.map(secLink).join(', ')}.</p>` : ''}</details>` : ''}
      <p class="full"><a href="constitution/${esc(p.slug)}.html">Open the full page for ${esc(label(p))} →</a></p>`;
  }
  function findingHtml(f) {
    return `<p class="dk">Finding · ${esc(f.kind)}</p><p class="dbig">${esc(f.big)}</p><h2>${esc(f.q)}</h2>
      <p class="summary">${esc(f.plain)}</p>
      <details class="exp" open><summary>The detail</summary><div class="fbody">${f.body}</div></details>
      <p class="secs"><span>Sections involved</span>${f.sections.map(secLink).join(', ')}</p>
      ${f.thms.length ? `<p class="secs"><span>Proved by</span>${f.thms.map(t => `<a href="${esc(t.url)}"><code>${esc(t.name)}</code></a>`).join(' ')}</p>` : ''}`;
  }
  let lastFocus = null;
  function open(id, push = true) {
    const html = byId[id] ? sectionHtml(byId[id]) : fById[id] ? findingHtml(fById[id]) : null;
    if (!html) return;
    if (!drawer.classList.contains('on')) lastFocus = document.activeElement;
    body.innerHTML = html; drawer.scrollTop = 0;
    drawer.classList.add('on'); drawer.setAttribute('aria-hidden', 'false'); scrim.hidden = false; hov.hidden = true;
    document.body.classList.add('locked');
    if (push) history.replaceState(null, '', '#' + id);
    drawer.focus({ preventScroll: true });
  }
  function close() {
    drawer.classList.remove('on'); drawer.setAttribute('aria-hidden', 'true'); scrim.hidden = true;
    document.body.classList.remove('locked');
    history.replaceState(null, '', location.pathname);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  document.addEventListener('click', ev => {
    const a = ev.target.closest('[data-open]'); if (!a) return;
    ev.preventDefault(); open(a.dataset.open);
  });
  $('close').addEventListener('click', close); scrim.addEventListener('click', close);
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && drawer.classList.contains('on')) close(); });

  drawGrid();
  const h = decodeURIComponent(location.hash.slice(1));
  if (byId[h] || fById[h]) open(h, false);
})();
