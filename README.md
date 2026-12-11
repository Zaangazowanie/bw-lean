# bw-lean: Molaotheo wa Botswana in Lean 4

[![build](https://github.com/Zaangazowanie/bw-lean/actions/workflows/build.yml/badge.svg)](https://github.com/Zaangazowanie/bw-lean/actions/workflows/build.yml)

**The Constitution of Botswana as a formal model in Lean 4.** Every section and both Schedules, every
change to the words since 26 May 2019, and the rules for amending it, emergencies, presidential
succession and the composition of Parliament and Ntlo ya Dikgosi, checked by machine.

Site: **https://bwlean.michaelponcana.com**

> A formal model of the text, **not legal advice**. Lean checks structure and consistency, not
> interpretation. Where the text is ambiguous we show the ambiguity and leave it unresolved.

## Numbers
See `data/stats.json` (regenerated on every build): 122 provisions, 250 dated edits replayed byte for
byte, 1,250 mutant histories all rejected, 112 cross-references resolved, and every theorem in
`BwLean/` and the shared core checked with Lean's standard axioms only.

## Check it yourself
```bash
curl -sSfL https://raw.githubusercontent.com/leanprover/elan/master/elan-init.sh | sh -s -- -y --default-toolchain none
lake build          # checks everything; no Mathlib
bash tools/audit.sh # no sorry, no native_decide, standard axioms only
```

## Layout
| Path | What |
|---|---|
| [law-lean-core](https://github.com/Zaangazowanie/law-lean-core) | The shared, country-neutral core (`LawLean`), used by this repo and [rsa-lean](https://rsalean.michaelponcana.com) and pinned by commit in `lakefile.toml`. It covers text as a number with byte-level proofs (`Text`, `Bytes`), dated replay and "as at" (`Versioned`), Acts and changes (`History`), references (`Code`), majorities and requirements (`Majority`), and mutation testing (`Mutation`). |
| `BwLean/Text/` | The 122 provisions: the 2019 text, the dated edits and today's text. **Generated** by `tools/gen_text.py`. |
| `BwLean/Constitution.lean` | Replay, cross-reference and mutation theorems over the whole Constitution. |
| `BwLean/Amendment.lean` | s 89 tiers, s 88(2) referral to Ntlo ya Dikgosi, s 94. |
| `BwLean/Rights.lean` | s 16 derogation, s 16(2) detention safeguards, s 17 emergencies. |
| `BwLean/Executive.lean` | s 34 tenure, s 35/36 vacancy and succession, s 91 life of Parliament. |
| `BwLean/Parliament.lean` | s 58 composition, ss 77–78 and the Second Schedule (Ntlo ya Dikgosi). |
| `BwLean/Cites.lean` | Dated quotations that tie each model's numbers to the text. **Generated**. |
| `BwLean/Notes.lean` | Audit of the publisher's amendment notes. **Generated**. |
| `sources/` | Snapshots of the two source pages. |
| `tools/` | Parser, generators, audit and stats. |
| `site/` | Static site builder. CI publishes `site/dist` to the `site` branch, and the VPS deploys from there. |

## Sources and text status
- **Today:** Botswana e-Laws, Attorney General's Chambers, https://elaws.gov.bw/constitution-of-botswana/constitution-of-botswana/, retrieved 11 Dec 2026. Its amendment list ends with S.I. 93 of 2024.
- **26 May 2019:** botswanalaws.com, the earlier site of the same consolidation, via the Internet Archive: https://web.archive.org/web/20190526221248/http://www.botswanalaws.com/principal-legislation/constitution-of-botswana
- Official texts of laws are outside copyright in Botswana (Copyright and Neighbouring Rights Act, Cap. 68:02, s 6(2)(b)). e-Laws states its electronic versions are not the official or authorised version; the Government Gazette is.
- The licence (MIT) covers the code, proofs and site, not the legal text.

## Credit
The central idea, a text stored as a base-256 number so that Lean's kernel can check edits by exact arithmetic, and the
mutation test, come from [Leanvidhan](https://github.com/Kuberwastaken/leanvidhan) by Kuber Mehta
(Apache-2.0), which formalises the Constitution of India. This repository is an independent
implementation; no code was copied.
