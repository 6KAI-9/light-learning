# Review: v3 SHOULD pass, DOCS-2 "What if" simulator (row 64)

Reviewer, Sun 22 Nov 2026. Written before the app implemented it; status below.

## What each test proves

| File | Proves |
|---|---|
| `tests/acceptance/what-if.test.ts` | For every Near, visible opportunity of every persona of every pack (fixture packs and the real `guntur-v3` pack), for each of its steps alone and all together: `simulate(...)` returns an evaluation deep-equal to a **fresh engine run on the profile with the step answers applied**, its `changes` are exactly the visible opportunities whose status differs, the stored profile is byte-identical afterwards, and each step's answer makes its own condition pass. A hand-worked table for Asha (checked by hand from CONTRACTS 1.5 and the fixture conditions): B has one step, the mark sheet, and ticking it gives B near to eligible and E not eligible to near and nothing else; C has a bank and an exam step, the bank alone leaves C Near and makes O Eligible, both make C Eligible; no step, no change. |
| `tests/e2e/what-if.spec.ts` (5 tests) | On Near opportunity B the button opens a panel with exactly its one step; ticking it shows exactly the two hand-worked changes (B near to eligible, E not eligible to near), unticking clears them; closing, or reloading with the step ticked, leaves B Near and the mark sheet "no"; confirming stores the answer the way the wallet does; a wait step on D (age, born March 2009) shows D near to eligible at a later date, has no confirm and saves nothing; on the wallet the same button on a missing document shows the same changes and "I have it" is the confirm. |

## Interface (app's design, agreed)

`app/screens/state/what-if.ts`: `whatIfSteps(result, opportunity)`, `simulate(profile, pack, now, steps, until?)` returning `{ evaluation, changes }`. Screen: `whatif-open` (`aria-expanded`), `whatif-panel` with one checkbox `whatif-step-<condition_id>` per missing step (named by the gap's step text; an age gap is one too and runs the engine at a later date), `whatif-results` with `whatif-change-<opportunity_id>` (`data-from`, `data-to`) or the text `ui.whatif_none`, `whatif-confirm` (the only thing that stores; none for a wait), `whatif-close`; on the wallet `whatif-doc-<document_id>` with "I have it" as the confirm. Fixture keys `ui.whatif_*`.

## Not proved

- The exact later date a wait runs at (only that D becomes Eligible after waiting, which I worked by hand: born March 2009, certainly 18 by the end of March 2027).
- Hindi screen, and the real Guntur pack in e2e (the property test covers the pack).
