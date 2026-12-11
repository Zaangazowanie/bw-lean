// Text "as at" a date: the same replay Lean checks (LawCore.Provision.asAt), done in the browser.
(function () {
  const H = JSON.parse(document.getElementById('hist').textContent);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const law = document.getElementById('law'), input = document.getElementById('asat');
  const msg = document.getElementById('asatmsg'), marks = document.getElementById('marks');
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  // Indent levels, the same rule as line_classes() in site/build.py.
  const ROMAN = /^\((?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii|xiv|xv)\)/;
  function classes(lines) {
    let last = '';
    return lines.map(ln => {
      const m = ln.match(/^\(([a-z]+)\)/);
      if (m) {
        const lab = m[1], follows = last && lab.length === 1 && lab.charCodeAt(0) === last.charCodeAt(0) + 1;
        if (ROMAN.test(ln) && !follows) return 'l2';
        last = lab; return 'l1';
      }
      if (/^Provided/.test(ln)) return 'prov';
      if (/^\(\d+\)/.test(ln)) last = '';
      return '';
    });
  }
  // Replay edits up to `day`, keeping a marker run per byte: 0 = unchanged, 1 = inserted.
  function asAt(day) {
    let b = Array.from(enc.encode(H.base)), m = b.map(() => 0);
    for (const e of H.edits) {
      if (e.day > day) continue;
      const o = enc.encode(e.old), n = Array.from(enc.encode(e.new));
      for (let i = 0; i < o.length; i++) if (b[e.pos + i] !== o[i]) throw new Error('edit does not fit');
      b.splice(e.pos, o.length, ...n); m.splice(e.pos, o.length, ...n.map(() => 1));
    }
    return { bytes: b, mark: m };
  }
  function render() {
    const d = input.value || '';
    const day = +d.replaceAll('-', '');
    if (day && day < H.since) { msg.textContent = 'Before 26 May 2019 this model does not yet hold the words.'; return; }
    const r = asAt(day || 99999999);
    let html = '', cur = [], on = 0, chunks = [];
    const flush = () => { if (cur.length) { const t = esc(dec.decode(new Uint8Array(cur))); chunks.push(on ? '<ins>' + t + '</ins>' : t); cur = []; } };
    for (let i = 0; i < r.bytes.length; i++) {
      const mk = marks.checked ? r.mark[i] : 0;
      if (mk !== on) { flush(); on = mk; }
      cur.push(r.bytes[i]);
    }
    flush();
    const text = chunks.join('');
    const lines = text.split('\n'), cs = classes(lines.map(ln => ln.replace(/<\/?ins>/g, '')));
    html = lines.map((ln, i) => cs[i] ? `<p class="${cs[i]}">${ln}</p>` : `<p>${ln}</p>`).join('');
    law.innerHTML = html || '<p><i>Repealed.</i></p>';
    const n = H.edits.filter(e => e.day <= day).length;
    msg.textContent = n ? `${n} of ${H.edits.length} recorded changes applied.` : 'As printed on 26 May 2019.';
    document.querySelectorAll('.edits li').forEach(li => li.style.opacity = (+li.dataset.day <= day ? 1 : .45));
  }
  input.addEventListener('change', render); marks.addEventListener('change', render);
  document.querySelectorAll('.asat button[data-d]').forEach(b => b.onclick = () => { input.value = b.dataset.d; render(); });
  document.getElementById('today').onclick = () => { input.value = input.max; render(); };
  if (location.hash.match(/^#\d{4}-\d\d-\d\d$/)) { input.value = location.hash.slice(1); }
  render();
})();
