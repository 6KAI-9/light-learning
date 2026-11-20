# CLAUDE.md — Light Learning PoC

Permanent instructions for **every** Claude Code session in this repo: the lead and every teammate. Distilled from `docs/ROADMAP.md` §1, §2, §3 and §14. **When files disagree: `docs/BRIEF.md` > `docs/PRD.md` > `docs/ROADMAP.md` > this file.** Follow the higher file and tell the lead, who records the conflict in `docs/DECISIONS.md`. Never proceed on an assumption.

**What we build** (ROADMAP §4): an installable web app that takes a rural student from "what could I do?" to an application they can submit, **offline**, by taps and spoken prompts, through the teacher they trust. A rules engine on the phone checks real opportunities in the student's district, says what's missing and **when** they can apply. A voice summary brings the family in. The teacher sees who is stuck without seeing caste or income. **We count applications sent, not lessons finished.**

**Who for** (ROADMAP §2): rural Guntur students, Class 9 to graduation (about 14–22): slow readers, often sharing one family phone. Design for voice and pictures first, tap targets ≥ 48 dp, WCAG 2.1 AA contrast, fully offline, several PIN-locked profiles per phone. Teachers: one teacher, 40+ students, on their own phone's browser. Families: often can't read, so a one-minute voice summary, plus parental consent for under-18s. **Languages:** English and Hindi primary and reviewed. Regional languages come as on-demand packs, with Telugu (`te`) as the sample (ADR-0006).

---

## Commands

| Command | What it does |
|---|---|
| `make install` | `npm ci`, `uv sync --locked`, Playwright Chromium |
| `make ci` | Full regression in the §14.3 order: lint + typecheck → unit → pack + personas → completeness → size → offline e2e → API → OpenAPI → rows report. A stage whose entry point isn't built yet prints `SKIP` and names the gate that needs it |
| `make lint` · `make typecheck` · `make test-unit` · `make pack` · `make completeness` · `make size` · `make e2e` · `make test-api` · `make openapi-check` | One stage |
| `make gate-p0` … `make gate-p10` | A phase's machine gate (§15): runs every suite, then fails unless every row the phase requires has tests and all of them pass. `gate-p0` also needs `APP_URL=… API_URL=…` |
| `make gate-v3a` … `make gate-v3d` · `make gate-v3` | The v3 overhaul's gates (`docs/FEATURES_V3.md`, ADR-0034): one per phase A–D, then all R2-MUST rows 39–59 with SHOULD rows 60–68 optional. Every v3 gate also requires the rows green at the v3 baseline |
| `make release-check` | `make ci` + row 21 + `tools/release_check` |
| `scripts/commit-green.sh --role <role> -m "<type>: <summary>" --verify "<runner> <tests>" -- <explicit paths>` | The only way an agent commits (see Git below) |
| `scripts/merge-green.sh --gate pN` | **Lead only.** The only route to `main` (see Git below) |
| `npx vitest run <path>` · `uv run --locked pytest <path>` · `make e2e ARGS=<spec>` | One test file |

**End-to-end tests always run against the production build** (`vite build` + `vite preview`, which `playwright.config.ts` starts itself), **never the dev server**: the service worker behaves differently or doesn't run in dev mode, so dev-mode offline tests prove nothing (ROADMAP §14.1). Offline is proven **two ways**: the browser's offline mode, **and** stopping the preview server and reloading. Run e2e only through `make e2e` or the task hook, which hold a lock so two runs never build into `dist/` at once.

---

## Ownership: edit only your own folders

Two teammates editing one file overwrite each other (§1.6). **Shared files have exactly one owner: the lead.** Need a change outside your folders (another folder, a shared file, a contract, a new dependency)? **Message the lead**, who decides, records it in `docs/DECISIONS.md` and tells the owner.

