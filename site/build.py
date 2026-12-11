#!/usr/bin/env python3
"""Build the static site for bwlean.michaelponcana.com into site/dist/.

Inputs: data/constitution.json (generator), data/stats.json (tools/stats.py),
data/lean-export.json (Export.lean, computed by Lean), the .lean sources (for theorem text).
"""
import html, json, os, re, shutil, sys, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from keys import key
OUT = os.path.join(ROOT, 'site/dist')
REPO = 'https://github.com/Zaangazowanie/bw-lean'
COMMIT = os.environ.get('GITHUB_SHA', 'main')
E = html.escape

cons = json.load(open(os.path.join(ROOT, 'data/constitution.json')))
stats = json.load(open(os.path.join(ROOT, 'data/stats.json')))['stats']
lex = json.load(open(os.path.join(ROOT, 'data/lean-export.json')))
assert lex['mutantsKilled'] == lex['mutants'], 'Lean says some mutants survived'
for p in cons:
    n, s = key(p['id'])
    x = lex['provisions'][f'{n}:{s}']
    assert x['ok'] and x['refsResolve'], p['id']
    p.update(tier=x['tier'], tierInclusive=x['tierInclusive'], derogable=x['derogable'])
    p['slug'] = p['id'].replace('sch-', 'schedule-')

# ---- theorems from the sources (this repo, and the shared core as fetched by Lake) --------------
CORE = os.path.join(ROOT, '.lake/packages/LawLean')
CORE_REV = next(p['rev'] for p in json.load(open(os.path.join(ROOT, 'lake-manifest.json')))['packages'] if p['name'] == 'LawLean')
CORE_REPO = 'https://github.com/Zaangazowanie/law-lean-core'
THMS = []
for dirpath, _, fs in list(os.walk(ROOT)) + list(os.walk(os.path.join(CORE, 'LawLean'))):
    in_core = dirpath.startswith(CORE)
    if not in_core and ('.lake' in dirpath or 'site' in dirpath):
        continue
    for f in fs:
        if not f.endswith('.lean') or f in ('Audit.lean', 'Export.lean'):
            continue
        path = os.path.join(dirpath, f); rel = os.path.relpath(path, CORE if in_core else ROOT)
        src = open(path, encoding='utf-8').read()
        # A statement ends at ':=' or at the first equation-compiler line ('| 0, ...').
        for m in re.finditer(r'(?:/--((?:(?!-/).)*?)-/\s*)?^theorem (\S+)(.*?)(?::=|\n\s*\|)', src, re.S | re.M):
            line = src[:m.start(2)].count('\n') + 1
            stmt = ' '.join(m.group(3).split())
            THMS.append({'name': m.group(2), 'doc': ' '.join((m.group(1) or '').split()), 'stmt': stmt,
                         'file': rel, 'line': line, 'module': rel[:-5].replace('/', '.'),
                         'url': f'{CORE_REPO}/blob/{CORE_REV}/{rel}#L{line}' if in_core else f'{REPO}/blob/{COMMIT}/{rel}#L{line}'})
THMS.sort(key=lambda t: (t['module'], t['line']))
assert len(THMS) == stats['theorems'], (len(THMS), stats['theorems'])
WHOLE = ['all_replay', 'refs_resolve_today', 'refs_resolve_2019', 'mutants_all_killed', 'keys_unique', 'matches_index']

def thms_for(p):
    n, s = key(p['id'])
    label = p['num']
    # "s 89" in a doc or `s 89` in Lean, "s' 51 1" for 51A, or the generated name p_s89.
    pats = [rf'\bs {n}\b(?![\dA-Z])' if not s else rf"\bs' {n} {s}\b", rf"\bp_{re.escape(p['id'])}\b",
            rf'\bs {re.escape(label)}(?![\dA-Z])']
    if p['id'].startswith('sch-second'):
        pats.append(r'Second Schedule')
    out = []
    for t in THMS:
        blob = t['stmt'] + ' ' + t['doc'] + ' ' + t['name']
        if any(re.search(x, blob) for x in pats) or re.search(rf'\b{p["id"]}_', t['name']):
            out.append(t)
    return out

