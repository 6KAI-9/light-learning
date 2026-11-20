# LIGHT LEARNING — FEATURE SPEC v3 (UI overhaul + new features)
**Lives at `docs/FEATURES_V3.md` · Written Fri 20 Nov 2026 · Owner: Kaustav**

> **What this file is.** The complete specification for the v3 overhaul: new look, proper login and sign-up, profiles, voice, resources, discovery, accessibility, portal utilities, and a set of new features. It is written for Claude Code to execute without guessing. Every feature has an ID, a tier, a phase, what to build, the data it touches, the privacy and offline rules it must follow, and acceptance criteria you can turn straight into tests.
>
> **Authority.** `docs/BRIEF.md` > `docs/PRD.md` > **this file** > `docs/ROADMAP.md`. This file adds to the PRD; it does not loosen any PRD rule. If a feature here conflicts with a PRD MUST (offline core, privacy, honesty, engine decides), the PRD wins and you raise it in `docs/BLOCKERS.md`.
>
> **Before you write code:**
> 1. **Record the baseline.** Run `make ci` and write in `docs/STATE.md` which matrix rows are green today and which tests fail. From then on, no row that was green at baseline may go red.
> 2. **Ask Kaustav which goes first:** the open ROADMAP gate work (for example the failing sync tests) or Phase A of this file. Record his answer in `STATE.md`. Don't decide it yourself.
> 3. **Add the IDs.** Put every ID below into `docs/PRD.md` as a new section "§12 v3 features", and give each MUST and SHOULD at least one new behavioural-matrix row (rows 39+ in ROADMAP §14.2 and `docs/TEST_PLAN.md`). Rows 39+ get their own target, `make gate-v3`, so the existing `gate-pN` targets don't change. Log one ADR per phase in `docs/DECISIONS.md`.
> 4. **Reconcile with the repo.** IDs (PRO-1, TCH-0, FAM-2, SYN-2, PTH-6, INT-4…), file paths and ADR numbers here were written from the PRD and ROADMAP drafts, not from the repo. Where the repo differs, follow the repo and list the mismatch in `docs/BLOCKERS.md`; don't guess.
> 5. **Extend the ownership map.** Add the new paths (`app/styles/`, `app/public/img/`, `docs/ASSETS.md`, `docs/screens/`, `server/config/`, `tools/render-audio/`, the new pack files) to `scripts/ownership.mjs` so `commit-green.sh` accepts them.
>
> Then build in the order in §3.

---

## 0. Ground rules for this overhaul — read before every task

1. **Re-skin and add; don't rewrite.** The engine (`app/core/`), offline mode, sync privacy and the vault stay as they are (their tests are whatever the baseline says). New screens call existing core functions. If a feature seems to need a core change, write it as a contract change through the lead (CLAUDE.md).
2. **Own brand.** The product is **Light Learning**. The layout and palette are *inspired by* Citi's sign-on page (clean white and soft grey, deep blue primary, top nav, notice strip, hero left, photo centre, elevated card right, icon category bar below). **Never** use Citi's logo, wordmark, "Sign On" wording, FDIC-style strip, bank imagery or any text that makes the page look like Citi's or any bank's real login page.
3. **Offline-first stays.** Everything a student does (sign-up, log-in, profile, interview, matches, pathway, documents, tracker, notifications from the pack, FAQ, accessibility settings) works in airplane mode after the "Ready offline ✓" badge. Only these need a connection: teacher sign-up and verification, live web results, YouTube, Ask, restore-on-new-phone.
4. **Privacy rules carry over unchanged.**
    - Sensitive fields (caste category, income, disability, religion or minority status, documents held) and **any real photo** stay on the phone, encrypted in the vault, never synced without consent.
    - Collect the **minimum**. Never ask for or store Aadhaar numbers, bank account numbers or full addresses. Link to DigiLocker instead.
    - Under-18s need a parental consent event before anything sensitive is shared (FAM-2).
5. **No invented data.** Every opportunity, link, resource, faculty contact, office address and date comes from an official or published source, with the source URL and the date it was checked, in the data pack. Anything fetched live and not yet verified is labelled as such and never gets an eligibility verdict.
6. **No real children's photos** anywhere in the app's assets. Hero and sample images are licensed stock or AI-generated, recorded with their licence in `docs/ASSETS.md`.
7. **Tests by role and label.** End-to-end tests find elements by accessible role and name ("button", "Log in"), never by CSS class or layout. That is what lets the redesign happen without breaking the existing tests. Where an old test selects by class, change the selector to role and label, not the behaviour it checks.
8. **Colours only through design tokens.** No hex values in components. Light and dark themes are two token sets.
9. **Keys stay on the server.** ElevenLabs, email (OTP) and LLM keys live in server environment variables or build-time `.env`, never in the app bundle or the repo.
10. **Workflow.** Test first → implement → `scripts/commit-green.sh` → update your `STATE.md` section → `/compact` between phases. One ADR per phase.
11. **Size budget.** Row 35 (app code under 200 KB compressed) still applies. Import icons one by one (never a whole icon library), use the system font stack or one small self-hosted font subset, and keep images out of the JavaScript bundle.

