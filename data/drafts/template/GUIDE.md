# Data-sheet template: guide for the data team

One Google Sheet, one tab per CSV in this folder. Import each CSV as a tab with the same name, keep the header row exactly as it is, and export each tab to `data/sheets/<tab>.csv`. The rules come from `docs/CONTRACTS.md` §2. If this guide and the contract disagree, the contract wins.

`review_hi.csv` and `review_te.csv` are the two `review_<code>` tabs we need now. A new language gets a copy with its own code.

## Rules for every row

- **Official sources only** (ROADMAP §8.1). If you can't find the sentence on an official page, leave the row out. Fewer opportunities beat wrong ones.
- **Evidence columns:** `source_url`, `source_quote`, `date_checked`, `checker_1_initials`, `checker_2_initials`. `source_quote` is one exact sentence copied from the page, never reworded and never translated.
- **Initials are for people only.** Agent drafts leave `checker_1_initials` and `checker_2_initials` blank. Two different people each check the row against its source and add their own initials. A row with fewer than two sets of initials is left out of the pack, and one unverified `conditions`, `timing`, `documents` or `pathway_steps` row removes the whole opportunity.
- **Dates:** `YYYY-MM-DD`. Every date needs a source. Never enter last cycle's date as this year's: use `last_cycle`.
- **Lists in one cell:** separate with `|`, no spaces around it.
- **IDs:** lowercase letters, digits and underscores, and they never change once published.

| Thing | Format | Thing | Format |
|---|---|---|---|
| Opportunity | `opp_<slug>` | Pathway step | `step_<slug>` |
| Condition | `cond_<slug>` | Question | `q_<slug>` |
| Condition group | `grp_<slug>` | Option | `opt_<slug>` |
| Document | `doc_<slug>` | Timing row | `tim_<slug>` |
| Learning link | `link_<slug>` | Persona | `per_<slug>` |
| Profile field | `f_<slug>` | | |

## Allowed values (paste each list into a dropdown)

| List | Values | Used in |
|---|---|---|
| `type` | `scholarship,apprenticeship,entrance_exam,iti_seat,polytechnic_seat,internship,free_course,certification` | `opportunities.type` |
| `stream` | `science,commerce,arts_humanities,technical` | `opportunities.streams` (zero or more, pipe-separated) |
| `faq_group` | `getting_started,privacy_safety,eligibility,documents,for_teachers,for_families,accessibility` | `faq.group` |
| `geographic_scope` | `district,state,national` | `opportunities.geographic_scope` |
| `stages` | `class_9_10,class_11_12,iti_polytechnic,degree` | `opportunities.stages` (one or more, pipe-separated) |
| `yes_no` | `yes,no` | `needs_relocation`, `documents.required`, `personas.is_demo` |
| `where_type` | `office,portal,both` | `opportunities.where_type` |
| `condition_type` | `choice,multi_choice,flag,number,age,document` | `conditions.condition_type` |
| `operator` | `eq,neq,in,not_in,contains_any,contains_none,is_true,is_false,gte,gt,lte,lt,between,age_gte,age_gt,age_lte,age_lt,age_between,has_document` | `conditions.operator` (must belong to the type, below) |
| `fix_type` | `document,action,wait,exam,cannot_change` | `conditions.fix_type` |
| `reveals_sensitive` | `none,caste,income,disability,religion_minority,family_circumstance` | `documents.reveals_sensitive` |
| `sensitive_class` | `none,caste,income,disability,religion_minority,family_circumstance,documents_held` | `questions.sensitive_class` |
| `timing_kind` | `announced_window,rolling,listed_open,last_cycle` | `timing.timing_kind` |
| `step_phase` | `prepare,apply,after_apply` | `pathway_steps.step_phase` |
| `value_type` | `enum,multi_enum,boolean,number_range,month,document` | `questions.value_type` |
| `tier` | `1,2,3` | `questions.tier` |
| `answer_state` | `answered,unknown,prefer_not_to_say,unanswered` | `persona_answers.answer_state` |
| `expected_status` | `eligible,near,need_info,not_eligible` | `persona_expected.expected_status` |
| `expected_timing_state` | `open_now,closing_soon,rolling,opens_later,closed_this_cycle` | `persona_expected.expected_timing_state` |

`quote_language` is a language code such as `en` or `hi`, in `conditions.quote_language`.

