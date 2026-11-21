# Round 2 deck: slide-by-slide outline and speaker notes

**Generated** by `docs/deck/build-deck.mjs` from `docs/deck/content.mjs` and the results files. Don't edit by hand: edit `content.mjs` and rebuild (see `docs/DECK.md`). Square-bracketed notes are instructions to the team, not script. What goes in the deck is Kaustav's call (ROADMAP §1.6).

| # | Citi section | Slide | Time |
|---|---|---|---|
| 1 | 1 · Title | Light Learning | 0:15 |
| 2 | 2 · Agenda | Agenda | 0:15 |
| 3 | 3 · Meet the team | Meet the team | 0:30 |
| 4 | 4 · Problem statement | Rural students fall out of education exactly where school should turn into a livelihood | 0:45 |
| 5 | 4 · Goals, approach, success measure | We count applications sent, not lessons finished | 0:45 |
| 6 | 5 · Architecture | The core flow never needs a network | 0:50 |
| 7 | 5 · Wireframe / POC + tech stack | A working POC, not a wireframe | 0:40 |
| 8 | 6 · Data points | Data points, every one from our results files | 0:45 |
| 9 | 6 · Demo | Demo: one phone, airplane mode on | 2:45 |
| 10 | 7 · Risks and challenges | Risks and challenges, stated plainly | 1:00 |
| 11 | 8 · Outcomes, benefits, impact | Outcomes, benefits and impact | 0:55 |
| 12 | 8 · Lessons learnt | Lessons learnt, and what comes next | 0:35 |

## Slide 1: Light Learning

*Citi section 1 · Title · 0:15*

From “what could I do?” to an application a rural student can actually submit: offline, by voice and taps, through the teacher they trust

**On the slide**

- College: VIT-AP University
- Team: Vibe Clauders
- Program: Citi India Hackathon celebrating Ada Lovelace Day · Round 2 PoC

**Speaker notes**

> Good morning. We are Vibe Clauders from VIT-AP University, and this is Light Learning, our Round 2 proof of concept for the Citi India Hackathon celebrating Ada Lovelace Day. In one line: we take a rural student from "what could I do?" to an application they can actually submit, offline, by voice and taps, through the teacher they already trust.

## Slide 2: Agenda

*Citi section 2 · Agenda · 0:15*

**Agenda**

- Title (0:15)
- Agenda (0:15)
- Meet the team (0:30)
- Problem, goals, approach, success measure (1:30)
- Architecture, POC screens, tech stack (1:30)
- Data points and demo (3:30)
- Risks and challenges (1:00)
- Outcomes, benefits, impact, lessons learnt (1:30)

**Speaker notes**

> We follow Citi's eight sections. Most of our time goes to the data points and a short demo of the real app, then the risks as they actually stand, and what we learnt.

## Slide 3: Meet the team

*Citi section 3 · Meet the team · 0:30*

**Speaker notes**

> Five of us. Kaustav built the app, directing AI coding agents under a test-first loop. Isha and Rishi own the opportunity data and the test personas. Sowmiya leads users and field work. Vedhesh runs the demo phone. Our mentor for Round 2 is Vel Iyappan Punamalai. After our session with him we added scholarships for students with disabilities to the pack. [Kaustav: Vedhesh's role is still unconfirmed (PRD Q11): fill it in content.mjs or the card stays "proposed". UDID card guidance is NOT in the guntur-v3 pack yet, so don't say it on stage unless research drafts it from an official source and it ships before the freeze. Confirm each card matches what each person actually did. Never say the data was checked by two people (ADR-0028).]

## Slide 4: Rural students fall out of education exactly where school should turn into a livelihood

*Citi section 4 · Problem statement · 0:45*

**Figures**

- **32.6%**: out of education at age 18, up from 3.9% at age 14
- **19.8%**: of girls own a smartphone, against 43.7% of boys. The phone is shared
- **1 in 4**: cannot fluently read a Class II text in their own language

*Source: ASER 2023 “Beyond Basics”, 34,745 youth aged 14–18 in 26 states (PRD §1)*

**The gap:** Help already exists: National Scholarship Portal, NAPS apprenticeships, AP POLYCET, ITI seats. Existing tools stop at a suggestion or a listing, and none reaches parents who cannot read.

**Speaker notes**

