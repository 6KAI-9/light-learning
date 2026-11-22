# CONTRACTS — the only shared interface between teammates

**Status:** approved by the lead, Wed 18 Nov 2026 · drafted by contracts-drafter from PRD v2.3, ROADMAP v5.2, TEST_PLAN and ADR-0001 to ADR-0019.
**Rules:** prose and tables only, no code (ROADMAP §0.2). After the first commit this file changes only through the lead, with an ADR. When this file and the PRD disagree, the PRD wins; tell the lead. Every example value here is fake. Nothing in this file is a real scheme, amount, rule, date or establishment.

**Sections:** §0 Conventions · §1 Engine · §2 Data sheet · §3 Data pack · §4 Language pack · §5 Sync events · §6 HTTP API · §7 Fixture packs · §8 Decisions and open items.

---

## 0. Conventions used everywhere

| Topic | Rule |
|---|---|
| JSON keys | `snake_case` in packs, engine results, events and the API. TypeScript types use these exact keys, with no mapping layer. Function names in `app/core/` are `camelCase`. |
| Enumerated values | Lowercase `snake_case`, exactly as listed here. Display text always comes from a language pack. |
| Time zone | All calendar logic uses India Standard Time (fixed +05:30), whatever the device's time zone. |
| Instant | ISO 8601 with offset, for example `2026-11-23T11:00:00+05:30`. |
| Calendar date | `YYYY-MM-DD`. Calendar month: `YYYY-MM`. |
| Demo clock | `2026-11-23T11:00:00+05:30` (DEM-1, ADR-0014). It does not advance. |
| Injected clock | `now` is always passed in, on the phone and on the server (TIM-1, DEM-1, ADR-0009). |
| Lists in a CSV cell | Separated by a pipe character, with no spaces around it. |

**ID formats.** IDs are lowercase ASCII letters, digits and underscores, and never change once published. The prefix makes them machine-recognisable, which the row 15 body scan relies on.

| Thing | Format | Thing | Format |
|---|---|---|---|
| Opportunity | `opp_<slug>` | Pathway step | `step_<slug>` |
| Condition | `cond_<slug>` | Question | `q_<slug>` |
| Condition group | `grp_<slug>` | Option | `opt_<slug>` |
| Document | `doc_<slug>` | Timing row | `tim_<slug>` |
| Learning link | `link_<slug>` | Persona | `per_<slug>` |
| Profile field | `f_<slug>` | Document-held field | the document ID itself |

---

## 1. Engine interface (`app/core/`)

*PRD: ENG-1–6, TIM-1–3, INT-2, INT-3, INT-4, INT-6, PTH-1, SYN-2, TCH-1, AI-2. ADR-0002, ADR-0003, ADR-0009.*

The engine is pure and deterministic. It reads no clock, storage or network, and it uses no randomness. Screens and tests import it only from `app/core/index.ts`.

### 1.1 Functions

| Function | Input | Output | PRD |
|---|---|---|---|
| `evaluateOpportunities` | Profile input (§1.2), data pack, `now` | Evaluation result (§1.6) | ENG-1–6, TIM-1–3 |
| `nextInterviewStep` | Profile input, data pack, `now` | Interview step (§1.8) | INT-2, INT-3, INT-6 |
| `updateGapTracker` | Previous tracker, evaluation result, `now` | New tracker, and `near_gap_stuck` (§5.6) | TCH-1 |
| `journeyStage` | Progress facts (§5.3) | Journey stage | SYN-2 |
| `buildProgressSnapshot` | Evaluation result, progress facts, tracker, `now` | Payload of `progress_snapshot` | SYN-2 |
| `eventAllowedForSync` | Event, current consent level, data pack | Allowed or refused, with the reason (§5.5) | SYN-2, FAM-2, FAM-3 |
| `reconcileAskAnswer` | Ask response, evaluation result | What the Ask screen shows (§6.8) | AI-2 |
| `consentGrantor` | Profile input, `now` | Who may grant consent: `self` or `parent_guardian` (§5.5) | FAM-2, FAM-3 |
| Profile vault functions | See §1.9 | See §1.9 | PRO-2, PRO-3 |

### 1.2 Profile input

| Field | Meaning |
|---|---|
| `answers` | Map from field ID to an answer. A field with no entry is **unanswered**. |
| `interest_cards` | Selected option IDs from the interest question. Empty if none or not built. |
| `interest_step_done` | Whether the student has passed the interest step. |

Each answer has a `state` and, only when answered, a `value`.

| `state` | Meaning | Logic result | Asked again? |
|---|---|---|---|
| *(no entry)* | Not asked yet | Unknown | Yes |
| `answered` | The student picked an option | Evaluated | No |
| `unknown` | "I don't know" | Unknown | No |
| `prefer_not_to_say` | "Prefer not to say" (sensitive questions only) | Unknown | No |

### 1.3 Profile fields and value types

Most fields are defined by the data sheet (`questions` tab), so a new field needs no code (LNG-1). The fields below are **reserved** because the engine or the app gives them meaning.

| Field ID | Value type | Tier | Meaning |
|---|---|---|---|
| `f_education_stage` | `enum`: `class_9`, `class_10`, `class_11`, `class_12`, `iti`, `polytechnic`, `degree`, `not_studying` | 1 | Current stage |
| `f_birth_month` | `month` | 1 | Source of age. See §1.4 |
| `f_gender` | `enum` (options from the sheet) | 1 | |
| `f_district` | `enum` | 1 | Filled from the region picker, never asked as a question (LNG-3) |
| `f_can_relocate` | `boolean` | 1 | Drives the relocation filter (§1.7), not any status |

| Value type | Stored `value` |
|---|---|
| `enum` | The option's value string |
| `multi_enum` | List of option value strings |
| `boolean` | True or false |
| `number_range` | `min` and `max`, inclusive integers. Either may be absent, meaning unbounded. An exact number has `min` equal to `max` |
| `month` | `YYYY-MM` |
| `document` | True or false. A checklist tick (PTH-2) writes the same answer, so a tick can resolve a gap |

**Sensitive classes** are a closed set: `caste`, `income`, `disability`, `religion_minority`, `family_circumstance` (ADR-0031), `documents_held` (PRD §4). A question with any class other than `none` is tier 3, offers "Prefer not to say" and is tap-only (INT-3, INT-6, VIN-1).

### 1.4 Conditions and three-valued logic

Each condition evaluates to `pass`, `fail` or `unknown`. An unanswered, `unknown` or `prefer_not_to_say` field always gives `unknown`, never `fail` (ENG-2, INT-3).

| `condition_type` | Field type | Operators |
|---|---|---|
| `choice` | `enum` | `eq`, `neq`, `in`, `not_in` |
| `multi_choice` | `multi_enum` | `contains_any`, `contains_none` |
| `flag` | `boolean` | `is_true`, `is_false` |
| `number` | `number_range` | `gte`, `gt`, `lte`, `lt`, `between` |
| `age` | `f_birth_month` | `age_gte`, `age_gt`, `age_lte`, `age_lt`, `age_between` |
| `document` | `document` | `has_document` |

**Ranges are compared honestly.** The answer is a range from `a` to `b`. A band that straddles the limit is `unknown`, because the answer does not settle it.

| Operator | `pass` when | `fail` when | Otherwise |
|---|---|---|---|
| `gte` limit | `a` ≥ limit | `b` < limit | `unknown` |
| `gt` limit | `a` > limit | `b` ≤ limit | `unknown` |
| `lte` limit | `b` ≤ limit | `a` > limit | `unknown` |
| `lt` limit | `b` < limit | `a` ≥ limit | `unknown` |
| `between` low, high (inclusive) | `a` ≥ low and `b` ≤ high | `b` < low or `a` > high | `unknown` |

An unbounded side of the range counts as minus or plus infinity.

**Age.** Age is worked out on the condition's `as_of_date`, or on today's IST date if that is blank. The birth month gives a range: `a` is the age of someone born on the last day of that month, and `b` is the age of someone born on the first day. The range rules above then apply, so only a student whose birthday month is the deciding month gets `unknown`.

**Groups combine conditions (AND of ORs).** Every condition belongs to a `group_id`. An opportunity needs every group to pass. A group passes if any of its conditions passes, fails if all of them fail, and is otherwise `unknown`. A condition with no alternative is a group of one.

### 1.5 Status (ENG-1)

Evaluate the rules in this order. The first that applies decides. A **failed group** is `cannot_change` when every condition in it has fix type `cannot_change`; otherwise it is **fixable**.

| # | Rule | Status |
|---|---|---|
| 1 | Any failed group is `cannot_change` | `not_eligible` |
| 2 | More than 2 fixable failed groups | `not_eligible` |
| 3 | 1 or 2 fixable failed groups | `near` |
| 4 | No failed group, at least one `unknown` group | `need_info` |
| 5 | Every group passes | `eligible` |

