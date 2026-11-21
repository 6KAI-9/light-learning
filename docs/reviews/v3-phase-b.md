# Review: v3 Phase B acceptance tests (rows 47, 48, 50, 51, 52, e2e halves)

Reviewer, Sat 21 Nov 2026. Written **before** the app implements them (CLAUDE.md task loop step 2). Every finder is by role and accessible name (FEATURES_V3 section 0 rule 7); the names are in the header of `tests/e2e/support/auth.ts` and were sent to the app teammate. Expected wording and values come from FEATURES_V3 (AUTH-1, AUTH-2, PROF-1, PROF-2, VOX-1), CONTRACTS 6.5 and 6.11, and the hand-worked fixture personas, never from the app's output.

## What each spec proves

| Row | File | Proves |
|---|---|---|
| 47 | `tests/e2e/auth-card.spec.ts` | Student and Teacher tabs (Student selected on a first visit); inside each, Log in and Sign up modes that switch `aria-selected`; "New here? Sign up" under Log in and "Already have a profile? Log in" under Sign up, in both tabs; the Teacher tab's fields (Email and Password; and the AUTH-3 sign-up fields); "Need help?" is a link to a `faq` URL; the last tab used survives a reload and an offline reload; the card says "Log in" and "Sign up", never "Sign On". Run at 360 px. |
| 47 | `tests/e2e/profile-teacher.spec.ts` (teacher card block) | Teacher sign-up sends exactly the CONTRACTS 6.11 body and then the 6.5 form-encoded token request; a weak password, a taken email, a wrong password and the sixth attempt (429) each show an alert and sign nobody in. |
| 48 | `tests/e2e/auth-student.spec.ts` | After "Ready offline" and with the network off: sign-up (details, PIN typed twice) and log-in work and make no `/v1/` call; a second student signs up from the picker; each picker tile is the first name and one static avatar image (no blob, data, canvas or video) and shows no birth year, class or district; the plain `profiles` store still holds only ID, first name, picture and last-used time and no detail in readable form; Bala's PIN cannot open Asha's profile; a PIN confirmed differently makes no profile and the pad restarts; "Forgot PIN?" says the profile cannot be recovered and that a teacher can help later. |
| 50 | `tests/e2e/profile-student.spec.ts` | With a photo set the picker still shows only the avatar and the profile row has no new field; the photo shows after the PIN; "Delete photo" brings the avatar back and stays gone after locking; the profile screen shows avatar, details and "x of y steps done"; editing class or stage re-runs matching (A and L stop being eligible, B stays near, M stays eligible, and back again); editing the birth year re-runs matching (D near to eligible and back); an edit survives locking. The unit half (photo unreadable in storage without the PIN) is core-engine's. |
| 51 | `tests/e2e/profile-teacher.spec.ts` | The teacher profile shows name, designation, institution, type, district, every class with its code, office hours, and the badge for each verification kind (none, seed, email, invite); a profile with no hours and no classes shows no "null" or "undefined"; the profile request carries the teacher's token. A student in a class sees only name, designation, institution and badge, fetched with no credentials, and never asks for the private profile. The API half (row 49 and 51) is server's. |
| 52 | `tests/e2e/voice-prompts.spec.ts` | No profiles: a welcome line, once. Profiles but none unlocked: the "welcome back, tap your picture" line, once, and no onboarding line. Unlocked and unfinished: greeted by name with the "finish the questions" line. Finished: name, number of matches and number closing soon (read from the visible list and the hand-worked timing table). Logging in an existing profile never speaks an onboarding line on any screen of the visit. Variants never repeat across consecutive visits. Re-rendering (theme, panel, resize) does not repeat a prompt. No VOX-1 prompt starts while another utterance is playing. Mute is remembered per profile (Asha muted, Bala not). A Mute button is on every screen. |

## Not proved, and why

- **Returning after 7+ days** and **variants fixed in demo mode** need a second clock and a demo switch the e2e build lacks. The app's unit test carries them.
- **Photo unreadable in storage without the PIN**: core-engine's unit half.
- **Camera capture** (`capture` input): a headless browser has no camera; only the gallery input is exercised. A human phone check is needed.
- **The Teacher sign-up and log-in run against a stand-in** (`support/teacher-mock.ts`, shapes from CONTRACTS 6.5, 6.6, 6.11), not the live API, so the screens can be checked apart from the server. The server's own behaviour (Argon2id, 5 per 10 minutes, 12-hour expiry) is row 49 in `tests/api/`.
- **Class creation by a signed-up teacher** is not in phase B (ADR-0040), so the profile's classes come from the stand-in's seeded accounts.
- **Under-18 family consent step** inside sign-up (AUTH-2 step 5) is not asserted: FEATURES_V3 does not say where the step sits and no row names it.

## Rules at risk

- No mocked unit under test: the stand-in replaces the server, not the app. No hard-coded expected value taken from output: statuses are Asha's hand-worked ones (`tests/fixtures/src/personas.mjs`), badge wording is AUTH-4's, the PIN prompts are fixture sentences. No photo of a real person: `support/png.ts` draws a flat colour block.
- The prompts are device speech in the fixture pack. Spec 52 checks what the app asked the synthesiser to say, whole fixture sentences, never stitched (VOI-3).

## Baseline specs moved to the AUTH-2 sign-up (done, Sat night)

`tests/e2e/support/flow.ts` follows the app's committed sign-up (`fe3b287`): `createProfile` fills the details screen (first name, picture, birth month and year, class or stage; defaults are Asha's hand-worked 2009-03 and Class 12) and types the PIN twice. No baseline assertion changed; the steps to reach the same state did.

**One requirement change, not a weakened test.** FEATURES_V3 AUTH-2 step 2 collects birth month and class or stage at sign-up, and the engine never asks an answered field, so the interview no longer asks `q_fixture_stage` or `q_fixture_birth_month`. `ashaWalk` is therefore the hand-worked walk (`tests/fixtures/cases/interview-walk.json`) minus those two steps; every other step keeps its hand-worked order and answer, and Asha's statuses, timing and gaps are unchanged. Three follow-ons, each citing that clause:
- The fixture's clip-only item (CONTRACTS 7.4, row 19) moved from `prompt.q_fixture_stage` to `prompt.q_fixture_gender`, the first question now asked, so row 19 still has a clip-first unslotted item at the start of the walk. `interview.spec.ts`, `voice-chain.spec.ts` (comment) and `standing-answers.spec.ts` (tier 1 question) name it.
- FAM-3 (`consent.spec.ts`): the age-22 student's birth date, January 2004, is now given at sign-up (`createProfile(..., { birth: '2004-01' })`) instead of in the interview. The assertion (grantor is self, no parent step) is unchanged.
- Fixture data: the second district needed an `f_education_stage` question (the sign-up reads its "Class or stage" choices from it; the interview never asks it), and the fixture language packs gained the 59 phase B keys the app added to `strings-needed.csv` so no sign-up line falls back to English.

## Row 26 allowance (ADR-0043)

The AUTH-2 details screen adds two selects whose options are not pack items: the Intl month names and the four-digit birth years. The lead ruled (ADR-0043) that exactly those are exempt from "every visible line of a language page is a pack item"; the select labels must still be pack items. `tests/e2e/support/lines.ts` encodes only that: it drops a line only when it is an option of a select labelled birth month whose text equals `Intl.DateTimeFormat` for the page's language and that option's month, or an option of a select labelled birth year that is four digits, one line per option. Anything else, including a differently worded option or the labels, still counts. `language-packs.spec.ts` and `language-offline.spec.ts` use it (6 of 6 row 26 specs pass).