> ASER 2023 surveyed 34,745 young people. Out of education rises from 3.9% at 14 to 32.6% at 18, which is exactly where school should turn into work. The phone is shared: only 19.8% of girls own one. And a quarter can't fluently read a Class II text. The money and the seats already exist: scholarships, NAPS apprenticeships, POLYCET, ITI. What's missing is the last mile, from "what could I do" to an application that's actually sent.

## Slide 5: We count applications sent, not lessons finished

*Citi section 4 · Goals, approach, success measure · 0:45*

**Goals**

- Find real opportunities in your district with no network, by taps and voice
- Every result traceable to an official source sentence; every gap says what to do
- Know when you can apply: now, soon, or prepare now
- Bring the family in; the teacher sees who is stuck, never caste or income

**Approach**

- Interview: Short tap-and-listen interview; “I don’t know” is always fine
- Rules engine: Runs on the phone and checks real district opportunities
- Pathway: Documents, timing and where to go, then “I applied”
- Family + teacher: One-minute voice summary; class view with consent

**Success measure:** Applications sent. Primary measure (PTH-6). Then: the share of matches a student had never heard of.

**Speaker notes**

> Our goals come from the PRD. Offline discovery by taps and voice. Every result traceable to the official sentence it came from. Timing, so a closed window becomes "prepare now". And the family and the teacher brought in, without exposing caste or income. The approach: an interview, a rules engine on the phone, a pathway, then the family and the teacher. Our success measure is deliberately hard: applications sent, not lessons finished.

## Slide 6: The core flow never needs a network

*Citi section 5 · Architecture · 0:50*

**Principle:** The rules decide; the LLM explains. Diagram: build tools → phone (offline) → server (online extras).

**Speaker notes**

> Everything a student does runs on the phone: the screens, the rules engine, the voice chain and encrypted local storage with the district data pack. The server only syncs and adds online extras. Because eligibility is computed on the phone, sensitive answers never need to leave it. By default the teacher gets counts and flags, and anything sensitive needs a recorded consent event. Ask is anonymous: only the question and at most one opportunity ID. And the rules decide eligibility; the LLM only explains.

## Slide 7: A working POC, not a wireframe

*Citi section 5 · Wireframe / POC + tech stack · 0:40*

**Screens (from docs/screens/)**

- Landing: `docs/screens/landing-light-360.png`
- Matches: `docs/screens/matches-light-360.png`
- Opportunity: `docs/screens/opportunity-light-360.png`
- Teacher: `docs/screens/teacher-light-360.png`

**Tech stack**

- App: React + TypeScript PWA, Vite
- On-phone data: IndexedDB (Dexie), encrypted
- Rules engine: Our own, deterministic, data-driven
- Backend: FastAPI + PostgreSQL, OpenAPI docs
- AI: Gemini for Ask, from pack records
- Data pipeline: pandas pack build, quote checker
- Quality: Vitest, pytest, Playwright, axe
- Hosting: Vercel (app), Render (API)

**Speaker notes**

> These are real screens from the deployed build, not mock-ups. Landing, matches, an opportunity with its official source, and the teacher view. The stack: a React and TypeScript installable web app, so a judge or a teacher can open it from a link and it still works offline. FastAPI and PostgreSQL for sync, with OpenAPI docs. A pandas pipeline turns the data team's verified sheet into the pack the phone uses.

## Slide 8: Data points, every one from our results files

*Citi section 6 · Data points · 0:45*

**Figures**

- **11**: opportunities in the Guntur pack, each quote machine-checked at source
- **27/27**: MUST behaviour rows green in the test matrix
- **2,018**: automated test results in the last rows report
- **1.39 ms**: slowest eligibility run (budget 100 ms)
- **228 ms**: cold open with the network off (limit 3 s)
- **161.5 kB**: app code, gzip (budget 400 kB)

**One rule, verbatim (AICTE Pragati scholarship for girls (Diploma)):** "Family income from all sources should not be more than Rs. 8 lakh per annum during the current financial year." Source: https://scholarships.gov.in/public/schemeGuidelines/AICTE/AICTE_2011_G.pdf, checked 2026-11-18.

**Field:** Usability testing with rural students is our next step

**Speaker notes**

> Every number here is copied by the build from our results files, not typed. 11 opportunities in the Guntur pack, 11 of 11 with an official URL and a quoted sentence, every quote machine-checked against its source: 9 scholarships and 2 entrance exams. 27/27 MUST behaviour rows green. The engine's slowest run is 1.39 ms, and cold open with the network off is 228 ms. Both were measured on a laptop, cold open with the CPU slowed 4×, not on the test phone. Here is one rule exactly as the official document says it: the app shows this sentence when a student asks "Why?". We have no field numbers to show yet, so we show none: usability testing with rural students is our next step.

