# Review: P7 goal question, family_circumstance, Hindi goal drafts, pre-rendered audio (V3, V4)

Reviewer, Fri 20 Nov 2026. Commits `1b6e774` T1, `6044c87` T2, `d0805a2` T3, `c912dca` T4 (core-tools). PRD IDs: INT-4, ENG-2, VOI-1, VOI-3, AI-1, LNG-4; rows 15, 19, 31; ADR-0003, ADR-0005, ADR-0030, ADR-0031.

I re-ran `npx vitest run app/core/engine/evaluate.test.ts` (25 pass) and `uv run --locked pytest tools/render_audio tests/data/pack/test_build_pack_family_circumstance.py` (all pass).

## T1 `1b6e774` interest fit also matches `type` (row 31): pass
- Change is one line, in the `interest_fit` count only. `status`, `visible`, `timing` and `prepare_now` are untouched. The new test `the card never changes any status or visibility` compares every result field except `interest_fit` with and without the card.
- A card matching a trade tag and the type counts once: the filter is per card (`cards.filter(tags => tags.some(...))`), so the test holds by construction.
- No existing expected value was changed (diff only adds a describe block and a type).
- Expected values in the new tests are set by the tests' own tags and the type they assign, not copied from output. Weak spot: the tests assign `type` onto fixture opportunities in code; the added acceptance test below reads the type from the committed fixture pack instead.
- Added `tests/acceptance/goal-card-type.test.ts` `[row 31]`, three tests on the fixture pack: fit is 1 exactly where the sheet's `type` equals the card tag; every field but `interest_fit`, the shown and See-all sets and the counts are unchanged; within one status and timing state a matching type is never listed after a non-matching one. All pass.
- Residual risk (not a fault): the real goal card tags are values of the closed `type` list. A typo in a tag fails silently (fit 0). The build should reject an `interest_tags` value that is neither a trade tag nor a `type` value; suggest core-tools add that check (a MAY).

## T2 `6044c87` `family_circumstance` (row 15, ADR-0005): pass
- The class joins `REVEALS_SENSITIVE`, hence `SENSITIVE_CLASSES` and `FLAGGING_CLASSES`. A condition on such a field, or a document revealing it, sets `sensitive: true` with reason `family_circumstance` (tests 1 and 2). The existing rule in `check_questions.py:101` makes any non-`none` class tier 3, and test 3 proves tier 1 fails the build. So a Swanath-like result is sensitive-flagged and syncs only at full consent.
- Fixture decision: I did not add a `family_circumstance` question to the fixture pack. Sync, teacher view and consent code read the flag from the pack and the only class name in app or server code is in `app/core/testing/fixture-pack.ts`, so no code path is class-specific. A new fixture class would shift persona expectations and the sensitive count that rows 15 and 38 already rely on. core-tools' overlay test covers the build rule. If the lead wants an end-to-end row 15 case for it anyway, it is a small, separate fixture change; say so.
- Dependency note: ADR-0031 item 2 is pending Kaustav. Data rows for Swanath must not enter `data/sheets/` before he approves, and the class is not in PRD §4's closed list until then.

## T3 `d0805a2` Hindi goal drafts (AI-1, LNG-4): pass
- Four rows (`q_goal` and three options) added with empty reviewer initials and date, so the build marks them `machine_translated`. Nothing presents them as reviewed.
- Hindi is not rendered to audio while unreviewed (see T4).
- Nit: `status.json` says `items: 308` but the CSV has 308 data rows now and had 304 before; the previous value 294 was already stale. Cosmetic; the count field should be generated, not typed (CLAUDE.md, no hand-typed numbers).

## T4 `c912dca` `tools.render_audio` and clip wiring (ADR-0030, VOI-1, VOI-3): pass, one fix suggested
- Only `reviewed` items render: `clip_text` returns None unless `review.status == "reviewed"` and the item is not a placeholder. Test `only_reviewed_items_are_rendered`.
- Slotted items render `no_number_text` only, never text with a number; one clip per item, a hash of key, text and voice; nothing is joined (VOI-3). Tests 99 and 107.
- `speech.audio` and the `prerendered` route are set together in `attach_clips`, and an invariant test covers it. The route order stays device then prerendered (row 19 chain).
- Key handling: read from `ELEVENLABS_API_KEY` only, sent in a header, never printed or written; the provider error text carries only the status code and the sentence. The tests use `httpx.MockTransport` for the external service, not the unit under test. No network in tests.
- `content_hash` stays reproducible with clips (test at line 183) and a second district build carries clips over.
- New rule for translations: a slotted non-English item is reviewed only if its `<key>.no_number` row is signed. Correct in effect, with one gap (fix suggested, below).
- Fix suggested to core-tools (SHOULD, not a gate): in `tools/build_pack/language.py::_reviewed`, `not plain` returns True. For a slotted item whose `.no_number` row is missing entirely, the item is marked `reviewed`, which contradicts the new rule. `clip_text` then returns None because `no_number_text` is None, so no unreviewed audio is made, but the pack reports a sentence as reviewed that lacks its no-number sentence. Expected: slotted, non-English, no plain row gives `machine_translated`. Test to add: `tests/data/pack/` or `tools/render_audio/test_render_audio.py`, a sheet with a signed slotted row and no `.no_number` row. I could not find an existing test for this case. Related PRD: AI-1, ENG-2.

## V4 pre-rendered clip plays offline (row 19, VOI-1)
- New `tests/e2e/prerendered-clip.spec.ts`. Fixture Hindi pack clips are now MP3 (`tests/fixtures/src/language.mjs`, regenerated): 20 valid MPEG-1 Layer III frames of silence, 0.52 s. It is not a tone and not a voice; I had no encoder and no new dependency is allowed. Device voices are stubbed away, the network is off after the pack is cached, and the first Hindi question is clip only.
- The test asserts the media element fires `playing`, no `error`, and `currentTime` advances, not merely that `play()` was called, and that the device voice was never asked for that prompt.
- The service worker range risk did not materialise: Chrome played the cached file served with 200 to its `Range: bytes=0-` request. Limit: this is Chromium only and a 0.5 s file; a long clip that needs seeking is not covered.
- Ran with `hindi.spec.ts`, `voice-chain.spec.ts` and `language-packs.spec.ts`: 14 pass. English clips stay WAV, so the existing `.wav` routes in `voice-chain` and `status-and-ready` still apply.

## Verdicts
T1 pass. T2 pass. T3 pass. T4 pass, with the `_reviewed` gap sent to core-tools.
