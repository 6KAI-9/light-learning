// The fixture data sheet as CSV tabs (CONTRACTS §2.2), plus one overlay per §2.3 rule, so that
// tools/build_pack can be tested against a valid sheet and against every way a sheet goes wrong.
import { INITIALS } from './common.mjs';
import { stringsRows } from './language.mjs';
import { FAQ, LINKS } from './portal.mjs';

const EVIDENCE = ['source_url', 'source_quote', 'date_checked', 'checker_1_initials', 'checker_2_initials'];

export const COLUMNS = {
  opportunities: [
    'opportunity_id', 'name_en', 'name_official', 'name_official_language', 'type', 'provider',
    'geographic_scope', 'district', 'state', 'needs_relocation', 'stages', 'benefit_text',
    'benefit_source_url', 'benefit_quote', 'where_type', 'where_text_en', 'official_url',
    'trade_tags', 'official_text', 'streams', 'streams_source_url', 'streams_quote', 'pwd_relevant', ...EVIDENCE,
  ],
  conditions: [
    'condition_id', 'opportunity_id', 'group_id', 'field_id', 'condition_type', 'operator', 'value',
    'value_2', 'as_of_date', 'fix_type', 'fix_step_en', 'quote_language', ...EVIDENCE,
  ],
  documents: ['document_id', 'opportunity_id', 'name_en', 'where_to_get_en', 'required', 'reveals_sensitive', ...EVIDENCE],
  pathway_steps: ['step_id', 'opportunity_id', 'step_order', 'step_phase', 'text_en', ...EVIDENCE],
  timing: ['timing_id', 'opportunity_id', 'timing_kind', 'opens_on', 'closes_on', ...EVIDENCE],
  learning_links: ['link_id', 'opportunity_id', 'step_id', 'title_en', 'url', 'provider', ...EVIDENCE],
  questions: [
    'question_id', 'field_id', 'value_type', 'tier', 'sensitive_class', 'prompt_en',
    'depends_on_field', 'depends_on_values', 'priority', 'picture_id',
  ],
  question_options: [
    'option_id', 'question_id', 'option_order', 'label_en', 'picture_id', 'value', 'range_min',
    'range_max', 'interest_tags',
  ],
  strings: ['key', 'category', 'text_en', 'slots', 'spoken_without_numbers_en'],
  // NAV-2 and NAV-3 (CONTRACTS §2.2.10, §2.2.11, ADR-0042).
  links: [
    'link_id', 'name_en', 'description_en', 'url', 'geographic_scope', 'state', 'icon', 'sort_order', 'date_checked',
    'checker_1_initials', 'checker_2_initials',
  ],
  faq: ['faq_id', 'group', 'sort_order', 'question_en', 'answer_en', 'source_url', 'opportunity_id', 'date_checked'],

  personas: ['persona_id', 'first_name', 'is_demo', 'description'],
  persona_answers: ['persona_id', 'field_id', 'answer_state', 'value', 'range_min', 'range_max'],
  persona_expected: [
    'persona_id', 'opportunity_id', 'expected_status', 'expected_timing_state',
    'expected_gap_condition_ids', 'worked_by_initials', 'working_note',
  ],
};

const cell = (value) => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.join('|');
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
};
const yesNo = (value) => (value ? 'yes' : 'no');

const evidence = (source) => ({
  source_url: source.url,
  source_quote: source.quote,
  date_checked: source.date_checked,
  checker_1_initials: INITIALS[0],
  checker_2_initials: INITIALS[1],
});

