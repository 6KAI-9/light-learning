# Check these first (Rishi and Isha)

Agent drafts. Nothing here has been checked by a person, and every initials field is blank. `tools.verify_quotes` proves the words are on the page. It cannot prove a quote supports the rule.

1. **"Reserved category" in AP EAPCET.** The booklet says "40% in case of candidate belonging to reserved category" and never defines it. I modelled it as SC, ST or BC (`f_social_category`), because the fee list and the caste-certificate line name those three. AP ECET names "BC/SC/ST" itself. Confirm or correct the EAPCET reading (`cond_eapcet_reserved`).
2. **NMMSS selection test.** `cond_nmmss_test` (pass the state selection test, fix type `exam`) rests on the FAQ sentence "...for appearing in selection test for award of scholarship...". Confirm that a student must have passed the test before applying on NSP.
3. **NMMSS has no benefit amount.** The FAQ gives none, and the guideline PDF is OCR text with errors. `benefit_text` says only that a scholarship is paid into an Aadhaar-linked account. Find a clean official source for the amount, or leave it as it is.
4. **Old AICTE "no other source" clause.** Pragati guideline 11(6) and Saksham 8(5) say a student must receive no other scholarship, stipend or salary. I left them out because the NSP announcement says "Students may apply for one merit-based scholarship scheme and one or more welfare-based scholarship schemes from AY 2026–27". The AICTE corrigendum of 18.08.2026 was not readable, so the NSP announcement stands in as the source (a pathway step on each Pragati row). Read the corrigendum and confirm.
5. **Local status (AP EAPCET and ECET).** The definition is in an image in the booklet (EAPCET Annexure III), so I could not read it. The condition (`cond_eapcet_local`, `cond_ecet_local`) is a yes or no question using the booklet's own wording. A student who does not know answers "I don't know" and gets Need info. Read the annexure and reword the question if a plain rule can be written.
6. **Two-children rules, read as follows.** Pragati: "Maximum two girls child per family are eligible" is modelled as at most two girls from one family getting or applying (`f_pragati_girls_in_family`). Disabilities schemes: "Not more than two children with disabilities of the same parents..." is modelled as at most two, with twins counted as one because of the twin sentence that follows in the source (`f_disabled_children_in_family`). Confirm both readings.
7. **Nationality** is a quoted pathway step, not a condition, on AP EAPCET, AP ECET and the two disabilities schemes (the only sources that state it).
8. **Not modelled:** DEPD Aadhaar biometric and UDID requirements, repeat-class rule, school type for Pre-matric; CSSS reservation; EAPCET diploma and B.Sc routes; the NMMSS school year.
9. **Held:** Swanath is in `data/drafts/held/swanath/` and is not part of the batches (reason in `REASON.txt`).
10. **Spacing-insensitive quotes.** PDF text extraction drops or adds spaces, so these matched only with spacing ignored (ADR-0025). Compare each with the source by eye. Their `match` field is `spacing_insensitive` in `data/drafts/verification.json`:

- `data/drafts/batch1/opportunities.csv` line 2, `opp_pragati_diploma`, column `source_quote`
- `data/drafts/batch1/opportunities.csv` line 3, `opp_pragati_degree`, column `source_quote`
- `data/drafts/batch1/conditions.csv` line 13, `cond_pragati_degree_gap`, column `source_quote`
- `data/drafts/batch1/conditions.csv` line 18, `cond_eapcet_stage`, column `source_quote`
- `data/drafts/batch1/documents.csv` line 3, `doc_class10_marksheet`, column `source_quote`
- `data/drafts/batch1/pathway_steps.csv` line 10, `step_pragati_degree_4`, column `source_quote`
- `data/drafts/batch1/pathway_steps.csv` line 18, `step_eapcet_3`, column `source_quote`
- `data/drafts/batch2/opportunities.csv` line 5, `opp_post_matric_disability`, column `official_text`
- `data/drafts/batch2/opportunities.csv` line 6, `opp_nmmss`, column `source_quote`
- `data/drafts/batch2/opportunities.csv` line 6, `opp_nmmss`, column `official_text`
- `data/drafts/batch2/conditions.csv` line 24, `cond_nmmss_school`, column `source_quote`
- `data/drafts/batch2/conditions.csv` line 30, `cond_ecet_stage`, column `source_quote`
- `data/drafts/batch2/pathway_steps.csv` line 8, `step_saksham_degree_3`, column `source_quote`
- `data/drafts/batch2/pathway_steps.csv` line 16, `step_nmmss_1`, column `source_quote`
- `data/drafts/batch2/pathway_steps.csv` line 19, `step_ecet_1`, column `source_quote`
