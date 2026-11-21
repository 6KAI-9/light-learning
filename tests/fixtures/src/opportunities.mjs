// The main fixture pack's opportunities, CONTRACTS §7.2 rows A to O, plus P, Q and R for the §7.3
// timing cases the table leaves out (D+15 is not closing soon; several windows at one step).
// D is the demo date. Every name, rule, quote and date here is fake.
import { DISTRICT_ONE, DISTRICT_TWO, day, source } from './common.mjs';

const OPEN = (opens, closes) => ({ kind: 'announced_window', opens, closes });
const LAST = (opens, closes) => ({ kind: 'last_cycle', opens, closes });
const ROLLING = { kind: 'rolling', opens: null, closes: null };
const LISTED = { kind: 'listed_open', opens: null, closes: null };

const c = (slug, field, type, operator, value, fix, extra = {}) => ({
  slug,
  field,
  type,
  operator,
  value,
  fix,
  ...extra,
});

const STAGE_11_UP = ['class_11', 'class_12', 'degree'];
const STAGE_SCHOOL = ['class_10', 'class_11', 'class_12', 'iti'];
const WITH_ID = ['doc_fixture_id'];

/** Conditions in `groups`: one inner list per group. A list of two is an OR group. */
export const SPECS = [
  {
    letter: 'a', title: 'Scholarship A', type: 'scholarship', stages: ['class_11_12', 'degree'],
    groups: [
      ['stage', [c('stage', 'f_education_stage', 'choice', 'in', STAGE_11_UP, 'cannot_change')]],
      ['marks', [c('marks', 'f_fixture_marks', 'number', 'gte', 60, 'exam', { step: 'Pass the fixture marks exam.' })]],
    ],
    timing: [OPEN(-10, 30)], docs: [...WITH_ID, 'doc_fixture_photo'], link: true,
  },
  {
    letter: 'b', title: 'Scholarship B', type: 'scholarship', stages: ['class_9_10', 'class_11_12', 'iti_polytechnic'],
    trade: ['Computer Operator'],
    groups: [
      ['stage', [c('stage', 'f_education_stage', 'choice', 'in', STAGE_SCHOOL, 'cannot_change')]],
      ['doc', [c('doc', 'doc_fixture_marksheet', 'document', 'has_document', null, 'document', { step: 'Get your mark sheet from your school office.' })]],
    ],
    timing: [OPEN(-10, 14)], docs: [...WITH_ID, 'doc_fixture_marksheet'],
  },
  {
    letter: 'c', title: 'Entrance Exam C', type: 'entrance_exam', stages: ['class_11_12'], trade: ['Fitter'],
    benefit: 'none', scope: 'state',
    groups: [
      ['bank', [c('bank', 'f_fixture_has_bank', 'flag', 'is_true', null, 'action', { step: 'Open a bank account at your nearest branch.' })]],
      ['exam', [c('exam', 'f_fixture_exam_passed', 'flag', 'is_true', null, 'exam', { step: 'Pass the fixture entrance exam.' })]],
    ],
    timing: [ROLLING], docs: WITH_ID,
  },
  {
    letter: 'd', title: 'Apprenticeship D', type: 'apprenticeship', stages: ['iti_polytechnic'],
    groups: [
      ['age', [c('age', 'f_birth_month', 'age', 'age_gte', 18, 'wait', { step: 'You can apply when you turn old enough, in {months} months.', spokenWithoutNumbers: 'You can apply when you turn old enough.' })]],
    ],
    timing: [OPEN(30, 60)], docs: WITH_ID,
  },
  {
    letter: 'e', title: 'ITI Seat E', type: 'iti_seat', stages: ['iti_polytechnic'],
    groups: [
      ['bank', [c('bank', 'f_fixture_has_bank', 'flag', 'is_true', null, 'action', { step: 'Open a bank account at your nearest branch.' })]],
      ['exam', [c('exam', 'f_fixture_exam_passed', 'flag', 'is_true', null, 'exam', { step: 'Pass the fixture entrance exam.' })]],
      ['doc', [c('doc', 'doc_fixture_marksheet', 'document', 'has_document', null, 'document', { step: 'Get your mark sheet from your school office.' })]],
    ],
    timing: [LAST(-300, -270)], docs: [...WITH_ID, 'doc_fixture_marksheet'],
  },
  {
    letter: 'f', title: 'Polytechnic Seat F', type: 'polytechnic_seat', stages: ['iti_polytechnic'], scope: 'national',
    groups: [
      ['gender', [c('gender', 'f_gender', 'choice', 'eq', 'male', 'cannot_change')]],
      ['hostel', [c('hostel', 'f_fixture_hostel', 'flag', 'is_true', null, 'action', { step: 'Ask the fixture office about a hostel place.' })]],
    ],
    timing: [OPEN(-60, -30)], docs: WITH_ID,
  },
  {
    letter: 'g', title: 'Internship G', type: 'internship', stages: ['degree'],
    groups: [
      ['works', [c('works', 'f_fixture_works', 'flag', 'is_true', null, 'action', { step: 'Find part-time work near your home.' })]],
      ['hours', [c('hours', 'f_fixture_work_hours', 'number', 'lte', 20, 'action', { step: 'Reduce your weekly work hours.' })]],
    ],
    timing: [LISTED], docs: WITH_ID,
  },
  {
    letter: 'h', title: 'Scholarship H', type: 'scholarship', stages: ['class_11_12'],
    groups: [['income', [c('income', 'f_fixture_income', 'number', 'lte', 200, 'cannot_change')]]],
    timing: [OPEN(30, 60), LAST(-340, -310)], docs: WITH_ID,
  },
  {
    letter: 'i', title: 'Scholarship I', type: 'scholarship', stages: ['class_11_12'],
    groups: [['category', [c('category', 'f_fixture_category', 'choice', 'in', ['fixture_group_x', 'fixture_group_y'], 'cannot_change')]]],
    timing: [LAST(-320, null)], docs: WITH_ID,
  },
  {
    letter: 'j', title: 'Scholarship J', type: 'scholarship', stages: ['degree'],
    groups: [['disability', [c('disability', 'f_fixture_disability', 'flag', 'is_true', null, 'cannot_change')]]],
    timing: [ROLLING], docs: WITH_ID,
  },
  {
    letter: 'k', title: 'Scholarship K', type: 'scholarship', stages: ['degree'],
    groups: [['minority', [c('minority', 'f_fixture_minority', 'choice', 'eq', 'fixture_community_y', 'cannot_change')]]],
    timing: [OPEN(-1, 40)], docs: WITH_ID,
  },
  {
    letter: 'l', title: 'Scholarship L', type: 'scholarship', stages: ['class_11_12', 'degree'],
    groups: [['stage', [c('stage', 'f_education_stage', 'choice', 'in', ['class_12', 'degree'], 'cannot_change')]]],
    timing: [OPEN(0, 0)], docs: [...WITH_ID, 'doc_fixture_income_certificate'],
  },
  {
    letter: 'm', title: 'Apprenticeship M', type: 'apprenticeship', stages: ['class_9_10', 'class_11_12', 'iti_polytechnic', 'degree'],
    relocation: true, trade: ['Electrician', 'Fitter'],
    groups: [['stage', [c('stage', 'f_education_stage', 'choice', 'neq', 'not_studying', 'cannot_change')]]],
    timing: [ROLLING], docs: WITH_ID,
  },
  {
    letter: 'n', title: 'Scholarship N', type: 'scholarship', stages: ['class_11_12'], officialName: 'FIXTURE आधिकारिक छात्रवृत्ति',
    groups: [
      ['route', [
        c('gender', 'f_gender', 'choice', 'eq', 'male', 'cannot_change'),
        c('skills', 'f_fixture_skills', 'multi_choice', 'contains_any', ['wiring', 'welding'], 'action', { step: 'Join a short wiring or welding class.', quoteLanguage: 'hi' }),
      ]],
    ],
    timing: [OPEN(null, 40)], docs: WITH_ID,
  },
  {
    letter: 'o', title: 'Scholarship O', type: 'scholarship', stages: ['class_11_12'],
    groups: [
      ['route', [
        c('gender', 'f_gender', 'choice', 'eq', 'male', 'cannot_change'),
        c('bank', 'f_fixture_has_bank', 'flag', 'is_true', null, 'action', { step: 'Open a bank account at your nearest branch.' }),
      ]],
    ],
    timing: [OPEN(-5, null)], docs: WITH_ID,
  },
  {
    letter: 'p', title: 'Scholarship P', type: 'scholarship', stages: ['class_11_12'], trade: ['Electrician'],
    groups: [['marks', [c('marks', 'f_fixture_marks', 'number', 'between', 40, 'exam', { value2: 79, step: 'Sit the fixture marks exam again.' })]]],
    timing: [OPEN(-1, 15)], docs: WITH_ID,
  },
  {
    letter: 'q', title: 'Scholarship Q', type: 'scholarship', stages: ['class_11_12'],
    groups: [['skills', [c('skills', 'f_fixture_skills', 'multi_choice', 'contains_none', ['welding'], 'action', { step: 'Finish your welding course first.' })]]],
    timing: [OPEN(20, 25), OPEN(10, 12)], docs: WITH_ID,
  },
  {
    letter: 'r', title: 'Scholarship R', type: 'scholarship', stages: ['class_11_12'], trade: ['Electrician'],
    groups: [['age', [c('age', 'f_birth_month', 'age', 'age_lte', 25, 'cannot_change')]]],
    timing: [OPEN(-5, 10), OPEN(-3, 5)], docs: WITH_ID,
  },
];

