# Round 2 deck: data points

**Generated** by `docs/deck/build-deck.mjs`. Every number the deck shows, with the file and field it was copied from (CLAUDE.md: never type a number the app or the tests produce). Check each by hand against its file before sign-off.

| Data point | Value | Source file | Field | Caveat |
|---|---|---|---|---|
| Opportunities in the pack (quotes machine-checked, ADR-0028) | 11 | `data/packs/guntur-v3/manifest.json` | opportunity_count |  |
| …with an official source URL and quoted sentence | 11 of 11 | `data/packs/guntur-v3/opportunities.json` | opportunities[].source.url + source.quote, counted |  |
| …of which scholarships | 9 | `data/packs/guntur-v3/opportunities.json` | opportunities[].type == "scholarship", counted |  |
| …of which entrance exams | 2 | `data/packs/guntur-v3/opportunities.json` | opportunities[].type == "entrance_exam", counted |  |
| …flagged sensitive (synced only with consent) | 11 of 11 | `data/packs/guntur-v3/manifest.json` | sensitive_count |  |
| MUST matrix rows green | 27/27 | `metrics/tests.json` | by_tier.MUST.green / total |  |
| SHOULD matrix rows green | 10/11 | `metrics/tests.json` | by_tier.SHOULD.green / total |  |
| Automated test results in the last rows report | 2,018 | `metrics/tests.json` | tests_seen |  |
| App code, gzip | 161.5 kB | `metrics/perf.json` | app_size.gzip_bytes |  |
| App code budget | 400 kB | `metrics/perf.json` | app_size.budget_bytes |  |
| Engine, slowest persona | 1.39 ms | `metrics/perf.json` | engine.max_ms | Node on the machine that ran the tests (a laptop or CI), not the test phone |
| Engine budget | 100 ms | `metrics/perf.json` | engine.budget_ms |  |
| Cold open with the network off | 228 ms | `metrics/perf.json` | cold_open.ms | chromium at 393x727, network off, CPU slowed 4x, on the machine that ran the tests; not the test phone |
| Cold open limit | 3 s | `metrics/perf.json` | cold_open.limit_ms |  |
| Cold open CPU slowdown | 4× | `metrics/perf.json` | cold_open.cpu_slowdown |  |
| Languages shipped (non-fixture packs) | English + Hindi | `metrics/languages.json` | languages[] where fixture == false |  |
| Items per language pack | 335 | `metrics/languages.json` | languages[0].totals.total |  |
| Language packs reviewed | 2 of 2 | `metrics/languages.json` | languages[].review_status == "reviewed", counted |  |

**Field test:** `metrics/field-test.json` does not exist, so the deck makes no field claim (ROADMAP §17).
**Discovery:** `metrics/discovery.json` does not exist.

**Third-party figures** (slide 4) are not ours: ASER 2023 "Beyond Basics", as cited in `docs/PRD.md` §1.
