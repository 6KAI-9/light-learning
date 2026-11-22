# Review: v3 SHOULD pass, DOCS-1 (row 61)

Reviewer, Sun 22 Nov 2026. Written before the app implemented it (CLAUDE.md task loop step 2); the specs now pass against app's working tree. Expected values come from FEATURES_V3 DOCS-1 and TEST_PLAN row 61, the hand-worked fixture personas, and the engine's own fresh run (the property), never from the wallet's output.

## What each test proves

| File | Proves |
|---|---|
| `tests/acceptance/doc-wallet.test.ts` (36 tests) | For **every persona of every pack** (the fixture packs and the real `guntur-v3` pack): the wallet lists exactly the documents of the Eligible and Near matches that the relocation filter leaves visible, once each in pack order, with the opportunities that need each and have/no/unknown from the stored answer; **the "biggest unlock" count equals a fresh engine run on a copy of the profile with that document answered "have"** (the opportunities that become Eligible and were not), is the best any missing document does, and is null when none moves anything; the profile is never mutated. Plus a hand-worked table: Asha, Chitra and Dev, mark sheet 1 (B); Gita, UDID card 2 (D and E); Bharat, Hari, Esha, Ira and Blank, none. |
| `tests/e2e/documents.spec.ts` (7 tests) | The screen at `/documents` lists Asha's four documents with the hand-worked needed-by counts (identity card 12, photograph 1, mark sheet 1, income certificate 1), name, where to get it and "Needed for N"; have/no/unknown from her interview answer; the card names the mark sheet, 1. "I have it" makes B Eligible and E Near (three gaps become two) and removes the card, "I do not have it" brings both back; the answer survives an offline reload; one document can unlock two opportunities (Gita's UDID card, D and E); with no Eligible or Near match the wallet says so; with no consent nothing is sent; with full consent no synced event carries a document answer. |

## Names and ids (sent to the app teammate)

`open-documents` on Home (shown once the interview is finished), route `/documents`, h1 `ui.docs_title`; `biggest-unlock` with `data-document` and `data-count` and the sentence `ui.docs_biggest`; `docs-list` with one `li` per document, `doc-<document_id>` with `data-have` (yes, no, unknown) and `data-needed-by`; buttons named `ui.docs_have` and `ui.docs_dont_have` with `aria-pressed`; `ui.docs_needed_by`, `ui.docs_empty`; the pure module `app/screens/state/doc-wallet.ts` (`buildWallet(profile, pack, now)`). The fixture packs carry the `ui.docs_*` keys.

## Faults found while writing

My own, fixed before the specs ran against the app: three hand-worked expectations were wrong and the property test or the app caught them (Ira's disability answer is "prefer not to say", so the UDID card cannot make D and E Eligible: none; E with the mark sheet is Near, not Not eligible; a match hidden by the relocation filter is not a match). No app fault.

## Not proved

- "Where to get it" is shown from the pack's sourced text; the link to the official portal or DigiLocker is not asserted (row 61 does not require it).
- The Hindi screen is not run; the card sentence has a no-number fallback in the fixture packs.
- The real Guntur pack's documents are covered by the property test only, not by an e2e run.
