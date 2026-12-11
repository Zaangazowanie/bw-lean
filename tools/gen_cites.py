#!/usr/bin/env python3
"""Generate BwLean/Cites.lean (dated quotations) and BwLean/Notes.lean (annotation audit)."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from keys import lean_key
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ps = {p['id']: p for p in json.load(open(os.path.join(ROOT, 'data/constitution.json')))}

def lean_str(s):
    return '"' + s.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n') + '"'

def as_at(p, day):
    t = p['base'].encode()
    for e in p['edits']:
        if e['day'] <= day:
            o, n = e['old'].encode(), e['new'].encode()
            assert t[e['pos']:e['pos'] + len(o)] == o
            t = t[:e['pos']] + n + t[e['pos'] + len(o):]
    return t.decode()

# (name, provision, day, words, present?, doc)
CITES = [
 ('s58_57_before_2024', 's58', 20240904, '(a) 57 Elected Members', True, 'On 4 Sept 2024 the Assembly still had 57 Elected Members.'),
 ('s58_61_from_2024', 's58', 20240905, '(a) 61 Elected Members', True, 'From 5 Sept 2024 (Act 29 of 2022, S.I. 93 of 2024), 61.'),
 ('s58_61_today', 's58', 20261211, '(a) 61 Elected Members', True, 'And today: backs `assemblySize` in BwLean.Parliament.'),
 ('s58_six_specially_elected', 's58', 20261211, '(b) six Specially Elected Members', True, 'Six Specially Elected Members (Act 5 of 2016).'),
 ('s68_no_floor_crossing_rule_2020', 's68', 20210204, 'the Member resigns from the political party', False, 'Before 5 Feb 2021 an Elected Member could change party and keep the seat.'),
 ('s68_floor_crossing_vacates_2021', 's68', 20210205, 'the Member resigns from the political party', True, 'From 5 Feb 2021 (Act 1 of 2021) resigning from the party vacates the seat.'),
 ('s68_5_prints_1d', 's68', 20261211, 'shall not apply to subsection 1(d)', True, 'e-Laws prints "subsection 1(d)"; Act 1 of 2021 reads "subsection (1) (d)". A publisher slip, recorded not corrected.'),
 ('s103_intergrity_2019', 's103', 20190526, 'a person of intergrity', True, 'The 2019 consolidation misspelt "integrity" in s 103(1)(f) ...'),
 ('s103_integrity_today', 's103', 20261211, 'a person of integrity', True, '... and e-Laws has corrected it.'),
 ('s103_stray_gt_today', 's103', 20261211, 'term of office for two years:>', True, 'But e-Laws introduced a stray ">" in s 103: a publisher slip, recorded not corrected.'),
 ('s96_age_points_to_s88_2019', 's96', 20190526, 'such other age as may be prescribed for the purposes of section 88 of this Constitution', True, 'The s 96(6) proviso points to s 88 (introduction of Bills) for judges\' retirement age, which s 97 sets. Already so in 2019 ...'),
 ('s96_age_points_to_s88_today', 's96', 20261211, 'such other age as may be prescribed for the purposes of section 88 of this Constitution', True, '... and still so today.'),
 ('s116_director_of_prosecutions', 's116', 20261211, 'Auditor-General or Director of Prosecutions has', True, 's 116(3) names a "Director of Prosecutions"; the office created by s 51A is the Director of Public Prosecutions.'),
 ('s34_this_act', 's34', 20261211, 'first assumption of office of President after the commencement of this Act', True, 's 34(1) counts the ten years from "the commencement of this Act": words carried over from the amending Act.'),
 ('s8_law_30_of_1969_absent_2019', 's8', 20190526, 'any Law (30 of 1969) applicable', False, 'In 2019 s 8(3) read "any Law applicable to the taking of possession of minerals" ...'),
 ('s8_law_30_of_1969_today', 's8', 20261211, 'any Law (30 of 1969) applicable', True, '... and e-Laws has since spliced the citation "(30 of 1969)" into the sentence.'),
 ('s69_garbled_3b', 's69', 20261211, '(b) the circumstances and manner in which the conditions upon which any such application may be made', True, 's 69(3)(b) does not parse: two phrases run together.'),
 ('s89_two_thirds', 's89', 20261211, 'supported by the votes of not less than two-thirds of all the Members of the Assembly', True, 'Backs `twoThirds` in BwLean.Amendment.'),
 ('s89_three_months', 's89', 20261211, 'not less than three months after the previous voting', True, 'Backs `monthsBetweenVotes ≥ 3`.'),
 ('s89_gazette_30_days', 's89', 20261211, 'published in the Gazette not less than 30 days before', True, 'Backs `gazettedDaysBefore ≥ 30`.'),
 ('s89_list_b', 's89', 20261211, '(b) sections 57, 63 to 66 inclusive, 86 to 89 inclusive, 90(2) and (3), 91(2), (3), (4) and (5), and 92; Chapter VI;', True, 'Backs `listB`.'),
 ('s89_list_a', 's89', 20261211, '(a) Chapter II; sections 30 to 44 inclusive, 47 to 51 inclusive, and 56; sections 77 to 79 inclusive and section 85; Chapter VII; or sections 117 to 120 inclusive', True, 'Backs `listA`.'),
 ('s89_majority_of_electors', 's89', 20261211, 'the majority of the electors voting have approved the Bill', True, 'Backs `refOk`.'),
 ('s88_30_days', 's88', 20261211, 'a period of 30 days has elapsed from the date when the copy of the Bill was referred to the Ntlo ya Dikgosi', True, 'Backs `daysAfterReferral ≥ 30`.'),
 ('s88_any_constitutional_bill', 's88', 20261211, 'alter any of the provisions of this Constitution or affect', True, 'Every constitutional Bill goes to Ntlo ya Dikgosi.'),
 ('s94_excluding_presiding', 's94', 20261211, 'excluding the person presiding', True, 'Backs `twoThirdsBase`.'),
 ('s16_only_5_and_15', 's16', 20261211, 'in contravention of section 5 or 15 of this Constitution', True, 'Backs `derogable`.'),
 ('s16_five_days', 's16', 20261211, 'not more than five days after the commencement of his or her detention', True, 'Backs `statementDay ≤ 5`.'),
 ('s16_14_days', 's16', 20261211, 'not more than 14 days after the commencement of his or her detention', True, 'Backs `gazetteDay ≤ 14`.'),
 ('s17_7_days', 's17', 20261211, 'at the expiration of a period of seven days beginning with the date of publication', True, 'Backs `window true = 7`.'),
 ('s17_21_days', 's17', 20261211, 'at the expiration of a period of 21 days beginning with the date of publication', True, 'Backs `window false = 21`.'),
 ('s34_ten_years', 's34', 20261211, 'aggregate period not exceeding 10 years', True, 'Backs `mayServe`.'),
 ('s35_vp_assumes', 's35', 20261211, 'the Vice-President shall assume office as President', True, 's 35(1).'),
 ('s35_assembly_elects', 's35', 20261211, 'If the office of President becomes vacant, the National Assembly shall', True, 's 35(4), the other half of `s35_both_duties`.'),
 ('s35_ten_nominators', 's35', 20261211, 'by not less than 10 Members of the National Assembly', True, 'Backs `nominationValid`.'),
 ('s35_more_than_half', 's35', 20261211, 'more than one half of the total number of persons entitled to vote', True, 'Backs `elected`.'),
 ('s77_33_to_35', 's77', 20261211, 'not less than 33 nor more than 35 Members', True, 'Backs `ntlo_within_33_35`.'),
 ('s78_ghanzi_kgalagadi_option', 's78', 20261211, 'may not select Members under both subsections', True, 'Backs the two Booleans in `ntloSize`.'),
 ('s91_five_years', 's91', 20261211, 'shall continue for five years', True, 'Backs `lifeOk`.'),
 ('s91_extension_cap', 's91', 20261211, 'shall not be extended under this subsection for more than five years', True, 'Backs `max_life`.'),
]

out = ['import LawLean', 'import BwLean.Text', '/-! Dated quotations, checked against the text Lean holds for that day.',
       'Generated by tools/gen_cites.py. Each says "on this day this provision read, at this byte, exactly these words"',
       '(or, for a `false` entry, "nowhere contained these words"). The procedural models in BwLean.Amendment,',
       'Rights, Executive and Parliament take their numbers from these quotations. -/',
       'namespace BwLean.Cites', 'open LawLean BwLean.Text', '']
for name, pid, day, w, present, doc in CITES:
    p = ps[pid]; t = as_at(p, day)
    pname = 'p_' + re.sub(r'[^0-9A-Za-z]', '_', pid)
    out.append(f'/-- {doc} -/')
    if present:
        i = t.find(w); assert i >= 0 and t.find(w, i + 1) < 0, (name, i)
        pos = len(t[:i].encode())
        out.append(f'theorem {name} : {pname}.says {day} {pos} law!{lean_str(w)} = true := by decide +kernel\n')
    else:
        assert w not in t, name
        out.append(f'theorem {name} : ({pname}.asAt {day}).map (·.contains law!{lean_str(w)}) = some false := by decide +kernel\n')
out.append('end BwLean.Cites\n')
open(os.path.join(ROOT, 'BwLean/Cites.lean'), 'w').write('\n'.join(out))

# --- annotation audit ---------------------------------------------------------------------------
src = open(os.path.join(ROOT, 'sources/elaws-2026-12-11.html'), encoding='utf-8').read()
i = src.find('L.N. 83')
master = re.sub('<[^>]+>', ' ', src[i:i + 900]).split('[')[0]
M = sorted({(int(a), int(y)) for a, y in re.findall(r'Act (\d+), (\d{4})', master)}, key=lambda x: (x[1], x[0]))
cited = []
for p in ps.values():
    blob = ' '.join(p['notes'] + [p['heading'], p['text']])
    for a, y in re.findall(r'(?<![\w./])(\d+) of (\d{4})', blob):
        if (p['id'], int(a), int(y)) not in cited and 1966 <= int(y) <= 2026:
            cited.append((p['id'], int(a), int(y)))
uncited = [m for m in M if not any((c[1], c[2]) == m for c in cited)]
lines = ['import LawLean', 'import BwLean.Index',
         '/-! The amendment notes e-Laws prints under each section, against the list of amending Acts at the head',
         'of the page. Generated by tools/gen_cites.py. -/', 'namespace BwLean', 'open LawLean', '',
         '/-- Amending Acts in the page\'s master list, as (number, year). -/',
         'def masterActs : List (Nat × Nat) := [' + ', '.join(f'({a}, {y})' for a, y in M) + ']', '',
         '/-- Every (section, Act number, year) cited in a section\'s notes or text. -/',
         'def citedActs : List (Key × Nat × Nat) := [\n  ' + ',\n  '.join(f'({lean_key(s)}, {a}, {y})' for s, a, y in cited) + ']', '',
         '/-- Every Act cited against a section is in the master list. -/',
         'theorem cited_in_master : citedActs.all (fun c => masterActs.contains (c.2.1, c.2.2)) = true := by decide +kernel', '',
         f'/-- But {len(uncited)} of the {len(M)} Acts in the master list are not cited against any section, so the',
         'printed notes cannot tell a reader which sections those Acts changed. Among them: Act 24 of 1973',
         '(which replaced s 35), Act 12 of 2002 (s 58, 40 to 57 Elected Members) and Act 28 of 1978 (content not',
         'found on e-Laws at all). -/',
         'def uncitedActs : List (Nat × Nat) := masterActs.filter (fun m => !citedActs.any (fun c => c.2.1 == m.1 && c.2.2 == m.2))', '',
         'theorem uncited_exactly : uncitedActs = [' + ', '.join(f'({a}, {y})' for a, y in uncited) + '] := by decide +kernel', '',
         'end BwLean', '']
open(os.path.join(ROOT, 'BwLean/Notes.lean'), 'w').write('\n'.join(lines))
print(len(CITES), 'citations;', len(M), 'master Acts;', len(cited), 'citations of Acts;', 'uncited:', uncited)
