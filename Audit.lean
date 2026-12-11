import Lean
import BwLean

/-! Run `lake env lean Audit.lean`. Fails if any theorem in LawCore or BwLean depends on an axiom
other than Lean's three standard ones (so: no `sorry`, no `native_decide`, no added axioms). -/

open Lean in
def auditRun : Elab.Command.CommandElabM Unit := do
  let env : Environment ← getEnv
  let ok : List Name := [``propext, ``Classical.choice, ``Quot.sound]
  let mut n : Nat := 0
  let mut bad : Array (Name × Name) := #[]
  for (name, ci) in env.constants.toList do
    let some mod := env.getModuleIdxFor? name | continue
    let modName := env.header.moduleNames[mod.toNat]!
    unless (`LawCore).isPrefixOf modName || (`BwLean).isPrefixOf modName do continue
    unless ci matches .thmInfo _ do continue
    if name.isInternal then continue
    n := n + 1
    let axs ← Elab.Command.liftCoreM (collectAxioms name)
    for a in axs do
      unless ok.contains a do bad := bad.push (name, a)
  if bad.isEmpty then
    logInfo m!"audit ok: {n} theorems, standard axioms only"
  else
    throwError m!"audit failed: {bad.toList}"

open Lean Elab Command in
elab "#audit" : command => auditRun

#audit
