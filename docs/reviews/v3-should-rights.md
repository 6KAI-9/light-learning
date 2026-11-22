# Review: v3 SHOULD pass, RIGHTS-1 download and delete (row 66)

Reviewer, Sun 22 Nov 2026. Written before the app implemented it; names then adjusted to what app built (fixture keys `ui.rights_*`).

## What `tests/e2e/rights.spec.ts` proves

| Test | Proves |
|---|---|
| Download warns, asks the PIN | Tapping "Download my data" opens a panel (`export-confirm`) that shows the warning "This file is not protected by your PIN. Keep it somewhere only you can open." and the PIN pad, with no download yet; a wrong PIN shows the alert (`rights-wrong-pin`) and gives no file; cancelling (`rights-cancel`) gives no file. |
| Download content, offline | With the network off and the right PIN a real download named `light-learning-Asha.json` arrives; it is readable JSON laid out for a person, holding the first name, the sign-up details (2009-03, Class 12), an interview answer, the mark-sheet document answer, the "I applied" opportunity, the consent level, and never a PIN field or photo bytes. Asserted on the text, not on key nesting. |
| Delete asks the PIN | The confirm shows the warning and the PIN prompt; the PIN is the confirmation (no separate button, as built); a wrong PIN shows the alert and deletes nothing; cancelling deletes nothing. |
| No trace after delete | With two students on the phone, before deletion Asha's id is in the picker, vault and photo stores; after it (and after an offline reload) **no IndexedDB store, `localStorage` or `sessionStorage` holds her id or the string "Asha"** (every store is enumerated by `support/auth.ts` `storageDump`, so a store added later is covered); Bala's rows are all still there, the picker lists only him, and he can log in. |

## Not proved

- **The erasure event and the server erasing the pseudonymous profile's records** (second half of TEST_PLAN row 66): CONTRACTS has no delete event or endpoint, so there is nothing to assert yet; it is a contract decision for the lead and server's API test. A first draft of this spec asserted an event whose type matches `delet|eras`; it was removed, not weakened, because the event does not exist.
- The printable summary (FEATURES_V3 RIGHTS-1 mentions "a simple printable summary"), the FAQ line about DPDP rights, and the server erasing the pseudonymous profile's records (server's API test, row 66's API half).
- The name clip is not in the profile used here (it needs a microphone); its store is covered by the "every store" scan only if a clip exists. A human check or a clip-recording spec would close it.
- Cache Storage and the service worker hold no profile data by design; not scanned.
