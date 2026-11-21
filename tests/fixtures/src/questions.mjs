// The question bank of the main fixture pack (CONTRACTS §2.2.7, §7.3 "Interview").
// Tier 1 is non-sensitive, tier 2 is the one interest question, tier 3 is sensitive.

function question(slug, field_id, value_type, tier, sensitive_class, priority, prompt_en, options = [], dependsOn = null) {
  const question_id = `q_fixture_${slug}`;
  return {
    question_id,
    field_id,
    value_type,
    tier,
    sensitive_class,
    prompt_key: `prompt.${question_id}`,
    prompt_en,
    depends_on_field: dependsOn?.field ?? null,
    depends_on_values: dependsOn?.values ?? null,
    priority,
    picture_id: `pic_fixture_${slug}`,
    options: options.map((option, index) => {
      const option_id = `opt_fixture_${slug}_${option.slug}`;
      return {
        option_id,
        option_order: index + 1,
        label_key: `option.${option_id}`,
        label_en: option.label,
        picture_id: `pic_fixture_${slug}_${option.slug}`,
        value: option.value ?? null,
        range_min: option.min ?? null,
        range_max: option.max ?? null,
        interest_tags: option.tags ?? [],
      };
    }),
  };
}

const YES_NO = [
  { slug: 'yes', label: 'Yes', value: true },
  { slug: 'no', label: 'No', value: false },
];

const STAGES = [
  ['class_9', 'Class 9'],
  ['class_10', 'Class 10'],
  ['class_11', 'Class 11'],
  ['class_12', 'Class 12'],
  ['iti', 'ITI'],
  ['polytechnic', 'Polytechnic'],
  ['degree', 'Degree'],
  ['not_studying', 'Not studying now'],
].map(([value, label]) => ({ slug: value, label, value }));

const GROUPS = [
  { slug: 'group_x', label: 'FIXTURE group X', value: 'fixture_group_x' },
  { slug: 'group_y', label: 'FIXTURE group Y', value: 'fixture_group_y' },
  { slug: 'group_z', label: 'FIXTURE group Z', value: 'fixture_group_z' },
];

