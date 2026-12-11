import BwLean
open BwLean LawCore

/-! `lake env lean Export.lean > data/lean-export.json`: facts the site shows, computed by Lean
itself (not re-implemented in the site builder). -/

def tierName : Tier → String
  | .ordinary => "ordinary" | .twoThirds => "twoThirds" | .referendum => "referendum"

def keyStr (k : Key) : String := s!"{k.n}:{k.suf}"

#eval do
  let rows := constitution.map fun (p : Provision) =>
    s!"\"{keyStr p.id}\": \{\"ok\": {p.ok}, \"tier\": \"{tierName (tierS .literal p.id)}\", \"tierInclusive\": \"{tierName (tierS .inclusive p.id)}\", \"derogable\": {derogable ⟨true, true⟩ p.id}, \"refsResolve\": {p.refs.all (resolves constitution 20261211)}}"
  let (k, n) := killed constitution
  IO.println ("{\"provisions\": {" ++ ", ".intercalate rows ++ s!"}, \"mutantsKilled\": {k}, \"mutants\": {n}}")