---

## 1. Tiers and timing

| Tier | Meaning | Deadline |
|---|---|---|
| **R2-MUST** | Visible in Monday's presentation (screens shown in Citi template section 5) | Sun 22 Nov, 18:00 freeze |
| **R2-SHOULD** | Built only after **every** R2-MUST in phases A–D is green (target Sat 23:00), in the SHOULD pass (phase S). Whatever isn't green by Sun 17:00 moves to R3 | Sun 22 Nov, 18:00 |
| **R3** | Round 3 prototype week, if we advance (demo is mandatory then) | 24–29 Nov |

**One rule for order:** all R2-MUSTs across phases A–D first, then the SHOULD pass. Inside a phase, skip its SHOULD items until the SHOULD pass.

The demo is optional in Round 2. The cut order if behind is: the SHOULD pass from the bottom of its list upwards, then any R2-MUST item marked *(cuttable)*. Kaustav can move any item between tiers; the lead updates this file when he does.

---

## 2. Feature index

| ID | Feature | Tier | Phase |
|---|---|---|---|
| UI-1 | Design tokens, light and dark themes, theme toggle | R2-MUST | A |
| UI-2 | Landing page layout (inspired by Citi's sign-on page, own brand) | R2-MUST | A |
| UI-3 | Icon set, images, avatars, hero image | R2-MUST | A |
| UI-4 | App shell: header, nav, notice strip, footer | R2-MUST | A |
| A11Y-1 | Accessibility panel: text size, high contrast, reduce motion, simple language | R2-MUST | A |
| A11Y-2 | Screen reader, keyboard and switch access throughout | R2-MUST | A |
| AUTH-1 | Auth card with Student and Teacher tabs, Log in and Sign up | R2-MUST | B |
| AUTH-2 | Student sign-up and log-in (offline, on-device) | R2-MUST | B |
| AUTH-3 | Teacher sign-up and log-in (server, OAuth2) | R2-MUST | B |
| AUTH-4 | Teacher verification with an institutional email (OTP) | R2-SHOULD | S |
| AUTH-5 | Restore a student profile on a new phone | R3 | — |
| PROF-1 | Student profile: avatar or photo, details, languages | R2-MUST | B |
| PROF-2 | Teacher profile: name, designation, institution, verified badge | R2-MUST | B |
| VOX-1 | Context-aware voice prompts (no repeated onboarding) | R2-MUST | B |
| VOX-2 | ElevenLabs pre-rendered audio for fixed prompts (en, hi) | R2-SHOULD | S |
| DISC-1 | Opportunity subcategories | R2-MUST | C |
| DISC-2 | Region and stream filters, search | R2-MUST | C |
| DISC-3 | Disability-specific opportunities and documents | R2-MUST | C |
| NAV-1 | Notifications (from pack deadlines, offline) | R2-MUST | C |
| NAV-2 | Useful Links (DigiLocker, NSP, SWAYAM, …) | R2-MUST | D |
| NAV-3 | FAQ (en, hi, read aloud) | R2-MUST | D |
| RES-1 | Resources by stream (SWAYAM/NPTEL, YouTube, downloads) | R2-MUST *(cuttable)* | D |
| DOCS-1 | Document wallet with "biggest unlock" | R2-SHOULD | S |
| RES-2 | Faculty directory (official contacts only) | R2-SHOULD | S |
| TRACK-1 | Application tracker (status per opportunity) | R2-SHOULD | S |
| DOCS-2 | "What if" simulator: see what one fix unlocks | R2-SHOULD | S |
| NAV-4 | "How we decide" transparency page | R2-SHOULD | S |
| RIGHTS-1 | Download my data, delete my profile | R2-SHOULD | S |
| TRACK-2 | Printable "take to the office" checklist | R2-SHOULD | S |
| TEACH-1 | Teacher class tools: stuck list, nudges, class report | R3 | — |
| LIVE-1 | Live opportunities from official sites ("not yet verified" lane) | R3 | — |
| HELP-1 | Nearby help offices (CSC, MeeSeva, ITI, employment exchange) | R3 | — |
| PREP-1 | Exam prep corner (official syllabus and past papers) | R3 | — |
| SHARE-1 | Share a pathway with family (WhatsApp share sheet) | R3 | — |

---

## 3. Build order across `app/`, `server/` and the data pack

| Phase | When | `app/` | `server/` | Data pack and `tools/` |
|---|---|---|---|---|
| **A. Foundation** | Fri evening | UI-1 tokens and themes; UI-4 shell; UI-2 landing layout; UI-3 icons and assets; A11Y-1 panel; A11Y-2 base | — | `docs/ASSETS.md` licence register |
| **B. Identity** | Sat morning | AUTH-1 card; AUTH-2 student; PROF-1; PROF-2 display; VOX-1 | AUTH-3 teacher accounts | — |
| **C. Discovery** | Sat afternoon | DISC-1, DISC-2, DISC-3 screens; NAV-1 | — | `type` extended to the seven categories; new fields `stream`, `region`, `pwd_relevant`; PwD opportunities |
| **D. Portal** | Sat evening (all R2-MUSTs green by 23:00) | NAV-2, NAV-3; RES-1 | — | `links.json`, `faq.json`, `resources.json`, each with sources |
| **S. SHOULD pass** | Sun until 17:00, in this order | DOCS-1, AUTH-4 badge, VOX-2 player (pre-rendered → device TTS), TRACK-1, DOCS-2, NAV-4, RIGHTS-1, TRACK-2, RES-2 | AUTH-4 OTP and invite codes | `tools/render-audio` with ElevenLabs (en + hi fixed prompts); `faculty.json` |
| **F. Round 3** | 24–29 Nov | AUTH-5, LIVE-1 UI, HELP-1, PREP-1, SHARE-1, TEACH-1 | LIVE-1 fetch job, AUTH-5 restore, TEACH-1 nudges | Daily refresh pipeline with quote verification |

Sun 17:00–18:00 is for the freeze: final `make ci`, screenshots, `STATE.md`.

Each phase ends with: its new matrix rows green, `make ci` with no row that was green at baseline gone red, a screenshot of each new screen in light and dark mode at 360 px width saved to `docs/screens/`, and a `STATE.md` status.

---

## 4. Feature specifications

### UI-1 · Design tokens, light and dark themes, theme toggle — R2-MUST · Phase A

**Build**
- A single tokens file (`app/styles/tokens.css`) defining CSS custom properties for colour, spacing, radius, shadow, type scale and motion. Components use only tokens.
- **Light theme:** page background white; secondary surfaces soft grey (around `#F4F6F8`); primary a deep blue (around `#0B4EA2`); primary hover darker; text near-black (`#1A1F27`) on white; muted text dark grey; borders light grey; one accent for success (green) and one for warning (amber).
- **Dark theme:** background near-black navy (`#0E1420`); surfaces slightly lighter; primary a lighter blue that keeps contrast; text off-white.
- **Toggle:** a sun/moon button in the header. Default follows the device setting (`prefers-color-scheme`). The choice is saved in local storage (wrapped in try/catch) and applied before first paint so there's no flash.
- **High-contrast theme** (A11Y-1) is a third token set.

**Acceptance**
- Every text/background pair in both themes meets WCAG 2.1 AA (4.5:1 body, 3:1 large text and icons). A test computes the contrast of each token pair.
- Switching theme changes every screen with no reload, and the choice survives a restart offline.
- A lint rule or test fails on any hex colour outside `tokens.css`.

### UI-2 · Landing page layout — R2-MUST · Phase A

**Layout, top to bottom (mobile first; desktop shown in brackets):**
1. **Header (UI-4):** Light Learning logo (our own mark, a simple lamp or light-ray icon), language picker, notifications bell (NAV-1), theme toggle, accessibility button.
2. **Notice strip:** one dismissible line with an info icon, e.g. "Applications for [opportunity] close on [date]. See what's open now." The text comes from the pack's nearest deadline (NAV-1 data), never hardcoded. Dismissal is remembered for that notice only.
3. **Hero:** small overline ("FROM YOUR VILLAGE TO A REAL APPLICATION"), headline ("Find scholarships, exams and apprenticeships you can actually apply for"), one supporting line, and a secondary button ("See how it works"). [Desktop: hero text left, hero image centre, auth card right. Mobile: hero text, then the auth card, then the image.]
4. **Hero image:** a clean, licensed or AI-generated image of a student (UI-3).
5. **Auth card (AUTH-1):** white elevated card with soft shadow, rounded corners.
6. **Category bar:** a horizontal row of icon tiles that link straight into discovery: Scholarships · Govt Exams · Free Courses · Certifications · Apprenticeships · Resources. Horizontally scrollable on mobile.
7. **Below the fold:** three cards ("How it works": answer a few questions → see what fits → follow the steps), then Useful Links (NAV-2) and an FAQ preview (NAV-3), then the footer.

**Acceptance**
- No Citi logo, wordmark, "Sign On" text or bank imagery. A test searches the built app (not `docs/`) case-insensitively for the whole words `citi`, `citibank` and `citigroup` and the phrase `sign on`, and fails if any appear. It must be word-bounded (`\bciti(bank|group)?\b`) so words like "citizen" and "cities" in opportunity text don't trip it.
- At 360 px width: no horizontal page scroll; tap targets ≥ 48 px; the auth card is visible within the first two screen-heights.
- The landing page works offline after the badge.

### UI-3 · Icons, images, avatars, hero image — R2-MUST · Phase A

**Build**
- **Icons:** one open-licence icon set throughout (Lucide or Material Symbols), imported one icon at a time so row 35's size budget holds. Remove every placeholder and emoji icon. Icons always come with a text label or an accessible name.
- **Avatars:** a set of 12–16 friendly, diverse illustrated avatars (girls and boys, varied skin tones, some with glasses, a headscarf, a turban, a hearing aid, a wheelchair). Open-licence (record it) or AI-generated. Used in the profile picker and as the default profile picture.
- **Hero and section images:** licensed stock or AI-generated; compressed WebP, ≤ 120 KB each; `alt` text describing them.
- **Interest-card pictures (INT-4):** same illustration style as the avatars.
- **`docs/ASSETS.md`:** for every image, the file, source, licence and attribution if required.

**Acceptance**
- No asset without an `ASSETS.md` row (a test checks every file in `app/public/img/` has a row).
- Total image weight on the landing page ≤ 400 KB.
- Every image has non-empty `alt` text, or `alt=""` if purely decorative.

### UI-4 · App shell — R2-MUST · Phase A

- **Header (all screens):** logo (home link), language picker, notifications bell with an unread count, theme toggle, accessibility button, and the profile avatar once logged in.
- **Student nav (bottom tab bar on mobile, side nav on desktop):** Home · Discover · My Documents · Tracker · Resources. Max 5 tabs.
- **Teacher nav:** Class · Students · Messages · Resources.
- **Footer:** Useful Links, FAQ, How we decide, Privacy, About, offline status ("Ready offline ✓" or "Downloading 12/40").
- **Offline indicator:** a small chip in the header when offline ("Offline: everything you need still works").

### A11Y-1 · Accessibility panel — R2-MUST · Phase A

**Build** a panel (header button, also offered once during sign-up) with:
- **Text size:** 100% / 125% / 150% / 200%. Layout must not break at 200%.
- **High contrast:** the third token set.
- **Reduce motion:** turns off animations.
- **Simple language:** swaps explanation strings for a shorter, simpler version where the pack has one (`simple` variant); otherwise unchanged.
- **Read everything aloud:** auto-plays the voice for every screen (for low-vision and low-literacy users).
- **Captions are always on:** every spoken line is already on screen; keep it that way.

Settings are stored per profile (inside the vault for students; local for the logged-out landing page).

**Acceptance**
- Each setting applies instantly, persists offline, and is announced to screen readers.
- At 200% text size, no text is cut off on any R2 screen (screenshot check plus an e2e assertion that no element overflows).

### A11Y-2 · Screen reader, keyboard and switch access — R2-MUST · Phase A, then every phase

- Every interactive element is reachable and usable by keyboard (Tab order follows reading order, visible focus ring using a token colour).
- Every icon button has an accessible name. Every form field has a visible label. Errors are announced (`aria-live`).
- Picture-based answers in the interview have text labels for screen readers.
- Run `design:accessibility-review` (or axe-core in Playwright) on every new screen; zero serious or critical violations.

**Acceptance:** an axe-core e2e check on each R2 screen in both themes reports zero serious or critical issues.

---

### AUTH-1 · Auth card — R2-MUST · Phase B

**Build** a card with:
- Two tabs at the top: **Student** | **Teacher**.
- Inside each tab, two modes: **Log in** | **Sign up** (a segmented control, plus a link under the form: "New here? Sign up" / "Already have a profile? Log in").
- A "Need help?" link to the FAQ.
- The card remembers the last tab used on this device.

**Wording:** "Log in" and "Sign up" (never "Sign On").

### AUTH-2 · Student sign-up and log-in (offline, on-device) — R2-MUST · Phase B

Students' accounts live **on the phone**, not on a server. This keeps the app offline-first and their data private, and it matches the existing PRO-1/PRO-2 vault.

**Sign up (works offline):**
1. Choose language (English / Hindi first; others listed).
2. First name (required), avatar or photo (PROF-1), date of birth month and year (required, for age rules), class or stage (required), district (picker; Guntur in the PoC).
3. Create a 4-digit PIN, confirm it.
4. Optional: class code from a teacher (TCH-0). (No phone number in R2: it's only needed for restore, which is R3, so it's asked for then.)
5. If under 18: the family step for parental consent (FAM-2) comes before anything sensitive.
6. Then straight into the interview (tier 1 questions).

**Log in (works offline):**
1. The profile picker shows each profile's **avatar and first name only** (a real photo is never shown before unlock, see PROF-1).
2. Tap a profile → enter PIN → vault unlocks → home screen.
3. Wrong PIN: growing delay after 5 attempts (PRO-4). "Forgot PIN?" explains honestly: the profile can't be recovered without the PIN; a teacher can help restore it online in Round 3 (AUTH-5).

**Acceptance**
- Sign-up and log-in both work in airplane mode.
- Two students on one phone: B can't open A (row 2 still green).
- The picker never displays a real photo or any field other than first name and avatar.
- Voice: on log-in, the app greets returning users by name and never plays onboarding lines (VOX-1).

### AUTH-3 · Teacher sign-up and log-in (server) — R2-MUST · Phase B

**Sign up (online):** name, designation (Teacher / Lecturer / Principal / Training Officer / Coordinator), institution name, institution type (School / Junior College / ITI / Polytechnic / Degree College / NGO), district, email, password (≥ 10 characters; checked against a small common-password list).

**Log in (online):** email + password → OAuth2 password flow → signed access token (as TCH-1 and ADR-0010). Once logged in, the last synced class view is cached for offline viewing on the teacher's own device only.

**Server:** passwords hashed with Argon2id (or bcrypt if Argon2 isn't available); rate-limit log-in to 5 attempts per 10 minutes per email; tokens expire after 12 hours.

**Acceptance**
- `tests/api/`: sign-up, log-in, wrong password, rate limit, token expiry.
- A teacher only ever sees students in classes they own.
- The demo class has a seeded, verified teacher account (credentials in the demo run sheet, not in the repo).

### AUTH-4 · Teacher verification by institutional email — R2-SHOULD · SHOULD pass

**Why this design:** many village-school and ITI teachers don't have an institutional email, so email verification is one path, not the only one.

**Path 1, institutional email (automatic):**
- If the sign-up email's domain is on the allowlist (`*.ac.in`, `*.edu.in`, `*.gov.in`, `*.nic.in`, and state domains such as `*.ap.gov.in`, kept in `server/config/verified_domains.txt`), send a 6-digit one-time code by email. Valid 10 minutes, 3 attempts.
- Correct code → account marked **"Verified: email at [domain]"**. The badge says exactly what was proved: the person controls an address at that institution. It does **not** prove they teach there (students at colleges have `.ac.in` addresses too), so the badge never says "Verified teacher".
- **Why that's acceptable:** a teacher only ever reaches students who chose to join their class with its code, so a wrongly verified account can't reach anyone else. The admin can revoke any account.
- Email sending uses a transactional email API (key in server env, e.g. Resend or similar free tier). **Human step:** Kaustav creates the account and adds the key. Until the key exists, the server logs the code to its console in dev only, and the demo uses the seeded verified teacher.

**Path 2, invite code (manual):** a verified teacher, or the admin, generates a one-time invite code for a colleague at the same institution. Redeeming it marks the account **"Verified: invited by [name]"**.

**Unverified teachers** can create a class and see counts, but the class page shows "Unverified teacher" to students joining, and they can't send nudges (TEACH-1).

**Acceptance:** OTP happy path, expiry, wrong code ×3, non-allowlisted domain goes to "unverified", invite code single-use. The verified badge shows on the teacher's profile and on the class page.

### AUTH-5 · Restore a student profile on a new phone — R3

Online only: class code + first name + PIN + (if given) phone OTP, restoring only what was synced (counts, progress, consented data). Sensitive fields that never left the old phone stay lost, and the screen says so.

### PROF-1 · Student profile — R2-MUST · Phase B

**Fields (data minimisation):** first name; avatar (default) **or** a photo; date of birth month/year; class or stage; stream (Science / Commerce / Arts & Humanities / Technical: ITI, Polytechnic); district; languages spoken; can relocate (yes/no); accessibility settings. (Phone comes with AUTH-5 in R3.)

**Photo rules:**
- Optional. Taken with the camera or picked from the gallery, cropped square, resized to 256 px, compressed.
- Stored **only inside the encrypted vault** as its own record (like the name clip, PRO-3). Never synced, never shown on the logged-out picker (the avatar is shown there instead).
- The student can switch back to an avatar or delete the photo at any time.

**Profile screen:** shows the photo/avatar, details, progress ring ("4 of 9 steps done"), and buttons: Edit, Accessibility, Download my data, Delete profile (RIGHTS-1).

**Acceptance:** the photo is unreadable in storage without the PIN; the picker shows the avatar even when a photo is set; editing a detail re-runs matching.

### PROF-2 · Teacher profile — R2-MUST (display) · Phase B

Name, designation, institution, institution type, district, verification badge (AUTH-4), the classes they own with class codes, and an optional public "office hours" line. Students see only the name, designation, institution and badge.

---

### VOX-1 · Context-aware voice prompts — R2-MUST · Phase B

**Problem:** the voice repeats onboarding lines ("make your profile") to students who already have one.

**Build** a voice state machine in `app/providers/voice/` (UI side; no engine change) that picks the prompt from the current state:

| State | What the voice says |
|---|---|
| No profiles on device | Welcome + "Let's make your profile" |
| Profiles exist, none unlocked | "Welcome back. Tap your picture and enter your PIN" |
| Unlocked, interview incomplete | "Welcome back, [name]. Let's finish a few more questions" |
| Unlocked, interview complete | "Welcome back, [name]. You have [n] matches; [m] close soon" (numbers spoken by device TTS) |
| Returning after 7+ days | Adds "Here's what changed since your last visit" |

- **Each line has 2–3 variants**, rotated so the same sentence doesn't repeat back-to-back. In demo mode, the variant is fixed so runs stay identical.
- **A prompt plays once per screen visit**, never again on re-render, and never while another prompt is playing.
- A **mute button** on every screen; mute is remembered per profile.

**Acceptance:** a unit test drives each state and asserts the chosen prompt; an e2e test logs in an existing profile and asserts the onboarding prompt is never requested.

### VOX-2 · ElevenLabs pre-rendered audio — R2-SHOULD · SHOULD pass

- `tools/render-audio` reads every fixed prompt and explanation in the English and Hindi language packs, calls ElevenLabs **at build time only** (key in `.env`, never in the app), and writes compressed audio files into the language pack with a manifest of hashes.
- The app's voice chain becomes: pre-rendered clip → device TTS (for sentences with numbers or names) → text.
- Choose one warm, clear voice per language; record the voice ID and model in an ADR.
- **Budget check first:** count the characters to render and compare with the ElevenLabs plan's monthly limit before rendering; stop with a BLOCKERS entry if it doesn't fit.
- **Honesty:** synthesised voices are never presented as real people (alumni voice notes stay real recordings).
- Re-rendering only renders changed strings (hash cache).

**Acceptance:** the completeness report lists the route for every prompt; offline playback works in airplane mode; total audio per language ≤ 6 MB.

---

### DISC-1 · Opportunity subcategories — R2-MUST · Phase C

**Categories (one per opportunity).** The data sheet already has a `type` field (PRD §6: scholarship, apprenticeship, entrance exam, ITI/polytechnic seat, internship). Extend that field rather than adding a parallel one, so the two can never disagree. The values:
- **Scholarships** (NSP, AICTE, state schemes)
- **Govt Exams** (entrance and recruitment exams, e.g. POLYCET)
- **Admissions** (ITI and polytechnic seats, already in the data)
- **Free Courses** (SWAYAM, NPTEL, Skill India Digital Hub)
- **Certifications** (free or subsidised certificate programmes from official bodies)
- **Apprenticeships** (NAPS)
- **Internships** (PM Internship Scheme is a candidate to verify; include only if its official eligibility fits our users)

**UI:** a tab row (scrollable chips on mobile) on the Discover screen and as tiles in the landing category bar. Each tab shows counts by status (Eligible / Near / Need info). Default view: "For you" (all categories, ranked as now).

**Acceptance:** every pack opportunity has exactly one category; the pack build fails on a missing or unknown category; a tab with no verified opportunities says "Nothing verified here yet" rather than hiding; switching tabs never changes any status.

### DISC-2 · Region and stream filters, search — R2-MUST · Phase C

- **Region:** state → district pickers (Andhra Pradesh → Guntur in the PoC). Asked once at sign-up; changeable in filters. **No GPS or location lookup.** National opportunities always show; state and district ones show for the chosen region.
- **Stream:** Science · Commerce · Arts & Humanities · Technical (ITI, Polytechnic) · Any. Pre-set from the profile.
- **Other filters:** "Open now" · "Closing in 14 days" · "Prepare now" · "Girls only" · "For students with disabilities" · "No exam needed".
- **Search:** text search over opportunity names and explanations in the current language, offline (simple client-side index).
- Filter chips show the active filters with an × to remove each; "Clear all".

**Acceptance:** filters combine with AND; results update offline in under 200 ms on the test phone; filters never change a status.

### DISC-3 · Disability-specific opportunities and documents — R2-MUST · Phase C

(Requested by the mentor.)
- **Data:** add official PwD opportunities that fit our users, with sources. Candidates to verify (not facts until checked): the scholarship schemes for students with disabilities listed on NSP, AICTE Saksham (already in the sheet), and any Andhra Pradesh PwD scheme. Each verified one gets `pwd_relevant: true`.
- **Documents:** add the **UDID card** (Unique Disability ID) and the disability certificate as document types, with "where to get it" text sourced from the official UDID portal page.
- **Interview:** disability stays a tier 3, tap-only, sensitive question with "Prefer not to say". If answered yes, the "For students with disabilities" filter switches on by default (the student can switch it off).
- **Experience:** the A11Y features apply everywhere; DISC-3 adds the content.

**Acceptance:** at least 2 verified PwD opportunities in the pack; the UDID document appears in the pathway checklist where a condition needs it; the disability answer never leaves the phone without consent (row 15 still green).

### DOCS-1 · Document wallet with "biggest unlock" — R2-SHOULD · first in the SHOULD pass

**Idea:** students don't think in opportunities; they think in documents. One income certificate can unlock four scholarships.

**Build** a "My Documents" screen:
- Lists every document type across the student's Eligible and Near matches: "Income certificate", "Caste certificate", "UDID card", "Class 10 marks memo", "Bank passbook", "Aadhaar-linked bank account" (the fact of having it, never the number).
- Each document shows: Have it / Don't have it (student taps), how many opportunities need it, and where to get it (sourced text, link to the official portal or DigiLocker).
- **"Biggest unlock" card at the top:** the missing document that would move the most opportunities to Eligible, e.g. "Get your income certificate: unlocks 3 scholarships". Computed from the engine's existing gap output (no engine change).
- Document status is a sensitive field: stored in the vault, never synced without consent.

**Acceptance:** the "biggest unlock" count matches what the engine returns when that document is set to "have" (property test across personas).

### DOCS-2 · "What if" simulator — R2-SHOULD · SHOULD pass

On any Near opportunity or on the document wallet, a "What if I…?" button lets the student toggle one fixable condition (get a document, take an exam, wait until a date) and see, live, which opportunities change status. Runs the existing engine on a copy of the profile; nothing is saved unless the student confirms.

**Acceptance:** the simulator never mutates the stored profile; results equal a fresh engine run on the modified profile.

### TRACK-1 · Application tracker — R2-SHOULD · SHOULD pass

Extends "I applied" (PTH-6) into statuses per opportunity: **Interested → Preparing documents → Applied → Result awaited → Selected / Not selected**. Optional reminder date. The tracker tab lists opportunities by status with deadlines. Teachers see only counts per status (and per opportunity only with consent, as SYN-2).

**Acceptance:** status changes persist offline and sync as counts by default.

### NAV-1 · Notifications — R2-MUST · Phase C

The bell in the header lists, newest first:
- **Deadline alerts**, generated on the device from the pack and the app clock: "Closes in 7 days", "Opens soon", "Window now open". Only for opportunities the student matched or marked Interested.
- **Teacher messages** (TEACH-1 nudges, R3; R2 shows the slot).
- **App updates:** "New data pack available".
Unread count on the bell; tap to mark read. Works offline. Browser push notifications are R3 and opt-in only.

**Acceptance:** with the demo clock fixed, the demo persona sees the expected deadline alerts; marking read persists offline.

---

### NAV-2 · Useful Links — R2-MUST · Phase D

A page (and a footer section) of official links, each with an icon, one-line description in en/hi, and "opens online":
- **DigiLocker** (store and share certificates; explain that many certificates needed for applications can be fetched there)
- **National Scholarship Portal**
- **SWAYAM** and **NPTEL**
- **Skill India Digital Hub**
- **Apprenticeship India (NAPS)**
- **UDID portal**
- **The state's scholarship and ITI admission portals** (Andhra Pradesh in the PoC)
- **MeeSeva** (Andhra Pradesh's certificate service, so it shows for AP only) and **Common Service Centres** (national). Verify both URLs.

All URLs from official sources, stored in `links.json` with the date checked. A test checks every link uses HTTPS and is on an official domain allowlist (`gov.in`, `nic.in`, `ac.in`, `swayam.gov.in`, `nptel.ac.in`, `digilocker.gov.in`, …).

### NAV-3 · FAQ — R2-MUST · Phase D

15–20 questions in English and Hindi, grouped: Getting started · Privacy and safety · Eligibility · Documents · For teachers · For families · Accessibility. Each answer is short, plain, and read aloud on tap. Answers that mention a rule cite the opportunity or source. Includes: "Is my data safe?", "Why do you ask about category and income?", "What if I forget my PIN?", "Is this app official?" (answer honestly: it's a student-built tool that links to official portals), "Does it work without internet?".

### NAV-4 · "How we decide" — R2-SHOULD · SHOULD pass

One page explaining in plain words: rules come from official sources (show one example with its quote and link), two-step verification of every rule, what "Near" and "Need info" mean, what the AI does and doesn't do (explains, never decides), what stays on the phone. Strong for judges and for trust.

### RES-1 · Resources by stream — R2-MUST *(cuttable)* · Phase D

**Layout inspired by SWAYAM's course catalogue** (cards with title, provider, duration, level, language, a "Go to course" button), without copying SWAYAM's assets or logos.
- Tabs by stream: Science · Commerce · Arts & Humanities · Technical · Exam prep · Life skills.
- Each card: title, provider (SWAYAM, NPTEL, Skill India Digital Hub, official YouTube channels of government bodies or NPTEL), language, length, link, and a **Download** button **only when the resource's licence allows downloading** (for example official PDFs and lecture notes published for download). YouTube items have no download button; they open online.
- `resources.json` in the pack: each item with source URL, licence note, stream, language, date checked.
- Downloaded files are stored in the browser's offline cache and listed under "My downloads".

**Acceptance:** no download button on any item without a `download_allowed: true` licence note; every item links to an official or channel-owner URL.

### RES-2 · Faculty directory — R2-SHOULD · SHOULD pass

So students know whom to reach.
- **Only officially published contacts**: names, designations and official emails as listed on an institution's own website (each entry with the source URL and date checked), or faculty who have explicitly agreed to be listed (consent recorded in `docs/consents/`, not in the repo if it holds personal data).
- Fields: name, designation, department, institution, official email or contact form, subject areas, office hours (if published).
- Students can tap "Email" (opens their mail app). No in-app messaging to faculty in R2.
- If nothing verified is available by Sunday, the section shows how teachers in the app can be reached through their class, and the directory moves to R3.

**Acceptance:** every entry has a source URL or a consent reference; a test fails on any entry without one.

### RIGHTS-1 · Download my data, delete my profile — R2-SHOULD · SHOULD pass

- **Download my data:** asks for the PIN again, then exports the profile, answers, documents status, tracker and consents as a readable JSON (and a simple printable summary). Offline. Because the file is not encrypted and phones are often shared, the screen warns first: "This file is not protected by your PIN. Keep it somewhere only you can open."
- **Delete my profile:** asks for the PIN, warns clearly, then deletes the vault record, picker entry, name clip and photo on the phone; if online and synced, sends a delete event so the server erases that pseudonymous profile's records.
- Supports the DPDP Act's rights to access and erasure; the FAQ says so.

**Acceptance:** after deletion, no trace of the profile remains in storage (e2e inspects IndexedDB); the server test confirms erasure on the delete event.

### TRACK-2 · Printable "take to the office" checklist — R2-SHOULD · SHOULD pass

From any pathway: "Print / Save as PDF" produces a one-page checklist (opportunity name, documents to carry, office or portal, deadline, a few sentences of what to say) using the browser's print dialog. Designed for MeeSeva/CSC visits. Contains no sensitive fields unless the student ticks "include my details".

---

### TEACH-1 · Teacher class tools — R3

- **Stuck list:** students stuck 7+ days, sorted by nearest deadline among their (consented) matches.
- **Nudge:** a verified teacher sends a short message to one student or the whole class ("Bring your income certificate on Monday"); it arrives as a notification after the student's next sync. Templates in en/hi.
- **Class report:** counts by status, applications sent, documents most often missing (aggregated, no names unless consented), export as CSV.

### LIVE-1 · Live opportunities from official sites — R3

- A server job (daily, plus on demand) fetches from an **allowlist of official sources** (NSP, SWAYAM, apprenticeshipindia.gov.in, state portals).
- An LLM extracts candidate opportunities; `tools/verify_quotes` checks each extracted eligibility sentence appears verbatim on the fetched page; failures are dropped.
- Results go to a separate **"New from official sites: not yet verified"** lane, filtered by the student's region and stream, each with source link and fetch date. **No eligibility verdict** is shown for these; a "Check with your teacher" note instead.
- Promoting a live item into the verified pack still needs the human check DAT-1 requires (two checkers' initials). The quote check only filters candidates; it never replaces that check.
- Respect each site's terms and robots rules; cache aggressively; never more than a few requests per site per day.

### HELP-1 · Nearby help offices — R3

A list (no maps needed offline) of official help points in the student's district: CSC / MeeSeva centres, ITIs, the district employment exchange, the district social welfare office. Each from an official directory with the source URL. "Call" and "Directions (online)" buttons.

### PREP-1 · Exam prep corner — R3

For each exam in Govt Exams: official syllabus PDF, official past papers where published, the official exam calendar, and linked free courses (RES-1). Sourced only from the conducting body's site.

### SHARE-1 · Share a pathway — R3

The Web Share API sends a short text summary ("Lakshmi can apply for X. Documents: … Deadline: …") to WhatsApp or SMS. Never includes sensitive fields; the preview is shown before sharing.

---

## 5. Data pack additions

Add these to the data sheet (`data/sheets/`), the pack builder (`tools/build_pack`), the pack contract (`docs/CONTRACTS.md`) and the pack tests. Every new item needs a source URL and the date checked.

| File / field | Content | Validation |
|---|---|---|
| `type` (per opportunity, existing field extended) | One of the seven DISC-1 categories | Required, enum |
| `stream` (per opportunity) | One or more streams, or `any` | Required, enum list |
| `region` (per opportunity) | `national`, a state code, or a district code | Required |
| `pwd_relevant` (per opportunity) | true/false | Required |
| `simple` (per explanation, per language) | Simpler wording for A11Y-1 | Optional |
| `links.json` | NAV-2 links | HTTPS, official domain allowlist, date checked |
| `faq.json` | NAV-3 Q&A, en + hi | Both languages present |
| `resources.json` | RES-1 items | Source URL, licence note, `download_allowed` |
| `faculty.json` | RES-2 entries | Source URL or consent reference |
| Document types | Add UDID card, disability certificate | "Where to get it" with source |

---

## 6. Things only a human can do (put them in BLOCKERS when reached)

| Item | Who | Needed for |
|---|---|---|
| ElevenLabs account, voice choice, API key in `.env` | Kaustav | VOX-2 |
| Transactional email account and API key (server env) | Kaustav | AUTH-4 OTP |
| Approve hero image and avatar set | Kaustav | UI-3 |
| Verify new PwD opportunities and links (two initials or spot check) | Rishi, Isha | DISC-3, NAV-2 |
| Faculty who agree to be listed, or a check of official faculty pages | Kaustav, Sowmiya | RES-2 |
| Hindi review of new strings (FAQ, notices, prompts) | Hindi reviewer | NAV-3, VOX-1 |

---

## 7. Definition of done for the overhaul (R2, Sun 18:00)

- Every R2-MUST item green in CI and screenshotted in light and dark at 360 px in `docs/screens/`.
- axe-core: zero serious or critical issues on every R2 screen in both themes.
- No row that was green at the baseline (`STATE.md`) has gone red: nothing in the engine, privacy or offline behaviour regressed.
- No Citi branding anywhere in the app; every image recorded in `docs/ASSETS.md`.
- Every new data item has a source; nothing invented.
- `STATE.md` lists what moved to R3 and why, and `make gate-v3` is green for every R2-MUST row.