/** All tabs of one district's sheet, as lists of `{column: string value}` rows. */
export function buildTabs(pack) {
  const tabs = Object.fromEntries(Object.keys(COLUMNS).map((tab) => [tab, []]));
  for (const opp of pack.opportunities) {
    const id = opp.opportunity_id;
    tabs.opportunities.push({
      ...opp,
      needs_relocation: yesNo(opp.needs_relocation),
      pwd_relevant: yesNo(opp.pwd_relevant),
      ...evidence(opp.source),
    });
    for (const c of opp.conditions) {
      tabs.conditions.push({ ...c, opportunity_id: id, quote_language: c.source.quote_language, ...evidence(c.source) });
    }
    for (const d of opp.documents) {
      tabs.documents.push({ ...d, opportunity_id: id, required: yesNo(d.required), ...evidence(d.source) });
    }
    for (const s of opp.pathway_steps) tabs.pathway_steps.push({ ...s, opportunity_id: id, ...evidence(s.source) });
    for (const t of opp.timing_rows) tabs.timing.push({ ...t, opportunity_id: id, ...evidence(t.source) });
    for (const l of opp.learning_links) tabs.learning_links.push({ ...l, opportunity_id: id, ...evidence(l.source) });
  }
  tabs.strings.push(...stringsRows());
  for (const item of LINKS) tabs.links.push({ ...item, checker_1_initials: INITIALS[0], checker_2_initials: INITIALS[1] });
  tabs.faq.push(...FAQ);
  for (const q of pack.questions) {
    tabs.questions.push(q);
    for (const o of q.options) tabs.question_options.push({ ...o, question_id: q.question_id });
  }
  for (const p of pack.personas) {
    tabs.personas.push({ ...p, is_demo: yesNo(p.is_demo) });
    for (const [field_id, answer] of Object.entries(p.answers)) {
      const value = answer.value;
      const isRange = value !== null && typeof value === 'object' && !Array.isArray(value);
      tabs.persona_answers.push({
        persona_id: p.persona_id,
        field_id,
        answer_state: answer.state,
        value: isRange ? null : value,
        range_min: isRange ? value.min : null,
        range_max: isRange ? value.max : null,
      });
    }
    for (const e of p.expected) tabs.persona_expected.push({ ...e, persona_id: p.persona_id });
  }
  return Object.fromEntries(
    Object.entries(tabs).map(([tab, rows]) => [
      tab,
      rows.map((row) => Object.fromEntries(COLUMNS[tab].map((column) => [column, cell(row[column])]))),
    ]),
  );
}

export function toCsv(tab, rows, columns = COLUMNS) {
  const quote = (value) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
  const lines = [columns[tab].join(','), ...rows.map((row) => columns[tab].map((column) => quote(row[column])).join(','))];
  return `${lines.join('\n')}\n`;
}

const copy = (tabs) => JSON.parse(JSON.stringify(tabs));
const OPP = (letter) => `opp_fixture_${letter}`;

function setCell(tabs, tab, keyColumn, key, column, value) {
  const row = tabs[tab].find((item) => item[keyColumn] === key);
  if (!row) throw new Error(`no ${tab} row with ${keyColumn} ${key}`);
  row[column] = value;
}

const breakCell = (tab, keyColumn, key, column, value = '') => (tabs) => setCell(tabs, tab, keyColumn, key, column, value);
const dropRows = (tab, letter) => (tabs) => {
  tabs[tab] = tabs[tab].filter((row) => row.opportunity_id !== OPP(letter));
};

const COND_B = 'cond_fixture_b_doc';
const fails = (rule, tab, column, row) => ({ result: 'build_fails', rule, tab, column, row });
const excludes = (rule, letters) => ({ result: 'excluded', rule, opportunity_ids: letters.map(OPP) });

