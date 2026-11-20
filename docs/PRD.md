# LIGHT LEARNING — PRODUCT REQUIREMENTS (PoC)
### Citi India Hackathon 2026 (Ada Lovelace Day) · Round 2 Proof of Concept · Team Vibe Clauders, VIT-AP University
**Version 2.3 · Wed 18 Nov 2026 · Owner: Kaustav · Lives at `docs/PRD.md`**

> **v2.3:** Dates follow Citi's Round 2 email (ADR-0014). The demo clock (DEM-1) and persona timing move to Mon 23 Nov 2026, 11:00 IST; review and content deadlines follow ROADMAP §15; Q1 is narrowed to what Citi hasn't answered; Q13–Q15 are new. The deck, demo video and Q&A sheet are listed as content (§6.1). No requirement changed tier.
>
> **v2.2:** AI-1 now allows the LNG-2 Hindi fallback, so the two no longer contradict.
>
> **What changed in v2.1.** `LNG-4` is now generic on-demand support for any regional language code, with Telugu (`te`) as the one sample pack. `LNG-5` (Punjabi) is removed.

> **What changed in v2.**
> - **Languages:** English and Hindi are the primary languages; Telugu and other regional languages are on-demand packs (ADR-0006).
> - **Voice:** made by text-to-speech, not studio recordings.
> - **Interview:** questions are asked in tiers, with sensitive ones last.
> - **Scope:** one MUST moved to SHOULD (the conflict test), and so did the recorded name. MUST rows fall from 28 to 27, **but the MUST work grew:** two full languages, the picker, the question tiers and the background fetch were added.
> - **Build:** the app is now built by one developer with an agent team; the human team members still do the human-only work.