def tier_label(t):
    return {'referendum': 'Referendum + ⅔', 'twoThirds': 'Two-thirds', 'ordinary': 'Ordinary Act'}[t]

def tier_tip(t):
    return {'referendum': 'To change it: two Assembly votes three months apart, two-thirds of all Members, and a majority in a referendum (s 89(3)(b), (4)).',
            'twoThirds': 'To change it: two Assembly votes three months apart and two-thirds of all Members; no referendum (s 89(3)(a)).',
            'ordinary': 'Can be changed by an ordinary Act of Parliament (s 89(1)), after 30 days in the Gazette and referral to Ntlo ya Dikgosi (s 88(2)).'}[t]

ROMAN_RE = re.compile(r'^\((?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii|xiv|xv)\)')

def line_classes(lines):
    """Indent levels: (a) letters one step, (i) roman numerals two. "(i)", "(v)" and "(x)" are letters
    only when they continue a lettered list ((h), (u), (w)); otherwise roman. Same rule in asat.js."""
    out, last_letter = [], ''
    for ln in lines:
        m = re.match(r'^\(([a-z]+)\)', ln)
        cls = ''
        if m:
            lab = m.group(1)
            follows = last_letter and len(lab) == 1 and ord(lab) == ord(last_letter) + 1
            if ROMAN_RE.match(ln) and not follows:
                cls = 'l2'
            else:
                cls = 'l1'; last_letter = lab
        elif ln.startswith('Provided'):
            cls = 'prov'
        elif re.match(r'^\(\d+\)', ln):
            last_letter = ''
        out.append(cls)
    return out

def fmt_law(text):
    lines = text.split('\n')
    return '\n'.join(f'<p class="{c}">{E(ln)}</p>' if c else f'<p>{E(ln)}</p>' for ln, c in zip(lines, line_classes(lines)))

def doc_html(s):
    return re.sub(r'`([^`]+)`', r'<code>\1</code>', E(s))

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;600;700&family=JetBrains+Mono:wght@400;600&'
         'family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">')

