# BLOCKERS — escalations for humans

Written when the 3-strike repair loop (ROADMAP §1) fails, when a content deadline is missed, or when something only a human can decide or provide is holding work back. **Humans read this at every checkpoint (Wed 22:00, Thu 20:00, Fri 17:00, Sat 20:00, Sun 17:00) and reply inline** under "Reply". Only the lead edits the entries. Teammates report blockers in their `STATE.md` section and message the lead.

**Entry format:** ID · date · raised by · status (open / resolved) · what's blocked · for code: the failing command, the full error, the 3 fixes tried and a minimal repro · what a human must decide or provide · Reply.

---

## Open

### B-012 · 2026-11-20 · lead · open: v3's new UI strings aren't in the real language packs, so v3 can't reach `main` yet

- **What's blocked:** merging any v3 phase to `main` (the demo URL). Phase A adds about 68 `ui.*` keys (the app's list grows as `app/screens/shell/` joins the check), listed in `app/screens/i18n/strings-needed.csv`. A key missing from a language pack shows on screen as `[ui.key]` (LNG-1). The e2e suite runs on fixture packs, which the reviewer extended, so **`make gate-v3a` can pass while the real `lang-en-v3`/`lang-hi-v3` would show raw keys.** Rows 20 and 21 must also stay green on the real packs: every item reviewed with initials, and the release check fails on placeholder text.
- **Not done by agents:** `data/sheets/` is humans only, and agent output never counts as a review (AI-1). No machine translator exists for Hindi drafts.
- **Lead will add:** a core-tools check in `tools/release_check` (row 21) that fails if any key in `strings-needed.csv` is missing from the real English or Hindi pack, so the gap is caught by machine, not memory.
- **Human must:** (1) copy the new rows from `app/screens/i18n/strings-needed.csv` into `data/sheets/strings.csv` once app's list is final (end of each phase); (2) English review with initials in `review_en.csv`; (3) Hindi text and review with initials in `review_hi.csv` by the named Hindi reviewer. Strings arrive per phase (A now, then B, C, D, S), so budget a review pass after each phase gate, ideally Sat morning for A and Sat night for B–D, before the Sun 18:00 freeze.
- **Reply:** Kaustav, Fri 20 Nov: once app widens the scan to `app/screens/shell/` and Phase A is done, one batch pass on `strings.csv`, `review_en.csv` and `review_hi.csv` on Sat morning. The lead spawns core-tools right after Phase A for the `release_check` guard.

### B-011 · 2026-11-20 · lead · open (decisions answered; the two `.claude/` lines remain): `docs/FEATURES_V3.md` reconciled with the repo

FEATURES_V3 step 4 says: where the repo differs, follow the repo and list the mismatch here. Where a v3 item conflicts with a PRD rule, the PRD wins and the conflict is listed here too.

**Mismatches (the repo is followed; nothing for a human unless marked):**
1. **`tools/render-audio` is `tools/render_audio`**, a Python module that already exists (ADR-0030, ADR-0032): one clip per reviewed item, a hash cache, no real ElevenLabs call yet. VOX-2 extends it with the budget check, the real render and the ≤ 6 MB check; it isn't a new tool.
2. **The ownership map isn't in `scripts/ownership.mjs`.** The script parses the table in `CLAUDE.md`, so the v3 paths were added there, with tests in `tests/tooling/commit-green.test.ts`. `app/styles/`, `app/public/`, `server/` and `tools/` were already owned by prefix; the new rows are `docs/ASSETS.md` (app) and `docs/screens/` (app, reviewer).
3. **`links.json`, `faq.json`, `resources.json`, `faculty.json` aren't written by hand.** `data/packs/` is written only by `tools/build_pack` from `data/sheets/*.csv` (humans only), drafted by research in `data/drafts/`. So each becomes a new sheet tab and a new pack file, a pack-contract change in `docs/CONTRACTS.md` (lead, with an ADR) before core-tools builds it.
4. **The `type` enum is snake_case and already has six values:** `scholarship`, `apprenticeship`, `entrance_exam`, `iti_seat`, `polytechnic_seat`, `internship` (`tools/build_pack/schema.py`). The sheets use only `scholarship` and `entrance_exam`. DISC-1's seven categories map onto it as: Scholarships = `scholarship`; Govt Exams = `entrance_exam` (plus a new `recruitment_exam` only if a verified one is added); Admissions = `iti_seat` + `polytechnic_seat`; Apprenticeships = `apprenticeship`; Internships = `internship`; **new values `free_course` and `certification`**. ADR-0031's goal question (`q_goal`) and row 31's interest fit already match on `type`, so new values must be added to both.
5. **Any new pack column means a new pack version.** The live pack is `guntur-v3`, frozen in `release.json` (ADR-0029), and Render's `PACK_DIR` points at it. `stream`, `region`, `pwd_relevant` and DISC-1's values need `guntur-v4` and a re-frozen `release.json`. **Kaustav moves Render's `PACK_DIR`** when that lands.
6. **Teacher sign-up doesn't exist.** The server has sign-in only (`POST /v1/auth/token`, ADR-0010); accounts are seeded. AUTH-3 adds a sign-up endpoint, so `server/openapi.json` must be regenerated in the same commit or row 18 goes red.
7. **PRO-4 (growing delay after 5 wrong PINs) is a COULD and isn't built.** AUTH-2 cites it as if it existed. It becomes part of AUTH-2's work.
8. **Avatars already exist** as six abstract pictures in `app/public/pictures/` (`avatar_bird.svg` … `avatar_tree.svg`, indexed by `pictures/index.json`, ADR-0022). UI-3's 12–16 illustrated avatars go in `app/public/img/`; the old picture IDs must still resolve, or existing profiles lose their picture.
9. **Sign-up asks for class or stage, which the interview already asks (`q_stage`).** To keep INT-2 ("never asks a question whose answer can't change any result"), sign-up answers pre-fill the interview's questions; they aren't asked twice.
10. **Dependencies.** A11Y-2's axe-core check needs `@axe-core/playwright` (dev only), and UI-3 an icon source. Each gets a dependency-log line before it's added (lead, Phase A ADR).

