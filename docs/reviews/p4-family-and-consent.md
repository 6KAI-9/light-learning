# Review note: P4 family summary, consent, recorded name (rows 12, 13, 38)

PRD IDs: FAM-1 (row 12), FAM-2 (row 13), FAM-3, PRO-3 and PRO-2 (row 38).
Specs: `tests/e2e/family-summary.spec.ts` (3 tests), `tests/e2e/consent.spec.ts` (4 tests), shared steps in `tests/e2e/support/family.ts`; `tests/e2e/name-clip.spec.ts` (4 tests, RED, uncommitted).

## Rows 12 and 13: the screens were already built, so the specs pass. Proof they can fail
Written from the PRD with expected sentences from the fixture's own summary strings and Asha's hand-worked top match (A), they passed on first run once two spec faults were fixed (the family pack loads after the tap, so wait for its text; the spoken count included arrival prompts, so count from the tap). Fault injection on a scratch copy (real `app/` untouched):

| Fault | Result |
|---|---|
| Opening sentence loses the student's name | caught (row 12, both languages) |
| Top-match sentences removed | caught (row 12, both languages) |
| Consent buttons enabled without the parent's confirmation | caught (row 13) |
| Sensitive rule removed from core `eventAllowedForSync` only | **not caught**: the app's own `allowed()` in `sync.ts` is a second guard. Core unit tests own that rule |
| Both guards removed (sensitive sent without full consent) | caught (2 row 13 tests) |

My first Basic-consent test was vacuous (it marked "I applied" before consent, so nothing was ever queued); I rewrote it to consent first, which is what exposed the second guard above.

## What they prove
- Row 12: offline, in English and in Hindi (family language different from the student's), the summary opens with Asha's name, names the best match in the family's language, and each sentence is spoken as its own utterance, in order, ending with the closing sentence. A family language not on the phone says so and speaks nothing.
- Row 13: Asha (17 on the fixture clock) cannot record any consent level until a parent or guardian confirms; no sensitive-flagged result is sent before the consent event, the `consent_recorded` event has a lower seq than a flagged result, and who consented (`granted_by`) never appears on the wire; Basic keeps a flagged result off the wire while an unflagged one is sent. FAM-3: an 18+ student consents for themself with no parent step.

## Row 38 (red until app builds it)
PRO-3 asks for a 3 s capped recording, stored encrypted, that opens the family summary. Nothing is built, so `name-clip.spec.ts` fails at the missing `record-name` control. DOM hooks proposed to app (family screen): `record-name`, `name-clip` (`data-state`, `data-ms`), `play-name-clip`, `delete-name-clip`. The spec uses the browser's fake microphone, checks the cap (3000 ms), scans IndexedDB for readable WebM, Ogg and WAV headers and for a separate `name_clip` record, and checks the summary plays the clip first and nothing is spoken before it. The exact encrypted-record shape and whether the opening sentence is still spoken after the clip are app's design; the spec does not fix them.

## Not proved
A real phone's microphone and the voices (human checks in the plan), a parent understanding the summary (field session), the "about one minute" length, the server's handling of consent (API tests).

Rules at risk: none found. The Basic and Full tests read the phone's outgoing request at the network edge only.

Verdict: rows 12 and 13 **pass**; row 38 **not yet built**.

## Update: row 38 built (app-3, `ee7099f`); spec committed
`name-clip.spec.ts` passes 4 of 4 against the real build. Fault injection (scratch copy): recorder cap tripled (all 4 fail), clip not played first in the summary (summary test fails), audio stored in plain next to the sealed record (encryption test fails), delete that only hides the clip on screen (failed at first: my delete test did not reload, so I added a lock, unlock and re-open check, which then catches it). Verdict for row 38: **pass**.
