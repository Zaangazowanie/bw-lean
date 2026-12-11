import LawLean
import BwLean.Index
/-!
# Section 89: how the Constitution may be altered (and s 88(2))

Section 89 sorts the Constitution into three tiers.

* **Referendum tier**, s 89(3)(b) and (4): ss 57, 63–66, 86–89, 90(2)–(3), 91(2)–(5), 92 and
  Chapter VI (the Judicature). A Bill needs two votes in the Assembly at least three months apart,
  two-thirds of *all* Members at the final vote, **and** a majority of electors voting in a referendum.
* **Two-thirds tier**, s 89(3)(a): Chapter II (the Bill of Rights); ss 30–44, 47–51, 56; ss 77–79 and
  85 (Ntlo ya Dikgosi); Chapter VII; ss 117–120. Two votes three months apart and two-thirds of all
  Members, but **no referendum**.
* **Everything else**: an ordinary Act of Parliament.

Every alteration also needs the Bill gazetted 30 days before introduction (s 89(2)) and, because a
Bill that alters "any of the provisions of this Constitution" is caught by s 88(2), referral to
Ntlo ya Dikgosi and 30 days' wait before the Assembly proceeds.

Section 127 (interpretation) is in both lists "in its application to" the listed provisions; a
target may say which provisions its change to s 127 applies to.
-/

namespace BwLean
open LawLean

inductive Tier where
  | ordinary | twoThirds | referendum
  deriving Repr, DecidableEq, Inhabited

def Tier.rank : Tier → Nat
  | .ordinary => 0 | .twoThirds => 1 | .referendum => 2

def Tier.max (a b : Tier) : Tier := if a.rank ≥ b.rank then a else b

/-- What a Bill alters: a section, optionally one subsection of it.
`appliesTo` is used only for s 127 ("in its application to …"). -/
structure Target where
  sec : Key
  sub : Option Nat := none
  appliesTo : List Key := []
  deriving Repr, DecidableEq

/-- How to read "sections 47 to 51 inclusive" when a section 51A was inserted later.
`literal`: only the numbered sections the drafters could have meant (no lettered sections).
`inclusive`: lettered sections numbered within the range (51A after 51, 65A after 65) count too.
Lean does not decide which reading a court would adopt; it shows exactly where they differ. -/
inductive Reading where
  | literal | inclusive
  deriving Repr, DecidableEq

def inRange (r : Reading) (lo hi : Nat) (k : Key) : Bool :=
  let (n, suf) := numOf k
  Nat.ble lo n && Nat.ble n hi && (suf == 0 || r == .inclusive)

/-- s 89(3)(a), apart from s 127. -/
def listA (r : Reading) (k : Key) : Bool :=
  chapterOf k == 2 || inRange r 30 44 k || inRange r 47 51 k || k == s 56 ||
  inRange r 77 79 k || k == s 85 || chapterOf k == 7 || inRange r 117 120 k

/-- s 89(3)(b), apart from s 127. `sub = none` means the whole section. -/
def listB (r : Reading) (t : Target) : Bool :=
  t.sec == s 57 || inRange r 63 66 t.sec || inRange r 86 89 t.sec || t.sec == s 92 ||
  chapterOf t.sec == 6 ||
  (t.sec == s 90 && (t.sub == none || t.sub == some 2 || t.sub == some 3)) ||
  (t.sec == s 91 && (t.sub == none || t.sub == some 2 || t.sub == some 3 || t.sub == some 4 || t.sub == some 5))

def tierOf (r : Reading) (t : Target) : Tier :=
  if t.sec == s 127 then
    if t.appliesTo.any (fun k => listB r ⟨k, none, []⟩) then .referendum
    else if t.appliesTo.any (listA r) then .twoThirds else .ordinary
  else if listB r t then .referendum
  else if listA r t.sec then .twoThirds
  else .ordinary

/-- The tier of a whole section. -/
abbrev tierS (r : Reading) (k : Key) : Tier := tierOf r ⟨k, none, []⟩

/-- A constitutional Bill and what happened to it. Time is in days; months are counted separately
because s 89(3)(i) speaks of "three months". -/
structure Bill where
  targets : List Target
  /-- Days between publication in the Gazette and introduction (s 89(2)). -/
  gazettedDaysBefore : Nat
  /-- Copy referred to Ntlo ya Dikgosi after introduction (s 88(2)(i)). -/
  referredToNtlo : Bool
  /-- Days from referral to the Assembly proceeding (s 88(2)(ii)). -/
  daysAfterReferral : Nat
  /-- Whole months between the previous vote and the final vote (s 89(3)(i)). -/
  monthsBetweenVotes : Nat
  /-- Votes for the Bill at the final voting. -/
  finalVotes : Nat
  /-- All the Members of the Assembly (s 58), excluding the person presiding (s 94). -/
  members : Nat
  /-- Votes cast for, and against, in the referendum, if one was held (s 89(4)). -/
  referendum : Option (Nat × Nat)
  /-- Votes for and against at the ordinary vote (used when no special majority applies). -/
  forVotes : Nat
  againstVotes : Nat
  deriving Repr