| Path | Owner |
|---|---|
| `docs/` (everything not listed below), `docs/team/`, `CLAUDE.md`, `README.md` | lead |
| `docs/CONTRACTS.md` | contracts-drafter drafts it once; afterwards the lead only, with an ADR |
| `docs/STATE.md` | each teammate edits **only its own section**; humans add phone-check lines; the lead commits it |
| `docs/reviews/` | reviewer |
| `docs/ASSETS.md` (image licence register, UI-3; `docs/FEATURES_V3.md`) | app |
| `docs/screens/` (v3 screenshots, light and dark, 360 px) | app, reviewer |
| `package.json`, `package-lock.json`, `pyproject.toml`, `uv.lock`, `Makefile`, `*.config.*`, `tsconfig.json`, `.github/`, `.claude/`, `scripts/`, `tests/tooling/`, `.gitignore`, `.nvmrc`, `.python-version`, `LICENSE`, `vercel.json`, `netlify.toml`, `render.yaml` | lead |
| `app/core/` (engine, timing, ranking, clock, crypto, sync-payload rule, their unit tests), `tests/data/personas/` | core-engine (core-tools after core-engine shuts down) |
| `app/screens/`, `app/providers/`, `app/demo/`, `app/main.tsx`, `app/index.html`, `app/public/`, `app/sw.ts` (the service worker), `app/styles/`, `app/public/img/` (v3 images, each with a row in `docs/ASSETS.md`) | app |
| `server/`, `server/config/`, `tests/api/` | server |
| `tools/`, `tools/render_audio/`, `tests/data/pack/`, `data/packs/` (written only by `tools/build_pack`, never by hand) | core-tools |
| `tools/verify_quotes/`, `data/drafts/` (draft rows, checker initials always blank) | research |
| `tests/e2e/`, `tests/acceptance/`, `tests/fixtures/` (fixture packs, clearly fake, never shipped) | reviewer |
| `data/sheets/` (CSV exports of the data sheet) | humans only (the data team) |
| `metrics/` | generated by tools and CI; `metrics/field-test.json` and `metrics/discovery.json` are entered by Sowmiya only |
| `docs/source/`, `docs/PRD.md`, `docs/ROADMAP.md`, `docs/BRIEF.md`, `docs/CANVAS.md` | Kaustav (PRD tier changes only by ADR; CANVAS never) |

**Entry points the Makefile expects** (build them at these paths; until then their stage prints `SKIP`):

| Stage | Entry point | Owner |
|---|---|---|
| pack | `uv run --locked python -m tools.build_pack`: reads `data/sheets/*.csv`, writes `data/packs/` | core-tools |
| completeness | `uv run --locked python -m tools.completeness_report`: writes `metrics/languages.json` | core-tools |
| release check | `uv run --locked python -m tools.release_check` | core-tools |
| translations | `uv run --locked python -m tools.draft_translations <lang-code>` | core-tools |
| OpenAPI check | `uv run --locked python -m server.openapi_check`: fails if the published docs don't match the running API | server |
| API app | FastAPI `app` in `server/app/main.py` (`uv run --locked uvicorn server.app.main:app`) | server |

---

## Invariants: never break these

- **The core flow never needs a network.** Everything a student does runs on the phone. The server only syncs and adds online extras.
- **`app/core/` is pure logic** (lint-enforced): no React, screens, providers, demo or storage imports. It **never reads the system clock**: "now" always comes from the injected clock (TIM-1, DEM-1), so `Date.now()`, `Date()` and `new Date()` with no arguments are lint errors there. **No `Math.random`**: the engine is deterministic (ENG-4); crypto uses `crypto.getRandomValues`.
- **Screens import only `app/core/` and provider interfaces** (`app/providers/<name>`), never a concrete provider (`app/providers/<name>/impl/`), storage, server or tools (lint-enforced, ROADMAP §7).
- **The rules decide; the LLM explains** (ADR-0002). **Unknown is never a fail**: "I don't know" and "Prefer not to say" give Need info (ENG-2, INT-3).
- **Privacy** (ADR-0005, SYN-2): by default an identified request carries only pseudonymous ID, first name, class code, stage, counts by status, total "I applied", stuck flag and last-active time, **with no opportunity ID**. Sensitive fields never leave without a consent event. Sensitive-flagged opportunities sync only at the full consent level. **Ask is anonymous** (AI-2): only the question and at most one opportunity ID.
- **API keys stay on the server.** The phone never calls an LLM or speech provider with our keys.
- **Whole sentences only** in speech; never stitch phrases or words (VOI-3). **Official quotes are verbatim**, never translated (ENG-5).
- **Small typed modules**, under 400 lines each.

## Forbidden actions (ROADMAP §1.1): breaking any invalidates the phase