An unknown group never adds to the gap count, and it is never the reason for `not_eligible` (row 6). A `near` result can also list unknown groups, which stay in `unknown_question_ids`. An opportunity with no conditions cannot enter a pack (§2.3).

**Fix types:** `document`, `action`, `wait`, `exam`, `cannot_change`.

**Gap.** `gaps` is filled only when status is `near`, and is empty otherwise (ADR-0023). One per fixable failed group. It uses the fixable condition in the group with the lowest `condition_id` in plain string order.

| Gap field | Meaning |
|---|---|
| `condition_id`, `group_id` | Where it came from |
| `fix_type` | `document`, `action`, `wait` or `exam` |
| `step_key` | Language-pack key, always `cond.<condition_id>.step` (ENG-3) |
| `params` | Numbers kept apart from the sentence (VOI-3). See below |
| `document_id` | Set for `has_document` conditions |

**Parameters** are a list of `name`, `kind` and `value`. `kind` is `number`, `months`, `month` or `date`. For a failed `age_gte`, `age_gt` or `age_between` lower bound with fix type `wait`, the engine supplies `months`: the whole calendar months from the current month to the month the student first certainly meets the bound. The engine never builds a sentence; it returns keys and parameters (§4.3).

### 1.6 Evaluation result

| Top-level field | Meaning |
|---|---|
| `evaluated_at` | The injected `now` |
| `pack_id`, `pack_hash` | From the manifest |
| `results` | One entry per opportunity, in pack order |
| `shown` | Ranked opportunity IDs: `eligible`, `near`, `need_info` |
| `see_all` | Ranked `not_eligible` IDs, for "See all" |
| `hidden` | IDs hidden by the relocation filter |
| `counts` | `eligible`, `near`, `need_info`, `not_eligible`, over `shown` and `see_all` only |

| Per-opportunity field | Meaning |
|---|---|
| `opportunity_id`, `sensitive` | From the pack |
| `status` | §1.5 |
| `conditions` | Every condition with `condition_id`, `group_id`, `outcome`. "Why?" joins these to the pack's quote and source (ENG-5) |
| `gaps` | §1.5 |
| `unknown_question_ids` | Questions that could settle unknown groups |
| `timing` | §1.6.1 |
| `prepare_now` | §1.6.2 |
| `visible` | False only when the relocation filter hides it |
| `interest_fit` | §1.7 |

#### 1.6.1 Timing (TIM-1, TIM-2, ADR-0009)

`today` is the IST calendar date of `now`. A closing date counts through the end of that day. Rows are from the pack (§2.2.5).

| Order | Situation | `state` |
|---|---|---|
| 1 | A `rolling` row exists | `rolling` |
| 2 | A `listed_open` row exists | `open_now` |
| 3 | `today` is inside an `announced_window`, and it closes 0 to 14 days from `today` inclusive | `closing_soon` |
| 4 | `today` is inside an `announced_window` with a later or no closing date | `open_now` |
| 5 | An `announced_window` opens after `today` | `opens_later` |
| 6 | Anything else | `closed_this_cycle` |

If several windows qualify at one step, use the earliest closing date at steps 3 and 4 and the earliest opening date at step 5. An `announced_window` with a blank `opens_on` counts as already open. One with a blank `closes_on` has no closing date and never becomes `closing_soon`. A `last_cycle` row never makes an opportunity open or upcoming.

| Timing field | Meaning |
|---|---|
| `state` | Above |
| `opens_on`, `closes_on`, `days_to_close` | From the deciding row. Blank when not applicable |
| `checked_on` | The deciding row's `date_checked`. Screens show it for `listed_open` |
| `last_cycle` | `opened_month`, `closed_month` and `timing_id`, from the latest `last_cycle` row, or else the latest past window. Present only for `opens_later` and `closed_this_cycle` |
| `label_key` | `timing.<state>`. Last-cycle text uses `timing.last_cycle`, which must say it was last cycle. Nothing predicts a date |
| `source` | `timing_id` of the deciding row, which joins to its URL and quote |

#### 1.6.2 Prepare now (TIM-3)

`prepare_now.shown` is true when status is `eligible` or `near` **and** timing is `opens_later` or `closed_this_cycle`. Items, in order: every gap; then each required document not yet answered true; then pathway steps with phase `prepare`, by `step_order`. A document already listed as a gap is not listed again.

### 1.7 Ranking and filtering (ENG-6, INT-4, ADR-0003)

**Relocation filter.** If the opportunity has `needs_relocation` true and `f_can_relocate` is answered false, it is hidden everywhere, including "See all", and left out of `counts`. If the answer is true or unknown, it is shown.

**Interest fit** is the number of selected cards whose `interest_tags` share at least one value with the opportunity's `trade_tags`, or include the opportunity's `type` (ADR-0031). It affects order only, never status (row 31).

**Sort keys, in order:**

| Key | Order |
|---|---|
| 1. Timing bucket | `open_now`, then `closing_soon`, then `rolling`, then Prepare now items, then other opportunities that aren't open (`need_info` only) |
| 2. Status | `eligible`, `near`, `need_info` |
| 3. Interest fit | Higher first |
| 4. Timing state | `opens_later` before `closed_this_cycle` |
| 5. Opportunity ID | Plain string order, for determinism |

`see_all` uses keys 3 and 5.

### 1.8 Next interview step (INT-1, INT-2, INT-3, INT-6)

**Definitions.** Fix every answered field. A question **can change a result** if there is some assignment of the remaining unknown fields under which two of the question's possible answers give an opportunity a different status or a different `visible` value. An opportunity is **undecided** if any unanswered question can change its result. A question's **score** is the number of undecided opportunities it can change. A field answered `unknown` or `prefer_not_to_say` stays unknown in this test, because it is never asked again. A status change on an opportunity that stays hidden by the relocation filter doesn't count, so no sensitive question is asked only for an opportunity the student can't see.

A question is **available** when its field has no entry, its `depends_on` is met by an answered value, and its score is above zero. A follow-up is never available if its parent is `unknown` or `prefer_not_to_say` (INT-3).

| Order | Check | Step returned |
|---|---|---|
| 1 | An available tier 1 question exists | `question`: highest score, then lowest `priority`, then lowest `question_id` |
| 2 | The pack has an interest question and `interest_step_done` is false | `interest_cards` |
| 3 | An available tier 3 question exists and the "why we ask" screen has not been acknowledged | `why_we_ask`, with `counts` so far (INT-6) |
| 4 | An available tier 3 question exists | `question`, chosen as in step 1 |
| 5 | Otherwise | `done` |

Interest cards are a separate step because they never change a status, so they cannot be a question under INT-2. The acknowledgement in step 3 is stored as the reserved answer `f_why_we_ask_ack`.

A `question` step returns `question_id`, `field_id`, `tier`, the prompt key, the option list and which of `dont_know` and `prefer_not_to_say` to show. `dont_know` is always offered.

**Performance (ENG-4).** `evaluateOpportunities` and `nextInterviewStep` each finish in under 100 ms for all opportunities on the test phone. The same input always gives an identical output.

### 1.9 Profile vault (PRO-1, PRO-2, PRO-3)

| Operation | Contract |
|---|---|
| Create | Takes a 4-digit PIN and the profile's plain data; returns a sealed block and salt |
| Unlock | Takes PIN and sealed block; returns the decrypted state, or a wrong-PIN result. Decrypts once per session |
| Seal | Re-encrypts the whole state after each change, using the session key |
| Seal or open name clip | Its own record, same key |
| Seal, open or delete photo (PROF-1, ADR-0040) | Its own record of kind `photo`, same key: a square JPEG or WebP of at most 256 × 256 px. Never in plain data, never synced, never shown on the picker. Deleting it removes the record |
| Plain data | Only profile ID, first name, picture and last-used time |
| Encrypted state | Answers, results, progress, ticks, consent records, gap tracker, **and the outbox** (§5.7) |

**Cryptography (ADR-0020).** Key derivation is PBKDF2-HMAC-SHA-256 through Web Crypto, with a 16-byte random salt per profile and 250,000 iterations. The iteration count is stored in each sealed block. Encryption is AES-256-GCM with a non-extractable key and a fresh 12-byte IV from `crypto.getRandomValues` on every seal. The profile ID and record kind (`state`, `name_clip` or `photo`) are additional authenticated data. A wrong PIN appears as an authentication failure. A 4-digit PIN can be brute-forced by anyone who copies the storage, so this stops a sibling, not a forensic attacker.

---

## 2. Data-sheet template

*PRD: DAT-1–5, TIM-2, PTH-1, PTH-4, ENG-5, INT-4, §6.2. ROADMAP §8.3–§8.5, ADR-0019.*