def Bill.tier (b : Bill) (r : Reading) : Tier := b.targets.foldl (fun acc t => acc.max (tierOf r t)) .ordinary

/-- Rules for every alteration: s 89(2) Gazette, s 88(2) Ntlo ya Dikgosi. -/
def Bill.common (b : Bill) : Bool :=
  Nat.ble 30 b.gazettedDaysBefore && b.referredToNtlo && Nat.ble 30 b.daysAfterReferral

/-- s 89(3)(i) and (ii): three months between votes, two-thirds of all Members at the final vote. -/
def Bill.special (b : Bill) : Bool := Nat.ble 3 b.monthsBetweenVotes && Threshold.twoThirds.met b.members b.finalVotes

/-- s 89(4): approved by a majority of the electors voting. -/
def Bill.refOk (b : Bill) : Bool :=
  match b.referendum with
  | some (y, n) => Nat.blt n y
  | none => false

def Bill.tierOk (b : Bill) (r : Reading) : Bool :=
  match b.tier r with
  | .ordinary => Nat.blt b.againstVotes b.forVotes
  | .twoThirds => b.special
  | .referendum => b.special && b.refOk

/-- May the Bill be presented for assent? -/
def Bill.valid (b : Bill) (r : Reading) : Bool := b.common && b.tierOk r

/-! ## Checked statements -/

/-- Section 89 protects itself: changing the amendment rule needs a referendum. -/
theorem s89_entrenches_itself : tierS .literal (s 89) = .referendum := by decide +kernel

/-- The rule sending Bills to Ntlo ya Dikgosi (s 88) is in the referendum tier too. -/
theorem s88_referendum : tierS .literal (s 88) = .referendum := by decide +kernel

/-- Every section of the Bill of Rights (Chapter II) needs two-thirds of all Members, and none needs
a referendum. -/
theorem bill_of_rights_two_thirds_no_referendum :
    (ids.filter (fun k => chapterOf k == 2)).all (fun k => tierS .literal k == .twoThirds) = true := by
  decide +kernel

/-- Chapter II has 17 sections, ss 3 to 19. -/
theorem bill_of_rights_size : (ids.filter (fun k => chapterOf k == 2)).length = 17 := by decide +kernel

/-- The whole Judicature chapter (VI) is in the referendum tier. -/
theorem judicature_referendum :
    (ids.filter (fun k => chapterOf k == 6)).all (fun k => tierS .literal k == .referendum) = true := by
  decide +kernel

/-- Ntlo ya Dikgosi's composition (ss 77–79) and functions (s 85) need two-thirds; its other
sections (80–84) can be changed by an ordinary Act. -/
theorem ntlo_tiers :
    ([s 77, s 78, s 79, s 85].all fun k => tierS .literal k == .twoThirds) = true ∧
    ([s 80, s 81, s 82, s 83, s 84].all fun k => tierS .literal k == .ordinary) = true := by
  decide +kernel

/-- Only subsections (2) and (3) of s 90 are entrenched; s 90(1) is not. -/
theorem s90_split : tierOf .literal ⟨s 90, some 1, []⟩ = .ordinary ∧
    tierOf .literal ⟨s 90, some 2, []⟩ = .referendum := by decide +kernel

/-- s 127 takes the tier of what its change applies to. -/
theorem s127_follows : tierOf .literal ⟨s 127, none, [s 12]⟩ = .twoThirds ∧
    tierOf .literal ⟨s 127, none, [s 95]⟩ = .referendum ∧ tierOf .literal ⟨s 127, none, [s 1]⟩ = .ordinary := by
  decide +kernel

/-- The two readings of "inclusive" ranges disagree on exactly two sections, both inserted after
1966: s 51A (Director of Public Prosecutions, Act 9 of 2005) and s 65A (Independent Electoral
Commission, Act 18 of 1997). This is an open question of interpretation, flagged, not decided. -/
theorem readings_differ_exactly :
    ids.filter (fun k => tierS .literal k != tierS .inclusive k) = [s' 51 1, s' 65 1] := by
  decide +kernel

/-- Every section named in s 89(3) exists in today's text. -/
theorem s89_lists_resolve :
    ([56, 57, 85, 92, 127, 90, 91] ++ (List.range 15).map (30 + ·) ++ (List.range 5).map (47 + ·) ++
      (List.range 3).map (77 + ·) ++ (List.range 4).map (117 + ·) ++ (List.range 4).map (63 + ·) ++
      (List.range 4).map (86 + ·)).all (fun n => exists_ (s n)) = true := by
  decide +kernel

/-- How many provisions fall in each tier: (referendum, two-thirds, ordinary). -/
def tierCounts (r : Reading) : Nat × Nat × Nat :=
  let ts := ids.map (tierS r)
  (ts.countP (· == .referendum), ts.countP (· == .twoThirds), ts.countP (· == .ordinary))

/-- Of the 122 provisions printed today, 25 need a referendum to change, 55 need two-thirds of all
Members, and 42 can be changed by an ordinary Act (literal reading; 26/56/40 on the inclusive one). -/
theorem tier_counts : tierCounts .literal = (25, 55, 42) ∧ tierCounts .inclusive = (26, 56, 40) := by
  decide +kernel

