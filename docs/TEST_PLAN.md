# TEST PLAN — the behavioural test matrix with an owner per row

From ROADMAP §14 (v5) and PRD §5 and §10.2. Written by the lead on Mon 16 Nov 2026 (IST) and re-dated on Wed 18 Nov, without the `engineering:testing-strategy` skill (not installed). **Every row is a task with an owner.** Behaviour text is copied from ROADMAP §14.2. If the two disagree, the ROADMAP and PRD win, and the lead fixes this file.

**Columns:** **Builds** is the teammate whose code makes the row pass. **Proves** is who writes the tests that prove it, and where they live. **Human** is the person-only check (phone, field, review), which agent output never replaces. **Demo** ✓ marks the 18 rows the demo segment touches (ROADMAP §19.6), which get built first within MUST.

## How a test claims a row

- **TypeScript (Vitest, Playwright):** put `[row N]` in the test or describe title, e.g. `test('[row 4] Ravi is Near for … because …')`. One test may carry several tags.
- **Python (pytest):** put `row_N_` in the test name, e.g. `test_row_14_double_send_creates_one_record`.
- `scripts/rows.mjs` maps every result to its rows. A row is **green** when it has ≥ 1 tagged test, all of them pass, and none is skipped. **No tagged test means red.** `make ci` writes `metrics/tests.json` (rows passed, by tier; PRD §8.1).
- Citi window requirements (ROADMAP §18) are tagged `[citi <id>]` and `citi_<id>_`. `make gate-p9` requires all of them to pass.

## Test layers (ROADMAP §14.1)

| Layer | Runner | Where | Notes |
|---|---|---|---|
| Unit | Vitest; pytest | next to the code: `app/**/*.test.ts`, `tools/**/test_*.py`, `server/**/test_*.py` | Engine, timing, ranking, sentence templates, sync logic, crypto |
| Acceptance (from the PRD, written before implementation) | Vitest | `tests/acceptance/` | The reviewer writes them from PRD acceptance criteria; expected values from the PRD and personas, never program output |
| Data | pytest; Vitest | `tests/data/pack/` (pack validation, completeness, release check); `tests/data/personas/` (every persona through the engine) | Persona expected results are hand-worked from source text by the data team (ROADMAP §8.5) |
| End to end | Playwright | `tests/e2e/` | Phone-sized screen, CPU slowed 4×, **network off**. **Always against the production build** (`vite build` + `vite preview`), never the dev server. Offline proven **two ways**: browser offline **and** preview server stopped, then reload |
| API | pytest | `tests/api/` | FastAPI `TestClient`; the injected server clock |
| Human phone checks | people | recorded in `docs/STATE.md` | Test phone in airplane mode; who, which phone, pass/fail |

## CI order (`make ci`, ROADMAP §14.3)

Lint and type checks → unit tests → pack build and personas → completeness report → size budget → offline end to end → API tests → OpenAPI check. `make release-check` adds row 21. **Red CI means nothing merges, especially after Fri 20.**

---

## MUST (rows 1–15 and 17–28; 27 rows)