One Google Sheet, one CSV per tab, exported to `data/sheets/<tab>.csv`. `research` ships the template from these tables. Initials are entered only by people, and an agent always leaves them blank (§1.1 of the ROADMAP, ADR-0019).

**Evidence columns.** "Evidence" below means all of: `source_url`, `source_quote` (exact sentence), `date_checked`, `checker_1_initials`, `checker_2_initials`.

**Quote check.** `tools/verify_quotes` checks every source URL and quote pair in the sheet: each Evidence pair on every tab, and also `benefit_source_url` with `benefit_quote` on `opportunities`.

### 2.1 Allowed values (the dropdowns)

| List | Values |
|---|---|
| `type` | `scholarship`, `apprenticeship`, `entrance_exam`, `iti_seat`, `polytechnic_seat`, `internship`, `free_course`, `certification` (ADR-0036, ADR-0042) |
| `stream` | `science`, `commerce`, `arts_humanities`, `technical` (ADR-0042) |
| `faq_group` | `getting_started`, `privacy_safety`, `eligibility`, `documents`, `for_teachers`, `for_families`, `accessibility` (ADR-0042) |
| `geographic_scope` | `district`, `state`, `national` |
| `stages` | `class_9_10`, `class_11_12`, `iti_polytechnic`, `degree` |
| `yes_no` | `yes`, `no` |
| `where_type` | `office`, `portal`, `both` |
| `condition_type`, `operator` | §1.4. The operator must belong to the type |
| `fix_type` | `document`, `action`, `wait`, `exam`, `cannot_change` |
| `reveals_sensitive` | `none`, `caste`, `income`, `disability`, `religion_minority`, `family_circumstance` (ADR-0031) |
| `sensitive_class` | `none`, `caste`, `income`, `disability`, `religion_minority`, `family_circumstance` (ADR-0031), `documents_held` |
| `timing_kind` | `announced_window`, `rolling`, `listed_open`, `last_cycle` |
| `step_phase` | `prepare`, `apply`, `after_apply` |
| `value_type` | §1.3 |
| `tier` | `1`, `2`, `3` |
| `answer_state` | `answered`, `unknown`, `prefer_not_to_say`, `unanswered` |
| `expected_status` | `eligible`, `near`, `need_info`, `not_eligible` |
| `expected_timing_state` | `open_now`, `closing_soon`, `rolling`, `opens_later`, `closed_this_cycle` |
| `quote_language` | A language code such as `en` or `hi` |

### 2.2 Tabs

#### 2.2.1 `opportunities`

| Column | Rule |
|---|---|
| `opportunity_id` | Required, unique |
| `name_en` | Required |
| `name_official`, `name_official_language` | Required if the official name differs from `name_en` |
| `type`, `provider` | Required |
| `geographic_scope` | Required |
| `district` | Required when scope is `district` |
| `state` | Required when scope is `state` |
| `needs_relocation` | `yes_no` |
| `stages` | One or more, pipe-separated |
| `benefit_text` | Required, or `none` for something with no benefit, such as an exam |
| `benefit_source_url`, `benefit_quote` | Required unless `benefit_text` is `none` |
| `where_type`, `where_text_en` | Required (PTH-1) |
| `official_url` | Required |
| `trade_tags` | Official trade and branch names, pipe-separated. May be blank |
| `official_text` | Verbatim source text that explanations are drafted from (AI-1) |
| `streams` | `stream` values, pipe-separated. Blank means open to any stream (ADR-0042) |
| `streams_source_url`, `streams_quote` | Required when `streams` is not blank: the sentence that limits the streams. Checked by `tools/verify_quotes` like `benefit_quote` |
| `pwd_relevant` | `yes_no`, default `no`. `yes` only for an opportunity for students with disabilities: the build fails unless at least one of its conditions tests a field whose sensitive class is `disability` (ADR-0042) |
| Evidence | Required |

#### 2.2.2 `conditions`

| Column | Rule |
|---|---|
| `condition_id` | Required, unique |
| `opportunity_id` | Must exist |
| `group_id` | Required. Rows sharing it are alternatives (§1.4) |
| `field_id` | A question's field, a reserved field, or a `doc_` ID |
| `condition_type`, `operator` | Required |
| `value` | Required except for `is_true`, `is_false`, `has_document`. Lists are pipe-separated |
| `value_2` | Upper bound, for `between` and `age_between` only |
| `as_of_date` | Optional, for age conditions. Must appear in the quote |
| `fix_type` | Required |
| `fix_step_en` | Required unless `cannot_change`. One whole plain sentence. Numbers appear only as slots such as `{months}` |
| `quote_language` | Required |
| Evidence | Required (DAT-1, ENG-5) |

#### 2.2.3 `documents`

One row per document per opportunity.

| Column | Rule |
|---|---|
| `document_id`, `opportunity_id` | Required. The pair is unique. A `document_id` keeps one name across opportunities |
| `name_en`, `where_to_get_en` | Required |
| `required` | `yes_no` |
| `reveals_sensitive` | Required. Ordinary identity, marks and bank documents are `none` (PRD §4) |
| Evidence | Required |

**DISC-3 documents (ADR-0042).** The UDID card is `doc_udid_card` and the disability certificate `doc_disability_certificate`, both `reveals_sensitive` = `disability`; their `where_to_get_en` comes from the official UDID portal, with Evidence.

#### 2.2.4 `pathway_steps`

| Column | Rule |
|---|---|
| `step_id`, `opportunity_id` | Required |
| `step_order` | Whole number, unique within the opportunity |
| `step_phase` | Required |
| `text_en` | Required. One or more whole sentences |
| Evidence | Required |

#### 2.2.5 `timing`

| Column | Rule |
|---|---|
| `timing_id`, `opportunity_id` | Required |
| `timing_kind` | Required |
| `opens_on`, `closes_on` | See below |
| Evidence | Required for every kind, including `rolling` (TIM-2) |

| `timing_kind` | Date rule | May be combined with |
|---|---|---|
| `announced_window` | At least one date. If both, opening is not after closing | Other windows, `last_cycle` |
| `rolling` | Both blank | Nothing |
| `listed_open` | Both blank. The official listing shows it open on `date_checked` | `last_cycle` |
| `last_cycle` | `opens_on` required, `closes_on` optional. Both must be before the demo clock | Any kind but `rolling` |

Every opportunity needs at least one timing row (DAT-3).

#### 2.2.6 `learning_links` (PTH-4)

Columns: `link_id`, `opportunity_id`, `step_id`, `title_en`, `url`, `provider`, and Evidence. The URL must be an official source (ROADMAP §8.1).

#### 2.2.7 `questions` and `question_options`

| `questions` column | Rule |
|---|---|
| `question_id`, `field_id` | Required, one question per field. The field is `f_...` or `doc_...` |
| `value_type`, `tier`, `sensitive_class` | Required. `sensitive_class` other than `none` requires tier 3, and tier 3 requires a sensitive class |
| `prompt_en` | Required. One short whole sentence |
| `depends_on_field`, `depends_on_values` | Optional, together |
| `priority` | Whole number. Lower goes first on a tie |
| `picture_id` | Required (INT-1) |

| `question_options` column | Rule |
|---|---|
| `option_id`, `question_id`, `option_order` | Required |
| `label_en`, `picture_id` | Required |
| `value` | Required for `enum`, `multi_enum`, `boolean`, `document` |
| `range_min`, `range_max` | For `number_range`. At least one |
| `interest_tags` | For the interest question only. Official trade or branch names, or values of the `type` list (§2.1, ADR-0031) |

**Pictures (ADR-0022).** `picture_id` names an SVG at `app/public/pictures/<picture_id>.svg`, owned by app and cached with the shell. Pictures are simple drawings, never photos of real children. `tools/build_pack` fails on an ID with no such file. The picture folder is a build setting that defaults to `app/public/pictures/`; fixture builds point it at `tests/fixtures/pictures/`, so the check stays on for them too. If a picture is still missing at run time, the app shows a neutral picture and keeps the written and spoken label.

The interest question is the one row with tier 2. "I don't know" and "Prefer not to say" are added by the build, never entered as options.

#### 2.2.8 `personas`, `persona_answers`, `persona_expected` (DAT-5, ROADMAP §8.5)

Personas are fictional. Expected values are worked out **by hand from the source text**, on the demo clock, and are never copied from the program (§1.1).

| Tab | Columns |
|---|---|
| `personas` | `persona_id`, `first_name`, `is_demo` (`yes_no`), `description` |
| `persona_answers` | `persona_id`, `field_id`, `answer_state`, `value`, `range_min`, `range_max` |
| `persona_expected` | `persona_id`, `opportunity_id`, `expected_status`, `expected_timing_state`, `expected_gap_condition_ids`, `worked_by_initials`, `working_note` |

