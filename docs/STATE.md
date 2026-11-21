# STATE — the ledger and the handover between work blocks

**Rules** (ROADMAP §0.2, §1.2, §1.6): one section per teammate, **written only by its owner**. Humans write only phone-check lines. Update after **every green task and every gate**. If this file doesn't fully say where things stand, it's wrong. Agents commit green tasks through `scripts/commit-green.sh`, and the lead merges to `main` through `scripts/merge-green.sh` (ADR-0017, ADR-0018).

**Now:** Sun 22 Nov 2026, 03:35 IST · **Plan:** ROADMAP v5.2, PRD v2.3 + §12 (v3, ADR-0034), `docs/FEATURES_V3.md` · **Phase:** v3 phase B finishing; C and D fix forward (ADR-0041); RC1 (P7) green · **Last merge to `main`:** `0175bbf` (Fri ~14:30, gate p7) · **Branch:** `integration`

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

### v3 overhaul (`docs/FEATURES_V3.md`), Fri 20 Nov from ~17:40 IST

**Kaustav's answer to FEATURES_V3 step 2 (Fri 20 Nov, ~17:40):** **Phase A starts right after the baseline is locked**, ahead of any other open ROADMAP gate work. In the SHOULD pass, **VOX-2 first, then DOCS-1**, then AUTH-4, TRACK-1, DOCS-2, NAV-4, RIGHTS-1, TRACK-2, RES-2 (ADR-0034).

**v3 baseline (locked Fri 20 Nov, ~17:50 IST).** `make ci` at `HEAD` `8006e9d` (working tree differed only in docs and `metrics/`): **PASS, exit 0, no SKIP.** No row that is green here may go red; `scripts/rows-lib.mjs` `V3_BASELINE_ROWS` makes every v3 gate require them.

| Stage | Result |
|---|---|
| lint (eslint, tsc, ruff) | pass |
| unit | Vitest 1171 of 1171 (51 files); pytest 187 of 187 |
| pack | guntur-v3, 11 verified opportunities (11 of 11 sensitive, the DAT-2 warning); data Vitest 168 of 168, pytest 114 of 114 |
| completeness | lang-en-v3 and lang-hi-v3: 335 of 335 items with a voice route, all reviewed |
| size | 143.0 kB gzip of 200 kB |
| e2e | 103 of 103 passed (5.3 min) |
| API | 275 of 275 passed (one Starlette deprecation warning); **no sync test fails**, so FEATURES_V3's "failing sync tests" example is out of date |
| OpenAPI | matches the running API |
| perf | engine 1.39 ms slowest persona; cold open 228 ms |
| rows | **MUST 27/27 green; SHOULD 10/11 green.** Only row 30 (alumni recording, human-only) has no test |

**Baseline rows (must stay green):** 1–29 and 31–38. **Red at baseline:** none; row 30 has no test.

