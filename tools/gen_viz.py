#!/usr/bin/env python3
"""Build site/data/viz.json: every paragraph of today's Constitution, split into runs by the event
that wrote those words, for the landing-page visualisation.

Attribution, oldest first, later events overwrite earlier ones:
  1. spans from data/acts.json (whole sections, subsections, paragraphs, or exact words an Act wrote);
  2. exact byte-level edits replayed from 26 May 2019 (Act 1 of 2021, Act 29 of 2022, publisher revision),
     the same edits Lean checks.
Words with no event are the 1966 text as far as the record shows. Every locator must match exactly once
(or, for kind=words, at least once), or this script fails: nothing is guessed.
"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cons = json.load(open(os.path.join(ROOT, 'data/constitution.json')))
A = json.load(open(os.path.join(ROOT, 'data/acts.json')))
acts = A['acts']
idx = {a['id']: i for i, a in enumerate(acts)}
EXACT = {'Constitution (Amendment) Act, 2021 (Act 1 of 2021)': 'act-2021-1'}
def exact_event(source):
    if source.startswith('Constitution (Amendment) Act, 2021'): return 'act-2021-1'
    if source.startswith('Constitution (Amendment) Act, 2022'): return 'act-2022-29'
    return 'rev-2026'

def fail(msg):
    sys.exit('gen_viz: ' + msg)

def top_level_lines(text):
    """Start offsets of lines that begin a top-level subsection '(1)', '(2)', '(2A)' ..."""
    out, pos = [], 0
    for ln in text.split('\n'):
        if re.match(r'^\(\d+[A-Z]?\)', ln):
            out.append(pos)
        pos += len(ln) + 1
    return out

def locate(p, sp):
    t = p['text']; low = t.lower()
    k = sp['kind']
    if k == 'section':
        return [(0, len(t))]
    at = sp['at'].lower()
    hits = [m.start() for m in re.finditer(re.escape(at), low)]
    if k == 'words':
        return [(h, h + len(at)) for h in hits]
    if len(hits) != 1:
        fail(f'{sp} matched {len(hits)} times in {p["id"]}')
    h = hits[0]
    if k == 'line':
        a = t.rfind('\n', 0, h) + 1; b = t.find('\n', h)
        return [(a, len(t) if b < 0 else b)]
    if k == 'subsection':
        starts = top_level_lines(t)
        a = t.rfind('\n', 0, h) + 1
        if a not in starts: fail(f'{sp} is not at the start of a subsection in {p["id"]}')
        nxt = [s for s in starts if s > a]
        return [(a, (nxt[0] - 1) if nxt else len(t))]
    fail(f'unknown kind {k}')

def main():
    by_id = {p['id']: p for p in cons}
    owner = {p['id']: [-1] * len(p['text']) for p in cons}
    for p in cons:
        if any(ord(c) > 0xFFFF for c in p['text']): fail('astral character: JS offsets would differ')
    order = sorted(range(len(acts)), key=lambda i: acts[i]['day'])
    placed = {}
    for i in order:
        a = acts[i]
        for sp in a.get('spans', []):
            targets = [by_id[sp['sec']]] if 'sec' in sp else cons
            n = 0
            for p in targets:
                for s, e in locate(p, sp):
                    for j in range(s, e): owner[p['id']][j] = i
                    n += 1
                    placed.setdefault(a['id'], set()).add(p['id'])
            if n == 0: fail(f'{a["id"]}: {sp} matched nothing')
    # exact edits: replay 2019 -> today with per-character marks
    for p in cons:
        cur = list(p['base']); mark = [None] * len(cur)
        for e in p['edits']:
            b = 0; ci = 0
            # byte position -> character index in cur
            while b < e['pos']:
                b += len(cur[ci].encode()); ci += 1
            old = e['old']
            if ''.join(cur[ci:ci + len(old)]) != old: fail(f'{p["id"]}: exact edit does not fit')
            ev = exact_event(e['source'])
            cur[ci:ci + len(old)] = list(e['new']); mark[ci:ci + len(old)] = [ev] * len(e['new'])
        if ''.join(cur) != p['text']: fail(f'{p["id"]}: replay does not reach today')
        for j, m in enumerate(mark):
            if m: owner[p['id']][j] = idx[m]; placed.setdefault(m, set()).add(p['id'])
    out = []
    for p in cons:
        lines, pos = [], 0
        for ln in p['text'].split('\n'):
            runs, o = [], owner[p['id']][pos:pos + len(ln)]
            for j, v in enumerate(o):
                if runs and runs[-1][1] == v: runs[-1][0] += 1
                else: runs.append([1, v])
            lines.append(runs)
            pos += len(ln) + 1
        touched = sorted({a['id'] for a in acts if p['id'] in placed.get(a['id'], set()) or p['id'] in a.get('unplaced', []) or p['id'] in a.get('repeals', [])},
                         key=lambda x: acts[idx[x]]['day'])
        out.append({'id': p['id'], 'slug': p['slug'] if 'slug' in p else p['id'].replace('sch-', 'schedule-'), 'num': p['num'],
                    'heading': p['heading'], 'chapter': p['chapter'], 'chapterTitle': p['chapterTitle'],
                    'text': p['text'], 'lines': lines, 'acts': [idx[a] for a in touched],
                    'from': next((acts[idx[a]]['day'] for a in touched if p['id'] in acts[idx[a]].get('inserts', [])), 19660930),
                    'until': next((acts[idx[a]]['day'] for a in touched if p['id'] in acts[idx[a]].get('repeals', [])), None),
                    'repealed': p.get('repealed', False)})
    ev = [{k: a.get(k) for k in ('id', 'era', 'title', 'no', 'day', 'dateNote', 'summary', 'source', 'noEffect', 'unknown', 'asThenNumbered', 'exact')} |
          {'changed': sorted(placed.get(a['id'], set()) | set(a.get('unplaced', [])), key=lambda s: [x['id'] for x in cons].index(s)),
           'chars': sum(v == i for o in owner.values() for v in o)} for i, a in enumerate(acts)]
    os.makedirs(os.path.join(ROOT, 'site/data'), exist_ok=True)
    json.dump({'eras': A['eras'], 'events': ev, 'pending': A['pending'], 'provisions': out},
              open(os.path.join(ROOT, 'site/data/viz.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    tot = sum(len(p['text']) for p in cons)
    for i, a in enumerate(ev):
        print(f'{a["no"]:22} {a["day"]}  {a["chars"]:6} chars  {len(a["changed"]):3} provisions')
    print('characters attributed to an event:', sum(a['chars'] for a in ev), 'of', tot)

main()