Every persona needs one `persona_expected` row for every opportunity in the pack.

#### 2.2.9 Language sheets (AI-1, LNG-2)

| Tab | Columns | Who |
|---|---|---|
| `strings` | `key`, `category`, `text_en`, `slots`, `spoken_without_numbers_en` | English source for UI, prompts and summary sentences, frozen Thu 16:00 |
| `review_<code>` | `key`, `source_hash`, `text_en`, `draft_text`, `final_text`, `reviewer_initials`, `reviewed_on` | The human reviewer for that language |

Machine drafts are written by `tools/draft_translations` to `tools/draft_translations/drafts/<code>/`, owned by core-tools. They reach reviewers through the `review_<code>` tab.

#### 2.2.10 `links` (NAV-2, ADR-0042)

| Column | Rule |
|---|---|
| `link_id` | Required, unique, `link_` prefix |
| `name_en`, `description_en` | Required. One plain sentence for the description |
| `url` | Required. `https://`, and the host is on the allowlist below |
| `geographic_scope` | `national` or `state` |
| `state` | Required when scope is `state` |
| `icon` | A Lucide icon name, or blank for the default |
| `sort_order` | Integer |
| `date_checked`, `checker_1_initials`, `checker_2_initials` | Required; initials by people only |

**Official-domain allowlist** (the build fails on any other host): a host equal to or ending in `.gov.in`, `.nic.in` or `.ac.in`, plus any host a lead ADR adds by name. Kaustav adds hosts by ADR only.

#### 2.2.11 `faq` (NAV-3, ADR-0042)

| Column | Rule |
|---|---|
| `faq_id` | Required, unique, `faq_` prefix |
| `group` | `faq_group` |
| `sort_order` | Integer |
| `question_en`, `answer_en` | Required. Whole plain sentences; numbers only in a slot-free answer that has a `source_url` |
| `source_url` | Required when the answer states a rule, an amount, a date or a fact about an opportunity |
| `opportunity_id` | Optional; must exist |
| `date_checked` | Required when `source_url` is set |

The pack needs 15 to 20 rows across all seven groups (row 58).

### 2.3 What the build does with the sheet

| Situation | Result |
|---|---|
| A required field is empty, a value isn't in its list, an ID is unknown, a date is malformed, or a date has no source | **Build fails**, naming tab, row and column in plain words (DAT-1, TIM-2) |
| A row has fewer than two initials, or the two are the same | **Row is unverified.** It is excluded and reported, and the build continues (DAT-1) |
| A `conditions`, `timing`, `documents` or `pathway_steps` row of an opportunity is unverified | **The whole opportunity is excluded.** Dropping only the row could make someone falsely Eligible |
| An opportunity has no condition, no timing, no document, no step, or no place to go after exclusion | The opportunity is excluded and reported. If its rows were all verified, the build fails (PTH-1) |
| An unverified `learning_links` row | Only that link is dropped |
| Fewer than 10 opportunities, or a stage uncovered | Warning only (DAT-4) |

---

## 3. Data-pack format

*PRD: §6.2, DAT-1–5, LNG-1, VOI-4, DEM-1, APP-1. Written only by `tools/build_pack`.*

**Location:** `data/packs/<district>-v<n>/`, for example `guntur-v1`. Served to the phone at `/packs/<district>-v<n>/`. `data/packs/index.json` lists every built data pack and language pack, so a new one needs no code change (LNG-1, LNG-3).

| File | Contents |
|---|---|
| `manifest.json` | §3.1 |
| `opportunities.json` | Verified opportunities only (§3.2) |
| `questions.json` | Questions with options, tiers, classes, dependencies |
| `personas.json` | Personas with answers and hand-worked expected results, for the persona runner and preflight |
| `links.json` | Object with `links`: each `link_id`, `url`, `geographic_scope`, `state`, `icon`, `sort_order`, `date_checked`, `verified_by`, `name_key` (`link.<id>.name`), `description_key` (`link.<id>.description`) (ADR-0042) |
| `faq.json` | Object with `faq`: each `faq_id`, `group`, `sort_order`, `source_url`, `opportunity_id`, `date_checked`, `question_key` (`faq.<id>.question`), `answer_key` (`faq.<id>.answer`) (ADR-0042) |

**Top-level JSON (ADR-0022).** `opportunities.json` is an object with `opportunities`, `questions.json` with `questions`, and `personas.json` with `personas`. Each holds an array.

**`data/packs/index.json` (ADR-0022).**

| Field | Contents |
|---|---|
| `schema_version` | `1` |
| `data_packs` | Each with `pack_id`, `district`, `version`, `content_hash`, `fixture` |
| `language_packs` | Each with `pack_id`, `language`, `version`, `native_name`, `speech_lang`, `name_spoken`, `bundled`, `review_status`, `data_packs`, `content_hash`, `fixture` |

`name_spoken` is the full `spoken_text` of the pack's `name_item`, so the picker can speak a language's name before that pack is downloaded (LNG-3).

**Several packs for one district (ADR-0031).** The app uses the data pack with the highest `version` for the chosen district. `index.json` is fetched with no profile data, so a newer pack reaches the phone the next time it is online. Demo mode still uses only the pack in `release.json`.

### 3.1 Manifest

| Field | Meaning |
|---|---|
| `schema_version` | `1` |
| `pack_id`, `district`, `version` | For example `guntur-v1`, `guntur`, `1` |
| `state` | The district's state, for example `andhra_pradesh`; also on each `data_packs` entry of `index.json` (DISC-2 region picker, ADR-0042) |
| `content_hash` | SHA-256 over the listed files, excluding the manifest. The build is reproducible, so no build timestamp enters the hash |
| `files` | Per-file fetch list: `path`, `bytes`, `sha256` (APP-1) |
| `opportunity_count`, `sensitive_count` | DAT-2 reporting |
| `stage_coverage` | Count per stage (DAT-4) |
| `excluded` | Excluded opportunity IDs, each with a reason |
| `demo_clock` | §0 |
| `has_placeholders`, `placeholder_items` | VOI-4, DEM-1 |
| `fixture` | True only for fixture packs |

`data/packs/release.json` records the frozen release: the data pack's ID and hash, and each shipped language pack's ID and hash. Demo mode and `tools/release_check` compare against it (DEM-1, row 21). It is an object with `schema_version` (`1`), `data_pack` (`pack_id`, `content_hash`), `language_packs` (an array of `pack_id`, `content_hash`) and `fixture`, which is `true` only for test packs (ADR-0027).

### 3.2 Opportunity record

Fields carry over from §2.2.1, plus the following.

| Field | Meaning |
|---|---|
| `sensitive` | Set by the build only (below) |
| `sensitive_reasons` | The classes that triggered it |
| `conditions` | With operator, values, `fix_type` and `source` (`url`, `quote`, `quote_language`, `date_checked`). Quotes stay verbatim (ENG-5) |
| `documents`, `pathway_steps`, `learning_links` | From their tabs, each with `source` |
| `timing_rows` | From the `timing` tab, each with `source` |
| `verified_by` | The two sets of initials |
| `explanation_key` | `opp.<opportunity_id>.explanation` |
| `streams` | Array; empty means any stream. `streams_source_url` and `streams_quote` are checked by the build and not shipped (ADR-0042 addendum) |
| `pwd_relevant` | Boolean (ADR-0042) |
| `girls_only` | Set by the build only: true if a condition group has every alternative on `f_gender` allowing only the female option value(s) (ADR-0042) |
| `exam_needed` | Set by the build only: true if `type` is `entrance_exam` or any condition has `fix_type` `exam` (ADR-0042) |

**JSON types in pack files (ADR-0020).** The build converts sheet values, and the engine accepts only these forms:

| Value | JSON form |
|---|---|
| `yes_no` columns, such as `needs_relocation` and `required` | Boolean |
| `stages`, `trade_tags`, `interest_tags`, `depends_on_values` | Array of strings |
| Blank optional values | `null` |
| Condition `value` | String for `eq` and `neq`; array for `in`, `not_in`, `contains_any`, `contains_none`; number for number and age operators, including the low bound of `between` and `age_between`; `null` for `is_true`, `is_false`, `has_document` |
| Condition `value_2` | Number, or `null` |
| Questions | Each carries its `options` |
| `source` on conditions, documents, pathway steps, learning links and timing rows | `url`, `quote`, `quote_language` where the tab has it, `date_checked` |

**Sensitive flag (DAT-2, PRD §4).** True if and only if either holds:
1. A condition's field has sensitive class `caste`, `income`, `disability`, `religion_minority` or `family_circumstance` (ADR-0031).
2. Any listed document has `reveals_sensitive` other than `none`.

