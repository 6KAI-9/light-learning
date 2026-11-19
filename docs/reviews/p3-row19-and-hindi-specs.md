# Review note: row 19 voice-chain spec and the Hindi spec fixes

PRD IDs: VOI-1 (row 19), LNG-1, VOI-3, ENG-5 (Hindi specs, rows 3, 5, 8, 11).

## Hindi specs: were the 5 failures spec faults?

I ran `hindi.spec.ts` before changing anything. All five failed as app's section says. For each, I checked the cause against the fixture, not against the app.

- Rows 5, 8 (x2), 11: **spec fault.** `openMatch` expected the English `name_en` in every language. The fixture Hindi pack translates opportunity names (`tests/fixtures/src/language.mjs`, `local.set(opportunity.name_key, ...)` run through the language's `render`), so Hindi must show the prefixed name. LNG-1 says every string switches. Fix: `openMatch` takes a `shown` function; Hindi specs pass `hi`. English specs are unchanged. The Hindi expectation is still derived from the English source plus the fixture's rule, not from app output.
- Row 3: **spec fault.** `prompt.q_fixture_stage` is the fixture's clip-only item (CONTRACTS section 7.4, VOI-1 tier 2): it has no device text, so the phone's voice is never asked. The old assertion required device speech. Now the spec requires that a clip plays and that device speech was not used for that prompt. This is not weaker: it proves the route VOI-1 prescribes for a phone without the voice. Device speech in Hindi is still proved by rows 5 and 11 (`spokenLines`).

No app fault was found. No assertion was removed or loosened. Result: 5 of 5 Hindi tests pass.

## Row 19 spec (`tests/e2e/voice-chain.spec.ts`)

Proves, on the production build with the CPU slowed 4x:
1. A hung device voice (utterance never starts) hands over to the pre-rendered clip within 1.5 s plus 1 s allowance, and the interview walk still finishes by taps.
2. A clip request that hangs forever does not block answering the question.
3. A 404 clip for a clip-only prompt ends in `text_only` within the budget; the words stay on screen and the answer buttons stay enabled.
4. Device voice hung and clip aborted: the step text stays readable and the Why screen opens.

Method note: the service worker caches the clips, so page routes cannot break them. The three clip-failure tests run with the worker blocked (`serviceWorkers: 'block'`); my first run showed the route was never hit, which is why. Offline behaviour is covered by other specs.

Does not prove: the real voices on the test phone (human check), the pre-render quality, or Hindi clips.
Rules at risk: none found. No stitched speech, no mocked unit under test (the chain is the real one; only the browser speech API is stubbed, as in existing specs).

Verdict: **pass**.