**Conflicts with the PRD or ROADMAP (the higher file wins until Kaustav decides):**
- **ROADMAP §15: "Sat 21 and Sun 22 go to field testing and the deck. The only code on those days is the top 3 problems found in the field."** FEATURES_V3 builds phases B, C, D and S on Sat and Sun. FEATURES_V3 says it ranks above the ROADMAP, so the lead follows it, but P8's field sessions would then test a UI that changes under them.
- **SYN-2's default sync list is exact.** TRACK-1 ("sync as counts by default") adds counts by tracker status, a new default-synced field. RIGHTS-1 adds a delete event. Both change the sync payload rule in `app/core/` (core-engine) and the API, so both need a contract change and an ADR.
- **PRO-2 stores a voice clip as its own vault record; PROF-1's photo is a second record kind** in `app/core/` (core-engine). Contract change, no rule change.
- **RES-2 lists named people's emails in a repo that goes public** (ADR-0001), even if each is published on an official page. Same concern as B-003.

**Human must decide (Kaustav):**
1. **Field sessions (P8, Sat–Sun):** test the RC1 build that's on the demo URL now (`main` at `0175bbf`), with v3 merged to `main` only after `make gate-v3` passes; or test v3 as it lands. **Lead's recommendation:** test RC1; merge v3 to `main` once per green phase gate, never in the middle of a session.
2. **DISC-1 values and the pack bump:** approve `free_course` and `certification` as new `type` values and the move to `guntur-v4` (you then move Render's `PACK_DIR`).
3. **TRACK-1 counts in the default sync (amends SYN-2):** yes or no. If no, the tracker stays on the phone and TRACK-1's sync half is cut.
4. **RES-2:** allow official faculty names and emails in the public repo, or keep `faculty` entries out of git (consent references only) and let RES-2 move to R3.

- **Reply:** Kaustav, Fri 20 Nov ~18:15 (ADR-0036): (1) field sessions test the current stable release build; v3 churn stays off it. (2) Approved: `type` extended to the seven DISC-1 categories (new values `free_course`, `certification`), shipped in `guntur-v4`. (3) Yes: aggregated counts per tracker status sync by default; per-opportunity tracker detail only with consent (TRACK-1, SYN-2). (4) Only officially published institutional directory contacts, each with source URL and date checked, may be in the repo; never personal emails or private consent records. **Still open:** the two `.claude/` lines for `gate-v3*` (STATE.md, Lead), which the auto-mode classifier won't let an agent write.

### B-001 · 2026-11-16 · lead · open, narrowed 18 Nov: Citi's launch deck still isn't in the repo

- **What changed on 18 Nov:** `docs/BRIEF.md` §1–§6 are now Citi's own words, from the Round 2 email and the workbook, and the provisional banner is gone.
- **What's still blocked:** `docs/BRIEF.md` §8 (problem, users, must-include features) is still our reading, taken from ROADMAP §3.1 and PRD §10.1, so it can't catch a place where they misread Citi.
- **Human must:** add the launch deck to `docs/source/`. Then the lead replaces §8 from it and records any conflict with the PRD or ROADMAP in `DECISIONS.md`.
- **Reply:** Kaustav, 16 Nov: keep it provisional; I'll add the deck to `docs/source/` later, then redo BRIEF.md.

### B-002 · 2026-11-16 · lead · open: `main` isn't protected

- **What's blocked:** ROADMAP §0.1, "Protect `main`: nothing merges unless CI is green". The GitHub repo is private and empty, and protecting a branch of a private repo needs a paid plan.
- **Human must:** **enable branch protection via the GitHub Student Pack (Pro) if available**: require the `ci` status check on `main`. Until then, CI still runs on every push (`.github/workflows/ci.yml`), and Kaustav merges to `main` only when it's green.
- **Reply:** Kaustav, 16 Nov: skip for now.

### B-003 · 2026-11-16 · lead · open: `docs/source/` contains personal contact details

- **What's blocked:** nothing yet, but the repo goes public at submission (ADR-0001). `docs/source/VIT-AP-University_Amaravati_VibeClauders.xlsx` holds the team lead's email (cell J2) and mobile number (cell K2). `docs/CANVAS.md` leaves both out.
- **Added 18 Nov:** the screenshots in `docs/source/citi-r2/` show the team lead's and the mentor's phone numbers and a Citi staff email address. They are now gitignored, and `docs/BRIEF.md` leaves those details out.
- **Human must:** decide whether to commit the workbook as is, commit a copy with J2 and K2 cleared, or keep it out of git. The commit commands in `STATE.md` leave it out until Kaustav decides.
- **Reply:**

### B-006 · 2026-11-18 · lead · open: who presents on Mon 23 Nov

- **What's blocked:** the backup presenter plan (ROADMAP §19.4). Kaustav's exam runs 10:00–13:00 inside Citi's 11:00–14:00 window, and Citi hasn't confirmed a slot after 13:30.
- **Human must:** (1) confirm Isha Ukey as backup presenter and Rishi Vivek Choudhary as second backup by **Wed 18, 22:00**, after checking neither has an exam or class on Mon 23 between 10:00 and 14:00; (2) ask Citi whether a team member other than the lead may present, and to copy the backup on slot messages (PRD Q13).
- **Reply:**

### B-010 · 2026-11-20 · lead · open: the keep-alive pings aren't running, so the free API sleeps

- **What's blocked:** a warm API for Monday's demo (ADR-0007, ADR-0026). `.github/workflows/keep-alive.yml` is scheduled every 10 minutes, but GitHub has run it only twice (Thu 22:04 and Fri 03:07 UTC). GitHub delays or drops frequent schedules on busy runners. Render's free plan sleeps after 15 idle minutes, and a cold `/health` took 43 s on Fri morning. Everything on the phone still works offline; sync, the teacher view and Ask wait for the API to wake.
- **Not done by the lead:** a single long-running ping job would cost about 5,000 Actions minutes to Monday, more than a private repo's free 2,000 a month.
- **Human must choose one:** (a) a free external pinger (for example cron-job.org or UptimeRobot) hitting `https://light-learning-api-3p53.onrender.com/health` every 10 minutes until Tue 24 Nov 00:00 IST; (b) Render's paid always-on plan, which ADR-0007 allows; (c) make the repo public, which makes Actions minutes free, and then the lead can make the keep-alive job loop. Option (c) waits on B-003 (personal details in `docs/source/`). Whatever is chosen, run `/preflight` on the demo phone before presenting; it calls the API and wakes it.
- **Reply:**

### B-009 · 2026-11-18 · lead · open: the usage limit can't carry the planned team to RC1

- **What's blocked:** every phase. With five teammates running, the 18:10 usage window was gone by about 18:31, and nothing could run again until 23:10. Resets are five hours apart, so about 9 windows remain before RC1 on Fri 20:00. At that rate that is roughly 3 hours of team time, an estimate from one window, against 27 MUST rows that are not yet green.
- **Human must decide:** add usage capacity (a higher plan or extra usage), or accept a much smaller scope. If capacity can't change, the lead proposes applying the §15 cut order now and building only the demo-path rows.
- **Reply:**

## Resolved

### B-008 · 2026-11-18 · lead · resolved: the API needs Kaustav's Render account for P0

- **What's blocked:** `make gate-p0` needs a deployed API URL, and P0's hard stop is **Wed 21:00**. `/health` is green, and `render.yaml` is ready. No agent has access to a Render account.
- **Human must:** in Render, choose **New > Blueprint**, select `6KAI-9/light-learning` on branch `integration`, and apply it. Set `ALLOWED_ORIGINS` to the app's deployed origin once it exists. Send the lead the service URL.
- **Progress, Wed 23:30:** the API is live at `https://light-learning-api-3p53.onrender.com` and `/health` returns 200 after a 24-second cold start. `ALLOWED_ORIGINS` still needs the app's deployed origin.
- **Decision for Kaustav:** `render.yaml` uses the free plan, which sleeps and can take up to a minute to wake. ADR-0007 allows that only with keep-alive pings through Mon 23 Nov; an always-on plan avoids this but costs money.
- **Reply:** Kaustav, Wed 18 Nov: keep the free plan, with keep-alive pings through Monday (ADR-0026).
- **Resolved Fri 20 Nov (~13:00 IST):** on Kaustav's instruction and with his Render API key, the lead created the free Postgres `light-learning-db` (Singapore, **expires 20 Dec 2026**) and set `DATABASE_URL`, `TOKEN_SIGNING_KEY`, `DEMO_TEACHER_PASSWORD`, `ADMIN_PASSWORD`, then `LLM_PROVIDER=gemini`, `LLM_MODEL`, `LLM_API_KEY` (ADR-0033). Secrets were generated locally and never shown; Kaustav holds them in `~/.config/render/`. API deployed at `1a66939`. Checked live: `/health` (guntur-v3), demo class clean with the stuck student, teacher sign-in in the live app at `/teacher`, wrong password rejected, Ask on and answering in English and Hindi with pack citations in 2.5–3.0 s. Kaustav keeps the Render key for now.

### B-005 · 2026-11-18 · lead · resolved: one line for `eslint.config.js`, which only Kaustav can add

- **What's blocked:** `tests/tooling/boundary.test.ts` ("Date() called as a function is rejected") fails, so `make test-unit` and `make ci` are red. `Date()` reads the system clock, and `app/core/` must never do that (TIM-1, DEM-1). The ECC config-protection hook stops agents editing lint config, and Kaustav chose to make this edit himself.
- **Human must:** in `eslint.config.js`, in the `app/core` `no-restricted-syntax` list, add this line directly after the `Date.now` selector:
  `{ selector: "CallExpression[callee.name='Date']", message: SYSTEM_CLOCK },`
  Then run `npx vitest run tests/tooling/boundary.test.ts` and `make ci`. **Do this before the bootstrap commits in `STATE.md`.**
- **Reply:**
- **Resolved Wed 18 Nov:** the lead added the line on Kaustav's instruction; the `Date()` test passes. `make ci` exits 0.

### B-007 · 2026-11-18 · lead · resolved: two permission lines for `scripts/commit-green.sh`

- **What's blocked:** `tests/tooling/hooks.test.ts` ("settings.json pre-approves the script") fails, so `make test-unit` and `make ci` are red. Without these rules each agent commit can stop at a permission prompt. Claude Code's auto-mode classifier denied the lead's edit to `.claude/settings.json`, and the lead didn't work around it.
- **Human must:** add these two lines to `permissions.allow` in `.claude/settings.json`, then run `npx vitest run tests/tooling/hooks.test.ts`:
  `"Bash(scripts/commit-green.sh *)",`
  `"Bash(./scripts/commit-green.sh *)"`
- **Reply:**
- **Resolved Wed 18 Nov:** the lead added both rules on Kaustav's instruction; the settings test passes. `make ci` exits 0.

### B-004 · 2026-11-16 · lead · resolved: Chromium can't start on this machine, so local e2e can't run

- **What's blocked:** every local Playwright run: `make e2e`, the `Verify: playwright …` lines in the task hook, and the P0 offline-reload e2e. CI isn't affected, because the workflow installs the browser with `--with-deps`.
- **Failing command:** a smoke spec run through `npx --no-install playwright test` against the production build. The build and `vite preview` came up; the browser didn't.
- **Full error:** `chrome-headless-shell: error while loading shared libraries: libnspr4.so: cannot open shared object file: No such file or directory`. `ldd` lists four missing system libraries: `libnspr4.so libnss3.so libnssutil3.so libasound.so.2`.
- **Re-checked Wed 18 Nov, 13:45 IST:** still failing with the same `libnspr4.so` error. `make ci` stays green only because no e2e test exists yet.
- **Fixes tried:** none. It needs root, which an agent shouldn't have.
- **Human must:** in `~/light-learning`, run `sudo npx --no-install playwright install-deps chromium` (in Claude Code: `! sudo npx --no-install playwright install-deps chromium`). It needs your sudo password. Then `make e2e` should start the browser. **Needed before P0 (Wed 18, 19:00).**
- **Reply:**
- **Resolved Wed 18 Nov, 16:45 IST:** Kaustav installed the libraries. Chromium 156 launches and loads the production build on a phone-sized screen with no page errors. A throwaway spec then passed through the project's real Playwright config (production build, `vite preview`, phone project), so e2e runs. The repo itself has no e2e spec yet.