Ordinary documents do not set it, and a `has_document` condition on an ordinary document does not set it. The build reports the count and share flagged.

---

## 4. Language-pack format

*PRD: LNG-1–4, VOI-1–4, AI-1, FAM-1, APP-1, ENG-5. ADR-0004, ADR-0006.*

**Location:** `data/packs/lang-<code>-v<n>/`, served at `/packs/lang-<code>-v<n>/`. English and Hindi ship with the app; other codes download from the picker. The format is the same for any code.

| File | Contents |
|---|---|
| `manifest.json` | §4.1 |
| `ui.json` | Items that don't depend on a district |
| `district-<district>.json` | Explanations, gap steps, documents, pathway steps, for that district's pack |
| `audio/<key-hash>.<ext>` | Pre-rendered clips, if any. One file per item, never a bundle (PRD §7) |

`ui.json` and `district-<district>.json` are objects with `items`, an array of §4.2 items (ADR-0022).

### 4.1 Manifest

| Field | Meaning |
|---|---|
| `schema_version`, `pack_id`, `language`, `version` | For example `lang-te-v1`, `te` |
| `native_name` | Language name in its own script |
| `name_item` | Key of the sentence that speaks the name in the picker |
| `speech_lang` | Tag for device speech, such as `hi-IN` |
| `bundled` | True for `en` and `hi` |
| `review_status` | `reviewed` only if **every** item is reviewed; otherwise `machine_translated`. The picker shows it (LNG-4) |
| `data_packs` | Data-pack IDs this pack covers |
| `completeness` | Item counts: total, with text, with a voice route, reviewed |
| `content_hash`, `files` | As in §3.1. Audio is listed file by file |
| `has_placeholders`, `placeholder_items`, `fixture` | As in §3.1 |

### 4.2 Item

| Field | Meaning |
|---|---|
| `key` | §4.4 |
| `category` | `ui`, `prompt`, `option`, `explanation`, `gap_step`, `document`, `pathway_step`, `timing`, `summary_sentence`, `consent`, `ask` |
| `text` | Screen text, possibly with slots |
| `slots` | Slot names and kinds. Empty if none |
| `speech` | §4.3 |
| `review` | `status` (`reviewed` or `machine_translated`), `reviewer_initials`, `reviewed_on`, `source_hash` |
| `placeholder` | True for any placeholder text or audio |

`source_hash` is the hash of the English text. If the English changes, the review no longer applies and the item returns to `machine_translated`. Only a person can supply initials (AI-1).

### 4.3 Voice route per item (VOI-1, VOI-2, VOI-3)

| `speech` field | Meaning |
|---|---|
| `spoken_text` | One or more complete sentences for device speech. May contain slots, filled before speaking. It is always spoken as one utterance |
| `no_number_text` | Required if there are slots: a complete sentence with no number, name or date |
| `audio` | Path of a pre-rendered clip of `spoken_text` when there are no slots, or of `no_number_text` when there are. Otherwise empty. Clips are mono MP3, rendered at build time from reviewed text only (ADR-0030) |
| `routes` | Any of `device`, `prerendered`. Empty means text and pictures only |

At run time an item without slots tries its clip first when it has one, then device speech, then text and pictures (ADR-0032). An item with slots, or without a clip, starts with device speech, which speaks the values; a slotted item's no-number clip is its fallback. It never blocks more than 1.5 s. If the clip of `no_number_text` plays, the number stays on screen. Clips are never joined together. A sentence is never built from word or phrase items.

### 4.4 Keys

| Key | Item |
|---|---|
| `ui.<name>`, `prompt.<question_id>`, `option.<option_id>` | Interface, question and option text |
| `district.<district>.name` | District name in the region picker, in `ui.json` |
| `state.<state>.name` | State name in the region picker, in `ui.json` (ADR-0042) |
| `link.<id>.name`, `link.<id>.description` | Useful Links (NAV-2, ADR-0042) |
| `faq.<id>.question`, `faq.<id>.answer` | FAQ (NAV-3, ADR-0042) |
| `common.dont_know`, `common.prefer_not_to_say` | The two standing answers |
| `opp.<id>.name`, `opp.<id>.explanation` | Opportunity name and explanation |
| `opp.<id>.where` | The "where to go" sentence, drafted from the opportunity's `where_text_en` (ADR-0027) |
| `cond.<id>.step` | Gap step |
| `cond.<id>.unofficial_translation` | Optional. Always shown beside the quote and marked "unofficial translation", never in place of it (ENG-5) |
| `doc.<id>.name`, `doc.<id>.where` | Document |
| `step.<id>.text` | Pathway step |
| `timing.<state>`, `timing.last_cycle` | Timing sentences |
| `summary.<name>` | Family-summary sentences. Whole sentences only (FAM-1) |
| `consent.<level>.notice`, `ask.<name>` | Consent screens and Ask text |

**Official quotes are not language items.** They live only in the data pack.

### 4.5 "Ready offline ✓" (APP-1)

The badge shows when every file is cached from: the app shell; the active data pack's `files`; and the `files` of each language the student has chosen. Fetching goes file by file, retries, and skips any file already cached with the same `path` and `sha256`, so an interrupted fetch resumes. Audio for a language downloads only when it is chosen.

---

## 5. Sync events

*PRD: SYN-1–3, FAM-2, FAM-3, PTH-6, TCH-0, TCH-1. ADR-0005. Rows 13, 14, 15, 16, 17, 33.*

### 5.1 Envelope

| Field | Rule |
|---|---|
| `event_id` | UUID v4 made on the phone with `crypto.getRandomValues`. The idempotency key |
| `profile_id` | Pseudonymous UUID v4 made on the phone. Derived from nothing about the student |
| `type` | §5.2 |
| `seq` | Per-profile counter, increasing by 1 for each event |
| `occurred_at` | From the injected clock |
| `schema_version` | `1` |
| `payload` | By type. No other fields are allowed |

The **later change** is the higher (`occurred_at`, `seq`). `seq` is essential because the demo clock doesn't move, so every demo event has the same time.

### 5.2 Event types

| Type | Payload | Sent when | Tier |
|---|---|---|---|
| `class_joined` | `class_code`, `first_name` | Always, once a code is entered | MUST (TCH-0) |
| `progress_snapshot` | §5.3 | Always, after any change to its values | MUST (SYN-2) |
| `consent_recorded` | `level` (`none`, `basic`, `full`), `notice_key` | When consent is given or changed | MUST (FAM-2) |
| `opportunity_result` | `opportunity_id`, `status` (`eligible`, `near`, `need_info`), `gaps` (`fix_type`, `step_key`) | Consent only | SHOULD (FAM-3, TCH-2) |
| `opportunity_result_cleared` | `opportunity_id` | Consent only, when a shared result becomes `not_eligible` or hidden | SHOULD |
| `opportunity_applied` | `opportunity_id`, `applied` | Consent only | SHOULD (PTH-6, TCH-2) |
| `profile_deleted` | Empty object | When the student deletes the profile while online and it has a class (RIGHTS-1, ADR-0045). Sent last in the request, after any events still in the outbox, before the phone deletes anything | SHOULD (RIGHTS-1) |

`not_eligible` results are never sent at any level.

### 5.3 `progress_snapshot`

| Field | Meaning |
|---|---|
| `journey_stage` | Furthest reached, in order: `discover` (interview started), `learn` (a pathway opened), `apply` (a checklist tick or "I applied"), `family` (family summary played) |
| `counts` | `eligible`, `near`, `need_info`, `not_eligible` |
| `applied_total` | Count of opportunities currently marked "I applied" |
| `near_gap_stuck` | §5.6 |
| `last_active_at` | Last student action, from the injected clock |

### 5.4 Field permissions

| Data | Level | Notes |
|---|---|---|
| `profile_id`, `first_name`, `class_code` | **Default** | SYN-2 |
| `journey_stage`, `counts`, `applied_total`, `near_gap_stuck`, `last_active_at` | **Default** | SYN-2 |
| `consent_recorded` payload (`level`, `notice_key`) | **Default**, once consent exists | The server must know the level |
| Who granted consent (`granted_by`) | **Never** | It would reveal that a student is under 18 or of unknown age. It stays in the encrypted state on the phone (FAM-2) |
| Result, gaps, applied for an **unflagged** opportunity, with its ID | **Basic** | FAM-3 |
| Result, gaps, applied for a **sensitive-flagged** opportunity, with its ID | **Full** | FAM-3, ADR-0005 |
| Caste, income, disability, religion or minority answers | **Never** | No event type carries them at any level in the PoC |
| Documents held, checklist ticks | **Never** as fields | A `document` gap at the allowed level is the only thing that implies one |
| Other answers, birth month, age, gender, education stage, ability to relocate | **Never** | Not on the SYN-2 list |
| `not_eligible` results, interest cards, "heard of this?" answers | **Never** | PTH-3 stays on the phone |
| PIN, salt, key, name clip, vault contents, device identifiers | **Never** | PRO-2, PRO-3 |
| Ask questions | **Never** in a sync | AI-2 |