def page(title, body, rel='', cur='', desc='The Constitution of Botswana (Molaotheo wa Botswana) as a formal model in Lean 4: every section, every dated change since 2019, checked.'):
    nav = [('', 'Home'), ('constitution/', 'Constitution'), ('findings.html', 'Findings'), ('theorems.html', 'Theorems'),
           ('search.html', 'Search'), ('verify.html', 'Verify it')]
    links = ''.join(f'<a href="{rel}{h}"{" aria-current=page" if h == cur else ""}>{t}</a>' for h, t in nav)
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(title)}</title><meta name="description" content="{E(desc)}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' fill='%236da9d2'/%3E%3Crect y='6' width='16' height='4' fill='%23111'/%3E%3Crect y='5' width='16' height='1' fill='%23fff'/%3E%3Crect y='10' width='16' height='1' fill='%23fff'/%3E%3C/svg%3E">
{FONTS}<link rel="stylesheet" href="{rel}style.css"></head><body>
<div class="band"></div>
<header class="top"><a class="brand" href="{rel or './'}">bw-lean<small>Molaotheo wa Botswana · in Lean 4</small></a><nav class="main">{links}</nav></header>
<main>{body}</main>
<footer>A formal model of the text, <b>not legal advice</b>. Text: Botswana e-Laws, Attorney General's Chambers (retrieved 11 Dec 2026); 2019 text: botswanalaws.com via the Internet Archive.
Official texts are outside copyright (Copyright and Neighbouring Rights Act, Cap. 68:02, s 6(2)(b)); the printed Gazette is authoritative. Code MIT · <a href="{REPO}">source</a> ·
idea from <a href="https://github.com/Kuberwastaken/leanvidhan">Leanvidhan</a> (India) · sister project <a href="https://rsalean.michaelponcana.com">rsa-lean</a> (South Africa).</footer>
<div class="band thin"></div></body></html>'''

def write(path, s):
    full = os.path.join(OUT, path); os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, 'w', encoding='utf-8').write(s)

SEAL = '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/><circle cx="17" cy="17" r="11" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11.5 17.5l3.6 3.6 7.4-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'

def lean_def_line(p):
    ch = {'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6, 'VII': 7, 'VIII': 8, 'IX': 9, 'Schedules': 10}[p['chapter']]
    f = f'BwLean/Text/Ch{ch:02d}.lean'
    src = open(os.path.join(ROOT, f), encoding='utf-8').read()
    name = 'p_' + re.sub(r'[^0-9A-Za-z]', '_', p['id'])
    i = src.find(f'def {name} :')
    return f, src[:i].count('\n') + 1, name

def build():
    if os.path.exists(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    shutil.copy(os.path.join(ROOT, 'site/style.css'), OUT)
    shutil.copy(os.path.join(ROOT, 'site/asat.js'), OUT)
    shutil.copy(os.path.join(ROOT, 'site/search.js'), OUT)
    built = datetime.datetime.now(datetime.timezone.utc).strftime('%d %b %Y %H:%M UTC')
    st = stats

    # ---- sections ----
    for i, p in enumerate(cons):
        f, line, name = lean_def_line(p)
        ts = thms_for(p)
        prev = cons[i - 1] if i else None; nxt = cons[i + 1] if i + 1 < len(cons) else None
        title = p['num'] if p['id'].startswith('sch') else f'Section {p["num"]}'
        edits = ''.join(f'<li data-day="{e["day"]}"><span class="d">{e["day"] // 10000}-{e["day"] // 100 % 100:02d}-{e["day"] % 100:02d}</span> '
                        f'{"<b>" + E(e["source"]) + "</b>" if e["source"].startswith("Constitution") else E("publisher revision")}<br>'
                        f'<del>{E(e["old"]) or "∅"}</del> → <ins>{E(e["new"]) or "∅"}</ins></li>' for e in p['edits'])
        refs = ''.join(f'<a class="pill" href="{c["slug"]}.html">{"s " + c["num"] if not c["id"].startswith("sch") else c["num"]}</a>'
                       for r in p['refs'] for c in cons if c['id'] == r)
        backrefs = ''.join(f'<a class="pill" href="{c["slug"]}.html">{"s " + c["num"] if not c["id"].startswith("sch") else c["num"]}</a>'
                           for c in cons if p['id'] in c['refs'])
        thm_html = ''.join(f'<div class="thm"><a href="{t["url"]}">{E(t["name"])}</a><p>{doc_html(t["doc"][:280])}</p></div>' for t in ts)
        notes = ''.join(f'<li>{E(n)}</li>' for n in p['notes'])
        tierwarn = ''
        if p['tier'] != p['tierInclusive']:
            tierwarn = f'<p class="notes"><span class="tag warn">open question</span> On the reading that lettered sections fall inside "inclusive" ranges, this section is <b>{tier_label(p["tierInclusive"])}</b>. Lean shows the readings differ only here and at the other lettered section; it does not decide which is right.</p>'
        payload = json.dumps({'base': p['base'], 'today': p['text'], 'since': 20190526,
                              'edits': [{'day': e['day'], 'pos': e['pos'], 'old': e['old'], 'new': e['new']} for e in p['edits']]}, ensure_ascii=False)
        body = f'''<div class="crumbs"><a href="./">Constitution</a> · Chapter {E(p["chapter"])}{" · " + E(p["chapterTitle"]) if p["chapter"] != "Schedules" else ""}</div>
