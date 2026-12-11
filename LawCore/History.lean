import LawCore.Text
/-!
# Provisions, amendments and "as at" a date

A provision is the text adopted at commencement (if it existed then), a list of
dated edits, and the text of the current official consolidation. `Provision.ok`
replays the edits and asks whether they lead from the first text to the last.
Every edit must find the exact words it says it removes, at the byte position it
says it finds them. Days are written yyyymmdd, so comparing days is comparing
numbers.

Shared by bw-lean (Botswana) and rsa-lean (South Africa).
-/

namespace LawCore

abbrev Day := Nat

/-- What made a change. -/
inductive Source where
  /-- An amending Act, by short title. -/
  | act (title : String)
  /-- The official consolidation differs and no Act explains it (a revision or printing change). -/
  | revision (name : String)
  deriving Repr, DecidableEq, Inhabited

inductive Op where
  | create (new : Text)
  | splice (pos : Nat) (old new : Text)
  | repeal
  deriving Repr, DecidableEq, Inhabited

structure Edit where
  source : Source
  day : Day
  op : Op
  deriving Repr, Inhabited

def Op.run : Op → Option Text → Option (Option Text)
  | .create new, none => bif new.wf then some (some new) else none
  | .splice i old new, some t => bif t.has i old && new.wf then some (some (t.splice i old.len new)) else none
  | .repeal, some _ => some none
  | _, _ => none

/-- An accepted splice really does replace `old` by `new` and nothing else. -/
theorem Op.run_splice {i : Nat} {old new t u : Text} (h : (Op.splice i old new).run (some t) = some (some u)) :
    (t.bytes.drop i).take old.len = old.bytes ∧
    u.bytes = t.bytes.take i ++ new.bytes ++ t.bytes.drop (i + old.len) := by
  cases hb : (t.has i old && new.wf) with
  | false => simp [Op.run, hb] at h
  | true =>
    simp only [Op.run, hb, Bool.cond_true, Option.some.injEq] at h
    rw [Bool.and_eq_true] at hb
    subst h
    refine ⟨Text.has_sound hb.1, Text.splice_bytes ?_ (Nat.blt_eq.mp hb.2)⟩
    have h1 := hb.1
    simp only [Text.has, Bool.and_eq_true] at h1
    exact Nat.le_of_ble_eq_true h1.1

/-- Run edits in order; each must be dated no earlier than the one before. -/
def replay : List Edit → Day → Option Text → Option (Option Text)
  | [], _, t => some t
  | e :: es, d, t =>
    bif Nat.ble d e.day then (match e.op.run t with | some u => replay es e.day u | none => none) else none

def sameText : Option Text → Option Text → Bool
  | none, none => true
  | some a, some b => Nat.beq a.len b.len && Nat.beq a.code b.code
  | _, _ => false

theorem sameText_eq {a b : Option Text} (h : sameText a b = true) : a = b := by
  cases a <;> cases b <;> simp_all [sameText]
  rename_i a b
  cases a; cases b
  simp_all

/-- A provision's key: its number and a letter suffix (0 = none, 1 = A, 2 = B, …), so "51A" is
`⟨51, 1⟩`. Schedules and other unnumbered parts take numbers from 900 up, chosen per country.
Numbers, not strings, because the kernel compares numbers natively. -/
structure Key where
  n : Nat
  suf : Nat := 0
  deriving Repr, DecidableEq, Inhabited, BEq

