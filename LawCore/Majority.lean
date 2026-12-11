/-!
# Majorities

"Supported at the final voting by the votes of not less than two-thirds of all
the members of the Assembly" is a threshold on a count of members. `needed`
computes the smallest number of votes that meets a threshold, and the theorems
below show it is exactly that: enough, and nothing smaller is enough.
-/

namespace LawCore

/-- A voting threshold: at least `num/den` of a base. -/
structure Fraction where
  num : Nat
  den : Nat
  deriving Repr, DecidableEq

def twoThirds : Fraction := ⟨2, 3⟩
def threeQuarters : Fraction := ⟨3, 4⟩
def half : Fraction := ⟨1, 2⟩

/-- `votes` are "not less than" `f` of `base`: votes ≥ num/den · base, done in whole numbers. -/
def Fraction.met (f : Fraction) (votes base : Nat) : Bool := Nat.ble (f.num * base) (f.den * votes)

/-- More than `f` of `base` (a strict majority such as "more than half"). -/
def Fraction.exceeded (f : Fraction) (votes base : Nat) : Bool := Nat.blt (f.num * base) (f.den * votes)

/-- The fewest votes that meet `f` of `base`: ⌈num·base/den⌉. -/
def Fraction.needed (f : Fraction) (base : Nat) : Nat := (f.num * base + f.den - 1) / f.den

theorem Fraction.needed_met (f : Fraction) (base : Nat) (h : 0 < f.den) :
    f.met (f.needed base) base = true := by
  unfold met needed
  apply Nat.ble_eq_true_of_le
  have := Nat.div_add_mod (f.num * base + f.den - 1) f.den
  have := Nat.mod_lt (f.num * base + f.den - 1) h
  omega

theorem Fraction.needed_least (f : Fraction) (base v : Nat) (h : 0 < f.den)
    (hv : v < f.needed base) : f.met v base = false := by
  unfold met
  apply Bool.eq_false_iff.mpr
  intro hm
  have hle := Nat.le_of_ble_eq_true hm
  unfold needed at hv
  have hlt : (f.num * base + f.den - 1) / f.den < v + 1 := by
    apply (Nat.div_lt_iff_lt_mul h).mpr
    rw [Nat.add_mul, Nat.one_mul, Nat.mul_comm v]
    omega
  omega

/-- More votes never hurt. -/
theorem Fraction.met_mono (f : Fraction) {v w base : Nat} (hvw : v ≤ w) (h : f.met v base = true) :
    f.met w base = true := by
  unfold met at *
  apply Nat.ble_eq_true_of_le
  have := Nat.le_of_ble_eq_true h
  have := Nat.mul_le_mul_left f.den hvw
  omega

end LawCore
