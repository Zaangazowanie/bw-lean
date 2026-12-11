"""Cross-references to other provisions of this Constitution, found in a provision's text.

Counted: "section 89", "sections 30 to 44 inclusive", "sections 77, 78 and 79", "section 90(2)",
"the First Schedule". Not counted: references followed by "of the <Name> Act" (another statute),
"subsection"/"paragraph" (internal), and "this section".
"""
import re
OTHER_ACT = re.compile(r'^\s*(?:\([^)]*\)\s*)*of (?:the|that|any) (?![Cc]onstitution)[A-Z][\w ,()]*?Act|^\s*(?:\([^)]*\)\s*)*of (?:that|any) (?:law|Act)')
SEC = re.compile(r'\b[Ss]ections? ((?:\d+[A-Z]?(?:\(\d+\))*(?:\([a-z]+\))*(?:,\s*|\s+(?:and|or|to)\s+|\s+inclusive)*)+)')
NUM = re.compile(r'(\d+[A-Z]?)')

def refs(text, valid):
    out = []
    for m in SEC.finditer(text):
        if OTHER_ACT.match(text[m.end():m.end() + 80]):
            continue
        chunk = m.group(1)
        # expand "A to B"
        for a, b in re.findall(r'(\d+)\s+to\s+(\d+)', chunk):
            for n in range(int(a), int(b) + 1):
                out.append(f's{n}')
        chunk = re.sub(r'\(\d+\)|\([a-z]+\)', '', chunk)
        for n in NUM.findall(chunk):
            out.append(f's{n}')
    for name in ('First', 'Second'):
        if re.search(name + r' Schedule', text):
            out.append('sch-' + name.lower())
    # ranges like s20..s29 are printed as one block
    res = []
    for r in out:
        if r not in valid and re.fullmatch(r's2\d', r) and 's20-29' in valid:
            r = 's20-29'
        if r not in res:
            res.append(r)
    return res
