# Review: engine and interview against the PRD (P1)

**Verdict: pass, for what these tests cover.** Reviewed Wed 18 Nov 2026 at commit `73f7132`.

**PRD IDs:** ENG-1, ENG-2, ENG-3, ENG-4, ENG-6, DAT-5, TIM-1, TIM-3, INT-2, INT-3, INT-4, INT-6, FAM-2.
**Rows tagged:** 4, 6, 7, 9, 31, 37.
**Tests:** `tests/acceptance/engine-personas.test.ts`, `unknown-answers.test.ts`, `interview-order.test.ts`.

## What the tests prove

- All 5 fixture personas, plus the second-district persona, get their hand-worked status, gaps and timing state for every opportunity.
- All 19 operators give the hand-worked pass, fail and unknown, including straddling bands and the birth-month case. Unanswered, "I don't know" and "Prefer not to say" are always unknown.
- Turning any answer into an unknown never creates a new Not eligible.
- Asha's interview matches a sequence worked by hand from §1.8, step by step.
- For every persona, each question asked can change a result. This is checked by brute force through `evaluateOpportunities`, not through the interview's own scoring.
- Tier order, the "why we ask" counts, the follow-up rule and the hidden-opportunity rule hold.
- Ranking, relocation hiding, Prepare now items and `consentGrantor` match hand-worked values.

## Where the expected values come from

They are typed by hand in `tests/fixtures/src/`, from the CONTRACTS §7.2 table and the §1.4 to §1.8 rules. `tests/acceptance/support/fixture-oracle.ts` is a separate reading of the contract that shares no code with `app/core`. It only checks the hand-worked tables for mistakes and supplies no expected value.

## Could these tests fail?

The engine was already written when these tests first ran, so they were never seen red against missing code. To check they can fail, I broke a scratch copy of `app/core` five ways. The real code was not touched.

| Fault put in | Tests that failed (of 359) |
|---|---|
| An unknown group counts as a "cannot change" failure | 120 |
| Questions with a score of zero are allowed | 14 |
| Lowest score asked first | 3 |
| Tier 3 asked before tier 1 | 6 |
| Wait months off by one | 5 |

## What these tests do not prove

- **Real data.** Only fixture personas run here. The data team's hand-worked personas still have to pass (`tests/data/personas/`).
- **The 100 ms limit on the test phone.** It is measured in Node on this machine. `metrics/perf.json` and the phone remain the evidence for ENG-4.
- **Rows 10 and 13.** The Prepare now and `consentGrantor` tests are deliberately untagged. Those rows need their end-to-end proof, and a tag here would turn them green without it.
- **Crypto, the sync payload rule and `reconcileAskAnswer`.** Not covered here (rows 2, 15, 22).

## Rules checked (CLAUDE.md, ROADMAP §1.1)

No test is skipped or weakened, and the unit under test is not mocked. One assertion in `interview-order.test.ts` changed before commit, because my step label read `question_id` from the `interest_cards` step. The hand-worked sequence did not change.

**To confirm:** §1.5 says `months` runs to the month the student "first certainly meets the bound". I read that as the month holding the birthday, so a student born in March 2009 waits 4 months from November 2026. The engine agrees. If the lead reads it as the first full month after the birthday, the value becomes 5, and both the engine and `tests/fixtures/src/cases.mjs` change.
