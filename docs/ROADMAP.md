# LIGHT LEARNING — AUTONOMOUS BUILD ROADMAP
### Citi India Hackathon 2026 (Ada Lovelace Day) · Round 2 Proof of Concept · Team Vibe Clauders, VIT-AP University
**Problem:** Reimagining Education & Economic Empowerment for Rural India · **Pilot:** rural Guntur district, Andhra Pradesh
**Version 5.2 · Wed 18 Nov 2026, 17:00 IST · supersedes v5.1, v5, v4.2.1 (16 Nov), v4, v3 (15 Nov) and v2 (7 Nov)**

> **What this file is.** The single source of truth for *how and when* we build the Light Learning PoC with Claude Code, from an empty repo to a demo-ready app. *What* we build, and why, is in `docs/PRD.md`: every requirement there has an ID (e.g., `ENG-3`) and a tier (MUST, SHOULD, COULD, HORIZON 2), and this file refers to those IDs. **When files disagree: `docs/BRIEF.md` > `docs/PRD.md` > this file.**
>
> Every phase has dependencies, named owners, a machine gate that must exit 0, a human check on a real phone, a **hard stop**, and a git tag. **A phase starts when its dependencies are green. A phase ends at green or at its hard stop, whichever comes first (§1.5).**
>
> **This file contains no implementation code, on purpose.** It says what to build and how to prove it works. Claude Code writes the code, test first, inside the loop in §1.
>
> **Read this whole file and `docs/PRD.md` before writing a single line of code. Then execute §0.**

**Where we are (Wed 18 Nov, 16:00).** The §0 scaffold and operating files exist, but nothing is committed. `docs/CONTRACTS.md` isn't started and no phase has begun. No opportunity is verified, no rural session has happened and no MUST row is green. Citi's Round 2 email (16 Nov) replaced the dates we had assumed, so this plan is re-based from today (§15). **The build is solo.** Kaustav directs AI agent teams in his local Claude Code (§1.6). Rishi, Isha, Sowmiya and Vedhesh do only the human work: data checking, reviews, field sessions, the alumni recording and the deck.