## Slide 9: Demo: one phone, airplane mode on

*Citi section 6 · Demo · 2:45*

**Demo steps**

- Offline: Airplane mode on, on camera. Lakshmi picks English, opens her profile with picture and PIN
- Matches: A near match with its gap read aloud; “Why?” shows the official sentence
- Prepare now: POLYCET before its window opens; the family summary plays
- Shared phone: Ravi, in Hindi: an opportunity, its documents, “I applied”
- Sync: Airplane mode off: the teacher sees both students and who is stuck, no caste or income
- Ask: A spoken question, answered with the opportunity it came from

**Speaker notes**

> [Play the recorded demo, under 2:45. Lakshmi and Ravi are fictional demo personas; the clock is fixed at Mon 23 Nov, 11:00 IST.] If running live: airplane mode on first, on camera. Shorten the narration before you cut a step. [Kaustav: insert the video link or embed it here in Canva.]

## Slide 10: Risks and challenges, stated plainly

*Citi section 7 · Risks and challenges · 1:00*

**Risks**

- Telugu: Guntur speaks Telugu first; this build ships English and Hindi. Regional languages are on-demand packs, labelled until reviewed
- Data coverage: 11 opportunities, one district. Quotes are machine-checked at source; a person reading each rule is still to come (ADR-0028)
- Field evidence: No rural usability results yet. We report the real number, including zero
- Closed windows: Most windows are shut in November. Timing states and “Prepare now” turn that into preparation
- AI grounding: The LLM never decides eligibility. Ask is anonymous, answers only from pack records, and has a kill switch
- Auth shortcut: Teacher sign-in uses the OAuth2 password flow (PoC). Production moves to authorization code with PKCE (RFC 9700)

**Speaker notes**

> Our real risks. Telugu: Guntur families speak Telugu first, and this build ships English and Hindi, with regional languages as packs that stay labelled until a person reviews them. Coverage: 11 opportunities in one district. Every quote is machine-checked against its official source, but no person has yet read every rule against its quote, and we say so. Field evidence: we have no rural usability results yet, and we won't show numbers we don't have. Windows are mostly closed in November, which is why timing is built in. And two honest shortcuts: AI only explains, and teacher sign-in is a PoC flow that moves to PKCE in production.

## Slide 11: Outcomes, benefits and impact

*Citi section 8 · Outcomes, benefits, impact · 0:55*

**Outcome:** A working offline POC: 27/27 MUST rows green, English + Hindi packs with 335 items each, a Guntur pack of 11 source-quoted opportunities

**Benefits**

- Students: Know what they can apply for, when, and what single step is missing
- Families: Hear a one-minute summary in their language; consent for under-18s
- Teachers: See who is stuck across 40+ students, without sensitive data
- Sponsors and the state: Scholarship and apprenticeship money reaches students who never knew to look

Business model: students never pay. CSR sponsors pay per verified placement; state skill missions license the teacher dashboard; employers pay per apprentice placed; teachers sell modules.

**Speaker notes**

> What we have: a working offline proof of concept with 27/27 MUST behaviour rows green. Who benefits: students, families, teachers, and the sponsors and state schemes whose money currently reaches only those who know where to look. Students never pay: CSR sponsors pay per verified placement, state skill missions license the teacher dashboard, employers pay per apprentice. [Isha: unit economics only from a real price list, ROADMAP §19.2. No figure goes on this slide until it is computed.]

## Slide 12: Lessons learnt, and what comes next

*Citi section 8 · Lessons learnt · 0:35*

**Lessons**

- Deterministic rules made every result testable and explainable; the LLM is better as an explainer than a judge
- Timing matters as much as eligibility: a closed window is a reason to prepare, not a dead end
- Verifying data was the bottleneck, not writing code
- Privacy by architecture: compute on the phone, sync counts and flags

**Next**

- Usability sessions with rural students
- Reviewed Telugu pack
- More districts as data packs
- Indic speech (Bhashini or an open model)

**Speaker notes**

> Four lessons. Deterministic rules made every result testable; the LLM is a better explainer than a judge. Timing matters as much as eligibility. Verifying data, not writing code, was the bottleneck. And privacy is easiest when it's the architecture. Next: usability sessions with rural students, a reviewed Telugu pack, more districts as data packs, and Indic speech. Thank you. We're happy to take questions.