| # | Behaviour | PRD | Type | Phase | Builds | Proves (tests) | Human | Demo |
|---|---|---|---|---|---|---|---|---|
| 1 | Once the "Ready offline ✓" badge shows, the installed app opens from the home screen in airplane mode in under 3 s on the test phone; the flow passes with browser offline **and** server stopped; an interrupted background fetch resumes without downloading finished files again | APP-1 | Human + e2e | P0, P2 | app | reviewer: `tests/e2e/` | Kaustav (P0 install + airplane reload); Sowmiya (P2 journey) | ✓ |
| 2 | Two students on one phone: B cannot open A's profile without A's PIN; A's answers and results are unreadable in storage without it | PRO-1, PRO-2 | e2e + unit | P2 | core-engine (crypto, P1); app (profiles, PIN) | core-engine: `app/core/` unit; reviewer: `tests/e2e/` | — | ✓ |
| 3 | The whole interview can be finished with taps and audio, without reading | INT-1 | e2e + field | P2 | app | reviewer: `tests/e2e/` | Sowmiya (field session, P8) | ✓ |
| 4 | Each test persona gets exactly its hand-worked status for every opportunity; same input, same output; under 100 ms | ENG-1, ENG-4, DAT-5 | Data + unit | P1 | core-engine | core-engine: `app/core/` unit, `tests/data/personas/`; reviewer: `tests/acceptance/` | Isha (hand-worked personas); Rishi and Isha read 3 results aloud against the source (P1) | ✓ |
| 5 | A near-match names its missing step and fix type and plays it as audio | ENG-3 | e2e | P2 | app (core-engine supplies the gap) | reviewer: `tests/e2e/` | — | ✓ |
| 6 | "I don't know" is always offered, and "Prefer not to say" on sensitive questions; an unanswered or unknown condition never produces Not eligible; the interview never stalls on one | ENG-2, INT-3 | Unit | P1 | core-engine | core-engine: `app/core/` unit; reviewer: `tests/acceptance/` | — | |
| 7 | The interview never asks a question whose answer can't change any result; sensitive questions come only after tiers 1–2, and only if still needed | INT-2, INT-6 | Unit | P1 | core-engine | core-engine: `app/core/` unit; reviewer: `tests/acceptance/` | — | |
| 8 | Every condition shown has its official quote and source; the pack build fails on any condition missing URL, quote, date, fix type or two initials | ENG-5, DAT-1 | Data + e2e | P1 | core-tools (build fails); app ("Why?" screen, P2) | core-tools: `tests/data/pack/`; reviewer: `tests/e2e/` (P2) | — | ✓ |
| 9 | Timing state matches the hand-worked state on the demo clock; no date without a source; last cycle labelled as last cycle | TIM-1, TIM-2, DAT-3 | Unit + data | P1 | core-engine (timing); core-tools (date-source check) | core-engine: unit, `tests/data/personas/`; core-tools: `tests/data/pack/` | Rishi, Isha (demo-date list, Thu 16:00) | ✓ |
| 10 | An Eligible or Near opportunity that isn't open shows Prepare now | TIM-3 | e2e | P2 | app | reviewer: `tests/e2e/` | — | ✓ |
| 11 | Every opportunity's pathway lists documents, timing, where to go and steps; checklist ticks survive a restart offline; hand-off works online and offline; "I applied" is counted | PTH-1, PTH-2, PTH-5, PTH-6 | Data + e2e | P2 | core-tools (pathway data check); app | core-tools: `tests/data/pack/`; reviewer: `tests/e2e/` | — | ✓ |
| 12 | Family summary plays in full offline in English and Hindi, opening with the student's name | FAM-1 | e2e + human | P4 | app | reviewer: `tests/e2e/` | Kaustav (phone); Sowmiya (adult understands it, P8) | ✓ |
| 13 | Parental consent for an under-18 is recorded as an event before any sensitive sharing is possible | FAM-2 | e2e | P4 | app (core-engine's payload rule) | reviewer: `tests/e2e/` | — | |
| 14 | Changes made offline reach the server after reconnecting, with no duplicates | SYN-1 | e2e + API | P5 | server (idempotent sync); app (outbox, "Sync now") | server: `tests/api/`; reviewer: `tests/e2e/` | Kaustav (offline change shows for the teacher, P5) | ✓ |
| 15 | Every identified request body inspected. With default settings, no sensitive field and no opportunity ID reaches the server. With basic consent, no sensitive-flagged opportunity ID does | SYN-2, DAT-2 | API + e2e | P5 | core-engine (payload rule, P1); core-tools (sensitive flag); server | core-engine: `app/core/` unit; server: `tests/api/`; reviewer: `tests/e2e/` | — | ✓ |
| 17 | A student joins a class by code; the teacher signs in and sees both students' stage, counts, applications sent and stuck flags | TCH-0, TCH-1, PTH-6 | e2e | P5 | server; app (class code, teacher route) | reviewer: `tests/e2e/`; server: `tests/api/` | Kaustav (P5) | ✓ |
| 18 | OpenAPI docs are published and match the running API | SYN-4 | CI | P5 | server | server: `tests/api/` + `server/openapi_check.py` | — | |
| 19 | Audio never blocks a screen for more than 1.5 s; a missing or slow clip falls through the voice chain | VOI-1 | e2e | P3 | app | reviewer: `tests/e2e/` | Kaustav (flow speaks in English and Hindi, P3) | ✓ |
| 20 | Per language, every UI prompt and shipped explanation has a voice route in the completeness report; no stitched sentences; every English item, and every Hindi item unless Hindi is descoped by ADR per `LNG-2`, reviewed with initials; every unreviewed pack labelled | VOI-2, VOI-3, AI-1, LNG-2 | Data | P3 | core-tools | core-tools: `tests/data/pack/` (`metrics/languages.json`) | English reviewer, Hindi reviewer: initials per item by Fri 12:00 | |
| 21 | **Release check:** fails on any placeholder audio or text, and demo mode refuses to start with one (or with a pack that doesn't match the frozen release). **Warns**, never blocks, if fewer than 10 verified opportunities or any stage is uncovered | VOI-4, DEM-1, DAT-4 | Data + e2e | P7 | core-tools (`tools/release_check`); app (demo mode refuses) | core-tools: `tests/data/pack/`; reviewer: `tests/e2e/` | — | ✓ |
| 22 | Ask answers cite a real pack opportunity; an invented one is dropped; if the answer contradicts the engine, the engine wins; no profile data in the request | AI-2 | API | P6 | server | server: `tests/api/` | A team member: 5 English + 5 Hindi real questions (P6) | ✓ |
| 23 | Ask times out after 4 s and shows a saved answer; the kill switch turns Ask off without a redeploy | AI-2 | API + e2e | P6 | server; app (saved-answer screen) | server: `tests/api/`; reviewer: `tests/e2e/` | — | |
| 24 | Online, a spoken English and a spoken Hindi question are each transcribed and answered aloud; offline, the mic is hidden and nothing breaks; sensitive questions are tap-only | VIN-1 | Human + e2e | P6 | app (mic, voice-in provider); server (keys stay server-side) | reviewer: `tests/e2e/` | Kaustav (spoken questions on the test phone) | ✓ |
| 25 | Killing the app mid-interview loses no saved answer | APP-2, INT-5 | Human + e2e | P2 | app | reviewer: `tests/e2e/` | Sowmiya (P2 journey) | |
| 26 | A new data pack or language pack loads with no code change; the picker offers English and Hindi first, works offline, and switches every string | LNG-1, LNG-3 | Data + e2e | P3 | app (loader, picker); core-tools (second-district and stub-language test packs) | reviewer: `tests/e2e/`, `tests/fixtures/`; core-tools: `tests/data/pack/` | — | |
| 27 | Demo mode: fixed clock, two personas, the seeded stuck student in the server's demo class; the phone reset plus the server reset give identical runs on the phone and in the teacher view; preflight turns red when any check fails | DEM-1, DEM-2 | e2e + API | P7 | app; server (demo class, reset) | reviewer: `tests/e2e/`; server: `tests/api/` | Kaustav (full demo 3× without a crash, P7) | ✓ |
| 28 | Every screen shows a recoverable error state instead of a blank screen; errors are logged locally | DEM-3 | e2e | P7 | app | reviewer: `tests/e2e/` | — | |

## SHOULD (row 16 and rows 29–38), cut in the ROADMAP §15 order if behind

| # | Behaviour | PRD | Type | Phase | Builds | Proves (tests) | Human | Cut order |
|---|---|---|---|---|---|---|---|---|
| 16 | Teacher and student writes never collide; the later write wins within a field *(moved from MUST in v4)* | SYN-3 | API | P5 | server | server: `tests/api/` | — | 5 |
| 29 | "Have you heard of this?" is recorded per opportunity and counted | PTH-3 | e2e | P2 | app | reviewer: `tests/e2e/` | Sowmiya (share in `metrics/field-test.json`) | 11 |
| 30 | One real alumni voice note plays on its opportunity; consent on file | ALU-1 | Human | P4 | app (clip slot) | — (human only) | Sowmiya (recording + written consent, Fri 12:00) | 10 |
| 31 | Interest cards reorder matches but never change a status | INT-4 | Unit | P2 | core-engine (ranking) | core-engine: `app/core/` unit | — | 7 |
| 32 | **Top SHOULD, cut last.** `tools/draft_translations` produces a complete pack for any language code with no code change (CI runs it on a second code with a stub translator, so there's no LLM call; not shipped). The Telugu sample pack downloads from the picker, then the whole interview runs in Telugu in airplane mode, labelled unreviewed unless reviewed | LNG-4 | Data + e2e | P3 | core-tools (`tools/draft_translations`); app (download from the picker) | core-tools: `tests/data/pack/`; reviewer: `tests/e2e/` | Telugu speaker, only if free | 12 (last) |
| 33 | With consent, the teacher sees a student's matches and gaps; without, only counts | TCH-2, FAM-3 | e2e + API | P5 | server; app | server: `tests/api/`; reviewer: `tests/e2e/` | — | 8 |
| 34 | A new app version never replaces the running one without the user agreeing | APP-3 | e2e | P7 | app | reviewer: `tests/e2e/` | — | 4 |
| 35 | App code downloaded to the phone stays under 400 KB compressed *(raised from 200 KB by ADR-0037)* | APP-4 | CI | P7 | app (keeps it small); lead (`scripts/size-budget.mjs` in CI) | `make size`; enforced in `make gate-p7` | — | 4 |
| 36 | Pathway steps link to official learning content where it exists; none invented | PTH-4 | Data | P2 | core-tools | core-tools: `tests/data/pack/` | — | 2 |
| 37 | A student who can't move sees no opportunity that needs relocation | ENG-6 | Unit | P1 | core-engine | core-engine: `app/core/` unit | — | 3 |
| 38 | The student's recorded name (3 s at most) is stored encrypted and opens the family summary | PRO-3 | e2e + unit | P4 | core-engine (name-clip record, P1); app (record + play) | core-engine: unit; reviewer: `tests/e2e/` | — | 9 |

**Moved to horizon 2:** hash-checked, all-or-nothing pack activation (v2 row 24); reviewed regional packs; teacher recommendations.

---

## v3 rows (39–68): UI overhaul and portal features (`docs/FEATURES_V3.md`, PRD §12, ADR-0034)

Added Fri 20 Nov 2026. **These rows have their own gates** (`make gate-v3a` … `gate-v3d` per phase, `make gate-v3` for all of them), so `gate-p0` … `gate-p10`, `MUST_ROWS` and `SHOULD_ROWS` don't change. Every v3 gate also requires the **baseline rows**: every row that was green in the baseline run recorded in `docs/STATE.md` (Lead, "v3 baseline"), so no row that was green at baseline can go red. **End-to-end tests find elements by role and accessible name, never by CSS class or layout** (FEATURES_V3 §0.7). Phase **S** is the SHOULD pass, built in the order of its cut column reversed (VOX-2 first, RES-2 last).

### R2-MUST (rows 39–59; 21 rows)

| # | Behaviour | PRD | Type | Phase | Builds | Proves (tests) | Human |
|---|---|---|---|---|---|---|---|
| 39 | Every token text/background pair in the light, dark and high-contrast sets meets WCAG 2.1 AA (4.5:1 body; 3:1 large text and icons); no hex colour appears in `app/` outside `app/styles/tokens.css` | UI-1 | Unit | A | app | reviewer: `tests/acceptance/` (contrast computed from `tokens.css`; hex scan) | — |
| 40 | The theme follows the device setting by default; the toggle switches every screen without a reload, with no flash on first paint; the choice survives a restart in airplane mode | UI-1 | e2e | A | app | reviewer: `tests/e2e/` | — |
| 41 | The built app (`dist/`, not `docs/`) contains no whole word `citi`, `citibank` or `citigroup` and no phrase "sign on", case-insensitive and word-bounded (`\bciti(bank\|group)?\b`), so "citizen" and "cities" pass | UI-2 | CI | A | app | reviewer: `tests/e2e/` (reads the production build) | — |
| 42 | Landing page at 360 px: no horizontal page scroll, every tap target ≥ 48 px, the auth card visible within the first two screen-heights; the notice strip's text comes from the pack's nearest deadline and its dismissal is remembered for that notice only; the page works offline after the badge | UI-2 | e2e | A | app | reviewer: `tests/e2e/` | Kaustav (looks right on the test phone) |
| 43 | Every file in `app/public/img/` has a row in `docs/ASSETS.md` (source, licence, attribution); the landing page's images total ≤ 400 KB; every image has non-empty `alt`, or `alt=""` only when decorative | UI-3 | Unit + e2e | A | app | reviewer: `tests/acceptance/` (register), `tests/e2e/` (weight, alt) | Kaustav (approves hero image and avatar set) |
| 44 | The shell's header (logo, language, bell with unread count, theme, accessibility, avatar once logged in), student nav (≤ 5 tabs), teacher nav and footer are present by role and name; the footer shows "Ready offline ✓" or the download count; the offline chip shows when the network is off | UI-4 | e2e | A | app | reviewer: `tests/e2e/` | — |
| 45 | Each accessibility setting (text size 100–200%, high contrast, reduce motion, simple language, read aloud) applies instantly, is announced to screen readers and persists offline; at 200% text no element overflows on any R2 screen | A11Y-1 | e2e | A | app | reviewer: `tests/e2e/` | — |
| 46 | axe-core finds zero serious or critical issues on every R2 screen in both themes; every interactive element is reachable by Tab in reading order with a visible focus ring | A11Y-2 | e2e | A, then every phase | app | reviewer: `tests/e2e/` (axe-core) | — |
| 47 | The auth card has Student and Teacher tabs, each with Log in and Sign up, the "New here? / Already have a profile?" links and "Need help?" to the FAQ; the last tab used is restored on this device | AUTH-1 | e2e | B | app | reviewer: `tests/e2e/` | — |
| 48 | Student sign-up and log-in both work in airplane mode; the picker shows only avatar and first name (never a photo or another field); a wrong PIN can't open another student's profile | AUTH-2 | e2e | B | app | reviewer: `tests/e2e/` | — |
| 49 | Teacher sign-up, log-in, wrong password, rate limit (5 per 10 minutes per email) and token expiry (12 h) behave as specified; passwords are stored only as Argon2id or bcrypt hashes; a teacher sees only classes they own | AUTH-3 | API | B | server | server: `tests/api/` | — |
| 50 | A student photo is stored only inside the vault as its own record and is unreadable in storage without the PIN; the picker shows the avatar even when a photo is set; editing a profile detail re-runs matching | PROF-1 | Unit + e2e | B | app (core-engine if the vault needs a new record kind, by contract change) | core-engine: `app/core/` unit; reviewer: `tests/e2e/` | — |
| 51 | The teacher profile shows name, designation, institution, type, district, badge and classes with codes; the student-facing view shows only name, designation, institution and badge | PROF-2 | API + e2e | B | server; app | server: `tests/api/`; reviewer: `tests/e2e/` | — |
| 52 | The voice state machine chooses the specified prompt in each state (no profiles; profiles, none unlocked; unlocked and incomplete; complete; back after 7+ days); variants rotate but are fixed in demo mode; a prompt plays once per screen visit and never over another; mute is remembered per profile; logging in an existing profile never requests an onboarding prompt | VOX-1 | Unit + e2e | B | app | app: `app/providers/voice/` unit; reviewer: `tests/e2e/` | — |
| 53 | Every pack opportunity has exactly one of the seven categories and the pack build fails on a missing or unknown one; a tab with no verified opportunity says "Nothing verified here yet"; switching tabs never changes a status | DISC-1 | Data + e2e | C | core-tools (build check, by contract change); app | core-tools: `tests/data/pack/`; reviewer: `tests/e2e/` | Rishi, Isha (category per opportunity in the sheet) |
| 54 | Region, stream and the other filters combine with AND and never change a status; results and offline text search in the current language update in under 200 ms on the test phone; no GPS or location lookup | DISC-2 | Unit + e2e | C | app | app: unit; reviewer: `tests/e2e/` | Kaustav (speed on the test phone) |
| 55 | The pack holds ≥ 2 verified PwD opportunities (`pwd_relevant`); the UDID card appears in the pathway checklist wherever a condition needs it; a "yes" disability answer turns the PwD filter on by default; the disability answer never leaves the phone without consent (row 15 stays green) | DISC-3 | Data + e2e | C | research (drafts); core-tools; app | core-tools: `tests/data/pack/`; reviewer: `tests/e2e/` | Rishi, Isha (verify the PwD rows and UDID text) |
| 56 | With the demo clock fixed, the demo persona's bell lists exactly the expected deadline alerts (only matched or Interested opportunities, dates per TIM-2), with an unread count; marking read persists offline | NAV-1 | Unit + e2e | C | app | app: unit; reviewer: `tests/e2e/` (expected alerts worked by hand from the pack's timing rows) | — |
| 57 | Every Useful Link is HTTPS, on the official-domain allowlist, with a date checked and en/hi descriptions; AP-only links (MeeSeva, AP portals) show only for an AP region | NAV-2 | Data + e2e | D | core-tools; app | core-tools: `tests/data/pack/`; reviewer: `tests/e2e/` | Rishi, Isha (verify each URL) |
| 58 | The FAQ has 15–20 questions in seven groups, every one in English and Hindi, including the five required questions; each answer is read aloud on tap, offline | NAV-3 | Data + e2e | D | core-tools; app | core-tools: `tests/data/pack/`; reviewer: `tests/e2e/` | Hindi reviewer (initials per item) |
| 59 | *(cuttable)* Every resource has a source URL on an official or channel-owner domain, a licence note and a date checked; no Download button appears without `download_allowed: true`; downloaded files are listed under "My downloads" offline | RES-1 | Data + e2e | D | core-tools; app | core-tools: `tests/data/pack/`; reviewer: `tests/e2e/` | — |

### R2-SHOULD (rows 60–68; 9 rows), the SHOULD pass, cut from the top of the cut order

| # | Behaviour | PRD | Type | Phase | Builds | Proves (tests) | Human | Cut order |
|---|---|---|---|---|---|---|---|---|
| 60 | **First in the SHOULD pass.** `tools/render_audio` counts the characters to render and stops (with a BLOCKERS entry) if they exceed the plan's limit; re-rendering renders only changed strings; the completeness report lists a route for every English and Hindi prompt; clips play in airplane mode; ≤ 6 MB of audio per language | VOX-2 | Data + e2e | S | core-tools | core-tools: `tools/render_audio/` + `tests/data/pack/`; reviewer: `tests/e2e/` | Kaustav (ElevenLabs key, voice choice, plan limit) | 9 (cut last) |
| 61 | **Second in the SHOULD pass.** The "biggest unlock" count equals what a fresh engine run returns with that document set to "have", across every persona; document status lives only in the vault and never syncs without consent | DOCS-1 | Acceptance + e2e | S | app | reviewer: `tests/acceptance/` (property test), `tests/e2e/` | — | 8 |
| 62 | OTP happy path, expiry (10 min), wrong code ×3, non-allowlisted domain → unverified, invite code single-use; the badge says exactly what was proved and shows on the profile and class page | AUTH-4 | API + e2e | S | server; app | server: `tests/api/`; reviewer: `tests/e2e/` | Kaustav (email API key) | 7 |
| 63 | Tracker status changes persist offline and sync only as counts by status by default | TRACK-1 | e2e + API | S | app; core-engine (payload rule, by contract change) | core-engine: unit; reviewer: `tests/e2e/`; server: `tests/api/` | — | 6 |
| 64 | The "What if" simulator never mutates the stored profile, and its results equal a fresh engine run on the modified profile | DOCS-2 | Acceptance | S | app | reviewer: `tests/acceptance/` | — | 5 |
| 65 | "How we decide" works offline and its example rule shows a quote verbatim from the pack with the pack's source link | NAV-4 | e2e | S | app | reviewer: `tests/e2e/` | — | 4 |
| 66 | Export asks for the PIN and warns that the file isn't protected; after deletion no trace of the profile remains in IndexedDB; the server erases the pseudonymous profile's records on the delete event | RIGHTS-1 | e2e + API | S | app; server | reviewer: `tests/e2e/`; server: `tests/api/` | — | 3 |
| 67 | The printable checklist contains no sensitive field unless "include my details" is ticked | TRACK-2 | e2e | S | app | reviewer: `tests/e2e/` | — | 2 |
| 68 | Every faculty entry has a source URL or a consent reference; the build fails on any without one | RES-2 | Data | S | core-tools | core-tools: `tests/data/pack/` | Kaustav, Sowmiya (official pages or consent) | 1 (cut first) |

**R3 (no rows until Round 3):** AUTH-5, TEACH-1, LIVE-1, HELP-1, PREP-1, SHARE-1.

### v3 gates (`scripts/rows-lib.mjs`)

| Gate | Required rows | Optional | Human check (who) |
|---|---|---|---|
| `gate-v3a` | 39–46 + the baseline rows | — | Screenshots of each new screen, light and dark, 360 px, in `docs/screens/` (app) |
| `gate-v3b` | 47–52 + the baseline rows | — | Same |
| `gate-v3c` | 53–56 + the baseline rows | — | Same; PwD rows verified (Rishi, Isha) |
| `gate-v3d` | 57–59 + the baseline rows | — | Same; links verified (Rishi, Isha) |
| `gate-v3` | 39–59 + the baseline rows | 60–68 | Every R2-MUST screenshotted; Kaustav's sign-off at the Sun 17:00 freeze |

---

## What each machine gate requires (`make gate-pN`, mirrored in `scripts/rows.mjs`)

A **required** row must be green. An **optional** row ("and N" in §15) fails the gate only if it has tests and any of them fails. A row descoped by ADR is skipped, with the ADR shown. "Runners" narrows which suite's tests count, where a row's other half belongs to a later phase.

| Gate | Required rows | Optional | Required stages and files | Human check (who) |
|---|---|---|---|---|
| `gate-p0` | 1 (Playwright: offline reload both ways) | — | `e2e` passes; `APP_URL` and `API_URL/health` respond | App installs and reloads in airplane mode on the test phone; device-check results; voice tier in ADR-0004 (Kaustav) |
| `gate-p1` | 4, 6, 7, 9; 8 (Vitest + pytest); 2 and 15 (Vitest: crypto and payload-rule unit tests) | 37 | `build-pack` passes; `app/core` line coverage ≥ 90% | Data team reads 3 results aloud against the source text (Rishi, Isha) |
| `gate-p2` | 1, 2, 3, 5, 10, 11, 25; 8 (Playwright) | 29, 31, 36 | accessibility review recorded in STATE.md (manual) | A persona's full journey in airplane mode by someone who didn't build it (Sowmiya) |
| `gate-p3` | 19, 20, 26 | 32 | `completeness` passes | Flow speaks end to end in English and Hindi (Kaustav) |
| `gate-p4` | 12, 13 | 30, 38 | — | Summary understood by an adult, if the field session allows (Sowmiya) |
| `gate-p5` | 14, 15, 17, 18 | 16, 33 | `openapi-check` passes | Offline change appears for the teacher after reconnecting (Kaustav) |
| `gate-p6` | 22, 23, 24 | — | — | 5 English + 5 Hindi Ask questions answered correctly with citations (a team member) |
| `gate-p7` | every MUST row not descoped (includes 21, 27, 28) | 34, 35 | `release-check` passes; size budget enforced unless row 35 is cut | The full demo 3 times in a row without a crash (Kaustav) |
| `gate-p8` | every MUST row not descoped | — | `metrics/field-test.json` exists | n real rural testers recorded, however small (Sowmiya) |
| `gate-p9` | every `[citi …]` test passes (none yet = pass, with a notice) | — | — | — |
| `gate-p10` | every MUST row not descoped | — | `release-check` passes | Preflight on the demo phone and the backup; two clean rehearsals |

Phase green = gate exits 0 → `make ci` exits 0 on the pushed commit → the human check is recorded in `STATE.md` → tag `pN-green` (ROADMAP §1.3).

## Canvas promises are acceptance tests (ROADMAP §3.2, PRD §10.2)

| # | Promise | Tier | Rows |
|---|---|---|---|
| 1 | Two students on one phone | MUST | 2 |
| 2 | The offline Telugu interview | **At risk:** the offline interview is MUST; Telugu is LNG-4, top SHOULD. If it misses RC1, say so | 3, 7, 19, 32 |
| 3 | District matches with eligibility explained offline | MUST | 4, 5, 8, 9 |
| 4 | One alumni voice note ("voices from your block") | SHOULD: needs a real person with consent; if missed, say so | 30 |
| 5 | The parent summary | MUST | 12 |
| 6 | The teacher view | MUST | 17 |
| — | Main metric: "we count applications sent" | MUST | 11, 17 |

## Test personas are the engine's acceptance tests (ROADMAP §8.5, PRD DAT-5)

Realistic made-up students (not real people). The data team works out each persona's expected **status and timing state for every opportunity** by hand from the source text, on the fixed demo clock (Mon 23 Nov 2026, 11:00 IST). **6 by Thu 19, 10:00; 10 by Thu 19, 22:00 (MUST); 15 if time allows.** Together they must cover: girls and boys; every category; under and over 18; Class 9 to graduation; can and cannot relocate; missing documents; unknown answers. Lakshmi and Ravi (ROADMAP §19.6) are personas too, and any change to their background goes back to the data team. Until real personas exist, the engine is tested against fixture personas in `tests/fixtures/`, clearly fake and never shipped.