**Dates (all 2026, IST; Citi's own wording is in `docs/BRIEF.md`).**

| When | What |
|---|---|
| Mon 16 – Sun 22 Nov | Citi's Round 2 build window |
| Mon 16 – Wed 18 Nov | Virtual mentorship with Vel Iyappan Punamalai |
| **Wed 18, 17:00** | §0 resumes; the agent team starts |
| **Fri 20, 20:00** | Release candidate RC1 |
| **Sat 21 – Sun 22** | Field sessions; the deck is finished |
| **Sun 22, 18:00** | Deploy freeze |
| **Sun 22, evening** | Deck rehearsals |
| **Mon 23, 11:00–14:00** | PoC presentation, virtual: 10 minutes plus 5 minutes of Q&A |
| Mon 23, 20:00 | Round 2 results, by mail to the college |
| Tue 24 – Sun 29 Nov | Round 3 prototype, only if we advance (§25) |
| Mon 30 Nov, 12:00–16:00 | Finale, in person, only if we advance. Final results 15:30 |

### What changed in v5.2 (18 Nov, Kaustav's instruction; ADR-0018, ADR-0019)

The lead now merges `integration` into `main` through `scripts/merge-green.sh`, only when CI is green and a phase gate has passed since the last merge. A research teammate makes the data-sheet template and drafts opportunity rows; Rishi and Isha still verify and initial every row.

### What changed in v5.1 (18 Nov, Kaustav's instruction; ADR-0017)

Agents now commit their own green tasks through `scripts/commit-green.sh`, which pushes `integration`. Raw `git commit`, `git push`, force-push and any push to `main` stay blocked. Kaustav merges `integration` into `main` at the slots once CI is green (§1.6).

### What changed in v5 (18 Nov, from Citi's Round 2 email; ADR-0014, ADR-0015, ADR-0016)

1. **Citi's schedule replaces our assumptions.** The demo moved from Fri 20 to a presentation on Mon 23: 10 minutes plus 5 minutes of Q&A, in Citi's 8-section template (§19). The demo is optional in Round 2 and mandatory in Round 3.
2. **Every phase is re-dated from today's real state (§15).** §0 to RC1 is now 51 hours, against 59 in v4.2, so the plan is tighter, not looser. Every phase keeps its hard stop, and the tier rules and cut order are unchanged. No scope was added: Sat 21 and Sun 22 go to field testing and the deck.
3. **The deck is a primary deliverable with its own track (§19.3).** The demo becomes a 2–3 minute segment inside section 6.
4. **Mentor (§18).** Vel Iyappan Punamalai. Only Kaustav contacts him, and "Meet the Team" names him.
5. **Presenter risk (§19.4).** Kaustav has a university exam on Mon 23, 10:00–13:00, inside Citi's window. A late slot has been requested, and a named team member is rehearsed to present instead.
6. **The demo clock moves to Mon 23 Nov, 11:00 IST** (`DEM-1`), so the data team's timing list and the personas are worked out for the real day.
7. **Corrections from the audit (ADR-0016).** Stale "the lead commits" wording now matches ADR-0011; tool names match their real module paths; §22 lists skills that are actually installed; the guard hook closes several bypasses.

### What changed in v4.2.1 (16 Nov, §0, on Kaustav's instruction)

§1.6's git and permission bullets: no agent commits or pushes. `git commit` and `git push` are denied for every agent in every mode, and Kaustav commits from the commands the lead writes into `STATE.md` (ADR-0011). The lead may therefore run in auto mode.

### What changed in v4.2 (16 Nov, 01:10)

Row 20 and the definition of done now allow the `LNG-2` Hindi fallback. The risk register no longer says "two developers".

### What changed in v4.1 (16 Nov, 01:00)

1. **Regional languages are generic** (`LNG-4`): `tools/draft-translations` makes a pack for any language code, and Telugu (`te`) is the PoC's one sample. Punjabi is no longer a separate item.
2. **§1.6 rewritten against Anthropic's agent-teams documentation.** The docs offer no separate working copy for teammates, so the plan assumes one shared checkout (confirmed at the 09:00 spawn) and uses strict folder ownership, lead-only commits and task hooks as gates. Plan approval doesn't count as a gate, because it's automatic. Spawn prompts are kept in `docs/team/` for respawning.
3. **Models:** Fable for the contracts, the eligibility engine and timing, and the privacy boundary, done first (from 09:00 and 11:00 Monday). Opus 5.5 for the lead and everything else.

### What changed in v4 (16 Nov: the team's decisions, plus a second review)

1. **Languages** (ADR-0006, team decision):
    - English and Hindi are primary for the UI, the interview and the voice assistant.
    - Regional languages are on-demand packs: one tool generates a pack for any language code, machine-translated and labelled. Telugu (`te`) is the PoC's one sample pack.
    - Guntur stays the sample district.
    - **The canvas's "offline Telugu interview" now depends on `LNG-4`, so it's at risk.**
2. **Voice is synthesised** (ADR-0004): by the phone's own text-to-speech, or pre-rendered at build time, whichever the P0 device check shows works. There's no recording session, and sentences are spoken whole, never stitched.
3. **Solo build with a Claude Code agent team** (§1.6, ADR-0011; reworked in v4.1): teammates with separate folders, an independent reviewer, contracts written before any teammate starts, and a shutdown order for when usage limits hit.
4. **Interview tiers** (`INT-6`): sensitive questions come last, with "Prefer not to say".
5. **The recorded name** is stored as its own encrypted record, and is now SHOULD.
6. **Delivery:** the install caches the app shell; everything else is fetched file by file in the background, with a "Ready offline ✓" badge. No audio sprite, no zip.
7. **Injected clock from P1,** on the phone and on the server.
8. **OAuth2 password flow** stays for speed, recorded as a PoC shortcut (ADR-0010): RFC 9700 says that grant MUST NOT be used.
9. **MUST rows drop from 28 to 27,** because the conflict test moves to SHOULD. **But the MUST work grew:** two full languages, the picker, the tiers and the background fetch. Expect to use the cut order.
10. **Unit economics** must be computed from real prices. Invented figures are banned (§1.1).

### What changed in v3 (15 Nov red-team audit; where v4 differs, v4 wins)

1. **Re-based to four days**, with MUST/SHOULD/COULD/HORIZON 2 tiers (`docs/PRD.md`) and a **timebox rule** (§1.5), because v2 said nothing about a gate still red when time runs out.
2. **Privacy contradiction fixed** (§12): v2 encrypted results on the phone because they reveal caste, then synced them by default. Default sync is now counts and flags only (`SYN-2`).
3. **Timing added** (§9, `TIM-1`–`TIM-3`): on 20 Nov many application windows are closed. The engine now knows Open now, Closing soon, Rolling, Opens later, Closed this cycle, and turns "not open" into **Prepare now**.
4. **"Top-5 careers" rule replaced** (§9): it had no data source. A "Have you heard of this?" tap (`PTH-3`) measures horizon-widening honestly.
5. **"I applied" event added** (`PTH-6`): the canvas's main metric had nothing in the app to count it.
6. **Ask no longer sends the profile** (`AI-2`); **class codes link students to teachers** (`TCH-0`).
7. **Telugu built sentences** use native-speaker clause templates, never spliced words (`VOI-3`).
8. **Voice input has a path again** (`VIN-1`, ADR-0008): online only, behind a swappable provider. The Bhashini key was never applied for.
9. **The demo video is a main deliverable**, not a backup (§19): about 150 teams share a 3-hour window.
10. **Field-test claims are now conditional** (§17, §20, §24): no rural sessions have happened yet. We report what is real, including zero.
11. **Demo mode covers the server too** (`DEM-1`): a seeded stuck student and a server-side reset, because a stuck flag needs 7 idle days and the personas are created live.
12. **No window is assumed open** (§8.2, §19): the persona stories come from the Tue 14:00 timing check, with named fallbacks.
13. **RC1 is the judged build** unless Citi allows later changes (§18).

---

## 0. BOOTSTRAP PROTOCOL — do this first, in this order (lead steps done 16 Nov; the rest resumes Wed 18, 17:00)

**0.1 — Workspace and version control before anything else.** Create the GitHub repo `light-learning` (or reuse one if it exists), private for now, with an MIT licence file from the first commit. It goes public with the PoC submission, because Citi's brief requires an open-source architecture (record this in ADR-0001). Protect `main`: nothing merges unless CI is green. Agents commit to an integration branch through `scripts/commit-green.sh`, and Kaustav merges it into `main` at the slots (§1.6).

**0.2 — Create the operating files before any feature work.**

| File | Purpose | Who writes it | Hand-editable? |
|---|---|---|---|
| `CLAUDE.md` | Permanent instructions for Claude Code: commands, conventions, invariants, the forbidden actions in §1.1, the timebox rule in §1.5, the orchestration rules in §1.6. Distilled from §1, §2, §3 and §14 of this file. | Agent, once | Yes |
| `docs/PRD.md` | What to build and why: requirement IDs, tiers, acceptance criteria. | Kaustav | Tier changes only by ADR |
| `docs/ROADMAP.md` | This file. | Humans | Yes |
| `docs/STATE.md` | The ledger, **one section per teammate** (§1.6), each written only by its owner: current phase, task checkboxes, last green commit, next action, open blockers, red rows at each hard stop, and every human phone check (who, which phone, pass or fail). **Updated after every green task and every gate.** | Agent, plus the named human for phone checks | Phone-check lines only |
| `docs/DECISIONS.md` | Append-only decision log (ADRs). Every dependency, every choice of one approach over another, every change from the Round 1 canvas, every tier change. One paragraph each. | Agent, on every decision | No |
| `docs/CONTRACTS.md` | The only shared interface between teammates: the engine's inputs and outputs (with the injected clock), the data-pack and language-pack formats, and the sync events. Prose and tables, no code. | The contracts-drafter teammate, reviewed by the lead, before any other teammate starts | The lead only, with an ADR |
| `docs/team/<role>.md` | Each teammate's full spawn prompt: goal, model, owned folders, PRD IDs and rows, contracts to read, who to message about what, and when a task counts as done. Used to respawn the team in any new session. | The lead, in §0 | The lead only |
| `.claude/settings.json` | Turns agent teams on, pre-approves routine commands, denies the §1.1 bans, and sets the task-completed hook (§1.6). Written by the lead in §0 and described here only in words. | The lead, in §0 | The lead only |
| `docs/BLOCKERS.md` | Escalations, written when the 3-strike repair loop in §1 fails or a content deadline is missed. Humans read it at every checkpoint (§15). | Agent, on escalation | Humans reply inline |
| `docs/BRIEF.md` | Citi's brief in Citi's words: the Round 2 email (schedule, mentor, presentation template, mentor rules) and the evaluation matrix, plus our clearly labelled record of the launch-brief requirements. Anything Citi sends during the window goes under "PoC window additions". | Kaustav, with the lead | Yes |
| `docs/CANVAS.md` | Our submitted Round 1 Lean Canvas text, copied word for word from the submitted workbook. | Kaustav, once | No |
| `docs/TEST_PLAN.md` | The behavioural test matrix (§14.2) with an owner per row. | Agent, from §14 | Yes |

**0.3 — Ground truth.** If `docs/BRIEF.md` contradicts the PRD or this file, **the brief wins**; if the PRD contradicts this file, the PRD wins. Record the divergence in `DECISIONS.md` and adapt. If Citi replies to our clarification email or releases anything during the window, the same applies. Do not proceed on assumption.

**0.4 — Load supporting skills now, not later.**
- `agent-skills:documentation-and-adrs`: write and maintain the ADRs (§6). One paragraph each.
- `superpowers:test-driven-development`: every task in the §1 loop.
- `frontend-design:frontend-design`: settle the visual direction before the first screen is built.

§22 is the full list.

**0.5 — Then, and only then, begin P0 (§15).**

---

## 1. THE AUTONOMOUS EXECUTION LOOP

This is what makes the build correct itself. It runs per **task**, not per phase: smaller loops fail smaller and recover faster. A phase is a set of tasks plus a gate.

```
        ┌──────────────────────────────────────────────────────────┐
        │  READ docs/STATE.md → pick the next UNBLOCKED task        │
        │  (MUST before SHOULD; within a tier, the demo path first) │
        └───────────────────────────┬──────────────────────────────┘
                                    ▼
        ┌──────────────────────────────────────────────────────────┐
        │  WRITE THE ACCEPTANCE TEST FIRST                          │
        │  From the PRD's acceptance criteria. Watch it fail. A     │
        │  task with no failing test proving it isn't done yet is   │
        │  a wish, not a task.                                      │
        └───────────────────────────┬──────────────────────────────┘
                                    ▼
        ┌──────────────────────────────────────────────────────────┐
        │  IMPLEMENT — typed, small modules (< 400 lines each)      │
        └───────────────────────────┬──────────────────────────────┘
                                    ▼
        ┌──────────────────────────────────────────────────────────┐
        │  VERIFY — the owner runs the task's tests; full           │
        │  `make ci` runs on every pushed commit.                  │
        │  Exit code 0, or it failed.                               │
        └───────────────┬──────────────────────────┬───────────────┘
                    FAIL│                          │PASS
                        ▼                          ▼
        ┌───────────────────────────┐   ┌──────────────────────────┐
        │  DIAGNOSE → add a minimal  │   │  COMMIT-GREEN + PUSH     │
        │  reproducing test → FIX    │   │  UPDATE docs/STATE.md    │
        │  → rerun. MAX 3 CYCLES.    │   └──────────┬───────────────┘
        └───────────┬───────────────┘              │
                    │ 3rd failure                   ▼
                    ▼                    ┌──────────────────────────┐
        ┌───────────────────────────┐   │  All phase tasks green?  │
        │  STOP. Write BLOCKERS.md: │   │  → run PHASE GATE (§1.3) │
        │  • the failing command    │   │  → human phone check     │
        │  • the full error         │   │  → git tag pN-green      │
        │  • the 3 fixes tried      │   │  Hard stop reached?      │
        │  • a minimal repro        │   │  → TIMEBOX RULE (§1.5)   │
        │  • what a human must      │   └──────────────────────────┘
        │    decide or provide      │
        │  Then move to the next    │
        │  INDEPENDENT task. Never  │
        │  stall the whole build on │
        │  one stuck task.          │
        └───────────────────────────┘
```

**On the 2nd failed repair cycle**, load `superpowers:systematic-debugging` before the 3rd attempt. Never brute-force a 4th.

### 1.1 Forbidden actions — non-negotiable

Breaking any of these invalidates the phase.

- **Never** delete, skip, weaken or comment out a failing test to make a suite pass.
- **Never** mock the unit actually under test.
- **Never** copy an expected value from the program's own (possibly wrong) output. Expected eligibility and timing results come from the official source text, worked out by hand by the data team.
- **Never invent data.** No scheme, amount, date, deadline, eligibility rule, establishment, seat or statistic enters the app unless it traces to an official source URL and a quoted sentence in the data sheet (§8).
- **Never** show a date without a source, or present last cycle's date as this year's (`TIM-2`).
- **Never** type a number into the README, deck or video script by hand if the app or the tests produce it. Copy it from the generated results files (`metrics/*.json`).
- **Never** synthesise a voice and present it as a real person. "Voices from your block" are real recordings, made with written consent.
- **Never** stitch spoken phrases or words together. Spoken content is whole sentences (`VOI-3`).
- **Never** present a machine-translated language pack as reviewed (`AI-1`, `LNG-4`).
- **Never** translate an official source quote in place. Quotes stay verbatim in their source language (`ENG-5`).
- **Never** put a figure in the deck's unit economics (cost per student, cost per Ask call, acquisition cost, prices) that isn't computed from a real price list or a results file.
- **Never** let a teammate edit files outside its own folders, or run git directly. Agents commit only through `scripts/commit-green.sh` (§1.6). Agent output never counts as a human check.
- **Never** start the lead session with permission checks skipped, because every teammate inherits that.
- **Never** sync a sensitive field, or any result for a sensitive-flagged opportunity, without a recorded consent event (§12).
- **Never** send the student's profile to Ask or any server-side AI (`AI-2`).
- **Never** call a speech or LLM provider directly from the phone with our keys. API keys stay on the server.
- **Never** deploy to the demo URL after the Sun 22 Nov, 18:00 freeze.
- **Never** let an agent contact Citi or the mentor. Kaustav is the single point of contact (§18).
- **Never** run raw `git commit` or `git push`, use `--no-verify`, force-push, or push to `main` except through `scripts/merge-green.sh`.
- **Never** add a dependency without a one-line reason in `DECISIONS.md`.
- **Never** tag a phase green with a `TODO`, `FIXME` or unfinished stub left in the code.
- **Never** present campus students or team members as rural users in any result, slide or demo line (§17).

### 1.2 Session discipline

- **One team per work block.** A work block (a phase, or a day) is one lead session. Teammates can't be restored when a session resumes, so each new block respawns the team from `docs/team/`. `docs/STATE.md` is the handover between blocks; if it doesn't fully say where things stand, it's wrong.
- **Teammates work in parallel in one shared checkout** (§1.6), each only in its own folders. Each agent commits its own green tasks through `scripts/commit-green.sh`. Each teammate edits only its own section of `STATE.md`.
- **Contracts first:** before any other teammate starts, the Fable contracts-drafter writes `docs/CONTRACTS.md`, the lead reviews it, and the drafter commits it through the script (§1.6). Contracts change only through the lead, with an ADR. The screens build against a fixture pack until the real one is green.
- **One commit per green task**, using conventional commit prefixes (`feat:`, `fix:`, `test:`, `docs:`, `perf:`, `refactor:`, `chore:`).

### 1.3 What "phase green" means

All four, in this order:

1. The phase's machine gate (`make gate-pN`, §15) exits 0.
2. The full regression (`make ci`) exits 0, so nothing from earlier phases broke.
3. The named person runs the phase's **human check** on the test phone in airplane mode and records pass or fail, with the phone model, in `STATE.md`.
4. Tag `pN-green`. Phases that depend on this one may start.

### 1.4 Code gates and content gates are separate

Code must never wait on content made by people (translation reviews, verified opportunities, the alumni voice note). So:

- **Phases move forward on their code gates.** Where real content isn't ready, the code is built and tested with **placeholders**: short tone files for audio, sample text for explanations. Every placeholder is marked as one in the pack manifest.
- **Content has its own deadlines** (§15, "Content" column), tracked in `STATE.md`. A late review is a content miss, escalated in `BLOCKERS.md` at the next checkpoint. It never freezes the build.
- **All MUST content must be real by RC1 (Fri 20, 20:00).** The RC1 release check fails if any placeholder remains (row 21), and demo mode refuses to start with a placeholder present, so a tone can never reach a judge. Content that's still missing at RC1 is removed from the pack (fewer opportunities rather than fake ones) or the requirement is descoped by ADR (§1.5).
- **Too few verified opportunities is a warning, not a lock.** If the count or stage coverage falls short (`DAT-4`), the release check warns and an ADR records the real number. Demo mode still starts, because a locked demo helps no one and padding the data would break §1.1.

### 1.5 The timebox rule — what happens when a hard stop arrives and the gate is red

v2 had no answer to this. On this schedule, it's the rule that matters most.

1. **At the hard stop, stop starting new tasks in that phase.** Finish or revert the task in progress within 30 minutes.
2. **Tag `pN-partial`** and list every red row in `STATE.md`. Never tag `pN-green` with a red row.
3. **SHOULD and COULD rows still red:** cut them, in the order in §15. One line in `DECISIONS.md`.
4. **MUST rows still red:** Kaustav decides at once:
    - **Fix-forward:** the row goes on a fix queue with an owner and a new deadline no later than RC1. Dependent phases start anyway if the parts they depend on are green.
    - **Descope:** an ADR says what's missing, why, and what judges will be told. Update the PRD tier and the matching judge answer in §20 in the same commit.
5. **A red gate never moves the demo, the deploy freeze or RC1.** Scope moves; dates don't.

### 1.6 Agent orchestration — one developer, one agent team

Kaustav is the only developer. He runs the build as a Claude Code **agent team** in his local Claude Code (ADR-0011):
- His session is the **lead**.
- The lead spawns **teammates** that work in parallel, share a task list and message each other.

These rules follow Anthropic's agent-teams documentation (link at the end of this section). Agent teams are experimental, so any rule below that the docs don't promise is one we enforce ourselves.

**Words used in this file:** a **teammate** is an AI agent in the team. People are **team members**, named where possible. A teammate's output never counts as a human check.

**How agent teams behave, according to the docs, and what we do about it:**

| Behaviour | What we do |
|---|---|
| The docs offer no separate working copy for teammates (a spawn with its own isolated copy isn't a teammate), so we take it that **teammates work in the same project checkout**. This is confirmed at the Wed 17:00 spawn. Two teammates editing one file overwrite each other. | Strict folder ownership (the team table below). Shared files have exactly one owner: the lead. No worktrees and no branch per task. |
| A teammate's **model is fixed when it spawns**. If that model is blocked, the teammate silently runs on the lead's model. | Name the model in every spawn prompt, and check each teammate's model in the agent panel right after spawning. |
| **Plan approval is automatic:** the lead's session approves a teammate's plan without anyone reviewing it. | Plan mode is not a quality gate. The gates are the tests, the task hooks and the reviewer. |
| **Hooks** can stop a task being marked complete, or stop a teammate going idle. | A task-completed hook runs the tests named in the task. If they fail, completion is blocked and the failure goes back to the teammate. |
| Teammates start with the **lead's permission mode** (an in-process teammate runs in the lead's mode whenever the lead is in auto, acceptEdits or bypass mode), and their permission prompts appear in the lead's session. | Pre-approve the routine commands: tests, lint, build, preview. Deny the §1.1 bans outright: force-push, skipping hooks, deploying after the freeze, deleting tests. **Deny raw `git commit` and `git push` for every agent, the lead included, in every mode:** deny rules in `.claude/settings.json`, backed by a PreToolUse hook that blocks them however they're written. The hook lets through only a single plain call of `scripts/commit-green.sh` (ADR-0017). Because agents can reach `integration` only through that script and can't reach `main`, the lead may run in auto mode. Never start the lead with permission checks skipped (the settings disable bypass mode), because every teammate would inherit that. |
| **One team per session. Teammates aren't restored when a session resumes, and the lead can't be changed.** | Each role's spawn prompt lives in a repo file (`docs/team/<role>.md`). A new work block is a fresh lead session that respawns the team from those files. `STATE.md` stays the ledger. |
| Teammates **load CLAUDE.md, skills and MCP servers, but not the lead's conversation.** | Spawn prompts are complete: goal, model, owned folders, PRD IDs and matrix rows, the contracts to read, who to message about what, and when a task counts as done. |
| Split panes need tmux or iTerm2 and **don't work in Windows Terminal or the VS Code terminal.** | Use the default in-process mode: teammates appear in the agent panel in the lead's terminal. |
| Usage grows with every active teammate, and an idle in-process teammate's cache expires after 5 minutes. | 3–5 teammates; shut down any teammate not in use; 5–6 tasks per teammate. |

**The team, with models:**

| Teammate | Model | Owns (may edit) | Spawned | Never |
|---|---|---|---|---|
| **lead** (Kaustav's session) | **Opus 5.5.** The lead is the chattiest seat: every teammate's messages, prompts and idle notices land there, and Fable usage is unknown (PRD Q12). So Fable is spent on the work itself, not on coordination | `docs/` (except each teammate's own section of `STATE.md`), `docs/CONTRACTS.md`, `docs/team/`, every shared file (package manifest and lockfile, Makefile, CI config, Claude settings), tier decisions | — | Implements a teammate's task itself. If it starts to, tell it to wait for its teammates |
| **contracts-drafter** | **Fable** | Drafts `docs/CONTRACTS.md` (the only time a teammate writes in `docs/`); the lead reviews it and the drafter commits it through the script | Wed 18, 17:00; shut down once the contracts are committed, by 19:00 | Writes code |
| **core-engine** | **Fable** | `app/core/`: engine, timing, ranking, clock, the crypto module (PIN-derived key, encrypted block, separate name-clip record), and the rule for what an identified sync request may carry. Plus their unit and data tests | Wed 18, 19:00, once the contracts and the project scaffold are committed | Edits screens, server or tooling |
| **core-tools** | Opus 5.5 | `tools/`: `build_pack` with pandas, `draft_translations`, completeness report, pre-rendering. After core-engine shuts down, it also owns `app/core/` fixes | Wed 18, 21:00 | Edits screens or server |
| **app** | Opus 5.5 | `app/screens/`, `app/providers/`, `app/demo/`, the service worker, the teacher view as a route in the same app | Wed 18, 19:00 | Edits `app/core/` or the server |
| **server** | Opus 5.5 | `server/` and the API tests | Wed 18, 19:00 | Edits the app |
| **reviewer** | Opus 5.5 | `tests/e2e/`, the acceptance tests written from the PRD before implementation, and a review note per task | Wed 18, 19:00 | Edits implementation files; weakens a test |
| **research** | Opus 5.5 | `tools/verify_quotes/`, `data/drafts/`: the data-sheet template and drafted opportunity rows with verified quotes | Wed 18, 19:00 | Fills in checker initials; edits `data/sheets/` |

That's one teammate (the contracts-drafter) from Wed 17:00 to 19:00, and four from 19:00. From Wed 21:00 to Thu 15:00 there are five, the top of the docs' 3–5 range, then four once core-engine shuts down. **Five teammates use roughly five sessions' worth of usage.**

**"Fable first": the team's instruction, and already the critical path:**
- **Fable does the parts where a wrong answer is invisible and would sink our core claims:**
    - the contracts (the contracts-drafter, in §0; the lead reviews them and the drafter commits them through the script);
    - the eligibility engine and timing (rows 4–9);
    - the privacy boundary: the crypto module and the rule for what may leave the phone (`PRO-2`, `SYN-2`), built and unit-tested in P1 before core-engine shuts down. The server's side of row 15 is tested at P5.
- **These come first:** the contracts from Wed 17:00 and core-engine from 19:00, so "Fable first" changes no dates.
- **Opus teammates don't wait for Fable to finish.** app, server and reviewer start as soon as the contracts are committed (Wed 19:00), working against a fixture pack.
- **At the P1 gate (Thu 15:00), shut core-engine down.** core-tools takes over `app/core/` fixes. Fable is then held back for one job: an RC1 review of `app/core/` on Friday afternoon, by a freshly spawned Fable teammate.
- **The contracts-drafter is also the check.** When it spawns at Wed 17:00, confirm three things:
    - the agent panel shows Fable;
    - its working folder is the same checkout;
    - a `git commit --dry-run` from it is denied.

  If Fable is blocked, the teammate would silently run on the lead's model. In that case the Fable work runs on Opus, and ADR-0011 says so.
- **If a Fable teammate declines or stalls on a task,** hand the task to an Opus teammate and log it in `DECISIONS.md`.
- **Model names:** use them exactly as Kaustav's `/model` list shows them.

**Git and verification in one shared checkout:**
- **Agents commit their own green tasks through `scripts/commit-green.sh`, one commit per task** (ADR-0017): `scripts/commit-green.sh --role <role> -m "<type>: <summary>" --verify "<runner> <tests>" -- <explicit paths>`.
- **What the script enforces:** never on `main`, only on `integration`; explicit paths only, each owned by the caller in the committed `CLAUDE.md` table; the task's tests, lint and typecheck for those paths, run in a throwaway checkout of `HEAD` plus exactly those paths; a commit only if everything passes; then a normal push to `origin integration`, never forced.
- **Commit in dependency order:** contracts and `app/core/` go in before the screens and server code that use them. The throwaway checkout holds only committed work plus the caller's paths, so a commit that needs another teammate's uncommitted code fails at the script and waits for that commit.
- **Reviewer tests that wait for implementation** may stay uncommitted. The script can run them for the implementer's commit without including them; the reviewer commits them once they pass.
- **Raw `git commit`, `git push`, force-push and any push to `main` stay blocked for every agent in every mode.** Teammates run no other git command (their spawn prompts and `CLAUDE.md`). The lead uses only read-only git besides the script.
- **The lead merges `integration` into `main` at each slot (13:00, 18:00, 22:00) with `scripts/merge-green.sh --gate pN`** (ADR-0018): fast-forward only, when the latest CI run on `integration` is green for that commit and a phase gate has passed in a clean checkout since the last merge. Kaustav commits the files with no agent owner, such as `docs/PRD.md` and `docs/ROADMAP.md`.
- **A teammate's done check is its own tests for the task**, enforced by the script and again by the task-completed hook. Full `make ci` runs on every pushed commit in GitHub's clean checkout.
- **Changes outside a teammate's own folders go through the lead.** That covers someone else's folder, a shared file, a contract or a new dependency. The teammate messages the lead; the lead decides, records it in `DECISIONS.md`, and tells the owner.

**Messages between teammates carry facts and handoffs.** Each spawn prompt names who to message, about what:
- **core-engine → app and reviewer:** "the engine interface X is in and passes its tests".
- **server → app:** "endpoint X is live on the integration branch".
- **reviewer → the owner:** failing acceptance tests and review notes, each with its PRD ID.
- **Anyone → lead:** contract changes, new dependencies, blockers.

Decisions go in `DECISIONS.md`, made by the lead. A message from a teammate never counts as Kaustav's approval.

**Human slots at fixed times.** The lead merges to `main` when the conditions hold. Kaustav reads the reviewer's notes and runs phone checks at **13:00, 18:00 and 22:00**. Between slots, agents commit and push `integration` as tasks go green, and teammates keep working.

**If usage limits bite** (PRD Q12), shut teammates down in this order and respawn in reverse:
1. core-tools' SHOULD and COULD tasks, then core-tools itself once the pack builds.
2. The reviewer, for anything off the demo path.
3. Server work off the demo path.

Never stop work on the 18 demo-path rows (§19.6).

**What agents never decide:** tiers, descopes, contract changes, anything in §1.1, or what goes in the deck. Those are Kaustav's calls. **Agents never contact Citi or the mentor.**

*Source: [Orchestrate teams of Claude Code sessions](https://code.claude.com/docs/en/agent-teams).*

---

## 2. WHO WE BUILD FOR — binding

| Group | Who exactly | What it means for the build |
|---|---|---|
| **Students (main users)** | Rural students in Guntur district villages, from Class 9 to graduation (about 14 to 22): school, intermediate, ITI, polytechnic and degree students. Many first-generation learners, many slow readers, many sharing a family phone. | Voice and pictures first, big tap targets, works offline, several profiles on one phone. |
| **Teachers and facilitators** | Village school, ITI and junior-college teachers who already guide students informally. | One teacher, a class of 40+; works from the teacher's own phone. |
| **Families** | Parents and guardians, often unable to read. | A one-minute voice summary; parental consent for under-18s. |
| **Payers** (business model only, not built in the PoC) | CSR sponsors, state skill missions, employers, buyers of teacher modules. | Shown in the deck, not in the app. |

**Languages (ADR-0006, the team's decision of 16 Nov):** English and Hindi are the primary languages for the UI, the interview and the voice assistant, for pan-India scalability and judge accessibility. Regional languages are on-demand packs that `tools/draft_translations` generates for any language code. Telugu (`te`) is the one sample pack in the PoC, matching the Guntur dataset, which is the sample district. **The cost, stated honestly:** most rural Guntur students and parents speak Telugu first, so until the Telugu pack (`LNG-4`) is ready, the pilot users aren't served in their own language. Every user test is with real rural students or teachers (§17).

---

## 3. BINDING CONSTRAINTS — read before planning anything

### 3.1 From Citi's brief

| Brief requirement | How we meet it | PRD | Proven at |
|---|---|---|---|
| Local-language voice input and output; simple UI for low-literacy users | Synthesised voice for every prompt, a voice chain with fallbacks, taps over typing, and spoken questions online (§10). English and Hindi lead; Telugu on demand (ADR-0006) | VOI-1–4, VIN-1, INT-1, LNG-4 | P2, P3, P6 gates |
| Low-end Android phones; offline / low-bandwidth with sync | Installable web app, everything cached on the phone, sync outbox (§5, §12) | APP-1, APP-2, SYN-1 | P2 and P5 gates |
| Facilitator mode: one teacher, many students | Class codes, teacher dashboard, "class on one phone" (§13) | TCH-0, TCH-1, PRO-1 | P5 gate |
| AI grounded in real data | Every opportunity traces to an official source (§8); the LLM answers only from our records (§11) | DAT-1, AI-1, AI-2 | P1 and P6 gates |
| LLM with a knowledge base of schemes, scholarships, exams, courses and apprenticeships, for profiling, matching, eligibility checks and pathways | The LLM writes explanations at build time and answers questions online; eligibility is decided by rules and only explained by the LLM (ADR-0002) | AI-1, AI-2, ENG-1–5 | P3 and P6 gates |
| Open-source architecture; extendable to new languages, occupations, mentors, employers and partners | MIT licence; languages, districts and opportunities are data packs, not code | LNG-1, DAT-1 | P3 gate |
| Multiple regional languages | English and Hindi built and reviewed. Any regional language as an on-demand pack generated from its language code, labelled machine-translated unless reviewed; Telugu is the PoC sample. Say so if asked | LNG-1–4 | P3 gate |
| Standards-based APIs for colleges, employers, NGOs, government | FastAPI with published OpenAPI docs; OAuth2 for teachers | SYN-4, TCH-1 | P5 gate |
| Citi's evaluation matrix (open-source LLMs and embeddings; React/Next.js; pandas and scikit-learn; OAuth2 and open APIs; DPDP) | Open-weight LLM (§11); React; pandas in the data tooling; OAuth2; DPDP consent and data minimisation (§12). Embeddings are horizon 2. Banking standards on that slide (ISO 20022) don't apply to this problem: say so if asked | — | Across gates |
| Out of scope: villages with no connectivity at all | We assume intermittent connectivity: offline use, sync when a signal appears | — | — |

**Judging weights to build towards:** Innovation & Originality 25%, Technical Feasibility & Architecture 20%, Usability & Scalability 20%, Customer Impact & UX 20%, Business Value & Monetisation 15%.

### 3.2 Promises from our Round 1 canvas — judges may hold us to them

The canvas's "MVP for Round 2" listed six things. **Each is an acceptance test in `TEST_PLAN.md`** (PRD §10.2).

| # | Promise | Tier | Rows |
|---|---|---|---|
| 1 | Two students on one phone | MUST | 2 |
| 2 | The offline Telugu interview | **At risk since v4.** The offline interview is MUST; Telugu is the on-demand pack, top SHOULD. If it misses RC1, say so | 3, 7, 19, 32 |
| 3 | District matches with eligibility explained offline | MUST | 4, 5, 8, 9 |
| 4 | One alumni voice note ("voices from your block") | SHOULD: needs a real person with consent this week; if missed, say so | 30 |
| 5 | The parent summary | MUST | 12 |
| 6 | The teacher view | MUST | 17 |

Plus the canvas's main metric, **"we count applications sent"**: MUST (`PTH-6`, rows 11 and 17).

**Changes from the canvas**, each with an ADR and a one-line answer for judges (§20):
- Flutter → React installable web app (ADR-0001).
- On-phone TensorFlow Lite classifier → interest cards that only rank matches (ADR-0003).
- Voice input online only in the PoC (ADR-0008).
- English and Hindi first, Telugu on demand (ADR-0006).
- Synthesised speech replaces recorded prompts. Real recordings are used only for the student's name and the alumni voice note (ADR-0004).

### 3.3 Operating reality

- **51 hours to RC1, nothing built, one developer.** Kaustav gives 6+ hours a day, Wed 18 to Sun 22, directing an agent team (§1.6). The limit is his review and phone-check time, not typing speed. Rishi, Isha, Sowmiya and Vedhesh work around classes, mostly in the evenings, on human-only tasks. The MUST set (27 rows) is tight for this; SHOULD items fit only if MUST work lands on time.
- ₹7,000-class Android phones with 2 GB RAM, running Chrome. The cheapest phone the team can get is **the** test phone.
- **The PoC presentation is virtual:** 10 minutes plus 5 minutes of Q&A, somewhere in Citi's 11:00–14:00 window on Mon 23. The deck carries it; the demo is an optional 2–3 minute segment (§19).
- **Kaustav has a university exam on Mon 23, 10:00–13:00.** A slot after 13:30 has been requested, and the backup presenter plan covers every other outcome (§19.4).
- **We don't know the deck submission deadline, whether a live demo is allowed in the 10 minutes, or whether code must be submitted** (PRD Q1). Until Citi says otherwise, everything must be submittable by Sun 22 at 18:00.
- Budget is near zero. The only spend worth making is a month of always-on hosting (ADR-0007).

---

## 4. WHAT THE PRODUCT IS — the one-paragraph thesis

Light Learning takes a rural student from "what could I do?" to an application they can actually submit, offline and in a language they choose, through the teacher they already trust. A short voice-and-tap interview builds a profile. A rules engine on the phone checks it against real opportunities in the student's district (scholarships, apprenticeships, entrance exams, ITI seats) and shows not only what they qualify for, but what single step would make them qualify ("2 steps from eligible"), **and when they can apply: now, soon, or "prepare now" for a window that opens later.** Each opportunity becomes a pathway with documents, timing and where to go. A one-minute voice summary brings the family in. The teacher sees the whole class and who is stuck. **We count applications sent, not lessons finished.**

### The journey, and what must work offline

| Stage | The student does | The system does | Offline? |
|---|---|---|---|
| Discover | Answers a short interview by tapping pictures and listening to spoken prompts in their chosen language | Asks the next question that matters most, matches against the district's opportunities, ranks by timing, status and interest cards | Yes |
| Learn | Opens a pathway for one opportunity | Shows the steps, the exam that gates it, "Prepare now" if the window isn't open, and links to official learning content | Yes (content links open when online) |
| Apply | Works through the checklist; taps "I applied" | Explains eligibility and gaps in plain words, lists documents, hands off to the official portal or the teacher, counts the application | Yes, except the final portal submission |
| Family | Plays the summary to a parent | Plays a one-minute summary in the language the family chooses, opening with the student's name; records parental consent | Yes |
| Teacher | Teacher reviews the class | Shows each student's stage, counts, applications sent and who is stuck; matches only with consent | Last synced view online |
| Ask | Asks a question by voice or text | Answers only from pack records, citing the opportunity | No (online extra) |

---

## 5. ARCHITECTURE

**The principle: the core flow never needs a network.** Everything a student does runs on the phone. The server only syncs data and adds online extras.

| Component | Runs on | Works offline? | Job |
|---|---|---|---|
| App screens | Phone | Yes | Student flow, family summary, teacher view, demo mode, preflight |
| Rules engine (statuses, gaps, timing, ranking) | Phone | Yes | Matches, gaps, timing state, next question |
| Voice chain | Phone | Yes, with the phone's own voice or pre-rendered audio | Speaks every prompt and result |
| Local storage and cache | Phone | Yes | Encrypted profiles, outbox of unsent events, data pack, audio |
| Backend API | Server | No | Sync, teacher data, class codes, OpenAPI docs |
| Database | Server | No | Synced events, counts, teacher accounts |
| LLM service | Server, calling a hosted open-weight model | No | Ask; build-time explanation drafts |
| Speech recognition | Provider behind an interface (ADR-0008) | No | Spoken questions for Ask |
| Build tools | Laptop and CI | — | Turn the data sheet into a data pack (pandas), draft explanations and translations, pre-render audio if needed, check completeness |

**Privacy follows from the architecture:** eligibility is computed on the phone, so sensitive fields never need to leave it. Ask requests are anonymous (no profile, device or class identifier) and carry only the question and, at most, one opportunity ID.

---

## 6. STACK — chosen per layer, with reasons (first ADRs)

| Layer | Choice | Why | Rejected |
|---|---|---|---|
| App (ADR-0001) | React + TypeScript installable web app (PWA), built with Vite | Judges can open a link; React is the frontend on Citi's evaluation matrix; one codebase for student and teacher views; small enough for a 2 GB phone; fast to build | Flutter (heavier, needs an Android build, judges must install it); React Native (native build friction) |
| Escape hatch | Capacitor wrapper producing an Android installer | Only if the phone's browser storage or audio proves unreliable in P0's device check | — |
| Local data | IndexedDB through Dexie, with numbered migrations; offline caching through a service worker | Reliable offline storage in Chrome on Android | Plain local storage (too small, no transactions) |
| Eligibility (ADR-0002) | Our own rules engine, data-driven, on the phone. **The LLM explains; the rules decide.** | Deterministic and explainable; works offline; can't invent eligibility | LLM-decided eligibility (can be wrong, needs network) |
| Interest (ADR-0003) | Picture cards of kinds of work, each mapped straight to the trade and branch names in the official opportunity data; they only rank matches | Honest: no invented mapping, no training data needed; a student can see why something moved up. Replaces v2's RIASEC scorer, whose mapping to Indian trades had no source | On-phone TensorFlow Lite classifier (canvas); RIASEC scorer (v2) |
| Voice out (ADR-0004) | Synthesised speech. The phone's own text-to-speech where it has the language offline; otherwise audio pre-rendered at build time by an open-source text-to-speech model, whose licence and quality are checked first. Text plus pictures as the last resort; server speech for Ask is COULD. The P0 device check decides which leads | No recording session on the critical path; works offline | Studio-recorded prompts (they need speakers and a day we don't have); stitched phrases |
| Backend | FastAPI + PostgreSQL | OpenAPI docs come free; small and stateless | — |
| Teacher sign-in (ADR-0010) | OAuth2 password flow with signed access tokens, documented in OpenAPI | Fast and dependable for a PoC demo | Third-party sign-in redirects (hours of work, fragile in a demo). RFC 9700 says the password grant MUST NOT be used, so this is recorded as a PoC shortcut; production moves to authorization code with PKCE |
| Privacy (ADR-0005) | Sensitive fields and sensitive-flagged results stay on the phone unless consent is recorded; default sync is counts and flags | DPDP data minimisation; strong judge answer | Syncing full profiles or full results |
| Languages (ADR-0006) | English and Hindi primary and reviewed (if the Hindi review misses Fri 20, 12:00, it ships labelled unreviewed). Regional languages as on-demand, machine-translated packs generated for any language code, labelled until reviewed; Telugu is the PoC sample. The team's decision of 16 Nov, for pan-India scalability and judge accessibility. **Costs:** the first language of Guntur users is Telugu, and the canvas promised a Telugu interview | A language is a data pack, and one pipeline makes any language | Telugu-first (v3) |
| Hosting (ADR-0007) | App on Vercel or Netlify; API on Render with an always-on plan for November, or keep-alive pings through Mon 23 Nov, extended to Mon 30 Nov if we advance (Citi may review after the presentation) | The free tier sleeps and takes up to a minute to wake | — |
| LLM | Open-weight model through a hosted inference API; quick check of 2 models (§11) | Meets the open-source requirement; no GPU needed | Proprietary closed models |
| Voice in (ADR-0008) | Online only: speech recognition through a provider interface. PoC provider: whichever recognises English and Hindi on the test phone (the browser's built-in recognition is the likely first choice); target: Bhashini or an open Indic speech model | Gives the brief's voice input a working path inside the build window, swappable later. Speech sent to the provider is disclosed on screen | Waiting for a Bhashini key (never applied for; may arrive late) |
| Build orchestration (ADR-0011) | One developer leading a Claude Code agent team in one shared checkout: strict folder ownership, agent commits only through `scripts/commit-green.sh`, Kaustav merging to `main`, task hooks, an independent reviewer. Fable for the contracts, engine and privacy boundary; Opus 5.5 for the rest (§1.6) | The only way one person covers this scope in the time left; matches how agent teams work per Anthropic's docs | Per-agent worktrees and branches (teammates can't be isolated); agents editing anywhere; merging without review |
| Timing (ADR-0009, ADR-0014) | Five timing states from official dates; last cycle shown as last cycle; an injected clock from P1, on the phone and the server | Closed windows on presentation day would otherwise break the core story | Ignoring dates; predicting dates |

---

## 7. REPOSITORY LAYOUT

```
light-learning/
├── CLAUDE.md
├── Makefile                  # make ci, make gate-p0 … make gate-p10, make release-check
├── docs/                     # PRD, ROADMAP, CONTRACTS, STATE, DECISIONS, BLOCKERS, BRIEF, CANVAS, TEST_PLAN
├── app/                      # the installable web app
│   ├── core/                 # engine, timing, ranking, sync, crypto — pure logic, no UI
│   ├── providers/            # voice out, voice in, LLM client, data pack loader
│   ├── screens/              # student flow, family summary, teacher view, debug, preflight
│   └── demo/                 # demo personas, fixed clock, preflight checks
├── server/                   # FastAPI: sync, teacher, class codes, ask, voice
├── data/
│   ├── sheets/               # CSV exports of the team's data sheet (the only data input)
│   └── packs/                # built output: guntur-v1 data pack; en, hi, te language packs (never edited by hand)
├── tools/                    # build_pack (pandas), draft_translations, render_audio (if needed), completeness_report, release_check
├── metrics/                  # generated results: tests, perf, discovery, field test, llm check
└── tests/                    # e2e (offline, mobile, throttled), API, data
```

**Boundary rule, enforced by a lint check:** screens import only from `core/` and the provider interfaces, never a concrete provider. That's what lets us swap a dataset, a voice service or an LLM in under 30 minutes if Citi asks for something during the window.

---

## 8. DATA — THE GUNTUR PACK

### 8.1 Sources — official only

| Type | Where | Notes |
|---|---|---|
| Central scholarships | National Scholarship Portal (scholarships.gov.in) | Copy the eligibility text word for word. Include at least one for Class 9–10 (e.g., NMMSS or a pre-matric scheme, after checking its current rules) |
| AP state scholarships | AP's official scholarship pages | Names and rules changed after 2024: include only what can be confirmed on a current official page by Thu 19, 12:00 (PRD Q6); otherwise central schemes only |
| Technical education scholarships | AICTE scholarship pages (e.g., Pragati for girls, Saksham) | — |
| Apprenticeships | apprenticeshipindia.gov.in: establishments and seats in Guntur district | A dated snapshot of the listing; note the NAPS stipend support rule from the official page. **Don't assume a listing is open on the demo date:** record each listing's own dates or status from the portal (Q7) |
| Entrance exam path | AP POLYCET (SBTET AP) official notification | Last cycle's dates, labelled as last cycle (`TIM-2`) |
| ITI seats and trades | AP ITI admissions portal | Trades offered in and near Guntur |
| Internships | PM Internship Scheme official pages | Only if its current eligibility fits part of our age range |
| Learning content | DIKSHA, SWAYAM, Skill India Digital Hub | Link to official items; never copy their content into the app |

### 8.2 Scope for the PoC

**At least 10 verified opportunities (MUST), 15 if time allows**, with at least one for each stage: Class 9–10, Class 11–12/intermediate, ITI or polytechnic, degree (`DAT-4`). Suggested mix: about 4 scholarships, the POLYCET path, 2 ITI trades, 3–4 NAPS apprenticeships at real Guntur establishments.

**Demo-date check (PRD Q7, by Thu 19, 16:00):** the data team lists each opportunity's timing state on Mon 23 Nov 2026. The demo personas' stories (§19.6) are set from that list. We change the story to fit the data, never the data to fit the story.

### 8.3 Sheet to pack — the data team never touches code

- One Google Sheet with tabs for opportunities, eligibility conditions, documents, pathway steps, timing, learning links, questions and test personas. Dropdowns restrict every field, operator and fix type to allowed values. The research teammate ships the template by **Wed 18, 19:00**, from the columns and allowed values in `docs/CONTRACTS.md`. It drafts opportunity rows in `data/drafts/` and proves each quote with `tools/verify_quotes`. Rishi and Isha check every drafted row against its source and add their initials when it enters the sheet.
- **Every eligibility condition row needs:** the source URL, the exact quoted sentence, the date it was checked, and how a failed condition can be fixed (get a document, take an action, wait, take an exam, or cannot be changed).
- **Every opportunity needs timing:** an opening and closing date, or "rolling", or last cycle's dates, each with its source URL and quote.
- **The sensitive flag is set by the build, not by hand** (`DAT-2`): a condition on caste category, income, disability, or religion or minority status marks the opportunity sensitive, and so does a required document that reveals one of those (a caste, income, disability or minority certificate). Ordinary documents (Aadhaar, mark sheets, bank passbook) don't. The build reports how many opportunities are flagged; if it's nearly all of them, the rule is wrong.
- The sheet is exported to `data/sheets/` at **13:00 and 21:00** each day. `tools/build_pack` validates it, builds the pack, writes the audio completeness report and runs every test persona through the engine. Error messages are written for the data team, not for developers.

### 8.4 Double-entry verification

Rishi enters an opportunity; Isha checks every condition and date against its quoted source (and the other way round for Isha's entries). A row counts as verified only with both sets of initials. Unverified rows are excluded from the pack automatically, so **the app shows fewer opportunities rather than wrong ones.**

### 8.5 Test personas

Realistic made-up students (not real people) whose expected status **and timing state** for every opportunity the data team works out by hand from the source text, on the fixed demo clock. **Demo personas (§19.6) are test personas too.** Any change to their background goes back to the data team to re-work their expected results, because local-status (domicile) conditions can flip them. Ravi's family moving from Bihar is one such change. **These are the acceptance tests for the engine:** 6 by Thu 19, 10:00; 10 by Thu 19, 22:00 (MUST); 15 if time allows. They must cover: girls and boys; every category; under and over 18; Class 9 to graduation; can and cannot relocate; missing documents; unknown answers.

---

## 9. ELIGIBILITY, TIMING AND MATCHING ENGINE — behaviour spec

Full acceptance criteria: PRD §5.4 and §5.5.

- **Four statuses per opportunity** (`ENG-1`):
    - **Eligible.**
    - **Near:** no condition that cannot be changed is failed, and at most 2 fixable gaps remain.
    - **Need info:** the only blockers are unanswered questions.
    - **Not eligible.**
- **Every gap says what to do,** in plain words with audio: the missing document and where to get it, the action, the wait ("you turn 18 in 7 months"), or the exam (`ENG-3`).
- **Unknown is never treated as a fail.** An unanswered or "I don't know" answer produces Need info, never a rejection (`ENG-2`).
- **"Why?" shows the source:** every condition on a result screen shows its official quoted sentence (`ENG-5`).
- **Timing state per opportunity** (`TIM-1`): Open now, Closing soon (within 14 days), Rolling, Opens later, Closed this cycle, computed from the app clock and official dates only. **Prepare now** appears for any Eligible or Near opportunity that isn't open (`TIM-3`).
- **Ranking:** timing first (Open now, Closing soon, Rolling, then Prepare now), then status (Eligible, Near, Need info), then interest-card fit. Not eligible is hidden behind "See all".
- **Adaptive interview, in tiers** (`INT-2`, `INT-6`):
    - Tier 1: stage or class, age, gender, district, whether they can move.
    - Tier 2: interest cards.
    - Tier 3: sensitive questions, asked last and only if still needed, after a "why we ask" screen, with "Prefer not to say".
    - Within each tier, the next question is the unanswered one that settles the most still-undecided opportunities.
    - The interview asks only what can change a result.
- **Injected clock:** the engine never reads the system time; it is given "now" (`TIM-1`, `DEM-1`).
- **Widening the horizon, measured, not asserted:** v2's rule ("half of matches outside the district's top-5 careers") is dropped because no source lists those careers. Instead, a "Have you heard of this before?" tap on each opportunity measures how many matches were new to the student (`PTH-3`), and the field session reports that share.
- **Relocation:** district opportunities first; opportunities needing relocation only for students who can move (`ENG-6`, SHOULD).
- **Deterministic and fast:** the same profile always gives the same result, in under 100 ms for all opportunities on the test phone (`ENG-4`).
- **Gate evidence:** all test personas match their hand-worked statuses and timing states; unit coverage of the engine is at least 90%.

---

## 10. VOICE AND LANGUAGE

**Languages (ADR-0006):**
- English and Hindi ship with the app, complete and reviewed (`LNG-2`).
- Any regional language is an on-demand pack: `tools/draft_translations` generates one from a language code (`LNG-4`, top SHOULD). Telugu (`te`) is the one sample pack in the PoC, matching the Guntur dataset, and it downloads from the picker.
- **Text generation works for any language code; voice doesn't automatically.** A pack speaks only if the device has a voice for that language or the pre-rendering model covers it. Otherwise that pack is text plus pictures.
- CI runs the tool on a second language code with a stub translator (no LLM call) to prove the pipeline is generic. Real translation runs only when a pack is built, and the second pack isn't shipped.
- Every pack carries its review status, shown in the picker: "reviewed" or "machine-translated, not yet reviewed".

**The language and region picker** (`LNG-3`):
- On first run, English and Hindi come first, each name spoken in its own language.
- The language can be changed from every screen.
- The region picker lists only the Guntur sample district, picked by hand.
- There's no location lookup: location isn't language, and it fails offline.

**How packs are made (no recording session):**
1. Kaustav freezes the English prompt list on Thu 19 at 16:00 (short, plain, one idea per prompt).
2. The core-tools teammate drafts an English explanation of each opportunity from its official text. It then machine-translates every string, prompt, explanation and summary sentence into Hindi and Telugu by Thu 19, 20:00 (`AI-1`). Official source quotes are never translated.
3. A human team member reviews the English, and the named Hindi reviewer reviews the Hindi, by **Fri 20, 12:00**, with initials per item. If the Hindi review misses that time, Hindi ships labelled unreviewed, by ADR. If a Telugu speaker is free, they review the Telugu. If not, it ships labelled as unreviewed.
4. If the device check calls for it, the tooling pre-renders the fixed prompts and explanations as audio, using an open-source text-to-speech model whose licence and quality were checked first.

**The voice chain** (`VOI-1`): each tier is tried in turn, and nothing ever blocks waiting for audio.
1. **The phone's own text-to-speech,** offline, if the phone has a voice for the chosen language.
2. **Pre-rendered audio,** made at build time, for fixed prompts and explanations, if the phone lacks that voice.
3. **Text plus pictures,** always on screen.

*COULD, not part of the MUST chain:* server speech for Ask replies in a language the device can't speak. Without it, those replies stay as text.

**The P0 device check decides which tier leads, by Wed 18, 21:00 (ADR-0004).** It runs on the test phone, a second phone and a laptop's Chrome, because judges open the link on their own devices. It checks whether each one speaks English, Hindi and Telugu offline, and whether a prompt speaks on a screen change without a fresh tap (`INT-1` depends on that).
- If all three speak English and Hindi, tier 1 leads, and pre-rendering is only a fallback for Telugu.
- If any can't, pre-rendering English and Hindi fixed prompts becomes MUST work on Thursday, so no judge's device is silent.

**Whole sentences only** (`VOI-3`): no stitched phrases.
- Sentences with numbers, names or dates are spoken by the phone's text-to-speech.
- Where only pre-rendered audio exists, the sentence is spoken without the number, and the number is shown on screen.

**Only two real human voices:**
- The student's own name (`PRO-3`, SHOULD): 3 seconds, stored encrypted.
- The alumni voice note (`ALU-1`, SHOULD): recorded with written consent.

Everything else is synthesised and is never presented as a person.

**Audio and pack delivery:**
- The install caches only the app shell.
- The data pack and the chosen languages' audio (if pre-rendered) are then fetched file by file in the background, with retry, under a "Ready offline ✓" badge that preflight checks.
- Files already cached are skipped, so an interrupted fetch picks up where it stopped.
- There's no single bundled file. An audio sprite or zip restarts from zero when the connection drops.
- Hash-checked, all-or-nothing pack activation is horizon 2.

**Voice input** (`VIN-1`, ADR-0008):
- Taps are the main way to answer.
- Online, a mic button lets a student ask the voice assistant a question in English or Hindi, through a speech-recognition provider behind an interface. Offline, the mic is hidden.
- Sensitive interview questions are tap-only, so spoken sensitive answers never reach a provider.
- If the test phone can't recognise a language, the mic becomes suggested-question buttons for that language.

**Gate evidence:**
- The completeness report lists, per language, every prompt and explanation with its voice route and review status (row 20; `metrics/languages.json`).
- The offline playback test passes in English and Hindi, and the audio timeout test passes (row 19).
- The reviewers' initials are in the pack for every English item, and for every Hindi item unless Hindi was descoped by ADR (`LNG-2`). In that case every Hindi item carries the unreviewed label.

---

## 11. AI LAYER — thin, grounded, honest

- **Model choice (by Thu 19, 12:00, the core-tools teammate, run by Kaustav, `AI-3`):** try 2 open-weight models available through hosted inference with a free or cheap tier, on 5 real questions each in English and Hindi. Human team members grade the answers blind. The winner goes into an ADR and the scores into `metrics/llm-check.json`. If time runs out, use whichever works first and say so.
- **Two uses in the PoC:**
    1. **At build time** (`AI-1`): short, plain English explanations of each opportunity from its official text, plus translations of every string into Hindi and the on-demand languages. Human team members review the English and Hindi before shipping. On-demand packs are labelled unreviewed until a fluent speaker reviews them.
    2. **Ask, the voice assistant, online** (`AI-2`): free-form questions in English or Hindi, typed or spoken ("can I apply if my father is a tenant farmer?"), answered aloud. Answered only from the relevant opportunity records, always citing which opportunity. **Ask requests are anonymous** (no profile, device or class identifier). They carry only the question and, at most, the one opportunity being viewed, never the profile. Questions aren't stored with any identifier.
- **Guardrails, each with a test (rows 22, 23):**
    - Answers must match the expected structure or are discarded.
    - Any opportunity the LLM names that isn't in the pack is dropped.
    - If the answer contradicts the engine, the engine wins and the app says so.
    - 4-second timeout, then a saved answer ("ask your teacher" plus the relevant pathway).
    - A switch turns Ask off without redeploying.
- **Offline, the app never needs the LLM.**
- **COULD:** voice interview mode (`AI-4`). The assistant asks the tier 1 and tier 2 questions aloud, the LLM maps each spoken answer to an option, and the student confirms it with a tap. Sensitive questions stay tap-only.
- **Horizon 2:** the online interest conversation; embeddings.

---

## 12. SYNC, PRIVACY AND THE SHARED PHONE

**The v2 contradiction, and the fix.** v2 encrypted results on the phone because a match like "post-matric scholarship for SC students" reveals the student's category, then synced "progress, results and stuck flags" to the server by default. v2's row-14 test only checked sensitive *fields*, so it would have passed while the leak existed. Now:

- **Sync:**
    - Every change is a small event stored in an outbox on the phone, with an ID created on the phone (`SYN-1`).
    - Sending the same event twice never creates a duplicate.
    - Sync runs when a connection returns and from a "Sync now" button.
    - Teacher fields and student fields never overlap; within a field, the later change wins (`SYN-3`).
- **What leaves the phone by default** (`SYN-2`): a pseudonymous profile ID, first name, class code, stage reached, counts by status, the total "I applied" count, stuck flag, last-active time. **Totals only: by default, no opportunity ID leaves the phone in any identified request.**
- **What never leaves without a consent event:** any sensitive field (caste category, income, disability, religion or minority status, documents held).
- **Per-opportunity results, gaps and "I applied"** sync only with the family-step consent (`FAM-3`). The basic level covers opportunities that aren't flagged. A **sensitive-flagged opportunity** (`DAT-2`) syncs only at the full level, whose screen says plainly that it may show the student's category or income.
- **Ask is anonymous:** no profile, device or class identifier in any Ask request (`AI-2`).
- **Shared phone** (`PRO-1`, `PRO-2`):
    - Each profile opens with a picture and a PIN.
    - **Stored unencrypted:** only what the profile picker needs (profile ID, first name, picture, last-used time).
    - **Stored encrypted as one block,** with a key derived from the PIN: everything else, meaning answers, results, progress and consent.
    - The recorded name clip (`PRO-3`) is its own small encrypted record under the same key.
    - The block is decrypted **once, when the student unlocks**, and kept in memory for that session. No per-read decryption, so the app stays fast and tests unlock with a known test PIN.
    - Threat model, stated honestly: this stops a sibling, not a forensic attacker.
- **Under-18s:** the family step records parental consent as an event (DPDP Act 2023, Section 9) (`FAM-2`). Full verifiable consent under the DPDP Rules is horizon 2; say so if asked. Our list of sensitive fields is our own policy, stricter than the Act, which defines no "sensitive" category.
- **Gate evidence:**
    - Duplicate-send test.
    - Offline-then-sync end-to-end test.
    - Conflict test.
    - **A test that inspects every identified request body** (row 15). With default settings, it fails on any sensitive field or any opportunity ID. With basic consent, it fails on any sensitive-flagged opportunity ID.

---

## 13. TEACHER MODE — thin for the PoC

- **Class codes** (`TCH-0`): the teacher's account has a 6-digit class code. A student enters it once (shown and spoken by the teacher); it's stored offline and sent at the next sync.
- Teacher signs in with OAuth2 (`TCH-1`). For the PoC this is the password flow with signed access tokens, recorded in ADR-0010 as a shortcut, since RFC 9700 says that grant MUST NOT be used. Production moves to authorization code with PKCE.
- The teacher view is a route in the same app, not a separate frontend.
- **The class view shows:**
    - each student's first name, stage, counts by status and applications sent;
    - stuck flags (no activity for 7 days, or a Near gap unresolved for 7 days, on the app clock);
    - last sync time.
- **With consent only** (`TCH-2`, SHOULD): the student's matches and gaps.
- **Class on one phone:** a teacher can run several students' profiles on the teacher's own phone (`PRO-1`).
- **Horizon 2:** teacher recommendations; offline teacher view.
- **Gate evidence:**
    - The teacher sees 2 students synced from one phone, with stuck flags and applications sent.
    - Without consent, no match detail reaches the teacher.

---

## 14. TESTING AND REGRESSION GATES

### 14.1 Test layers

- **Unit:** engine, timing, ranking, sentence templates, sync logic, crypto.
- **Data:** pack validation, all test personas, the completeness report, the release check.
- **End to end (Playwright):** phone-sized screen, CPU slowed 4×, **network switched off.**
    - **Always against the production build** served locally (build, then preview), **never the dev server.** The service worker behaves differently, or doesn't run, in dev mode, so dev-mode offline tests prove nothing. Write this rule into `CLAUDE.md` on day one.
    - **Offline is proven two ways:** the browser's offline mode, **and** stopping the preview server and reloading. The browser's offline switch doesn't always cover service worker traffic; a stopped server can't be faked.
- **API:** pytest.
- **Human phone checks:** on the test phone in airplane mode, recorded in `STATE.md`.

### 14.2 Behavioural test matrix — every row is a task with an owner

**MUST (rows 1–15 and 17–28; 27 rows):**

| # | Behaviour | PRD | Type | Phase |
|---|---|---|---|---|
| 1 | Once the "Ready offline ✓" badge shows, the installed app opens from the home screen in airplane mode in under 3 s on the test phone; the flow passes with browser offline **and** server stopped; an interrupted background fetch resumes without downloading finished files again | APP-1 | Human + e2e | P0, P2 |
| 2 | Two students on one phone: B cannot open A's profile without A's PIN; A's answers and results are unreadable in storage without it | PRO-1, PRO-2 | e2e + unit | P2 |
| 3 | The whole interview can be finished with taps and audio, without reading | INT-1 | e2e + field | P2 |
| 4 | Each test persona gets exactly its hand-worked status for every opportunity; same input, same output; under 100 ms | ENG-1, ENG-4, DAT-5 | Data + unit | P1 |
| 5 | A near-match names its missing step and fix type and plays it as audio | ENG-3 | e2e | P2 |
| 6 | "I don't know" is always offered, and "Prefer not to say" on sensitive questions; an unanswered or unknown condition never produces Not eligible; the interview never stalls on one | ENG-2, INT-3 | Unit | P1 |
| 7 | The interview never asks a question whose answer can't change any result; sensitive questions come only after tiers 1–2, and only if still needed | INT-2, INT-6 | Unit | P1 |
| 8 | Every condition shown has its official quote and source; the pack build fails on any condition missing URL, quote, date, fix type or two initials | ENG-5, DAT-1 | Data + e2e | P1 |
| 9 | Timing state matches the hand-worked state on the demo clock; no date without a source; last cycle labelled as last cycle | TIM-1, TIM-2, DAT-3 | Unit + data | P1 |
| 10 | An Eligible or Near opportunity that isn't open shows Prepare now | TIM-3 | e2e | P2 |
| 11 | Every opportunity's pathway lists documents, timing, where to go and steps; checklist ticks survive a restart offline; hand-off works online and offline; "I applied" is counted | PTH-1, PTH-2, PTH-5, PTH-6 | Data + e2e | P2 |
| 12 | Family summary plays in full offline in English and Hindi, opening with the student's name | FAM-1 | e2e + human | P4 |
| 13 | Parental consent for an under-18 is recorded as an event before any sensitive sharing is possible | FAM-2 | e2e | P4 |
| 14 | Changes made offline reach the server after reconnecting, with no duplicates | SYN-1 | e2e + API | P5 |
| 15 | Every identified request body inspected. With default settings, no sensitive field and no opportunity ID reaches the server. With basic consent, no sensitive-flagged opportunity ID does | SYN-2, DAT-2 | API + e2e | P5 |
| 17 | A student joins a class by code; the teacher signs in and sees both students' stage, counts, applications sent and stuck flags | TCH-0, TCH-1, PTH-6 | e2e | P5 |
| 18 | OpenAPI docs are published and match the running API | SYN-4 | CI | P5 |
| 19 | Audio never blocks a screen for more than 1.5 s; a missing or slow clip falls through the voice chain | VOI-1 | e2e | P3 |
| 20 | Per language, every UI prompt and shipped explanation has a voice route in the completeness report; no stitched sentences; every English item, and every Hindi item unless Hindi is descoped by ADR per `LNG-2`, reviewed with initials; every unreviewed pack labelled | VOI-2, VOI-3, AI-1, LNG-2 | Data | P3 |
| 21 | **Release check:** fails on any placeholder audio or text, and demo mode refuses to start with one (or with a pack that doesn't match the frozen release). **Warns**, never blocks, if fewer than 10 verified opportunities or any stage is uncovered | VOI-4, DEM-1, DAT-4 | Data + e2e | P7 |
| 22 | Ask answers cite a real pack opportunity; an invented one is dropped; if the answer contradicts the engine, the engine wins; no profile data in the request | AI-2 | API | P6 |
| 23 | Ask times out after 4 s and shows a saved answer; the kill switch turns Ask off without a redeploy | AI-2 | API + e2e | P6 |
| 24 | Online, a spoken English and a spoken Hindi question are each transcribed and answered aloud; offline, the mic is hidden and nothing breaks; sensitive questions are tap-only | VIN-1 | Human + e2e | P6 |
| 25 | Killing the app mid-interview loses no saved answer | APP-2, INT-5 | Human + e2e | P2 |
| 26 | A new data pack or language pack loads with no code change; the picker offers English and Hindi first, works offline, and switches every string | LNG-1, LNG-3 | Data + e2e | P3 |
| 27 | Demo mode: fixed clock, two personas, the seeded stuck student in the server's demo class; the phone reset plus the server reset give identical runs on the phone and in the teacher view; preflight turns red when any check fails | DEM-1, DEM-2 | e2e + API | P7 |
| 28 | Every screen shows a recoverable error state instead of a blank screen; errors are logged locally | DEM-3 | e2e | P7 |

**SHOULD (row 16 and rows 29–38), cut in the order of §15 if behind:**

| # | Behaviour | PRD | Type | Phase |
|---|---|---|---|---|
| 16 | Teacher and student writes never collide; the later write wins within a field *(moved from MUST in v4)* | SYN-3 | API | P5 |
| 29 | "Have you heard of this?" is recorded per opportunity and counted | PTH-3 | e2e | P2 |
| 30 | One real alumni voice note plays on its opportunity; consent on file | ALU-1 | Human | P4 |
| 31 | Interest cards reorder matches but never change a status | INT-4 | Unit | P2 |
| 32 | **Top SHOULD, cut last.** `tools/draft_translations` produces a complete pack for any language code with no code change (CI runs it on a second code with a stub translator, so there's no LLM call; not shipped). The Telugu sample pack downloads from the picker, then the whole interview runs in Telugu in airplane mode, labelled unreviewed unless reviewed | LNG-4 | Data + e2e | P3 |
| 33 | With consent, the teacher sees a student's matches and gaps; without, only counts | TCH-2, FAM-3 | e2e + API | P5 |
| 34 | A new app version never replaces the running one without the user agreeing | APP-3 | e2e | P7 |
| 35 | App code downloaded to the phone stays under 400 KB compressed *(raised from 200 KB by ADR-0037)* | APP-4 | CI | P7 |
| 36 | Pathway steps link to official learning content where it exists; none invented | PTH-4 | Data | P2 |
| 37 | A student who can't move sees no opportunity that needs relocation | ENG-6 | Unit | P1 |
| 38 | The student's recorded name (3 s at most) is stored encrypted and opens the family summary | PRO-3 | e2e + unit | P4 |

**Moved to horizon 2:** hash-checked, all-or-nothing pack activation (v2 row 24); reviewed regional packs; teacher recommendations.

**v3 rows 39–68 (added Fri 20 Nov; `docs/FEATURES_V3.md`, PRD §12, ADR-0034).** Proved by their own gates, `make gate-v3a` … `gate-v3d` and `make gate-v3`, which also require every row green at the v3 baseline (`docs/STATE.md`); the P0–P10 gates above don't change. Owners, layers and human checks are in `docs/TEST_PLAN.md`.

| # | Behaviour (short form; full text in `docs/TEST_PLAN.md`) | PRD | Type | Phase |
|---|---|---|---|---|
| 39 | Token pairs meet WCAG AA in light, dark and high contrast; no hex outside `tokens.css` | UI-1 | Unit | A |
| 40 | Theme follows the device, switches without reload or flash, survives restart offline | UI-1 | e2e | A |
| 41 | No Citi word or "sign on" anywhere in the built app (word-bounded) | UI-2 | CI | A |
| 42 | Landing at 360 px: no horizontal scroll, ≥ 48 px targets, auth card in two screen-heights, notice from the pack, offline | UI-2 | e2e | A |
| 43 | Every image in `ASSETS.md`; landing images ≤ 400 KB; `alt` on every image | UI-3 | Unit + e2e | A |
| 44 | Shell header, navs, footer offline status and offline chip present by role and name | UI-4 | e2e | A |
| 45 | Accessibility settings apply instantly, announce, persist offline; no overflow at 200% | A11Y-1 | e2e | A |
| 46 | axe-core zero serious/critical on every R2 screen in both themes; keyboard order and focus ring | A11Y-2 | e2e | A |
| 47 | Auth card tabs and modes; last tab restored; "Need help?" | AUTH-1 | e2e | B |
| 48 | Student sign-up and log-in offline; picker shows only avatar and first name | AUTH-2 | e2e | B |
| 49 | Teacher sign-up, log-in, wrong password, rate limit, expiry; own classes only | AUTH-3 | API | B |
| 50 | Photo only in the vault, unreadable without PIN; picker shows avatar; edit re-runs matching | PROF-1 | Unit + e2e | B |
| 51 | Teacher profile; students see only name, designation, institution, badge | PROF-2 | API + e2e | B |
| 52 | Voice state machine per state; once per visit; mute per profile; no onboarding for returning users | VOX-1 | Unit + e2e | B |
| 53 | One of seven categories per opportunity; build fails otherwise; empty tab message; tabs never change status | DISC-1 | Data + e2e | C |
| 54 | Filters AND-combine, never change status, < 200 ms offline; offline search | DISC-2 | Unit + e2e | C |
| 55 | ≥ 2 verified PwD opportunities; UDID in checklist; disability answer stays on the phone | DISC-3 | Data + e2e | C |
| 56 | Expected deadline alerts on the demo clock; read state persists offline | NAV-1 | Unit + e2e | C |
| 57 | Useful Links HTTPS on the official allowlist, date checked, region-aware | NAV-2 | Data + e2e | D |
| 58 | FAQ 15–20 questions in English and Hindi, read aloud offline | NAV-3 | Data + e2e | D |
| 59 | *(cuttable)* Resources sourced; Download only with `download_allowed: true` | RES-1 | Data + e2e | D |
| 60 | **SHOULD, first.** ElevenLabs render: budget check, hash cache, route per prompt, offline, ≤ 6 MB per language | VOX-2 | Data + e2e | S |
| 61 | **SHOULD, second.** "Biggest unlock" equals a fresh engine run; document status vault-only | DOCS-1 | Acceptance + e2e | S |
| 62 | SHOULD. OTP and invite-code verification; honest badge | AUTH-4 | API + e2e | S |
| 63 | SHOULD. Tracker persists offline; syncs as counts only | TRACK-1 | e2e + API | S |
| 64 | SHOULD. "What if" never mutates the profile; equals a fresh engine run | DOCS-2 | Acceptance | S |
| 65 | SHOULD. "How we decide" offline with a verbatim pack quote | NAV-4 | e2e | S |
| 66 | SHOULD. Export with PIN and warning; delete leaves no trace; server erases | RIGHTS-1 | e2e + API | S |
| 67 | SHOULD. Printable checklist has no sensitive field unless ticked | TRACK-2 | e2e | S |
| 68 | SHOULD, cut first. Every faculty entry sourced or consented | RES-2 | Data | S |

### 14.3 CI order (`make ci`)

Lint and type checks → unit tests → pack build and personas → completeness report → size budget → offline end-to-end → API tests → OpenAPI check. `make release-check` adds row 21. **Red CI means nothing merges, especially after Fri 20.**

---

## 15. PHASE PLAN — Wed 18 to Mon 23 Nov

**Starting point (`docs/STATE.md`, Wed 18, 16:00).** §0's lead work is done but uncommitted. `docs/CONTRACTS.md` isn't started. P0–P10 haven't started, no MUST row is green and no content deadline has been met. The old Monday-to-Wednesday dates were replaced because Citi's schedule replaced our assumptions (ADR-0014). They aren't missed hard stops, so no `pN-partial` tags apply to them. **Every hard stop below is binding under §1.5.**

**The extra days are not build days.** §0 to RC1 is 51 hours (Wed 18, 17:00 to Fri 20, 20:00), against 59 in v4.2. Tiers, MUST rows and the cut order are unchanged, and nothing was added to scope. Expect to use the cut order. **Sat 21 and Sun 22 go to field testing and the deck.** The only code on those days is the top 3 problems found in the field, each through the §1 loop with a regression test.

**Daily rhythm:**
- Build days Wed 18 – Fri 20: sheet exports at 13:00 and 21:00 (§8.3), and **merge and phone-check slots at 13:00, 18:00 and 22:00** (§1.6). Wed 18 has only the 21:00 export and the 18:00 and 22:00 slots.
- **Checkpoints at Wed 22:00, Thu 20:00, Fri 17:00, Sat 20:00 and Sun 17:00:** 15 minutes, with `STATE.md` read out (what's green, what's red, what's blocked) and cut decisions taken under §1.5. The Sat and Sun checkpoints also cover field results and the deck.
- Check for anything from Citi at 09:00, 13:00 and 18:00 every day through Mon 23 (§18).

**Teammates** (§1.6):
- **contracts-drafter (Fable):** drafts the contracts, Wed 17:00–19:00.
- **core-engine (Fable):** engine, timing, the crypto module and the sync-payload rule, from Wed 19:00. Shut down at the P1 gate.
- **core-tools (Opus 5.5):** data tooling and translations, from Wed 21:00. Takes over core fixes after P1.
- **app (Opus 5.5):** screens, voice, demo.
- **server (Opus 5.5):** sync, teacher, Ask.
- **reviewer (Opus 5.5):** acceptance tests and review.
- **research (Opus 5.5):** data-sheet template, drafted rows and `tools/verify_quotes`, from Wed 19:00.

The lead runs the machine gates. Kaustav runs every gate and every human check that's his.

| When | Phase | Depends on | Work (stream) | Machine gate: must exit 0 | Human check (who) | Content (owner, deadline) | Hard stop |
|---|---|---|---|---|---|---|---|
| **Wed 18, 17:00–19:00** | **§0 Bootstrap (finish)** | — | Already written, waiting for Kaustav's bootstrap commits: operating files, `BRIEF.md`, `CANVAS.md`, ADRs, `TEST_PLAN.md`, `docs/team/`, agent-team settings, the project scaffold. Remaining: Kaustav runs the bootstrap commits, which create `integration`, and fixes B-004; the Fable contracts-drafter writes `CONTRACTS.md`, which also confirms Fable can be spawned; the lead reviews it; the drafter commits it through the script | — | — | **Mentor contacted today, the last day of the mentorship window (Kaustav, 17:00).** Citi follow-up sent (§18, Kaustav, 17:00). Usage plan checked (PRD Q12, 17:00). Data-sheet template (research teammate, **19:00**) | Wed 19:00 |
| **Wed 18, 19:00–21:00** | **P0 · Foundation** | §0 | App shell installable and working offline, deployed URL; device-check page, run on the test phone, a second phone and a laptop's Chrome, testing English, Hindi and Telugu text-to-speech offline, speaking on a screen change without a fresh tap, English and Hindi speech recognition, storage persistence, audio, Android version (app). API `/health` deployed with keep-alive (server). The reviewer writes the acceptance tests for P1 and P2 from the PRD. | `make gate-p0`: CI green; offline-reload e2e passes both ways; deployed URLs respond | App installs and reloads in airplane mode on the test phone; device-check results in `STATE.md`; voice tier chosen in ADR-0004 (Kaustav) | Hindi reviewer named (Kaustav) and Telugu facilitator found (Sowmiya), **Wed 22:00** (PRD Q2) | Wed 21:00 |
| **Wed 19:00 – Thu 15:00** | **P1 · Data pipeline + engine** | §0: contracts and scaffold (not P0's app shell) | `build_pack` (pandas) with validation, sensitive flag, timing checks, completeness report (core-tools); engine with statuses, gaps, timing on an injected clock, ranking, tiered adaptive question; the crypto module and the sync-payload rule, with unit tests (core-engine, on Fable; shuts down at the gate). Quick LLM check (core-tools). | `make gate-p1`: pack builds; rows 4, 6, 7, 8, 9 (and 37) pass on current personas; engine coverage ≥ 90%; the crypto and payload-rule unit tests pass | Data team reads 3 results aloud against the source text and agrees (Rishi, Isha) | Rows drafted by the research teammate, then verified by Rishi and Isha: 6 verified opportunities + 6 personas (**Thu 10:00**); 10 verified and the demo-date timing list (**Thu 16:00**); 10 personas (**Thu 22:00**, Isha) | Thu 15:00 |
| **Wed 21:00 – Thu 18:00** | **P2 · Student flow, offline** | P0; contracts (fixture pack until P1 is green) | Language and region picker; profiles with picture and PIN, stored through core's crypto module; class code entry; tiered interview; matches; "Why?"; opportunity detail; pathway, checklist, Prepare now, "I applied", hand-off; "heard of this?"; interest cards (app) | `make gate-p2`: rows 1, 2, 3, 5, 10, 11, 25 pass with the network off (29, 31, 36 if built); accessibility review run (`design:accessibility-review`) | A persona's full journey on the test phone in airplane mode, by someone who didn't build it (Sowmiya, Thu evening) | English prompt list frozen (Kaustav, **Thu 16:00**) | Thu 18:00 |
| **Wed 21:00 – Fri 13:00** | **P5 · Sync + backend + teacher** | P0; event list in contracts | Outbox sync, API, database, OAuth2 password-flow login (ADR-0010), class codes, teacher view as a route in the app, OpenAPI, demo class with the seeded stuck student and a server reset (server) | `make gate-p5`: rows 14, 15, 17, 18 (and 16, 33) | A change made offline on the phone appears for the teacher after reconnecting (Kaustav) | — | Fri 13:00 |
| **Thu 15:00 – Fri 17:00** | **P6 · AI layer (thin)** | P1 pack; P0 server | Ask, the voice assistant, with guardrails, saved answers, kill switch and spoken replies (server); mic button through the voice-in provider (app) | `make gate-p6`: rows 22, 23, 24 | Ask 5 real questions in English and 5 in Hindi; answers are correct and cite the right opportunity (a human team member, Fri evening) | — | Fri 17:00 |
| **Thu 18:00 – Fri 10:00** | **P3 · Voice + languages** | P2 screens exist | Voice chain on the chosen tier, background per-file fetch with "Ready offline ✓", language-pack loading and switching (app). Explanation drafts plus Hindi and Telugu translations by Thu 20:00; pre-rendered audio if the device check needs it (core-tools). | `make gate-p3`: rows 19, 20, 26 (and 32), unreviewed items allowed until the content deadline | Flow speaks end to end in English and Hindi on the test phone in airplane mode (Kaustav) | English review (a human team member) and Hindi review (named reviewer), initials per item, **Fri 12:00**. Telugu review only if a speaker is free | Fri 10:00 |
| **Fri 20, 10:00–14:00** | **P4 · Family + consent + alumni** | P3 code | Family summary in the family's chosen language; consent events; recorded-name clip (SHOULD); alumni clip slot (app) | `make gate-p4`: rows 12, 13 (and 30, 38) | Summary understood by an adult, if the field sessions allow (Sowmiya, Sat–Sun) | Alumni recording with written consent (Sowmiya, **Fri 12:00**, SHOULD) | Fri 14:00 |
| **Fri 20, 14:00–20:00** | **P7 · Hardening + demo mode + RC1** | P4; P5 and P6 at green or partial | Demo personas, fixed clock, reset, preflight, error states (app). Stress tests: kill mid-write, clear storage, deploy then go offline, low storage (reviewer). RC1 review of `app/core/` by a freshly spawned Fable teammate (§1.6). | `make gate-p7` + `make release-check`: every MUST row green or descoped by ADR; rows 21, 27, 28 (and 34, 35); **RC1 tagged and deployed by 20:00** | The full demo 3 times in a row on the test phone without a crash (Kaustav) | **Demo video v1** recorded 20:00–22:30 (Kaustav narrates; Sowmiya records). Deck numbers filled from `metrics/` after RC1 (track D) | **Fri 20:00** |
| **Sat 21, 09:00 – Sun 22, 17:00** | **P8 · Field sessions + fixes** | RC1 | Usability sessions **Sat and Sun, 09:00–12:00**, with real rural testers (§17) (Sowmiya leads, the Telugu-speaking facilitator attends, a team member runs the phone). Fixes from Sat 12:00: **only the top 3 problems across both days, no new features**, each through the loop with a regression test (teammates). | `make gate-p8`: field-test file complete (even if n is small); every fix has a test; full matrix still green | n real rural testers recorded, however small, with the language each used (Sowmiya) | `metrics/field-test.json` (Sowmiya): Saturday's results **Sat 20:00**, final **Sun 14:00** | Sun 17:00 |
| **Mon 16 – Sun 22 (throughout)** | **P9 · Citi's Round 2 window** | — | Citi's protocol and the mentor rules (§18) run alongside every phase. Submission per Citi's instructions. | `make gate-p9`: every new Citi requirement's test green | — | — | Citi's deadline; if none is given, Sun 18:00 |
| **Wed 18 – Sun 22** | **D · Deck track** | Words: none. Numbers: RC1 and `metrics/` | Citi's 8-section deck (§19.2–19.3): outline Wed, full draft Thu, numbers Fri after RC1, finished Sat, one field-number refresh Sun (Isha, Rishi) | Every number traces to a `metrics/*.json` field (checked by hand against the file) | Kaustav signs off the deck (**Sat 22:00**) | One-page Q&A sheet (Isha, Kaustav's sign-off **Sun 12:00**) | Finished **Sat 22:00**; field numbers **Sun 16:00** |
| **Sun 22, 18:00 — DEPLOY FREEZE** | **P10 · Rehearsal** | P8 | RC2 tagged and deployed by 18:00 **only if the P8 fixes are green**; otherwise RC1 stands. No deploys after. Demo video v2 18:00–19:00 only if the app changed. **Deck rehearsals 19:00–22:00** over a real video call: each presenter does two timed runs, then the Q&A drill (§19.4, §20). | `make gate-p10`; preflight passes on the demo phone and the backup | Two clean rehearsals within time, by each presenter | — | Sun 22:00 |
| **Mon 23** | **Presentation** | — | Run sheet in §19.5. Citi's window 11:00–14:00; results 20:00 | — | — | — | — |

**If behind at a checkpoint, cut SHOULD and COULD items in this order:**
1. Voice interview mode (`AI-4`).
2. Learning links (`PTH-4`).
3. Relocation (`ENG-6`).
4. Update prompt and size budget (`APP-3`, `APP-4`).
5. The conflict test (`SYN-3`).
6. The model check: use the first model that works.
7. Interest cards (`INT-4`).
8. Consent-based teacher detail (`TCH-2`).
9. The recorded name (`PRO-3`): the voice says the typed name instead.
10. The alumni voice note (`ALU-1`): say so if asked.
11. "Heard of this?" (`PTH-3`).
12. **On-demand regional packs (`LNG-4`, with the Telugu sample), last, because the Telugu sample carries a canvas promise.**

**MUST items are only descoped by ADR (§1.5), as a last resort.** Hygiene goes first, then items Citi's brief names, in this order:
1. The stub-language part of row 26. The district pack and the picker stay.
2. Encryption at rest (`PRO-2`). The PIN gate stays, and the judge answer changes to "PIN-gated now, encryption next".
3. Voice input (`VIN-1`, replaced by suggested-question buttons). It's named in the brief.
4. Ask (`AI-2`). It's named in the brief; the build-time explanations stay.

Each descope updates §20.

**Never cut:**
- The offline student flow: picker, profiles, interview, engine with gaps and timing, pathway, "I applied".
- The English and Hindi packs.
- The family summary.
- The teacher view.
- The honesty rules in §1.1.

---

## 16. TEAM DIVISION

**The build is solo** (ADR-0011). Kaustav is the only developer, leading an agent team (§1.6). The human team members do only the work that needs a human. **Mentor: Vel Iyappan Punamalai**, reached only through Kaustav (§18).

| Person | Owns | Hours this week | Proves it with |
|---|---|---|---|
| **Kaustav Chakraborty** (developer, team lead, orchestrator) | Every technical decision; the agent team and the human gate checks; `BRIEF.md`, `CANVAS.md`, `PRD.md`, `CONTRACTS.md`; the English prompt list; **all contact with Citi and the mentor**; video narration; deck sign-off; all tier decisions. **Unavailable Mon 23, 10:00–13:00 (exam)** | 6+ a day, Wed 18 to Sun 22 | Every gate, P0–P10 |
| **Rishi Vivek Choudhary** (data, deck) | Scholarships: entry, sources, timing, pathways; checks Isha's entries; demo-date list; **deck draft with Isha, sections 4, 5 and 7**; rules questions in Q&A; second backup presenter | Evenings, plus Thu | P1 data gate; persona results; track D |
| **Isha Ukey** (data, deck, backup presenter) | NAPS establishments, ITI and POLYCET data, test personas; checks Rishi's entries; **deck draft with Rishi, sections 1, 2, 3, 6 and 8**, including the unit-economics table from real prices; the one-page Q&A sheet; **backup presenter** (§19.4; Kaustav confirms) | Evenings, plus Thu, plus Sun evening | P1 data gate; 10 personas by Thu 22:00; track D |
| **GV Sowmiya** (users and field) | The Telugu-speaking facilitator, the optional Telugu review, the alumni voice note, consent forms, discovery and field sessions, `metrics/discovery.json` and `metrics/field-test.json`; records the demo video; field questions in Q&A; keeps everyone updated on every decision | Evenings, plus Sat and Sun mornings | P4 and P8 human checks |
| **Reviewers** (named by Kaustav on Wed 18) | The English review and the Hindi review, with initials per item, by Fri 12:00 | About 2 hours each | Row 20 |
| **Vedhesh A** | Open (PRD Q11): proposed as phone operator for the demo and Monday's preflight, and second data checker this week | — | — |

**Coordination rules:**
- The checkpoints in §15 are the team's meetings. Kaustav runs them.
- A task still in progress after half a day gets cut down or reassigned. For an agent, that means restarting it on a smaller task.
- Only Sowmiya enters field-test and discovery numbers, and only into the results files. The deck copies from those files.
- **Agent output never counts as a human check.** Data checking, reviews and phone checks are done by people.

---

## 17. FIELD TESTING WITH RURAL STUDENTS — what's still possible

**Where we are:** no recruiting or discovery has happened. Citi's dates give us Sat 21 and Sun 22 for field sessions, and that is where the extra days go. A small, honest set of sessions is possible. A large one isn't, and we won't pretend otherwise.

**Who:** real rural students from Guntur-area villages, never campus stand-ins.
- **Students 18 and over** at an ITI, polytechnic, junior college or degree college that serves rural areas. They're adults, so their own informed consent is enough, and ITI and polytechnic students are exactly the apprenticeship audience.
- **Class 9–12 students** only through a school, with a teacher present and a consent slip signed by a parent. That's not realistic this week; it's horizon 2.
- **1–2 village teachers** if reachable.
- **For discovery and the alumni voice only** (not usability results): adults from rural backgrounds who took a pathway, such as campus electricians and technicians who are ITI graduates. Label them as what they are.

**Discovery interviews, Wed 18 – Fri 20, evenings (no build needed):** Rishi and Isha, with the Telugu-speaking facilitator leading the conversation. Villages around campus (such as Inavolu) and ITI and polytechnic students around Mangalagiri and Guntur, approached directly after class. Rules:
- **Adults only:** confirm 18+ before anything else.
- **A one-page consent script in Telugu,** read aloud: who we are, what it's for, that nothing personal is recorded without permission, that they can stop any time.
- **College ID on you,** and the Telugu-speaking facilitator leading.
- **10 minutes:** what scholarships, apprenticeships or exams they've heard of; who they ask for advice; whether they share a phone; what stopped them last time.
- **Their WhatsApp number (with permission),** to invite them to the weekend sessions.

Target: at least 5 discovery interviews. Notes go in `metrics/discovery.json`.

**Usability sessions, Sat 21 and Sun 22, 09:00–12:00, on the deployed build (RC1 on Saturday, RC1 or a green fix build on Sunday):** venue and named testers confirmed by **Thu 19, 20:00** (PRD Q10). ITIs and colleges may be shut at the weekend, so book named people and a place rather than relying on catching students after class. Target: at least 3 rural testers each day.
- Testers pick their language in the picker. Record which one, and whether its pack was reviewed. Telugu testers use the Telugu pack only if `LNG-4` has shipped, and the results say whether it was machine-translated.
- On the test phone in airplane mode, the tester tries to: create a profile, find one opportunity, say back in their own words what step is missing, and play the family summary.
- **Measure:** finished without help (yes / no); time to first match; could they explain the gap back (yes / no); share of matches they hadn't heard of; one sentence in their own words.
- Testers answer as themselves or use a persona card. Sensitive answers never leave the phone. No photos of minors.

**Results** go into `metrics/field-test.json`, with the number of testers, where and when. The deck takes its numbers only from that file.

**If access fails:** report the real number, however small, including zero. If zero, the deck says "usability testing with rural students is our next step" and makes no field claim. **Never present campus students as rural users.**

---

## 18. CITI'S ROUND 2 WINDOW — 16–22 NOV PROTOCOL

The window is the build. Citi's own words are in `docs/BRIEF.md` §1–§5.

1. **Wed 18, by 17:00:** Kaustav sends Citi one follow-up covering what's still open (PRD Q1, Q13, Q14): the deck submission deadline and format; whether a live demo is allowed inside the 10 minutes; whether code must be submitted; confirmation of the slot after 13:30; whether a team member other than the lead may present if needed, with Isha copied on slot messages; and the finale venue.
2. **Check for anything from Citi or PAT VIT-AP at 09:00, 13:00 and 18:00 each day through Mon 23.** Copy it into `docs/BRIEF.md` under "PoC window additions" within the hour, without phone numbers or email addresses.
3. **Triage within 2 hours:** already met / small (data or flag) / medium (one screen) / large. Record the plan and any tier changes in `STATE.md` and `DECISIONS.md`.
4. **Each new item starts with an acceptance test**, then the loop in §1. New work goes behind feature flags.
5. **Large items:** build a working thin slice (data plus one screen) and name the rest as next steps in the deck. Don't break the demo path to chase completeness.
6. **If no deadline arrives by Thu 19, 12:00, assume everything is due Sun 22 at 18:00:** the deck as a PDF, the demo video link, and the public repo with its README and OpenAPI docs.
7. **The build shown is the one deployed at the freeze.** Citi's build window runs to Sun 22, so tested fixes before 18:00 are inside it. RC1 stays deployed unless the P8 fixes are green. If Citi sets an earlier code deadline, the green build at that moment is what we submit.
8. **Honest timeline line** in the README and deck: "Repo set up on 15–16 Nov 2026; built inside Citi's Round 2 window (16–22 Nov)", with the build dates kept true to `STATE.md`.

### Mentor protocol (Citi's rules, `docs/BRIEF.md` §5)

- **Mentor: Vel Iyappan Punamalai** (Citi's table lists him as "Punamalai, Vel Iyappan"). His number stays in Kaustav's email and never enters this repo.
- **Only Kaustav contacts him.** No other team member and no agent does.
- **Every connect is agreed with him first, then scheduled.** Frequency and format are whatever the two of them settle on.
- **Citi's mentorship window is 16–18 Nov, so it closes today.** Kaustav contacts him today and asks what time he can give, and whether he is open to a short check before the deck is final.
- **Come prepared** with progress (read from `STATE.md`), ideas, and specific questions. The first three: does our deck story land against Citi's 8 sections; live demo or recording in a 10-minute slot; which risks will judges press hardest.
- Kaustav records useful feedback in `STATE.md`, and anything that changes requirements in `DECISIONS.md`.

---

## 19. THE PRESENTATION — the deck leads; the demo sits inside section 6

### 19.1 Format (Citi's)

**Mon 23 Nov, within 11:00–14:00 IST, virtual. 10 minutes to present, 5 minutes for Q&A.** The deck follows Citi's template exactly. The demo is optional in Round 2 and mandatory in Round 3. Our slot time isn't known yet.

### 19.2 Citi's 8-section template, with our time budget

| # | Citi's section | Time | What goes in | Source | Drafted by |
|---|---|---|---|---|---|
| 1 | Title Slide – College Name + Team Name + Program Name | 0:15 | VIT-AP University · Vibe Clauders · Citi India Hackathon celebrating Ada Lovelace Day (we read "Program Name" as the hackathon) | `BRIEF.md` | Isha |
| 2 | Agenda | 0:15 | The eight sections, one line | — | Isha |
| 3 | Meet The Team – Team Member details. Pls include Mentor name as well | 0:30 | Kaustav Chakraborty, Isha Ukey, Rishi Vivek Choudhary, Vedhesh A, GV Sowmiya, each with a role. **Mentor: Vel Iyappan Punamalai** | `BRIEF.md` §3, §16 | Isha |
| 4 | Problem Statement – Goals + Approach + Defined Success Measure | 1:30 | The gap, one ASER figure, one real discovery line if we have one. Goals from PRD §2.1. Approach: a rules engine on the phone, through the teacher. **Success measure: applications sent** (`PTH-6`), then the share of matches a student hadn't heard of | PRD §1, §2.1, §8 | Rishi |
| 5 | Architecture + Wireframe/POC + Tech stack | 1:30 | Offline-first architecture, "the rules decide, the LLM explains", real screens from the app, the stack and why | §5, §6 | Rishi, with Kaustav |
| 6 | Data Points + Demo [Optional for Round 2 - Mandatory for Round 3 (if shortlisted)] | 3:30 | **0:45 data points** from `metrics/`, then **2:45 demo** (§19.6) | `metrics/*.json` | Isha |
| 7 | Risk & Challenges | 1:00 | The real ones, stated plainly: Telugu pack status, machine-translation limits, data coverage, field sample size, the OAuth shortcut | §21, `DECISIONS.md` | Rishi |
| 8 | Outcomes + Benefits + Impact + Lessons Learnt | 1:30 | What we measured, who benefits, next steps, lessons. **The business model and unit economics go here:** the template has no business slide, and Business Value is 15% of the score | `metrics/*.json`, real price lists | Isha |
| | **Total** | **10:00** | Then 5:00 of Q&A | | |

### 19.3 Deck track (D in §15)

The deck is a primary deliverable, not a by-product of the demo. **Isha and Rishi draft it Wed–Thu and finish it Fri–Sat. What goes in it is Kaustav's call.**

| When | Milestone | Who |
|---|---|---|
| Wed 18, evening | Outline in Citi's order, with section owners, in one shared file | Isha, Rishi |
| Thu 19, by 22:00 | **Full draft:** every section's words. Every number is a labelled slot naming its `metrics/` file and field | Isha, Rishi |
| Fri 20, after RC1 (20:00) | Slots filled from `metrics/tests.json`, `perf.json` and `languages.json`; real screens from RC1; unit-economics table from real price lists | Isha, Rishi |
| **Sat 21, by 22:00** | **Deck finished:** discovery numbers and Saturday's field numbers in, timed read-through at 10 minutes, **Kaustav signs off** | Isha, Rishi, Kaustav |
| Sun 22, by 16:00 | The one permitted change: field numbers refreshed from the final `metrics/field-test.json` (due 14:00). PDF exported, stored on two laptops | Isha |
| Sun 22, 19:00–22:00 | Rehearsals (§19.4) | Everyone |

**Rules:**
- **Every number comes from a `metrics/*.json` file** (§1.1). Today those files hold only scaffold results, so Wed–Thu drafting is words and labelled slots. A slot with no file behind it by Sun 16:00 is removed, along with its claim.
- **Data verification outranks the deck on Wed and Thu.** Isha and Rishi also carry the opportunity and persona deadlines, and the deck's numbers depend on that work.
- Campus students and team members are never presented as rural users (§17).

### 19.4 Who presents

**The clash.** Kaustav has a university exam on **Mon 23, 10:00–13:00**, inside Citi's 11:00–14:00 window. He has asked Citi for a slot after 13:30. Citi hasn't confirmed it.

| Situation on the day | Who presents | Demo in section 6 |
|---|---|---|
| Citi confirms a slot at or after 13:30, and Kaustav is on the call 5 minutes before it | **Kaustav** | Live on the phone if Citi allows it; otherwise the recorded video |
| Any slot before 13:30, no confirmed slot, or Kaustav isn't on the call 5 minutes before | **Backup presenter** | The recorded video only |

**Backup presenter: Isha Ukey** (proposed, because Isha co-writes the deck and has no live-demo duty). **Second backup: Rishi Vivek Choudhary.** Kaustav confirms the name by **Wed 18, 22:00**, after checking that neither has an exam or class on Mon 23 between 10:00 and 14:00, because a university exam may affect them too.

**What the backup does:**
- Presents the whole deck in 10 minutes and plays the **recorded demo video** in section 6. No live demo.
- Answers Q&A with the **one-page Q&A sheet**. Rishi takes data and rules questions; Sowmiya takes field questions.
- If a question goes beyond the sheet, says what is known and offers a written answer from Kaustav afterwards. Never guesses.

**The one-page Q&A sheet** is drawn from §20. Isha drafts it on Sat 21, using the true version of every *(conditional)* answer from `STATE.md` and `metrics/`; Kaustav signs it off by **Sun 12:00**. It must cover: did you test with real rural students; how do we know eligibility is right; most windows are closed, so what's the point; why English and Hindi, and where is Telugu; what can the teacher see; how do you protect minors' data; is your LLM open source; how do you make money; isn't this just My Career Advisor or Skill India Digital Hub; who built this and when; why isn't your team lead presenting.

**Rehearsal, Sun 22, 19:00–22:00, over a real video call:** Kaustav twice and the backup twice, each timed to 10 minutes plus a 5-minute Q&A drill from the sheet. The backup's runs play the video through screen share, and a listener confirms the sound carries.

### 19.5 Monday 23 Nov run sheet

| Time | What | Who |
|---|---|---|
| 08:30 | Preflight on both phones; deck PDF and demo video open on two laptops | Phone operator (Vedhesh if available, otherwise Rishi) |
| 09:30 | Kaustav posts the latest slot status, then goes offline for the exam | Kaustav |
| 10:30 | API warm-up and a test call | Phone operator |
| 10:45 – our slot | Backup presenter and team on standby, watching for Citi's messages | Isha, Rishi, Sowmiya |
| 13:00 | Exam ends | Kaustav |
| 13:30 onward | Earliest slot Kaustav can take (§19.4) | Kaustav or Isha |
| 20:00 | Results, by mail to the college. If we advance, §25 starts | Kaustav |

### 19.6 The demo segment, 2–3 minutes

**The recorded video is the baseline.** **Video v1** is recorded from RC1 on Fri 20, 20:00–22:30; **v2** on Sun 22, 18:00–19:00, only if the app changed. Under 3 minutes, phone screen captured with `scrcpy`, the app's own voice audible, English voice-over, captions. Upload where Citi says, or unlisted on YouTube or Drive with the link in the README, and keep a local copy on both laptops.

**State:**
- Demo mode loads the frozen pack and two personas, with the clock fixed at **Mon 23 Nov, 11:00 IST**, so every run is identical.
- One tap resets to the starting state. Run it before every rehearsal and recording.

**Personas** (fictional; the final story is set from the Thu 16:00 demo-date list, §8.2):
- **Lakshmi**, 16, Class 10, shares her mother's phone, can't relocate, uses English. Shows: a scholarship result with its gap and "Why?" quote, the POLYCET path as **Prepare now**, the family summary, and, if `LNG-4` shipped, one tap to Telugu for her mother.
- **Ravi**, 19, ITI electrician, needs income within 6 months; his family moved to Guntur from Bihar for work and speaks Hindi, so he uses Hindi. Shows: a NAPS apprenticeship at a real Guntur establishment, the checklist, "I applied", the teacher view.
- **Fallbacks, decided Thu 16:00:**
    - If no Guntur NAPS listing is open on the demo date, Ravi's "I applied" uses whichever verified opportunity for ITI graduates is open.
    - If nothing in the pack is open, both personas show Prepare now and the narration says why. We don't fake an open window.
- **The demo class on the server** holds a third fictional student, seeded as inactive for more than 7 days on the demo clock, so the teacher view shows someone genuinely stuck (`DEM-1`).

**Rows the demo segment actually touches:** 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 14, 15, 17, 19, 21, 22, 24, 27, plus 32 if the Telugu pack ships. Build these first within MUST. The other nine MUST rows (6, 7, 13, 18, 20, 23, 25, 26, 28) protect correctness and judge answers but aren't seen in the segment.

**Script.** If it runs long, shorten the narration first; the 2:45 limit wins.
1. **Airplane mode on, on camera.** Lakshmi picks English, opens her profile with her picture and PIN, and answers by taps with spoken prompts.
2. **Matches:** a near-match with its gap played aloud; "Why?" shows the official sentence.
3. **POLYCET: Prepare now.** What to get ready before the window opens. The family summary plays. If the Telugu pack shipped, one tap switches it to Telugu for her mother, labelled machine-translated if unreviewed.
4. **Switch to Ravi** on the same phone, in Hindi: the NAPS apprenticeship, its documents, "I applied".
5. **Airplane mode off:** sync. The teacher view shows both students and applications sent, flags the seeded student who has gone quiet, and shows no caste or income.
6. **Online extra:** a spoken Hindi question to the voice assistant, answered aloud with the opportunity it came from.

The old "deep dive" now lives in the deck: architecture in section 5, one rule with its source quote and the field numbers in section 6, what the teacher can and can't see in section 7 or Q&A, and cost per student and price per placement in section 8.

### 19.7 Preflight, call setup, fallbacks and roles

**Preflight screen, 10 minutes before any live run or recording** (`DEM-2`): every one of these must show a green tick.
- App version matches the frozen release.
- Data pack matches.
- Demo voices work in English and Hindi (device or pre-rendered); no placeholder; the "Ready offline ✓" badge is showing.
- Storage marked persistent.
- The server's demo class is reset, with the seeded stuck student present.
- Engine passes all personas on the phone.
- App reloads with the network off.
- API answers within 1 second (this also warms it up).
- Ask answers, or its saved answer is ready.
- Battery above 80% and on charge.

**Call setup:**
- For a live run, the phone is mirrored to the laptop over USB with `scrcpy`, which also carries the phone's audio. **Audio forwarding needs Android 11 or later:** check the test phone's version in P0. If it's older, run the audio-heavy parts in the laptop's browser in phone view, which carries audio natively.
- **The laptop's internet must not come from the demo phone,** because airplane mode would cut the call. Use Wi-Fi or a second phone's hotspot.
- A team member on a second laptop confirms the judges can hear the deck, the video and the app's voice.

**If something fails:** backup phone (preflighted) → the app in the laptop's browser in phone view → the video → section 6's data points alone, then move on. The presenter calls the switch; the phone operator does it.

**Roles when Kaustav presents:** Kaustav presents and takes product questions. The phone operator runs the phone and the fallbacks. Rishi takes data and rules questions. Sowmiya takes field questions and keeps time. Isha is on the call, ready to take over, and watches sound and picture.

**Roles when the backup presents:** Isha presents. Rishi takes data and rules questions and advances the video if needed. Sowmiya takes field questions and keeps time. Vedhesh, if available, watches sound and picture and flags problems privately.

---

## 20. JUDGE Q&A — including the hard ones

**Answer only with what's true at the time.** Rows marked *(conditional)* have two versions: use the one that matches `STATE.md` and `metrics/`.

| Question | Answer |
|---|---|
| Your canvas said Flutter. Why a web app? | So judges and teachers can open it from a link, and because React is on Citi's evaluation matrix. It installs to the home screen and works fully offline. An Android wrapper is a two-hour step if needed. |
| Where's the on-phone classifier from your canvas? | We had no training data to build one honestly. The PoC uses interest cards that map straight to official trade names and only reorder matches, never decide them. A learned model comes once real usage data exists. |
| Is your LLM open source? | Open weights, run through a hosted inference API. *(conditional)* Chosen by a blind test graded by team members in English and Hindi, results in the repo / Chosen for availability this week; the blind test is next. |
| How do we know the eligibility is right? | Every rule shows the official sentence it came from, and every rule was entered and checked by two people. Want to see one? |
| Most of these windows are closed in November. What's the point? | That's exactly when a rural student falls behind. The app shows when each window opens and which documents and steps to finish now, taken from the official notification, so they're ready on day one. *(conditional)* And Ravi's [opportunity] is open today / Nothing in our pack is open this week, which is exactly the situation the app is built for. |
| What happens offline when a student speaks? | Taps and the phone's own voice (or audio made at build time) carry the whole flow offline. Speaking is an online extra for questions. *(conditional)* It runs through a swappable speech provider, with Bhashini or an open Indic model as the target / The test phone couldn't recognise [language], so the PoC offers suggested questions for it; the provider interface is ready. |
| Isn't the browser's speech recognition closed source? | Yes, and it's behind an interface for exactly that reason: the PoC proves the flow; swapping to Bhashini or an open Indic speech model is one provider. |
| Did you test with real rural students? | *(conditional)* Yes: [n] testers and [n] discovery interviews in [places], on [dates], numbers from our results files / Not yet with the app. We ran [n] discovery interviews; usability testing with rural students is the first job of prototype week. We won't show numbers we don't have. |
| What can the teacher see? | Each student's stage, counts, applications sent and who is stuck. Never caste, income or documents, and no match that would reveal them, unless the student (or a parent, for under-18s) consents. |
| How do you protect minors' data? | Eligibility runs on the phone, so sensitive answers never leave it without consent. Parental consent is recorded for under-18s; full verifiable consent under the DPDP Rules is next. |
| Where's the education part? | The pathway: every route goes through the exam or course that gates it, with links to official free learning. We don't build another course library; we get students into the courses and seats that already exist. |
| How do you make money? | Sponsors pay per verified placement; state skill missions license the teacher dashboard; employers pay per apprentice; teachers sell modules and keep 80%. Students never pay. Our price-per-placement assumption and cost per student: [from the deck, computed from real prices]. |
| Isn't this just My Career Advisor or Skill India Digital Hub? | They stop at a career suggestion or a listing for users who already know what to search for. We go to the application, offline, by voice, through the teacher, with the family included. |
| Your canvas promised an offline Telugu interview. Why English and Hindi? | So the same app scales across India and anyone can evaluate it; regional languages are packs. *(conditional)* Telugu is one tap away and runs offline, machine-translated and labelled as such / The Telugu pack didn't make this build; it's a translation job on the same pipeline, and first in prototype week. |
| Hindi, for a Guntur pilot? | We chose English and Hindi first so the same app scales across India and anyone can evaluate it; regional languages are packs. The cost is real: most Guntur families speak Telugu first, so the Telugu pack is what serves them, and we'll tell you plainly where it stands. Our sample data is Guntur's; another district is a data pack. |
| Is your login OAuth2? | Yes: the OAuth2 password flow with signed tokens, documented in our OpenAPI spec. It's a PoC shortcut. Current OAuth security guidance (RFC 9700) says not to use that flow, so production moves to authorization code with PKCE. |
| Who built this? | *(true at the time)* Kaustav built it, directing AI coding agents under a test-first loop. The team checked every rule by hand, reviewed the translations and ran the field sessions. |
| When did you build this? | We set up the repo on 15–16 Nov and built the app inside your Round 2 window, mostly from 18 Nov to 22 Nov. What you're seeing is the build deployed at our freeze on 22 Nov. *(Keep the dates true to `STATE.md` on the day.)* |
| Can we see it live? | *(conditional)* Yes, here it is on the phone / You'll see a recording of the real app in section 6, made from the deployed build; the link stays live for you to try after this session. |
| Why isn't your team lead presenting? | *(only if the backup presents)* Kaustav has a university exam during this window. He built the app and stays available for follow-up questions in writing. |
| Who was your mentor, and what changed because of the mentoring? | Vel Iyappan Punamalai. *(conditional)* [one real change from the session, from `STATE.md`] / *(say nothing beyond his name if no session took place)* |

---

## 21. RISK REGISTER

| Risk | Likelihood | Impact | Mitigation | Decide by |
|---|---|---|---|---|
| 51 hours to RC1, nothing built, nothing committed | Certain | High | MUST/SHOULD tiers, timebox rule (§1.5), one developer leading an agent team (§1.6), cut order (§15) | Every checkpoint |
| Kaustav's exam clashes with the presentation window | Certain | High | Late slot requested; named backup presenter, recorded video, Q&A sheet, two rehearsals (§19.4) | Slot: Sun 12:00. Backup name: Wed 22:00 |
| The backup presenter or other team members also have an exam or class on Mon 23 | Unknown | High | Kaustav checks each person's Monday timetable before confirming; Rishi is second backup | Wed 22:00 |
| Citi doesn't allow a non-lead to present | Low | High | Ask in today's follow-up (PRD Q13); if refused, press for a late slot | Thu 12:00 |
| Mentorship window closes before any connect happens | High | Medium | Kaustav contacts the mentor today with specific questions (§18) | Wed 17:00 |
| Citi's deck, demo or code rules differ from our assumption | Medium | High | Follow-up today; everything submittable by Sun 18:00; check for news 3 times a day | Thu 12:00 |
| Isha and Rishi are overloaded: data verification and the deck peak on the same days | High | High | Data first on Wed–Thu; deck draft is words and slots; Vedhesh as second data checker (PRD Q11) | Wed 22:00 |
| No Hindi reviewer or Telugu facilitator by Wed 22:00 | Medium | High | Kaustav names the reviewer today; Sowmiya finds a facilitator among VIT-AP classmates; without a facilitator, no field session | Wed 22:00 |
| Usage limits pause the agent team | Medium | High | Check the plan today (PRD Q12); the §1.6 pause order; demo-path rows first | Wed 17:00 |
| One human bottleneck: commits and phone checks pile up | High | High | Fixed slots; 3–5 teammates; the task hook and the reviewer pre-check every task | Every slot |
| Teammates step on each other's files or contracts in the shared checkout | Medium | Medium | Strict folder ownership; shared files and contracts belong to the lead, and the commit script refuses files outside the caller's folders | Wed 19:00 |
| Fable can't be spawned as a teammate, or a teammate silently falls back to the lead's model | Low | Medium | The contracts-drafter spawn at 17:00; check every teammate's model in the agent panel; fall back to Opus with an ADR | Wed 17:00 |
| The lead session ends and in-process teammates aren't restored | Medium | Medium | Spawn prompts in `docs/team/`; `STATE.md` as the ledger; respawn per work block | Every block |
| Machine-translated Telugu reads badly to Guntur testers or judges | Medium | Medium | Label it; review if a speaker is free; never call it reviewed | Fri 12:00 |
| Application windows closed on presentation day | High | Medium | Timing states and Prepare now; persona fallbacks in §19.6 set from the official dates | Thu 16:00 |
| Data verification slower than planned | High | High | 10 minimum; central schemes first; unverified rows drop out automatically | Thu 16:00 |
| No real rural testers reachable at the weekend | High | Medium | Discovery evenings; named testers booked by Thu; report the real number, including zero | Thu 20:00 |
| Test phone lacks offline English or Hindi voices, or speech recognition | Medium | Medium | Device check in P0; pre-render fixed prompts at build time; `VIN-1` fallback | Wed 21:00 |
| LLM provider access, or English and Hindi quality, poor | Medium | Medium | Try 2; build-time explanations are human-reviewed; Ask has a saved answer and a kill switch | Thu 12:00 |
| Free hosting asleep during review | Medium | Medium | Always-on plan or keep-alive through Mon 23 Nov, and through Mon 30 Nov if we advance; the core flow needs no server | Fri 20:00 |
| Judges can't hear the video or the phone's audio over the call | Medium | High | Test screen-share audio in rehearsal, with a listener; Android 11+ for `scrcpy` audio, or the laptop browser | Sun 19:00 |
| Fatigue causes late regressions | High | Medium | Deploy freeze Sun 18:00; red CI blocks merges; fixes only with regression tests | Sun 18:00 |
| Personal numbers or addresses reach the public repo | Medium | High | `docs/source/citi-r2/` is gitignored; `BRIEF.md` omits them; decide on the workbook before the repo goes public (B-003) | Before the repo goes public |
| Classes and exams clash for the data and field team | Medium | Medium | Evening content slots; one named owner per deadline; misses escalated at checkpoints | Each checkpoint |

---

## 22. SKILLS AND PLUGINS — when to load what

These are installed in this environment. Skills guide the work; they never replace a test, a gate or a human check.

| When | Skill | For |
|---|---|---|
| Every task in the §1 loop | `superpowers:test-driven-development` | Failing test first |
| Writing or changing an ADR | `agent-skills:documentation-and-adrs` | Decisions with their reasons, in the existing ADR format |
| Before P2's first screen | `frontend-design:frontend-design` | Visual direction for low-literacy, picture-first screens |
| Before Thu 16:00 | `design:ux-copy` | Short, plain wording for prompts, then translated and reviewed by people |
| P2 gate | `design:accessibility-review` | Contrast, tap targets, screen-reader labels |
| P1, P8 | `data:validate-data` | Checking the pack and the field-test numbers, alongside `tools/build_pack`, the data tests and double entry |
| P1 privacy boundary, P5 sync and sign-in | `agent-skills:security-and-hardening` | Crypto, consent checks, request bodies, tokens |
| Any 2nd failed repair cycle | `superpowers:systematic-debugging` | Structured debugging before the 3rd attempt |
| Before any task or phase is called green | `superpowers:verification-before-completion` | Fresh evidence for every claim |
| RC1 review (Fri afternoon) | `agent-skills:code-review-and-quality` | Independent review of `app/core/` and the privacy boundary |
| Deck, if Kaustav wants one built or edited with Claude | `anthropic-skills:pptx` | Editable slides. Numbers still come only from `metrics/` |

---

## 23. DEFINITION OF DONE — the PoC is ready when

- [ ] Every MUST row (1–15 and 17–28) is green in CI or recorded as passed on the phone, or descoped by an ADR with the matching §20 answer updated.
- [ ] The canvas promises (§3.2) work on the test phone in airplane mode, except any descoped and said so.
- [ ] Every opportunity in the pack has a source URL, a quote, timing with sources and two checkers' initials. At least 10, with every stage covered, or the real numbers stated in an ADR.
- [ ] Discovery and field-test results, whatever their size, are in `metrics/`, or the deck makes no field claim.
- [ ] The deck follows Citi's 8-section template, names the mentor in "Meet the Team", fits 10 minutes, and has Kaustav's sign-off.
- [ ] Every number in the deck and video comes from a results file.
- [ ] Every language pack shows its review status; English is reviewed, and Hindi is reviewed or labelled unreviewed by ADR (`LNG-2`).
- [ ] The 2–3 minute demo video (v1 or v2) is recorded, stored on two laptops and playable with sound over screen share.
- [ ] The backup presenter has rehearsed the whole deck with the video and the one-page Q&A sheet.
- [ ] Preflight is green on the demo phone and the backup; two clean rehearsals are done by each presenter.
- [ ] Repo is public with MIT licence, README (with the honest timeline line) and OpenAPI docs.
- [ ] `STATE.md` shows every phase green or partial with its red rows resolved or descoped; `BLOCKERS.md` is empty or resolved.

---

## 24. THE ONE THING TO REMEMBER

Most teams will demo a chatbot that talks about careers. We demo a phone in airplane mode that takes a rural student from a few taps to a real opportunity in their district, explains in a language they choose exactly what's missing and when they can apply, tells their family, and shows their teacher who needs help without exposing who they are, with every rule traceable to an official source. If we reach real rural students this weekend, their results go in too; if we don't, we say so. **Build that path first, prove it at every gate, cut everything else before you cut it, and never claim what we haven't shown.**

---

## 25. ROUND 3 — prototype week, 24–29 Nov, and the finale on 30 Nov (only if we advance)

Results arrive **Mon 23 Nov at 20:00**, by mail to the college. If Vibe Clauders advances: first record any judge or mentor feedback in `BRIEF.md`, and confirm the finale venue (PRD Q14). **The demo is mandatory in Round 3.** **Finale: Mon 30 Nov, 12:00–16:00, in person; final results at 15:30.** Then restore, in this order, each through the same loop and gates:

1. **Field tests with rural students** on the weekend of 28–29 Nov, including Class 9–12 through a school with parental consent. Target: at least 8 students and 2 teachers.
2. **Resumable district-pack download** with per-file hashes, activating only when complete (v2 row 24).
3. **A reviewed Telugu pack and more reviewed regional packs,** plus district packs for other states.
4. **Teacher recommendations** and the offline teacher view.
5. **Offline voice notes,** transcribed at the next sync, and the voice interview mode (`AI-4`) if not done.
6. **More data:** 15 to 25 opportunities, 25 personas, a second district pack.
7. **The online interest conversation and embeddings,** if the judges value AI depth.
8. **Finale preparation:** a live demo on physical phones, printed source quotes for judges, a deck refreshed from `metrics/`, and travel booked once the venue is known. Move the demo clock to the finale date through an ADR, with the personas re-worked by hand.

Every Round 3 item gets PRD requirement IDs and matrix rows before any code is written.
