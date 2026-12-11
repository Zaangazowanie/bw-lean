#!/usr/bin/env python3
"""Parse the Botswana e-Laws page for the Constitution into sections.

Input: an HTML snapshot of https://elaws.gov.bw/constitution-of-botswana/constitution-of-botswana/
Output: JSON list of provisions {id, num, heading, chapter, chapterTitle, part, text, notes}.
`text` is plain text: one paragraph per line, list items keep their "(a)" labels.
`notes` are the publisher's amendment annotations, e.g. "9 of 2005, s. 3."
"""
import html, json, re, sys

LEAK = re.compile(r'\s*((?:\d+ of \d{4}|S\.I\. ?\d+[/,] ?\d{4})[^">]*?)\s*">\s*|\s*">\s*')

def clean(fragment):
    t = re.sub(r'<br\s*/?>', ' ', fragment)
    t = re.sub(r'<[^>]+>', '', t)
    t = html.unescape(t).replace('\xa0', ' ')
    # botswanalaws.com (2019) leaks the annotation tooltip into the text: '16 of 1997, s. 3. ">'.
    t = LEAK.sub(' ', t)
    return re.sub(r'\s+', ' ', t).strip()

def parse(src):
    s = open(src, encoding='utf-8').read()
    start = re.search(r'<p class="Level-Centeredblue">\s*CHAPTER I\s*<br', s).start()
    end = s.find('</article>', start)
    body = s[start:end if end > 0 else len(s)]
    # A paragraph ends at </p>, or at </td> (botswanalaws.com leaves the last table cell unclosed).
    paras = re.findall(r'<p(?: class="([^"]*)")?>(.*?)(?:</p>|</td>)', body, flags=re.S)
    out, cur = [], None
    chapter = chapterTitle = part = partTitle = ''
    schedule = None
    for cls, inner in paras:
        cls = cls or ''
        txt = clean(inner)
        if not txt:
            continue
        if cls == 'Level-Centeredblue':
            m = re.match(r'(CHAPTER [IVXL]+)\s*(.*?)\s*(\(ss? [^)]*\))?$', txt)
            if m:
                chapter, chapterTitle, part, partTitle = m.group(1).split()[1], m.group(2), '', ''
                continue
            m = re.match(r'(PART [IVXL]+)\s*(.*?)\s*(\(ss? [^)]*\))?$', txt)
            if m:
                part, partTitle = m.group(1).split()[1], m.group(2)
                continue
        m = re.match(r'^(FIRST|SECOND|THIRD|FOURTH|FIFTH) SCHEDULE TO THE CONSTITUTION', txt)
        if m:
            schedule = m.group(1).lower()
            cur = {'id': f'sch-{schedule}', 'num': f'{m.group(1).title()} Schedule', 'heading': '',
                   'chapter': 'Schedules', 'chapterTitle': 'Schedules', 'part': '', 'partTitle': '',
                   'lines': [], 'notes': []}
            out.append(cur)
            continue
        if cls == 'Level-Iblue' and schedule is None:
            # e-Laws glitch (seen 11 Dec 2026): s 85's heading starts with a stray '“/>'.
            txt = re.sub(r'^[“"]/>\s*', '', txt)
            m = re.match(r'^(\d+[A-Z]?)(?: to (\d+))?(?: inclusive)?\.\s*(.*)$', txt)
            if m:
                num = m.group(1) + (f' to {m.group(2)}' if m.group(2) else '')
                sid = 's' + m.group(1) + (f'-{m.group(2)}' if m.group(2) else '')
                cur = {'id': sid, 'num': num, 'heading': m.group(3), 'chapter': chapter,
                       'chapterTitle': chapterTitle, 'part': part, 'partTitle': partTitle,
                       'lines': [], 'notes': []}
                out.append(cur)
                continue
        if cur is None:
            continue
        if txt.startswith('[*Editorial Note') or cur.get('inNote'):
            cur['notes'].append(txt)
            cur['inNote'] = not txt.endswith(']')
            continue
        if cls == 'Annote' or re.fullmatch(r'\[[^\[\]]*\d{4}[^\[\]]*\]', txt):
            cur['notes'].append(txt.strip('[] '))
            continue
        if cur['id'].startswith('sch-') and not cur['heading'] and txt.isupper():
            cur['heading'] = txt.capitalize()
            continue
        cur['lines'].append(txt)
    for p in out:
        p['text'] = '\n'.join(p.pop('lines'))
        p.pop('inNote', None)
        # A repealed section printed as a bracketed note in place of its heading (s 107).
        if p['heading'].startswith('[') and not p['text']:
            p['notes'].append(p['heading'].strip('[] '))
            p['heading'] = '(repealed)'
        p['repealed'] = p['heading'] == '(repealed)' or p['heading'].startswith('[Repealed') or p['id'] == 's20-29'
    return out

if __name__ == '__main__':
    ps = parse(sys.argv[1])
    json.dump(ps, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
    print(len(ps), 'provisions;', sum(len(p['text'].encode()) for p in ps), 'bytes')