**Setup done (lead, Fri 20 Nov, uncommitted until the lead's commit below):**
- [x] Baseline recorded (above)
- [x] Kaustav's order recorded (above, ADR-0034)
- [x] IDs in `docs/PRD.md` §12 (Kaustav commits PRD.md and ROADMAP.md; no agent may)
- [x] Rows 39–68 in `docs/TEST_PLAN.md` and ROADMAP §14.2: R2-MUST 39–59 (21), R2-SHOULD 60–68 (9)
- [x] `make gate-v3a` … `gate-v3d`, `make gate-v3`: `scripts/rows-lib.mjs` (+ 11 tests in `tests/tooling/rows-lib.test.ts`), `Makefile`, `scripts/rows.mjs`, `scripts/ci.sh`; `metrics/tests.json` gains tiers `R2-MUST` and `R2-SHOULD`
- [x] Repo reconciliation: 10 mismatches and 4 PRD/ROADMAP conflicts in **B-011**, with 4 decisions for Kaustav
- [x] Ownership: `docs/ASSETS.md` (app) and `docs/screens/` (app, reviewer) added to the `CLAUDE.md` table that `scripts/ownership.mjs` parses; the other v3 paths were already owned by prefix (+ 11 tests in `tests/tooling/commit-green.test.ts`)
- [x] ADR-0034 (v3 rows, gates, order); ADR-0035 follows for phase A
- [x] `.claude/` lines for `gate-v3*` added and committed by Kaustav (`b15faf3`); `Verify: make gate-v3*` now works
- [x] Kaustav answered B-011 (~18:15, ADR-0036): field sessions on the stable release build; `type` + `free_course`, `certification` in `guntur-v4`; tracker counts per status in the default sync (detail only with consent); only officially published faculty contacts in the repo. Kaustav committed PRD §12 and ROADMAP (`4da89eb`)
- [x] Hook tests reject `make gate-v4` and `make gate-v3z` (`tests/tooling/hooks.test.ts`)
- [ ] **Phase A team (spawned ~18:20):** app (rows 39–46 implementation) and reviewer (rows 39–46 tests first)
- **Lead ruling, row 42 (Fri ~18:30):** the notice strip shows the nearest upcoming deadline as `app/core/timing/state.ts` sees it on the injected clock: the earliest `closes_on` among current windows (open or `closing_soon`). A window closing today is current (core marks only `closes_on < today` past), so on the fixture pack and demo clock it's `opp_fixture_l`; the reviewer's spec accepts only that. Dismissal is keyed by opportunity + closing date. "That notice only" is proved by an app unit test, because the e2e harness takes its clock from the fixture manifest and can't serve a second notice (reviewer).
- Row 41 committed `55d07a4` (reviewer, `tests/e2e/no-brand.spec.ts`).
- **Phase A status (Fri 22:30):** app committed `426557f`, `43e2877`, `19e9a21` (size 157.5 kB; last full e2e 142/143 before `43e2877`'s fix, not re-run since). **Open:** "read everything aloud" is stored but has no effect (no screen passes `readKey`), so app is fixing it (row 45). The reviewer's specs for rows 39, 40, 42–46 and its fixture packs are uncommitted. Both teammates stopped on the usage limit (~19:30) and were resumed at 22:31. New hard stop: Sat 01:30
- **Sat ~00:30 reviewer done:** rows 39 and 43 `a571ade`, 41 `55d07a4`, 42 and 43 `e0a7d39`, 44 `e87500a`, 45 `f641c6d`/`9fca702`, 46 `6ae9830`, fixtures `981bae2`; full e2e at `9fca702`: 144/144. Row 40's ADR-0037 rewrite waits on app. **Redesign (Kaustav, ~23:15):** ADR-0037 (400 KB budget, light by default) `94f421c`; three landing directions drafted with huashu-design and apple-design in `docs/design/v3-directions/` (`79211fb`), waiting for Kaustav's pick. **Lead ruling:** before a language is chosen, read aloud on the landing page uses the English fallback pack, and the language picker keeps speaking each option in its own language
- **~22:40 app done:** `4eddb61` read aloud works (landing: headline, supporting line, notice; privacy: title and five points; once per visit, queued behind any playing prompt). Full e2e at `4eddb61`: 143/143; size 157.8 kB. **Lead ruling:** read aloud covers the student screens; the teacher view (English, no pack items, teacher-facing) stays out of A11Y-1's read aloud for R2. Waiting on reviewer for the row 40, 42–46 commits and the review note
- [ ] **After Phase A (lead):** spawn core-tools to make `tools/release_check` (row 21) fail on any `strings-needed.csv` key missing from the real `lang-en`/`lang-hi` packs (B-012, Kaustav approved)
- [ ] **Kaustav, Sat morning:** one batch pass of Phase A's strings into `strings.csv`, `review_en.csv`, `review_hi.csv` (B-012), after app's scan covers `app/screens/shell/`
- **Sat 21 Nov (lead, Kaustav's instruction):** ADR-0039: Direction A binds **every** screen, and every phase B–D screen from its first commit; `docs/team/app.md` carries the rule. **app respawned** for the internal-screen restyle (Home, Matches, Opportunity, Interview, Profile, Family, Notifications, Privacy, a11y panel, Ask, device check, Teacher) and the `docs/screens/` regeneration; it reports commits, `make e2e`, `make size` and screenshots to the lead.
- **Deck (track D):** `docs/DECK.md` (Citi's 8-section template verbatim, the source of every slide 5 and 6 item, rebuild steps, sign-off checklist); `docs/deck/` builds `light-learning-round2.pptx` (12 slides, Canva-importable, speaker notes), `OUTLINE.md` and `DATA_POINTS.md` from `metrics/*.json` and the data pack, no number typed by hand. **Rebuild after app's screenshots land and after the release `make ci`.** Open for Kaustav: Vedhesh's role (PRD Q11), the mentor line, the demo video on slide 9, unit economics (none on the slide until computed from a real price list). Note: the working-tree `metrics/tests.json` shows R2 rows 39–68 as "none", so the deck cites only MUST and SHOULD rows until a fresh `make ci`.
- **Sat ~10:00 (lead):** app's restyle `8998ac4` + screenshots `5f0d9c9` (e2e 147/147), real-pack deck shots `cb2e43a`; reviewer closed phase A `0bbc626` (rows 39–46 + 26 specs 55/55); deck rebuilt on the real shots, mentor line per Kaustav ("Punamalai, Vel Iyappan"; PwD scholarships added after the session; **UDID guidance is not in the pack, so not claimed**). **Phase B started** on ADR-0040 (`508d973`): core-engine `photo` vault record `8b31373` (27 `[row 50]` tests; core-engine shut down; delete stays in app storage), server on AUTH-3/PROF-2 API, reviewer on rows 47/48/50/51/52 e2e tests first, app on AUTH-1/AUTH-2/PROF-1/PROF-2 display/VOX-1. `make gate-v3a` + `make ci` running on the shared tree.
- **Pack gap (for Kaustav, core-tools):** `lang-en-v3` has no `opp.<id>.explanation` items, so app's `cb2e43a` hides the explanation line when the pack lacks it (it showed a raw key on real opportunities). Real explanations need build-time drafts plus human review (AI-1) before they ship.
- **Sat ~23:00 (lead, new session):** phase B was built by app but **uncommitted**, and app's STATE section didn't record it. Working tree: lint, typecheck pass; `npx vitest run app` 583/583; size 173.6 kB. Phase B e2e (reviewer's uncommitted specs): **34 of 46 passed, 12 failed**: 4 teacher tests (the Designation `<select>` is nested in its `<label>`, so `getByLabel(/^designation$/)` reads the option text too) and 8 student tests (after the district tap the card stays on "Choose your district."). `AppContext.tsx` (490 lines) and `ProfileScreen.tsx` (429) break the 400-line rule. Orphan `vite preview` servers on 4173/4466 from the last session were stopped by Kaustav. **Kaustav chose fix forward, RES-1 cut:** ADR-0041 (C due Sun 12:00; D's NAV-2, NAV-3 Sun 16:00; row 59 `DESCOPED` in `scripts/rows-lib.mjs`) and ADR-0042 (C/D contract: `free_course`, `certification`, `streams` + quote, `pwd_relevant`, build-set `girls_only`/`exam_needed`, manifest `state`, UDID documents, `links` and `faq` tabs → `links.json`, `faq.json`), committed `d42c086`. **Spawned (Sonnet, high):** app (fix the 12, split the two files, commit B), reviewer (C/D fixtures and specs first; then move `support/flow.ts` to the new sign-up and commit the B specs), research (batch 4: PwD opportunities, UDID documents, stream quotes, links, FAQ). **Queued:** core-tools for the ADR-0042 build changes and `guntur-v4` when app finishes (cap of 3). **Then:** `make gate-v3b` in the shared checkout.
- **Sat ~23:55 research done:** batch 4 `71ed378` (`verify_quotes` checks `streams_quote`; template has the ADR-0042 columns and tabs) and `479b86a` (data, CHECK_FIRST 18–29). 231/231 quotes exact. 4 PwD opportunities (Saksham diploma and degree, pre- and post-matric disability; `pwd_relevant` patch in `batch4/opportunity_updates.csv`), 11 links (all `.gov.in`/`.ac.in`, no ADR host needed), 20 FAQ rows in 7 groups with the 5 required questions, 1 free course (SWAYAM), 0 certifications, streams only on EAPCET engineering (`science`). **New UDID conditions** on the two disability scholarships (CHECK_FIRST 20) change their results: a student with a certificate but no UDID becomes Near. core-tools ADR-0042 builder written, uncommitted, waiting on reviewer's fixture (lockstep ruling, ADR-0042 addendum).
- **Sun ~00:30:** reviewer's ADR-0042 fixture ready (uncommitted; discovery content in the second fixture district so rows 1–52 stay as worked), `support/flow.ts` moved to the AUTH-2 sign-up (stage and birth month now asked at sign-up, so the interview skips them; lead accepted as a requirement change, not weakening). core-tools' builder matches the fixture byte for byte and rebuilds committed `guntur-v3` byte-identical (ADR-0042 addendum (d)); it commits right after the fixture. ADR-0042 addenda `9cd4b2d`. **B-012 is bigger than thought:** 148 of the 258 `strings-needed.csv` keys are missing from the real `lang-en-v3` and `lang-hi-v3` (all phase A/B UI), so Hindi users see English fallbacks; core-tools queued to prepare paste-ready `strings.csv` rows, Hindi machine drafts and a blank-initial review file, plus the approved `release_check` rule (red on the real packs until the sheets land).
- **Usage limit Sun ~23:50 Sat to 03:30 IST:** every teammate stopped. Before it, app committed **phase B `fe3b287`** (auth card, sign-up details, profiles, teacher profile, voice prompts; `AppContext.tsx` split into `app-types.ts`/`vault-records.ts`, `ProfileScreen.tsx` 395 lines); no e2e numbers reported. **Resumed 03:35:** reviewer (full e2e, then commit fixture + flow port + phase B specs), app (STATE for B, then phase C, then D), core-tools (B-012 drafts in separate files; its builder commit loop retries every 90 s and lands after the fixture). Then the lead runs `make gate-v3b`.
- **Kaustav, Sun morning:** paste and sign the 148 B-012 UI strings (English and Hindi) from core-tools' drafts into `data/sheets/`; check research's batch 4 (CHECK_FIRST 18–29: the UDID condition reading, the two batch-2 document rows it replaces, the DEPwD source standing in for the JavaScript-only UDID portal, SWAYAM held or kept with `rolling`, EAPCET `science`, the four unreadable link sites and the MeeSeva description, every FAQ answer and `faq_04` wording), get `persona_expected` rows hand-worked for SWAYAM and re-worked for the two disability scholarships (Isha, or another ADR-0028-style waiver), get Rishi and Isha's initials on the PwD rows, UDID text and every link URL, review the FAQ in English and Hindi, commit `data/sheets/`; allow any non-gov.in official host (CSC, MeeSeva) by ADR if research lists one; move Render `PACK_DIR` to `guntur-v4` when it lands.

**v3 phase plan (FEATURES_V3 §3)**

| Phase | Rows | Gate | Target | Status |
|---|---|---|---|---|
| A Foundation: UI-1, UI-2, UI-3, UI-4, A11Y-1, A11Y-2 | 39–46 | `gate-v3a` | Fri night | **running**: app + reviewer spawned ~18:20 |
| B Identity: AUTH-1, AUTH-2, AUTH-3, PROF-1, PROF-2, VOX-1 | 47–52 | `gate-v3b` | Sat morning | **finishing**: server, core-engine, app (`fe3b287`) committed; reviewer's specs and fixture uncommitted |
| C Discovery: DISC-1, DISC-2, DISC-3, NAV-1 | 53–56 | `gate-v3c` | **Sun 12:00** (ADR-0041) | contract `d42c086` (ADR-0042); reviewer and research started Sat 23:15 |
| D Portal: NAV-2, NAV-3; RES-1 **descoped** (ADR-0041) | 57–58 | `gate-v3d` | **Sun 16:00** (ADR-0041) | contract `d42c086`; data drafts started |
| S SHOULD pass: VOX-2, DOCS-1, AUTH-4, TRACK-1, DOCS-2, NAV-4, RIGHTS-1, TRACK-2, RES-2 | 60–68 | `gate-v3` (optional rows) | Sun until 17:00 | not started; VOX-2 needs Kaustav's ElevenLabs key and plan limit |
| Freeze | — | `make ci`, `gate-v3` | Sun 17:00–18:00 | — |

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

**Thu 19 Nov, 15:10 IST**
1. Phase: P1 reached its 15:00 hard stop. Kaustav waived the two-person row check (ADR-0028): `data/sheets/` was exported from the drafts with `auto-vq` / `kc-adr0028` in place of initials, AP ECET held, document IDs split by issuer. `make pack` built **guntur-v1, 9 opportunities** (DAT-4 warns: fewer than 10; all 9 flagged sensitive).
2. **P1 is not green in substance:** `make pack` fails, because `tests/data/personas/personas.test.ts:59` needs a persona and the persona tabs are empty (personas are hand-worked by the data team, §1.1). `make gate-p1` still printed PASS: **gate hole**, a suite that crashes on load reports 0 failed tests, so the rows check never sees it; and build-pack exits 0 with no sheets. Rows 4 and 9 are proven on fixture personas only. Record P1 as `p1-partial`.
3. Respawned **app and server only** (Kaustav, to save usage). app: Hindi and accessibility e2e failures (7 now: `hindi.spec.ts` x5, `accessibility.spec.ts` x2, both reviewer-owned and uncommitted), then commit the family screen. server: the demo-student count fix, then commit sync.
4. Humans: Isha hand-works personas for the 9 opportunities (P1 fix-forward); Kaustav commits `data/sheets/` himself (no agent owner), checks the `CHECK_FIRST.md` judgment items and 15 spacing-insensitive quotes, and decides on the gate hole and ECET. `strings.csv` is not in the sheets, so no real language pack is built yet.
5. Next: the P2 hard stop at 18:00; the 18:00 merge slot needs `make gate-p2` green in a clean checkout.
6. **~15:25 update:** personas, `strings.csv` and the gate fix landed (ADR-0028 addendum). `make pack` and `make gate-p1` pass on the real pack. Kaustav commits `data/sheets/` (personas, strings). Open: `lang-hi-v1` has no Hindi text (translator ruling needed); English items are labelled `machine_translated`; Ravi's PRD story has no ITI or NAPS opportunity to apply to; NMMSS has no stage condition, so adults get `need_info`.

**Thu 19 Nov, 19:05 IST**
1. Phase: the usage limit stopped every session from about 16:30 to 19:00, so the 18:00 merge slot was missed. Kaustav approved an off-slot P2 gate and merge once his data and state commit has green CI.
2. Green on `integration` (CI success at `0682224`): server sync, sign-in, class view, demo reset, OpenAPI check, Ask and kill switch (`1748bb1` to `a5d8746`); app family screen, demo mode, row 29, teacher route, preflight, Sync now, rows 28, 34, 35, class-code message, Ask and mic (`b41a113` to `583397b`); Hindi drafts, machine-translated (`1c1fe0e`, `0682224`); gate crash fix (`a09a0f5`).
3. Red or open: 5 uncommitted reviewer Hindi specs (spec faults per app's section); no Hindi reviewer named; live Ask call, `VITE_API_URL`, `ALLOWED_ORIGINS`, `LLM_API_KEY` wait on Kaustav's hosting accounts; nothing writes `release.json`; device check not run; ECET held; Ravi's story has no ITI opportunity.
4. All teammates are shut down. Respawn from this file: app (SHOULD rows: recorded-name clip, alumni slot, mic fallback), reviewer (P2 note, fixing the Hindi specs, e2e for /teacher, /ask, /preflight, Sync now).
5. Next: P2 gate in a clean checkout and the merge, then the P3 work (rows 19, 20, 26; hard stop Fri 10:00).

**Thu 19 Nov, evening (P3 block)**
1. Phase: P3 to Fri 10:00. `p2-green` tagged on `77c7362`. Vercel boot error fixed (ADR-0029): packs and `release.json` (with `app_version`) committed `d8a1940`; build fails without packs, rewrite excludes `/packs/`, `/assets/`, `/sw.js`, and `scripts/smoke-live.mjs` (`make smoke-live`, inside `gate-p0`) added in `d40eb30`; `__APP_VERSION__` injected `21396c3`. **`make smoke-live APP_URL=https://light-learning.vercel.app` passes**, and headless Chromium boots the live app to the language picker with no console errors.
2. Row 20: English signed by Kaustav (`KC`, 2026-11-19), 283 of 283 items, in `data/sheets/review_en.csv`, written at his instruction. **Kaustav must commit that file himself**; until then the committed `lang-en-v1` says `reviewed` but a rebuild from committed sheets would not. Hindi: Kaustav is the reviewer, due Fri 12:00; stays `machine_translated` (0 of 283). `make pack`, `make completeness` and `tools.release_check` pass.
3. Respawned app and reviewer (Sonnet 5.5, high effort). app: row 19 hooks `330f01c`, preflight app-version check `c46c83a`. reviewer, in order: row 19 spec, the 5 Hindi spec faults (spec or app fault first, never weakened), row 26 spec, P2 review note with fault injection, e2e for Ask, `/preflight`, `/demo` and `/class`.
4. Reverted `tests/data/pack/test_build_pack_rules.py` to `HEAD` (formatter reflow only; tests pass). `docs/ROADMAP.md` left for Kaustav.
5. **Kaustav reports (Thu evening): device check passed on his phone; the live URL loads fine.** His line in the phone-check table (phone, Android version, airplane mode, items checked) is still to be added by him. Humans: Kaustav commits `data/sheets/review_en.csv` and signs Hindi by Fri 12:00. Follow-ups: a CI check that rebuilds the packs and diffs them against the committed copy; bump `package.json` version at release; data has 9 opportunities, all flagged sensitive (DAT-4 and DAT-2 warnings).

**Fri 20 Nov, 02:45 IST (P3 merge and Kaustav's Friday rulings)**
1. Phase: **P3 green and merged to `main` at `6ec12a2`** (clean-checkout gate, CI green; only a library deprecation warning). Local `9c20bec` (reviewer's standing-answers spec) is committed but not pushed (exit 3 earlier); the next `commit-green.sh` run pushes it.
2. Kaustav's decisions (02:40): ElevenLabs for tier-2 clips, **ADR-0030 drafted, pending his review and a licence check**; no Hindi clip before his Fri 12:00 sign-off. **ADR-0031**: ECET and Swanath un-held (Swanath only with the new `family_circumstance` sensitive class, which amends PRD §4 and **needs his approval**); 2–4 more opportunities (an ITI or apprenticeship route, and at least one non-sensitive); newest data pack per district; goal question `q_goal` matched on opportunity `type`. CONTRACTS lines updated. ADR-0030/0031 and CONTRACTS stay uncommitted until he approves (append-only log).
3. Lead wrote, at Kaustav's instruction, `q_goal` + 3 options in `data/sheets/questions.csv` and `question_options.csv`, and 4 rows in `review_en.csv` with **blank initials** (he signs `KC` and commits). Scratch build passes: 9 opportunities; English 293 of 297 reviewed until he signs.
4. Spawned (Sonnet 5.5): **app** (newest pack per district, then its queue), **core-tools** (interest fit on `type`, `family_circumstance`, Hindi drafts for the 4 keys, `tools/render_audio` with no real call, rebuild after the sheets land), **research** (template class, ECET documents, Swanath fix, 2–4 new opportunities in `data/drafts/batch3/` by Fri 12:00). **reviewer** queued (cap of 3): commit `tests/e2e/error-log.spec.ts`.
5. Humans: Kaustav reviews ADR-0030/0031, signs and commits the sheets, checks his ElevenLabs plan; Isha hand-works personas for batch 3; Rishi and Isha check batch 3.
6. **~03:45:** P3 green and merged (`6ec12a2`). app green: `81a82b0` newest pack, `e220519` demo uses release.json's pack, `eef6165` district shown once; clip player needs no code (unproved in a browser). app shut down (alumni slot waits for Sowmiya's recording). reviewer spawned: `206e7e6` error-log spec (row 28), `e18ee5e` newest-pack e2e + review note (pass). **Queued for app's next spawn:** on demo start, load the release pack (`checked.entry`) into state, so the screens never run on a newer, unverified pack (reviewer finding); meanwhile core-tools T6 makes `release_check` fail if `release.json` isn't the newest pack for its district. reviewer V4 queued: e2e that a clip plays offline (byte-range vs cached 200).
7. **~04:00:** core-tools green: `1b6e774` interest fit matches `type` (row 31), `6044c87` `family_circumstance` class (row 15), `d0805a2` Hindi drafts for the 4 goal keys, `c912dca` `tools/render_audio` + clip wiring (no real render). **New rule:** a Hindi slotted item is reviewed only if its `<key>.no_number` row is signed too, so Kaustav's Hindi review covers 11 more rows. T6 (release_check newest-pack guard) asked for; T5 waits on the sheet commit. reviewer respawned for V3 (review of those 4), V4 (clip plays offline), V5 (batch 3 when it lands).
8. **~04:10:** core-tools T6 green `409b116` (release_check fails if `release.json` isn't the newest pack for its district; `audio` and `prerendered` always set together, with a test). **T5 plan (approved by lead):** after Kaustav commits the sheets, build **guntur-v2** (`--version 2`), remove `data/packs/guntur-v1`, rebuild, commit packs and `release.json`. **Kaustav: Render's `PACK_DIR` must then point at guntur-v2** (check its current value). core-tools shut down; respawn for T5.
9. **~04:20:** research batch 3 committed `548402b` (template `12aa257`), 208/208 quotes exact: ECET's 8 documents; Swanath with tier-3 `family_circumstance` question and 2 added documents; **one** new opportunity, `opp_apprenticeship` (DGT FAQ, not sensitive-flagged). No ITI seat, POLYCET or PM Internship (no readable official eligibility source). Open for humans: apprenticeship stipend table dated May 2020 and `rolling` timing without an all-year quote (CHECK_FIRST 12, 13). reviewer V5 reviewing. research shut down. **Batch 3 needs Isha's hand-worked `persona_expected` rows for opp_swanath and opp_apprenticeship before it can enter `data/sheets/`** (the build requires one row per persona per opportunity), so plan two rebuilds: guntur-v2 (goal question) after Kaustav's sheet commit, guntur-v3 (batch 3) after personas and checks.
10. **~04:35:** reviewer `db9fd75`: V3 pass on all 4 core-tools commits (one AI-1 fix, done by core-tools `965e385`: a Hindi slotted item with no `.no_number` row is now `machine_translated`); V4 **a pre-rendered MP3 plays offline** from the SW cache in Chromium (silent 0.52 s fixture clip). `eb3d658`: V5 batch 3 review: Swanath and apprenticeship **fix needed** (quote stops before category iv; label drops "above 80%"; apprenticeship `benefit_text` states Rs 9,000 not in its quote and equates certificate holders with ITI), ECET pass with `required` = no for income certificate and ration card. research respawned for fixes F1–F4. **Kaustav decides apprenticeship timing**: `rolling` has no supporting quote; options: a human checks the live portal and it becomes `listed_open` (reviewer's recommendation), hold it, or sign off `rolling` in writing. Queued for core-tools T5: build rule rejecting an `interest_tags` value that is neither a trade tag nor a `type` value (lead approves).
11. **~04:45:** research F1–F4 `c6ebd91`, checked by the lead against the review: Swanath quote covers category (iv), option label has "above 80 per cent", ECET income certificate and ration card `required` = no, apprenticeship benefit gives only the quoted Rs 6,000 / Rs 7,000 minimums. All quotes pass. **Batch 3 now blocks on Kaustav (apprenticeship timing, CHECK_FIRST 13), a human 2026 check of Swanath's May 2025 guideline (CHECK_FIRST 16) and Isha's personas.** All teammates shut down.
12. **~05:30:** Kaustav approved ADR-0030/0031 (committed `8a79e8a`), signed the 4 English goal rows (`a5793a3`), tagged `p3-green`, chose apprenticeship timing option (a). research: the official portal is JavaScript-only, so **no `listed_open` row could be drafted** (`1308f4c`); a person must open it in a browser and send URL, sentence and date, else Kaustav picks hold or written sign-off. core-tools: T7 interest-tag build rule `1279a1d` (also: `make pack` now rebuilds the newest version in place); T5 **guntur-v2, lang-en-v2, lang-hi-v2** `0bcb9e3` (v1 packs removed; 9 opportunities, 9 sensitive; English 297/297 reviewed, Hindi 0/297; release_check passes). Dry run: English 297 clips / 10,940 characters; Hindi 297 / 10,936 once reviewed. **Kaustav:** Render `PACK_DIR=data/packs/guntur-v2` and a manual deploy once CI is green; Hindi sign-off in `data/sheets/review_hi.csv` (copy of the drafts file, `final_text` filled); render Hindi after 10:00. All teammates shut down.
13. **Time correction:** the "~04:xx/05:xx" stamps in entries 6–12 were estimates; actual times ran about an hour earlier (02:39 at the start of this block, 03:59 at ADR-0032). **~04:40 actual:** Kaustav approved clip first; **ADR-0032** (`0c3511f`) plus clarification `aed3cf6`: unslotted items with a clip play the clip first, slotted items keep device speech first with the no-number clip as fallback. app: `1984318` (clip first), `a241130` (demo and preflight load the release pack), `7df28c9` (slotted items device first; row 5 specs pass unchanged). Kaustav signed Hindi (`17a7e46`, 308 rows), then batch 3 in both languages and committed the sheets (`cd72331`). Lead worked 8 batch 3 persona rows (`agent-adr0028`); scratch check: all 44 match the engine. core-tools: `106d53e` (v2 with signed Hindi), `b9cba0c` (38 Hindi drafts), **`9afa2de` guntur-v3**: 11 opportunities (ECET, Swanath added), 11 sensitive, English 335/335 and Hindi 335/335 reviewed, hash `7ed3b3ab…` (same as the lead's scratch build). Dry run: 670 clips, 25,998 characters. Render `/health` confirmed guntur-v2 live before v3; **Kaustav must set `PACK_DIR=data/packs/guntur-v3` and redeploy.** PRD §4 and VOI-1 edits written in the working tree at his request, for him to commit. reviewer: V6 (row 19 specs to ADR-0032) running. Apprenticeship: after his portal check, as v4.

**Fri 20 Nov, ~13:45 IST (hosting finished; Ask on Gemini)**
1. Phase: P5 (13:00) passed its hard stop; P4 14:00, P6 17:00, P7/RC1 20:00. Rows report (last local run): MUST 27/27 green; SHOULD 9/11, with 30 (alumni recording, human) and 35 (bundle size, P7) untested. Running `make gate-p5` in the shared checkout, then evaluating p4 and p6 against the same results.
2. **Hosting done (B-008 resolved):** Render Postgres `light-learning-db` (free, **expires 20 Dec 2026**), API secrets set, `PACK_DIR=data/packs/guntur-v3` live. Teacher sign-in works in the live app; demo class clean with the seeded stuck student. Vercel's `VITE_API_URL` was already set.
3. **ADR-0033:** Ask uses Gemini (`gemini-3.1-flash-lite`, the only model measured near the 3.5 s limit). server `1a66939` (`GeminiProvider`, `LLM_PROVIDER`; API 269 passed). Deployed; live Ask answered 3 of 3 (English, Hindi) with pack citations in 2.5–3.0 s. Locally 2 of 4 took 4.2–4.4 s, which would fall back to the saved answer. Free-tier Gemini may use prompts: paid tier before real students.
4. Open for Kaustav: `metrics/field-test.json`; row 30 recording (Sowmiya); human gate checks for P4 to P6 (gate-p5: offline change reaches the teacher; gate-p6: 5 English + 5 Hindi Ask questions checked by a team member, now possible live). Render API key kept on his machine for now.
5. **~14:00 gate results (shared checkout):** `gate-p5` PASS (rows 14, 15, 17, 18; optional 16, 33 green; OpenAPI matches), `gate-p4` PASS (12, 13; 38 green; 30 not built, human), `gate-p6` PASS (22, 23, 24). e2e 95 passed, 4 failed: the uncommitted V6 row 19 spec, a **spec fault** (it used the slotted D step as a clip-first item, against the ADR-0032 clarification). reviewer fixed and committed **`bc46117`** (new unslotted device+clip fixture item `ui.heard_of_this`; 4 new slotted-item tests; voice-chain 11/11, prerendered-clip 3/3; fault injection caught both wrong orders; app files untouched). P7 checks: size 142.8 kB of 200 kB gzip; `tools.release_check` passes.
6. **~14:30: P7 green and merged.** Kaustav ordered the merge without waiting for 18:00. CI green on `0175bbf`; `scripts/merge-green.sh --gate p7` passed in a clean checkout (27/27 MUST, release-check, size budget) and fast-forwarded `main` to `0175bbf`. The same run covers the p4, p5 and p6 machine rows.
7. **~15:15, post-RC1 work Kaustav asked for ("everything you can do without me"):** server `bd15359` Ask prompt slimmed (104,734 → 77,684 characters; 33,911 → 22,383 Gemini prompt tokens), deployed at `077b2c8`, live 5 of 6 answered (one `timeout` → saved answer). Turning Gemini thinking off made no measurable difference (8 questions each: 3/8 over 3.5 s either way); free-tier latency is the cause, and the paid tier or a longer timeout are Kaustav's call. Lead: `077b2c8` README (fact-checked by reviewer R1) + CI step that fails if committed packs differ from a rebuild (local rebuild byte-identical); `a367571` row 35 test (fresh production build, 142,835 of 200,000 bytes; a dev-mode React build at 207,661 failed it, so it bites); `01968a4` engine timing and `d3097c0` cold-open time into `metrics/perf.json` (1.34 ms of 100; 226 ms of 3,000 on a 4x slowed CPU; both labelled "not the test phone"); reviewer `730facd` writes the cold-open measurement; `10b254c` README says `tools/draft_translations` has only a stub translator. **B-010** opened: keep-alive ran twice in 11 h. Live `/preflight` (headless): packs, offline, server demo class, personas, API 98 ms, app version, battery green; voices and persistent storage red (headless only); **Ask check red because `askReady` is a stub returning false** → app A1 **`835c9e5`**: Ask provider gains `status()` (`GET /v1/ask/status`, credentials omitted, 2 s, never throws); the check is green when Ask is on or the reviewed `ask.saved_answer` is in the pack, and says which. Live re-run after Vercel deployed `835c9e5`: Ask "Ask is on."; only voices and persistent storage red (headless). app skipped watching the tests fail first (tests and fix in one step); the tests do assert both paths. Dependency audit: npm runtime 0 vulnerabilities; npm dev-only 9 moderate (`minimatch` ReDoS in tooling, not shipped; fix needs `--force` upgrades, not done); server Python 0 (pip-audit).
8. **Kaustav's own items are deferred at his instruction** ("save it for later"); don't chase them until he picks them up: human gate checks (p5 offline-to-teacher, p6 5+5 Ask questions), his phone-check line, row 30 recording (Sowmiya), `metrics/field-test.json`, and tags `p4`–`p7-green`.

---

## contracts-drafter — contracts committed (Wed 18 Nov)

- **Phase:** §0 Bootstrap.
- [x] Spawn check: working directory is this checkout; raw `git commit --dry-run` is blocked by the guard hook.
- [x] `docs/CONTRACTS.md` drafted: all seven sections, plus §8 Decisions and open items.
- [x] Lead review applied.
- [x] Committed and pushed to `integration` through `scripts/commit-green.sh`: `e5b03a0`.
- **Last green task:** Ask and the kill switch (`4cd59e3`). 243 API tests pass.
- [x] P5 e2e against the real API (embedded Postgres) for rows 14, 15, 17, 33, fault-injected: `4954a03`. Note `docs/reviews/p5-sync-and-teacher.md`.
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
- [x] v3 phase B, row 50 unit half (Sat 21 Nov): vault `photo` record (PROF-1, ADR-0040, CONTRACTS §1.9), `8b31373`. `sealPhoto(session, bytes)` refuses anything but a square JPEG or WebP of 1–256 px (header read in `app/core/vault/photo.ts`, no pixel decoding); `openPhoto(session, record)` returns the bytes or null; kind `photo` is additional authenticated data; `createProfileVault` now keeps only the four picker fields. `app/core/vault/vault-photo.test.ts` (27 `[row 50]` tests) and all of `app/core` (349 tests) pass. **Delete is not in core:** core has no storage, so deleting the photo is `AppStorage` removing the record, as `deleteNameClip` does (app, proven in the e2e half). `make lint` fails at HEAD only on `docs/deck/content.mjs` (two `no-useless-escape`, lead's file).
- **Next action:** none; shutting down (ADR-0024).

## core-tools — P1 tooling built, waiting on the reviewer's fixture row (Wed 18 Nov)

- **Phase:** P1.
- [x] Hindi drafts (Thu 19 Nov), `1c1fe0e`: 281 sentences written by Claude into `tools/draft_translations/drafts/hi/review_hi.csv`, all `machine_translated`, reviewer fields blank, no quotes translated. `make completeness` exits 0. The named Hindi reviewer signs off by Fri 12:00.
- [x] `tools/build_pack`, `9479cc6`. Reads the optional `strings.csv` (`spoken_without_numbers_en` from the `cond.<id>.step` row): `27eb765`.
- [x] `tools/completeness_report`, `6dc576a`. Reads `data/packs/lang-*`, writes `metrics/languages.json`, exits 1 on any row 20 problem (number with no plain sentence, stitched speech, missing clip, review with no person).
- [x] `tools/release_check`, `c88a3db`. Fails on placeholders, a changed file, a pack that differs from `data/packs/release.json`, or a test pack (`--allow-fixture` is for tests only). Warns on fewer than 10 opportunities or an uncovered stage.
- [x] `tools/draft_translations`, `1342299`. Writes `tools/draft_translations/drafts/<code>/review_<code>.csv` and `status.json` ("Machine-translated, not yet reviewed"). **Only a stub translator exists.** Official quotes are never collected.
- [x] `tests/data/pack/test_build_pack_output.py` (golden row 8, plus rows 11 and 15) now passes against the reviewer's `strings.csv` (`414b2a8`), no expected value changed: `956dc95`. All of `tests/data/pack` passes.
- **Not run:** `make pack`, `make gate-p1`, the persona runner on a built pack, a real build against `app/public/pictures/` (no sheet exists yet).
- [x] Language-pack builder in `tools/build_pack/language.py`, `bec92d8`. `--languages en,hi` (default; built only when `strings.csv` has rows). Review status comes only from a signed `review_<code>.csv` row whose `source_hash` matches the current English; otherwise the draft (sheet row, else `tools/draft_translations/drafts/<code>/`) is `machine_translated`. Explanations come only from `strings.csv`; none are generated.
- **Gaps, for the lead:** (1) For non-English slotted sentences the no-number sentence is read from a review/draft row keyed `<key>.no_number` (CONTRACTS §2.2.9 has no column for it); `draft_translations` writes those rows. Needs a contract line. (2) Voice routes are `device` for any item with text; no pre-rendered audio is built. (3) Hindi and Telugu drafts wait on the lead's ruling on a translator. (4) `release.json` is read in the fixture shape (`data_pack`, `language_packs`), as the lead ruled.
- **Build rules the contract doesn't state:** a district-scoped row for another district fails the build; a `learning_links` row needs `step_id`; a `has_document` condition needs its document listed for that opportunity; a choice value must be one of the question's option values; a persona with `prefer_not_to_say` on a non-sensitive field fails.
- [x] `opp.<id>.where` in language packs and drafts: `8c0deff`.
- [x] Row 26 data half, `12ccddd`: `tests/data/pack/test_row_26_extension_packs.py` builds a second fixture district and a stub language (`qaa`) through the normal build in a scratch folder. A language pack now merges districts built later (`data_packs` is the union, one `district-<d>.json` each).
- **Fri 20 Nov block:** [x] T1 interest fit also matches `type` (row 31), `1b6e774`. [x] T2 `family_circumstance` sensitive class (row 15), `6044c87`. [x] T3 Hindi machine drafts for the goal question keys, `d0805a2`, still unreviewed. [x] T4 `tools/render_audio` (ElevenLabs over httpx behind a provider interface; clip store `tools/render_audio/clips/<code>/`; `build_pack` attaches a clip only when its exact hash exists), `c912dca`. **No real render has been run.** A non-English slotted item now counts as reviewed only when its `.no_number` row is signed too. T5 waits for Kaustav to commit `data/sheets/`.
- **Fri 20 Nov block, later:** [x] T7 `build_pack` fails on an interest tag that is neither a `type` value nor a `trade_tags` value on any opportunity row of the sheet (verified or not, so dropping an unverified row never breaks the build), `1279a1d`. [x] `build_pack` default `--version` is now the newest already in `data/packs` (so `make pack` rebuilds v2 in place instead of v1), `1279a1d`. [x] `render_audio` dry run prints characters, `1279a1d`. [x] T5 guntur-v2 built and committed, v1 packs removed, `0bcb9e3`: `make pack`, `make completeness` and `tools.release_check` pass. 9 opportunities (all 9 flagged sensitive, a warning), en 297 items all reviewed, hi 297 items 0 reviewed. Server needs `PACK_DIR=data/packs/guntur-v2`.
- **Fri 20 Nov block, T10:** [x] guntur-v3 built and committed, v2 packs removed, `index.json` lists only v3, `9afa2de`: `make pack` (168 vitest + 114 pytest, no persona mismatch), `make completeness`, `tools.release_check` pass. 11 opportunities (11 flagged sensitive, the DAT-2 warning), en 335/335 and hi 335/335 reviewed. `content_hash` guntur-v3 `7ed3b3abb37499a2a0ee2f874264fdc0509d8b156150d87c650781f8cc632844`. Server needs `PACK_DIR=data/packs/guntur-v3`. `render_audio --dry-run`: en 335 clips / 13,011 characters, hi 335 clips / 12,987 characters, total 670 clips / 25,998 characters. No real render.
- **Sat 21 Nov late block (respawned ~23:30 for ADR-0042), T1 built, UNCOMMITTED** (waits for the reviewer's fixture; row 8 compares builder output with it): `tools/build_pack` now accepts `type` `free_course` and `certification`; reads the optional `streams`, `streams_source_url`, `streams_quote`, `pwd_relevant` columns (all four or none, so the v3 sheet still builds) and the optional `links` and `faq` tabs; checks streams (list + own source and quote), `pwd_relevant` (`yes` needs a condition on a `disability` field), links (https and host equal to or ending in `.gov.in`/`.nic.in`/`.ac.in`; `fixture.invalid` passes only in a fixture build) and FAQ (group list, id prefix, a digit in an answer or an `opportunity_id` needs `source_url` + `date_checked`, no slots); sets `girls_only` and `exam_needed` (`tools/build_pack/flags.py`); writes `links.json` / `faq.json` only when the tab has shipping rows; manifest and `index.json` entry carry `state`; language packs get `state.<state>.name`, `link.<id>.name|description`, `faq.<id>.question|answer` (category `ui`, in `ui.json`). 63 new tests tagged `row_53_`, `row_55_`, `row_57_`, `row_58_` (`tests/data/pack/test_build_pack_discovery.py`, `test_build_pack_portal.py`). **Rulings I made where the contract is silent (lead to confirm or amend):** (1) `state` comes from the single distinct `state` value on state-scope opportunity rows, lowercased with underscores, or `--state`; none or two = build fails. (2) FAQ row count 15 to 20 and all seven groups is a build **warning**, not a failure (a short list is a content miss, like DAT-4); everything else about a row fails. (3) Link `state` ships as the same code as the manifest (`andhra_pradesh`); the opportunity's own `state` field is still the sheet text ("Andhra Pradesh"), so the app must compare codes, not that text. (4) Links need two different initials or they are left out; FAQ rows carry no initials in the contract, so none are dropped for that, only for pointing at an opportunity that isn't in the pack. (5) `links.json` and `faq.json` carry no English text (contract §3); it lives in the language packs. **Caveat:** until guntur-v4, `make pack` rebuilds guntur-v3 in place with the new fields, which changes its hash and adds one unreviewed Hindi item (`state.andhra_pradesh.name`); don't commit that.
- **Next action:** commit the builder right after the reviewer commits the fixture; then Hindi drafts for batch 4 once research says the English is final; then guntur-v4 only after Kaustav commits the checked rows.

## app — v3 Phase A done (rows 39-46), commits 426557f and 43e2877 (Fri 20 Nov)

- **Phase:** v3 A. All of A1-A7 built and committed (the tasks were intertwined, so two commits cover them).
- [x] A1 UI-1 tokens, three themes (light, dark, contrast), sun/moon toggle, `ll.theme`, pre-paint script in `app/index.html`: `426557f` (`app/styles/tokens.css`, `app/styles/base.css`, `--ll-*` are aliases of tokens).
- [x] A2 UI-4 shell: header (logo, language, bell with 0 unread and "No notifications yet" panel, theme, accessibility, avatar), student tab bar / side nav (Home, Matches, Ask, Family, Class), teacher nav (Class, Student app), footer (offline status, For teachers, Privacy, Check this device), offline chip, update prompt: `426557f` (`app/screens/shell/`). New real `/privacy` page (reviewer's shell spec expects a footer Privacy link).
- [x] A3 UI-2 landing at `/` for a logged-out visitor: notice strip from the pack's nearest deadline (`app/screens/state/notice.ts`, engine timing and injected clock, closes-today counts, dismissal per notice in `ll.notice.dismissed`), hero, auth card holding the existing language, region and profile screens, category bar, How it works: `426557f`.
- [x] A4 UI-3: 14 in-house SVG avatars and a hero in `app/public/img/` (old `/pictures` IDs still resolve; new IDs `av_*` join the picker), Lucide icons replace glyphs, `docs/ASSETS.md`: `426557f`. **Kaustav must approve the look** (screenshots in `docs/screens/`).
- [x] A5 A11Y-1 panel: text size 100-200, high contrast, reduce motion, simple language (stored; no pack `simple` variants exist yet, so text is unchanged), read everything aloud (`useReadAloud(items)` in `app/screens/shell/read-aloud.ts`, commit `4eddb61`: landing says headline, supporting line and the notice; privacy says title and points; once per visit, whole pack items via `playSequence`, queued behind any prompt already playing; other screens already speak on show; teacher view has no pack items so stays silent); announced through one `aria-live` region; logged out in `ll.a11y`, unlocked in the vault (`ProfileState.ui`): `426557f`.
- [x] A6 A11Y-2: focus ring from `--color-focus`, names on every icon button, Tab order, 200% text overflow fixes: `426557f`, `43e2877`.
- [x] A7 screenshots (light and dark, 360 px: landing, a11y panel, profile picture, home, matches, teacher) in `docs/screens/`: `43e2877`.
- **Size:** `make size` 157.8 kB gzip (budget 200; baseline 143.0).
- **Last full `make e2e` (at `4eddb61`):** 143 passed, 0 failed. Unit: `npx vitest run app` and `tests/acceptance/v3-tokens.test.ts` pass.
- **Open blockers / notes for the lead:**
  1. New strings: `app/screens/i18n/strings-needed.csv` lists about 70 new keys (`ui.a11y_*`, `ui.hero_*`, `ui.how_*`, `ui.cat_*`, `ui.nav_*`, `ui.footer_*`, `ui.notice_*`, `ui.privacy_*`, ...). English fallbacks show until the sheet has rows. The reviewer was asked to add them to the fixture packs (row 26 requires every visible line to be a pack item); `ui.nav_home`, `ui.nav_matches`, `ui.nav_ask` were added after that request.
  2. Category tiles all open `/matches` (a logged-out visitor lands on the profile picker first); DISC-1 filters them in phase C. "Free courses" and "Resources" have no list of their own yet.
  3. The notice strip fetches non-audio files of every district pack before a district is chosen (so a fresh visitor sees the deadline). Fine for Guntur-only; revisit if many districts ship.
  4. `ProfileState.ui` (optional) is the vault slot for accessibility settings; no `app/core/` change was needed.
  5. Teacher nav has two entries (Class, Student app); Students, Messages and Resources arrive with their screens.
- [x] ADR-0038 Direction A "Portal" (Sat 21 Nov): `33e2988` (Inter and Noto Sans Devanagari in `app/styles/fonts.css`, light tokens per the draft, Pexels photo `hero-tall.webp`, 16 Notionists avatars `nt_*` with the old `av_*` IDs mapped, `docs/ASSETS.md`), `8bdb7a1` (landing, shell, restyled card and student screens, counts by type on the category bar, read aloud reads the English pack before a language is chosen, every screenshot in `docs/screens/`). Size 159.1 kB (budget 400). Last full e2e: 145 passed, 1 failed (`language-packs.spec.ts:67`, reviewer to change its expectation to `[]`, told).
- [x] ADR-0039 Direction A on every internal screen (Sat 21 Nov): `8998ac4` (code: `app/styles/portal.css` shared system, `student.css`, `opportunity.css`, Home summary card and rows, Matches cards, Opportunity sections and numbered steps, Interview tiles, Family, Ask, Class, Privacy, Notifications empty state, Demo, Preflight, Device check inside the shell, Teacher sign-in card and class cards; shell header shows a two-line wordmark on signed-in 360 px screens; `router.replace` now scrolls to the top so a page opened after a PIN no longer keeps the old scroll), `5f0d9c9` (46 screenshots in `docs/screens/`, light and dark, 360 px). Screenshots are taken at the page's full height with the viewport resized to match, so the sticky header and fixed tab bar sit at the top and bottom (the old shots were scrolled when captured, which painted them mid-page).
- **Verification:** `make lint`, `make typecheck`, `npx vitest run app` (530 passed), `make size` 161.5 kB gzip (budget 400), full `make e2e` 147 passed, 0 failed. `update-offline.spec.ts` failed once in one combined run (a toHaveCount on `update-prompt`) and passed on four reruns; not caused by this change as far as I can tell (watch it).
- **Behaviour kept:** no route, pack key, test ID, accessible name or ARIA role changed. Removed: the bottom "Back" button on Matches (`data-testid="home"`, no test used it; the top Back and the Home tab remain). Renamed class `ll-check` to `ll-checkbox` (checkbox label), since it clashed with the device-check page class. Text glyphs replaced by Lucide icons (device check, footer "Ready offline", teacher "Stuck" and "Followed up"; the visible words are unchanged except "✓ Followed up" and "✓ Copied" lose the tick glyph, now an icon).
- **New visible text:** Teacher sign-in page lead line (English, hard-coded like the rest of the teacher view). No new pack keys. New tokens only: `--color-outline`, `--shadow-card`, `--radius-card`, `--radius-btn`.
- **Shot naming:** `<screen>-<theme>-360.png` for landing, profile-picture, profile-pin, home-start (before the interview), home, a11y-panel, notifications, interview, interview-interest, interview-why-we-ask, matches, matches-all, opportunity, why, ask, family, class, privacy, device-check, demo, preflight, teacher, teacher-class (the class view uses mocked API responses).
- **Next action:** phase B (AUTH-1 card, PROF-1, VOX-1) when the lead assigns it.

## server — P5 sync green (`1748bb1`), Ask green (`4cd59e3`), v3 Phase B API green (`f9e23bb`)

- **Phase:** P0 Foundation (hard stop Wed 21:00). P5 and P6 follow.
- [x] `GET /health` with the §6.2 error shape and CORS from `ALLOWED_ORIGINS`: `35b004c`. `Verify: pytest tests/api/test_health.py` passes (11 tests).
- [ ] `/health` deployed on Render with keep-alive: needs the lead's deploy config and Kaustav's account.
- [x] P5 sync (rows 14, 15, join side of 17): `1748bb1`. `uv run --locked pytest tests/api` gives 149 passed. The student counts use `count_real_students` (excludes demo class 000000).
- [x] P5 rest: sign-in, class view, PATCH (`7dc52d5`), demo status and reset (`1108de8`), `server/openapi_check.py` (`1075772`).
- [x] P6: Ask and kill switch (rows 22, 23): `4cd59e3`, env names fixed to CONTRACTS §6.10 in the next commit (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`; the old ANTHROPIC_API_KEY and ASK_MODEL are ignored). **LIVE ANTHROPIC CALL IS UNVERIFIED:** the request shape (`output_config` effort low + `format` json_schema, no temperature) was tested only against a faked HTTP transport. It needs one real call once Kaustav sets `LLM_API_KEY` on Render. Fallback if the API returns 400 on `output_config.format`: drop it from `AnthropicProvider._request_body` (the structure check in `ask_logic.ground` still protects the output).
- [x] Ask answers from Gemini (ADR-0033): `1a66939`. `server/app/ask_gemini.py` (`GeminiProvider`, header key, `responseJsonSchema`, thought parts skipped, block reasons give the refusal path), `Settings.llm_provider` from `LLM_PROVIDER` (invalid value raises `ValueError`; per-provider default model and base URL), `_default_provider` picks by it. 20 tests in `tests/api/test_ask_gemini.py` (untagged: they prove the provider, not rows 22 and 23). **Live Gemini call from the server is unverified** (faked transport only; the lead verified the request shape by hand).
- [x] Ask prompt slimming: `bd15359`. `server/app/ask_material.py` (`slim_records`, `material_json`, shared by both providers; compact JSON). guntur-v3 material 104,734 -> 77,684 characters (-26%). Kept `field_id` (names the field a condition tests) and `group_id` where conditions share it (OR alternatives); everything else per the lead's list. `ground()` unchanged. 6 tests in `tests/api/test_ask_slim.py`.
- [x] **v3 Phase B API (Sat 21 Nov), rows 49 and 51 API half: `f9e23bb`.** `POST /v1/teachers`, `GET`/`PATCH /v1/teacher/profile`, `GET /v1/classes/{class_code}/teacher`; log-in by case-insensitive email, 5 attempts per 10 minutes per username on the injected clock (429 `rate_limited` + `Retry-After`), tokens 12 h (`expires_in` 43200, tests updated for ADR-0040); migration `0002_teacher_profiles.sql`; `server/config/common_passwords.txt` (104 entries); seeded demo teacher profile (`verification.kind` `seed`); OpenAPI regenerated and checked. `uv run --locked pytest tests/api server` gives 310 passed (34 new in `test_teacher_accounts.py`, `test_teacher_profile.py`, plus one in `test_openapi.py`). **Choices the contract left open (lead accepted 1, 2, 4, 5; overruled 3):** (1) `email` in the profile is the account username, so the seeded demo teacher's `email` is `demo_teacher` (the contract shows `email` as a non-null string); (2) districts are validated against the pack's own district plus `index.json` beside `PACK_DIR`; with neither readable, only the ID format is checked; (3) **ruled by the lead (ADR-0040 (7)):** only failed log-ins count toward 5 per 10 minutes per username, and a successful log-in clears that username's count (follow-up commit after `f9e23bb`); (4) a teacher account with no profile row (admin, or accounts made by `create_teacher` in tests) gets 404 `not_found` from the profile endpoints and from the student card of a class it owns; (5) sign-up, profile and card requests count against the per-IP limiter (120 per minute).
- **Last green task (older):** teacher sign-in, class view, `followed_up` PATCH (`7dc52d5`; rows 17, 33, 16 tests in `tests/api/test_teacher.py`).
- **Next action:** none queued. Speech-to-text (§6.9) waits for the ADR-0004 device check; Render deploy and the live Ask check wait for Kaustav's key.
- **Now committed:** real-PostgreSQL test fixtures (embedded, `TEST_DATABASE_URL` overrides), lazy database start so `/health` never depends on it, `0001_init.sql`, account and class helpers (`accounts.py`), demo class and Kiran seed (`demo.py`), pack reader that checks file hashes, body-size limit and in-memory rate limiter.
- **Choices the contract leaves open, made in that code; tell the lead when committing:** sync refuses events for Kiran's fixed profile ID (`invalid_event`). `first_name` allows letters, marks, spaces and `.'-` only, so no ID can travel in it. Before the first snapshot, `last_active_at` is the `class_joined` time. The seeded student's `last_sync_at` equals their `last_active_at`. `opportunities.json` may be a list or `{"opportunities": [...]}` until core-tools fixes the shape. `sync_events` stores no payload.
- **Plan for sign-in:** HS256 through `pyjwt`, expiry checked against the injected clock (not PyJWT's own), 503 if `TOKEN_SIGNING_KEY` is unset, `verify_password` already equalises unknown usernames.
- **Default accepted by the lead:** `/health` returns `pack_id` and `pack_hash` as null when no valid pack is at `PACK_DIR`.
- **Open blockers:** none. Dependencies are in at `e416d32`; `pixeltable-pgserver` stays dev-only (ADR-0021).

## reviewer — v3 Phase A committed; Phase B specs and C/D tests-first written (Sat 21 Nov, late)

- **Phase:** v3 Phase A (rows 39-46) green and committed. Phase B (rows 47, 48, 50, 51, 52 e2e halves) specs written, app committed `fe3b287`, awaiting the full e2e run and my commit. **Phases C and D (rows 53-58) tests written before the app (ADR-0041, ADR-0042); RES-1 (row 59) descoped, no spec.** Notes: `docs/reviews/v3-phase-a.md`, `v3-phase-b.md`, `v3-phase-c-d.md`.
- [x] Phase A, all committed (see git log: `a571ade`, `55d07a4`, `e0a7d39`, `e87500a`, `f641c6d`, `9fca702`, `6ae9830`, `1c5a97a`, `981bae2`, `0bbc626`).
- [x] **Fixture pack to ADR-0042, on disk, uncommitted:** both data packs carry `streams`, `pwd_relevant`, `girls_only`, `exam_needed`, manifest/index `state`, `links.json` (10), `faq.json` (17, seven groups); the SECOND district grew to 11 opportunities (PwD x2, girls-only, 6 types, no free_course or certification, a national and a state opportunity), 4 personas, a `f_education_stage` question; `sheets/base` has the new columns and the `links` and `faq` tabs; fixture language packs carry the 59 phase B keys the app added to `strings-needed.csv` plus the C/D keys. Acceptance (754 tests incl. `tests/acceptance/fixture-pack-cd.test.ts`) and `tests/data` + `tools` pytest pass against core-tools' builder.
- [x] **AUTH-2 baseline port, on disk:** `support/flow.ts` `createProfile` fills the details screen and the PIN twice; `ashaWalk` is the hand-worked walk minus the two questions sign-up now answers (stage, birth month). Because the interview no longer asks stage, the clip-only fixture item moved to the first question asked (gender) and `interview`, `standing-answers`, `voice-chain` and `consent` (FAM-3, birth given at sign-up) follow it: a requirement change (FEATURES_V3 AUTH-2), recorded in the Phase B review note.
- [ ] **Uncommitted, waiting for a green full `make e2e`:** phase B specs (`auth-card`, `auth-student`, `profile-student`, `profile-teacher`, `voice-prompts`; `support/auth.ts`, `teacher-mock.ts`, `png.ts`), the flow port above, the fixture changes.
- [ ] **Uncommitted, red until the app builds phases C and D:** `discover-tabs` (53), `discover-filters` (54), `discover-pwd` (55), `notifications` (56), `useful-links` (57), `faq` (58) and `support/discover.ts`, `support/discover-tables.ts`.
- **Owed by others:** row 49 and the API half of 51 (server); the unit half of 50 (core-engine, done `8b31373`); the unit halves of 52 and 56 (app); the data halves of 53, 55, 57, 58 (core-tools, in progress); the lead's rulings on NAV-1 (see `v3-phase-c-d.md`, "Rulings needed").
- **Next action:** run the full `make e2e`, fix spec faults, commit with `scripts/commit-green.sh --role reviewer`, then the C/D specs when the app lands.
- **Not proved:** see each review note (camera capture; the < 200 ms on the test phone; stream pre-set; "Interested" alerts).

## research - batch 4 ready (Sat 21 Nov, phase C and D data)

- [x] verify_quotes checks `streams_source_url` + `streams_quote` (tests), host `depwd.gov.in` allowed; template gains `streams`, `pwd_relevant`, `links` and `faq` (`71ed378`).
- [x] `data/drafts/batch4/`: patch `opportunity_updates.csv` (type, `pwd_relevant`, `streams` for the 12 existing rows); one new free course (`opp_swayam_free_courses`); UDID condition and `doc_udid_card` on pre- and post-matric disability; `doc_disability_certificate` rows from the DEPwD UDID page; `links.csv` (11); `faq.csv` (20, seven groups); `faq_evidence.csv`.
- **Counts:** PwD opportunities with quotable evidence: 4 (Saksham diploma, Saksham degree, pre-matric, post-matric). Links 11. FAQ 20. Free courses 1. Certifications 0. 231 of 231 quotes pass across batch1-4 and `demo_timing.csv`, all exact in batch4.
- **Not drafted:** an AP PwD scheme (sources disagree), NPTEL as an opportunity, certifications (Skill India Digital Hub unreadable), DEPwD Top Class. The UDID portal (`swavlambancard.gov.in`) is JavaScript-only, so the DEPwD page is the source.
- **Humans must decide or check:** CHECK_FIRST 18-29 (UDID condition effect, SWAYAM always-true condition and `rolling`, EAPCET `science`, MeeSeva description, FAQ answers against the running app, persona work for Isha).
- **Next:** idle until the lead sends feedback.

## Phase ledger (gates, ROADMAP §15)

| Phase | Hard stop | Gate | Status | Tag | Red rows at hard stop |
|---|---|---|---|---|---|
| §0 Bootstrap | Wed 19:00 | — | done: contracts committed (`e5b03a0`) | — | — |
| P0 Foundation | Wed 21:00 | `make gate-p0` | **partial at the hard stop**; fix-forward approved by Kaustav, deadline Thu 12:00 | `p0-partial` | Row 1's P0 spec is now committed. API deployed; app URL and the phone checks are still open (B-008) |
| P1 Data pipeline + engine | Thu 15:00 | `make gate-p1` | **gate green ~15:25 on the real pack** (guntur-v1, 9 opportunities; 4 agent-worked personas, 36 of 36 match), under ADR-0028 and its addendum; gate hole fixed `a09a0f5` | `p1-partial` (a `p1-green` tag is Kaustav's call, given the ADR-0028 waiver) | none by machine; a person still has to check the source readings (CHECK_FIRST) |
| P2 Student flow, offline | Thu 18:00 | `make gate-p2` | **green**: clean-checkout gate at `77c7362` (rows 1, 2, 3, 5, 8, 10, 11, 25; optional 29, 31, 36), merged to `main` Thu ~19:20, off-slot after the 16:30–19:00 usage-limit outage (Kaustav approved) | `p2-green` (Kaustav to tag) | none; the 5 uncommitted reviewer Hindi specs are outside the gate |
| P3 Voice + languages | Fri 10:00 | `make gate-p3` | **green**: clean-checkout gate at `6ec12a2` (rows 19, 20, 26 green; 32 optional green; MUST 27/27, SHOULD 9/11; unit 1127, data 168 + 105, e2e 88, API 244, OpenAPI matches), merged to `main` Fri ~03:20 by `merge-green.sh` | `p3-green` (Kaustav to tag) | none |
| P5 Sync + backend + teacher | Fri 13:00 | `make gate-p5` | **passed in the shared checkout ~14:00** (rows 14, 15, 17, 18; optional 16, 33); clean-checkout gate at the 18:00 slot | — | none |
| P4 Family + consent + alumni | Fri 14:00 | `make gate-p4` | **passed in the shared checkout ~14:00** (rows 12, 13; optional 38 green, 30 human and not built) | — | none (30 is optional) |
| P6 AI layer | Fri 17:00 | `make gate-p6` | **passed in the shared checkout ~14:00** (rows 22, 23, 24); Ask live on Gemini (ADR-0033) | — | — |
| P7 Hardening + demo + RC1 | **Fri 20:00** | `make gate-p7` + `make release-check` | **green**: clean-checkout gate at `0175bbf` (all 27 MUST rows; optional 34 green, 35 untagged; release-check and size budget enforced pass; unit 1150, data 168 + 114, e2e 103, API 269), merged to `main` Fri ~14:30 by `merge-green.sh`, off-slot at Kaustav's instruction | `p7-green` (Kaustav to tag) | none |
| D Deck track | Sat 22:00; field numbers Sun 16:00 | Numbers checked against `metrics/`; Kaustav's sign-off | not started | — | — |
| P8 Field sessions + fixes | Sun 17:00 | `make gate-p8` | not started | — | — |
| P9 Citi's Round 2 window | Citi's deadline; if none, Sun 18:00 | `make gate-p9` | running | — | — |
| P10 Rehearsal (deploy freeze **Sun 18:00**) | Sun 22:00 | `make gate-p10` | not started | — | — |
| v3 A–D (FEATURES_V3, ADR-0034) | all R2-MUST green Sat 23:00; freeze Sun 18:00 | `make gate-v3a` … `gate-v3d`, `make gate-v3` | baseline locked Fri ~17:50 (MUST 27/27, SHOULD 10/11); phase A starting | — | — |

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
