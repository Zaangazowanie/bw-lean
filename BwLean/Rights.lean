import LawLean
import BwLean.Index
/-!
# Sections 16 and 17: derogation and emergencies

Section 16(1) lets a law depart from the Bill of Rights in war or while a declaration of public
emergency under s 17 is in force, but **only from s 5 (personal liberty) and s 15 (protection from
discrimination)**, and only by measures "reasonably justifiable for the purpose of dealing with the
situation". Every other right in Chapter II (life, freedom from torture, protection of the law,
conscience, expression, assembly, movement, property, privacy) stays fully in force.

Section 16(2) gives anyone detained under such a law four safeguards with deadlines, and s 17
limits how long a declaration of emergency lasts unless the Assembly approves it.
-/

namespace BwLean
open LawLean

/-- The state of the country, for s 16(1). -/
structure Situation where
  atWar : Bool
  declarationInForce : Bool
  deriving Repr, DecidableEq

def Situation.exceptional (x : Situation) : Bool := x.atWar || x.declarationInForce

/-- May a law depart from section `k` (to the extent reasonably justifiable) in situation `x`? -/
def derogable (x : Situation) (k : Key) : Bool := x.exceptional && (k == s 5 || k == s 15)

def allSituations : List Situation :=
  [⟨false, false⟩, ⟨false, true⟩, ⟨true, false⟩, ⟨true, true⟩]

/-- In peace, with no declaration, nothing in Chapter II can be departed from under s 16. -/
theorem no_derogation_in_peace : (ids.filter (derogable ⟨false, false⟩)) = [] := by decide +kernel

/-- In war or emergency, exactly two sections can be: 5 and 15. -/
theorem only_5_and_15 : allSituations.all (fun x => !x.exceptional ||
    ids.filter (derogable x) == [s 5, s 15]) = true := by decide +kernel

/-- So the right to life (s 4), freedom from inhuman treatment (s 7), the protection of the law
(s 10) and freedom of expression (s 12), among others, are never open to s 16 derogation. -/
theorem core_rights_never_derogable :
    allSituations.all (fun x => [s 4, s 6, s 7, s 8, s 9, s 10, s 11, s 12, s 13, s 14].all
      (fun k => !derogable x k)) = true := by decide +kernel

/-- The non-derogable rights are the other 15 sections of Chapter II (3, 4, 6–14, 16–19). -/
theorem fifteen_never_derogable :
    (ids.filter (fun k => chapterOf k == 2 && allSituations.all (fun x => !derogable x k))).length = 15 := by
  decide +kernel

/-! ## Safeguards for people detained under s 16(1), s 16(2)

Days are counted from the start of detention. "One month" and "six months" are kept as months. -/

structure Detention where
  /-- Day the written statement of grounds was given (s 16(2)(a): within five days). -/
  statementDay : Nat
  /-- Day the Gazette notice was published (s 16(2)(b): within 14 days). -/
  gazetteDay : Nat
  /-- Month of the first review by the tribunal (s 16(2)(c): within one month). -/
  firstReviewMonth : Nat
  /-- Months between later reviews (s 16(2)(c): at most six each). -/
  laterGaps : List Nat
  /-- Allowed to consult a lawyer and make representations (s 16(2)(d)). -/
  counsel : Bool
  deriving Repr

def Detention.lawful (d : Detention) : Bool :=
  Nat.ble d.statementDay 5 && Nat.ble d.gazetteDay 14 && Nat.ble d.firstReviewMonth 1 &&
  d.laterGaps.all (Nat.ble · 6) && d.counsel

theorem detention_example_ok : (Detention.lawful ⟨5, 14, 1, [6, 6, 3], true⟩) = true := by decide
theorem detention_late_statement : (Detention.lawful ⟨6, 14, 1, [6], true⟩) = false := by decide
theorem detention_long_gap : (Detention.lawful ⟨1, 2, 1, [6, 7], true⟩) = false := by decide

/-- Each safeguard is necessary: a lawful detention meets all four. -/
theorem lawful_meets_all (d : Detention) (h : d.lawful = true) :
    d.statementDay ≤ 5 ∧ d.gazetteDay ≤ 14 ∧ d.firstReviewMonth ≤ 1 ∧ (∀ g ∈ d.laterGaps, g ≤ 6) ∧
    d.counsel = true := by
  simp only [Detention.lawful, Bool.and_eq_true, Nat.ble_eq, List.all_eq_true] at h
  exact ⟨h.1.1.1.1, h.1.1.1.2, h.1.1.2, fun g hg => h.1.2 g hg, h.2⟩

/-! ## How long a declaration of emergency lasts, s 17(2)

A declaration lapses after 7 days (if Parliament is sitting or summoned to meet within seven days)
or 21 days (otherwise), counted from and including the day of publication, unless before then the
Assembly approves it by a majority of all its voting members. Approval lasts six months at most,
and may be extended six months at a time. -/

def window (sittingOrSummoned : Bool) : Nat := if sittingOrSummoned then 7 else 21

/-- Is an unapproved declaration still in force on day `t` (day 0 = publication day)? -/
def unapprovedInForce (sitting : Bool) (t : Nat) : Bool := Nat.blt t (window sitting)

/-- Without approval no declaration survives three weeks. -/
theorem unapproved_lapses (sitting : Bool) (t : Nat) (ht : 21 ≤ t) : unapprovedInForce sitting t = false := by
  apply Bool.eq_false_iff.mpr; intro h
  simp only [unapprovedInForce, window, Nat.blt_eq] at h; split at h <;> omega

/-- And while Parliament is sitting, it lapses after one week. -/
theorem unapproved_lapses_sitting (t : Nat) (ht : 7 ≤ t) : unapprovedInForce true t = false := by
  apply Bool.eq_false_iff.mpr; intro h
  simp only [unapprovedInForce, window, Nat.blt_eq] at h; simp at h; omega

/-- Approval needs more than half of all the voting members, not just of those present. -/
def approved (votes votingMembers : Nat) : Bool := Threshold.majority.met votingMembers votes

theorem approval_threshold_68 : approved 35 68 = true ∧ approved 34 68 = false := by decide

/-- Approval and every extension last at most six months each. -/
def periodsOk (months : List Nat) : Bool := months.all (Nat.ble · 6)

theorem extension_capped : periodsOk [6, 6, 6] = true ∧ periodsOk [6, 7] = false := by decide

end BwLean