/** One entry per way a sheet can go wrong. `expect` is what tools/build_pack must do (§2.3). */
export const VARIANTS = [
  ['fail_missing_name', breakCell('opportunities', 'opportunity_id', OPP('a'), 'name_en'), fails('required field empty', 'opportunities', 'name_en', OPP('a'))],
  ['fail_condition_no_url', breakCell('conditions', 'condition_id', COND_B, 'source_url'), fails('condition without a source URL (row 8, DAT-1)', 'conditions', 'source_url', COND_B)],
  ['fail_condition_no_quote', breakCell('conditions', 'condition_id', COND_B, 'source_quote'), fails('condition without a quote (row 8, ENG-5)', 'conditions', 'source_quote', COND_B)],
  ['fail_condition_no_date', breakCell('conditions', 'condition_id', COND_B, 'date_checked'), fails('condition without a date checked (row 8)', 'conditions', 'date_checked', COND_B)],
  ['fail_condition_no_fix_type', breakCell('conditions', 'condition_id', COND_B, 'fix_type'), fails('condition without a fix type (row 8)', 'conditions', 'fix_type', COND_B)],
  ['fail_bad_list_value', breakCell('opportunities', 'opportunity_id', OPP('a'), 'type', 'fixture_not_a_type'), fails('value not in its list', 'opportunities', 'type', OPP('a'))],
  ['fail_operator_wrong_type', breakCell('conditions', 'condition_id', COND_B, 'operator', 'gte'), fails('operator does not belong to the condition type', 'conditions', 'operator', COND_B)],
  ['fail_unknown_id', breakCell('conditions', 'condition_id', COND_B, 'opportunity_id', 'opp_fixture_missing'), fails('unknown ID', 'conditions', 'opportunity_id', COND_B)],
  ['fail_bad_date', breakCell('timing', 'timing_id', 'tim_fixture_a_1', 'opens_on', '13/11/2026'), fails('malformed date', 'timing', 'opens_on', 'tim_fixture_a_1')],
  ['fail_date_no_source', breakCell('timing', 'timing_id', 'tim_fixture_a_1', 'source_url'), fails('a date with no source (TIM-2)', 'timing', 'source_url', 'tim_fixture_a_1')],
  ['fail_verified_no_condition', dropRows('conditions', 'a'), fails('fully verified opportunity with no condition', 'conditions', 'opportunity_id', OPP('a'))],
  ['fail_verified_no_timing', dropRows('timing', 'a'), fails('fully verified opportunity with no timing (DAT-3)', 'timing', 'opportunity_id', OPP('a'))],
  ['fail_verified_no_document', dropRows('documents', 'a'), fails('fully verified opportunity with no document (PTH-1)', 'documents', 'opportunity_id', OPP('a'))],
  ['fail_verified_no_step', dropRows('pathway_steps', 'a'), fails('fully verified opportunity with no step (PTH-1)', 'pathway_steps', 'opportunity_id', OPP('a'))],
  ['fail_verified_no_where', breakCell('opportunities', 'opportunity_id', OPP('a'), 'where_text_en'), fails('fully verified opportunity with no place to go (PTH-1)', 'opportunities', 'where_text_en', OPP('a'))],
  ['exclude_condition_one_initial', breakCell('conditions', 'condition_id', COND_B, 'checker_2_initials'), excludes('an unverified condition removes its whole opportunity', ['b'])],
  ['exclude_timing_same_initials', breakCell('timing', 'timing_id', 'tim_fixture_c_1', 'checker_2_initials', INITIALS[0]), excludes('the same initials twice are unverified', ['c'])],
  ['exclude_document_no_initials', (tabs) => {
    const row = tabs.documents.find((item) => item.opportunity_id === OPP('d'));
    row.checker_1_initials = '';
    row.checker_2_initials = '';
  }, excludes('an unverified document removes its whole opportunity', ['d'])],
  ['exclude_step_one_initial', breakCell('pathway_steps', 'step_id', 'step_fixture_e_apply', 'checker_1_initials'), excludes('an unverified step removes its whole opportunity', ['e'])],
  ['exclude_opportunity_one_initial', breakCell('opportunities', 'opportunity_id', OPP('f'), 'checker_2_initials'), excludes('an unverified opportunity row is excluded', ['f'])],
  ['drop_link_only', breakCell('learning_links', 'link_id', 'link_fixture_a_course', 'checker_2_initials'), { result: 'link_dropped', rule: 'an unverified learning link drops only that link', link_ids: ['link_fixture_a_course'], opportunity_ids_kept: [OPP('a')] }],
  ['warn_few_and_uncovered', (tabs) => {
    const keep = new Set([OPP('c'), OPP('h'), OPP('i')]);
    for (const tab of ['opportunities', 'conditions', 'documents', 'pathway_steps', 'timing', 'learning_links', 'persona_expected']) {
      tabs[tab] = tabs[tab].filter((row) => keep.has(row.opportunity_id));
    }
    // Interest tags must name a trade some opportunity lists or an opportunity type (ADR-0031).
    // The two trades below leave with the dropped opportunities, so those cards point at a type.
    for (const row of tabs.question_options) {
      if (['Electrician', 'Computer Operator'].includes(row.interest_tags)) row.interest_tags = 'scholarship';
    }
  }, { result: 'warning', rule: 'fewer than 10 opportunities and uncovered stages warn only (DAT-4)', opportunity_count: 3, uncovered_stages: ['class_9_10', 'iti_polytechnic', 'degree'] }],
];

/** The changed tabs of each variant: an overlay on `sheets/base`. */
export function buildVariants(baseTabs) {
  return VARIANTS.map(([id, mutate, expect]) => {
    const tabs = copy(baseTabs);
    mutate(tabs);
    const changed = Object.keys(tabs).filter((tab) => JSON.stringify(tabs[tab]) !== JSON.stringify(baseTabs[tab]));
    return { id, expect, overlay: Object.fromEntries(changed.map((tab) => [tab, tabs[tab]])) };
  });
}