/**
 * The second district is the discovery world of phases C and D (rows 53 to 58; ADR-0042). Its two original
 * opportunities (two_a, two_b) are unchanged. Everything added hangs on four answers: whether the student is in
 * the final year (tier 1), gender (tier 1), disability and the UDID card (tier 3). So the interview stays short
 * and the main district's hand-worked walk, ranking and counts are untouched.
 * Types: scholarship (a, c, d, k), entrance_exam (f), iti_seat and polytechnic_seat (e, g), apprenticeship (b, h, j),
 * internship (i). No free_course and no certification: those two tabs must say "Nothing verified here yet".
 */
export const SECOND_DISTRICT_SPECS = [
  {
    letter: 'two_a', title: 'Second District Scholarship', type: 'scholarship', stages: ['class_11_12'],
    district: DISTRICT_TWO,
    groups: [['year', [c('year', 'f_fixture_two_year', 'flag', 'is_true', null, 'action', { step: 'Finish your current year first.' })]]],
    timing: [ROLLING], docs: ['doc_fixture_id'],
  },
  {
    letter: 'two_b', title: 'Second District Apprenticeship', type: 'apprenticeship', stages: ['iti_polytechnic'],
    district: DISTRICT_TWO,
    groups: [['year', [c('year', 'f_fixture_two_year', 'flag', 'is_false', null, 'cannot_change')]]],
    timing: [LISTED], docs: ['doc_fixture_id'],
  },
  {
    // Girls only: the one condition lets only the female answer through (build flag girls_only).
    letter: 'two_c', title: 'Girls Scholarship C', type: 'scholarship', stages: ['class_9_10', 'class_11_12'],
    district: DISTRICT_TWO,
    groups: [['gender', [c('gender', 'f_gender', 'choice', 'eq', 'female', 'cannot_change')]]],
    timing: [OPEN(-2, 40)], docs: ['doc_fixture_id'],
  },
  {
    // PwD (pwd_relevant): tests the disability answer, and needs the UDID card, which the checklist then lists.
    letter: 'two_d', title: 'PwD Scholarship D', type: 'scholarship', stages: ['class_11_12', 'degree'],
    district: DISTRICT_TWO, pwd: true,
    groups: [
      ['disability', [c('disability', 'f_fixture_disability', 'flag', 'is_true', null, 'cannot_change')]],
      ['udid', [c('udid', 'doc_udid_card', 'document', 'has_document', null, 'document', { step: 'Get your UDID card from the fixture disability portal.' })]],
    ],
    timing: [OPEN(-40, 30)], docs: ['doc_fixture_id', 'doc_udid_card'],
  },
  {
    // PwD seat that opens far in the future: near or eligible plus opens_later is a Prepare now item.
    letter: 'two_e', title: 'PwD Seat E', type: 'iti_seat', stages: ['iti_polytechnic'],
    district: DISTRICT_TWO, pwd: true,
    groups: [
      ['disability', [c('disability', 'f_fixture_disability', 'flag', 'is_true', null, 'cannot_change')]],
      ['udid', [c('udid', 'doc_udid_card', 'document', 'has_document', null, 'document', { step: 'Get your UDID card from the fixture disability portal.' })]],
    ],
    timing: [OPEN(60, 90)], docs: ['doc_fixture_id', 'doc_udid_card', 'doc_disability_certificate'],
  },
  {
    letter: 'two_f', title: 'Exam F', type: 'entrance_exam', stages: ['class_11_12'], benefit: 'none',
    district: DISTRICT_TWO, streams: ['science'],
    explanation: 'FIXTURE explanation: a written test for science students.',
    groups: [['year', [c('year', 'f_fixture_two_year', 'flag', 'is_true', null, 'cannot_change')]]],
    timing: [OPEN(-30, 40)], docs: ['doc_fixture_id'],
  },
  {
    letter: 'two_g', title: 'Polytechnic Seat G', type: 'polytechnic_seat', stages: ['iti_polytechnic'],
    district: DISTRICT_TWO, streams: ['technical'],
    explanation: 'FIXTURE explanation: a diploma seat in a technical college.',
    groups: [['year', [c('year', 'f_fixture_two_year', 'flag', 'is_true', null, 'exam', { step: 'Pass the fixture entrance test.' })]]],
    timing: [OPEN(-30, 60)], docs: ['doc_fixture_id'],
  },
  {
    letter: 'two_h', title: 'Apprenticeship H', type: 'apprenticeship', stages: ['iti_polytechnic'],
    district: DISTRICT_TWO,
    groups: [['year', [c('year', 'f_fixture_two_year', 'flag', 'is_true', null, 'action', { step: 'Finish your current year first.' })]]],
    timing: [OPEN(-20, 7)], docs: ['doc_fixture_id'],
  },
  {
    letter: 'two_i', title: 'Internship I', type: 'internship', stages: ['degree'], scope: 'national',
    streams: ['commerce'], district: DISTRICT_TWO,
    groups: [['year', [c('year', 'f_fixture_two_year', 'flag', 'is_true', null, 'action', { step: 'Finish your current year first.' })]]],
    timing: [OPEN(10, 40)], docs: ['doc_fixture_id'],
  },
  {
    letter: 'two_j', title: 'State Apprenticeship J', type: 'apprenticeship', stages: ['class_9_10', 'class_11_12'], scope: 'state',
    state: 'fixture_state_two', district: DISTRICT_TWO,
    groups: [['year', [c('year', 'f_fixture_two_year', 'flag', 'is_true', null, 'action', { step: 'Finish your current year first.' })]]],
    timing: [ROLLING], docs: ['doc_fixture_id'],
  },
  {
    // Boys only, and closing soon: a girl is not eligible, so no alert may mention it.
    letter: 'two_k', title: 'Boys Scholarship K', type: 'scholarship', stages: ['class_11_12'],
    district: DISTRICT_TWO,
    groups: [['gender', [c('gender', 'f_gender', 'choice', 'eq', 'male', 'cannot_change')]]],
    timing: [OPEN(-5, 5)], docs: ['doc_fixture_id'],
  },
];