<div class="secgrid"><article>
<div class="sechead rise"><div class="num">{E(p["num"]) if not p["id"].startswith("sch") else "§"}</div><h1>{E(p["heading"] if not p["id"].startswith("sch") else p["num"] + ": " + p["heading"])}</h1></div>
<div class="asat rise d1"><label>Text as at <input type="date" id="asat" min="2019-05-26" max="{datetime.date.today().isoformat()}" value="{datetime.date.today().isoformat()}"></label>
<button type="button" data-d="2019-05-26">26 May 2019</button><button type="button" id="today">Today</button>
<label><input type="checkbox" id="marks"> mark changes</label><span class="msg" id="asatmsg"></span></div>
<div class="law rise d2" id="law">{fmt_law(p["text"]) if p["text"] else '<p><i>Repealed.</i></p>'}</div>
<script type="application/json" id="hist">{payload.replace("</", "<\\/")}</script>
<h3>In Lean</h3>
<pre class="lean">-- {E(f)}, line {line}
def {E(name)} : Provision  -- {len(p["edits"])} dated edit{"s" if len(p["edits"]) != 1 else ""}, {len(p["refs"])} reference{"s" if len(p["refs"]) != 1 else ""}

-- checked for this section, among all 122 (BwLean/Constitution.lean):
theorem all_replay        : constitution.all Provision.ok = true
theorem refs_resolve_today : allRefsResolve constitution 20261211 = true</pre>
<p class="notes"><a href="{REPO}/blob/{COMMIT}/{f}#L{line}">Read the definition on GitHub</a></p>
<div class="prevnext">{f'<a href="{prev["slug"]}.html">← {E("s " + prev["num"] if not prev["id"].startswith("sch") else prev["num"])} {E(prev["heading"][:40])}</a>' if prev else '<span></span>'}{f'<a href="{nxt["slug"]}.html">{E("s " + nxt["num"] if not nxt["id"].startswith("sch") else nxt["num"])} {E(nxt["heading"][:40])} →</a>' if nxt else ''}</div>
</article>
<aside class="side">
<div class="seal rise d3">{SEAL}<div><b>Checked by Lean</b><span>2019 text + {len(p["edits"])} edit{"s" if len(p["edits"]) != 1 else ""} = today's text; every reference resolves.</span></div></div>
<h4>To change this section</h4><p><span class="tag {"warn" if p["tier"] == "referendum" else "blue" if p["tier"] == "twoThirds" else ""}">{tier_label(p["tier"])}</span></p><p class="notes">{tier_tip(p["tier"])}</p>{tierwarn}
{"<h4>Emergency derogation</h4><p class='notes'>One of only two sections a law may depart from in war or a declared emergency (s 16(1)), to the extent reasonably justifiable.</p>" if p["derogable"] else ""}
{f"<h4>Theorems about it</h4>{thm_html}" if ts else ""}
<h4>Amendment history{" (" + str(len(p["edits"])) + ")" if p["edits"] else ""}</h4>{f'<ul class="edits">{edits}</ul>' if edits else "<p class='notes'>Unchanged since 26 May 2019.</p>"}
{f"<h4>Publisher's amendment notes</h4><ul class='notes'>{notes}</ul>" if notes else ""}
{f"<h4>Refers to</h4><p>{refs}</p>" if refs else ""}{f"<h4>Referred to by</h4><p>{backrefs}</p>" if backrefs else ""}
</aside></div><script src="../asat.js"></script>'''
        write(f'constitution/{p["slug"]}.html', page(f'{title}: {p["heading"]} · Constitution of Botswana in Lean', body, rel='../', cur='constitution/'))

    # ---- table of contents ----
    chapters = []
    for p in cons:
        if not chapters or chapters[-1][0] != p['chapter']:
            chapters.append((p['chapter'], p['chapterTitle'], []))
        chapters[-1][2].append(p)
    toc = ''.join(f'''<section><h3>{"Chapter " + E(ch) if ch != "Schedules" else "Schedules"}{f"<em>{E(t)}</em>" if ch != "Schedules" else ""}</h3><ol>''' +
                  ''.join(f'<li><span class="n">{E(p["num"] if not p["id"].startswith("sch") else p["num"].split()[0][:3] + ".")}</span><a href="{p["slug"]}.html">{E(p["heading"])}</a><span class="t tier-{p["tier"]}" title="{E(tier_tip(p["tier"]))}">{ {"referendum": "ref", "twoThirds": "⅔", "ordinary": ""}[p["tier"]] }</span></li>' for p in ps) + '</ol></section>'
                  for ch, t, ps in chapters)
    body = f'''<h1 class="rise">Molaotheo wa Botswana<span class="tn">The Constitution of Botswana, section by section</span></h1>
