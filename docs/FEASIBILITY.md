# Botswana law in Lean: feasibility note (11 Dec 2026)

**Short answer:** feasible, and the Constitution is already done to a first standard today. The open
question is history before 2019, not the technology.

## What "formalised" means here
1. **The words, checked.** All 122 provisions of the Constitution (ss 1–127 and both Schedules) sit in
   Lean. Lean checks, byte for byte, that the 2019 official consolidation plus every dated change gives
   the text e-Laws prints today, and that every edit finds the exact words it removes.
2. **The rules, as programs.** The parts that are really arithmetic or procedure are written as
   functions, and Lean proves facts about them:
   - s 89 amendment tiers;
   - the s 88 referral to Ntlo ya Dikgosi;
   - s 16 derogation;
   - s 17 emergency time limits;
   - s 35 succession;
   - s 58 and s 77 composition;
   - s 91, the life of Parliament.
3. **Quotations tie the two together.** Each number a rule uses is backed by a checked quotation from
   the text (for example "61 Elected Members" in s 58, in force from 5 Sept 2024).

## Honest limits
- Lean checks **structure and consistency, not interpretation.** Where the text is ambiguous, we show
  the ambiguity and do not pick a side. Examples:
  - does "sections 47 to 51 inclusive" cover 51A?
  - s 35(1) against s 35(4) on presidential vacancy.
- **History only goes back to 26 May 2019** for the full text. That is the oldest official
  consolidation reachable online (botswanalaws.com, via the Internet Archive). For 1966–2019 we have
  the amending Acts as PDFs from e-Laws, but rebuilding the text Act by Act back to 1966 is **weeks**
  of careful work. Three things are missing:
  - BotswanaLII blocks automated access;
  - the parliament.gov.bw PDF sits behind an expired certificate;
  - Act 22 of 1987 and Act 28 of 1978 are not on e-Laws at all.
- e-Laws says its electronic texts are "not the official or authorised version"; the printed Gazette is.
  Official texts of laws are outside copyright in Botswana (Copyright Act, Cap. 68:02, s 6(2)(b)).
- No lawyer has reviewed it. The site says plainly: a formal model of the text, not legal advice.

## Days versus weeks
| Days (done or this week) | Weeks |
|---|---|
| Constitution text and the 2019→2026 history, checked | Full history from 1966 (19 amending Acts plus S.I.s) |
| s 89/88/16/17/35/58/77/91 models | Every section's rules as programs, like Leanvidhan's 2,600 rules |
| Site with search and an "as at" view | Statutes with heavy arithmetic (tax, pensions) |

## Next laws, in order of value
1. **Data Protection Act, 2024 (Act 19 of 2024)**, the successor to Act 32 of 2018 (both listed on e-Laws). Its deadlines, lawful bases and breach
   notification map cleanly to checked rules.
2. **Employment Act (Cap. 47:01)**: notice periods, leave, severance arithmetic.
3. **Companies Act (Cap. 42:01)**: filing deadlines, resolutions and majorities (the same majority core as s 89).
4. **Electoral Act**: it pairs with the s 32/35 models.

## Shared core with South Africa
`LawCore` (text-as-number, dated edits, majorities) is written to be shared with rsa-lean. It is
country-neutral, MIT licensed, and the idea is credited to Leanvidhan (Kuber Mehta, Apache-2.0).
