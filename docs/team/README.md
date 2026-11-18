# docs/team — spawn prompts for the agent team (ROADMAP §1.6)

Teammates load `CLAUDE.md`, skills and MCP servers, but **not the lead's conversation**, and they **aren't restored when a session resumes**. Each work block is a fresh lead session that respawns the team from these files, with `docs/STATE.md` as the handover. Lead-owned: only the lead edits them.

| Role | Model | Spawn | Shut down | Owns |
|---|---|---|---|---|
| [contracts-drafter](contracts-drafter.md) | **Opus 5.5, if needed** | Wed 18 Nov 17:00 | once `docs/CONTRACTS.md` is committed, by 19:00 | drafts `docs/CONTRACTS.md` |
| [core-engine](core-engine.md) | **Opus 5.5, only for `app/core/` fixes** | Wed 19:00, once contracts + scaffold are committed | at the P1 gate, Thu 19 Nov 15:00 | `app/core/`, `tests/data/personas/` |
| [app](app.md) | **Sonnet 5.5, high effort** | Wed 19:00 | — | `app/screens/`, `app/providers/`, `app/demo/`, app shell and service worker |
| [server](server.md) | **Sonnet 5.5, high effort** | Wed 19:00 | — | `server/`, `tests/api/` |
| [reviewer](reviewer.md) | **Sonnet 5.5, high effort** | Wed 19:00 | — | `tests/e2e/`, `tests/acceptance/`, `tests/fixtures/`, `docs/reviews/` |
| [core-tools](core-tools.md) | **Sonnet 5.5, high effort** | Wed 21:00 | first in the usage-limit order (§1.6) | `tools/`, `tests/data/pack/`, `data/packs/` |
| [research](research.md) | **Sonnet 5.5, medium effort** | Wed 19:00 | after the 10 opportunities are drafted | `tools/verify_quotes/`, `data/drafts/` |

**How the lead spawns one:** "Spawn a teammate named `<role>` on model `<model>`. Its spawn prompt is everything under `## Prompt` in `docs/team/<role>.md`, verbatim." Use the model names **exactly as Kaustav's `/model` list shows them**. "Opus 5.5" matches it. **Spawn each teammate with the model and effort in the table (ADR-0024).** Use Haiku only for mechanical subagent jobs such as link checks and formatting.

**Right after each spawn, check:**
1. The agent panel shows the named model. If it shows another model, record that in `docs/DECISIONS.md`.
2. Its working folder is this checkout (ask it to run `pwd`).
3. **contracts-drafter only:** a `git commit --dry-run` from it is denied (ADR-0017). Agents commit only through `scripts/commit-green.sh`.

Keep **at most 3 teammates running at once** (ADR-0024): app, server and core-tools first, then reviewer and research as one goes idle. Shut down any teammate not in use: an idle in-process teammate's cache expires after 5 minutes. Every task the lead creates carries `Verify:` lines (CLAUDE.md), or the TaskCompleted hook won't let it close. The same lines go to `scripts/commit-green.sh --verify`.
