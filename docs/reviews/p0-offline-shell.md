# Review: offline app shell (P0, row 1)

**Verdict: pass for the P0 half of row 1.** Reviewed Wed 18 Nov 2026 at commit `0c35c59`.

**PRD ID:** APP-1. **Row:** 1. **Test:** `tests/e2e/offline-reload.spec.ts`, using `tests/e2e/support/harness.ts`.

## What the tests prove

All three run on the production build, on a phone-sized screen, with the CPU slowed 4 times.

- With the browser offline, the saved app reloads from the service worker and `/device-check` opens.
- With the preview server stopped (its own server on port 4174), the app reloads and `/device-check` opens.
- With no network, a newly opened page shows the app in under 3 seconds.

Both offline proofs have a control. A browser that never saved the app must fail to load it under the same conditions, so a pass can't come from a network that was still on or a server that was still running.

## What these tests do not prove

- **The "Ready offline ✓" badge with packs.** The tests wait for the shell status only. The student flow offline and the pack download belong to P2.
- **Resuming an interrupted download.** Also P2. These tests will carry the `[row 1]` tag only when the feature exists, because every tagged test must pass for gate-p0.
- **The test phone.** The 3-second figure is from a slowed desktop browser. Install from the home screen and the airplane-mode reload stay Kaustav's phone check.
- **Deployed URLs.** gate-p0 also needs `APP_URL` and `API_URL`, which this spec doesn't touch.

## Rules checked (CLAUDE.md, ROADMAP §14.1)

The tests use the production build, never the dev server, and retries are 0. Nothing is mocked or skipped.