**By default, no opportunity ID and no `opp_`, `cond_` or `doc_` value appears in any identified request.** An identified request is any request carrying a profile ID, class code or teacher token.

### 5.5 Consent and the payload rule

| Rule | Detail |
|---|---|
| Who can grant | 18 or over: `self`. Under 18, **or age unknown**: only `parent_guardian` (FAM-2, FAM-3). The phone enforces this, because the server never learns who granted consent |
| What is recorded on the phone | In the encrypted state: `granted_by` (`self` or `parent_guardian`), when, level, and the notice shown |
| Current level | The latest `consent_recorded`. No event means `none` |
| `eventAllowedForSync` | Every event passes through it **when created and again when sent** |
| On grant | The phone creates `opportunity_result` and `opportunity_applied` events for what the new level allows |
| On a lower level | Unsent events above that level are deleted from the outbox. The server deletes stored records above it (§6.4) |
| If FAM-3 is cut | The family step still records `consent_recorded`, but no per-opportunity events are created |

### 5.6 Stuck flag (TCH-1)

| Part | Computed by | Rule |
|---|---|---|
| `near_gap_stuck` | **Phone**, because only the phone knows the gaps | True if any current gap on a `near`, visible opportunity was first seen 7 or more days before `now`. Tracked by opportunity and condition in the encrypted state. A gap that closes is forgotten |
| `inactive` | **Server**, because a silent phone can't report itself | True if `last_active_at` is 7 or more days (168 hours) before the class's clock |
| Teacher sees | Server | `stuck` is true if either is true, with `stuck_reasons` listing `inactive`, `near_gap` |

### 5.7 Outbox and sending

| Topic | Rule |
|---|---|
| Storage | Inside the profile's encrypted state (PRO-2). So **a profile's events can be sent only while it is unlocked** (§8, item 1) |
| Triggers | Connection returns while unlocked; "Sync now"; just before locking, if online |
| Order | By `seq`. One request carries one profile |
| Removal | `accepted` and `duplicate` results leave the outbox. Non-retryable `rejected` results move to the local error log. Retryable ones stay (§6.4) |
| Compaction | Unsent `progress_snapshot` events may be replaced by the newest one. Nothing else may be |
| Before a class is joined | Events wait on the phone. Nothing is sent |

---

## 6. HTTP API

*PRD: SYN-1–4, TCH-0–2, AI-2, VIN-1, DEM-1, DEM-2. ADR-0005, ADR-0008, ADR-0010.*

FastAPI publishes the OpenAPI document at `/openapi.json` and docs at `/docs` (SYN-4, row 18). Bodies are JSON unless stated. Requests with unknown fields are refused. CORS allows only origins in `ALLOWED_ORIGINS`.

### 6.1 Endpoints

| Method and path | Auth | Purpose | Tier |
|---|---|---|---|
| `GET /health` | None | §6.3 | MUST |
| `POST /v1/sync` | None (§6.4) | Send events | MUST |
| `POST /v1/auth/token` | Password form | Teacher token | MUST |
| `POST /v1/teachers` | None | Teacher sign-up (§6.11, AUTH-3) | R2-MUST |
| `GET /v1/teacher/profile` | Teacher | Own profile (§6.11, PROF-2) | R2-MUST |
| `PATCH /v1/teacher/profile` | Teacher | Edit own profile (§6.11, PROF-2) | R2-MUST |
| `GET /v1/classes/{class_code}/teacher` | None | Student-facing teacher card (§6.11, PROF-2) | R2-MUST |
| `GET /v1/teacher/classes` | Teacher | The teacher's classes | MUST |
| `GET /v1/teacher/classes/{class_code}` | Teacher, owner | Class view | MUST |
| `PATCH /v1/teacher/classes/{class_code}/students/{profile_id}` | Teacher, owner | Teacher-written field | SHOULD (SYN-3) |
| `POST /v1/ask` | None, anonymous | Ask | MUST |
| `GET /v1/ask/status` | None | Is Ask on? | MUST |
| `PUT /v1/admin/ask-switch` | Admin | Kill switch | MUST |
| `POST /v1/speech/transcribe` | None, anonymous | Only if speech is proxied (§6.9) | Conditional |
| `GET /v1/demo/status` | None | Demo-class state for preflight | MUST |
| `POST /v1/demo/reset` | Demo teacher | Reset the demo class | MUST |

### 6.2 Errors

Every error except the token endpoint's has one shape: `error` containing `code`, `message`, and optional `details` (a list of `field` and `issue`). **Errors never echo submitted values.** FastAPI's default validation body is replaced with this shape.

| Status | `code` | When |
|---|---|---|
| 401 | `not_authenticated`, `token_expired` | Missing, invalid or expired token |
| 403 | `forbidden` | Valid token, wrong role |
| 404 | `not_found` | Unknown resource, or a class the teacher doesn't own |
| 413 | `payload_too_large` | Over the size limit |
| 409 | `email_taken` | Teacher sign-up with an email already registered (§6.11) |
| 422 | `invalid_request`, `weak_password` | Body fails validation; a sign-up password is under 10 characters or on the common-password list (§6.11) |
| 429 | `rate_limited` | Too many requests. Includes `Retry-After` |
| 500 | `internal_error` | Unexpected failure |
| 503 | `ask_disabled`, `service_unavailable` | Switched off, or a dependency is down |

### 6.3 Health

Returns 200 with `status` (`ok`), `version`, `pack_id`, `pack_hash`. `pack_id` and `pack_hash` are `null` until a data pack is deployed (ADR-0021). It does not call the LLM. It must answer within 1 second when warm (ROADMAP §19.7).

### 6.4 Sync (SYN-1, SYN-2, TCH-0)

**Request:** `profile_id` and `events` (1 to 100, at most 256 KB). Each event's `profile_id` must equal the top-level one, or the whole request gets 422.

**Response 200:** `results`, one per event in order, each with `event_id`, `result` (`accepted`, `duplicate`, `rejected`), and when rejected `code` and `retryable`.

The server processes events in the order sent and handles each independently. A repeated `event_id` returns `duplicate` and changes nothing (row 14). Rejected content is neither stored nor logged.

| Rejection `code` | Retryable | When |
|---|---|---|
| `unknown_class_code` | No | `class_joined` with no such class. The phone asks the student to check the code |
| `not_in_class` | Yes | The profile has no accepted class yet |
| `consent_required` | No | Per-opportunity event without basic consent |
| `full_consent_required` | No | Flagged opportunity without full consent |
| `unknown_opportunity` | No | ID not in the server's pack |
| `invalid_event` | No | Wrong type, a forbidden or extra field, or a bad value |

**The server enforces §5.4 itself and doesn't trust the phone** (row 15). It reads each opportunity's `sensitive` flag from the pack at `PACK_DIR`. When an accepted `consent_recorded` lowers the level, it deletes stored per-opportunity records above the new level in the same transaction. For each field, the later change wins (§5.1).

**Erasure (RIGHTS-1, ADR-0045).** An accepted `profile_deleted` deletes, in one transaction, every stored record for that `profile_id`: the student row, class membership, progress, consent and per-opportunity records. The server keeps only the bare `event_id`s it needs to answer a repeat with `duplicate`, with no payload, name or class. It is accepted even when the profile has no class or no records, never `not_in_class`. Events with a lower `seq` in the same request are processed first, as usual. If the phone is offline, the profile is deleted on the phone only, and the delete screen says the teacher's copy stays until the teacher removes it.

**Joining a class** is the `class_joined` event, with no separate endpoint: the student enters the code offline and it is sent at the next sync (TCH-0). A later accepted `class_joined` moves the student. Class codes are exactly 6 digits, as a string. `000000` is reserved for the demo class.

### 6.5 Teacher token (TCH-1, ADR-0010)

`POST /v1/auth/token`, form-encoded: `grant_type` (`password`), `username`, `password`. **Response 200:** `access_token`, `token_type` (`bearer`), `expires_in` (43200, 12 hours, AUTH-3 and ADR-0040), `role` (`teacher`, `demo_teacher`, `admin`). **Failure:** 400 with the OAuth2 fields `error` (`invalid_grant`, `unsupported_grant_type`) and `error_description`.

