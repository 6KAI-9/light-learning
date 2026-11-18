# STATE — the ledger and the handover between work blocks

**Rules** (ROADMAP §0.2, §1.2, §1.6): one section per teammate, **written only by its owner**. Humans write only phone-check lines. Update after **every green task and every gate**. If this file doesn't fully say where things stand, it's wrong. Agents commit green tasks through `scripts/commit-green.sh`, and the lead merges to `main` through `scripts/merge-green.sh` (ADR-0017, ADR-0018).

**Now:** Wed 18 Nov 2026, ~17:00 IST · **Plan:** ROADMAP v5.2, PRD v2.3 · **Phase:** §0 Bootstrap, finishing from 17:00 · **Last merge to `main`:** `fdc1d2f` · **Branch:** `integration`

---

## Lead (Kaustav's session)

**Phase:** §0 Bootstrap. The lead's files are written and checked, including the Round 2 re-base. Kaustav's bootstrap commit `3594343` is on `main` and `integration`. No teammates are spawned. `docs/CONTRACTS.md` isn't started.

**§0 tasks**
- [x] Operating files (§0.2): `LICENSE` (MIT), `CLAUDE.md`, `docs/STATE.md`, `docs/DECISIONS.md`, `docs/BLOCKERS.md`, `docs/TEST_PLAN.md`, `docs/BRIEF.md`, `docs/CANVAS.md`
- [x] ADR-0001–0017 and the dependency log in `docs/DECISIONS.md`
- [x] Scaffold (§7), `Makefile`, `scripts/`, `.github/workflows/ci.yml`, `.claude/settings.json`, hooks, spawn prompts in `docs/team/`
- [x] `Date()` lint rule and script permission rules added (B-005, B-007)
- [x] Bootstrap commit made by Kaustav (`3594343`)
- [ ] `docs/CONTRACTS.md`: contracts-drafter (Fable), **Wed 17:00**, not started
- [ ] §0.1 branch protection: skipped by Kaustav (B-002)

**Round 2 re-base, Wed 18 Nov**
- [x] `docs/BRIEF.md` rebuilt from all five screenshots, in Citi's wording, with the workbook's evaluation sheet; provisional banner removed. Phone numbers and email addresses left out
- [x] `docs/ROADMAP.md` v5: dates, §15 re-dated, deck track, Citi's template, mentor protocol, backup presenter plan, §21, §22, §25
- [x] `docs/PRD.md` v2.3: Q1 narrowed, Q13–Q15 added, demo clock and deadlines moved
- [x] ADR-0014, ADR-0015, ADR-0016; superseded-date notes under the older ADRs
- [x] `docs/TEST_PLAN.md`, `docs/team/*`, `CLAUDE.md`, `docs/BLOCKERS.md` aligned

**Git rule change (ADR-0017, Wed 18 Nov)**
- [x] `scripts/commit-green.sh` and `scripts/ownership.mjs`, with tests in `tests/tooling/commit-green.test.ts`
- [x] `guard-bash.mjs`: raw commit and push, force-push and pushes to `main` blocked; only a single plain call of the script is allowed
- [x] ADR-0017, `CLAUDE.md`, ROADMAP §1.6 and every spawn prompt updated
- [x] Permission rules for the script (B-007)

**Audit of the work so far (Wed 18 Nov)**

| Area | Finding | Result |
|---|---|---|
| Guard hook | `git` could run by path, backslash or quotes; deploys could run through a path-prefixed CLI, a deploy-hook URL or the Vercel MCP tools; GitHub MCP write tools weren't covered | **Fixed**, tests written first |
| Deploy freeze | Hook and tests still used Thu 19 Nov | **Fixed:** Sun 22 Nov, 18:00 IST |
| Lint | `Date()` reads the clock in `app/core/` and wasn't caught | **Fixed:** rule added, test passes |
| Privacy | Citi screenshots hold phone numbers and a staff email, and would have been committable | **Fixed:** `docs/source/citi-r2/` gitignored; none of those details appear in the docs |
| ROADMAP wording | "The lead commits" contradicted ADR-0011; several tool paths and skill names didn't exist | **Fixed** |
| `docs/CANVAS.md` | Every workbook field is present word for word; email and mobile are absent | Passed |
| `docs/BRIEF.md` evaluation sheet | All 5 rows match the workbook word for word | Passed |
| `docs/TEST_PLAN.md` | All 38 rows match ROADMAP §14.2 | Passed |
| Chromium | Launches and loads the production build on a phone-sized screen, no page errors | **Fixed (B-004)** |

