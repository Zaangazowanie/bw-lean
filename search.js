(async function () {
  const idx = await (await fetch('search.json?v=a613eb4eb8')).json();
  const q = document.getElementById('q'), hits = document.getElementById('hits'), count = document.getElementById('count');
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  function run() {
    const v = q.value.trim().toLowerCase();
    history.replaceState(null, '', v ? '#' + encodeURIComponent(v) : location.pathname);
    if (v.length < 2) { hits.innerHTML = ''; count.textContent = ''; return; }
    const words = v.split(/\s+/);
    const res = [];
    for (const p of idx) {
      const hay = (p.h + '\n' + p.t).toLowerCase();
      if (!words.every(w => hay.includes(w))) continue;
      const score = (p.h.toLowerCase().includes(v) ? 100 : 0) + hay.split(words[0]).length;
      const i = p.t.toLowerCase().indexOf(words[0]);
      const snip = i < 0 ? p.t.slice(0, 180) : (i > 80 ? '…' : '') + p.t.slice(Math.max(0, i - 80), i + 160) + '…';
      res.push({ p, score, snip });
    }
    res.sort((a, b) => b.score - a.score);
    const re = new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
    count.textContent = res.length + (res.length === 1 ? ' provision' : ' provisions');
    hits.innerHTML = res.slice(0, 60).map(({ p, snip }) =>
      `<li><a class="h" href="constitution/${p.s}.html">${p.s.startsWith('schedule') ? esc(p.n) : 's ' + esc(p.n)} · ${esc(p.h).replace(re, '<mark>$1</mark>')}</a>
       <div class="x">${esc(snip).replace(re, '<mark>$1</mark>')}</div></li>`).join('');
  }
  q.addEventListener('input', run);
  if (location.hash) { q.value = decodeURIComponent(location.hash.slice(1)); run(); }
})();
