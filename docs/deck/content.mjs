// Slide-by-slide content and speaker notes for Citi's 8-section Round 2 template
// (docs/BRIEF.md §4, ROADMAP §19.2). Every app- or test-produced number comes from
// `f` (facts.mjs). Third-party figures carry their source (ASER 2023, PRD §1).
// What goes in the deck is Kaustav's call (ROADMAP §1.6): this is a draft.

export const TEAM = [
  { name: 'Kaustav Chakraborty', role: 'Team lead · developer', line: 'Built the app, directing an AI agent team under a test-first loop' },
  { name: 'Isha Ukey', role: 'Data · deck · backup presenter', line: 'NAPS, ITI and POLYCET data; test personas' },
  { name: 'Rishi Vivek Choudhary', role: 'Data · deck', line: 'Scholarship rules, sources and timing; pathways' },
  { name: 'GV Sowmiya', role: 'Users and field', line: 'Field and discovery sessions; consent; demo video' },
  { name: 'Vedhesh A', role: 'Demo operations', line: 'Demo phone operator and second data checker (proposed)' },
];
// Name as Citi wrote it (docs/BRIEF.md §3). The change is Kaustav's account of the session (Sat 21 Nov);
// only what is in the pack is claimed (opp_pre_matric_disability, opp_post_matric_disability).
export const MENTOR = {
  name: 'Punamalai, Vel Iyappan',
  role: 'Mentor · Citi India Hackathon Round 2',
  change: 'What changed after our session: scholarships for students with disabilities (pre- and post-matric) are now in the pack',
};