**Checks run (Wed 18 Nov, ~16:00 IST)**

| Check | Result |
|---|---|
| `make lint`, `make typecheck` | PASS |
| `make test-unit` | PASS: 189 of 189. Python: no tests yet |
| `make ci` | PASS, exit 0. SKIP lines: build-pack, completeness, openapi-check (entry points not built yet) |
| `scripts/commit-green.sh` on the real repo | First real run passed: committed and pushed `272fb4a` to `integration` |
| `make size` | PASS: 68.0 kB gzip of 200 kB |
| `make e2e` | PASS with 0 tests. Chromium itself is confirmed separately; no e2e spec exists yet |
| `make test-api` | PASS with 0 tests |
| `make pack`, `make completeness`, `make openapi-check` | SKIP: entry points not built yet |
| `make rows-report` | MUST 0/27 green, SHOULD 0/11 green |
| `make gate-p1` | FAIL, as it should with nothing built |
| Document checks | 163 weekday and date pairs correct; template totals 10:00; §0 to RC1 is 51 hours; hard stops in dependency order; all tables well formed; no phone number or email address in the docs |
| GitHub CI | `integration` green at `fdc1d2f`, which Kaustav merged to `main`. Check the latest `integration` run before each merge |

**Next actions**
- **Lead:** spawn the contracts-drafter, review and approve `docs/CONTRACTS.md`, then spawn core-engine, app, server, reviewer and research, and core-tools at the P0 stop. Run §15 to each hard stop and merge at the slots.
- **Kaustav:** commit `docs/ROADMAP.md` (v5.2, which no agent may commit); mentor and Citi contact; phone checks; confirm the backup presenter by 22:00 (B-006).
- **Rishi and Isha:** verify drafted rows in `data/drafts/` and add initials as they enter `data/sheets/`.

**Open blockers:** B-001 (launch deck missing), B-002 (no branch protection), B-003 (personal details in `docs/source/`), B-006 (who presents on Mon 23).

### Commits and merges (ADR-0017, ADR-0018)

Agents commit green tasks with `scripts/commit-green.sh`, which pushes `origin integration`. At 13:00, 18:00 and 22:00 the lead runs `scripts/merge-green.sh --gate pN`.

### Status log (every 3 hours, 5 lines)

**Wed 18 Nov, 18:15 IST**
1. Phase: §0 finishing; contracts draft is complete and in final revision. Next hard stop: §0 at Wed 19:00, then P0 at Wed 21:00.
2. Green since the start: `make ci`, `merge-green.sh`, and CI on `integration` at `f9064fe`; `main` is at `fdc1d2f`; e2e confirmed in Chromium.
3. Risk: a 5-hour usage limit stopped work from about 17:10 to 18:10, so P0 and P1 start with less margin. Running the full team may hit the limit again (PRD Q12).
4. Humans: Kaustav commits `docs/ROADMAP.md` v5.2, confirms the backup presenter by 22:00 (B-006), and provides hosting access for P0's deployed URLs.
5. Next: commit the contracts, then spawn core-engine, app, server, reviewer and research; core-tools follows at 21:00.

**Wed 18 Nov, 23:15 IST**
1. Phase: P0 passed its 21:00 hard stop as partial; P1 and P2 are running, next hard stops Thu 15:00 and 18:00. No merge at the 18:00 or 22:00 slot, because no gate can pass yet.
2. Green: contracts, `/health`, app shell and device check, `verify_quotes` with PDF support, pack store; CI green on `integration` at `534b126`.
3. Red: row 1 and the deployed URLs. **All teammates stopped at about 18:31 on the usage limit, which reset at 23:10** (B-009). core-tools hasn't started, and P1 needs it.
4. Humans: Render deploy (B-008), usage decision (B-009), backup presenter (B-006), commit ROADMAP v5.2, tag `p0-partial`.
5. Next: core-engine, reviewer and app resume first and commit their green work; research, server and core-tools follow in the next usage window.