/-- A section, article, schedule or other numbered provision. -/
structure Provision where
  id : Key
  /-- How the provision is cited, e.g. "89" or "51A" or "First Schedule". -/
  label : String
  heading : String
  /-- Chapter or Part, e.g. "II". -/
  part : String
  /-- The day the earliest text held here was in force (`adopted` is the text as at this day;
  0 = commencement). Before `since`, this model does not know the words. -/
  since : Day := 0
  adopted : Option Text
  edits : List Edit
  today : Option Text
  /-- Provisions this one refers to (in today's text). -/
  refs : List Key := []

namespace Provision

/-- Commencement text + every edit = today's consolidation. -/
def ok (p : Provision) : Bool :=
  match replay p.edits 0 p.adopted with
  | some t => sameText t p.today
  | none => false

theorem ok_sound {p : Provision} (h : p.ok = true) : replay p.edits 0 p.adopted = some p.today := by
  unfold ok at h
  split at h
  · rename_i t ht; rw [ht, sameText_eq h]
  · cases h

def upTo (p : Provision) (d : Day) : List Edit := p.edits.filter (fun e => Nat.ble e.day d)

/-- The words of the provision at the end of day `d`; `none` if it did not exist. -/
def asAt (p : Provision) (d : Day) : Option Text := (replay (p.upTo d) 0 p.adopted).getD none

/-- After the last edit, the provision reads as it does today. -/
theorem asAt_settled {p : Provision} {d : Day} (h : p.ok = true) (hd : ∀ e ∈ p.edits, e.day ≤ d) :
    p.asAt d = p.today := by
  have : p.upTo d = p.edits := by
    unfold upTo; rw [List.filter_eq_self]; intro e he; exact Nat.ble_eq_true_of_le (hd e he)
  unfold asAt; rw [this, ok_sound h]; rfl

/-- Before the first edit, the provision reads as adopted. -/
theorem asAt_untouched {p : Provision} {d : Day} (hd : ∀ e ∈ p.edits, d < e.day) : p.asAt d = p.adopted := by
  have : p.upTo d = [] := by
    unfold upTo; rw [List.filter_eq_nil_iff]
    intro e he hb; exact absurd (Nat.le_of_ble_eq_true hb) (Nat.not_le_of_lt (hd e he))
  unfold asAt; rw [this]; rfl

def inForce (p : Provision) (d : Day) : Bool := (p.asAt d).isSome

/-- Is the text on day `d` known to this model? -/
def known (p : Provision) (d : Day) : Bool := Nat.ble p.since d

/-- On day `d` the provision contains the words `w` at byte `i`. -/
def says (p : Provision) (d : Day) (i : Nat) (w : Text) : Bool :=
  p.known d && match p.asAt d with
    | some t => t.has i w
    | none => false

end Provision

/-! ## Cross-references -/

def resolves (ps : List Provision) (d : Day) (target : Key) : Bool :=
  ps.any (fun q => decide (q.id = target) && q.inForce d)

/-- Every reference in every provision in force on day `d` lands on a provision in force that day. -/
def allRefsResolve (ps : List Provision) (d : Day) : Bool :=
  ps.all (fun p => !p.inForce d || p.refs.all (resolves ps d))

/-- Keys are unique. -/
def keysUnique : List Key → Bool
  | [] => true
  | x :: xs => !(xs.any (fun y => decide (x = y))) && keysUnique xs

/-! ## Mutation testing

To show the checker has teeth, every edit is spoiled in several ways and each
spoiled history must be rejected. -/

def Text.bump (t : Text) : Text := ⟨t.len, t.code ^^^ 1⟩

def Op.mutants : Op → List Op
  | .create new => [.create new.bump, .create ⟨new.len + 1, new.code + 256 ^ new.len * 32⟩]
  | .splice i old new => [.splice (i + 1) old new, .splice i old.bump new, .splice i old new.bump,
                          .splice i ⟨old.len + 1, old.code⟩ new]
  | .repeal => [.create Text.empty]

/-- All the spoiled versions of a provision: one edit changed at a time, plus each edit dropped. -/
def Provision.mutants (p : Provision) : List Provision :=
  (List.range p.edits.length).flatMap fun k =>
    let e := p.edits[k]!
    let dropped := { p with edits := p.edits.eraseIdx k }
    dropped :: (e.op.mutants.map fun o => { p with edits := p.edits.set k { e with op := o } })

/-- How many mutants of the provisions are rejected (and how many in total). -/
def killed (ps : List Provision) : Nat × Nat :=
  let ms := ps.flatMap Provision.mutants
  (ms.countP (fun m => !m.ok), ms.length)

end LawCore
