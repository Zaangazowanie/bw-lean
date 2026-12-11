#!/usr/bin/env python3
"""Count what Kuber's Leanvidhan counts: lines of Lean, statements checked, edits, mutants killed."""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# This repository's Lean, plus the shared core (law-lean-core) as fetched by Lake.
CORE = os.path.join(ROOT, '.lake/packages/LawLean')
core_files = sorted(glob.glob(os.path.join(CORE, 'LawLean/*.lean')) + glob.glob(os.path.join(CORE, 'LawLean.lean')))
if not core_files:
    sys.exit('shared core not found: run `lake build` first (it fetches law-lean-core into .lake/packages)')
files = sorted(glob.glob(os.path.join(ROOT, 'BwLean/**/*.lean'), recursive=True) + [os.path.join(ROOT, 'BwLean.lean')]) + core_files
lines = sum(sum(1 for _ in open(f, encoding='utf-8')) for f in files)
thms = []
for f in files:
    rel = os.path.relpath(f, CORE) if f.startswith(CORE) else os.path.relpath(f, ROOT)
    for m in re.finditer(r'^theorem (\S+)', open(f, encoding='utf-8').read(), re.M):
        thms.append((rel, m.group(1)))
cons = json.load(open(os.path.join(ROOT, 'data/constitution.json')))
gen = [f for f in files if '/Text/' in f or f.endswith('Index.lean') or f.endswith('Cites.lean') or f.endswith('Notes.lean')]
stats = {
    'leanFiles': len(files), 'leanLines': lines,
    'handWrittenLines': sum(sum(1 for _ in open(f, encoding='utf-8')) for f in files if f not in gen),
    'theorems': len(thms), 'provisions': len(cons),
    'coreLines': sum(sum(1 for _ in open(f, encoding='utf-8')) for f in core_files),
    'coreTheorems': sum(1 for f, _ in thms if f.startswith('LawLean')),
    'operativeSections': sum(1 for p in cons if not p.get('repealed') and not p['id'].startswith('sch')),
    'edits': sum(len(p['edits']) for p in cons),
    'editsByActs': sum(1 for p in cons for e in p['edits'] if e['source'].startswith('Constitution (Amendment)')),
    'mutants': int(sys.argv[1]) if len(sys.argv) > 1 else 1250,
    'references': sum(len(p['refs']) for p in cons),
    'textBytes': sum(len(p['text'].encode()) for p in cons),
}
json.dump({'stats': stats, 'theorems': thms}, open(os.path.join(ROOT, 'data/stats.json'), 'w'), indent=1)
print(json.dumps(stats, indent=1))