<p class="lede rise d1">Every section, with its text as at any day since 26 May 2019, its Lean definition, the theorems that mention it and what it takes to change it.
Marks: <span class="tier-referendum">ref</span> needs a referendum and two-thirds; <span class="tier-twoThirds">⅔</span> needs two-thirds of all Members; unmarked, an ordinary Act.</p>
<div class="disclaimer">A formal model of the text, not legal advice. Check the Government Gazette for the authoritative text.</div>
<div class="toc">{toc}</div>'''
    write('constitution/index.html', page('The Constitution of Botswana in Lean', body, rel='../', cur='constitution/'))

    # ---- theorems ----
    rows, mod = '', None
    for t in THMS:
        if t['module'] != mod:
            mod = t['module']
            where = ' <span class="notes">(shared core, <a href="' + CORE_REPO + '">law-lean-core</a>)</span>' if mod.startswith('LawLean') else ''
            rows += f'<tr><td colspan="2"><h3 style="margin:18px 0 0">{E(mod)}{where}</h3></td></tr>'
        rows += f'<tr><td><a href="{t["url"]}">{E(t["name"])}</a></td><td>{doc_html(t["doc"]) or "<span class=notes>" + E(t["stmt"][:200]) + "</span>"}</td></tr>'
    body = f'''<h1 class="rise">{st["theorems"]} statements, all checked</h1>
<p class="lede rise d1">Every statement below is a Lean theorem. If any were false, or any proof had a gap, the build would fail and this page would not have been published.
Proofs use only Lean's three standard axioms: no <code>sorry</code>, no <code>native_decide</code> (checked by <code>tools/audit.sh</code> on every build).</p>
<table class="thms">{rows}</table>'''
    write('theorems.html', page('Theorems · bw-lean', body, cur='theorems.html'))

    # ---- search index ----
    idx = [{'s': p['slug'], 'n': p['num'], 'h': p['heading'], 'c': p['chapter'], 't': p['text']} for p in cons]
    write('search.json', json.dumps(idx, ensure_ascii=False))
    body = '''<h1 class="rise">Search<span class="tn">Batla · every word of the Constitution as printed today</span></h1>
<input class="searchbox" id="q" type="search" placeholder="e.g. Ntlo ya Dikgosi, referendum, freedom of expression" autofocus aria-label="Search the Constitution">
<p class="notes" id="count"></p><ul class="hits" id="hits"></ul><script src="search.js"></script>'''
    write('search.html', page('Search · bw-lean', body, cur='search.html'))

    write('findings.html', page('Findings · bw-lean', open(os.path.join(ROOT, 'site/findings.html'), encoding='utf-8').read(), cur='findings.html'))
    write('verify.html', page('Verify it yourself · bw-lean', open(os.path.join(ROOT, 'site/verify.html'), encoding='utf-8').read().replace('{REPO}', REPO).replace('{BUILT}', built).replace('{COMMIT}', COMMIT[:10]), cur='verify.html'))
    landing = open(os.path.join(ROOT, 'site/index.html'), encoding='utf-8').read()
    for k, v in st.items():
        landing = landing.replace('{' + k + '}', f'{v:,}' if isinstance(v, int) else str(v))
    landing = landing.replace('{REPO}', REPO).replace('{BUILT}', built)
    write('index.html', page('bw-lean · The Constitution of Botswana in Lean 4', landing, cur=''))
    write('404.html', page('Not found · bw-lean', '<h1>Not found</h1><p><a href="/constitution/">Browse the Constitution</a> or <a href="/search.html">search</a>.</p>'))
    write('stats.json', json.dumps({**st, 'built': built, 'commit': COMMIT}, indent=1))
    print('built', len(os.listdir(os.path.join(OUT, 'constitution'))), 'section pages')

build()