/-- Every alteration of the Constitution, of any tier, must be gazetted 30 days ahead and go to
Ntlo ya Dikgosi for 30 days. -/
theorem valid_needs_ntlo (b : Bill) (r : Reading) (h : b.valid r = true) :
    b.referredToNtlo = true ∧ 30 ≤ b.daysAfterReferral ∧ 30 ≤ b.gazettedDaysBefore := by
  have hc : b.common = true := ((Bool.and_eq_true _ _).mp h).1
  simp only [Bill.common, Bool.and_eq_true, Nat.ble_eq] at hc
  exact ⟨hc.1.2, hc.2, hc.1.1⟩

/-- A Bill in either upper tier needs two-thirds of all Members at the final vote, three months
after the previous one. -/
theorem valid_needs_two_thirds (b : Bill) (r : Reading) (h : b.valid r = true) (ht : b.tier r ≠ .ordinary) :
    Threshold.twoThirds.met b.members b.finalVotes = true ∧ 3 ≤ b.monthsBetweenVotes := by
  have ho : b.tierOk r = true := ((Bool.and_eq_true _ _).mp h).2
  unfold Bill.tierOk at ho
  cases htr : b.tier r with
  | ordinary => exact absurd htr ht
  | twoThirds =>
    rw [htr] at ho; simp only [Bill.special, Bool.and_eq_true, Nat.ble_eq] at ho; exact ⟨ho.2, ho.1⟩
  | referendum =>
    rw [htr] at ho; simp only [Bill.special, Bool.and_eq_true, Nat.ble_eq] at ho; exact ⟨ho.1.2, ho.1.1⟩

/-- A referendum-tier Bill cannot be presented without a referendum won by a majority of those voting. -/
theorem valid_needs_referendum (b : Bill) (r : Reading) (h : b.valid r = true) (ht : b.tier r = .referendum) :
    ∃ y n, b.referendum = some (y, n) ∧ n < y := by
  have ho : b.tierOk r = true := ((Bool.and_eq_true _ _).mp h).2
  unfold Bill.tierOk at ho
  rw [ht] at ho
  have hr : b.refOk = true := ((Bool.and_eq_true _ _).mp ho).2
  unfold Bill.refOk at hr
  cases hb : b.referendum with
  | none => rw [hb] at hr; cases hr
  | some p => obtain ⟨y, n⟩ := p; rw [hb] at hr; exact ⟨y, n, rfl, Nat.blt_eq.mp hr⟩

/-- The threshold on a House of 68 (69 less the presiding Speaker) is 46; on 67 it is 45.
See `two_thirds_threshold` in `BwLean.Parliament`. -/
theorem two_thirds_counts : Threshold.twoThirds.needed 68 = 46 ∧ Threshold.twoThirds.needed 67 = 45 := by decide

/-- A worked example: a Bill amending s 12 (freedom of expression) with 46 of 68 votes, three months
apart, gazetted 30 days ahead and referred to Ntlo ya Dikgosi, may be presented without a referendum;
with 45 votes it may not. -/
def exampleBill (votes : Nat) : Bill :=
  { targets := [⟨s 12, none, []⟩], gazettedDaysBefore := 30, referredToNtlo := true, daysAfterReferral := 30,
    monthsBetweenVotes := 3, finalVotes := votes, members := 68, referendum := none, forVotes := votes,
    againstVotes := 68 - votes }

theorem example_46_passes : (exampleBill 46).valid .literal = true := by decide +kernel
theorem example_45_fails : (exampleBill 45).valid .literal = false := by decide +kernel

/-- No referendum, no assent, for a referendum-tier Bill. -/
theorem no_referendum_no_assent (b : Bill) (r : Reading) (ht : b.tier r = .referendum)
    (hn : b.referendum = none) : b.valid r = false := by
  unfold Bill.valid Bill.tierOk Bill.refOk; rw [ht, hn]; simp

/-- The same Bill aimed at s 89 itself fails without a referendum, whatever the vote. -/
theorem example_s89_needs_referendum (v : Nat) :
    ({ exampleBill v with targets := [⟨s 89, none, []⟩] }).valid .literal = false :=
  no_referendum_no_assent _ _ (by simp only [Bill.tier]; decide +kernel) rfl

/-- The Constitution (Amendment) Bill No. 14 of 2025 (a Constitutional Court) alters Chapter VI, the
Judicature. It passed its final vote in the Assembly on 30 March 2026 (BOPA), but because Chapter VI
is in the referendum tier, it cannot go for assent until a majority of electors voting approve it
in a referendum. As at 11 Dec 2026 no referendum writ has been published, so it is not law. -/
def conCourtBill (votes : Nat) : Bill :=
  { exampleBill votes with targets := [⟨s 95, none, []⟩, ⟨s 96, none, []⟩, ⟨s 105, none, []⟩] }

theorem concourt_bill_needs_referendum (v : Nat) : (conCourtBill v).valid .literal = false :=
  no_referendum_no_assent _ _ (by simp only [Bill.tier, conCourtBill]; decide +kernel) rfl

end BwLean
