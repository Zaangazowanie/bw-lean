/-!
# Text as a number

A provision's words are stored as one natural number: its UTF-8 bytes read in
base 256, first byte least significant. Lean's kernel does arithmetic on numbers
of any size natively (GMP), so "these exact words are at this place" and "cut
these words out and put those in" become a few divisions and comparisons, which
`decide +kernel` can check for a whole constitution in seconds.

Idea credited to Leanvidhan (Kuber Mehta, Apache-2.0,
https://github.com/Kuberwastaken/leanvidhan); this file is an independent
implementation, MIT.

Core Lean only: no Mathlib, no `sorry`, no `native_decide`.
-/

namespace LawCore

/-- Bytes to a number, first byte least significant. -/
def enc : List Nat → Nat
  | [] => 0
  | b :: bs => b + 256 * enc bs

/-- The first `n` bytes of a number. -/
def dec : Nat → Nat → List Nat
  | 0, _ => []
  | n + 1, c => c % 256 :: dec n (c / 256)

@[simp] theorem dec_length : ∀ n c, (dec n c).length = n
  | 0, _ => rfl
  | n + 1, c => by simp [dec, dec_length n]

/-- Writing bytes as a number and reading them back gives the same bytes. -/
theorem dec_enc : ∀ bs : List Nat, (∀ b ∈ bs, b < 256) → dec bs.length (enc bs) = bs
  | [], _ => rfl
  | b :: bs, h => by
    have hb : b < 256 := h b (by simp)
    have ih := dec_enc bs (fun x hx => h x (by simp [hx]))
    have h1 : (b + 256 * enc bs) % 256 = b := by omega
    have h2 : (b + 256 * enc bs) / 256 = enc bs := by omega
    simp only [List.length_cons, enc, dec, h1, h2, ih]

theorem dec_append : ∀ m n c, dec (m + n) c = dec m c ++ dec n (c / 256 ^ m)
  | 0, n, c => by simp [dec]
  | m + 1, n, c => by
    rw [show m + 1 + n = (m + n) + 1 by omega]
    simp only [dec, List.cons_append]
    rw [dec_append m n (c / 256), Nat.div_div_eq_div_mul, Nat.pow_succ, Nat.mul_comm (256 ^ m) 256]

/-- Bytes beyond position `n` do not change the first `n`. -/
theorem dec_add_mul : ∀ n c d, dec n (c + 256 ^ n * d) = dec n c
  | 0, _, _ => rfl
  | n + 1, c, d => by
    have e : c + 256 ^ (n + 1) * d = c + 256 * (256 ^ n * d) := by
      rw [Nat.pow_succ, Nat.mul_comm (256 ^ n) 256, Nat.mul_assoc]
    have h1 : (c + 256 * (256 ^ n * d)) % 256 = c % 256 := by omega
    have h2 : (c + 256 * (256 ^ n * d)) / 256 = c / 256 + 256 ^ n * d := by omega
    rw [e]; simp only [dec]; rw [h1, h2, dec_add_mul n]

theorem dec_mod (n c : Nat) : dec n (c % 256 ^ n) = dec n c := by
  have h := dec_add_mul n (c % 256 ^ n) (c / 256 ^ n)
  rw [Nat.mod_add_div] at h
  exact h.symm

/-- A text: how many bytes, and the number they spell. -/
structure Text where
  len : Nat
  code : Nat
  deriving DecidableEq, Repr, Inhabited

namespace Text

def bytes (t : Text) : List Nat := dec t.len t.code

def empty : Text := ⟨0, 0⟩

def ofString (s : String) : Text :=
  let bs := s.toUTF8.toList.map UInt8.toNat
  ⟨bs.length, enc bs⟩

def toString (t : Text) : String :=
  let b := ByteArray.mk ((dec t.len t.code).map UInt8.ofNat).toArray
  (String.fromUTF8? b).getD "(not utf-8)"

instance : ToString Text := ⟨toString⟩

/-- Canonical: nothing beyond the stated length. -/
def wf (t : Text) : Bool := Nat.blt t.code (256 ^ t.len)

/-- `n` bytes of `t` from position `i`. -/
def slice (t : Text) (i n : Nat) : Text := ⟨n, t.code / 256 ^ i % 256 ^ n⟩

/-- Does `t` contain exactly the words `w` at byte position `i`? -/
def has (t : Text) (i : Nat) (w : Text) : Bool :=
  Nat.ble (i + w.len) t.len && Nat.beq (t.code / 256 ^ i % 256 ^ w.len) w.code

/-- The first position at or after `i` where `w` occurs, looking at most `fuel` positions. -/
def findFrom (t w : Text) : Nat → Nat → Option Nat
  | 0, _ => none
  | fuel + 1, i => if t.has i w then some i else findFrom t w fuel (i + 1)

/-- Does `t` contain `w` anywhere? -/
def contains (t w : Text) : Bool := (findFrom t w (t.len + 1) 0).isSome

/-- Put `new` where `n` bytes stood at position `i`. -/
def splice (t : Text) (i n : Nat) (new : Text) : Text :=
  ⟨i + (new.len + (t.len - (i + n))),
   t.code % 256 ^ i + 256 ^ i * (new.code + 256 ^ new.len * (t.code / 256 ^ (i + n)))⟩

theorem slice_bytes {t : Text} {i n : Nat} (h : i + n ≤ t.len) :
    (t.slice i n).bytes = (t.bytes.drop i).take n := by
  obtain ⟨k, hk⟩ : ∃ k, t.len = i + (n + k) := ⟨t.len - (i + n), by omega⟩
  simp only [slice, bytes, dec_mod]
  rw [hk, dec_append, dec_append n k]
  simp

/-- `has` means what it says: those bytes, in that place. -/
theorem has_sound {t w : Text} {i : Nat} (h : t.has i w = true) :
    (t.bytes.drop i).take w.len = w.bytes := by
  simp only [has, Bool.and_eq_true] at h
  have hle := Nat.le_of_ble_eq_true h.1
  have heq := Nat.eq_of_beq_eq_true h.2
  rw [← slice_bytes hle]
  simp only [slice, bytes] at *
  rw [heq]

/-- `splice` keeps what was before `i`, inserts `new`, and keeps what came after the cut. -/
theorem splice_bytes {t new : Text} {i n : Nat} (h : i + n ≤ t.len) (hw : new.code < 256 ^ new.len) :
    (t.splice i n new).bytes = t.bytes.take i ++ new.bytes ++ t.bytes.drop (i + n) := by
  obtain ⟨k, hk⟩ : ∃ k, t.len = i + (n + k) := ⟨t.len - (i + n), by omega⟩
  have hl : t.len - (i + n) = k := by omega
  have hP : 0 < 256 ^ i := Nat.pow_pos (by decide)
  have hQ : 0 < 256 ^ new.len := Nat.pow_pos (by decide)
  have hA : t.code % 256 ^ i < 256 ^ i := Nat.mod_lt _ hP
  -- the new number, read in three pieces
  have e1 : dec i (t.code % 256 ^ i + 256 ^ i * (new.code + 256 ^ new.len * (t.code / 256 ^ (i + n))))
      = dec i t.code := by rw [dec_add_mul, dec_mod]
  have e2 : (t.code % 256 ^ i + 256 ^ i * (new.code + 256 ^ new.len * (t.code / 256 ^ (i + n)))) / 256 ^ i
      = new.code + 256 ^ new.len * (t.code / 256 ^ (i + n)) := by
    rw [Nat.add_mul_div_left _ _ hP, Nat.div_eq_of_lt hA, Nat.zero_add]
  have e3 : dec new.len (new.code + 256 ^ new.len * (t.code / 256 ^ (i + n))) = dec new.len new.code := by
    rw [dec_add_mul]
  have e4 : (new.code + 256 ^ new.len * (t.code / 256 ^ (i + n))) / 256 ^ new.len = t.code / 256 ^ (i + n) := by
    rw [Nat.add_mul_div_left _ _ hQ, Nat.div_eq_of_lt hw, Nat.zero_add]
  have lhs : (t.splice i n new).bytes = dec i t.code ++ (dec new.len new.code ++ dec k (t.code / 256 ^ (i + n))) := by
    simp only [splice, bytes, hl]
    rw [dec_append, e1, e2, dec_append, e3, e4]
  have rhs : t.bytes = dec i t.code ++ (dec n (t.code / 256 ^ i) ++ dec k (t.code / 256 ^ (i + n))) := by
    simp only [bytes]
    rw [hk, dec_append, dec_append n k, Nat.div_div_eq_div_mul, ← Nat.pow_add]
  rw [lhs, rhs]
  have l1 : (dec i t.code).length = i := dec_length _ _
  have l2 : (dec n (t.code / 256 ^ i)).length = n := dec_length _ _
  have d : (dec i t.code ++ (dec n (t.code / 256 ^ i) ++ dec k (t.code / 256 ^ (i + n)))).drop (i + n)
      = dec k (t.code / 256 ^ (i + n)) := by
    rw [← List.append_assoc]; exact List.drop_left' (by simp [l1, l2])
  rw [List.take_left' l1, d]
  simp [bytes]

end Text

/-- `t!"words"` turns a string literal into a `Text` at elaboration time,
so the kernel sees a plain number. -/
syntax "t!" str : term
macro_rules
  | `(t! $s:str) => do
    let bs := s.getString.toUTF8.toList.map UInt8.toNat
    let n := Lean.Syntax.mkNumLit (toString (enc bs))
    let l := Lean.Syntax.mkNumLit (toString bs.length)
    `(Text.mk $l $n)

end LawCore
