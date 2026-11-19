# DECISIONS — append-only decision log

**Rules** (ROADMAP §0.2, §1.1, PRD header):
- Append only. Never edit or delete an entry. To change a decision, append a new ADR that supersedes the old one, and say so in both directions: the new ADR's "Supersedes" line, plus a one-line `Superseded by ADR-xxxx` note appended under the old one.
- One ADR for each dependency, each choice of one approach over another, each change from the Round 1 canvas (`docs/CANVAS.md`) and each tier change. One paragraph each.
- **Tier changes and descopes are Kaustav's calls** and need an ADR before the code changes. When a descope touches a judge answer, update ROADMAP §20 in the same commit.
- **Every dependency** gets a one-line reason in the [dependency log](#dependency-log) before it lands.
- Only the lead writes this file. Teammates message the lead with a proposed decision. A teammate's message never counts as Kaustav's approval.
- **Order of authority when sources disagree:** `docs/BRIEF.md` > `docs/PRD.md` > `docs/ROADMAP.md`. Record the conflict here and follow the higher file.

Status values: **Accepted** · **Accepted, pending** (the choice stands, but a named check settles one open detail, recorded here when it lands) · **Superseded**.

> **How these ADRs were written (16 Nov, §0).** The lead wrote ADR-0001–0011 directly from ROADMAP §6 (plus the sections each one cites), and ADR-0012–0013 from the §0 work. The `engineering:architecture` skill named in ROADMAP §0.4 isn't installed, so it wasn't used. Kaustav may run a skill review of these ADRs later if he installs it. `docs/TEST_PLAN.md` was likewise written without `engineering:testing-strategy`.

---

## ADR-0001 — App: React + TypeScript installable web app (PWA) built with Vite; MIT licence; open source at submission

Status: Accepted · Date: 2026-11-16 · Source: ROADMAP §0.1, §6 (App, Escape hatch), §3.2; PRD §7 Openness · **Changes the canvas**

The canvas promised a Flutter Android app on SQLite. We build a React + TypeScript installable web app (PWA) with Vite instead. Judges and teachers can open it from a link with nothing to install, it adds to the home screen and runs fully offline, React is the frontend on Citi's evaluation matrix, one codebase serves both the student and teacher views, and it's small enough for a 2 GB phone and fast to build in four days. Rejected: **Flutter** (heavier, needs an Android build that judges must install) and **React Native** (native build friction). The escape hatch is a **Capacitor** wrapper producing an Android installer, used only if P0's device check finds the phone browser's storage or audio unreliable; the judge answer calls it "a two-hour step if needed" (ROADMAP §20). The code is **MIT-licensed from the first commit**, and the repo goes **public with the PoC submission**, because Citi's brief requires an open-source architecture (BRIEF C6). It stays private until then.

## ADR-0002 — Eligibility: our own data-driven rules engine on the phone; the LLM explains, the rules decide

Status: Accepted · Date: 2026-11-16 · Source: ROADMAP §6 (Eligibility), §9, §11; PRD §2.2, ENG-1–6

Eligibility, gaps, timing and ranking come from a deterministic rules engine in `app/core/`. It runs on the phone, works offline and is driven entirely by the data pack (conditions with source quotes, fix types and timing). The LLM never decides eligibility. It only drafts explanations at build time and answers questions online, and when an answer contradicts the engine, the engine wins and the app says so (AI-2). We chose this because a rules engine is deterministic (the same profile always gives the same result, ENG-4), explainable (every condition shows its official quote, ENG-5), works without a network, and **can't invent a scheme or promise one a student doesn't qualify for**, which keeps the canvas line "The LLM understands; the rules decide." Rejected: **LLM-decided eligibility**, which can be wrong and needs a network.

## ADR-0003 — Interest: picture cards mapped straight to official trade and branch names; they only rank matches

Status: Accepted · Date: 2026-11-16 · Source: ROADMAP §6 (Interest), §3.2; PRD INT-4 · **Changes the canvas**

The canvas promised an on-phone TensorFlow Lite classifier under 5 MB, distilled from a cloud model. v2 replaced it with a RIASEC scorer, whose mapping to Indian trades had no source. We now use **interest cards**: pictures of kinds of work (wiring, machines, computers, nursing, teaching, a shop, farming), each mapped directly to the trade and branch names in the official opportunity data. Cards **only reorder** matches and never change a status (row 31). This is honest: there's no invented mapping and no training data, and a student can see why an item moved up. Rejected: **the TFLite classifier** (we have no training data to build one honestly) and **the RIASEC scorer** (unsourced mapping). Judge answer (ROADMAP §20): a learned model comes once real usage data exists. INT-4 is SHOULD, number 7 in the cut order (§15).

## ADR-0004 — Voice out: synthesised speech through a three-tier chain; the P0 device check picks the leading tier

Status: Accepted, pending (the leading tier is set by the P0 device check, Mon 16 Nov 13:00) · Date: 2026-11-16 · Source: ROADMAP §6 (Voice out), §10; PRD VOI-1–4, Q4 · **Changes the canvas**

The canvas promised pre-recorded audio prompts and Bhashini text-to-speech. We use **synthesised speech** for every prompt and result, through a chain that never blocks a screen for more than 1.5 s (row 19): **(1)** the phone's own text-to-speech, offline, where the phone has a voice for the chosen language; **(2)** audio pre-rendered at build time by an open-source text-to-speech model, whose licence and quality are checked first, for fixed prompts and explanations; **(3)** text plus pictures, always on screen. Server speech for Ask replies is COULD. **Whole sentences only, never stitched** (VOI-3). Sentences with numbers, names or dates go through device speech, or are pre-rendered without the number, which is then shown on screen. Only two real human voices exist: the student's own name (PRO-3) and the alumni voice note (ALU-1). Neither is ever synthesised or presented as a person. We chose this because there's no recording session on the critical path and it works offline. Rejected: **studio-recorded prompts** (they need speakers and a day we don't have) and **stitched phrases** (they sound wrong). **Pending:** the P0 device check (test phone, a second phone, a laptop's Chrome) decides which tier leads. If all three speak English and Hindi offline, tier 1 leads. If any can't, pre-rendering English and Hindi fixed prompts becomes MUST work on Tuesday. The result is appended here as an update.

*Date superseded by ADR-0014: the P0 device check is now Wed 18 Nov, by 21:00. The decision stands.*

**Device check result (Thu 19 Nov evening, Kaustav's Android phone, live URL; his phone-check table row to follow).** Speaks on a screen change without a fresh tap: **yes**. Speech recognition, Hindi and English: **yes**. Hindi speech offline: **no** ("Hindi not downloaded"). **Leading tier:** (1) device speech for English; for Hindi, device speech only where the phone has the Hindi voice installed. Offline Hindi on a phone without it falls to (2), and since no pre-rendered audio is built yet (core-tools gap), in practice to (3) text plus pictures. Row 19's chain already does this within 1.5 s. **Follow-ups:** install the Hindi offline voice on the demo phone before the demo (an Android setting, not app code), and decide whether to pre-render Hindi clips (tier 2) before RC1. The mic stays online-only per P6; no server speech-to-text fallback is needed on this phone.

## ADR-0005 — Privacy: sensitive fields and sensitive-flagged results stay on the phone without consent; default sync is counts and flags

Status: Accepted · Date: 2026-11-16 · Source: ROADMAP §6 (Privacy), §12; PRD §4, PRO-2, SYN-2, FAM-2, FAM-3, DAT-2, AI-2

Eligibility runs on the phone, so sensitive data never needs to leave it. **Sensitive fields** are our own policy, stricter than the DPDP Act 2023, which has no "sensitive" category: caste category, family income, disability, religion or minority status, and documents held. **By default an identified sync request carries only** a pseudonymous profile ID, first name, class code, stage reached, counts by status, the total "I applied" count, the stuck flag and the last-active time. **No opportunity ID is included**, because knowing that a student matched "post-matric scholarship for SC students" reveals their category. Per-opportunity results, gaps and "I applied" sync only with the family-step consent (FAM-3). The basic level covers unflagged opportunities, and a **sensitive-flagged** opportunity (DAT-2, flagged automatically by the build) syncs only at the full level. On the phone, everything except the profile-picker data is encrypted as one block with a PIN-derived key, decrypted once at unlock (PRO-2). Ask requests are anonymous (AI-2). This fixes v2, which encrypted results on the phone and then synced them by default. The guard is row 15, which inspects every identified request body. Rejected: **syncing full profiles or full results**. Threat model, stated honestly: this stops a sibling, not a forensic attacker.

## ADR-0006 — Languages: English and Hindi primary and reviewed; regional languages as on-demand machine-translated packs; Telugu the PoC sample

Status: Accepted (the team's decision of 16 Nov) · Date: 2026-11-16 · Source: ROADMAP §2, §6 (Languages), §10; PRD §3 Language policy, LNG-1–4, AI-1 · **Changes the canvas**

**English and Hindi** are the primary, first-class languages for the UI, the interview and the voice assistant, for pan-India scale and so any judge can evaluate the app. Both ship complete and reviewed (LNG-2). If the Hindi review misses Wed 18 Nov 12:00, Hindi ships labelled "machine-translated, not yet reviewed" by a further ADR. **Regional languages are on-demand language packs**: `tools/draft-translations` generates one for any language code with no code change (LNG-4, top SHOULD, cut last), labelled unreviewed until a fluent speaker reviews it. **Telugu (`te`) is the one sample pack**, matching the Guntur sample district. Official source quotes are never translated (ENG-5). **The costs, stated honestly:** most rural Guntur students and parents speak Telugu first, so until the Telugu pack is ready the pilot users aren't served in their own language, and **the canvas's "offline Telugu interview" now depends on LNG-4 and is at risk**. Rejected: **Telugu-first** (v3).

*Date superseded by ADR-0014: the Hindi review deadline is now Fri 20 Nov, 12:00. The decision stands.*

## ADR-0007 — Hosting: app on Vercel or Netlify; API on Render, always-on for November or kept awake through Mon 23 Nov

Status: Accepted, pending (provider picked at P0 deploy, Mon 16 Nov 11:00–13:00) · Date: 2026-11-16 · Source: ROADMAP §6 (Hosting), §3.3, §21

The static app goes on **Vercel or Netlify**. The FastAPI backend goes on **Render**, with an **always-on plan for November**, or keep-alive pings through **Mon 23 Nov** because Citi may review after the demo. A free tier sleeps and takes up to a minute to wake, which would break a judge's first request. The core student flow needs no server at all. Budget is near zero, and this is the only spend ROADMAP §3.3 calls worth making. **No deploys to the demo URL after the Thu 19 Nov 18:00 freeze** (§1.1). A PreToolUse hook blocks deploy commands and pushes to `main` after that time (ADR-0013). **Pending:** Vercel or Netlify, and Render always-on or keep-alive, recorded here when chosen at P0.

*Dates superseded by ADR-0014: the provider is picked at P0 on Wed 18 Nov, the freeze is Sun 22 Nov 18:00, and keep-alive runs through Mon 23 Nov, extended to Mon 30 Nov if we advance. The decision stands.*

*Providers chosen 18 Nov: see ADR-0026.*

## ADR-0008 — Voice in: online only, through a swappable speech-recognition provider interface

Status: Accepted, pending (PoC provider set by the P0 device check) · Date: 2026-11-16 · Source: ROADMAP §6 (Voice in), §10; PRD VIN-1 · **Changes the canvas**

The canvas promised Bhashini speech-to-text online and offline voice notes transcribed at the next sync. In the PoC, **voice input is online only**. Online, a mic button lets a student ask the voice assistant a question in English or Hindi through a **speech-recognition provider behind an interface** (`app/providers/`). The PoC provider is whichever one recognises English and Hindi on the test phone, likely the browser's built-in recognition. The target is **Bhashini or an open Indic speech model**, one provider swap away. Offline, the mic is hidden and taps carry everything. **Sensitive interview questions are tap-only**, so spoken sensitive answers never reach a provider, and speech sent to a provider is disclosed on screen. If the test phone can't recognise a language, the mic becomes suggested-question buttons for that language, and that gap is recorded here and in the judge answers. We chose this because it gives the brief's voice input a working path in four days. Rejected: **waiting for a Bhashini key** (never applied for; it may arrive late). Judge answer: browser recognition is closed source and sits behind an interface for that reason (ROADMAP §20). Offline voice notes are horizon 2.

## ADR-0009 — Timing: five timing states from official dates only; last cycle labelled as last cycle; an injected clock on the phone and the server from P1

Status: Accepted · Date: 2026-11-16 · Source: ROADMAP §6 (Timing), §9; PRD TIM-1–3, DAT-3, DEM-1

On 20 Nov many application windows will be closed, so the engine knows **Open now, Closing soon (within 14 days), Rolling, Opens later, Closed this cycle**, computed only from official dates (each with a source URL and quote) and the app clock. Any Eligible or Near opportunity that isn't open shows **Prepare now**: the documents and steps to finish before the window opens (TIM-3). When the next cycle isn't announced, the app says when **last cycle** opened, labelled as last year, and never predicts an exact date (TIM-2). The pack build fails on any date without a source. **The engine never reads the system time.** It is given "now" through an **injected clock**, on the phone and on the server, from P1. That makes demo mode deterministic (fixed at Fri 20 Nov 2026, 11:00 IST) and the persona tests exact. A lint rule bans `Date.now()` and `new Date()` with no arguments in `app/core/` (ADR-0013). Rejected: **ignoring dates** (closed windows break the core story on stage) and **predicting dates** (unsourced, which breaks §1.1).

*Date superseded by ADR-0014: the demo clock is fixed at Mon 23 Nov 2026, 11:00 IST. The decision stands.*

## ADR-0010 — Teacher sign-in: OAuth2 password flow with signed access tokens, recorded as a PoC shortcut

Status: Accepted (PoC shortcut) · Date: 2026-11-16 · Source: ROADMAP §6 (Teacher sign-in), §13, §20; PRD TCH-1

For the PoC, teachers sign in with the **OAuth2 resource-owner password flow** and signed access tokens, documented in the OpenAPI spec. It's fast and dependable in a live demo. **This is a shortcut, not best practice:** RFC 9700 (OAuth 2.0 Security Best Current Practice, Jan 2025) says the password grant "MUST NOT be used". We never call it standards-compliant or best practice. **Production moves to authorization code with PKCE.** Rejected: **third-party sign-in redirects** (hours of work, fragile in a demo). Judge answer (ROADMAP §20): "Yes: the OAuth2 password flow with signed tokens, documented in our OpenAPI spec. It's a PoC shortcut … production moves to authorization code with PKCE."

## ADR-0011 — Build orchestration: one developer leading a Claude Code agent team in one shared checkout

Status: Accepted, pending (the Fable spawn check, Mon 16 Nov 09:00) · Date: 2026-11-16 · Source: ROADMAP §1.6, §6 (Build orchestration), §16; PRD §11.1

Kaustav is the only developer. His Claude Code session is the **lead** (Opus 5.5) and spawns **teammates** that work in parallel **in one shared checkout**. The agent-teams docs offer no isolated working copy for a teammate, so the controls are: **strict folder ownership** (CLAUDE.md); **no agent commits or pushes** (see Git below); a **task-completed hook** that runs each task's own tests before it can close, an **independent reviewer** teammate, and **contracts written first** (`docs/CONTRACTS.md`, drafted by a teammate, reviewed and committed by the lead before any other teammate starts). **Models:** Fable for the parts where a wrong answer is invisible and would sink our core claims: the contracts (contracts-drafter), the eligibility engine and timing, and the privacy boundary (core-engine). Opus 5.5 for the lead, core-tools, app, server and reviewer. Plan approval is automatic in agent teams, so it is **not** a quality gate. The gates are the tests, the hook and the reviewer. Spawn prompts live in `docs/team/` so each work block can respawn the team. **Git (Kaustav's decision, 16 Nov, replacing the prompt-based rule in ROADMAP v4.2 §1.6):** `git commit` and `git push` are **denied for every agent, the lead included, in every permission mode**, by deny rules in `.claude/settings.json` and by a PreToolUse hook that catches other spellings (`git -C … commit`, `sh -c 'git push'`). **Kaustav commits and pushes himself, in a separate terminal.** For each green task, the lead writes the exact `git add <explicit paths>` and `git commit -m "<conventional message>"` commands into its section of `STATE.md`, never `git add .` or `git add -A`. Kaustav runs them on the integration branch and merges to `main` at the slots once CI is green. Because no agent can commit or push, **the lead may run in auto mode**. In-process teammates run in the lead's mode, so their git attempts would otherwise not reach a prompt. Bypass mode stays disabled (§1.1). Rejected: **per-agent worktrees and branches** (teammates can't be isolated), **agents editing anywhere**, **merging without review**, and **lead-made commits approved prompt by prompt** (that breaks in auto mode, and approvals pile up on one person). **Pending:** at the 09:00 spawn, confirm that the agent panel shows Fable, that the teammate works in the same checkout, and that a `git commit --dry-run` from it is denied. If Fable is blocked, the teammate silently runs on the lead's model. The Fable work then runs on Opus, and an update here says so.

*Date superseded by ADR-0014: the Fable spawn check is now Wed 18 Nov, 17:00. The decision stands.*

*Git rule superseded by ADR-0017: agents now commit green tasks through `scripts/commit-green.sh`, and Kaustav merges `integration` into `main`. The rest of this decision stands.*

*Model note, 18 Nov: Kaustav reports that Fable wasn't available and core-engine ran on Opus. See ADR-0024.*

## ADR-0012 — Stack rows ROADMAP §6 lists without an ADR number: local data, backend, LLM

Status: Accepted · Date: 2026-11-16 · Source: ROADMAP §6 (Local data, Backend, LLM), §11; PRD AI-1–3

ROADMAP §6 settles three more layers without numbering them, so they're recorded here. **Local data:** IndexedDB through **Dexie**, with numbered migrations, and offline caching through a **service worker**, because that's reliable offline storage in Chrome on Android. Rejected: plain local storage (too small, no transactions). **Backend:** **FastAPI + PostgreSQL**, because OpenAPI docs come free (SYN-4) and the backend stays small and stateless. **LLM:** an **open-weight model through a hosted inference API**, chosen by a quick check of 2 models on 5 real questions each in English and Hindi, graded blind by human team members (AI-3, SHOULD). If time runs out, we use whichever works first and say so. This meets the open-source requirement with no GPU. Rejected: proprietary closed models. The model choice itself gets its own ADR when made (PRD Q5, by Tue 17 Nov 12:00).

*Date superseded by ADR-0014: the model choice is due Thu 19 Nov, 12:00. The decision stands.*

## ADR-0013 — Scaffold toolchain, gates, hooks and folder-ownership conventions (§0)

Status: Accepted (lead, §0; Kaustav to confirm at the first slot) · Date: 2026-11-16 · Source: ROADMAP §0.2, §1, §1.6, §7, §14; the user's §0 instructions

The §0 scaffold fixes the conventions every teammate builds against. **Toolchain:** Node 24 with npm and a committed `package-lock.json`; Python 3.12 managed by **uv** with a committed `uv.lock` and one root `pyproject.toml` (dependency groups `server`, `tools`, `dev`); **Vitest** for TypeScript unit, acceptance and data tests; **Playwright** for end-to-end tests, always against the production build served by `vite preview` and never the dev server (ROADMAP §14.1); **pytest** for the API and tooling; **ESLint** (typescript-eslint) plus `tsc --noEmit` and **ruff** for lint and type checks. Versions are pinned exactly, resolved on 15–16 Nov from releases published before 1 Nov 2026 to avoid brand-new packages. **Boundary rules are enforced by lint** (ROADMAP §7). Screens may not import a concrete provider (`app/providers/<name>/impl/`), storage, the server or tools. `app/core/` may not import React, screens, providers, demo or storage, may not read the system clock (TIM-1, DEM-1) and may not call `Math.random` (ENG-4). **Row tags:** every test that proves a matrix row names it in its title, `[row N]` in TypeScript and `row_N_` in Python test names, so `scripts/rows.mjs` can map results to rows. **Gates:** `make ci` runs the §14.3 stages in order and prints a loud `SKIP` for a stage whose entry point isn't built yet. `make gate-pN` runs every suite and fails unless each row the phase requires has at least one test and every test tagged with it passes. Skipped tests count as red, so a gate can never pass on missing tests. `make release-check` is `make ci` plus row 21 and `tools/release_check`. **Hooks:** a `TaskCompleted` hook runs the task's `Verify:` lines (a fixed list of runners, arguments passed without a shell, paths checked) and blocks completion with exit code 2 on failure or if there is no `Verify:` line. A `PreToolUse` Bash hook blocks, in every mode, `git commit` and `git push` however they're spelled, deleting test files, and (after the Thu 19 Nov 18:00 IST freeze) deploy commands. **Git:** the integration branch is named `integration`. No agent commits or pushes (ADR-0011). The lead writes explicit-path commit commands into `STATE.md` for Kaustav. `git add .`, `-A`, `--all`, `-u` and `git commit -a` are banned in CLAUDE.md and denied in `.claude/settings.json`, and so are working-tree-destroying commands (`git reset --hard`, `git checkout -- …`, `git restore`, `git clean`, `git stash`), because in one shared checkout they would wipe other teammates' uncommitted work. **Ownership additions to ROADMAP §7:** `tests/acceptance/`, `tests/fixtures/` and `docs/reviews/` (reviewer), `tests/data/personas/` (core-engine), `tests/data/pack/` (core-tools), and `tests/tooling/` and `scripts/` (lead), all listed in CLAUDE.md.

*Dates and guard rules updated by ADR-0014 and ADR-0016: the freeze is Sun 22 Nov 18:00, and the hook also covers path-prefixed commands, deploy-hook URLs and the GitHub and Vercel MCP tools. The conventions stand.*

## ADR-0014 — Citi's Round 2 schedule replaces our assumed dates; the plan is re-based from the real state on 18 Nov

Status: Accepted · Date: 2026-11-18 · Source: BRIEF §1–§5; ROADMAP v5 header, §15, §18; PRD v2.3; Kaustav's instruction of 18 Nov · **Supersedes the dates, and only the dates, in ADR-0004, 0006, 0007, 0009, 0011, 0012 and 0013**

ROADMAP v4.2 assumed a PoC window of 16–18 Nov, demos on Fri 20 Nov and a prototype week of 23–29 Nov. Citi's Round 2 email says otherwise: build 16–22 Nov, virtual mentorship 16–18 Nov, presentation Mon 23 Nov 11:00–14:00, results Mon 23 Nov 20:00, Round 3 prototype 24–29 Nov, finale Mon 30 Nov 12:00–16:00 in person. BRIEF outranks the other files, so we follow it. `STATE.md` on Wed 18 Nov shows the §0 lead work written but uncommitted, the contracts not started and no phase begun, so the plan restarts from today: §0 resumes Wed 17:00, **RC1 Fri 20 Nov 20:00**, field sessions Sat 21 – Sun 22, **deploy freeze Sun 22 Nov 18:00**, deck rehearsals Sun evening. That gives 51 hours from §0 to RC1, against 59 in v4.2. Every phase keeps its hard stop and gate. Tiers, MUST rows and the cut order are unchanged, and the extra calendar days go to field testing and the deck, not to scope. The old dates are recorded as replaced, not as missed hard stops. **The demo clock moves to Mon 23 Nov 2026, 11:00 IST** (DEM-1, TIM-1), because personas and the timing list must be worked out for the real day; this changes DEM-1's date, not its tier. Keep-alive runs through Mon 23 Nov and through Mon 30 Nov if we advance. Rejected: **keeping RC1 on Wed 18** (nothing is built) and **using Sat–Sun as extra build days** (Kaustav's instruction: no scope growth; it would also remove the field and deck time).

## ADR-0015 — The deck is a primary deliverable; the demo is a segment inside section 6; a named backup presents if Kaustav can't

Status: Accepted, pending (Kaustav confirms the backup presenter by Wed 18 Nov 22:00; Citi confirms the slot and whether a non-lead may present) · Date: 2026-11-18 · Source: BRIEF §1, §2, §4; ROADMAP §19; PRD Q1, Q13; Kaustav's instruction of 18 Nov · Supersedes ROADMAP v3's "the demo video is a main deliverable" framing

Citi gives each project 10 minutes plus 5 minutes of Q&A in an 8-section template. **BRIEF conflict recorded:** the email and schedule say "virtual demo" and "POC Demos", while the template says the demo is optional in Round 2 and mandatory in Round 3. We follow the template because it is the specific instruction for the session, and PRD Q1 asks Citi whether a live demo is allowed inside the 10 minutes. So the deck gets its own track: Isha and Rishi draft it Wed–Thu from `metrics/`, finish it Fri–Sat, and refresh only field numbers on Sunday. The demo is a 2–3 minute segment in section 6, with a recorded video as the baseline. Kaustav has a university exam on Mon 23 Nov, 10:00–13:00, and has asked for a slot after 13:30. **Isha Ukey is the proposed backup presenter, with Rishi Vivek Choudhary second**, using the recorded video and a one-page Q&A sheet drawn from ROADMAP §20, rehearsed on Sun 22 Nov. Kaustav remains the only contact for Citi and the mentor, Vel Iyappan Punamalai, as Citi asks. Rejected: **a live demo as the default** (permission unknown, and impossible for the backup) and **no backup** (a clash inside Citi's window would leave the team without a presenter).

## ADR-0016 — Audit of the §0 work: guard hook hardened, private screenshots kept out of git, documents aligned with what exists

Status: Accepted, pending (Kaustav adds the one-line lint rule, BLOCKERS B-005) · Date: 2026-11-18 · Source: the lead's audit of 18 Nov; ADR-0011, ADR-0013; ROADMAP §1.1, §22

Probing the guard hook showed real gaps, each now covered by a test written first: `git` reached by path, backslash or quotes; deploys through a path-prefixed CLI or a deploy-hook URL; and MCP tools, which never passed through the Bash-only hook. The hook now runs for the GitHub and Vercel MCP tools too, blocks repo-writing GitHub tools at all times, blocks live-changing Vercel tools from the freeze, and no longer stops harmless reads such as `cat vercel.json` after it. `docs/source/citi-r2/` is gitignored because the screenshots show personal phone numbers and a staff email address. A new lint rule bans `Date()` in `app/core/`; the ECC config-protection hook stops agents editing lint config, so Kaustav applies that line himself and its test stays red until then. ROADMAP wording that said the lead commits now matches ADR-0011, tool paths match the Python modules CLAUDE.md names, and ROADMAP §22 lists skills that are installed instead of ones that aren't. No dependency was added. Rejected: **disabling config protection for this repo** (Kaustav chose to make the edit himself).

*Pending item closed on 18 Nov: the `Date()` lint rule is in `eslint.config.js` (B-005).*

## ADR-0017 — Agents commit green tasks through `scripts/commit-green.sh`; Kaustav merges to `main`

Status: Accepted · Date: 2026-11-18 · Source: Kaustav's instruction of 18 Nov; ROADMAP §1.6; CLAUDE.md · **Supersedes the git rule in ADR-0011** ("Kaustav commits and pushes himself") and the matching hook behaviour in ADR-0013

Kaustav running every commit is a bottleneck in a 51-hour build. Agents now commit after every green task through one script, which refuses `main` and any branch but `integration`; takes only explicit paths the caller owns in the committed `CLAUDE.md` table; verifies `HEAD` plus exactly those paths in a throwaway checkout, running the task's tests, lint and typecheck; commits only if all pass; and pushes `origin integration` without forcing. The clean checkout means a teammate's half-written file can neither fail a commit nor enter it, and a lock stops two commits overlapping. Raw `git commit`, `git push`, force-push and any push to `main` stay blocked in `guard-bash.mjs`, which lets through only a single plain call of the script. **Kaustav merges `integration` into `main` at 13:00, 18:00 and 22:00 once CI is green**, and still makes the §0 bootstrap commits and commits the files with no agent owner. **Known limit:** `--role` is declared by the caller, and the guard can't stop an agent that edits the script or runs git from another program. The controls are the spawn prompts, the Task-Role trailer, the reviewer, CI and Kaustav's merge gate. Rejected: **keeping human-run commits** (too slow), **letting agents use raw git** (no ownership or test check), and **running checks in the shared checkout** (other teammates' unfinished files would cause false failures).

*Merge rule superseded by ADR-0018: the lead merges to `main` through `scripts/merge-green.sh`. The commit rule stands.*

## ADR-0018 — The lead merges to `main` through `scripts/merge-green.sh`

Status: Accepted · Date: 2026-11-18 · Source: Kaustav's instruction of 18 Nov; ROADMAP §1.6 · **Supersedes the merge rule in ADR-0017**

Merging by hand at every slot would stall an autonomous run, so one script now pushes `origin/integration` to `main`. It acts only if (a) the latest `ci` run on `integration` completed successfully on exactly the commit being merged and (b) a phase gate passed on a commit `main` doesn't contain yet. `--gate pN` runs `make gate-pN` in a clean checkout of that commit and records the pass in `.git/gate-passes.log`, so teammates' unfinished files can't change the result, and a gate run in the shared checkout doesn't count. **p9 doesn't count, because it passes when there are no Citi tests.** The push is fast-forward only. `guard-bash.mjs` keeps raw pushes to `main` blocked and refuses the script for any call that identifies itself as a subagent or teammate. **Known limits:** the ledger is a local file, and the hook can only recognise a teammate if Claude Code names one in its input; GitHub branch protection is still off (B-002). A gate proves the machine rows only: phone checks and the `pN-green` tag still follow ROADMAP §1.3. Rejected: **merging on CI alone** (CI passes with nothing built) and **trusting gates run in the shared checkout**.

## ADR-0019 — A research teammate drafts the data; people still verify it

Status: Accepted · Date: 2026-11-18 · Source: Kaustav's instruction of 18 Nov; ROADMAP §1.1, §8; PRD DAT-1

The data-sheet template and opportunity research move from Kaustav and the data team's first pass to a new Opus teammate, `research`, which owns `tools/verify_quotes/` and `data/drafts/`. The tool fetches each official source and proves the quoted sentence is on it word for word. **This doesn't replace double-entry verification.** DAT-1 requires two checkers' initials, and §1.1 says agent output never counts as a human check, so `research` always leaves initials blank, and Rishi and Isha check each row before it enters `data/sheets/`. Without their initials `tools/build_pack` drops the row. Rejected: **letting the teammate write `data/sheets/` or supply initials** (it would break DAT-1 and could put a wrong rule in front of a student).

## ADR-0020 — Vault cryptography and pack value types

Status: Accepted, pending (a person times unlock on the test phone in P2) · Date: 2026-11-18 · Source: core-engine's proposal; CONTRACTS §1.9, §3.2; PRD PRO-2, FAM-2; ROADMAP §12

The profile vault uses **PBKDF2-HMAC-SHA-256 through Web Crypto, 250,000 iterations and a 16-byte random salt per profile**, then **AES-256-GCM** with a non-extractable key, a fresh 12-byte IV per seal, and the profile ID and record kind as additional authenticated data. Web Crypto offers no memory-hard password function, and Argon2 or scrypt would add a dependency and WASM to a 200 KB app. OWASP's PBKDF2-SHA-256 figure is 600,000 iterations; we start lower because a ₹7,000 phone must still unlock quickly, and the count is stored per block so it can rise if the phone check shows headroom. **A 4-digit PIN has 10,000 values, so anyone who copies the storage can brute-force it at any iteration count.** This stops a sibling, not a forensic attacker, and must never be described as stronger. The same change fixes one JSON form for pack values, closing a contract gap, so the engine doesn't accept raw CSV forms, and adds `consentGrantor` so the phone enforces who may grant consent. Rejected: **Argon2 or scrypt through WASM** (size and delivery cost on the critical path) and **tolerating both CSV and JSON forms in the engine** (two ways to read a rule invite silent errors).

## ADR-0021 — API tests use an embedded PostgreSQL; `/health` works before a pack exists

Status: Accepted · Date: 2026-11-18 · Source: server's request; ADR-0012; CONTRACTS §6.3

API tests must exercise real PostgreSQL (the unit under test is never mocked), but this machine has no PostgreSQL, working Docker or root access for agents. `pixeltable-pgserver`, a dev-only package from the Pixeltable project, starts a real PostgreSQL 16 for `tests/api/`, including in `scripts/commit-green.sh` checkouts, and `TEST_DATABASE_URL` can override it. It never ships in the server. `/health` returns `pack_id` and `pack_hash` as `null` until a data pack is deployed, so P0 can deploy without inventing values. Rejected: **a CI-only PostgreSQL service** (teammates couldn't run database tests locally) and **SQLite in tests** (it wouldn't prove PostgreSQL behaviour).

## ADR-0022 — Pack index, file shapes, district names and pictures

Status: Accepted · Date: 2026-11-18 · Source: app's contract gaps; CONTRACTS §2.2.7, §3, §4; PRD INT-1, LNG-1, LNG-3

Four shapes that app, reviewer and core-tools must share are now fixed. `data/packs/index.json` lists every data and language pack and carries each language's spoken name, so the first-run picker can speak a pack it hasn't downloaded. Pack files use named top-level arrays. A district's display name is the language key `district.<district>.name`, so a new district needs no code. `picture_id` points to an app-owned SVG; the pack build fails on an unknown ID, and the app still has a safe fallback. Rejected: **hard-coding district names** (breaks LNG-1) and **silently accepting unknown pictures at build time** (the error would reach a student's screen).

*Clarified on 18 Nov: fixture builds keep the ADR-0022 picture check, using `tests/fixtures/pictures/`.*

## ADR-0023 — Gaps are listed only for Near results

Status: Accepted · Date: 2026-11-18 · Source: core-engine's contract question; CONTRACTS §1.5; PRD ENG-1, ENG-3

A gap tells a student what step to take next. On a Not eligible result that would mislead: a student ruled out by something that can't change, or by more than two fixable failures, shouldn't be told one fix brings them closer. So `gaps` is filled only for `near`, and hand-worked personas follow the same rule. Rejected: **listing gaps on every failed opportunity** (it implies a route that doesn't exist).

## ADR-0024 — Model plan under the usage limit

Status: Accepted · Date: 2026-11-18 · Source: Kaustav's instruction of 18 Nov; BLOCKERS B-009 · **Supersedes the model assignments in ADR-0011 and ROADMAP §1.6**

Usage is the constraint. The lead runs on Opus 5.5 at medium effort and compacts after every phase. app, server, core-tools and reviewer run on Sonnet 5.5 at high effort, and research at medium. Haiku is only for mechanical subagent jobs such as link checks and formatting. **At most three teammates run at once:** app, server and core-tools first, then reviewer and research as one goes idle. core-engine stays shut down and is respawned on Opus only for `app/core/` fixes. The lead reviews `app/core/` and privacy changes itself, replacing the separate Fable RC1 review, so that review is less independent than planned. **On Fable:** Fable was requested when core-engine and the contracts-drafter were spawned, but Kaustav reports it was unavailable and that core-engine ran on Opus. The lead couldn't see the agent panel. The contracts-drafter's session reported Fable 5.2 but couldn't confirm it, so neither piece of work should be described as Fable-built. Rejected: **keeping five Opus or Fable teammates running** (it exhausted a usage window in about 21 minutes).

*Slot note, 18 Nov: Kaustav put research in server's slot for tonight, so app, research and core-tools run first and server waits. Reason: the Thu 10:00 and 16:00 data deadlines.*

## ADR-0025 — PDF quote checks may ignore spacing, and must say so

Status: Accepted · Date: 2026-11-18 · Source: research's handover; `tools/verify_quotes`; PRD ENG-5, DAT-1

Official PDFs exported from Word often extract with broken spacing, such as "school s", so an exact match would reject genuine quotes. For PDF sources only, `tools/verify_quotes` may compare text with all whitespace ignored; words, case and punctuation must still match, and HTML stays strict. Because this is weaker than a word-for-word match, each such result must be marked in `data/drafts/verification.json` so Rishi and Isha check that quote against the PDF by eye. The quote shown to students stays the official wording. Rejected: **fuzzy matching** (it could pass altered words) and **rejecting these PDFs** (most scholarship rules would have no usable source).

## ADR-0026 — Hosting: Vercel, and Render's free plan with keep-alive

Status: Accepted · Date: 2026-11-18 · Source: Kaustav's decision of 18 Nov; ADR-0007; BLOCKERS B-008

The app goes on Vercel. The API stays on Render's free plan, as Kaustav decided. A scheduled GitHub workflow pings `/health` every 10 minutes through Mon 23 Nov, so the service shouldn't sleep before a judge's first request. **Limits:** GitHub runs scheduled workflows only from the default branch, so pings start after the first merge to `main`, and GitHub can delay scheduled runs. If we advance, the end date moves to Mon 30 Nov. Rejected: **an always-on Render plan** (it costs money, and the core student flow needs no server).

## ADR-0027 — Translated "where to go" key and the `release.json` shape

Status: Accepted · Date: 2026-11-18 · Source: app's and core-tools' contract gaps; CONTRACTS §3.1, §4.4; LNG-1

"Where to go" is text a student must understand, but CONTRACTS had no language key for it, so it showed in English everywhere. `opp.<id>.where` now carries it, with `where_text_en` as the English source. `release.json` now has a stated shape, matching the fixture that `tools/release_check` already reads. Rejected: **leaving the sentence in English** (it breaks LNG-1 for students who chose another language).

## ADR-0028 — Two-person row check waived for the PoC: automated quote check plus lead approval

Status: Accepted · Date: 2026-11-19 · Source: Kaustav's decision at the P1 hard stop, Thu 19 Nov 15:00 IST; DAT-1; ADR-0025; `data/drafts/CHECK_FIRST.md`

At P1's hard stop `data/sheets/` was empty, so no real pack existed. Kaustav waived the two-person check (DAT-1, GUIDE.md "initials are for people only") for this hackathon PoC. Drafted rows enter `data/sheets/` with **`checker_1_initials = auto-vq`** (the row's quote was found on its official source by `tools.verify_quotes`, rerun on Thu 19 Nov: 157 of 157 quotes, 142 exact and 15 spacing-insensitive) and **`checker_2_initials = kc-adr0028`** (Kaustav's approval as lead, under this ADR, **without a row-by-row reading**). These two values are not people's initials and must never be presented as such. The lead's session wrote `data/sheets/` at Kaustav's direction, from `data/drafts/batch1` and `batch2` only, with these edits so the build passes, none of which adds data: **AP ECET is held** (no document was drafted for it, and the builder refuses a verified opportunity with none); **document IDs are split** where the sources name different issuers (`doc_income_certificate_parent`, `doc_income_certificate_parent_guardian`, `doc_income_certificate_eapcet`, `doc_caste_certificate_nmmss`), rather than one wording overriding another source; and `cond_post_matric_stage`'s fix step says "Class Eleven" for the source's "Class XI", because digits can't be spoken whole.

**Still true:** `verify_quotes` proves the words are on the page, **not** that a quote supports the rule modelled from it. The judgment items in `CHECK_FIRST.md` (EAPCET "reserved category", NMMSS selection test and amount, the AICTE corrigendum, local status, the two-children readings) and its 15 spacing-insensitive quotes remain unchecked by a person; Kaustav sanity-checks them before demo day. The persona tabs are exported empty: expected results must be hand-worked (§1.1), so rows 4 and 9 stay proven on fixture personas only. **Consequences:** the deck, README and video must not say the data was checked by two people; they may say "every quote machine-checked against its official source". Also found: `make gate-p1`'s build-pack stage passed with no sheets, because `tools.build_pack` exits 0 when nothing is exported; the P1 gate counts only once a real pack is built. Rejected: **waiting for Rishi and Isha until Thu 22:00** (Kaustav's call, to close P1 now) and **filling persona expectations from the engine** (forbidden, §1.1).

**Addendum, Thu 19 Nov ~15:25 IST (Kaustav's follow-up).** (1) **Personas:** the lead's session worked out 4 fictional personas by hand (`worked_by_initials = agent-adr0028`): the PRD §3.1 demo students Lakshmi and Ravi (`is_demo = yes`), plus Sravani and Prakash. Every expected status, timing state and gap comes from the sheet's rows and CONTRACTS §1.4–1.6 on the demo clock, with the reasoning in each `working_note`, **never from engine output**. All 36 matched the engine on the first run. Limit: the same agent drafted the rules, so these tests show the engine applies the sheet as written, **not** that the sheet reads its sources correctly. That needs a person. (2) **`strings.csv`** is the app's `strings-needed.csv` (77 keys) plus `ui.language_name`, `ask.engine_wins` and `ask.saved_answer` from the reviewer's fixture. The English copy is unreviewed. `lang-hi-v1` builds with **no Hindi text** (only a stub translator exists), and English items are labelled `machine_translated`. (3) **Gate hole fixed:** `scripts/rows-lib.mjs` records a Vitest file that fails with no failed test, a pytest collection error and a Playwright load error as a crashed suite, and any crashed suite fails every gate (`tests/tooling/rows-lib.test.ts`). `make gate-p1` then passed with the real pack and its personas.

---

## ADR-0029 — Built packs are committed; the pack build freezes `release.json`; Vercel serves them

Status: Accepted · Date: 2026-11-19 · Source: Kaustav's decisions of Thu 19 Nov evening; ADR-0026, ADR-0027; B-008

**Problem.** The live Vercel app showed "The app could not load its content". `data/packs/` had never been committed, so Vercel's clone had no packs; `vite.config.ts` skipped the copy silently; and the catch-all rewrite in `vercel.json` answered `/packs/index.json` with `index.html`. **Decision.** (1) The built packs under `data/packs/` are committed, as the frozen release: demo mode and `tools/release_check` already refuse packs that differ from `release.json`, and Vercel's build stays Node-only. (2) `tools/build_pack` writes `data/packs/release.json` on every build, in the ADR-0027 shape plus `app_version` (from `package.json`). Kaustav approved the lead making this change in core-tools' folder without respawning core-tools; the lead commits it under `--role core-tools`. (3) `vite build` fails if the pack folder has no `index.json` or `release.json`. (4) The rewrite excludes `/packs/`, `/assets/` and `/sw.js`, so a missing file is a 404, not HTML. (5) `scripts/smoke-live.mjs` (`make smoke-live APP_URL=…`, and inside `gate-p0`) checks the deployed shell, worker, packs, hashes against `release.json`, and the 404. **Reviews (row 20, AI-1).** Kaustav signed English as reviewed (`KC`, 2026-11-19) for all 283 items in `data/sheets/review_en.csv`; the lead's session wrote the file at his instruction and **he commits it himself** (`data/sheets/` has no agent owner), which is his signature. Any later change to an English sentence clears its review through `source_hash`. Hindi: Kaustav is the named reviewer, due Fri 12:00; `lang-hi-v1` stays `machine_translated` until he signs. **Limits:** committed packs can drift from the sheets; a rebuild-and-diff CI check is the follow-up. `app_version` is `0.0.0` until `package.json` is bumped for a release. Rejected: **running `build_pack` on Vercel** (adds uv and Python to Vercel's build, and the release would no longer be a reviewed, committed artifact).

## Dependency log

One line per dependency: why it's here, and the ADR it serves. Exact versions live in `package-lock.json` and `uv.lock`. Add the line **before** adding the dependency (§1.1).

| Dependency | Group | Reason | ADR |
|---|---|---|---|
| `react`, `react-dom` | app runtime | The app's UI library; React is on Citi's evaluation matrix | 0001 |
| `dexie` | app runtime | IndexedDB wrapper with transactions and numbered migrations for profiles, the outbox and checklist ticks | 0012 |
| `vite`, `@vitejs/plugin-react` | app build | Builds and serves the production PWA bundle (`vite build` + `vite preview`, which e2e runs against) | 0001, 0013 |
| `typescript`, `@types/react`, `@types/react-dom`, `@types/node` | dev | Typed modules (§1 loop) and `tsc --noEmit` in the CI lint stage | 0013 |
| `vitest`, `@vitest/coverage-v8` | dev | Unit, acceptance and data test runner; coverage for the P1 gate (engine coverage ≥ 90%) | 0013 |
| `@playwright/test` | dev | End-to-end tests on a phone-sized screen with the network off, against the production build (§14.1) | 0013 |
| `eslint`, `@eslint/js`, `typescript-eslint` | dev | Lint stage; enforces the screens/core/providers boundary rule of ROADMAP §7 | 0013 |
| `fastapi` | server | The backend framework; publishes OpenAPI docs (SYN-4) | 0012 |
| `uvicorn` | server | ASGI server to run FastAPI locally and on Render | 0012, 0007 |
| `psycopg[binary,pool]` | server | PostgreSQL driver and connection pool for sync, classes and the Ask switch | 0012 |
| `pyjwt` | server | Signed teacher access tokens | 0010 |
| `argon2-cffi` | server | Hashes teacher, demo and admin passwords | 0010 |
| `python-multipart` | server | FastAPI needs it to parse the form-encoded token request | 0010 |
| `httpx` (runtime) | server | Calls the hosted LLM for Ask; it is also a dev dependency | 0012 |
| `pixeltable-pgserver` | dev | Embedded PostgreSQL so API tests hit a real database without root or Docker | 0021 |
| `pandas` | tools | Data-sheet → pack build (`tools/build_pack`); pandas is on Citi's evaluation matrix | 0012 |
| `pypdf` | tools | Reads official notices published as PDFs, so `tools/verify_quotes` can prove quotes word for word; pure Python | 0019 |
| `pytest` | dev | API and tooling test runner (§14.1) | 0013 |
| `httpx` | dev | Required by FastAPI's `TestClient` for API tests | 0013 |
| `ruff` | dev | Python lint stage | 0013 |