> **What this file is.** *What* the Light Learning PoC must do and *why*. It doesn't cover *when* or *how*: the schedule, phases, stack and build loop are in `docs/ROADMAP.md`.
>
> **Order of authority when files disagree: `docs/BRIEF.md` (Citi's brief) > this PRD > `docs/ROADMAP.md`.** Record the conflict in `docs/DECISIONS.md` and follow the higher file.
>
> **Changing a requirement** (adding one, removing one, or moving it between tiers) needs an ADR in `DECISIONS.md`, written before the code changes. Kaustav approves tier changes.
>
> **This file contains no code.** Field lists below describe content, not database schemas.

---

## 1. THE PROBLEM

Rural students in India drop out of education at the point where school should turn into a livelihood, and the guidance they get stops at advice.

- Out of education rises from 3.9% at age 14 to 32.6% at age 18. Only 5.6% of youth take any vocational course, and about a third already work. *(ASER 2023, "Beyond Basics": 34,745 youth aged 14–18, 26 states.)*
- About 90% of these youth have a smartphone at home. But among those who can use one, 43.7% of boys own one and only 19.8% of girls. The phone is usually shared. *(ASER 2023.)*
- A quarter cannot fluently read a Class II text in their own language. *(ASER 2023.)*
- Help already exists: scholarships (National Scholarship Portal), apprenticeships with stipend support (NAPS pays 25% of the stipend, up to ₹1,500 a month, directly to the apprentice), entrance exams (AP POLYCET) and ITI seats. Existing tools stop short of the application. My Career Advisor (Ministry of Education with NCERT-PSSCIVE and Wadhwani) suggests careers from 1,500+ options; Skill India Digital Hub lists training and jobs for people who already know what to search for. Neither reaches parents who cannot read.

**The gap Light Learning fills:** a rural student, offline and in their own language, gets from "what could I do?" to an application they can actually submit, with their family and their teacher included. **We count applications sent, not lessons finished.**

---

## 2. GOALS AND NON-GOALS

### 2.1 PoC goals: what the 23 Nov presentation and its demo must prove

| # | Goal | Proven by |
|---|---|---|
| G1 | A rural student who reads slowly can build a profile and find real opportunities in their district, by taps and spoken prompts in English or Hindi (regional languages on demand), with **no network**. | Rows 1, 3, 4, 19; a field session if one happens |
| G2 | Every eligibility result is **correct and traceable** to an official source sentence, and every gap says what to do. | Rows 4, 5, 6, 8 |
| G3 | The app knows **when** an opportunity can be applied for, and turns "not open yet" into "prepare now". | Rows 9, 10 |
| G4 | The **family** is included: a voice summary they can understand, and parental consent for under-18s. | Rows 12, 13 |
| G5 | The **teacher** sees the class and who is stuck, without receiving data that reveals a student's caste, income or disability. | Rows 14, 15, 17 |
| G6 | **AI is grounded:** the LLM explains and answers only from verified records; the rules decide eligibility. | Rows 20, 22, 23 |
| G7 | **Extendable by data:** a new district, opportunity or language is a data pack, not code. | Row 26 |

### 2.2 Non-goals for the PoC

- **Villages with no connectivity at all.** Out of scope per Citi's brief. We assume a signal appears sometimes.
- **Submitting applications inside the app.** We hand off to the official portal or to the teacher.
- **Deciding eligibility with an LLM.** The rules engine decides; the LLM explains.
- **A learning platform.** We link to official free content (DIKSHA, SWAYAM, Skill India Digital Hub); we don't host or copy it.
- **Payments, an employer portal, sponsor dashboards.** These appear in the business model in the deck, not in the app.
- **Full verifiable parental consent under the DPDP Rules.** The PoC records a consent event; full verification is on the roadmap.
- **iPhone support, native Android build, Class 9–12 field testing without a school and parental consent.**
- **Anything in §6.3 marked HORIZON 2.**

---

## 3. USERS

| Group | Who | Needs that shape requirements |
|---|---|---|
| **Students (main users)** | Rural students in Guntur district villages, from Class 9 to graduation (about 14 to 22): school, intermediate, ITI, polytechnic and degree students. Many first-generation learners, many slow readers, many sharing a family phone. | Voice and pictures first; big tap targets; works offline; several profiles on one phone; privacy from siblings. |
| **Teachers and facilitators** | Village school, ITI and junior-college teachers who already guide students informally. | One teacher, 40+ students; works on the teacher's own phone browser; sees who is stuck. |
| **Families** | Parents and guardians, often unable to read. | A one-minute voice summary; a clear consent step for under-18s. |
| **Payers** (deck only) | CSR sponsors, state skill missions, employers, buyers of teacher modules. | Not in the PoC app. |

### Language policy (ADR-0006, the team's decision of 16 Nov)

**English and Hindi are the primary, first-class languages** for the UI, the interview and the voice assistant, for pan-India scalability and judge accessibility. **Regional languages are on-demand language packs** the student switches to, generated by one tool for any Indian language code. Telugu (`te`) is the one sample pack in the PoC, matching the Guntur dataset. **The Guntur opportunity dataset is our sample district.**

**The honest costs, recorded so the judge answers have a source:**
- Most rural Guntur students and parents speak Telugu first. Until the Telugu pack is ready, the app doesn't serve them in their own language.
- The Round 1 canvas promised an "offline Telugu interview". That promise now depends on the Telugu pack (LNG-4, top SHOULD).
- Citi's brief asks for local-language voice and multiple regional languages. We meet it through the pack mechanism plus at least one regional pack.

**Persona changes go back to the data team.** Expected results are worked out by hand, and a background change can flip them. For example, Ravi's family moving from Bihar may affect state schemes with local-status (domicile) conditions.

Every user test is with real rural students or teachers, never campus stand-ins.

### 3.1 Demo personas (fictional, not real people)

- **Lakshmi**, 16, Class 10, shares her mother's phone, can't relocate. Uses English. Must show: a scholarship result with its gap explained, the POLYCET path as **Prepare now**, the family summary, and (if LNG-4 ships) one tap to switch to Telugu for her mother.
- **Ravi**, 19, ITI electrician, needs income within 6 months. His family moved to Guntur from Bihar for work and speaks Hindi at home. Uses Hindi. Must show: a NAPS apprenticeship at a real Guntur establishment, the checklist, "I applied", the teacher view.

**Nothing here assumes a window is open.** By Thu 19 Nov, 16:00, the data team lists each opportunity's timing state on the demo clock (Mon 23 Nov 2026, 11:00 IST) from its official source (Q7). The persona stories are set from that list:
- If a Guntur NAPS listing is open on the demo date, Ravi applies to it.
- If not, Ravi's open item is whichever verified opportunity for ITI graduates is open.
- If nothing in the pack is open, both personas show Prepare now, "I applied" is not demonstrated, and the narration says why.

We change the story to fit the data, never the data to fit the story.

---

## 4. CORE CONCEPTS

| Term | Meaning |
|---|---|
| **Opportunity** | A real scholarship, apprenticeship, entrance exam, ITI or polytechnic seat, or internship scheme, from an official source. |
| **Condition** | One eligibility rule of an opportunity (e.g., "family income below a limit"), with its source URL and the exact quoted sentence. |
| **Fix type** | How a failed condition can be fixed: **document** (get a certificate), **action** (do something), **wait** (e.g., turn 18), **exam** (pass an exam), or **cannot change**. |
| **Status** | The engine's result per opportunity: **Eligible**, **Near**, **Need info**, **Not eligible** (§5.4). |
| **Timing state** | Whether the opportunity can be applied for on the app's clock: **Open now**, **Closing soon**, **Rolling**, **Opens later**, **Closed this cycle** (§5.5). |
| **Gap** | A failed fixable condition plus the plain-language step to fix it. |
| **Prepare now** | The list of documents and steps to finish before an opportunity's window opens. |
| **Pathway** | An opportunity's steps, documents, timing and where to go. |
| **Pack** | The built bundle for a district: opportunities, conditions, questions. Built only from the data sheet. |
| **Language pack** | Every string, prompt and explanation in one language, plus its audio if pre-rendered. English and Hindi ship with the app; others download on demand. |
| **Teammate / team member** | A **teammate** is an AI agent in the Claude Code agent team. People are **team members**. A teammate's output never counts as a human check or review. |
| **Review status** | Each language pack is either **reviewed** (a fluent speaker checked every string, with initials) or **machine-translated, not yet reviewed**. The status is shown to the user and never overstated. |
| **Sensitive field** | Our own policy, stricter than the law requires (the DPDP Act 2023 has no "sensitive data" category): **caste category, family income, disability, religion or minority status, family circumstance (a parent's death, martyrdom or critical illness, or being an orphan; ADR-0031), and documents held.** |
| **Sensitive-flagged opportunity** | An opportunity with a condition on caste category, income, disability, religion or minority status, or family circumstance (ADR-0031), or one that needs a document revealing one of those (a caste, income, disability or minority certificate, or a parent's death or martyr's certificate). Ordinary documents (Aadhaar, mark sheets, bank passbook) don't trigger the flag. Knowing a student matched a flagged opportunity reveals the field. |
| **Event** | A small record of a change, made on the phone, sent at sync. |
| **Consent event** | A recorded "yes" from the student (18+) or a parent (under 18): who, when, and what it allows. |

---

## 5. FUNCTIONAL REQUIREMENTS

**Tiers.** **MUST** = the demo fails without it. **SHOULD** = build it if MUST work is green on time; cut in the order of ROADMAP §15. **COULD** = only if everything else is done. **HORIZON 2** = not in the PoC (§6.3).

The **Row** column refers to the behavioural test matrix in ROADMAP §14.2. Every MUST has at least one row.

### 5.1 APP — installable, offline app

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| APP-1 | MUST | Installs to the home screen from a link. The install caches the app shell. The data pack and the chosen languages' audio then download file by file in the background, with retry, skipping files already cached. **Once the "Ready offline ✓" badge shows,** the student flow, family summary and demo mode run with no network. | Once the badge shows, the app opens from the home screen in airplane mode in under 3 s on the test phone. The end-to-end flow passes in browser offline mode **and** with the preview server stopped. An interrupted fetch resumes without downloading finished files again. | 1 |
| APP-2 | MUST | Nothing saved is lost if the app is killed or the phone restarts. | Kill the app after answer 4 of the interview; on reopening, answers 1–4 are there. | 25 |
| APP-3 | SHOULD | A new app version never replaces the running one without the user agreeing. | An update shows a prompt; the old version keeps running until the user accepts. | 34 |
| APP-4 | SHOULD | App code downloaded to the phone is small enough for weak connections. | Under 400 KB compressed (JS, CSS and HTML), excluding audio, the pack, fonts and images; raised from 200 KB by ADR-0037. | 35 |

### 5.2 PRO — profiles on a shared phone

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| PRO-1 | MUST | Several students can each have a profile on one phone. Each profile opens with a picture and a 4-digit PIN. The profile picker shows only first name and picture. | Two profiles created; B can't open A without A's PIN. | 2 |
| PRO-2 | MUST | Everything except picker data (profile ID, first name, picture, last-used time) is stored encrypted with a key derived from the PIN, **including results and progress** (a result can reveal category). It's decrypted once at unlock and kept in memory for the session. A recorded name clip (PRO-3) is stored as its own small encrypted record under the same key, not folded into the main block. | Reading storage directly without the PIN shows no answer, result, progress or audio in plain form. | 2 |
| PRO-3 | SHOULD | The student records their own name once, capped at 3 seconds, low bitrate. A voice identifies a person more than a typed first name, so it stays encrypted (PRO-2). | The recording plays at the start of the family summary; without it, the voice says the typed name. | 38 |
| PRO-4 | COULD | After 5 wrong PINs, a growing delay. | Stated threat model: this stops a sibling, not a forensic attacker. | — |

### 5.3 INT — the interview

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| INT-1 | MUST | Every question can be answered by tapping a picture or a large button. Every prompt plays as audio when shown and can be replayed. No step needs reading. | The whole interview is finished in an automated test using only taps, and in the field by a tester who isn't asked to read. | 3 |
| INT-2 | MUST | The interview asks only questions that can change a result. **Within each tier (INT-6)**, the next question is the unanswered one that would settle the most still-undecided opportunities. | No question is asked whose answer can't change any opportunity's status. | 7 |
| INT-3 | MUST | Every question offers "I don't know". Sensitive questions also offer "Prefer not to say". Both are stored as unknown and lead to Need info. No follow-up question depends on an unknown answer. | "I don't know" and "Prefer not to say" lead to Need info, never Not eligible; the interview never stalls on them. | 6 |
| INT-6 | MUST | **Question tiers.** Tier 1, non-sensitive: stage or class, age, gender, district, whether the student can move. Tier 2: interest cards (if built). Tier 3, sensitive (caste category, family income, disability, religion or minority status, family circumstance): asked last, only if an opportunity still needs them, after a screen saying why we ask and that the answer stays on the phone. The student sees how many matches they have before tier 3 begins. | Tier 3 is never asked before tiers 1 and 2 are done, and never asked if no remaining opportunity needs it. | 7 |
| INT-4 | SHOULD | **Interest cards:** pictures of kinds of work (wiring, machines, computers, nursing, teaching, a shop, farming). Each card maps directly to the trades and branches named in the official opportunity data. Cards only **rank** matches; they never change a status. | Changing cards reorders matches but never changes any status. | 31 |
| INT-5 | MUST | Progress is saved after every answer. | See APP-2. | 25 |

### 5.4 ENG — eligibility engine

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| ENG-1 | MUST | Four statuses per opportunity. **Eligible:** every condition passes. **Near:** no "cannot change" condition fails, and at most 2 fixable gaps remain. **Need info:** the only blockers are unanswered or unknown. **Not eligible:** otherwise. | Every test persona gets exactly its hand-worked status for every opportunity. | 4 |
| ENG-2 | MUST | Unknown never counts as a fail. | Unit tests over every condition type. | 6 |
| ENG-3 | MUST | Every gap names its fix type and a plain-language step, with audio: the missing document and where to get it, the action, the wait ("you turn 18 in 7 months") or the exam. | A Near result shows and plays its missing step. | 5 |
| ENG-4 | MUST | Deterministic and fast: the same profile always gives the same result, in under 100 ms for all opportunities on the test phone. | Repeat runs identical; timing recorded in `metrics/perf.json`. | 4 |
| ENG-5 | MUST | "Why?" on any result shows each condition with its official quoted sentence and source. **Quotes are shown verbatim in their source language and never translated.** A translation may sit beside a quote, marked "unofficial translation". | Every condition shown has a quote and source; none is shown without one. | 8 |
| ENG-6 | SHOULD | District opportunities first; opportunities that need relocation are shown only to students who can move. | A student who can't move sees none that needs relocation. | 37 |

**Ranking of shown matches:** timing first (Open now, Closing soon, Rolling, then Prepare now), then status (Eligible, Near, Need info), then interest-card fit. Not eligible is hidden behind "See all".

### 5.5 TIM — timing (new in v1, from the audit)

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| TIM-1 | MUST | Each opportunity has a timing state on the app's clock. **Open now:** inside an announced window. **Closing soon:** closes within 14 days. **Rolling:** applications accepted any time. **Opens later:** the next window isn't open yet. **Closed this cycle:** the window has passed and no next one is announced. | For every test persona and opportunity, the state on the fixed demo clock matches the hand-worked state. | 9 |
| TIM-2 | MUST | Dates come only from official sources. When the next cycle isn't announced, the app says when **last cycle** opened ("last year this opened in February"), labelled as last year. It never shows a predicted exact date. | Pack build fails on any date without a source; no unannounced date is shown as this year's. | 9 |
| TIM-3 | MUST | For an Eligible or Near opportunity that is Opens later or Closed this cycle, the pathway shows **Prepare now**: the documents and steps to finish before the window opens, starting with any gaps. | Shown for every such opportunity in the persona set. | 10 |

**Why this matters:** on 23 Nov many scholarship, POLYCET and ITI windows may be closed. Without TIM, the demo's "few taps to a real application" fails on stage. With it, the app does what a good teacher does: it tells a Class 10 student in November which documents to get ready now, before POLYCET opens. The document list comes from the official notification.

### 5.6 PTH — pathway and application

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| PTH-1 | MUST | Every opportunity has a pathway: steps, documents, timing, and where to go (office or official portal), each step with audio. | The data check fails if any opportunity lacks any of these. | 11 |
| PTH-2 | MUST | The documents checklist can be ticked; ticks persist offline. | Ticks survive a restart in airplane mode. | 11 |
| PTH-5 | MUST | Hand-off: online, a link to the official portal; offline, "show this to your teacher" with the pathway on screen. | Both paths work. | 11 |
| PTH-6 | MUST | **"I applied":** the student can mark an opportunity as applied. This is the canvas's main metric ("we count applications sent"). | The count shows on the student's home screen and, after sync, in the teacher view. | 11, 17 |
| PTH-3 | SHOULD | **"Have you heard of this before?"** One yes/no tap the first time a student opens an opportunity. The share of matches a student hadn't heard of is the honest measure of "widening the horizon" (canvas Key Metric 3). It replaces the v2 "top-5 careers" rule, which had no data source. | Recorded per profile; aggregated into `metrics/field-test.json` from field sessions. | 29 |
| PTH-4 | SHOULD | Where an official free learning resource exists for a step (e.g., POLYCET preparation, a trade course), the step links to it. Opens only online. | Links come from the data sheet with their source; none is invented. | 36 |

### 5.7 VOI — voice output

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| VOI-1 | MUST | **The voice chain, all synthesised speech except the real recordings in PRO-3 and ALU-1.** Order per ADR-0030 and ADR-0032: (1) **Pre-rendered audio**, made at build time from reviewed text only (ElevenLabs, with open-source text-to-speech as the fallback), plays first for any sentence **without** a number, name or date that has a clip. (2) **The phone's own text-to-speech**, offline, if the phone has a voice for the chosen language: first for sentences with a number, name or date (so the values are spoken) and for any sentence without a clip; for those slotted sentences, the clip of the version without the value is the fallback, with the value on screen. (3) **Text plus pictures**, always on screen. *Server speech for Ask replies, in a language the device can't speak, is COULD and not part of this MUST; without it, those replies stay as text.* Nothing blocks for audio. | If a voice is missing or slow, the screen keeps working and the next tier takes over within 1.5 s. Offline, English and Hindi prompts speak on the test phone. | 19 |
| VOI-2 | MUST | For each shipped language, every UI prompt and every opportunity explanation has text and a working voice route (device or pre-rendered), listed in an automatic completeness report per language. | The completeness report is generated at pack build. | 20 |
| VOI-3 | MUST | **Whole sentences only.** Spoken content is complete sentences, never stitched phrases or words. Sentences with numbers, names or dates (e.g., "you turn 18 in 7 months") are spoken by the phone's text-to-speech. Where only pre-rendered audio exists, the sentence is pre-rendered without the number, and the number is shown on screen. | Every sentence with a number has one of these two routes; none is stitched. | 20 |
| VOI-4 | MUST | No placeholder audio or text ships in a release candidate. Demo mode refuses to start if one is present. | Release check fails on any placeholder. | 21 |

### 5.8 VIN — voice input

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| VIN-1 | MUST | **Online only:** the student can ask the voice assistant a question by speaking English or Hindi (Ask, §5.11), and other languages where the provider supports them. Speech goes through a speech-recognition provider behind an interface, so the provider can be swapped. Offline, the mic is hidden and taps carry everything. **Sensitive interview questions are answered by tap only**, so spoken sensitive answers never reach a provider. | Online, a spoken English and a spoken Hindi question are each transcribed and answered aloud on the test phone. Offline, no mic shows and nothing breaks. If the test phone can't recognise a language, the mic is replaced with suggested-question buttons for that language, and the gap is recorded in `DECISIONS.md` and the judge answers. | 24 |

### 5.9 FAM and ALU — family, consent, alumni voices

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| FAM-1 | MUST | A family summary of about one minute, playable offline in a language the family chooses, which can differ from the student's. It opens with the student's name (their own recording if PRO-3 is built), then gives the top matches, the next step, and when it's due. | Plays in full in airplane mode in English and Hindi. A Telugu-speaking parent needs the Telugu pack (LNG-4); say so honestly. Understanding is checked in a field session if one happens. | 12 |
| FAM-2 | MUST | For a student under 18, the family step records **parental consent** as an event (who, when, what it allows) before any sensitive data can be shared (DPDP Act 2023, Section 9). | No sensitive sharing is possible for an under-18 profile without this event. | 13 |
| FAM-3 | SHOULD | Consent to share matches with the teacher, from the student if 18+ or a parent if under 18, at two levels. **Basic:** matches and gaps for opportunities that aren't sensitive-flagged. **Full:** also flagged ones, with the screen saying plainly that these may show the student's category or income. | Enables TCH-2; each level tested. | 33 |
| ALU-1 | SHOULD | At least one real voice note from a real person who took a pathway (e.g., an ITI graduate or apprentice), recorded with **written consent**, attached to that opportunity and labelled with their first name and what they did. **Never a synthesised voice presented as a person.** | Plays on its opportunity; the consent form is on file. | 30 |

### 5.10 SYN and TCH — sync, privacy, teacher

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| SYN-1 | MUST | Every change is an event with an ID made on the phone, stored in an outbox, sent when a connection returns or on "Sync now". Sending the same event twice never creates a duplicate. | An offline change reaches the server after reconnecting; a double send creates one record. | 14 |
| SYN-2 | MUST | **What syncs by default:** a pseudonymous profile ID, first name, class code, stage reached, counts by status, the total "I applied" count, stuck flag, last-active time. **Totals only: by default no opportunity ID leaves the phone in any identified request.** **Never synced without a consent event:** any sensitive field. Per-opportunity results, gaps and "I applied" sync only with consent (FAM-3), and for a sensitive-flagged opportunity only with consent that says so explicitly. (This fixes v2, where results synced by default while also being treated as revealing.) | An automated test inspects every identified request body. With default settings, it fails on any sensitive field or any opportunity ID. With basic consent, it fails on any sensitive-flagged opportunity ID. | 15 |
| SYN-3 | SHOULD | Teacher-written fields and student-written fields never overlap. Within a field, the later change wins. (Moved from MUST in v2: teachers write only teacher fields, so collisions are unlikely in the PoC.) | Conflict test passes. | 16 |
| SYN-4 | MUST | The API is documented with published OpenAPI docs (standards-based APIs for colleges, NGOs, government, employers). | Published docs match the running API. | 18 |
| TCH-0 | MUST | A student joins a teacher's class by entering a 6-digit class code (shown and spoken by the teacher). It's stored offline and sent at the next sync. | Two students on one phone join the same class. | 17 |
| TCH-1 | MUST | The teacher signs in with OAuth2 and sees the class. **For the PoC this is the OAuth2 password flow with signed access tokens, documented in OpenAPI.** RFC 9700 (OAuth 2.0 Security Best Current Practice, Jan 2025) says this grant "MUST NOT be used", so ADR-0010 records it as a PoC shortcut, to be replaced by authorization code with PKCE. Never call it best practice. The class view shows: each student's first name, stage, counts by status, "I applied" count, stuck flag (no activity for 7 days, or a Near gap unresolved for 7 days, on the app clock), and last sync. Works in a phone browser. | After sync, the teacher sees both students and their stuck flags. | 17 |
| TCH-2 | SHOULD | With consent (FAM-3), the teacher also sees a student's matches and gaps. Without it, only the counts. | Both cases tested. | 33 |
| TCH-3 | COULD | Offline, the teacher sees the last synced view. | — | — |

### 5.11 AI — the LLM layer

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| AI-1 | MUST | **Build-time explanations and translations:** an open-weight LLM drafts a short, plain English explanation of each opportunity from its official text, then translates every string and explanation into Hindi and any on-demand language. **Official source quotes are never translated** (ENG-5). **A human team member (never an agent) reviews and corrects the English and Hindi**; only reviewed English and Hindi ship (unless the Hindi review misses Fri 20 Nov, 12:00 and Hindi is descoped to "machine-translated, not yet reviewed" by ADR, per LNG-2). On-demand packs ship as "machine-translated, not yet reviewed" unless a fluent speaker reviews them. | 100% of shipped English explanations and strings, and 100% of Hindi ones unless descoped per LNG-2, are marked reviewed with the reviewer's initials. A Hindi pack descoped by ADR passes when every item is labelled unreviewed. Every unreviewed pack is labelled as such in the app. | 20 |
| AI-2 | MUST | **Ask, the voice assistant (online):** the student asks a question in English or Hindi (or an on-demand language), typed or spoken (VIN-1), and the answer is spoken back through the voice chain (VOI-1). The answer comes only from the records of pack opportunities and always cites which one. **Privacy:** Ask requests are anonymous: no profile ID, device ID or class code. They carry only the question text and, at most, the ID of the opportunity being viewed, never the profile. Questions are not stored with any identifier. The screen tells the student not to include personal details. **Guardrails:** answers not in the expected structure are discarded; an opportunity not in the pack is dropped; if the answer contradicts the engine, the engine's result is shown and the app says so; 4-second timeout, then a saved answer; a switch turns Ask off without a redeploy. | Rows 22 and 23 pass. Five real questions in English and five in Hindi get correct, cited answers on the test phone (human check). | 22, 23 |
| AI-3 | SHOULD | **Quick model check:** 2 hosted open-weight models × 5 real questions each in English and Hindi, graded blind by human team members. | Scores in `metrics/llm-check.json`; the winner in an ADR. | — |
| AI-4 | COULD | **Voice interview mode (online):** the voice assistant asks the tier 1 and tier 2 interview questions aloud and the LLM maps each spoken answer to one of the question's options, which the student confirms with a tap. The rules still decide; sensitive tier 3 questions stay tap-only. Offline, the tap interview runs as normal. | — | — |

### 5.12 LNG, DAT, DEM — language packs, data, demo

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| LNG-1 | MUST | All UI strings, prompts, explanations and audio come from language packs; all opportunities from a district pack. A new language or district needs no code change. | A test pack with a second district and a stub language loads with no code change. | 26 |
| LNG-2 | MUST | **English and Hindi are complete and reviewed:** every UI string, prompt, explanation and family-summary sentence, with a working voice route on the test phone. | Completeness report shows 100% for both, with reviewer initials. If the Hindi review misses Fri 20 Nov, 12:00, Hindi ships labelled "machine-translated, not yet reviewed", recorded in an ADR (the same rule as Telugu), and the judge answer says so. | 20 |
| LNG-3 | MUST | **Language and region picker.** On first run, English and Hindi are offered first, each name spoken in its own language, and the on-demand packs built so far (Telugu in the PoC) are listed. The language can be changed from every screen. The region picker shows the Guntur sample district only: picked by hand, no location lookup, no invented regions. | The picker works offline; switching language changes every string on screen with no reload of the data pack. | 26 |
| LNG-4 | SHOULD (top, cut last) | **Generic on-demand regional language packs.** `tools/draft_translations` generates a complete pack (every string, prompt, explanation and summary sentence, machine-translated per AI-1) for **any target language code**, with no code change. Every generated pack is labelled "machine-translated, not yet reviewed" until a fluent speaker reviews it. Text generation works for any code; **voice doesn't automatically**: a pack speaks only where the device has that language's voice or the pre-rendering model covers it, and otherwise shows text plus pictures. **Telugu (`te`) is the one sample pack in the PoC**, matching the Guntur dataset. It downloads from the picker and works offline once downloaded, and it is what keeps the canvas's "offline Telugu interview" promise. | CI runs the tool on a second language code with a stub translator (no LLM call) and gets a complete pack with no code change; that pack isn't shipped. Real translation runs only when a pack is built. The Telugu sample, once downloaded, runs the whole interview in Telugu in airplane mode, labelled correctly. | 32 |
| DAT-1 | MUST | The pack is built only from the team's data sheet. Every condition has a source URL, an exact quote, the date checked, a fix type, and **two checkers' initials**. Unverified rows are excluded automatically: **fewer opportunities rather than wrong ones.** | The pack build fails on any missing field and drops any row without two sets of initials. | 8 |
| DAT-2 | MUST | Every opportunity carries a **sensitive** flag, set automatically by the rule in §4 (caste, income, disability, religion or minority, or family-circumstance conditions, or a document revealing one of them). | Flag present on every opportunity. The pack build reports how many are flagged, so the team can check the rule isn't flagging nearly everything. Used by SYN-2 and FAM-3. | 15 |
| DAT-3 | MUST | Every opportunity has timing fields with sources (§5.5). | See TIM-2. | 9 |
| DAT-4 | MUST | At least **10 verified** opportunities (SHOULD: 15), with **at least one for each stage**: Class 9–10, Class 11–12/intermediate, ITI or polytechnic, degree. Real Guntur establishments for apprenticeships, from a dated snapshot of the official listing. | The release check counts verified opportunities and stage coverage and **warns** if either falls short. A shortfall is accepted only by an ADR stating the real number. It never blocks demo mode: fewer real opportunities beat a locked demo or padded data. | 21 |
| DAT-5 | MUST | At least **10 test personas** (SHOULD: 15) whose expected status and timing state for every opportunity are worked out **by hand from the source text**, never copied from the program's output. Must cover girls and boys; categories; under and over 18; Class 9 to graduation; can and can't relocate; missing documents; unknown answers. | All personas pass. | 4 |
| DEM-1 | MUST | Demo mode, on the phone **and the server**. The phone side: the frozen pack, the two demo personas, the clock fixed at Mon 23 Nov 2026, 11:00 IST, and a one-tap reset to the start. The server side: a demo class on the same fixed clock, seeded with a third fictional student whose last activity is more than 7 days before the demo clock, so the teacher view has someone genuinely stuck. A server-side reset restores the demo class before every rehearsal, recording and live run. Demo mode refuses to start only on a placeholder (VOI-4) or a pack that doesn't match the frozen release. | Two runs after both resets give identical screens on the phone and in the teacher view. | 21, 27 |
| DEM-2 | MUST | A preflight screen with a tick per check (ROADMAP §19), including "demo class reset on the server". A failing check shows red. | Each check forced to fail turns red. | 27 |
| DEM-3 | MUST | Every screen shows a recoverable error state instead of a blank screen; errors go to a local log viewable in a debug screen. | A forced error on each screen shows the error state. | 28 |

---

## 6. CONTENT REQUIREMENTS — made by people, not code

Code never waits for content: it's built and tested with marked placeholders (ROADMAP §1.4). But the PoC isn't done until all of this is real.

### 6.1 What must exist

| Content | Minimum (MUST) | Stretch | Owner | Rules |
|---|---|---|---|---|
| Verified opportunities | 10, every stage covered | 15 | Rishi (scholarships), Isha (NAPS, ITI, POLYCET) | Official sources only (ROADMAP §8.1). Two checkers. Timing with sources. |
| Test personas with hand-worked results | 10 | 15 | Isha | Covering the list in DAT-5. |
| Question bank | Every question the engine needs, each with picture options, "I don't know", its tier (INT-6) and, for sensitive questions, "Prefer not to say" | — | Kaustav, with the build agents and the data team | Each question names the profile field it fills and whether it's sensitive. |
| UI prompt list (English source text) | Frozen Thu 19 Nov, 16:00, before translation | — | Kaustav | Short, plain, one idea per prompt. |
| Hindi translation (machine draft + review) | Every string, prompt, explanation and summary sentence | — | AI-1 draft; reviewed by a Hindi-reading human team member named by Kaustav | Reviewer's initials per item. |
| English review | Every string, prompt and explanation | — | A human team member, never an agent | Plain words a Class 9 student can follow. |
| Telugu pack (LNG-4) | — | Whole pack, reviewed if a Telugu speaker is free | AI-1 draft; optional review arranged by Sowmiya | Ships labelled "machine-translated, not yet reviewed" unless reviewed. Never on the critical path. |
| Pre-rendered audio (only if the P0 device check needs it) | Fixed prompts and explanations in English and Hindi | Telugu | Build tooling | Open-source text-to-speech model whose licence and quality are checked first. Never presented as a real person. |
| Interest-card pictures | 6–8 cards | — | Kaustav | Simple, recognisable, no stock photos of real children. |
| Alumni voice note | — | 1–2 | Sowmiya | A real person who took a pathway; written consent; never synthesised. |
| Consent forms | Alumni consent; field-session consent script read aloud in Telugu by a Telugu-speaking facilitator | — | Sowmiya | Adults only in field sessions unless through a school with parental consent. |
| Round 2 deck | Citi's 8 sections, fits 10 minutes, names the mentor in "Meet the Team" | — | Isha, Rishi; Kaustav signs off | Every number comes from a `metrics/*.json` file. Finished Sat 21 Nov, 22:00 (ROADMAP §19.3). |
| Recorded demo video | 2–3 minutes, from the deployed build, playable with sound over screen share | — | Kaustav narrates; Sowmiya records | Real app only; the app's synthesised voices are never presented as people. |
| One-page Q&A sheet | Drawn from ROADMAP §20, with the true version of every conditional answer | — | Isha; Kaustav signs off | Sun 22 Nov, 12:00. |

### 6.2 What an opportunity record must contain

Name (English, plus the official name in its original language if different); type (scholarship, apprenticeship, entrance exam, ITI/polytechnic seat, internship); provider; where it applies (district, state or national; relocation needed or not); which stages it serves; the benefit (amount or stipend, with source); its conditions (§4); the documents needed; the pathway steps; where to go; timing (opening date, closing date, or rolling, or last cycle's dates, each with source); the official URL; any official learning links; the reviewed English and Hindi explanations; the sensitive flag (set by the build); the date checked; two checkers' initials.

### 6.3 HORIZON 2 — not in the PoC (Round 3 prototype week, 24–29 Nov, only if we advance)

Resumable district-pack download with per-file hashes · a reviewed Telugu pack and more reviewed regional packs · district packs for other states · offline voice notes transcribed at the next sync · the voice interview mode (AI-4) if not done · the online interest conversation · embeddings · teacher recommendations · 25 personas · an Android wrapper · Class 9–12 field tests through a school with parental consent · verifiable parental consent under the DPDP Rules.

---

## 7. NON-FUNCTIONAL REQUIREMENTS

| Area | Requirement |
|---|---|
| **Devices** | Android 10+ phones with 2–3 GB RAM, running Chrome. The cheapest phone the team can get is **the** test phone. |
| **Performance** | Cold open in airplane mode under 3 s; engine under 100 ms; no screen waits more than 1.5 s for audio. |
| **Size** | App code under 200 KB compressed (SHOULD). The install caches only the app shell. The data pack and the chosen languages' audio (if pre-rendered) are then fetched file by file in the background, with retry, under a visible "Ready offline ✓" badge. Files already cached are skipped, so an interrupted fetch picks up where it stopped. Audio for a language downloads only when that language is chosen. No single bundled audio file: a dropped connection would restart it. |
| **Accessibility** | Tap targets at least 48 dp; WCAG 2.1 AA contrast; nothing important conveyed by text or colour alone; every image labelled for screen readers. |
| **Privacy** | Eligibility runs on the phone. Sensitive fields and sensitive-flagged results stay on the phone without a consent event. API keys stay on the server; the phone never calls an LLM or speech provider with our keys. Speech sent to a recognition provider is disclosed on screen. |
| **Openness** | MIT licence; repo public at submission; OpenAPI docs; languages and districts are data. |
| **Honesty** | No invented data; no number in the README, deck or video that doesn't come from a `metrics/*.json` file; no synthesised voice presented as a person; no machine-translated pack presented as reviewed; no campus students presented as rural users. |

---

## 8. METRICS

### 8.1 Evidence the PoC produces (each written to `metrics/`, never typed by hand)

| File | What | From |
|---|---|---|
| `metrics/tests.json` | Matrix rows passed, by tier | CI |
| `metrics/perf.json` | Cold-open time, engine time, app size | CI and test phone |
| `metrics/discovery.json` | Discovery interviews: how many, where, what they'd heard of, who they ask for advice, whether they share a phone, what stopped them | Field team |
| `metrics/field-test.json` | Usability sessions: how many testers, where, when, **which language each tester used** (and whether its pack was reviewed); finished without help (yes/no); time to first match; could explain the gap back (yes/no); share of matches they hadn't heard of; one sentence in their own words | Field team |
| `metrics/llm-check.json` | Model-check scores (if AI-3 is done) | The core-tools teammate runs it; human team members grade |
| `metrics/languages.json` | Per language pack: completeness, review status, reviewer initials | Pack build |

**If a number is zero, we report zero.** If no field session happens, the deck says so and makes no field claim.

### 8.2 Product metrics after the PoC (from the canvas)

The main one: **applications sent** (PTH-6), per student and per teacher. Then: share of matches a student hadn't heard of (PTH-3); gaps closed; time from first open to first application; teachers active per week.

---

## 9. RELEASE CRITERIA — the PoC release candidate is ready when

- Every **MUST** matrix row is green in CI or recorded as passed on the test phone, **or** is descoped by an ADR signed by Kaustav, with the judge answers in ROADMAP §20 updated to match.
- The six canvas promises (§10.2) work on the test phone in airplane mode, except any descoped by ADR and said so honestly.
- Every shipped opportunity has a source URL, a quote, timing with sources and two checkers' initials. DAT-4's count and stage coverage are met, or the real numbers are stated in an ADR.
- No placeholder remains (row 21).
- Every number in the deck and video comes from a `metrics/*.json` file.

---

## 10. TRACEABILITY

### 10.1 Citi's brief → requirements

| Brief requirement | Requirements |
|---|---|
| Local-language voice input and output; simple UI for low-literacy users | VOI-1–4, VIN-1, INT-1; local language via LNG-4 (Telugu on demand). ADR-0006 records that English and Hindi lead. |
| Low-end Android; offline / low-bandwidth with sync | APP-1, APP-2, SYN-1 |
| Facilitator mode: one teacher, many students | TCH-0, TCH-1, PRO-1 |
| AI grounded in real data | DAT-1, AI-1, AI-2 |
| LLM with a knowledge base for profiling, matching, eligibility and pathways | AI-1, AI-2 (LLM explains and answers); ENG-1–5 (rules decide, ADR-0002) |
| Open-source architecture; extendable to languages, occupations, partners | LNG-1, DAT-1, §7 Openness |
| Multiple regional languages | LNG-1, LNG-3 (mechanism and picker, MUST); LNG-2 (English and Hindi, MUST); LNG-4 (generic on-demand regional packs, with Telugu as the sample, SHOULD). Without LNG-4, the PoC has no regional-language pack beyond Hindi; say so if asked. |
| Standards-based APIs | SYN-4, TCH-1 (OAuth2) |
| Evaluation matrix: open-source LLMs; React; pandas; OAuth2 and open APIs; DPDP | AI-1–3; ROADMAP ADR-0001; data tooling; TCH-1, SYN-4; SYN-2, FAM-2 |

### 10.2 Round 1 canvas promises → requirements

| Canvas promise | Requirements | Tier |
|---|---|---|
| Two students on one phone | PRO-1, PRO-2 | MUST |
| The offline Telugu interview | INT-1, INT-2, INT-3, VOI-1 (offline interview, MUST); LNG-4 (in Telugu) | **At risk since v2:** SHOULD, top of the list. If LNG-4 misses RC1, the promise is broken; say so |
| District matches with eligibility explained offline | ENG-1–5, TIM-1–3 | MUST |
| One alumni voice note | ALU-1 | SHOULD: depends on finding a real person with consent this week; if missed, say so |
| The parent summary | FAM-1 (MUST); PRO-3 recorded name (SHOULD) | MUST |
| The teacher view | TCH-0, TCH-1 | MUST |
| "We count applications sent" (the canvas's main metric) | PTH-6 | MUST |
| Widening the horizon (Key Metric 3) | PTH-3 | SHOULD (replaces the unsourced "top-5 careers" rule) |

### 10.3 Audit findings → requirements

| Finding (15 Nov red-team audit) | Fixed by |
|---|---|
| Results synced by default while also treated as revealing category | SYN-2, DAT-2 |
| No sense of time: closed windows would break the demo | TIM-1–3, DAT-3 |
| "Top-5 careers" rule had no data source | PTH-3 replaces it |
| Ask could leak the profile to the server | AI-2 privacy clause |
| No way to link a student to a teacher's class | TCH-0 |
| "We count applications sent" had no event in the app | PTH-6 |
| Stitched phrases and words may sound wrong | VOI-3: whole sentences only (v2) |
| The adaptive interview would ask caste and income first | INT-6 tiers; "Prefer not to say" in INT-3 (v2) |
| A recorded name clip didn't fit the encrypted block | PRO-2: its own encrypted record (v2) |
| A single bundled audio file (sprite or zip) restarts on a dropped connection | §7 Size: per-file background fetch (v2) |
| "OAuth2 password flow is fully standards-compliant" is wrong (RFC 9700) | TCH-1, ADR-0010 (v2) |
| Unit-economics figures in a reviewer's suggestion were invented | ROADMAP §1.1: compute from real prices (v2) |
| Youngest students could get zero matches | DAT-4 stage coverage |
| No working path for voice input (no Bhashini key) | VIN-1, behind a swappable provider |
| Interest-type mapping had no source | INT-4 maps cards straight to official trade and branch names |
| The demo's teacher view had no stuck student and no server reset | DEM-1, DEM-2 |
| A data shortfall could lock demo mode | DAT-4 warns instead of blocking |
| A "documents" trigger would flag nearly every opportunity as sensitive | §4 definition, DAT-2 |

---

## 11. ASSUMPTIONS, DEPENDENCIES, OPEN QUESTIONS

### 11.1 Assumptions

- The PoC is judged in a virtual presentation on Mon 23 Nov: 10 minutes plus 5 minutes of Q&A, in Citi's template (`BRIEF.md` §4). The deck carries it, and the demo is optional in Round 2.
- A team member who reads Hindi well can review the Hindi pack by Fri 20 Nov, 12:00.
- A Telugu-speaking facilitator (a VIT-AP classmate) can join the discovery evenings and the weekend sessions. They're needed to talk to Guntur testers, not to build the app.
- A hosted open-weight LLM with usable English and Hindi is available at no or low cost.
- The test phone has offline English and Hindi voices, and its Chrome can recognise English and Hindi speech online. If not, the VOI-1 and VIN-1 fallbacks apply.
- The build is done by one developer (Kaustav) leading a Claude Code agent team in his local Claude Code (Fable for the contracts, engine and privacy boundary; Opus 5.5 for the rest; ROADMAP §1.6). The human team members do only the human work: data checking, reviews, field sessions, the alumni recording.

### 11.2 Open questions — each has an owner and a deadline

| # | Question | Owner | Needed by | If unanswered |
|---|---|---|---|---|
| Q1 | **Mostly answered by Citi's 16 Nov email** (`BRIEF.md` §1–§5): build window 16–22 Nov; presentation Mon 23 Nov, 11:00–14:00, virtual, 10 minutes plus 5 minutes of Q&A, in Citi's 8-section template; demo optional in Round 2 and mandatory in Round 3. **Still open:** (a) the deck submission deadline and format; (b) whether a live demo is allowed inside the 10 minutes; (c) whether code must be submitted, and by when the repo must be public. | Kaustav (follow-up email, Wed 18, 17:00) | Thu 19, 12:00 | (a) Deck ready to submit as a PDF by Sun 22, 18:00. (b) Use the recorded 2–3 minute video in section 6. (c) Repo public with README and OpenAPI docs by Sun 22, 18:00, once B-003 is settled |
| Q2 | Who reviews the Hindi pack (MUST)? Is a Telugu speaker free to review the Telugu pack (optional) and to facilitate field sessions? | Kaustav (Hindi reviewer); Sowmiya (Telugu facilitator and optional reviewer) | Wed 18, 22:00 | Hindi: escalate; if still unreviewed at Fri 20, 12:00, it ships labelled unreviewed by ADR (the same rule as Telugu). Telugu: the pack ships labelled unreviewed; field sessions need a facilitator or don't happen |
| Q3 | Test phone model and Android version (`scrcpy` audio needs Android 11+) | Kaustav | Wed 18, 21:00 | Use the best phone available; route audio another way (ROADMAP §19.7) |
| Q4 | Do the test phone, a second phone and a laptop's Chrome all speak English and Hindi offline (and Telugu)? Judges open the link on their own devices. Do prompts speak on a screen change without a fresh tap? Does Chrome recognise English and Hindi speech? This decides which voice tier leads (ADR-0004). | Kaustav (device check) | Wed 18, 21:00 | Pre-render English and Hindi fixed prompts at build time (VOI-1 tier 2), so no judge's device is silent |
| Q5 | Which hosted open-weight model, from which provider? Which open-source text-to-speech model, if pre-rendering is needed (licence checked)? | Kaustav, with the core-tools teammate | Thu 19, 12:00 | Use whichever works first; AI-3 becomes post-PoC |
| Q6 | Which AP state scholarships can be confirmed on current official pages? (Names and rules changed after 2024.) | Rishi | Thu 19, 12:00 | Central schemes only |
| Q7 | Which opportunities are open on Mon 23 Nov 2026, from their official sources? Is any Guntur NAPS listing open on that date? | Rishi, Isha | Thu 19, 16:00 | Demo personas use the fallback stories in §3.1 |
| Q8 | ~~Second language~~ Resolved 16 Nov: English and Hindi primary; any regional language on demand, with Telugu as the PoC sample (ADR-0006). | — | — | — |
| Q9 | Who records the alumni voice note? (Campus electricians and technicians who are ITI graduates are a good first ask.) | Sowmiya | Fri 20, 12:00 | ALU-1 is cut; say so if asked |
| Q10 | Where do the Sat 21 and Sun 22 field sessions happen, who are the named testers, and which language will they use? | Sowmiya | Thu 19, 20:00 | Discovery interviews only; no usability claim |
| Q11 | Does Vedhesh have a role now the build is solo? (Proposed: phone operator, Monday's preflight, second data checker.) | Kaustav | Wed 18, 21:00 | Demo roles reassigned to the remaining team members |
| Q12 | Which Claude plan is the build on, and how much agent usage can it sustain before limits pause work? | Kaustav | Wed 18, 17:00 | Run the ROADMAP §1.6 priority order from the start |
| Q13 | Will Citi confirm a slot after 13:30 on Mon 23 (Kaustav's exam runs 10:00–13:00)? May a team member other than the team lead present? | Kaustav (same follow-up as Q1) | Non-lead presenter: Thu 19, 12:00. Slot: Sun 22, 12:00 | The backup presenter takes any slot before 13:30 or any unconfirmed slot (ROADMAP §19.4) |
| Q14 | Where is the 30 Nov finale? The schedule says only "In Person"; the email's subject line ends "Chennai". | Kaustav (same follow-up) | Mon 23, 20:00, if we advance | Ask Citi and the college that evening; book no travel until it is confirmed |
| Q15 | Does the workbook's evaluation matrix (`BRIEF.md` §6) apply unchanged to Round 2? | Kaustav (same follow-up) | Thu 19, 12:00 | Build the deck against those weights |

---

## 12. v3 FEATURES (UI overhaul and portal features)

> **Added Fri 20 Nov 2026** at Kaustav's instruction, from `docs/FEATURES_V3.md` (the full specification: what to build, data, privacy and offline rules, acceptance criteria). **ADR-0034** records the addition. This section adds requirements; it loosens none. Every rule in §4, §5 and §7 still holds: offline core, privacy (SYN-2, FAM-2, PRO-2), honesty (no invented data, ENG-5, TIM-2), and the engine decides (ADR-0002). Where a v3 item conflicts with an earlier section, the earlier section wins and the conflict is listed in `docs/BLOCKERS.md` (B-011).

**Tiers.** **R2-MUST** = shown in Monday's presentation; freeze Sun 22 Nov, 18:00. **R2-SHOULD** = built only after every R2-MUST in phases A–D is green, in the SHOULD pass (phase S); not green by Sun 17:00 → R3. **R3** = Round 3 prototype week (24–29 Nov), only if we advance. **(cuttable)** = the first R2-MUST to cut if behind.

**Order.** All R2-MUSTs across phases A–D first, then the SHOULD pass in this order (Kaustav, Fri 20 Nov): **VOX-2, DOCS-1**, AUTH-4, TRACK-1, DOCS-2, NAV-4, RIGHTS-1, TRACK-2, RES-2. The SHOULD pass is cut from the bottom of that list upwards, then RES-1.

**Rows** refer to the v3 rows of the behavioural matrix (ROADMAP §14.2, `docs/TEST_PLAN.md`, rows 39–68). They are proved by `make gate-v3` (all R2-MUST rows) and the per-phase gates `make gate-v3a` … `gate-v3d`; the existing `gate-p0` … `gate-p10` do not change.

### 12.1 UI and A11Y — look, shell and accessibility (phase A)

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| UI-1 | R2-MUST | Design tokens in `app/styles/tokens.css` (colour, spacing, radius, shadow, type, motion); light, dark and high-contrast token sets; sun/moon toggle that follows the device by default, is saved, and applies before first paint. | Every token text/background pair meets WCAG 2.1 AA in all three sets; no hex colour outside `tokens.css`; switching changes every screen without a reload and survives a restart offline. | 39, 40 |
| UI-2 | R2-MUST | Landing page: header, notice strip from the pack's nearest deadline, hero, hero image, auth card, category bar, "How it works", Useful Links, FAQ preview, footer. Own brand; layout only inspired by a bank sign-on page. | No `\bciti(bank\|group)?\b` or "sign on" in the built app; at 360 px no horizontal scroll, tap targets ≥ 48 px, auth card within two screen-heights; works offline after the badge. | 41, 42 |
| UI-3 | R2-MUST | One open-licence icon set imported icon by icon; 12–16 diverse illustrated avatars; licensed or AI-generated hero and section images (WebP ≤ 120 KB); no real children's photos; `docs/ASSETS.md` licence register. | Every file in `app/public/img/` has an `ASSETS.md` row; landing images ≤ 400 KB in total; every image has `alt` (empty only if decorative). | 43 |
| UI-4 | R2-MUST | App shell: header (logo, language, bell with unread count, theme, accessibility, avatar), student nav (≤ 5 tabs), teacher nav, footer with offline status, offline chip. | Every header control has an accessible name; the offline chip shows when offline; footer shows "Ready offline ✓" or the download count. | 44 |
| A11Y-1 | R2-MUST | Accessibility panel: text size 100–200%, high contrast, reduce motion, simple language (pack `simple` variant), read everything aloud; captions always on. Stored per profile (in the vault for students). | Each setting applies instantly, persists offline and is announced; at 200% no element overflows on any R2 screen. | 45 |
| A11Y-2 | R2-MUST | Keyboard, screen-reader and switch access on every screen: reading-order focus with a token focus ring, named icon buttons, visible labels, `aria-live` errors. | axe-core reports zero serious or critical issues on every R2 screen in both themes. | 46 |

### 12.2 AUTH, PROF, VOX — identity and voice (phase B)

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| AUTH-1 | R2-MUST | Auth card with Student and Teacher tabs, Log in and Sign up modes, a "Need help?" link to the FAQ; remembers the last tab. Wording "Log in" / "Sign up". | Tabs and modes reachable by role and name; the last tab is restored; no "Sign On" text. | 47 |
| AUTH-2 | R2-MUST | Student sign-up and log-in on the phone (extends PRO-1, PRO-2, PRO-4): language, first name, avatar or photo, birth month and year, class or stage, district, 4-digit PIN, optional class code (TCH-0), family step for under-18s (FAM-2), then the interview. | Both work in airplane mode; B can't open A (row 2 stays green); the picker shows only avatar and first name, never a photo. | 48 |
| AUTH-3 | R2-MUST | Teacher sign-up and log-in on the server (extends TCH-1, ADR-0010): Argon2id (or bcrypt) hashes, 5 log-in attempts per 10 minutes per email, 12-hour tokens; the last class view cached on the teacher's own device. | API tests: sign-up, log-in, wrong password, rate limit, token expiry; a teacher sees only classes they own. | 49 |
| AUTH-4 | R2-SHOULD | Teacher verification: OTP to an allowlisted institutional domain ("Verified: email at [domain]"), or a single-use invite code ("Verified: invited by [name]"). Never "Verified teacher". Unverified teachers can't send nudges. | OTP happy path, expiry, wrong code ×3, non-allowlisted → unverified, invite single-use; badge on profile and class page. | 62 |
| AUTH-5 | R3 | Restore a student profile on a new phone (online; only what was synced). | — | — |
| PROF-1 | R2-MUST | Student profile with data minimisation; an optional photo stored only in the vault as its own record, never synced, never on the picker. | The photo is unreadable without the PIN; the picker shows the avatar even when a photo is set; editing a detail re-runs matching. | 50 |
| PROF-2 | R2-MUST (display) | Teacher profile: name, designation, institution, type, district, badge, classes with codes, optional office hours. Students see only name, designation, institution and badge. | The student-facing view shows only those four fields. | 51 |
| VOX-1 | R2-MUST | Voice state machine in `app/providers/voice/` picks the prompt from the state (no profiles; profiles, none unlocked; unlocked with interview incomplete; complete; back after 7+ days). 2–3 variants rotated, fixed in demo mode; once per screen visit; mute per profile. Slotted sentences follow ADR-0032. | A unit test drives every state; an e2e test logs in an existing profile and the onboarding prompt is never requested. | 52 |
| VOX-2 | R2-SHOULD (**first in the SHOULD pass**) | Pre-rendered ElevenLabs clips for every fixed English and Hindi prompt (extends VOI-1, ADR-0030, ADR-0032; tool is `tools/render_audio`): build time only, key in `.env`, budget check before rendering, hash cache. | Completeness report lists a route for every prompt; offline playback in airplane mode; ≤ 6 MB of audio per language; the render stops with a BLOCKERS entry if the plan's limit doesn't fit. | 60 |

### 12.3 DISC and NAV-1 — discovery (phase C)

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| DISC-1 | R2-MUST | The opportunity `type` field (§6.2) is extended to seven categories: Scholarships, Govt Exams, Admissions, Free Courses, Certifications, Apprenticeships, Internships. Tabs on Discover and tiles on the landing page, each with counts by status. | Every pack opportunity has exactly one category; the build fails on a missing or unknown one; an empty tab says "Nothing verified here yet"; switching tabs never changes a status. | 53 |
| DISC-2 | R2-MUST | Region (state → district, no GPS) and stream filters, plus Open now, Closing in 14 days, Prepare now, Girls only, For students with disabilities, No exam needed; offline text search in the current language. | Filters combine with AND, never change a status, and update offline in under 200 ms on the test phone. | 54 |
| DISC-3 | R2-MUST | Official PwD opportunities (`pwd_relevant`), the UDID card and disability certificate as document types with sourced "where to get it"; a "yes" disability answer (tier 3, tap-only, "Prefer not to say") turns the PwD filter on by default. | ≥ 2 verified PwD opportunities in the pack; UDID appears in the checklist where a condition needs it; the disability answer never leaves the phone without consent (row 15 stays green). | 55 |
| NAV-1 | R2-MUST | Notifications from the pack and the app clock (deadline alerts for matched or Interested opportunities, the teacher-message slot, pack updates); unread count; offline. Dates obey TIM-2. | With the demo clock fixed, the demo persona sees the expected alerts; marking read persists offline. | 56 |

### 12.4 NAV and RES — portal (phase D)

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| NAV-2 | R2-MUST | Useful Links (DigiLocker, NSP, SWAYAM, NPTEL, Skill India Digital Hub, NAPS, UDID, AP scholarship and ITI portals, MeeSeva for AP, CSC), each with a one-line en/hi description and date checked. | Every link is HTTPS on the official-domain allowlist; region-specific links show only for that region. | 57 |
| NAV-3 | R2-MUST | FAQ: 15–20 questions in English and Hindi in seven groups, read aloud on tap, honest answers (including "Is this app official?"). | Both languages present for every question; each answer plays offline. | 58 |
| RES-1 | R2-MUST *(cuttable)* | Resources by stream (SWAYAM, NPTEL, Skill India Digital Hub, official YouTube channels), with a Download button only where the licence allows. | No Download button without `download_allowed: true`; every item links to an official or channel-owner URL with source and date checked. | 59 |

### 12.5 SHOULD pass (phase S, after VOX-2)

| ID | Tier | Requirement | Acceptance criteria | Row |
|---|---|---|---|---|
| DOCS-1 | R2-SHOULD (**second in the SHOULD pass**) | Document wallet ("My Documents") with Have it / Don't have it, how many opportunities need each document, sourced "where to get it", and a "biggest unlock" card from the engine's existing gap output. Document status is sensitive: vault only. | The "biggest unlock" count equals a fresh engine run with that document set to "have" (property test across personas); document status never syncs without consent. | 61 |
| TRACK-1 | R2-SHOULD | Application tracker: Interested → Preparing documents → Applied → Result awaited → Selected / Not selected (extends PTH-6). | Status changes persist offline and sync only as counts by default (SYN-2). | 63 |
| DOCS-2 | R2-SHOULD | "What if I…?" simulator on a copy of the profile. | Never mutates the stored profile; results equal a fresh engine run on the modified profile. | 64 |
| NAV-4 | R2-SHOULD | "How we decide": sources, verification, Near and Need info, what the AI does and doesn't do, what stays on the phone, with one real rule, quote and link from the pack. | The example quote is verbatim from the pack and its source link is the pack's; the page works offline. | 65 |
| RIGHTS-1 | R2-SHOULD | Download my data (PIN again, unencrypted-file warning) and Delete my profile (PIN, warning, server erase event when synced). | After deletion no trace of the profile remains in IndexedDB; the server erases on the delete event. | 66 |
| TRACK-2 | R2-SHOULD | Printable "take to the office" checklist through the browser's print dialog. | No sensitive field appears unless "include my details" is ticked. | 67 |
| RES-2 | R2-SHOULD | Faculty directory of officially published contacts or consented listings only. | Every entry has a source URL or a consent reference; a test fails on any entry without one. | 68 |

### 12.6 Round 3 (not in Round 2)

TEACH-1 (stuck list, nudges, class report), LIVE-1 ("New from official sites: not yet verified" lane; never an eligibility verdict; DAT-1 still applies before anything enters the verified pack), HELP-1 (nearby help offices from official directories), PREP-1 (exam prep from the conducting body's site), SHARE-1 (Web Share summary with no sensitive field), AUTH-5 (restore). No matrix rows until Round 3.

### 12.7 Data pack additions (§6.2 extended)

Per opportunity: `type` (one of the seven DISC-1 categories), `stream` (list or `any`), `region` (`national`, a state code or a district code), `pwd_relevant` (true/false); per explanation and language, an optional `simple` variant. New content: Useful Links, FAQ, resources and (SHOULD) faculty entries, each with source URL and date checked; UDID card and disability certificate document types. All of it enters through the data sheets (`data/sheets/`) and `tools/build_pack`, never by hand into `data/packs/` (CONTRACTS; B-011).