**Wed 18 Nov, 23:45 IST**
1. Phase: P0 fix-forward (deadline Thu 12:00), P1 (Thu 15:00) and P2 (Thu 18:00) are running. `p0-partial` is pushed. app, research and reviewer run on Sonnet, and core-tools has finished its queue. Server waits, because Kaustav gave its slot to research tonight.
2. Green locally, per the teammates' runs: e2e 30 of 30 for rows 1, 2, 3, 5, 8, 10, 11, 25; language packs, row 26 packs, completeness, release check. CI has no result yet for these commits, because rapid pushes keep cancelling runs. The reviewer has not yet shown that the P2 specs can fail.
3. Red: the app is not deployed, because Vercel returns a GitHub rate limit (429); retry about 00:00. No draft opportunity rows exist yet. Server sync is uncommitted, with 24 test failures it attributes to its tests. The row 8 golden test waits for the reviewer's fixture row.
4. Lead review: `app/core/sync` (payload, consent, progress), `app/core/vault` and the build's sensitive flag match CONTRACTS §5 and §3.2, and their 90 tests pass. No privacy defect found. Not yet reviewed: the rest of the engine, and server sync, which is uncommitted.
5. Humans: `ALLOWED_ORIGINS` after the deploy, phone checks, English prompts by Thu 16:00 including `app/screens/i18n/strings-needed.csv`, ROADMAP v5.2 commit, backup presenter (B-006).

---

## contracts-drafter — contracts committed (Wed 18 Nov)

