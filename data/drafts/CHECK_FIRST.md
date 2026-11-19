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
9. **Swanath** returned in `batch3` (ADR-0031): its category question is tier 3 with sensitive class `family_circumstance`. Two documents were added whose source lines list them for the orphan and martyred routes (death certificate, Shaheed certificate), both `reveals_sensitive = family_circumstance`, `required = no`. Its question priority is 35 so it sorts after the other tier 3 questions. Nothing else in its rules changed.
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

## Batch 3 (Fri 20 Nov)

11. **AP ECET documents** (`batch3/documents.csv`, `opp_ap_ecet`). All come from section 7.0 of the ECET booklet, which lists what the online form asks for. The booklet never says which are optional, so the caste certificate is `required = no` because the fee line also names OC candidates (who have none). Check: (a) the **ration card** is marked `income` as a precaution (the card type can show income); change it to `none` if you think that is too strict; (b) the caste certificate is marked `caste`, the income certificate `income`; (c) `doc_aadhaar` and `doc_class10_hall_ticket` are reused from EAPCET because the sources name the same document from the same issuer. `doc_diploma_hall_ticket` is new because the exam is a different one (diploma or degree).
12. **Apprenticeship (`opp_apprenticeship`).** The only official apprentice-facing text I could read is the DGT's FAQ on the Apprentices Act (hosted at `rdsdedelhincr.dgt.gov.in`). It looks about six years old (it says "As on 18th May 2020"). Check that: the **stipend table** (Q43, from the 2019 rules) is still the current one; the age and fifth-class rule (Q18, Q29); and that the portal is now `apprenticeshipindia.org` (the FAQ's own words) and not only `.gov.in`.
13. **Apprenticeship timing is `rolling`.** No official sentence says the portal is open all year, only that a candidate "may access the apprenticeship portal and register". No dates are announced. If you read this differently, change it to `listed_open` only after seeing a live listing.

    **BLOCKING (reviewer, p7-batch3-data.md):** `rolling` has no supporting quote and the row cannot enter `data/sheets/` until Kaustav decides: (a) a human sees apprenticeships listed as open on the live portal and records it (`listed_open`, with `date_checked` and a quote of the listing; recommended), (b) hold `opp_apprenticeship` out of the release, or (c) keep `rolling` with his written sign-off. Omitting the timing row fails the build (CONTRACTS 2.3). The timing row is unchanged.
14. **Apprenticeship rules not modelled:** 18 as the age limit for hazardous industries, the physical-fitness standard, the trade's own educational qualification, and the fifth-class pass (all students in the app have passed Class 5). The one condition is age 14 or more. `needs_relocation` is `no`, because no source says an apprentice must move.
15. **No ITI seat opportunity.** The AP ITI admissions portal (`itiadmissions.ap.gov.in/iti`) shows the Phase 7 window (13-10-2026 to 15-10-2026) and the two registration steps, but no official page I could read states who is eligible, and the application page says "Date has Expired". A row with no eligibility rule would tell every student "eligible", so none was drafted.
16. **Swanath guideline date.** The guideline (`AICTE_3039_G.pdf`) is dated May 2025. The 2026 window comes from the NSP listing. A human must confirm on NSP that the 2025 guideline rules (four categories, Rs 8 lakh income, no other scholarship) still apply in 2026.
17. **Batch 3 review fixes applied (Fri 20 Nov).** Swanath category quote now covers (iv); option 4 label states the above-80-per-cent disability rule; ECET income certificate and ration card are `required = no`; apprenticeship `benefit_text` now gives only the Class 10 and Class 12 minimums (Rs 6,000, Rs 7,000), both read in the FAQ PDF Q43.