export const QUESTIONS = [
  question('stage', 'f_education_stage', 'enum', 1, 'none', 1, 'What are you studying now?', STAGES),
  question('birth_month', 'f_birth_month', 'month', 1, 'none', 2, 'In which month and year were you born?'),
  question('gender', 'f_gender', 'enum', 1, 'none', 3, 'Are you a girl or a boy?', [
    { slug: 'female', label: 'Girl', value: 'female' },
    { slug: 'male', label: 'Boy', value: 'male' },
    { slug: 'other', label: 'Other', value: 'other' },
  ]),
  question('can_relocate', 'f_can_relocate', 'boolean', 1, 'none', 4, 'Can you move to another town?', YES_NO),
  question('marks', 'f_fixture_marks', 'number_range', 1, 'none', 5, 'What marks did you get last year?', [
    { slug: 'low', label: 'FIXTURE marks band one', min: 0, max: 39 },
    { slug: 'mid', label: 'FIXTURE marks band two', min: 40, max: 59 },
    { slug: 'good', label: 'FIXTURE marks band three', min: 60, max: 79 },
    { slug: 'top', label: 'FIXTURE marks band four', min: 80, max: 100 },
  ]),
  question('skills', 'f_fixture_skills', 'multi_enum', 1, 'none', 6, 'Which of these have you tried?', [
    { slug: 'wiring', label: 'Wiring', value: 'wiring' },
    { slug: 'welding', label: 'Welding', value: 'welding' },
    { slug: 'typing', label: 'Typing', value: 'typing' },
  ]),
  question('has_bank', 'f_fixture_has_bank', 'boolean', 1, 'none', 7, 'Do you have a bank account?', YES_NO),
  question('exam_passed', 'f_fixture_exam_passed', 'boolean', 1, 'none', 8, 'Have you passed the fixture exam?', YES_NO),
  question('hostel', 'f_fixture_hostel', 'boolean', 1, 'none', 9, 'Do you need a hostel?', YES_NO),
  question('works', 'f_fixture_works', 'boolean', 1, 'none', 10, 'Do you work part time?', YES_NO),
  // A follow-up: it may be asked only after f_fixture_works is answered true (INT-3).
  question(
    'work_hours',
    'f_fixture_work_hours',
    'number_range',
    1,
    'none',
    11,
    'How many hours do you work each week?',
    [
      { slug: 'few', label: 'FIXTURE hours band one', min: 0, max: 20 },
      { slug: 'many', label: 'FIXTURE hours band two', min: 21 },
    ],
    { field: 'f_fixture_works', values: ['true'] },
  ),
  // No condition uses this field, so it can never change a result and must never be asked (INT-2).
  question('never_asked', 'f_fixture_unused', 'boolean', 1, 'none', 12, 'FIXTURE question that must never be asked.', YES_NO),

  question('interest', 'f_fixture_interest', 'multi_enum', 2, 'none', 20, 'Which kind of work do you like?', [
    { slug: 'wiring', label: 'Wiring', value: 'wiring', tags: ['Electrician'] },
    { slug: 'machines', label: 'Machines', value: 'machines', tags: ['Fitter'] },
    { slug: 'computers', label: 'Computers', value: 'computers', tags: ['Computer Operator'] },
  ]),

  question('income', 'f_fixture_income', 'number_range', 3, 'income', 30, 'Which band is your family income in?', [
    { slug: 'low', label: 'FIXTURE income band one', min: 0, max: 149 },
    { slug: 'straddle', label: 'FIXTURE income band two', min: 150, max: 250 },
    { slug: 'high', label: 'FIXTURE income band three', min: 251 },
  ]),
  question('category', 'f_fixture_category', 'enum', 3, 'caste', 31, 'Which category group are you in?', GROUPS),
  question('disability', 'f_fixture_disability', 'boolean', 3, 'disability', 32, 'Do you have a disability?', YES_NO),
  question('minority', 'f_fixture_minority', 'enum', 3, 'religion_minority', 33, 'Which community are you from?', [
    { slug: 'community_x', label: 'FIXTURE community X', value: 'fixture_community_x' },
    { slug: 'community_y', label: 'FIXTURE community Y', value: 'fixture_community_y' },
  ]),
  question('doc_marksheet', 'doc_fixture_marksheet', 'document', 3, 'documents_held', 34, 'Do you have your mark sheet?', [
    { slug: 'have', label: 'I have it', value: true },
    { slug: 'missing', label: 'I do not have it', value: false },
  ]),
  // A tier 3 question that no opportunity needs: it must never be asked (INT-6).
  question(
    'sensitive_unneeded',
    'f_fixture_unused_sensitive',
    'enum',
    3,
    'caste',
    35,
    'FIXTURE sensitive question that no opportunity needs.',
    GROUPS,
  ),
];

// The second district's bank (ADR-0042). two_year decides most opportunities, so it is always asked first; the
// others are used by two opportunities each (gender: C, K; disability and the UDID card: D, E). Tier 3 comes last.
export const SECOND_DISTRICT_QUESTIONS = [
  question('two_year', 'f_fixture_two_year', 'boolean', 1, 'none', 1, 'Are you in your final year?', YES_NO),
  question('two_gender', 'f_gender', 'enum', 1, 'none', 2, 'Are you a girl or a boy?', [
    { slug: 'female', label: 'Girl', value: 'female' },
    { slug: 'male', label: 'Boy', value: 'male' },
    { slug: 'other', label: 'Other', value: 'other' },
  ]),
  // The sign-up screen (AUTH-2) reads its "Class or stage" choices from the pack's f_education_stage question, so a district
  // pack needs one. No condition uses the field here, so the interview never asks it (INT-2); sign-up answers it.
  question('two_stage', 'f_education_stage', 'enum', 1, 'none', 3, 'What are you studying now?', STAGES),
  question('two_disability', 'f_fixture_disability', 'boolean', 3, 'disability', 32, 'Do you have a disability?', YES_NO),
  question('two_doc_udid', 'doc_udid_card', 'document', 3, 'documents_held', 34, 'Do you have your UDID card?', [
    { slug: 'have', label: 'I have it', value: true },
    { slug: 'missing', label: 'I do not have it', value: false },
  ]),
];
