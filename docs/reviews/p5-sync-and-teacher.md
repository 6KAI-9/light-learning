# Review note: P5 sync and the teacher view (rows 14, 15, 17, 33)

PRD IDs: SYN-1, SYN-2, DAT-2, TCH-0, TCH-1, TCH-2, FAM-3, PTH-6.
Spec: `tests/e2e/sync-teacher.spec.ts` (5 tests). Harness: `tests/e2e/support/api.ts` and `support/e2e_server.py`.

## How it works
The spec starts the real FastAPI app on an embedded PostgreSQL (the same one the API tests use), with the fixture data pack, one fixture teacher who owns class 123456, and the seeded demo class 000000 with its stuck student Kiran. The phone is the production build; its `/v1` calls are forwarded from the browser to that server, and a switch cuts them off to stand in for airplane mode. Nothing on either side is mocked: the phone's outbox, consent and send code, the server's idempotence, privacy checks and class view, and the teacher screen all run for real. Teacher sign-in on the screen is the real password grant. All data is fake.

## What it proves
- Row 14: a student who joins a class offline is unknown to the server; after reconnecting and "Sync now" the server has exactly one record; the same events sent again are all answered `duplicate`, and the class view and counts do not change.
- Row 15: with default settings, no opportunity ID appears anywhere in any request (URL, query or body), every request carries only the contract's envelope fields and the payload fields allowed for its event type (CONTRACTS 5.2), and no birth month, category word or `granted_by` is on the wire. With Basic consent, none of the five sensitive-flagged opportunity IDs is sent, while an unflagged one is.
- Row 17: two students on one phone join the demo class; the teacher signs in on a separate browser and sees both with stage text, counts and their applications total (1 and 0), neither stuck, and the seeded Kiran stuck, with the flag.
- Row 33: without consent the teacher sees counts and "has not shared matches"; at Basic, the unflagged opportunity and no flagged one; at Full, the flagged one marked sensitive. The API response is checked too: no `matches` field without consent, no flagged ID at Basic.

## Fault injection (scratch copy, real code untouched)
| Fault | Caught by |
|---|---|
| Sensitive rule removed in core and in `sync.ts` | row 15 Basic test |
| Consent rule removed in core and `sync.ts` (IDs sent by default) | rows 14 and 15 default tests |
| Teacher view returns matches without consent | row 33 |
| Stuck flag never set | row 17 |
| A duplicate answered `accepted` | row 14 |
| Teacher view shows flagged matches at Basic | **not caught**: the server also refuses flagged events at Basic, so there is no flagged data to show; the API tests own that |
| Idempotence check removed | **not caught**: a database constraint still stops the second record; the visible result is unchanged, which is the right behaviour |

## Not proved
A real hosted server and database, real teacher OAuth (the PoC password grant is a documented shortcut, ADR-0010), the stuck rule on a real moving clock (the demo class uses its fixed clock), the offline teacher view (COULD), human checks (Kaustav with real phones).

Rules at risk: none found. Nothing sensitive reaches the server by default.

Verdict: **pass**.
