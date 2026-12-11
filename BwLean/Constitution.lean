import LawLean
import BwLean.Index
import BwLean.Text
/-!
# The whole Constitution, checked

* `all_replay`: for every one of the 122 provisions, the 26 May 2019 text plus every dated edit
  equals the text e-Laws prints today, byte for byte, and each edit finds the exact words it
  removes at the exact place it says.
* `keys_unique`, `matches_index`: one entry per provision, in printed order.
* `refs_resolve_today`, `refs_resolve_2019`: every cross-reference ("section 32(6) of this
  Constitution", "the First Schedule") lands on a provision in force on that day.
* `mutants_all_killed`: spoil any edit (shift it, change a byte of what it removes or adds, drop
  it) and Lean rejects the history. This is what shows the replay check has teeth.
-/

namespace BwLean
open LawLean

theorem count : constitution.length = 122 := by decide +kernel

theorem keys_unique : keysDistinct (constitution.map (·.key)) = true := by decide +kernel

theorem matches_index : constitution.map (·.key) = ids := by decide +kernel

theorem all_replay : constitution.all Versioned.ok = true := by decide +kernel

theorem refs_resolve_today : refsResolveOn constitution 20261211 = true := by decide +kernel

theorem refs_resolve_2019 : refsResolveOn constitution 20190526 = true := by decide +kernel

/-- Every one of the 1250 spoiled histories (each of the 250 edits shifted by a byte, with a byte of
its old or new words changed, lengthened, or dropped altogether) is rejected. -/
theorem mutants_all_killed : killed constitution = (1250, 1250) := by decide +kernel

/-- The history spans 26 May 2019 to today and records 250 edits: 5 made by Acts of Parliament (s 58 by Act 29 of 2022; s 68 by Act 1 of 2021), 245
by the publisher's revision for e-Laws (dashes, quotes, spelling, Cap. numbers, one typo fixed). -/
theorem edit_count : (constitution.map (·.edits.length)).sum = 250 := by decide +kernel

end BwLean