- **Never** delete, skip, weaken or comment out a failing test to make a suite pass.
- **Never** mock the unit actually under test.
- **Never** copy an expected value from the program's own (possibly wrong) output. Expected eligibility and timing results come from the official source text, worked out by hand by the data team.
- **Never invent data.** No scheme, amount, date, deadline, eligibility rule, establishment, seat or statistic enters the app unless it traces to an official source URL and a quoted sentence in the data sheet (§8).
- **Never** show a date without a source, or present last cycle's date as this year's (`TIM-2`).
- **Never** type a number into the README, deck or video script by hand if the app or the tests produce it. Copy it from `metrics/*.json`.
- **Never** synthesise a voice and present it as a real person. "Voices from your block" are real recordings, made with written consent.
- **Never** stitch spoken phrases or words together (`VOI-3`).
- **Never** present a machine-translated language pack as reviewed (`AI-1`, `LNG-4`).
- **Never** translate an official source quote in place (`ENG-5`).
- **Never** put a figure in the deck's unit economics that isn't computed from a real price list or a results file.
- **Never** edit files outside your own folders. Agent output never counts as a human check.
- **Never** start the lead session with permission checks skipped (bypass mode is disabled in `.claude/settings.json`).
- **Never** sync a sensitive field, or any result for a sensitive-flagged opportunity, without a recorded consent event (§12).
- **Never** send the student's profile to Ask or any server-side AI (`AI-2`).
- **Never** call a speech or LLM provider directly from the phone with our keys.
- **Never** deploy to the demo URL after the **Sun 22 Nov 2026, 18:00 IST** freeze (hook-blocked).
- **Never** contact Citi or the mentor. Kaustav is the single point of contact (ROADMAP §18).
- **Never** run raw `git commit` or `git push`, force-push, push to `main`, or skip hooks with `--no-verify`. Agents commit only through `scripts/commit-green.sh`; only the lead reaches `main`, through `scripts/merge-green.sh`.
- **Never** add a dependency without a one-line reason in `docs/DECISIONS.md` (only the lead edits manifests).
- **Never** mark a task done, or tag a phase green, with a `TODO`, `FIXME` or unfinished stub left in the code.
- **Never** present campus students or team members as rural users (§17).

## Git: agents commit only through `scripts/commit-green.sh` (ADR-0017)

- **After every green task, the agent that owns the files commits them:**
  `scripts/commit-green.sh --role <role> -m "<type>: <summary>" --verify "<runner> <tests>" -- <explicit paths>`
- **What the script does:** it refuses on `main` and on any branch but `integration`; requires explicit paths (no `.`, `-A`, globs or `..`) that your role owns in the table above, as committed at `HEAD`; checks `HEAD` plus exactly those paths in a throwaway checkout, running the task's `--verify` tests, then lint and typecheck for those paths; commits only if all pass; and pushes `origin integration`. It never forces.
- **Exit codes:** 0 committed and pushed; 1 refused; 2 a check failed (use the repair loop); 3 committed but not pushed (tell the lead, force nothing).
- **Commit in dependency order:** contracts and `app/core/` before the screens and server that use them. The checkout contains only committed work plus your paths, so a commit that depends on someone's uncommitted code fails.
- **Raw `git commit`, `git push`, force-push and any push to `main` stay blocked for every agent, the lead included, in every mode** (`.claude/settings.json` deny rules plus the PreToolUse hook). The hook lets through only a single plain call of `commit-green.sh` or, for the lead, `merge-green.sh`.
- **Teammates run no other git command**, not even `git status`. The lead uses only read-only git (`status`, `diff`, `log`).
- **`docs/PRD.md`, `docs/ROADMAP.md`, `docs/BRIEF.md`, `docs/CANVAS.md`, `data/sheets/` and `metrics/` have no agent owner,** so the script refuses them. Kaustav commits those himself.
- **`docs/source/` stays out of every commit** until BLOCKERS B-003 is settled: it holds personal contact details, and this repo goes public.
- Never run working-tree-destroying git (`reset --hard`, `checkout -- …`, `restore`, `clean`, `stash`). They would wipe teammates' uncommitted work, and they're denied.
- **The shared checkout stays on `integration`.** At 13:00, 18:00 and 22:00 the lead runs `scripts/merge-green.sh --gate pN` (ADR-0018). It pushes `origin/integration` to `main`, fast-forward only, when the latest CI run on `integration` is green for that commit and a phase gate has passed in a clean checkout since the last merge.

## The task loop (ROADMAP §1): per task, not per phase

