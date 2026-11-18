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
| 35 | App code downloaded to the phone stays under 200 KB compressed | APP-4 | CI | P7 | app (keeps it small); lead (`scripts/size-budget.mjs` in CI) | `make size`; enforced in `make gate-p7` | — | 4 |
| 36 | Pathway steps link to official learning content where it exists; none invented | PTH-4 | Data | P2 | core-tools | core-tools: `tests/data/pack/` | — | 2 |
| 37 | A student who can't move sees no opportunity that needs relocation | ENG-6 | Unit | P1 | core-engine | core-engine: `app/core/` unit | — | 3 |
| 38 | The student's recorded name (3 s at most) is stored encrypted and opens the family summary | PRO-3 | e2e + unit | P4 | core-engine (name-clip record, P1); app (record + play) | core-engine: unit; reviewer: `tests/e2e/` | — | 9 |

**Moved to horizon 2:** hash-checked, all-or-nothing pack activation (v2 row 24); reviewed regional packs; teacher recommendations.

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
