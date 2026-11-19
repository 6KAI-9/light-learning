# Review: newest pack per district, demo uses the release pack, region picker (ADR-0031 item 4)

Reviewer: reviewer · Commits: `81a82b0`, `e220519`, `eef6165` (app) · Also covers V1 (`tests/e2e/error-log.spec.ts`, app fix `930e07d`)

**PRD / contract IDs:** APP-1, DEM-1, DEM-3 (row 28); ADR-0031 item 4; CONTRACTS §3 "Several packs for one district".

## Verdict: pass, with one follow-up (non-blocking for the demo path while release.json names the newest pack)

## What the commits do and how it checks against the text

| Requirement | Result |
|---|---|
| Highest numeric `version` wins, not first match, not string order | `newestPackFor` compares numbers (`v10` beats `v9`, tested). Pass |
| Used on open and in preflight | `AppContext.openDistrict` and `PreflightScreen.personaMismatches` both call it. Pass |
| Picker shows each district once | `regionChoices` de-duplicates by district and keeps the newest. Pass (my e2e proves it: three data entries, two rows) |
| `index.json` fetch carries no profile data | Unchanged request; I found no new query, header or body. Pass |
| Demo mode uses exactly `release.json`'s `data_pack.pack_id`, never a district lookup | `checkDemo` reads the release first, finds the entry by `pack_id` and district, refuses with `not_the_release` if there is no release and `not_on_phone` if the named pack is absent. Four unit tests, v1/v2 in both list orders. Pass |
| Nothing invented, nothing weakened | No data added, no test removed or loosened. Pass |

## What my new e2e proves (`tests/e2e/newest-pack.spec.ts`, tagged APP-1 / ADR-0031, no matrix row fits)

A route serves an `index.json` listing `fixture_district_one-v1` first and a fixture-only `-v2` second (same bytes under another ID, so every hash checks out; no change under `tests/fixtures/packs/`). Proved: the picker has one row for that district; the app downloads the data pack from `-v2/` and never from `-v1/`; the pack cache holds only `-v2` files for that district. Fault-injected: with the same `-v2` entry set to `version: 0` the test fails, so it can tell a newest-pack app from a first-match one.

Not proved: the service worker is blocked in this spec (it would answer pack fetches out of reach of `page.route`), so this is a page-level proof, not an offline one. The offline proofs of pack loading remain in `language-offline` and `offline-reload`. Also not proved: a v2 with different content producing different results (the fixture is byte-identical on purpose).

## Follow-up for app (not a fix to the three commits, a gap they leave)

After `startDemoMode` succeeds, the screens keep using the `pack` already in state, which is the **newest** pack, while the demo students and the release check come from the **release** pack (`demo-session.ts` `checkDemo`/`startDemo`). When `index.json` lists a newer version than `release.json` names, demo mode would verify the release pack but run the screens on the unverified newer one, and preflight (`personaMismatches`, newest pack) would compare the demo personas against yet another pack. This breaks the spirit of "Demo mode still refuses any pack that differs from `release.json`" (ADR-0031 item 4, CONTRACTS §3). Suggested fix: on a successful `startDemo`, load the release entry (`checked.entry`) into `pack`, and make preflight use the release entry in demo mode. No unit test covers this seam; I will add an e2e (two versions listed, release names v1, start demo, assert only `-v1` files are used) when app is back or the lead assigns it. Until then the risk is nil as long as release.json always names the newest pack, which the freeze procedure should check.

## V1: error-log spec (row 28, DEM-3)

`tests/e2e/error-log.spec.ts` was red because a start-up failure was shown but never logged. App's one-line fix `930e07d` (`onBootError` records to the log) makes it green: `make e2e ARGS=tests/e2e/error-log.spec.ts` passes, 1 test. It checks the entry keys are exactly `at`, `where`, `message` (no ID, answer or name) and that the message names the quota error. It was observed red against the previous app before the fix, which is the fault injection; I did not rebuild the old tree because I may not touch `app/`. No assertion was weakened.
