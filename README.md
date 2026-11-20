# Light Learning

An installable web app that takes a rural student from "what could I do?" to an application they can submit, **offline**, by taps and spoken prompts, through the teacher they trust.

Built by Team Vibe Clauders (VIT-AP University) for the Citi India Hackathon 2026, Round 2 proof of concept. Pilot district: Guntur, Andhra Pradesh.

- **App:** https://light-learning.vercel.app
- **API docs (OpenAPI):** https://light-learning-api-3p53.onrender.com/docs. The API runs on a free plan and can take up to a minute to wake.

**Timeline:** the planning documents were written on 15–16 Nov 2026. The first commit is from 18 Nov, and the build ran from 18 to 20 Nov, inside Citi's Round 2 window (16–22 Nov).

## What it does

- **Checks real opportunities on the phone.** A rules engine on the phone checks scholarships and other routes in the student's district against their answers. It says whether they can apply, what's missing, and **when** they can apply. Every rule, date and amount traces to an official source URL and a quoted sentence.
- **Works with no network.** The core flow (the interview, matches, gaps, dates, checklist and family summary) runs with no network once the app shows "Ready offline". Ask, spoken questions and syncing need a connection.
- **Voice and pictures first.** Every sentence can be spoken in whole sentences, and the text and pictures are always on screen. The shipped packs use the phone's own voice. The app can also play pre-rendered clips (a stock synthetic voice, never presented as a person), but none are rendered into the shipped packs yet.
- **Languages.** English and Hindi ship complete, reviewed by the team. The pack format takes any language code, and `tools/draft_translations` builds the draft sheet for one. No machine translator is wired in yet, so today's drafts are marked placeholders, and any pack is labelled unreviewed until a fluent speaker reviews it. No Telugu pack ships yet, so most Guntur families aren't yet served in their first language.
- **Several students on one phone.** Each profile is locked with a 4-digit PIN, and its data is stored encrypted on the phone. This keeps a sibling out. It does not protect against someone who copies the phone's storage.
- **Brings the family in.** A one-minute spoken summary, and parental consent for students under 18.
- **Shows the teacher who is stuck.** By default, the teacher sees each student's first name, stage, counts and a stuck flag: no activity, or a gap left unresolved, for 7 days. The teacher never sees caste or income by default. With consent from the student, or a parent for students under 18, the teacher also sees matches and gaps. Opportunities flagged sensitive appear only at the "full" consent level, and the consent screen warns that they may reveal category or income.
- **Ask.** Students can ask a question in their own words. The answer comes only from the pack's records and always cites the opportunity. If the answer contradicts the rules engine, the rules engine wins.

**We count applications sent, not lessons finished.**

## How it is built

| Part | Stack | Where |
|---|---|---|
| App | React + TypeScript, Vite, a service worker for offline use, IndexedDB (Dexie) | `app/` |
| Rules engine | Pure TypeScript, deterministic, no system clock or randomness | `app/core/` |
| API | FastAPI + PostgreSQL: sync, teacher view, demo class, Ask | `server/` |
| Data pipeline | Python: data sheets → verified, hashed data and language packs | `tools/`, `data/packs/` |
| Tests | Vitest, pytest, Playwright on a phone-sized screen with the network off | next to the code, `tests/` |

**Privacy by default.** With default settings, a sync carries only a pseudonymous profile ID, the first name, the class code, the stage reached, counts by status, the total "I applied" count, a stuck flag and the last-active time. It includes no opportunity ID. Sensitive fields never leave the phone without a recorded consent event. Ask is anonymous: only the question and at most one opportunity ID. API keys stay on the server.

**The rules decide; the model only explains.** "I don't know" and "Prefer not to say" never count as a fail. They give "Need info".

## Measured, not typed

These figures are copied from the generated files in `metrics/`:

- **App code downloaded to the phone:** 142,835 bytes gzipped, against a 200,000-byte budget (`metrics/perf.json`).
- **Cold open with no network:** 226 ms against a 3,000 ms limit. Measured in Chromium with the CPU slowed 4x on the test machine, not on a phone (`metrics/perf.json`).
- **Rules engine, slowest persona:** 1.34 ms against a 100 ms budget. Measured in Node on the test machine, not on a phone (`metrics/perf.json`).
- **Languages:** English 335 of 335 items reviewed; Hindi 335 of 335 items reviewed, both by the team (`metrics/languages.json`).
- **Behaviour matrix:** MUST 27 of 27 rows green; SHOULD 9 of 11 rows green, with 2 not yet built (`metrics/tests.json`).

## Limitations

- **No rural field test yet.** Field-test figures will appear only once `metrics/field-test.json` has real entries.
- **No Telugu pack yet**, and the shipped packs have no pre-rendered clips (see above).
- **Ask, spoken questions and sync need a connection.** Ask answers come from Google Gemini's free tier. Questions are anonymous, but the paid tier is needed before real students use it.
- **Teacher sign-in uses the OAuth2 password flow as a proof-of-concept shortcut.** RFC 9700 says this grant must not be used, so production moves to authorization code with PKCE (`docs/DECISIONS.md`, ADR-0010).
- **The 4-digit PIN stops a sibling, not a forensic attacker.**

## Try the demo

Open `/demo` in the app. Demo mode loads the released pack, runs on a fixed clock (Mon 23 Nov 2026, 11:00 IST) so the dates match the presentation day, and uses a fictional demo class. Teachers sign in at `/teacher`. The demo teacher's password isn't published; ask the team.

## Run it locally

Needs Node 24 and [uv](https://docs.astral.sh/uv/).

```bash
make install   # npm ci, uv sync --locked, Playwright Chromium
make ci        # the full regression: lint, typecheck, unit, packs, size, offline e2e, API, OpenAPI
make build && make preview   # production build on http://localhost:4173
```

End-to-end tests always run against the production build, never the dev server, because the service worker behaves differently in dev mode. Offline is proven two ways: the browser's offline mode, and stopping the server and reloading.

## How data enters

Opportunities, questions and translations live as CSV exports in `data/sheets/`, which the data team maintains. `make pack` builds them into hashed packs in `data/packs/`. CI rebuilds the packs and fails if they differ from the committed copy, so `data/packs/` is never edited by hand. Nothing enters the app without an official source URL and a sentence quoted from it, and official quotes are kept verbatim, never translated.

## Repository guide

- `docs/PRD.md`: what we build and why, with requirement IDs.
- `docs/ROADMAP.md`: how and when we build it.
- `docs/CONTRACTS.md`: data shapes and the HTTP API.
- `docs/DECISIONS.md`: architecture decision records.
- `docs/TEST_PLAN.md`: the behaviour matrix that every phase gate checks.
- `docs/STATE.md`: where the build stands.

## Licence

The code is MIT-licensed; see `LICENSE`. Quotes from official notices in the data packs remain the issuing bodies' text, and each one links to its source.