- **Phase:** §0 Bootstrap.
- [x] Spawn check: working directory is this checkout; raw `git commit --dry-run` is blocked by the guard hook.
- [x] `docs/CONTRACTS.md` drafted: all seven sections, plus §8 Decisions and open items.
- [x] Lead review applied.
- [x] Committed and pushed to `integration` through `scripts/commit-green.sh`: `e5b03a0`.
- **Last green task:** "docs: add interface contracts" (`Verify: docs docs/CONTRACTS.md` passed).
- **Next action:** none; waiting for the lead to shut this teammate down.
- **Open blockers:** none. `docs/CONTRACTS.md` §8.3 lists the defaults that stand until Kaustav says otherwise; item 1 (the demo's step 5 sync) affects the demo script.

## core-engine — P1, engine and privacy core pushed (Wed 18 Nov)

- **Phase:** P1, hard stop Thu 19 Nov 15:00 IST.
- [x] Injected clock, condition logic, status and gaps: `7ba8827`
- [x] Timing states: `1acd878`
- [x] Evaluation, ranking, relocation filter, Prepare now: `8b4e169`
- [x] Next interview step: `5f98f69`
- [x] Profile vault (ADR-0020): `f3fd14f`
- [x] Sync-payload rule, progress snapshot, stuck tracking: `3eb439e`
- [x] `reconcileAskAnswer` and `app/core/index.ts`: `ea80f8a`
- [x] JSON-only pack forms and `consentGrantor`: `6208d71`
- [x] Persona runner library and the reviewer's hand-worked case files (129 tests pass): `c23346d`
- [x] Gaps only for `near` (ADR-0023) and the persona test: all 5 fixture personas match on status, timing and gaps: `49e86df`
- [x] Engine time per persona written to `metrics/.raw/engine-perf.json` with pack ID and fixture flag, for the lead to merge into `metrics/perf.json`: `c5b1920`
- **Last green task:** `c5b1920`. `app/core`, persona and acceptance Vitest suites: 513 tests pass. The 100 ms checks ran on this machine, not on the test phone.
- **Rows with passing core-engine tests:** 4, 6, 7, 9, 31, 37, unit halves of 2, 13, 15, 22, 38. Rows 4 and 9 are proven on fixture personas only; real personas come from the data team.
- **Open blockers:** none. `make gate-p1` not run: it needs the pack build from core-tools.
- **Next action:** rerun `tests/data/personas/` when the data team's personas land in a built pack (6 by Thu 10:00, 10 by Thu 22:00). The runner picks up `data/packs/` by itself. Any mismatch goes back to the data team and the lead; expected values are never copied from the engine.
- **Human check still needed:** time vault unlock on the test phone (ADR-0020, P2).

## core-tools — P1 tooling built, waiting on the reviewer's fixture row (Wed 18 Nov)

- **Phase:** P1.
- [x] `tools/build_pack`, `9479cc6`. Reads the optional `strings.csv` (`spoken_without_numbers_en` from the `cond.<id>.step` row): `27eb765`.
- [x] `tools/completeness_report`, `6dc576a`. Reads `data/packs/lang-*`, writes `metrics/languages.json`, exits 1 on any row 20 problem (number with no plain sentence, stitched speech, missing clip, review with no person).
- [x] `tools/release_check`, `c88a3db`. Fails on placeholders, a changed file, a pack that differs from `data/packs/release.json`, or a test pack (`--allow-fixture` is for tests only). Warns on fewer than 10 opportunities or an uncovered stage.
- [x] `tools/draft_translations`, `1342299`. Writes `tools/draft_translations/drafts/<code>/review_<code>.csv` and `status.json` ("Machine-translated, not yet reviewed"). **Only a stub translator exists.** Official quotes are never collected.
- [ ] `tests/data/pack/test_build_pack_output.py` is **uncommitted, 1 failing case** (`test_row_8_a_valid_sheet_builds_the_specified_pack[opportunities.json]`): the base fixture sheet needs a `strings.csv` with the `cond.cond_fixture_d_age.step` row (reviewer). A scratch sheet with that row builds the exact fixture pack. It also holds the row 11 and row 15 tests.
- **Not run:** `make pack`, `make gate-p1`, the persona runner on a built pack, a real build against `app/public/pictures/` (no sheet exists yet).
- [x] Language-pack builder in `tools/build_pack/language.py`, `bec92d8`. `--languages en,hi` (default; built only when `strings.csv` has rows). Review status comes only from a signed `review_<code>.csv` row whose `source_hash` matches the current English; otherwise the draft (sheet row, else `tools/draft_translations/drafts/<code>/`) is `machine_translated`. Explanations come only from `strings.csv`; none are generated.
- **Gaps, for the lead:** (1) For non-English slotted sentences the no-number sentence is read from a review/draft row keyed `<key>.no_number` (CONTRACTS §2.2.9 has no column for it); `draft_translations` writes those rows. Needs a contract line. (2) Voice routes are `device` for any item with text; no pre-rendered audio is built. (3) Hindi and Telugu drafts wait on the lead's ruling on a translator. (4) `release.json` is read in the fixture shape (`data_pack`, `language_packs`), as the lead ruled.
- **Build rules the contract doesn't state:** a district-scoped row for another district fails the build; a `learning_links` row needs `step_id`; a `has_document` condition needs its document listed for that opportunity; a choice value must be one of the question's option values; a persona with `prefer_not_to_say` on a non-sensitive field fails.
- [x] `opp.<id>.where` in language packs and drafts: `8c0deff`.
- [x] Row 26 data half, `12ccddd`: `tests/data/pack/test_row_26_extension_packs.py` builds a second fixture district and a stub language (`qaa`) through the normal build in a scratch folder. A language pack now merges districts built later (`data_packs` is the union, one `district-<d>.json` each).
- **Next action:** when a reviewer slot opens and adds the base fixture sheet's `strings.csv` row, run `uv run --locked pytest tests/data/pack`, then commit `tests/data/pack/test_build_pack_output.py` (still red, uncommitted). Then `make pack` and `make gate-p1` once the data team's sheet exists.

## app — P0 and P2 demo-path rows green in e2e (Wed 18 Nov, ~23:40 IST)

- **Phase:** P0 fix-forward and P2. `make e2e` passes 30 of 30 on the production build, against fixture packs, with `f0f7639`'s code.
- [x] App shell, manifest, icons, service worker, device-check page at `/device-check`: `0c5f7c5`.
- [x] Pack store with per-file resume: `534b126`. Language items and voice chain: `9ffb68a`. Storage, clock, profile state: `597939f`.
- [x] Student flow (language, region, profiles and PIN, interview, matches, Why?, pathway, checklist, Prepare now, hand-off, "I applied"): `167caa3`, `f0f7639`.
- [x] 33 drawn pictures with `app/public/pictures/index.json`, and `app/screens/i18n/strings-needed.csv`: `d2bfba8`.
- [x] Machine e2e proof for rows 1, 2, 3, 5, 8, 10, 11, 25 (reviewer's specs, passing through `commit-green.sh`).
- [ ] **Not yet done by a person:** install and airplane-mode reload on the test phone (row 1); device check on the test phone, a second phone and a laptop; voice tier in ADR-0004. These need the deployed URL.
- [ ] Not started, by the lead's priority: "heard of this?" (row 29), class-code entry (with P5).
- **Known gaps:** the "where to go" sentence shows `where_text_en` in every language, because CONTRACTS §4.4 has no key for it. Keys added since the fixture was built (`ui.fix_*`, `ui.outcome_*`, `ui.date_checked`, `ui.what_is_missing`, `ui.switch_student`) show as `[key]` until the packs include them.
- **Last green task:** `f0f7639`.
- **CI note:** the row 1 failure at `d2bfba8` (30 s locator timeout) matches the cause fixed in `f0f7639`: `shell-status` was `hidden`, so `waitForOfflineShell` never saw it as visible. `make e2e` passed locally with the fix, but I have not seen a CI run at `f0f7639`.
- **Next action:** (1) Check the latest CI run on `integration` at or after `f0f7639`; if row 1 is still red, start from `tests/e2e/support/harness.ts` `waitForOfflineShell` and the `ll-offscreen` status element in `app/screens/student/common.tsx` and `app/screens/App.tsx`. (2) Then P3 as the lead directs: the voice chain is in `app/providers/voice/`; language-pack switching and background fetch are still to finish. All my finished work is committed; there is nothing half-written in my folders.
- **Open blockers:** none.

## server — P0 code green, deploy pending (Wed 18 Nov)

- **Phase:** P0 Foundation (hard stop Wed 21:00). P5 and P6 follow.
- [x] `GET /health` with the §6.2 error shape and CORS from `ALLOWED_ORIGINS`: `35b004c`. `Verify: pytest tests/api/test_health.py` passes (11 tests).
- [ ] `/health` deployed on Render with keep-alive: needs the lead's deploy config and Kaustav's account.
- [ ] P5 sync (rows 14, 15, join side of 17): **written, uncommitted, not green.** `uv run --locked pytest tests/api` gives 125 passed, 24 failed.
- [ ] P5 still to build: teacher sign-in, class view, `followed_up` PATCH, demo status and reset routes, `server/openapi_check.py` (rows 17, 18, server side of 27; SHOULD 16, 33).
- [ ] P6: Ask and kill switch (rows 22, 23).
- **Last green task:** `GET /health` (`35b004c`). Nothing newer is committed.
- **Why the 24 fail:** every one is a `students` count that is off by exactly 1, at `tests/api/test_sync.py:42`, `:158`, `:169`, `:230` and `tests/api/test_sync_privacy.py:78`. The tests forgot the seeded demo student Kiran, whom §6.7 requires in every database. The server code is not at fault.
- **Next action, in order:**
  1. In `tests/api/api_support.py` add a helper that counts students outside the demo class (`class_code <> '000000'`). Use it at those 5 lines, keeping the expected 1, 2, 0, 0, 0. Also change `test_row_15_an_id_cannot_be_smuggled_through_the_first_name` in `test_sync_privacy.py` to expect 0 from the helper (it now expects 1 from `count`).
  2. Run `uv run --locked pytest tests/api`; all 149 must pass. `uv run --locked ruff check server tests/api`.
  3. `scripts/commit-green.sh --role server -m "feat: add idempotent sync with server-side privacy checks" --verify "pytest tests/api/test_health.py tests/api/test_sync.py tests/api/test_sync_privacy.py" -- server tests/api` (`tests/api/conftest.py` and `api_support.py` must go in this commit).
  4. Tell app and reviewer that `POST /v1/sync` (§6.4) is live on `integration`, then build `POST /v1/auth/token` and the class view (row 17).
- **Already in the uncommitted code:** real-PostgreSQL test fixtures (embedded, `TEST_DATABASE_URL` overrides), lazy database start so `/health` never depends on it, `0001_init.sql`, account and class helpers (`accounts.py`), demo class and Kiran seed (`demo.py`), pack reader that checks file hashes, body-size limit and in-memory rate limiter.
- **Choices the contract leaves open, made in that code; tell the lead when committing:** sync refuses events for Kiran's fixed profile ID (`invalid_event`). `first_name` allows letters, marks, spaces and `.'-` only, so no ID can travel in it. Before the first snapshot, `last_active_at` is the `class_joined` time. The seeded student's `last_sync_at` equals their `last_active_at`. `opportunities.json` may be a list or `{"opportunities": [...]}` until core-tools fixes the shape. `sync_events` stores no payload.
- **Plan for sign-in:** HS256 through `pyjwt`, expiry checked against the injected clock (not PyJWT's own), 503 if `TOKEN_SIGNING_KEY` is unset, `verify_password` already equalises unknown usernames.
- **Default accepted by the lead:** `/health` returns `pack_id` and `pack_hash` as null when no valid pack is at `PACK_DIR`.
- **Open blockers:** none. Dependencies are in at `e416d32`; `pixeltable-pgserver` stays dev-only (ADR-0021).

## reviewer — P0 test work committed, P1 acceptance tests next (Wed 18 Nov)

- **Phase:** P0 and P1.
- [x] Fixture packs, sheet variants and hand-worked case tables in `tests/fixtures/` (CONTRACTS §7, ADR-0020, ADR-0022): `9710018`. Regenerate with `node tests/fixtures/src/generate.mjs`.
- [x] E2E harness and row 1 P0 spec, offline proven both ways with controls: `0c35c59`.
- [x] Acceptance tests for rows 4, 6, 7 (also 9, 31, 37) in `tests/acceptance/`, all passing against the engine: `73f7132`.
- [x] Review notes `docs/reviews/p0-offline-shell.md` and `docs/reviews/p1-engine-acceptance.md`: `2dfbc39`.
- [x] P2 specs for rows 1 (journey offline both ways, resume), 2, 3, 5, 8, 10, 11, 25: `bee5ea3`. 30 of 30 end-to-end tests pass on the production build, including the row 1 P0 spec. The same commit fixes the harness, which waited for `shell-status` to be visible although the app now hides it.
- [ ] Review note for P2: `docs/reviews/p2-student-flow.md`, not written.
- **Last green task:** "test: add P2 student journey end-to-end tests" (`Verify: vitest tests/acceptance/fixture-pack.test.ts`; `Verify: playwright tests/e2e/offline-reload.spec.ts tests/e2e/profiles.spec.ts tests/e2e/interview.spec.ts tests/e2e/matches.spec.ts tests/e2e/offline-journey.spec.ts`).
- **Not proven yet:** the P2 specs ran only against finished screens, so they were never seen failing. They have had no fault-injection check like the one in `docs/reviews/p1-engine-acceptance.md`. They run in English only, on fixture packs.
- **To raise with app (not yet sent, no test covers them):** (1) the hand-off shows `where_text_en` in English in every language, and CONTRACTS §4.4 has no key for it, which may be an LNG-1 gap for the lead; (2) on a `multi_enum` question `next` is disabled with nothing picked, so a student with none of the options can only answer "I don't know"; (3) a Near gap on a not-open opportunity renders twice with the same test IDs.
- **Next action, in order:** (1) break a scratch copy of `app/screens` to confirm the P2 specs can fail, as in the P1 note; (2) write `docs/reviews/p2-student-flow.md` and commit it with `--verify "docs docs/reviews/p2-student-flow.md"`; (3) send app the three points above; (4) add a Hindi run of the interview and "Why?" screens; (5) start P3 specs: rows 19, 26, 32. When app adds a string, copy it from `app/screens/i18n/strings-needed.csv` into `tests/fixtures/src/language.mjs` and run `node tests/fixtures/src/generate.mjs`.
- **Open blockers:** none of mine. Raised with the lead: ADR-0022's `picture_id` check would fail `tests/fixtures/sheets/base`, whose picture IDs are fake.

## research — shut down Wed 18 Nov for the model change (ADR-0024); respawn from this section

- **Phase:** P1 data, feeding DAT-4 (10 verified opportunities) and PRD Q6, Q7.
- [x] Data-sheet template and guide in `data/drafts/template/`: `30fb66d`, `picture_id` rule added in `63c6eef`.
- [x] `tools/verify_quotes` (HTML, plain text, PDF; host allowlist; report in `data/drafts/verification.json`): `016d731`, `d9f662b`, `e1f12b4`.
- [ ] 6 draft opportunities by Thu 10:00. **No draft rows exist yet.**
- [ ] 10 draft opportunities and the demo-date timing list by Thu 16:00. **Not started.**
- **Last green task:** "docs: add picture_id rule to the data-sheet guide" (`Verify: pytest tools/verify_quotes/test_template.py`, `docs data/drafts/template/GUIDE.md`).
- **Open decision for the lead (blocks drafting from PDFs):** `e1f12b4` compares PDF quotes with all whitespace ignored, because Word-exported PDFs extract as "school s" and "Government - aided". Only whitespace is ignored, and HTML stays strict, but it landed before the lead's instruction not to loosen the match. If the lead rejects it, set `ignore_spacing` to false in `SourceReader._load` (`tools/verify_quotes/checks.py`) and update the tests that cover it. Most scholarship rules below then fail verification and need another source.
- **Known limit of the tool:** it proves the words are on the page. It can't tell whether a quote is a whole sentence or supports the rule, so Rishi and Isha still check both.

**Exact next step:** get the lead's answer on `e1f12b4`. Then add `cets.apsche.ap.gov.in`, `itiadmissions.ap.gov.in` and `polycet.ap.gov.in` to `tools/verify_quotes/hosts.py` with a test, and draft batch 1 in `data/drafts/batch1/`, one CSV per tab, initials blank, `date_checked` set to the day you re-read the source. Suggested first six: Pragati Diploma, Pragati Degree, PM-USP CSSS, NMMSS, AP EAPCET, one ITI or Saksham row. Run `uv run --locked python -m tools.verify_quotes data/drafts/batch1/*.csv`, drop any row that fails, and tell the lead which and why.

**Source notes from 18 Nov. Leads only: nothing here has been drafted, verified or checked by a person. Re-read each source before quoting it.**

| Topic | Official source | What was found |
|---|---|---|
| Application windows | `https://scholarships.gov.in/All-Scholarships` (clean HTML; quote the scheme name with its dates) | Until 30-11-2026: Pragati, Saksham and Swanath (degree and diploma, from 01-06-2026), PM-USP CSSS (from 02-06-2026), Post Matric Disabilities (from 25-07-2026), PM YASASVI Schools (from 22-10-2026). Closed: NMMSS (01-06-2026 to 15-11-2026), Pre Matric Disabilities (25-07-2026 to 31-10-2026). The same page links each scheme's guideline and FAQ |
| One scholarship rule | `https://scholarships.gov.in/officer-announcements`; AICTE corrigendum of 18.08.2026 (OCR text, linked from the AICTE Pragati page) | A student may hold one merit-based and one or more welfare-based scholarships. **Don't use the older "no other scholarship" wording** in the Pragati FAQ or guideline clause 11(6) |
| Pragati | `https://scholarships.gov.in/public/schemeGuidelines/AICTE/AICTE_2011_G.pdf` (diploma), `AICTE_2010_G.pdf` (degree), `AICTE_2011_F.pdf` (FAQ, documents list at Q22) | Guidelines are dated July 2020 and the corrigendum keeps other conditions in force. AICTE hosts its own copies, which I fetched but did not compare |
| Saksham, Swanath | `AICTE_2012_G`, `AICTE_2013_G`, `AICTE_3038_G`, `AICTE_3039_G` in the same folder | Fetched, not read |
| PM-USP CSSS | `https://scholarships.gov.in/public/schemeGuidelines/CSSS_GUIDLINES_07022024_updated.pdf`, FAQ `FAQ_DOHE_CSSS.pdf` | Guideline read and clean. Its fee-waiver and reimbursement exclusion matters for AP students |
| NMMSS | `https://scholarships.gov.in/public/schemeGuidelines/NMMSS_FAQ.pdf` | Clean text. `NMMSSGuidelines.pdf` is OCR with errors such as "Govemment", and its stated approval runs to 2025-26. The selection-test rule still needs a clean source. NSP's linked `public/FAQ/NMSSS_FAQ.pdf` fails in pypdf |
| PM YASASVI Schools | `https://scholarships.gov.in/public/schemeGuidelines/3061_G.pdf` | OCR text, and only for listed Top Class Schools |
| AP EAPCET (Class 12) | `https://cets.apsche.ap.gov.in/EAPCET/PDF/APEAPCET2026_Instruction_Booklet_Engineering_V4.pdf` | 2026 dates are last cycle: applications from 04-02-2026, last date with the highest late fee 10-04-2026. Eligibility section not read yet. ECET booklet (`/ECET/PDF/APECET2026_InstructionBooklet_V6.pdf`) fetched, not read |
| AP ITI | `https://itiadmissions.ap.gov.in/iti/` | States Phase 7 ran 13-10-2026 to 15-10-2026. `itilist.jsp` and `trade_display1.jsp` not read. Eligibility source not found yet |
| AP POLYCET | `https://polycet.ap.gov.in/DefaultPage.aspx` | Fetched, not read. `polycetap.ap.gov.in` returned 503. `polycetap.nic.in` and `iti.ap.gov.in` did not resolve from this machine |
| NAPS | `https://www.msde.gov.in/static/uploads/2024/04/Guidelines-for-NAPS.pdf` | Fetched, not read. `apprenticeshipindia.gov.in` returns no text without JavaScript, so no Guntur listing has been confirmed |
| PM Internship | `https://pminternship.mca.gov.in/` | Home page is JavaScript-only. `/login/` has text but no eligibility rules |

**Gaps to raise when drafting:** `conditions` rows need question fields, and `questions` needs a `picture_id` that exists in `app/public/pictures/`, so agree the new fields with the lead first. Income answer bands should break exactly at the limits in the rules, or those students get Need info.

---

## Phase ledger (gates, ROADMAP §15)

| Phase | Hard stop | Gate | Status | Tag | Red rows at hard stop |
|---|---|---|---|---|---|
| §0 Bootstrap | Wed 19:00 | — | done: contracts committed (`e5b03a0`) | — | — |
| P0 Foundation | Wed 21:00 | `make gate-p0` | **partial at the hard stop**; fix-forward approved by Kaustav, deadline Thu 12:00 | `p0-partial` | Row 1's P0 spec is now committed. API deployed; app URL and the phone checks are still open (B-008) |
| P1 Data pipeline + engine | Thu 15:00 | `make gate-p1` | not started | — | — |
| P2 Student flow, offline | Thu 18:00 | `make gate-p2` | not started | — | — |
| P3 Voice + languages | Fri 10:00 | `make gate-p3` | not started | — | — |
| P5 Sync + backend + teacher | Fri 13:00 | `make gate-p5` | not started | — | — |
| P4 Family + consent + alumni | Fri 14:00 | `make gate-p4` | not started | — | — |
| P6 AI layer | Fri 17:00 | `make gate-p6` | not started | — | — |
| P7 Hardening + demo + RC1 | **Fri 20:00** | `make gate-p7` + `make release-check` | not started | — | — |
| D Deck track | Sat 22:00; field numbers Sun 16:00 | Numbers checked against `metrics/`; Kaustav's sign-off | not started | — | — |
| P8 Field sessions + fixes | Sun 17:00 | `make gate-p8` | not started | — | — |
| P9 Citi's Round 2 window | Citi's deadline; if none, Sun 18:00 | `make gate-p9` | running | — | — |
| P10 Rehearsal (deploy freeze **Sun 18:00**) | Sun 22:00 | `make gate-p10` | not started | — | — |

## Human phone checks (humans only)

| When | Phase | Who | Phone model + Android version | Airplane mode? | What was checked | Pass / fail | Notes |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

## Content deadlines (ROADMAP §15 "Content" column, §19.3)

| Content | Owner | Deadline | Status |
|---|---|---|---|
| Mentor contacted (the window closes today) | Kaustav | Wed 17:00 | not recorded |
| Citi follow-up: PRD Q1, Q13, Q14, Q15 | Kaustav | Wed 17:00 | late-slot request sent; the rest not recorded |
| Usage plan checked (PRD Q12) | Kaustav | Wed 17:00 | not started |
| Data-sheet template | research teammate (columns from CONTRACTS.md) | Wed 19:00 | not started |
| Vedhesh's role (PRD Q11) | Kaustav | Wed 21:00 | not started |
| Backup presenter confirmed (B-006) | Kaustav | Wed 22:00 | proposed: Isha Ukey, then Rishi Vivek Choudhary |
| Hindi reviewer named; Telugu facilitator found (PRD Q2) | Kaustav; Sowmiya | Wed 22:00 | not started |
| Deck outline in Citi's order | Isha, Rishi | Wed evening | not started |
| 6 verified opportunities + 6 personas | Rishi, Isha | Thu 10:00 | not started |
| 10 verified opportunities; demo-date timing list (Q7) | Rishi, Isha | Thu 16:00 | not started |
| English prompt list frozen | Kaustav | Thu 16:00 | not started |
| Field venue and named testers (Q10) | Sowmiya | Thu 20:00 | not started |
| Deck full draft, numbers as labelled slots | Isha, Rishi | Thu 22:00 | not started |
| 10 personas | Isha | Thu 22:00 | not started |
| English + Hindi review, initials per item | named reviewers | Fri 12:00 | not started |
| Alumni recording with written consent (SHOULD) | Sowmiya | Fri 12:00 | not started |
| Demo video v1 | Kaustav, Sowmiya | Fri 22:30 | not started |
| `metrics/field-test.json`, Saturday's results | Sowmiya | Sat 20:00 | not started |
| Deck finished and signed off | Isha, Rishi, Kaustav | Sat 22:00 | not started |
| One-page Q&A sheet signed off | Isha, Kaustav | Sun 12:00 | not started |
| `metrics/field-test.json`, final | Sowmiya | Sun 14:00 | not started |
| Deck field numbers refreshed; PDF on two laptops | Isha | Sun 16:00 | not started |
| Deck rehearsals, both presenters | Everyone | Sun 19:00–22:00 | not started |
