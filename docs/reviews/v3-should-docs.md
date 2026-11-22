# Review: v3 SHOULD pass, DOCS-1 (row 61)

Reviewer, Sun 22 Nov 2026. Written before the app implemented it (CLAUDE.md task loop step 2); the specs now pass against app's working tree. Expected values come from FEATURES_V3 DOCS-1 and TEST_PLAN row 61, the hand-worked fixture personas, and the engine's own fresh run (the property), never from the wallet's output.

## What each test proves

| File | Proves |
|---|---|
| `tests/acceptance/doc-wallet.test.ts` (36 tests) | For **every persona of every pack** (the fixture packs and the real `guntur-v3` pack): the wallet lists exactly the documents of the Eligible and Near matches that the relocation filter leaves visible, once each in pack order, with the opportunities that need each and have/no/unknown from the stored answer; **the "biggest unlock" count equals a fresh engine run on a copy of the profile with that document answered "have"** (the opportunities that become Eligible and were not), is the best any missing document does, and is null when none moves anything; the profile is never mutated. Plus a hand-worked table: Asha, Chitra and Dev, mark sheet 1 (B); Gita, UDID card 2 (D and E); Bharat, Hari, Esha, Ira and Blank, none. |
| `tests/e2e/documents.spec.ts` (7 tests) | The screen at `/documents` lists Asha's four documents with the hand-worked needed-by counts (identity card 12, photograph 1, mark sheet 1, income certificate 1), name, where to get it and "Needed for N"; have/no/unknown from her interview answer; the card names the mark sheet, 1. "I have it" makes B Eligible and E Near (three gaps become two) and removes the card, "I do not have it" brings both back; the answer survives an offline reload; one document can unlock two opportunities (Gita's UDID card, D and E); with no Eligible or Near match the wallet says so; with no consent nothing is sent; with full consent no synced event carries a document answer. |

## Names and ids (sent to the app teammate)

`open-documents` on Home (shown once the interview is finished), route `/documents`, h1 `ui.docs_title`; `biggest-unlock` with `data-document` and `data-count` and the sentence `ui.docs_biggest`; `docs-list` with one `li` per document, `doc-<document_id>` with `data-have` (yes, no, unknown) and `data-needed-by`; buttons named `ui.docs_have` and `ui.docs_dont_have` with `aria-pressed`; `ui.docs_needed_by`, `ui.docs_empty`; the pure module `app/screens/state/doc-wallet.ts` (`buildWallet(profile, pack, now)`). The fixture packs carry the `ui.docs_*` keys.

## Expectations I changed, and why each follows a rule (§1.1)

Three expectations in my own first draft were wrong. I did not take any new value from the app's output: each is derived by hand from the fixture conditions and the rule named, and each was first noticed when a check disagreed with my table (two when I ran a throwaway reference of the engine over my table before the app existed; the third when app's list test failed). If any of them could not be derived by hand it would be reverted; all three can.

1. **Ira, UDID card: from "moves D and E" to "moves nothing" (null).** Ira (`per_fixture_two_ira`) answered "prefer not to say" to disability (`personas.mjs`). D has two groups: `disability` (field `f_fixture_disability`, `is_true`) and `udid` (`has_document`). With the card set to "have", the udid group passes; the disability group is still **unknown**, because ENG-2 and INT-3 say "Prefer not to say" gives Need info, never a pass and never a fail. CONTRACTS 1.5 rule 4: no failed group and at least one unknown group is `need_info`; Eligible needs every group to pass (rule 5). So D and E reach Need info, not Eligible, and no single document moves anything for Ira. My first working assumed her disability group passed; that was my mistake. Gita (disability "yes") does move both. (The persona table already said D and E are Near for Ira with the card missing, because the failed udid group is fixable and an unknown group never adds to the gap count, rule 3; "Near" was right, the unlock was not.)
2. **E with the mark sheet: from "Not eligible" to "Near" (e2e).** E has three groups failing for Asha: bank, exam, mark sheet, all fixable (`opportunities.mjs`, persona table: "three fixable gaps is more than two", CONTRACTS 1.5 rule 2, Not eligible). With the mark sheet "have" two fixable groups fail, and rule 3 (one or two fixable failed groups) gives **Near**; it is never Eligible. My first line said "still Not eligible"; rule 3 says otherwise.
3. **Relocation-hidden matches are not matches.** CONTRACTS 1.7: an opportunity with `needs_relocation` whose student answered `f_can_relocate` false is hidden everywhere and left out of the counts. M needs relocation and Chitra answered no, so M is Eligible in the engine but `visible` is false, not in her matches. The wallet scope and the unlock count in `doc-wallet.test.ts` now take only `visible` results; my first helper counted M, which a student could never see or apply to.

The property test itself (fresh engine run with the document set to "have") never changed; only its scope helper (item 3) and two hand-worked table rows (items 1 and 2).

## Not proved

- "Where to get it" is shown from the pack's sourced text; the link to the official portal or DigiLocker is not asserted (row 61 does not require it).
- The Hindi screen is not run; the card sentence has a no-number fallback in the fixture packs.
- The real Guntur pack's documents are covered by the property test only, not by an e2e run.
