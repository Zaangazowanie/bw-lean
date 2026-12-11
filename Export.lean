import BwLean
open BwLean LawLean

/-! `lake env lean Export.lean > data/lean-export.json`: facts the site shows, computed by Lean
itself (not re-implemented in the site builder). -/

def tierName : Tier → String
  | .ordinary => "ordinary" | .twoThirds => "twoThirds" | .referendum => "referendum"

def keyStr (k : Key) : String := s!"{(numOf k).1}:{(numOf k).2}"

#eval do
  let rows := constitution.map fun (p : Versioned) =>
    s!"\"{keyStr p.key}\": \{\"ok\": {p.ok}, \"tier\": \"{tierName (tierS .literal p.key)}\", \"tierInclusive\": \"{tierName (tierS .inclusive p.key)}\", \"derogable\": {derogable ⟨true, true⟩ p.key}, \"refsResolve\": {p.refs.all (fun k => constitution.any (fun q => Nat.beq q.key k && q.inForce 20261211))}}"
  let (k, n) := killed constitution
  IO.println ("{\"provisions\": {" ++ ", ".intercalate rows ++ s!"}, \"mutantsKilled\": {k}, \"mutants\": {n}}")