Tokens are signed and carry the subject, role and expiry. Accounts are created by seed or admin tooling, or by teacher sign-up (§6.11); `username` is the teacher's email, compared case-insensitively. **Rate limit (AUTH-3):** at most 5 **failed** attempts per 10 minutes per username, on the injected server clock; the next attempt returns 429 `rate_limited` with `Retry-After`, in the §6.2 error shape. A successful log-in clears that username's count, so repeated demo and preflight log-ins never lock the demo teacher out (ADR-0040 (7)). **This is the OAuth2 password flow, a PoC shortcut.** RFC 9700 says this grant must not be used. The API docs say so, and it is never described as best practice. Production moves to authorization code with PKCE.

### 6.11 Teacher accounts and profile (AUTH-3, PROF-2, ADR-0040)

**`POST /v1/teachers`** (no auth, online only). Body: `name` (1–80 characters), `designation` (`teacher`, `lecturer`, `principal`, `training_officer`, `coordinator`), `institution` (1–120), `institution_type` (`school`, `junior_college`, `iti`, `polytechnic`, `degree_college`, `ngo`), `district` (a district ID from the pack index), `email`, `password`. The password must be at least 10 characters and not on the common-password list in `server/config/`, or the response is 422 `weak_password`. Passwords are stored only as Argon2id hashes (`argon2-cffi`). **Response 201:** the teacher profile below. 409 `email_taken` if the email exists. Sign-up never returns a token; the client then calls `POST /v1/auth/token`.

**`GET /v1/teacher/profile`** (teacher token) returns `name`, `designation`, `institution`, `institution_type`, `district`, `email`, `verification`, `office_hours` (string up to 120 characters, or null) and `classes` (each `class_code`, `name`). `verification` is `{ "kind": "none" | "seed" | "email" | "invite", "detail": string | null }`: sign-up gives `none`, the seeded demo teacher has `seed`, and `email`/`invite` arrive with AUTH-4. **`PATCH /v1/teacher/profile`** takes any of `name`, `designation`, `institution`, `institution_type`, `district`, `office_hours` and returns the profile. Email and password don't change here.

**`GET /v1/classes/{class_code}/teacher`** (no auth) is the student-facing card: **only** `name`, `designation`, `institution` and `verification`. Never the email, district, office hours or other classes. 404 `not_found` for an unknown code.

A teacher only ever sees classes they own (§6.6). Class creation by a signed-up teacher is not in phase B.

### 6.6 Class view (TCH-1, TCH-2, SYN-3)

`GET /v1/teacher/classes` returns `classes`, each with `class_code`, `name`, `student_count`.

`GET /v1/teacher/classes/{class_code}` returns `class_code`, `name`, `generated_at`, `students`. Students are sorted with stuck first, then by `first_name`, then `profile_id`, so repeated runs match (DEM-1).

| Student field | Present | Meaning |
|---|---|---|
| `profile_id`, `first_name` | Always | |
| `journey_stage`, `counts`, `applied_total` | Always | §5.3. Before the first snapshot: `discover`, zeros |
| `stuck`, `stuck_reasons` | Always | §5.6 |
| `last_active_at`, `last_sync_at` | Always | `last_sync_at` uses the class's clock |
| `consent_level` | Always | `none`, `basic`, `full` |
| `followed_up` | Always | Teacher-written (below) |
| `matches` | **Only at `basic` or `full`. The key is absent at `none`** | `opportunity_id`, `status`, `gaps`, `applied`, `sensitive`. At `basic`, flagged items are never included |

The response never holds caste, income, disability, religion or minority, or documents-held fields. The teacher's device turns IDs and keys into text using its packs.

**Teacher-written field (SYN-3).** `PATCH` takes `followed_up` (true or false) and returns the updated student. Students cannot write it, and teachers cannot write any student field, so the two never overlap. Writes are ordered by server arrival, last one wins.

### 6.7 Clocks and the demo class (DEM-1, DEM-2, ADR-0014)

| Topic | Rule |
|---|---|
| Server clock | Injected. Each class has a clock mode: `system`, or `fixed` at a stored instant |
| Demo class | Code `000000`, fixed at the demo clock, owned by the `demo_teacher` account |
| Seeded student | Fictional first name `Kiran`; `journey_stage` `discover`; zero counts; `applied_total` 0; `last_active_at` exactly 8 days before the demo clock; no consent |
| `POST /v1/demo/reset` | Deletes everything in the demo class, including its event records, and restores the seed. Idempotent. Returns the same body as status |
| `GET /v1/demo/status` | `class_code`, `clock`, `is_clean` (only the seed is present), `seeded_stuck_present`, `student_count`. No names |
| Phone demo reset | Restores the personas and gives them **new profile IDs**, so old `seq` values can't hide new events. Run both resets together, as preflight requires |

### 6.8 Ask (AI-2, rows 22, 23)

**Request:** `question` (1 to 500 characters) and optional `opportunity_id`. **Nothing else.** No profile, device or class identifier, no language, no cookies and no `Authorization` header. The phone sends it with credentials omitted. The server never stores the question with any identifier, and never logs the body alongside an IP address. Rate limiting is in memory only.

**Response 200:**

| Field | Meaning |
|---|---|
| `outcome` | `answered`, `no_grounded_answer`, `timeout` |
| `language` | Language of the answer, matching the question's. Present when answered |
| `answer_text` | Present when answered |
| `citations` | When answered, at least one: `opportunity_id`, `eligibility_claim` (`says_can_apply`, `says_cannot_apply`, `no_claim`), `timing_claim` (`says_open`, `says_closed`, `no_claim`) |

| Guardrail | Where | Behaviour |
|---|---|---|
| Structure | Server | An LLM reply outside the structure is discarded: `no_grounded_answer` |
| Unknown opportunity | Server | Citations outside the pack are dropped. If none remain: `no_grounded_answer`. An unknown request `opportunity_id` is ignored |
| Timeout | Server stops the LLM at 3.5 s: `timeout`. **Phone stops waiting at 4 s** | The phone shows its saved answer: `ask.saved_answer` plus the relevant pathway |
| Kill switch | Server | Stored in the database, so no redeploy. When off: 503 `ask_disabled`, and the phone shows the saved answer. `GET /v1/ask/status` returns `enabled`. `PUT /v1/admin/ask-switch` takes `enabled` |
| **Engine wins** | **Phone**, in `reconcileAskAnswer` | The server is anonymous and cannot know the student's result, so the check runs on the phone (below) |

| Local status | Contradicting claim | | Local timing | Contradicting claim |
|---|---|---|---|---|
| `eligible` | `says_cannot_apply` | | `open_now`, `closing_soon`, `rolling` | `says_closed` |
| `near`, `not_eligible` | `says_can_apply` | | `opens_later`, `closed_this_cycle` | `says_open` |
| `need_info` | None | | | |

On a contradiction, the answer text isn't shown. The screen shows the engine's result and the sentence `ask.engine_wins`. The Ask screen tells students not to include personal details.

### 6.9 Speech to text (VIN-1, ADR-0008)

If the P0 device check picks browser recognition, this endpoint is not built, and the phone's provider sits behind `app/providers/`. If a server-side provider is used, `POST /v1/speech/transcribe` is multipart with `audio` (at most 15 seconds and 1 MB) and `language`. It returns `text`. It is anonymous like Ask, and audio is not stored. Provider keys stay on the server. Sensitive questions never use the microphone.

### 6.10 Server configuration

All from environment variables, never committed: `DATABASE_URL`, `TOKEN_SIGNING_KEY`, `PACK_DIR`, `ALLOWED_ORIGINS`, `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `SPEECH_API_KEY`, `DEMO_TEACHER_PASSWORD`, `ADMIN_PASSWORD`. `LLM_PROVIDER` is `gemini` or `anthropic` (ADR-0033); when `LLM_BASE_URL` is unset, it defaults to that provider's public endpoint.

---

## 7. Fixture packs

*PRD: LNG-1, ENG-1, ENG-3, TIM-1, DAT-2, VOI-4, §1.1 of the ROADMAP. Rows 4, 5, 6, 7, 9, 10, 26. Owner: reviewer, in `tests/fixtures/packs/`; core-tools builds the row 26 packs through the same format.*

### 7.1 Marking rules

| Item | Rule |
|---|---|
| Names | Start with `FIXTURE`, for example "FIXTURE Scholarship A" |
| IDs | `opp_fixture_a` and similar |
| Districts | `fixture_district_one`, `fixture_district_two` |
| URLs | Under `https://fixture.invalid/` |
| Quotes | Start with `FIXTURE QUOTE:` |
| Amounts | The words "FIXTURE amount", never a figure |
| Initials | `FX` and `FY` |
| Manifest | `fixture` true |
| Safety | `tools/build_pack` and `tools/release_check` fail on real output containing any of these, and demo mode refuses a fixture pack |

Dates are written relative to the demo clock's date **D** and resolved when the fixture is created. They are test scaffolding, never presented as real.

