# Review note: the standing answers speak (VOI-1, VOI-3, INT-3)

Spec: `tests/e2e/standing-answers.spec.ts` (3 tests), written from the PRD before reading app-3's build (86092b8).

## Choice stated in the spec: tap-to-hear, not on focus
VOI-1 says nothing blocks for audio, and the question prompt already speaks itself when the screen opens. A speaker button beside each answer lets a slow reader hear the answer before choosing it, matches every other spoken control, and does not talk over a screen reader or the question the way speaking on focus would. App-3's hooks (`speak-dont-know`, `speak-prefer-not`, `speak-none-of-these`) match this reading, so no change was asked for.

## What it proves (English and Hindi, offline, CPU 4x)
Each speaker button is at least 48 px, and one tap speaks exactly one utterance, the answer's own label as one whole sentence (fixture words, Hindi with the fixture marker), and does not answer the question. Covers "I do not know" on a tier 1 question, "None of these" on the pick-several question, "Prefer not to say" on a tier 3 question. With a hung device voice, the answer button still works at once (within 2.5 s of the tap), so audio never blocks (row 19 budget).

## Fault injection (scratch copy)
"I do not know" speaker speaks the "Prefer not to say" label: caught (both languages). "None of these" speaker renamed so it cannot be found: caught. An attempt to make the answer wait for audio was not a real blocking fault (a mouse-down handler does not stop a click), so the hung-voice test is shown only by analogy with the row 19 specs, which were fault-injected.

## Not proved
The real voices on a phone, Hindi wording (unreviewed machine text), and the pre-rendered clip tier for these labels.

Verdict: **pass**.