/** Explanations that differ from the generic fixture sentence, so a search can tell two opportunities apart (DISC-2). */
export const EXPLANATIONS = Object.fromEntries(
  SECOND_DISTRICT_SPECS.filter((spec) => spec.explanation).map((spec) => [`opp_fixture_${spec.letter}`, spec.explanation]),
);

export const DOCUMENTS = {
  doc_fixture_id: { name_en: 'FIXTURE identity card', where_to_get_en: 'Ask at the fixture identity office.', required: true, reveals_sensitive: 'none' },
  doc_fixture_photo: { name_en: 'FIXTURE photograph', where_to_get_en: 'Get it from the fixture photo shop.', required: false, reveals_sensitive: 'none' },
  doc_fixture_marksheet: { name_en: 'FIXTURE mark sheet', where_to_get_en: 'Ask at your school office.', required: true, reveals_sensitive: 'none' },
  doc_fixture_income_certificate: { name_en: 'FIXTURE income certificate', where_to_get_en: 'Ask at the fixture revenue office.', required: true, reveals_sensitive: 'income' },
  // DISC-3 (ADR-0042): both reveal a disability, so a pathway that lists one is sensitive.
  doc_udid_card: { name_en: 'FIXTURE UDID card', where_to_get_en: 'Apply for it on the fixture disability portal.', required: true, reveals_sensitive: 'disability' },
  doc_disability_certificate: { name_en: 'FIXTURE disability certificate', where_to_get_en: 'Ask at the fixture medical board.', required: false, reveals_sensitive: 'disability' },
};

