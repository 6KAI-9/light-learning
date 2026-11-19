# Review note: P2 student flow (rows 1, 2, 3, 5, 8, 10, 11, 25; also 19 and 26 specs)

PRD IDs: INT-1..3, ENG-3, ENG-5, TIM-3, PTH-1, PTH-2, PTH-5, PTH-6, PRO-1, APP-1, LNG-1, WCAG 2.1 AA.
Specs: `offline-reload`, `offline-journey`, `profiles`, `interview`, `matches`, `hindi`, `accessibility`, `status-and-ready` (all `tests/e2e/`). All run on the production build with the CPU slowed 4x.

## What the specs prove
- Row 1: the full journey runs with the browser offline and again with the preview server stopped, and survives a reload.
- Rows 2, 3: profiles and PIN, the interview in Asha's hand-worked order, "I don't know" and "Prefer not to say" always available, in English and in Hindi.
- Rows 5, 8, 10, 11: gap type and months, verbatim official quotes (never translated, unofficial translation marked), prepare-now, hand-off, "I applied".
- Row 25 and accessibility: 48 px targets, names, one heading per screen, `html lang` follows the language.
Expected values come from the hand-worked cases and the fixture packs, never from app output.

## Fault injection (the P2 specs were never seen failing before)
I copied the repo to a scratch folder (the real `app/` untouched) and put five faults into the copied screens, one at a time, running the then-existing specs.

| Fault put in | Result with the original specs |
|---|---|
| Near status shows the "eligible" words | **not caught** (30 of 30 pass) |
| An official quote shown in upper case | caught: 4 tests fail (row 8 x3 and the Hindi-quote test) |
| The official-source link removed | caught: 3 tests fail (row 8) |
| "Ready offline" shown before the files are stored | **not caught** |
| The play button on the where-to-go sentence removed | **not caught** |

Three of five faults slipped through: a real weakness in the P2 specs. I added `tests/e2e/status-and-ready.spec.ts` (3 tests, `[row 5]`, `[row 1]`, `[row 11]`). Re-run against the same three faults, each is now caught by exactly one of the new tests, and with no fault all three pass. (The row 1 test holds clip downloads back with `context.route`, so "Ready offline" is checked while files are still arriving, not only afterwards.)

## Contrast (WCAG 1.4.3 and 1.4.11), worked out from `app/styles/base.css` tokens
Ink on paper 15.84, ink on white 16.95, soft ink on paper 7.94, white on primary 12.57, good on good-bg 5.60, warn on warn-bg 6.59, bad on bad-bg 7.37, ink on info-bg 13.76, soft ink on info-bg 6.90, alert red on paper 6.11, primary links on paper 11.74, focus ring on paper 6.26. All pass AA (4.5 text, 3.0 UI). The pale `--ll-line` (1.39) is used only for separators and disabled controls; live tiles and inputs have 2 px primary borders (11.74). Not measured: text over the drawn pictures and the weave strip.

## Gaps to raise (from the earlier handover, still open)
1. The hand-off shows `where_text_en`; now fixed by ADR-0027 (`opp.<id>.where`), proved in Hindi by `hindi.spec.ts`.
2. On a `multi_enum` question `next` is disabled with nothing picked, so a student with none of the options can only answer "I don't know". Sent to app.
3. A Near gap on a not-open opportunity renders twice with the same test IDs (the specs scope to `gaps` to cope).
4. Row 26 app fault: Hindi is not downloaded until the second launch (see `p3-row26-language-packs.md`).

## Does not prove
Real phones, real voices, real Telugu, any real pack (all e2e use fixtures marked FIXTURE), the live deployed URL. Rules at risk: none found.

Verdict: **pass**, with the three added tests; the first-session Hindi fault is tracked under row 26.
