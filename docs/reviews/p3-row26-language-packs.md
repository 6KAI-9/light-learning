# Review note: row 26 language and district packs (LNG-1, LNG-3)

Spec: `tests/e2e/language-packs.spec.ts` (4 tests, green) and `tests/e2e/language-offline.spec.ts` (1 test, RED, uncommitted).

## What the green tests prove (production build, CPU 4x)
- The first-run picker lists English, Hindi, then the on-demand stub `qaa`, in that order, each in its own name, each with a speak button.
- Switching language from a screen in the same session changes every line of text to the Hindi pack's items (the only line without the marker is the language button, which shows the name in its own script), sets `html lang`, and makes no request for the data pack.
- A language pack the app has no code for (`lang-qaa-v1`, not bundled) downloads on demand, switches every line, is marked not reviewed, and survives an offline reload.
- A second district pack (`fixture_district_two-v1`) loads with no code change: its own first question, its own two opportunities, none of the first district's, with the network off.

## What is RED, and why it is an app fault, not a spec fault
`language-offline.spec.ts`: install in English, wait for "Ready offline", go offline, reload, open the picker, tap Hindi. The app shows "Something went wrong". I confirmed the cause with a scratch script: `prefetchBundledLanguages` runs only at boot and only when a language is already saved (`app/screens/state/content.ts:140`, `AppContext.tsx:143`). On a fresh install nothing is saved at boot, and `chooseLanguage` does not trigger it, so Hindi is downloaded only on the second launch. After one online reload the same switch works offline. PRD LNG-3 says the picker works offline and switching changes every string; a student who installs and goes offline in the first session cannot switch to Hindi. Sent to app with the test path.

Spec faults I fixed while writing it (not app faults): going offline before the district pack finished downloading; reloading from `/language`; reading the picker before it rendered.

## Does not prove
Telugu itself (not built yet); real review status of Hindi; picker speech on a real phone.

Rules at risk: none (no weakened assertion; expected strings come from the fixture rule and the stub's `[qaa] <key>` format).

Verdict: **fix needed (app): prefetch bundled languages after the first language choice.** Green tests: pass.

## Update: app fault fixed
App fixed the first-session prefetch in `1102a82` (`chooseLanguage` and `chooseDistrict` now start `prefetchBundledLanguages` without awaiting it). `language-offline.spec.ts` now passes unchanged and is committed. Verdict for row 26: **pass**.