export function slides(f) {
  const field = f.fieldTest
    ? `Field sessions: see metrics/field-test.json`
    : 'Usability testing with rural students is our next step';
  return [
    {
      id: 'title', section: '1 · Title', time: '0:15', layout: 'title',
      title: 'Light Learning',
      subtitle: 'From “what could I do?” to an application a rural student can actually submit: offline, by voice and taps, through the teacher they trust',
      meta: [['College', 'VIT-AP University'], ['Team', 'Vibe Clauders'], ['Program', 'Citi India Hackathon celebrating Ada Lovelace Day · Round 2 PoC']],
      screen: 'landing',
      notes: `Good morning. We are Vibe Clauders from VIT-AP University, and this is Light Learning, our Round 2 proof of concept for the Citi India Hackathon celebrating Ada Lovelace Day. In one line: we take a rural student from "what could I do?" to an application they can actually submit, offline, by voice and taps, through the teacher they already trust.`,
    },
    {
      id: 'agenda', section: '2 · Agenda', time: '0:15', layout: 'agenda',
      title: 'Agenda',
      items: [
        ['Title', '0:15'], ['Agenda', '0:15'], ['Meet the team', '0:30'], ['Problem, goals, approach, success measure', '1:30'],
        ['Architecture, POC screens, tech stack', '1:30'], ['Data points and demo', '3:30'], ['Risks and challenges', '1:00'],
        ['Outcomes, benefits, impact, lessons learnt', '1:30'],
      ],
      notes: `We follow Citi's eight sections. Most of our time goes to the data points and a short demo of the real app, then the risks as they actually stand, and what we learnt.`,
    },
    {
      id: 'team', section: '3 · Meet the team', time: '0:30', layout: 'team',
      title: 'Meet the team',
      notes: `Five of us. Kaustav built the app, directing AI coding agents under a test-first loop. Isha and Rishi own the opportunity data and the test personas. Sowmiya leads users and field work. Vedhesh runs the demo phone. Our mentor for Round 2 is Vel Iyappan Punamalai. After our session with him we added scholarships for students with disabilities to the pack. [Kaustav: Vedhesh's role is still unconfirmed (PRD Q11): fill it in content.mjs or the card stays "proposed". UDID card guidance is NOT in the guntur-v3 pack yet, so don't say it on stage unless research drafts it from an official source and it ships before the freeze. Confirm each card matches what each person actually did. Never say the data was checked by two people (ADR-0028).]`,
    },
    {
      id: 'problem', section: '4 · Problem statement', time: '0:45', layout: 'problem',
      title: 'Rural students fall out of education exactly where school should turn into a livelihood',
      stats: [
        { big: '32.6%', label: 'out of education at age 18, up from 3.9% at age 14' },
        { big: '19.8%', label: 'of girls own a smartphone, against 43.7% of boys. The phone is shared' },
        { big: '1 in 4', label: 'cannot fluently read a Class II text in their own language' },
      ],
      source: 'Source: ASER 2023 “Beyond Basics”, 34,745 youth aged 14–18 in 26 states (PRD §1)',
      gap: 'Help already exists: National Scholarship Portal, NAPS apprenticeships, AP POLYCET, ITI seats. Existing tools stop at a suggestion or a listing, and none reaches parents who cannot read.',
      notes: `ASER 2023 surveyed 34,745 young people. Out of education rises from 3.9% at 14 to 32.6% at 18, which is exactly where school should turn into work. The phone is shared: only 19.8% of girls own one. And a quarter can't fluently read a Class II text. The money and the seats already exist: scholarships, NAPS apprenticeships, POLYCET, ITI. What's missing is the last mile, from "what could I do" to an application that's actually sent.`,
    },
    {
      id: 'goals', section: '4 · Goals, approach, success measure', time: '0:45', layout: 'goals',
      title: 'We count applications sent, not lessons finished',
      goals: [
        'Find real opportunities in your district with no network, by taps and voice',
        'Every result traceable to an official source sentence; every gap says what to do',
        'Know when you can apply: now, soon, or prepare now',
        'Bring the family in; the teacher sees who is stuck, never caste or income',
      ],
      approach: [
        ['Interview', 'Short tap-and-listen interview; “I don’t know” is always fine'],
        ['Rules engine', 'Runs on the phone and checks real district opportunities'],
        ['Pathway', 'Documents, timing and where to go, then “I applied”'],
        ['Family + teacher', 'One-minute voice summary; class view with consent'],
      ],
      measure: 'Applications sent',
      measureSub: 'Primary measure (PTH-6). Then: the share of matches a student had never heard of.',
      notes: `Our goals come from the PRD. Offline discovery by taps and voice. Every result traceable to the official sentence it came from. Timing, so a closed window becomes "prepare now". And the family and the teacher brought in, without exposing caste or income. The approach: an interview, a rules engine on the phone, a pathway, then the family and the teacher. Our success measure is deliberately hard: applications sent, not lessons finished.`,
    },
    {
      id: 'arch', section: '5 · Architecture', time: '0:50', layout: 'arch',
      title: 'The core flow never needs a network',
      principle: 'The rules decide; the LLM explains',
      notes: `Everything a student does runs on the phone: the screens, the rules engine, the voice chain and encrypted local storage with the district data pack. The server only syncs and adds online extras. Because eligibility is computed on the phone, sensitive answers never need to leave it. By default the teacher gets counts and flags, and anything sensitive needs a recorded consent event. Ask is anonymous: only the question and at most one opportunity ID. And the rules decide eligibility; the LLM only explains.`,
    },
    {
      id: 'poc', section: '5 · Wireframe / POC + tech stack', time: '0:40', layout: 'poc',
      title: 'A working POC, not a wireframe',
      screens: [['landing', 'Landing'], ['matches', 'Matches'], ['opportunity', 'Opportunity'], ['teacher', 'Teacher']],
      stack: [
        ['App', 'React + TypeScript PWA, Vite'],
        ['On-phone data', 'IndexedDB (Dexie), encrypted'],
        ['Rules engine', 'Our own, deterministic, data-driven'],
        ['Backend', 'FastAPI + PostgreSQL, OpenAPI docs'],
        ['AI', 'Gemini for Ask, from pack records'],
        ['Data pipeline', 'pandas pack build, quote checker'],
        ['Quality', 'Vitest, pytest, Playwright, axe'],
        ['Hosting', 'Vercel (app), Render (API)'],
      ],
      notes: `These are real screens from the deployed build, not mock-ups. Landing, matches, an opportunity with its official source, and the teacher view. The stack: a React and TypeScript installable web app, so a judge or a teacher can open it from a link and it still works offline. FastAPI and PostgreSQL for sync, with OpenAPI docs. A pandas pipeline turns the data team's verified sheet into the pack the phone uses.`,
    },
    {
      id: 'data', section: '6 · Data points', time: '0:45', layout: 'data',
      title: 'Data points, every one from our results files',
      stats: [
        { big: f.opportunities.display, label: `opportunities in the ${cap(f.district)} pack, each quote machine-checked at source` },
        { big: f.mustRows.display, label: 'MUST behaviour rows green in the test matrix' },
        { big: f.testsSeen.display, label: 'automated test results in the last rows report' },
        { big: f.engineMs.display, label: `slowest eligibility run (budget ${f.engineBudget.display})` },
        { big: f.coldOpenMs.display, label: `cold open with the network off (limit ${f.coldOpenLimit.display})` },
        { big: f.appSize.display, label: `app code, gzip (budget ${f.appBudget.display})` },
      ],
      rule: f.rule,
      field,
      caption: `Copied by the deck build from metrics/tests.json, metrics/perf.json and the data pack. Timings measured on a laptop (cold open with the CPU slowed ${f.cpuSlowdown.display}), not on the test phone.`,
      notes: `Every number here is copied by the build from our results files, not typed. ${f.opportunities.display} opportunities in the ${cap(f.district)} pack, ${f.withSource.display} with an official URL and a quoted sentence, every quote machine-checked against its source: ${f.scholarships.display} scholarships and ${f.exams.display} entrance exams. ${f.mustRows.display} MUST behaviour rows green. The engine's slowest run is ${f.engineMs.display}, and cold open with the network off is ${f.coldOpenMs.display}. Both were measured on a laptop, cold open with the CPU slowed ${f.cpuSlowdown.display}, not on the test phone. Here is one rule exactly as the official document says it: the app shows this sentence when a student asks "Why?". ${f.fieldTest ? 'Field numbers come from metrics/field-test.json.' : 'We have no field numbers to show yet, so we show none: usability testing with rural students is our next step.'}`,
    },
    {
      id: 'demo', section: '6 · Demo', time: '2:45', layout: 'demo',
      title: 'Demo: one phone, airplane mode on',
      steps: [
        ['Offline', 'Airplane mode on, on camera. Lakshmi picks English, opens her profile with picture and PIN'],
        ['Matches', 'A near match with its gap read aloud; “Why?” shows the official sentence'],
        ['Prepare now', 'POLYCET before its window opens; the family summary plays'],
        ['Shared phone', 'Ravi, in Hindi: an opportunity, its documents, “I applied”'],
        ['Sync', 'Airplane mode off: the teacher sees both students and who is stuck, no caste or income'],
        ['Ask', 'A spoken question, answered with the opportunity it came from'],
      ],
      notes: `[Play the recorded demo, under 2:45. Lakshmi and Ravi are fictional demo personas; the clock is fixed at Mon 23 Nov, 11:00 IST.] If running live: airplane mode on first, on camera. Shorten the narration before you cut a step. [Kaustav: insert the video link or embed it here in Canva.]`,
    },
    {
      id: 'risks', section: '7 · Risks and challenges', time: '1:00', layout: 'risks',
      title: 'Risks and challenges, stated plainly',
      risks: [
        ['Telugu', f.telugu ? 'Telugu pack shipped, machine-translated and labelled' : 'Guntur speaks Telugu first; this build ships English and Hindi. Regional languages are on-demand packs, labelled until reviewed'],
        ['Data coverage', `${f.opportunities.display} opportunities, one district. Quotes are machine-checked at source; a person reading each rule is still to come (ADR-0028)`],
        ['Field evidence', f.fieldTest ? 'Small field sample: see the results file' : 'No rural usability results yet. We report the real number, including zero'],
        ['Closed windows', 'Most windows are shut in November. Timing states and “Prepare now” turn that into preparation'],
        ['AI grounding', 'The LLM never decides eligibility. Ask is anonymous, answers only from pack records, and has a kill switch'],
        ['Auth shortcut', 'Teacher sign-in uses the OAuth2 password flow (PoC). Production moves to authorization code with PKCE (RFC 9700)'],
      ],
      notes: `Our real risks. Telugu: Guntur families speak Telugu first, and this build ships English and Hindi, with regional languages as packs that stay labelled until a person reviews them. Coverage: ${f.opportunities.display} opportunities in one district. Every quote is machine-checked against its official source, but no person has yet read every rule against its quote, and we say so. Field evidence: ${f.fieldTest ? 'our sample is small' : 'we have no rural usability results yet, and we won\'t show numbers we don\'t have'}. Windows are mostly closed in November, which is why timing is built in. And two honest shortcuts: AI only explains, and teacher sign-in is a PoC flow that moves to PKCE in production.`,
    },
    {
      id: 'outcomes', section: '8 · Outcomes, benefits, impact', time: '0:55', layout: 'outcomes',
      title: 'Outcomes, benefits and impact',
      outcomes: `A working offline POC: ${f.mustRows.display} MUST rows green, ${f.languages.display} packs with ${f.langItems.display} items each, a ${cap(f.district)} pack of ${f.opportunities.display} source-quoted opportunities`,
      benefits: [
        ['Students', 'Know what they can apply for, when, and what single step is missing'],
        ['Families', 'Hear a one-minute summary in their language; consent for under-18s'],
        ['Teachers', 'See who is stuck across 40+ students, without sensitive data'],
        ['Sponsors and the state', 'Scholarship and apprenticeship money reaches students who never knew to look'],
      ],
      model: 'Business model: students never pay. CSR sponsors pay per verified placement; state skill missions license the teacher dashboard; employers pay per apprentice placed; teachers sell modules.',
      notes: `What we have: a working offline proof of concept with ${f.mustRows.display} MUST behaviour rows green. Who benefits: students, families, teachers, and the sponsors and state schemes whose money currently reaches only those who know where to look. Students never pay: CSR sponsors pay per verified placement, state skill missions license the teacher dashboard, employers pay per apprentice. [Isha: unit economics only from a real price list, ROADMAP §19.2. No figure goes on this slide until it is computed.]`,
    },
    {
      id: 'lessons', section: '8 · Lessons learnt', time: '0:35', layout: 'lessons',
      title: 'Lessons learnt, and what comes next',
      lessons: [
        'Deterministic rules made every result testable and explainable; the LLM is better as an explainer than a judge',
        'Timing matters as much as eligibility: a closed window is a reason to prepare, not a dead end',
        'Verifying data was the bottleneck, not writing code',
        'Privacy by architecture: compute on the phone, sync counts and flags',
      ],
      next: ['Usability sessions with rural students', 'Reviewed Telugu pack', 'More districts as data packs', 'Indic speech (Bhashini or an open model)'],
      notes: `Four lessons. Deterministic rules made every result testable; the LLM is a better explainer than a judge. Timing matters as much as eligibility. Verifying data, not writing code, was the bottleneck. And privacy is easiest when it's the architecture. Next: usability sessions with rural students, a reviewed Telugu pack, more districts as data packs, and Indic speech. Thank you. We're happy to take questions.`,
    },
  ];
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
