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

## core-tools — stopped for respawn on Sonnet (ADR-0024), Wed 18 Nov

- **Phase:** P1. Task 1 (`tools/build_pack`) is committed but not finished.
- [x] `tools/build_pack`, commit `9479cc6`. Verified by `pytest tests/data/pack/test_build_pack_variants.py tests/data/pack/test_build_pack_rules.py`, which cover all 22 reviewer sheet variants. With no CSVs in `data/sheets/` it prints that no pack was built and exits 0.
- [ ] `tests/data/pack/test_build_pack_output.py` is **uncommitted and has 1 failing case**: `test_row_8_a_valid_sheet_builds_the_specified_pack[opportunities.json]`. Every other test in that file passed. It holds the row 11 and row 15 pytest tests, so those are not committed yet.
- **Cause of the failure:** the fixture pack's first condition of `opp_fixture_d` has `spoken_without_numbers_en` "You can apply when you turn old enough.", but `tests/fixtures/sheets/base/` has no cell holding it. The `conditions` tab has no such column; CONTRACTS §2.2.9 puts it in the `strings` tab, and the base sheet has no `strings.csv`. The build writes `null`.
- **Not run:** `make pack`, `make gate-p1`, and the persona runner on a pack built by this tool.
- **Open for the lead:** (1) where `spoken_without_numbers_en` comes from, see the next action. (2) `tests/fixtures/pictures/` doesn't exist, so the tests generate pictures in a temp folder. (3) `app/public/pictures/` doesn't exist, so a real build fails on every `picture_id` until app ships the SVGs.
- **Build rules the contract doesn't state, for review:** a district-scoped row for another district fails the build; a `learning_links` row needs `step_id`; a `has_document` condition needs its document listed for that opportunity; a choice value must be one of the question's option values; a persona with `prefer_not_to_say` on a non-sensitive field fails.
- **Next action:** get the lead's answer on `spoken_without_numbers_en`. The likely fix: `tools/build_pack` reads an optional `strings.csv` and fills the field from the `cond.<id>.step` row, and the reviewer adds that row to the base fixture sheet. Then run `uv run --locked pytest tests/data/pack`, commit `tests/data/pack/test_build_pack_output.py` with `--verify "pytest tests/data/pack/test_build_pack_output.py"`, run `make pack` and `make gate-p1`. Do not drop the field from the comparison to get it green. After that: `tools/completeness_report`, `tools/release_check`, `tools/draft_translations`.

## app — P0 in progress (Wed 18 Nov, ~18:35 IST)

- **Phase:** P0 Foundation (hard stop Wed 21:00), then P2.
- [x] App shell, web manifest and icons, service worker source (`app/sw.ts`), offline-shell provider, device-check page at `/device-check`. Commit `0c5f7c5`. Verified by `vitest app/screens/device-check/report.test.ts`, lint and typecheck.
- [ ] `vite.config.ts` change requested from the lead: emits `/sw.js` with the shell list and publishes packs at `/packs/`. **Until it lands, the committed build has no `/sw.js`, so the app does not work offline.**
- [ ] Row 1 (P0 half): waits on that change and on the reviewer's offline spec. A private scratch spec, against a scratch build using the requested config, passed browser-offline reload and server-stopped reload. It does not count as the row.
- [ ] Deploy: config requested from the lead; Kaustav connects hosting.
- [ ] Device check run by Kaustav on the test phone, a second phone and a laptop's Chrome (needs the deployed URL). Not run yet.
- **Last green task:** app shell and device check, `0c5f7c5`.
- **Next action:** start P2 screens against the fixture pack while P0's dependencies land.
- **Open blockers:** none past the repair limit. Waiting on the lead (`vite.config.ts`, deploy config) and the reviewer (offline spec).

## server — P0 code green, deploy pending (Wed 18 Nov)

- **Phase:** P0 Foundation (hard stop Wed 21:00). P5 and P6 follow.
- [x] `GET /health` with the §6.2 error shape and CORS from `ALLOWED_ORIGINS`: `35b004c`. `Verify: pytest tests/api/test_health.py` passes (11 tests).
- [ ] `/health` deployed on Render with keep-alive: needs the lead's deploy config and Kaustav's account.
- [ ] P5: sync, class codes, teacher sign-in, class view, demo class, OpenAPI check (rows 14, 15, 17, 18, server side of 27; SHOULD 16, 33).
- [ ] P6: Ask and kill switch (rows 22, 23).
- **Last green task:** `GET /health`.
- **Next action:** build sync (row 14) once the requested dependencies are in `pyproject.toml`.
- **Default applied:** `/health` returns `pack_id` and `pack_hash` as null when no valid pack is at `PACK_DIR`; the lead has been told.
- **Open blockers:** none. Waiting on the lead for `psycopg[binary,pool]`, `pyjwt`, `argon2-cffi`, `python-multipart`, `httpx` (server group) and `pixeltable-pgserver` (dev group).

## reviewer — P0 test work committed, P1 acceptance tests next (Wed 18 Nov)

- **Phase:** P0 and P1.
- [x] Fixture packs, sheet variants and hand-worked case tables in `tests/fixtures/` (CONTRACTS §7, ADR-0020, ADR-0022): `9710018`. Regenerate with `node tests/fixtures/src/generate.mjs`.
- [x] E2E harness and row 1 P0 spec, offline proven both ways with controls: `0c35c59`.
- [x] Acceptance tests for rows 4, 6, 7 (also 9, 31, 37) in `tests/acceptance/`, all passing against the engine: `73f7132`.
- [x] Review notes `docs/reviews/p0-offline-shell.md` and `docs/reviews/p1-engine-acceptance.md`: `2dfbc39`.
- [ ] P2 specs: rows 1 (packs, badge, resume), 2, 3, 5, 8, 10, 11, 25.
- **Last green task:** "docs: add review notes for the offline shell and the engine" (`Verify: docs docs/reviews/p0-offline-shell.md docs/reviews/p1-engine-acceptance.md`).
- **Next action:** write the P2 end-to-end specs against the student screens.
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
