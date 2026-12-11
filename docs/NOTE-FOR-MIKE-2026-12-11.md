# bw-lean is live: https://bwlean.michaelponcana.com

**The Constitution of Botswana (Molaotheo wa Botswana) is formalised in Lean 4, and every check passes.**
Repo (public, MIT): https://github.com/Zaangazowanie/bw-lean

## Numbers, counted the way Kuber counts them
| | bw-lean | Leanvidhan (India), for scale |
|---|---|---|
| Lines of Lean | 3,828 (including 691 in the core shared with South Africa; most of the rest generated from the official text) | 16,261 |
| Statements checked | 118 theorems (100 for Botswana, 18 in the shared core) | 415 |
| Errors found by mutation testing | 1,250 of 1,250 spoiled histories rejected (0 survive) | 2,955 of 2,974 |
| Text covered | 122 provisions (ss 1–127, both Schedules), 250 dated edits since 26 May 2019, 112 cross-references | 106 amendments since 1949 |

Each statement is checked by Lean's kernel using only the standard axioms (audited on every build). India is bigger because its history goes back to 1949. Ours goes back to 2019 for now.

## What it found
1. **An open question on entrenchment.** s 89 entrenches "sections 47 to 51" and "63 to 66". Does that cover 51A (the DPP) and 65A (the IEC), both inserted later? Lean shows these are the only two sections where the readings differ.
2. **A drafting tension in s 35.** Since 1997 the Vice-President becomes President at once, yet s 35(4) still says the Assembly shall elect a President within 7 days.
3. **The amendment threshold is 45 or 46 votes,** depending on whether the Speaker is a Member (s 94).
4. **The Constitutional Court Bill (2025) cannot become law without a referendum.** It changes Chapter VI.
5. **The official e-Laws page has gaps and slips.** 8 of its 19 listed amending Acts are never cited against a section, there are typos in s 103 and s 68(5), and the publisher made 245 silent typesetting changes since 2019.

## Limits
- Lean checks structure and consistency, not interpretation. Not legal advice; no lawyer has reviewed it.
- History before 2019 is not yet replayed. The amending Acts (1969–2022) are saved in the repo for that; it is about 2–3 weeks of careful work.
- BotswanaLII blocks automated access, and the Parliament PDF has an expired certificate. Acts 22/1987 and 28/1978 are not online.

## Next laws, in order
1. **Data Protection Act, 2024 (Act 19 of 2024).** Deadlines and lawful bases map cleanly to checked rules.
2. **Employment Act (Cap. 47:01).** Notice, leave and severance arithmetic.
3. **Companies Act (Cap. 42:01).** Resolutions and majorities, reusing the s 89 majority core.
4. **Electoral Act.** Pairs with the s 32/35 presidential election models.
5. **The full 1966 → 2019 history of the Constitution.**

## Running on its own
GitHub builds and checks every change, and the site updates only if Lean accepts everything. A VPS watchdog sends Telegram alerts (flow "bwlean") if the build fails, the site goes stale or the certificate nears expiry. bw-lean and South Africa's rsa-lean now run on one shared core, law-lean-core (https://github.com/Zaangazowanie/law-lean-core), pinned to the same commit.
