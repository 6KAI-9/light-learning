# Review: v3 Phase A (rows 39-46)

Reviewer, Fri 20 Nov 2026. Specs run against the app's committed work (`19e9a21`, then `4eddb61`). All finders are by role and accessible name (FEATURES_V3 §0.7), kept in one place: `tests/e2e/support/v3.ts`. The only non-semantic reads are the `<html>` attributes ADR-0035 (1) names (`data-theme`, `data-text-size`, `data-motion`).

## What each test proves

| Row | File | Proves | Result |
|---|---|---|---|
| 39 | `tests/acceptance/v3-tokens.test.ts` (62 tests) | Every ADR-0035 (9) token exists as 6-digit hex in light, dark and contrast; all 13 text pairs reach 4.5:1 and all 4 control pairs 3:1, computed with the WCAG formula (the formula is self-checked against 21:1, 1:1 and the #767676 boundary); dark and contrast differ from light; no hex colour in `app/**/*.{ts,tsx,css}` outside `tokens.css` and tests (scanner ignores `&#..;` entities, hashes, `#anchor` fragments, comments); `sw.ts` and `index.html` use only values also in `tokens.css`. | pass (`a571ade`) |
| 41 | `tests/e2e/no-brand.spec.ts` | `dist/` text files hold no `\bciti(bank\|group)?\b` and no `sign on`; matcher self-check passes "citizen", "cities", "sign-in". | pass (`55d07a4`) |
| 40 | `tests/e2e/theme.spec.ts` (7) | **Changed by ADR-0037** (Kaustav: first visit is light whatever the device prefers; this replaces "follows `prefers-color-scheme`", and I changed the expected value because the requirement changed by ADR, not to make a test pass). First visit light on light and dark devices, no dark flash; on a dark device choosing dark is kept on an offline reload, applied by DOMContentLoaded; toggle flips theme and the computed page background on 8 screens with no reload (marker survives); choice kept across screens; survives reload offline (browser offline and stopped server). | committed `601d252` holds the OLD default-follows-device assertion; the rewritten spec is uncommitted and 2 of its 7 tests are RED until app implements ADR-0037 (dark device first load is still dark). The other 5 pass. |
| 42 | `tests/e2e/landing.spec.ts` | At 360 px: no sideways scroll, all controls at least 48 px, card inside two screen-heights, notice strip names `opp_fixture_l` with 23 Nov (lead's ruling; see the file header for the hand-working), dismissal survives reload, loads offline both ways. | pass (`e0a7d39`) |
| 43 | `tests/acceptance/v3-assets.test.ts` + `landing.spec.ts` | Every `app/public/img/` file has an ASSETS row with source and licence; no row without a file (library rows are skipped); rasters are WebP at most 120 KB. Landing images at most 400 KB; every `<img>` has `alt`, and `alt=""` only with `aria-hidden` or a decorative role; picker avatars too. | pass (`a571ade`, `e0a7d39`) |
| 44 | `tests/e2e/shell.spec.ts` | Header controls by name; bell name carries the unread count; footer shows Ready offline; offline chip appears only offline; avatar after unlock; student and teacher `navigation` landmarks have 1 to 5 entries and every entry opens a screen with an h1 and no error. | pass (`e87500a`) |
| 45 | `tests/e2e/a11y-panel.spec.ts` (9) | Text size 125/150/200 and the four switches apply with no reload, each announced by a live region, root font doubles at 200%; each can be turned off; reduce motion leaves no running animation; all persist across reload offline (both ways); setting follows a student unlock; at 200% no text box overflows and no sideways scroll on 11 screens and in the panel; read aloud on speaks the headline, lead and notice (whole fixture sentences, in order, none twice, once per visit); off stays quiet. | pass (`f641c6d`, read-aloud commit after it) |
| 46 | `tests/e2e/axe.spec.ts` (8) | axe (wcag2a/aa/21a/21aa): no serious or critical violation on 11 screens in light and dark, with the panel open in both, and in high contrast; Tab reaches theme toggle, accessibility button and the card controls in reading order with a visible outline or shadow; panel opens and closes by keyboard with focus returning; icon buttons named. | pass (`6ae9830`) |

Also committed: fixture language packs carrying the new `ui.*` keys (`981bae2`, 112 keys from `app/screens/i18n/strings-needed.csv`), so the row 26 specs keep passing (13 of 13).

## Faults found

App faults (all fixed by app before commit):
1. Row 39: three hex colours in `app/screens/student/common.tsx`.
2. Row 45 (200% text): on the profile-picture screen avatar tiles overlapped, so one tile intercepted taps on another. Fixed in a later app commit; the 200% journey now passes.
3. Row 45: "read everything aloud" did nothing. Fixed in `4eddb61`. Note for app: on the very first visit, before any language is chosen, the landing page cannot speak (no language pack loaded yet). The test therefore chooses a language first. Decide whether first-visit read aloud matters for low-literacy users.

Spec faults (mine, fixed, none weakened): `watchTheme` ran before `document.documentElement` existed; the 200% overflow check counted 1 px visually-hidden live regions; the assets check treated a library row as a file; TypeScript `noUncheckedIndexedAccess` errors.

## Baseline specs changed

None. Existing specs were not edited; they still select by test id as before, and rows 1 to 38 are covered by the full run below.

## Not proved

- "Dismissal remembered for that notice only" (e2e): the harness cannot set a second clock or serve a second pack without app code changes. The app's own unit test covers the key.
- The notice strip is read from the fixture pack and demo clock, not the real Guntur pack.
- Row 41 scans `dist/` built with the fixture pack. A real pack containing a legitimate "Citi" would trip it.
- Row 44's bell is always "0 unread" in Phase A (notifications arrive in phase C), so a non-zero count is not tested.
- Visual quality (screens look right on a real phone) is Kaustav's human check for rows 42 and 43.

## Screenshots (`docs/screens/`)

Present in light and dark at 360 px: landing, home, matches, profile picture, accessibility panel, teacher. Gaps: no 360 px image for the interview question, opportunity, family summary, privacy or notifications screens.

## Full run

`make e2e` at `9fca702`: 144 passed, 0 failed (7.2 min), before the ADR-0037 rewrite of row 40. Baseline rows 1 to 38 stayed green.

## Open

Row 40: when app lands ADR-0037, the committed `601d252` version of `theme.spec.ts` will fail its "follows the device (dark)" case. Commit the rewritten file (working tree) at that moment.
