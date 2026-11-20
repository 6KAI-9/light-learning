# Review note: row 19 specs updated to ADR-0032 (clip first)

Task V6. Reviewer, Fri 20 Nov 2026. Clause followed: ADR-0032 (1) and CONTRACTS §4.3: an item with a clip (`routes` includes `prerendered` and `audio` set) plays the clip first, then device speech, then text and pictures; an item without a clip starts with device speech; never blocked more than 1.5 s; whole sentences only.

## Assertions changed (old order encoded)

| File | Old assertion | Change | Clause |
|---|---|---|---|
| `tests/e2e/voice-chain.spec.ts` header | "the phone's voice, then the pre-rendered clip, then text" | Rewritten to the new order | §4.3 sentence "tries the clip first when the item has one" |
| `voice-chain.spec.ts` first test | "a hung device voice hands over to the clip within 1.5 s" (premise: device tried first) | Retitled and strengthened: the clip plays without waiting, and the hung device voice receives no `speak` call for the item. The timing bound (2500 ms) is unchanged | ADR-0032 (1) |
| `prerendered-clip.spec.ts` header | "tier 2" | Header cites ADR-0032; body unchanged (clip-only item, no device utterance) | ADR-0032 (1) |

No timing bound was loosened. The other existing tests (hung clip leaves screen usable; missing clip on a clip-only prompt gives text only; device hung and no clip gives readable text) keep their meaning under the new order and are unchanged.

## New assertions (written before app's C1)

- (a) clip item plus working device voice: clip plays, `data-voice-route="clip"`, no utterance containing the step text for 1.8 s afterwards.
- (a, offline) same with the network off, on the first interview question (a clip item).
- (b) clip 404s or never arrives: device speech for the same item within 2500 ms, and the clip was tried first (a play was recorded); the screen stays usable (the Why panel opens).
- (c) item without a clip (`ui.matches_so_far`): device speech within the budget, no clip played.
- (d) covered by the budgets in all of the above and the existing hung-clip tests.

## Second pass: the slotted-item clarification (ADR-0032, lead's note of Fri 20 Nov)

Diagnosis confirmed. `app/providers/voice/index.ts` (from `7df28c9`) orders tiers `clipUrl !== null && !slotted ? [clip, device] : [device, clip]`, matching CONTRACTS §4.3 ("An item with slots, or without a clip, starts with device speech ... a slotted item's no-number clip is its fallback"). The four failing tests used `cond_fixture_d_age.step`, a slotted item, as the clip-first item: a spec fault, not an app fault.

Fixture change (reviewer-owned): `ui.heard_of_this` is now an unslotted item with routes `device` + `prerendered` and a clip (`tests/fixtures/src/language.mjs`, regenerated packs; en `.wav`, hi `.mp3`, clearly fake silent clips). It has a speaker (`play-heard-prompt`) on every opportunity screen. CONTRACTS §7.4 says "one item of each route"; there is now one unslotted device+clip item beside the slotted one.

Meaning changes (clause: ADR-0032 clarification, CONTRACTS §4.3):

| Test | Change |
|---|---|
| first test (hung device voice) | clip item is now `ui.heard_of_this` (unslotted); same 2500 ms bound, same "no `speak` call for the item" assertion |
| (a) working device voice | same, on the unslotted item; no device utterance containing its text for 1.8 s |
| (b) clip 404 / never arrives | same, on the unslotted item; device speech for it within 2500 ms, clip tried first, Why panel opens |
| (a, offline) in `prerendered-clip.spec.ts` | first-question test kept (clip-only); added the same offline check for the unslotted device+clip item |

No bound loosened, no assertion removed. Added for the slotted case: (a, slotted) device speaks the whole sentence with "in 4 months" and no clip plays; slotted fallback with a hung device voice (device asked first, then the no-number clip within 2500 ms, number on screen); slotted fallback with no speech synthesis at all (property deleted, so `'speechSynthesis' in window` is false). Note: defining the property as `undefined` crashes the app, but that is not a real browser state, so the spec deletes it instead.

## Status

- `make e2e ARGS=tests/e2e/voice-chain.spec.ts`: 11 passed, 0 failed. `make e2e ARGS=tests/e2e/prerendered-clip.spec.ts`: 3 passed, 0 failed.
- Fault injection (app file edited temporarily, restored byte for byte and checked with `cmp`, never committed): (1) pre-clarification rule (clip first for every item with a clip): the two slotted tests fail (2 failed, 9 passed). (2) device always first: the four unslotted clip-first tests fail (4 failed, 7 passed). With the real chain: 11 passed.
- Verdict: pass.
