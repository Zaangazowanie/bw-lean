"""Shared id → Lean key conversion for the Botswana generators."""
import re
ROMAN = {'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6, 'VII': 7, 'VIII': 8, 'IX': 9, 'Schedules': 10}
SCHED = {'sch-first': 901, 'sch-second': 902}

def key(pid):
    """'s51A' -> (51, 1); 's20-29' -> (20, 0); 'sch-first' -> (901, 0)."""
    if pid in SCHED:
        return SCHED[pid], 0
    m = re.fullmatch(r's(\d+)([A-Z]?)(?:-\d+)?', pid)
    return int(m.group(1)), (ord(m.group(2)) - 64 if m.group(2) else 0)

def lean_key(pid):
    """The provision's key in LawLean: its short name packed into a Nat, `key!"s51A"`."""
    return f'key!"{pid}"'