| Condition type | Field type | Operators |
|---|---|---|
| `choice` | `enum` | `eq`, `neq`, `in`, `not_in` |
| `multi_choice` | `multi_enum` | `contains_any`, `contains_none` |
| `flag` | `boolean` | `is_true`, `is_false` |
| `number` | `number_range` | `gte`, `gt`, `lte`, `lt`, `between` |
| `age` | `f_birth_month` | `age_gte`, `age_gt`, `age_lte`, `age_lt`, `age_between` |
| `document` | `document` | `has_document` |

## Tab notes

**`opportunities`.** `name_official` and `name_official_language` are needed only if the official name differs from `name_en`. `district` is required for district scope and `state` for state scope. `benefit_text` is required, or `none` for something with no benefit, such as an exam. Unless it is `none`, `benefit_source_url` and `benefit_quote` are required. `official_text` is word-for-word source text. `streams` is blank for an opportunity open to any stream; otherwise it needs `streams_source_url` and `streams_quote`, the exact sentence that limits the streams (checked like `benefit_quote`). `pwd_relevant` is `yes` or `no` (default `no`); `yes` only for an opportunity for students with disabilities, and the build fails unless one of its conditions tests a disability question. `type` is exactly one value, and a missing or unknown one fails the build.

**`conditions`.** Rows sharing a `group_id` are alternatives: passing any one passes the group, and every group must pass. `field_id` is a question's field, a reserved field (`f_education_stage`, `f_birth_month`, `f_gender`, `f_district`, `f_can_relocate`) or a `doc_` ID. `value` is required except for `is_true`, `is_false` and `has_document`. `value_2` is the upper bound, for `between` and `age_between` only. `as_of_date` is optional, for age rules, and must appear in the quote. `fix_step_en` is one whole plain sentence, required unless `fix_type` is `cannot_change`, and numbers appear only as slots such as `{months}`.

**`documents`.** One row per document per opportunity, and a `document_id` keeps one name everywhere. Ordinary identity, marks and bank documents are `none` in `reveals_sensitive`.

**`pathway_steps`.** `step_order` is a whole number, unique within the opportunity. `text_en` is one or more whole sentences.

**`timing`.** Every opportunity needs at least one row, and every row needs Evidence.

| Timing kind | Dates | May be combined with |
|---|---|---|
| `announced_window` | At least one date. If both, opening is not after closing | Other windows, `last_cycle` |
| `rolling` | Both blank | Nothing |
| `listed_open` | Both blank. The official listing shows it open on `date_checked` | `last_cycle` |
| `last_cycle` | `opens_on` required, `closes_on` optional. Both before 2026-11-23 | Any kind but `rolling` |

**`learning_links`.** The URL must be an official source.

**`links`.** `url` is `https://` on a `.gov.in`, `.nic.in` or `.ac.in` host, or a host Kaustav added by ADR. `description_en` is one plain sentence about what the site is for, with no rule, amount or date. `state` is needed when `geographic_scope` is `state`. `icon` is a Lucide icon name or blank. A person opens each URL and initials it.

**`faq`.** 15 to 20 rows across the seven groups. `source_url` and `date_checked` are needed when an answer states a rule, an amount, a date or a fact about an opportunity. Answers about the app must match how it works.

**`questions` and `question_options`.** One question per field. `picture_id` must name an SVG in `app/public/pictures/`, and the build fails on an unknown ID. A `sensitive_class` other than `none` needs tier 3, and tier 3 needs a sensitive class. The interest question is the one tier 2 row. Don't enter "I don't know" or "Prefer not to say": the build adds them.

**`personas`, `persona_answers`, `persona_expected`.** Personas are fictional. Work out every expected result by hand from the source text, on the demo clock (Mon 23 Nov 2026, 11:00 IST), and never copy it from the program. Every persona needs one `persona_expected` row per opportunity.

**`strings` and `review_<code>`.** `strings` holds the English source text. Reviewers fill `final_text`, `reviewer_initials` and `reviewed_on` in their language's tab.

## What the build does

- A required field is empty, a value isn't in its list, an ID is unknown, a date is malformed or a date has no source: **the build fails** and names the tab, row and column.
- A row has fewer than two sets of initials, or the two are the same: **the row is left out** and reported.
- Fewer than 10 opportunities, or a stage not covered: a warning only.