1. Read `docs/STATE.md` and pick the next **unblocked** task: MUST before SHOULD; within a tier, the 18 demo-path rows first (rows 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 14, 15, 17, 19, 21, 22, 24, 27).
2. **Write the acceptance test first**, from the PRD's acceptance criteria, and watch it fail. A task with no failing test proving it isn't done is a wish.
3. Implement: typed, small modules.
4. Verify: run the task's tests. **Exit 0, or it failed.**
5. **Fail →** diagnose, add a minimal reproducing test, fix, rerun: **max 3 cycles.** Before the 3rd attempt, load a structured-debugging skill if one is available. **After the 3rd failure: stop.** Write the failing command, the full error, the 3 fixes tried, a minimal repro and what a human must decide into your `STATE.md` section, message the lead (who records it in `docs/BLOCKERS.md`), and move to the next **independent** task. Never brute-force a 4th.
6. **Pass →** commit with `scripts/commit-green.sh`, using the task's `Verify:` lines. Then mark the task complete (the hook re-runs them), update your `STATE.md` section, and message the lead: "task <id> green; commit <sha>; files: <paths>".

### A task is done when its hook passes

Every task description carries one or more **`Verify:`** lines. The `TaskCompleted` hook runs them and **blocks completion (exit 2) if any fails or if there is none**:

```
Verify: vitest app/core/engine/status.test.ts
Verify: pytest tests/api/test_sync.py
Verify: playwright tests/e2e/offline-reload.spec.ts
Verify: make gate-p1
Verify: docs docs/CONTRACTS.md
```

Runners: `vitest`, `pytest`, `playwright` (repo-relative paths that exist; pytest node IDs and `file:line` allowed), `make <target>` (ci, lint, typecheck, test-unit, pack, completeness, test-api, openapi-check, release-check, gate-p0…gate-p10, gate-v3, gate-v3a…gate-v3d), and `docs <files>` (each file exists, isn't empty and has no TODO, FIXME or TBD). Arguments may not start with `-` or contain shell characters. A run with no tests counts as a failure.

## Tests

- **Tag every test that proves a matrix row** (`docs/TEST_PLAN.md`): **`[row N]`** in a TypeScript test or describe title (e.g. `test('[row 4] Lakshmi gets Near for …')`), **`row_N_`** in a Python test name (e.g. `test_row_14_duplicate_send_creates_one_record`). Gates map results to rows by these tags; **a row with no tagged test is red**, and so is a skipped one. Citi window items use `[citi <id>]` and `citi_<id>_`.
- Unit tests sit next to the code (`*.test.ts`, `test_*.py`). Acceptance tests from the PRD live in `tests/acceptance/` and `tests/e2e/`. API tests in `tests/api/`. Data tests in `tests/data/`.
- Expected values come from the PRD and the hand-worked personas, never from program output. Never mock the unit under test.
- Reviewer acceptance tests may stay red and uncommitted until the implementation lands. CI only runs what's committed.

## Timebox rule (ROADMAP §1.5)

At a phase's hard stop: start no new tasks in it; finish or revert the task in progress within 30 minutes; tag `pN-partial` and list every red row in `STATE.md`. Never `pN-green` with a red row. SHOULD and COULD rows still red are cut in the §15 order, with one line in DECISIONS. MUST rows still red go to Kaustav at once: fix-forward (owner plus a deadline no later than RC1) or descope by ADR. **A red gate never moves the demo, the deploy freeze or RC1. Scope moves; dates don't.** Agents never decide tiers, descopes, contract changes, anything in §1.1, or what goes in the deck.

## Orchestration (ROADMAP §1.6)

- One team per work block. Teammates aren't restored when a session resumes, so a new block respawns them from `docs/team/<role>.md`. **`docs/STATE.md` is the handover**: if it doesn't fully say where things stand, it's wrong.
- **Contracts first:** before any other teammate starts, `docs/CONTRACTS.md` is drafted (Fable contracts-drafter), then reviewed and committed. Screens build against a fixture pack until the real pack is green.
- **Messages carry facts and handoffs:** core-engine → app and reviewer ("engine interface X is in and passes its tests"); server → app ("endpoint X is live on the integration branch"); reviewer → owner (failing acceptance tests and review notes, each with its PRD ID); anyone → lead (contract changes, new dependencies, blockers). A teammate's message never counts as Kaustav's approval.
- **The lead never implements a teammate's task.** It coordinates, reviews, owns shared files and commits only the files it owns.
- Plan approval is automatic in agent teams, so it isn't a gate. The gates are the tests, the task hook and the reviewer.
- If usage limits bite, shut down in this order (respawn in reverse): core-tools' SHOULD/COULD tasks, then core-tools once the pack builds; the reviewer for off-demo-path work; server work off the demo path. **Never stop work on the 18 demo-path rows.**

## STATE.md discipline

Update your own section **after every green task and every gate**: current phase, task checkboxes, last green task, next action, open blockers, red rows at each hard stop. Humans record every phone check (who, which phone, pass or fail) in the phone-check table. Never edit someone else's section.
