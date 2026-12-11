#!/usr/bin/env bash
# Fails on sorry/admit/native_decide/new axioms in the sources, then checks every theorem's axioms.
set -euo pipefail
cd "$(dirname "$0")/.."
# Code only: skip mentions inside backticks in doc comments.
if grep -rnE '\bsorry\b|\badmit\b|native_decide|^\s*axiom ' --include=*.lean LawCore BwLean BwLean.lean LawCore.lean | grep -vE '`(sorry|native_decide)`'; then
  echo "forbidden construct found" >&2; exit 1
fi
lake env lean Audit.lean
