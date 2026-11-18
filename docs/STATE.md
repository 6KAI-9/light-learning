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

---

## contracts-drafter — draft ready for the lead's review (Wed 18 Nov)

- **Phase:** §0 Bootstrap.
- [x] Spawn check: working directory is this checkout; raw `git commit --dry-run` is blocked by the guard hook.
- [x] `docs/CONTRACTS.md` drafted: all seven sections, plus open questions for the lead.
- [ ] Lead review and revisions.
- [ ] Commit through `scripts/commit-green.sh` after the lead approves.
- **Next action:** wait for the lead's review comments.
- **Open blockers:** none. Twenty open questions are in `docs/CONTRACTS.md` §8; the first four affect the demo path or a gate.

## core-engine — not spawned (Wed 19:00)

## core-tools — not spawned (Wed 21:00)

## app — not spawned (Wed 19:00)

## server — not spawned (Wed 19:00)

## reviewer — not spawned (Wed 19:00)

## research — not spawned (Wed 19:00)

---

## Phase ledger (gates, ROADMAP §15)

| Phase | Hard stop | Gate | Status | Tag | Red rows at hard stop |
|---|---|---|---|---|---|
| §0 Bootstrap | Wed 19:00 | — | in progress (lead part written; commits and contracts pending) | — | — |
| P0 Foundation | Wed 21:00 | `make gate-p0` | not started | — | — |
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