const SENSITIVE_CLASSES = new Set(['caste', 'income', 'disability', 'religion_minority']);

/** CONTRACTS §3.2 build-set flag: one condition group whose every alternative lets only the female answer through. */
function girlsOnly(conditions) {
  const groups = new Map();
  for (const condition of conditions) groups.set(condition.group_id, [...(groups.get(condition.group_id) ?? []), condition]);
  return [...groups.values()].some((alternatives) =>
    alternatives.every((condition) => condition.field_id === 'f_gender' && condition.operator === 'eq' && condition.value === 'female'),
  );
}

/** CONTRACTS §3.2 build-set flag: an entrance exam, or any condition whose fix is an exam. */
const examNeeded = (type, conditions) => type === 'entrance_exam' || conditions.some((condition) => condition.fix_type === 'exam');

function buildCondition(id, groupSlug, item) {
  const condition_id = `cond_fixture_${id}_${item.slug}`;
  return {
    condition_id,
    group_id: `grp_fixture_${id}_${groupSlug}`,
    field_id: item.field,
    condition_type: item.type,
    operator: item.operator,
    value: item.value ?? null,
    value_2: item.value2 ?? null,
    as_of_date: null,
    fix_type: item.fix,
    fix_step_en: item.step ?? null,
    spoken_without_numbers_en: item.spokenWithoutNumbers ?? null,
    step_key: item.fix === 'cannot_change' ? null : `cond.${condition_id}.step`,
    source: source(condition_id, item.quoteLanguage ?? 'en'),
  };
}

