# Review note: end-to-end cover for /class, /ask, /demo, /preflight

Spec: `tests/e2e/new-screens.spec.ts` (10 tests, production build, CPU 4x). Tags are PRD IDs (`[TCH-0]`, `[AI-2]`, `[DEM-1]`, `[DEM-2]`), deliberately **not** `[row N]`: rows 17, 22, 24 and 27 need the server, the real pack or a real phone, and these tests prove only the phone's side. They must not turn those rows green.

## What it proves
- Class code (TCH-0): two students on one phone join the same code offline and each keeps it; the join button needs six digits; erase works.
- Ask (AI-2): offline, no microphone, the privacy note shows and the saved answer appears without the 4 s wait; the request body is exactly the question (plus the viewed opportunity ID when on an opportunity), no first name, no Authorization header, no cookie; an answer citing an opportunity outside the pack is dropped; a contradicting answer shows the phone's result with its words; a 503 gives the saved answer with no error alert.
- Demo (DEM-1): on a test pack, demo mode refuses, names the fixture pack, and changes nothing.
- Preflight (DEM-2): with a test pack at least one check is red, the summary says not green, and every red check gives a reason.

## Fault injection (scratch copy, real `app/` untouched)
Added `language` to the Ask request and disabled the engine-wins branch: 3 Ask tests failed (request body twice, engine wins once). No-fault run: 10 of 10.

## Not proved
The real server, the live LLM, the microphone (VIN-1), the real frozen pack (demo mode actually starting, preflight all green), the teacher view and sync (row 17, P5). For Ask the server's reply is supplied at the network edge (`context.route`): the app's request, reconcile and display code run for real, but the server's own guardrails are the API tests' job.

Rules at risk: none found. The Ask request carries no profile data.

Verdict: **pass** for the phone's side.
