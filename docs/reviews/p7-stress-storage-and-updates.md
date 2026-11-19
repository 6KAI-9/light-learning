# Review note: P7 stress tests (storage, kill mid-write, deploy then offline, full phone)

PRD IDs: APP-1, APP-2 (row 25), APP-3 (row 34), DEM-3 (row 28), PRO-2.
Specs: `tests/e2e/stress-storage.spec.ts` (6 tests), `tests/e2e/update-offline.spec.ts` (2 tests), helper `tests/e2e/support/deploy.ts`; `tests/e2e/error-log.spec.ts` (1 test, RED, uncommitted).

## What they prove (production build, CPU 4x)
- Kill mid-write [row 25]: an IndexedDB write is aborted before it commits (what a kill leaves, since a transaction is whole or nothing). The screen stays up; after a reload the interview is at the same question and the earlier three answers are all there; the interview then finishes with the hand-worked answers and the matches show. A vault record cut to half its length is refused as a failed unlock, not a crash, with no uncaught page error, and the other student on the phone still opens.
- Clear storage [row 1]: with only profile data cleared (app files kept) the app starts again offline from the first screen and the whole setup works with no network; with everything cleared (data, caches, service worker) online, it returns to the first screen and re-installs, "Ready offline" included, with no page error. The PRD does not say the app must announce that storage was cleared, so the specs do not require it.
- Full phone [row 28]: the cache refuses pack writes with `QuotaExceededError`, first at start-up (the pack index) and then while the district pack downloads. Both times the screen shows an alert and a button, not a blank page, and trying again after room is made goes on to the first-name screen.
- Deploy then offline [row 34]: a host serves two real, differently labelled builds (service worker file list and build id kept consistent). Installed on build one; offline, build two is deployed; the app still opens and works on build one and offers nothing. Back online, the next load shows the update prompt while the page is still build one and still works; after three more reloads it is still build one; "update now" switches to build two and the profile is still there.

## Fault injection (scratch copy, real code untouched)
| Fault | Result |
|---|---|
| Vault save deletes the old record before writing the new one (not atomic) | caught (row 25 cut-write test) |
| Settings read throws when storage is empty | caught (all clear-storage and full-phone tests) |
| Service worker skips waiting on install (updates replace the running build) | caught (both row 34 tests) |
| Offline check done with the browser's offline mode only | my first version of the row 34 test failed on this (the worker's own requests still got through), so it now uses the harness's `networkOff` |

## RED, uncommitted: an app fault (DEM-3, row 28)
`tests/e2e/error-log.spec.ts`: when start-up fails (full phone) the student sees the alert, but nothing is written to the local error log (`ll-error-log` stays empty). DEM-3 says errors go to a local log. Only React render errors and window errors are logged; the boot failure is caught in `app/screens/App.tsx` and never recorded. App's fix: record the boot error (time, place, short message, no IDs). Owner: app.

## Not proved
A real kill of the phone or Chrome while writing (the abort models it), a real full disk, iOS storage eviction, the "viewable in a debug screen" half of DEM-3, a real host redeploy with CDN caching.

Rules at risk: none found.

Verdict: storage and update specs **pass**; boot-failure logging **fix needed (app)**.
