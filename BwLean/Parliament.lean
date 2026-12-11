import LawLean
/-!
# Composition: the National Assembly (s 58) and Ntlo ya Dikgosi (ss 77–78, Second Schedule)
-/

namespace BwLean
open LawLean

/-- s 58 (as amended by Act 29 of 2022): the President, 61 Elected and six Specially Elected Members,
and the Speaker if elected from outside the Assembly. -/
def assemblySize (speakerFromOutside : Bool) : Nat := 1 + 61 + 6 + (if speakerFromOutside then 1 else 0)

theorem assembly_68_or_69 : assemblySize false = 68 ∧ assemblySize true = 69 := by decide

/-- s 94: "two-thirds of the Members of the Assembly" means excluding the person presiding. -/
def twoThirdsBase (speakerFromOutside : Bool) : Nat := assemblySize speakerFromOutside - 1

/-- So the two-thirds threshold for amending the Constitution is **46** votes when the Speaker was
elected from outside the Assembly, but **45** when the Speaker is one of the Members. Without s 94
it would be 46 either way. -/
theorem two_thirds_threshold :
    Threshold.twoThirds.needed (twoThirdsBase true) = 46 ∧ Threshold.twoThirds.needed (twoThirdsBase false) = 45 ∧
    Threshold.twoThirds.needed (assemblySize false) = 46 := by decide

/-- The Constitution (Amendment) Bill 2024 was reported (BOPA, 4 Sept 2024) to have received 37
votes at its final reading: short of two-thirds on any count of the House. -/
theorem bill_2024_short : Threshold.twoThirds.met (twoThirdsBase false) 37 = false ∧
    Threshold.twoThirds.met (twoThirdsBase true) 37 = false := by decide

/-! ## Ntlo ya Dikgosi

s 77(1): (a) one Kgosi from each of 12 areas, (b) five appointed by the President, (c) up to 20
selected by Regional Electoral Colleges for the 20 regions of the Second Schedule.
s 78(5): Ghanzi and Kgalagadi may each choose either one area Member under s 78(2) **or** two
regional Members under s 78(4)(c), not both. The Second Schedule lists 20 regions, two of them in
Ghanzi and two in Kgalagadi; the other 16 always select a Member.

s 77(1) says the house has "not less than 33 nor more than 35 Members", and s 77(2) that the area
Members may be fewer than 12 "but not less than 10". Lean checks that the counting rules in s 78
and the Second Schedule always land inside those bounds, for every choice Ghanzi and Kgalagadi
can make. -/

/-- `true` = the district chose two regional Members. -/
def areaMembers (ghanziRegional kgalagadiRegional : Bool) : Nat :=
  12 - (if ghanziRegional then 1 else 0) - (if kgalagadiRegional then 1 else 0)

def regionalMembers (ghanziRegional kgalagadiRegional : Bool) : Nat :=
  16 + (if ghanziRegional then 2 else 0) + (if kgalagadiRegional then 2 else 0)

def appointed : Nat := 5

def ntloSize (g k : Bool) : Nat := areaMembers g k + appointed + regionalMembers g k

theorem regions_in_schedule : 16 + 2 + 2 = 20 := rfl

theorem ntlo_within_33_35 (g k : Bool) : 33 ≤ ntloSize g k ∧ ntloSize g k ≤ 35 := by
  cases g <;> cases k <;> decide

theorem area_members_10_12 (g k : Bool) : 10 ≤ areaMembers g k ∧ areaMembers g k ≤ 12 := by
  cases g <;> cases k <;> decide

theorem regional_at_most_20 (g k : Bool) : regionalMembers g k ≤ 20 := by
  cases g <;> cases k <;> decide

/-- The three sizes really occur: 33 if neither district opts for regional Members, 34 if one does,
35 if both do. -/
theorem ntlo_sizes : ntloSize false false = 33 ∧ ntloSize true false = 34 ∧ ntloSize true true = 35 := by decide

end BwLean
