// Hand-worked tables for the phase C and D specs (rows 53 to 58). Pure data, with no Playwright import, so the vitest test
// tests/acceptance/fixture-pack-cd.test.ts can check them against the fixture pack's own flags.

// ---------------------------------------------------------------------------------------------------------------
// Hand-worked tables. Statuses come from the personas (tests/fixtures/src/personas.mjs, checked by the oracle in
// tests/acceptance/fixture-pack.test.ts); the sets below are worked by hand from the opportunity conditions, flags
// and windows in tests/fixtures/src/opportunities.mjs, never read from the app.
// ---------------------------------------------------------------------------------------------------------------

/** Gita and Ira: shown = every opportunity but B and K, which are Not eligible and sit behind "See all". */
export const GIRL_SHOWN = ['two_a', 'two_c', 'two_d', 'two_e', 'two_f', 'two_g', 'two_h', 'two_i', 'two_j'];
export const GIRL_SEE_ALL = ['two_b', 'two_k'];
export const GIRL_STATUS: Record<string, string> = {
  two_a: 'eligible', two_b: 'not_eligible', two_c: 'eligible', two_d: 'near', two_e: 'near', two_f: 'eligible',
  two_g: 'eligible', two_h: 'eligible', two_i: 'eligible', two_j: 'eligible', two_k: 'not_eligible',
};

/** Tab -> opportunities of that type (a Not eligible one counts in the pack but not in the shown counts). */
export const TAB_TYPES: { name: RegExp; key: string; members: string[] }[] = [
  { name: /^for you/i, key: 'ui.cat_for_you', members: ['two_a', 'two_b', 'two_c', 'two_d', 'two_e', 'two_f', 'two_g', 'two_h', 'two_i', 'two_j', 'two_k'] },
  { name: /^scholarships/i, key: 'ui.cat_scholarships', members: ['two_a', 'two_c', 'two_d', 'two_k'] },
  { name: /^govt exams/i, key: 'ui.cat_exams', members: ['two_f'] },
  { name: /^admissions/i, key: 'ui.cat_admissions', members: ['two_e', 'two_g'] },
  { name: /^free courses/i, key: 'ui.cat_courses', members: [] },
  { name: /^certifications/i, key: 'ui.cat_certifications', members: [] },
  { name: /^apprenticeships/i, key: 'ui.cat_apprenticeships', members: ['two_b', 'two_h', 'two_j'] },
  { name: /^internships/i, key: 'ui.cat_internships', members: ['two_i'] },
];

/** The counts by status the girl personas see on each tab: eligible, near, need info (Not eligible is not counted). */
export const GIRL_TAB_COUNTS: Record<string, [number, number, number]> = {
  'ui.cat_for_you': [7, 2, 0],
  'ui.cat_scholarships': [2, 1, 0], // A, C eligible; D near; K is Not eligible
  'ui.cat_exams': [1, 0, 0], // F
  'ui.cat_admissions': [1, 1, 0], // G eligible; E near
  'ui.cat_courses': [0, 0, 0],
  'ui.cat_certifications': [0, 0, 0],
  'ui.cat_apprenticeships': [2, 0, 0], // H, J eligible; B is Not eligible
  'ui.cat_internships': [1, 0, 0], // I
};

/**
 * Filter results for the girl personas, over the nine shown opportunities. Timing (D = 23 Nov 2026): rolling A and J;
 * open now C, D, F, G; closing soon H (7 days); opens later E (60 days) and I (10 days).
 * "Open now" is asserted only where the contract is unambiguous: C, D, F, G are in, E and I are out (rolling A and J,
 * and closing-soon H, are left unasserted because FEATURES_V3 does not say whether they count as open).
 */
export const FILTER_SETS = {
  openNowIn: ['two_c', 'two_d', 'two_f', 'two_g'],
  openNowOut: ['two_e', 'two_i'],
  closing14: ['two_h'], // closes within 14 days: only H (7 days). A, J roll; the rest close in 30 days or more
  prepareNow: ['two_e', 'two_i'], // eligible or near, and opens later
  girlsOnly: ['two_c'], // K is boys only
  pwd: ['two_d', 'two_e'],
  noExam: ['two_a', 'two_c', 'two_d', 'two_e', 'two_h', 'two_i', 'two_j'], // F is an entrance exam, G's fix is an exam
  science: ['two_a', 'two_c', 'two_d', 'two_e', 'two_f', 'two_h', 'two_j'], // streams: F science; G technical; I commerce
  technical: ['two_a', 'two_c', 'two_d', 'two_e', 'two_g', 'two_h', 'two_j'],
  commerce: ['two_a', 'two_c', 'two_d', 'two_e', 'two_h', 'two_i', 'two_j'],
  /** Region set to the other district: national I stays; state J (another state) and every district one go. */
  otherRegion: ['two_i'],
} as const;