/** Sensitive flag, the DAT-2 rule from CONTRACTS §3.2, in the order the classes first appear. */
function sensitiveReasons(conditions, documents, classByField) {
  const reasons = [];
  const add = (value) => {
    if (SENSITIVE_CLASSES.has(value) && !reasons.includes(value)) reasons.push(value);
  };
  for (const condition of conditions) add(classByField.get(condition.field_id));
  for (const document of documents) add(document.reveals_sensitive);
  return reasons;
}

export function buildOpportunity(spec, questions) {
  const classByField = new Map(questions.map((q) => [q.field_id, q.sensitive_class]));
  const id = spec.letter;
  const opportunity_id = `opp_fixture_${id}`;
  const conditions = spec.groups.flatMap(([groupSlug, items]) =>
    items.map((item) => buildCondition(id, groupSlug, item)),
  );
  const documents = spec.docs.map((document_id) => ({
    document_id,
    ...DOCUMENTS[document_id],
    name_key: `doc.${document_id}.name`,
    where_key: `doc.${document_id}.where`,
    source: source(`${opportunity_id}/${document_id}`),
  }));
  const pathway_steps = [
    ['prepare', 'Collect your papers before the window opens.'],
    ['apply', 'Hand in the fixture form at the fixture office.'],
    ['after_apply', 'Keep your fixture receipt safe.'],
  ].map(([step_phase, text_en], index) => {
    const step_id = `step_fixture_${id}_${step_phase}`;
    return {
      step_id,
      step_order: index + 1,
      step_phase,
      text_en,
      text_key: `step.${step_id}.text`,
      source: source(step_id),
    };
  });
  const timing_rows = spec.timing.map((row, index) => {
    const timing_id = `tim_fixture_${id}_${index + 1}`;
    return {
      timing_id,
      timing_kind: row.kind,
      opens_on: row.opens === null ? null : day(row.opens),
      closes_on: row.closes === null ? null : day(row.closes),
      source: source(timing_id),
    };
  });
  const reasons = sensitiveReasons(conditions, documents, classByField);
  const scope = spec.scope ?? 'district';
  const district = spec.district ?? DISTRICT_ONE;
  // A national or state opportunity of a district's pack still carries no district (CONTRACTS §2.2.1).
  return {
    opportunity_id,
    name_en: `FIXTURE ${spec.title}`,
    name_key: `opp.${opportunity_id}.name`,
    name_official: spec.officialName ?? null,
    name_official_language: spec.officialName ? 'hi' : null,
    type: spec.type,
    provider: 'FIXTURE Provider',
    geographic_scope: scope,
    district: scope === 'district' ? district : null,
    state: scope === 'state' ? (spec.state ?? 'fixture_state') : null,
    needs_relocation: spec.relocation ?? false,
    stages: spec.stages,
    benefit_text: spec.benefit ?? 'FIXTURE amount',
    benefit_source_url: spec.benefit === 'none' ? null : `https://fixture.invalid/${opportunity_id}/benefit`,
    benefit_quote: spec.benefit === 'none' ? null : `FIXTURE QUOTE: sample benefit text for ${opportunity_id}.`,
    where_type: 'office',
    where_text_en: 'Go to the fixture office in your block.',
    official_url: `https://fixture.invalid/${opportunity_id}`,
    trade_tags: spec.trade ?? [],
    official_text: `FIXTURE official text for ${opportunity_id}.`,
    // ADR-0042: filter data. The build sets girls_only and exam_needed; the sheet gives streams and pwd_relevant.
    streams: spec.streams ?? [],
    pwd_relevant: spec.pwd ?? false,
    girls_only: girlsOnly(conditions),
    exam_needed: examNeeded(spec.type, conditions),
    source: source(opportunity_id),
    sensitive: reasons.length > 0,
    sensitive_reasons: reasons,
    conditions,
    documents,
    pathway_steps,
    learning_links: spec.link
      ? [
          {
            link_id: `link_fixture_${id}_course`,
            step_id: `step_fixture_${id}_prepare`,
            title_en: 'FIXTURE free course',
            url: `https://fixture.invalid/${opportunity_id}/course`,
            provider: 'FIXTURE Provider',
            source: source(`link_fixture_${id}_course`),
          },
        ]
      : [],
    timing_rows,
    verified_by: ['FX', 'FY'],
    explanation_key: `opp.${opportunity_id}.explanation`,
  };
}