### 7.2 The main fixture pack: `fixture_district_one-v1`

| Opportunity | Conditions, for the fixture persona "Asha Fixture" | Status | Timing rows | State |
|---|---|---|---|---|
| A | All pass | `eligible` | Window D−10 to D+30 | `open_now` |
| B | 1 `document` gap, ordinary document | `near` | Window D−10 to D+14 | `closing_soon` |
| C | 2 gaps: `action`, `exam` | `near` | `rolling` | `rolling` |
| D | 1 `wait` gap on age, with `months` | `near` | Window D+30 to D+60 | `opens_later` |
| E | 3 fixable gaps | `not_eligible` | `last_cycle` D−300 to D−270 | `closed_this_cycle` |
| F | 1 `cannot_change` failure, 1 `unknown` | `not_eligible` | Window D−60 to D−30 | `closed_this_cycle` |
| G | Passes, except one unanswered | `need_info` | `listed_open` | `open_now` |
| H | One answered `prefer_not_to_say`, income class; **flagged** | `need_info` | Window D+30 to D+60, plus `last_cycle` | `opens_later` |
| I | Caste-class condition passes; **flagged** | `eligible` | `last_cycle` only | `closed_this_cycle` (Prepare now) |
| J | Disability-class condition fails with `cannot_change`; **flagged** | `not_eligible` | `rolling` | `rolling` |
| K | Religion-or-minority condition unknown; **flagged** | `need_info` | Window D−1 to D+40 | `open_now` |
| L | Passes; needs a certificate with `reveals_sensitive` `income`; **flagged by document** | `eligible` | Window D to D | `closing_soon` |
| M | Passes; `needs_relocation` yes | `eligible` | `rolling` | `rolling` |
| N | OR group: one alternative fails, one passes | `eligible` | Window with blank `opens_on`, closing D+40 | `open_now` |
| O | OR group: every alternative fails; one fixable | `near` | Window D−5, blank `closes_on` | `open_now` |

### 7.3 Required coverage

| Area | Must be exercised |
|---|---|
| Statuses | All 4, with both `not_eligible` paths |
| Timing | All 5 states, each `timing_kind`, both blank-date forms, the 14-day and day-0 boundaries, D+15 as not closing soon |
| Fix types | All 5 |
| Sensitive flag | Each of the 4 classes, the document route, and an unflagged opportunity with ordinary documents |
| Operators | Every operator in §1.4 with pass, fail and unknown, including a band that straddles a limit and the birth-month case |
| Answer states | `answered`, `unknown`, `prefer_not_to_say`, unanswered |
| Interview | All 3 tiers; a follow-up whose parent is unknown; a question that can't change anything, which must never be asked; a tier 3 question no opportunity needs |
| Ranking | Interest cards that reorder without changing status; a relocation hide |
| Exclusion | Invalid-sheet variants for each §2.3 rule, including an unverified condition that removes its whole opportunity |
| Personas | At least 4, including 1 under 18, 1 over 18, 1 who can't relocate, and 1 with all sensitive answers `prefer_not_to_say`. Expected values are worked by hand from this table |

### 7.4 Other packs

| Pack | Contents | Row |
|---|---|---|
| `lang-en-v1`, `lang-hi-v1` (fixture) | Every key the main fixture needs. Hindi text begins with the marker `FIXTURE`. One item of each route. Marked `machine_translated` unless a test needs otherwise | 19, 20 |
| `fixture_district_two-v1` | At least 2 opportunities and 1 question, with different IDs | 26 |
| `lang-qaa-v1` | Stub language using the reserved code `qaa`. Every text is `[qaa]` plus the key. `machine_translated`, no audio | 26, 32 |
| A placeholder variant | One item with `placeholder` true | 21 |

---

## 8. Decisions and open items

Item numbers are stable, so other documents can cite them.

### 8.1 Decided by the lead (Wed 18 Nov)

| # | Item | Decision |
|---|---|---|
| 2 | **"The engine wins" can't run on the server.** Ask is anonymous, so the server doesn't know the student's result. | The server returns structured claims, and `reconcileAskAnswer` in `app/core/` decides on the phone (§6.8). Row 22 gets a core-engine Vitest test as well as the API tests |
| 3 | **Missing initials: fail or drop?** PRD DAT-1 says drop the row. TEST_PLAN row 8 and `docs/team/core-tools.md` also say the build fails on missing initials. | Exclude and report, per PRD DAT-1. The PRD outranks the row 8 wording. The exclusion cascade is item 3a in §8.3 |
| 8 | **Ask has no language field.** AI-2 allows only the question and one opportunity ID. | The server replies in the question's language. Adding `language` would need an ADR |
| 11 | **Which teacher-written field proves SYN-3?** The PRD names none, and teacher recommendations are horizon 2. | `followed_up`, a true-or-false field |
| 12 | **INT-2 exceptions.** Interest cards and the relocation question don't change a status. | Cards are a separate step. Relocation counts because it changes visibility |
| 13 | **Student sync has no credential.** Anyone with a 6-digit code could add a fake student. | The unguessable `profile_id` plus rate limiting, stated as a PoC limit |
| 16 | **Extra sheet tabs** beyond ROADMAP §8.3: `question_options`, `persona_answers`, `persona_expected`, `strings`, `review_<code>`. | Included |

### 8.2 Handled on request, or closed

| # | Item | Handling |
|---|---|---|
| 14 | **New dependencies the contract implies:** PostgreSQL driver, signed-token library, password hashing, form parsing for the token endpoint, and `httpx` as a server runtime dependency for LLM calls (it is dev-only today). PostgreSQL may also need a CI service. | The lead adds each one when server or core-tools requests it with a one-line reason |
| 15 | **Shared-file changes.** `vite.config.ts` must serve `data/packs/` at `/packs/`. | The lead changes `vite.config.ts` when app requests it. Draft translations live in `tools/draft_translations/drafts/<code>/` (§2.2.9) |
| 17 | **Key derivation for the profile vault.** | Decided: §1.9, ADR-0020. Unlock time still needs a human check on the test phone | Closed |
| 20 | **Stale lines in `CLAUDE.md`.** | Closed: the file on disk already reflects ADR-0017 and the Sun 22 Nov freeze |

### 8.3 Default applies until Kaustav says otherwise

| # | Question | Default in this contract |
|---|---|---|
| 1 | **The demo script can't work as written with an encrypted outbox.** PRO-2 encrypts everything but picker data, so events can be sent only for the unlocked profile. ROADMAP §19.6 step 5 turns airplane mode off with Ravi unlocked and expects **both** students in the teacher view. Lakshmi's events would stay locked on the phone. | Sync only the unlocked profile. **Recommended fix:** add about 10 seconds to step 5, unlocking Lakshmi and tapping "Sync now". The alternative, sealing outbox events to a server public key so they send while locked, is more crypto work on the critical path |
| 3a | **The exclusion cascade**, a rule the PRD doesn't state. | One unverified condition, timing, document or step row removes the whole opportunity, since dropping a single condition could produce a false Eligible (§2.3) |
| 4 | **What does a Near result with an unknown condition mean?** ENG-1 doesn't say. | Fixable failures decide, so it is Near, and unknowns are listed. The data team must hand-work personas the same way (§1.5) |
| 5 | **"Stage" means two things.** SYN-2's "stage reached" could be education stage or progress through the journey. | Journey stage, `discover` to `family` (§5.3). Education stage doesn't sync |
| 6 | **Documents held is sensitive in PRD §4, but it isn't in INT-6's tier 3 list.** The engine needs an answer to report a document gap. | Tier 3 question or checklist tick. If this makes the interview too long, the data team should use `has_document` conditions only where the source requires them |
| 7 | **Age needs more than a number.** ENG-3's "you turn 18 in 7 months" can't come from age in years. | Ask birth month and year. The deciding month gives Need info |
| 9 | **A listing that is open with no dates** doesn't fit "window" or "rolling", and the apprenticeship demo may depend on it. | `listed_open`: Open now, showing the date checked. Still to settle with Rishi and Isha: how stale the check may be on demo day |
| 10 | **Consent withdrawal and what basic consent reveals.** The PRD has no withdrawal flow. A `document` gap at basic level implies a document not held, which is a §4 sensitive field. | Lowering the level deletes server records. Basic-level document gaps are allowed, since only ordinary documents can appear on unflagged opportunities. The consent notice must say so |
| 18 | **Small demo values.** | The seeded student's fictional name `Kiran`, and demo class code `000000` |
| 19 | **Ranking detail.** The PRD puts Open now before Closing soon, so an urgent item can rank below a relaxed one. It also doesn't place not-open Need info items. | PRD order kept. Need info items that aren't open come last |
