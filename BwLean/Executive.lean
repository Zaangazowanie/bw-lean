import LawLean
/-!
# The President: tenure (s 34), vacancy and succession (ss 35, 36, 39)

Who exercises the President's functions is a function of the facts, so Lean checks that the
Constitution gives exactly one answer in every case it covers, and what that person may not do.
-/

namespace BwLean
open LawLean

/-- The facts that matter to ss 35 and 36. -/
structure Facts where
  /-- The office of President is vacant (death, resignation, ceasing to hold office). -/
  vacant : Bool
  /-- There is a Vice-President. -/
  vpExists : Bool
  /-- The Vice-President is absent from Botswana. -/
  vpAbsent : Bool
  /-- The Chief Justice has certified the Vice-President unable by infirmity. -/
  vpInfirm : Bool
  deriving Repr, DecidableEq

inductive Who where
  /-- The President, in office. -/
  | president
  /-- The Vice-President, who **becomes** President (s 35(1)). -/
  | vpBecomesPresident
  /-- A Minister appointed by the Cabinet performs the functions (s 35(2)) until a new President. -/
  | ministerActing
  deriving Repr, DecidableEq

def Facts.vpAvailable (f : Facts) : Bool := f.vpExists && !f.vpAbsent && !f.vpInfirm

/-- s 35(1) and (2). -/
def holder (f : Facts) : Who :=
  if !f.vacant then .president
  else if f.vpExists && !f.vpAbsent && !f.vpInfirm then .vpBecomesPresident
  else .ministerActing

/-- Every combination of facts. -/
def allFacts : List Facts :=
  [false, true].flatMap fun a => [false, true].flatMap fun b => [false, true].flatMap fun c =>
    [false, true].map fun d => ⟨a, b, c, d⟩

theorem sixteen_cases : allFacts.length = 16 := by decide

/-- In every case there is someone, and the Vice-President succeeds whenever available. -/
theorem vp_succeeds (f : Facts) (hv : f.vacant = true) (ha : f.vpAvailable = true) :
    holder f = .vpBecomesPresident := by
  simp [holder, hv]; simp [Facts.vpAvailable] at ha; simp [ha]

/-- A Minister acts only when the office is vacant and the Vice-President is unavailable. -/
theorem minister_only_when_needed :
    allFacts.all (fun f => holder f != .ministerActing || (f.vacant && !f.vpAvailable)) = true := by decide

/-- Powers a person performing the President's functions under s 35(2) or s 36 does **not** have
(s 35(3), s 36(3)). -/
inductive Power where
  | ordinary | dissolveParliament | revokeVP
  deriving Repr, DecidableEq

def mayExercise : Who → Power → Bool
  | .ministerActing, .dissolveParliament => false
  | .ministerActing, .revokeVP => false
  | _, _ => true

theorem acting_minister_cannot_dissolve :
    mayExercise .ministerActing .dissolveParliament = false ∧ mayExercise .ministerActing .revokeVP = false := by
  decide

/-! ## A tension in s 35

Since Act 16 of 1997, s 35(1) says the Vice-President *assumes office as President* whenever the
President dies, resigns or ceases to hold office. But s 35(4), which was not repealed, still says
that "if the office of President becomes vacant, the National Assembly shall, unless Parliament is
dissolved, … meet on the seventh day … and shall elect a person to the office". Read literally,
both duties arise from the same event. Lean shows that they do; it does not say how a court would
reconcile them (one reading: the Vice-President's assumption means the office never "becomes
vacant" for s 35(4)). -/

inductive Duty where
  | vpAssumesOffice
  | assemblyElectsOnDay7
  | ministerPerformsFunctions
  deriving Repr, DecidableEq

def duties (f : Facts) (parliamentDissolved : Bool) : List Duty :=
  (if f.vacant && f.vpAvailable then [.vpAssumesOffice] else []) ++
  (if f.vacant && !f.vpAvailable then [.ministerPerformsFunctions] else []) ++
  (if f.vacant && !parliamentDissolved then [.assemblyElectsOnDay7] else [])

/-- On a literal reading, a vacancy with an available Vice-President triggers both s 35(1) and s 35(4). -/
theorem s35_both_duties : duties ⟨true, true, false, false⟩ false = [.vpAssumesOffice, .assemblyElectsOnDay7] := by
  decide

/-! ## Election of a President by the Assembly, s 35(4)–(5) -/

/-- s 35(5)(b): at least 10 Members must nominate a candidate. -/
def nominationValid (nominators : Nat) : Bool := Nat.ble 10 nominators

/-- s 35(5)(c),(d): every Member except the Speaker votes, by secret ballot; more than half of those
entitled to vote is needed (absentees count against). -/
def elected (votes entitled : Nat) : Bool := Threshold.majority.met entitled votes

/-- s 35(5)(f): three ballots, and at most two more if the Speaker thinks they are likely to succeed. -/
def maxBallots (speakerExtends : Bool) : Nat := if speakerExtends then 5 else 3

theorem at_most_five_ballots (b : Bool) : maxBallots b ≤ 5 := by cases b <;> decide

/-- With 69 Members including a Speaker elected from outside, 68 are entitled to vote and 35 is the
smallest winning number. -/
theorem win_threshold : elected 35 68 = true ∧ elected 34 68 = false := by decide

/-- A candidate with exactly half fails: a tie is not a win. -/
theorem half_is_not_enough (n : Nat) : elected n (2 * n) = false := by
  apply Bool.eq_false_iff.mpr; intro h
  simp only [elected, Threshold.met, Threshold.majority, ↓reduceIte, Nat.blt_eq] at h; omega

/-! ## Tenure, s 34(1) (Act 16 of 1997): an aggregate of 10 years -/

/-- May someone who has already served `served` days take or keep office? (10 years ≈ the
aggregate; days are counted by the caller.) -/
def mayServe (servedYears : Nat) : Bool := Nat.blt servedYears 10

/-- Parliament lasts five years (s 91(3)), so a President can complete at most two full Parliaments. -/
theorem two_full_terms : 2 * 5 = 10 ∧ mayServe 5 = true ∧ mayServe 10 = false := by decide

/-! ## Life of Parliament, s 91(3)–(4) -/

/-- Parliament lasts five years, extendable in war by at most 12 months at a time and five years in
total. -/
def lifeOk (extensionsMonths : List Nat) : Bool :=
  extensionsMonths.all (Nat.ble · 12) && Nat.ble extensionsMonths.sum 60

/-- The longest any Parliament can sit is ten years. -/
theorem max_life (es : List Nat) (h : lifeOk es = true) : 60 + es.sum ≤ 120 := by
  simp only [lifeOk, Bool.and_eq_true, Nat.ble_eq] at h; omega

end BwLean
