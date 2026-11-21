// Discover (DISC-1, DISC-2, DISC-3): the Matches list grouped by category, then narrowed by filters and a text search.
// Everything here only chooses which of the engine's already-judged results to show. It never reads a condition and
// never changes a status (ENG-2), and it never reads the clock: timing comes from the engine's own output.
import type { EvaluationResult, OpportunityResult, ProfileInput, Status } from '../../core';
import type { OpportunityRecord } from './content';

export type CategoryId =
  | 'for_you'
  | 'scholarships'
  | 'exams'
  | 'admissions'
  | 'courses'
  | 'certifications'
  | 'apprenticeships'
  | 'internships';

export interface Category {
  id: CategoryId;
  labelKey: string;
  fallback: string;
  /** The opportunity `type` values the tab holds (CONTRACTS 3.2). "For you" holds every type. */
  types: readonly string[];
}

export const CATEGORIES: readonly Category[] = [
  { id: 'for_you', labelKey: 'ui.cat_for_you', fallback: 'For you', types: [] },
  { id: 'scholarships', labelKey: 'ui.cat_scholarships', fallback: 'Scholarships', types: ['scholarship'] },
  { id: 'exams', labelKey: 'ui.cat_exams', fallback: 'Govt exams', types: ['entrance_exam'] },
  { id: 'admissions', labelKey: 'ui.cat_admissions', fallback: 'Admissions', types: ['iti_seat', 'polytechnic_seat'] },
  { id: 'courses', labelKey: 'ui.cat_courses', fallback: 'Free courses', types: ['free_course'] },
  { id: 'certifications', labelKey: 'ui.cat_certifications', fallback: 'Certifications', types: ['certification'] },
  { id: 'apprenticeships', labelKey: 'ui.cat_apprenticeships', fallback: 'Apprenticeships', types: ['apprenticeship'] },
  { id: 'internships', labelKey: 'ui.cat_internships', fallback: 'Internships', types: ['internship'] },
];

/** The fields Discover reads from a pack record. Older packs lack the ADR-0042 ones; a missing field counts as empty or false. */
export type DiscoverRecord = Pick<OpportunityRecord, 'opportunity_id' | 'name_key' | 'explanation_key'> &
  Partial<Pick<OpportunityRecord, 'type' | 'streams' | 'pwd_relevant' | 'girls_only' | 'exam_needed' | 'geographic_scope'>>;

export function inCategory(category: Category, record: DiscoverRecord | undefined): boolean {
  if (category.id === 'for_you') return true;
  return record?.type !== undefined && category.types.includes(record.type);
}

export interface TabCounts {
  eligible: number;
  near: number;
  need_info: number;
}

/** Counts over the shown opportunities of a category, by status. Not eligible is not counted (DISC-1). */
export function tabCounts(category: Category, shown: readonly OpportunityResult[], records: ReadonlyMap<string, DiscoverRecord>): TabCounts {
  const counts: TabCounts = { eligible: 0, near: 0, need_info: 0 };
  for (const result of shown) {
    if (!inCategory(category, records.get(result.opportunity_id))) continue;
    const status: Status = result.status;
    if (status === 'eligible') counts.eligible += 1;
    else if (status === 'near') counts.near += 1;
    else if (status === 'need_info') counts.need_info += 1;
  }
  return counts;
}

export type ToggleFilter = 'open_now' | 'closing_14' | 'prepare_now' | 'girls_only' | 'pwd' | 'no_exam';

export const TOGGLES: readonly { id: ToggleFilter; labelKey: string; fallback: string }[] = [
  { id: 'open_now', labelKey: 'ui.disc_open_now', fallback: 'Open now' },
  { id: 'closing_14', labelKey: 'ui.disc_closing_14', fallback: 'Closing in 14 days' },
  { id: 'prepare_now', labelKey: 'ui.disc_prepare_now', fallback: 'Prepare now' },
  { id: 'girls_only', labelKey: 'ui.disc_girls_only', fallback: 'Girls only' },
  { id: 'pwd', labelKey: 'ui.disc_pwd', fallback: 'For students with disabilities' },
  { id: 'no_exam', labelKey: 'ui.disc_no_exam', fallback: 'No exam needed' },
];

export const STREAMS = [
  { id: 'any', labelKey: 'ui.stream_any', fallback: 'Any' },
  { id: 'science', labelKey: 'ui.stream_science', fallback: 'Science' },
  { id: 'commerce', labelKey: 'ui.stream_commerce', fallback: 'Commerce' },
  { id: 'arts', labelKey: 'ui.stream_arts', fallback: 'Arts and Humanities' },
  { id: 'technical', labelKey: 'ui.stream_technical', fallback: 'Technical (ITI, Polytechnic)' },
] as const;

export interface DiscoverFilters {
  toggles: readonly ToggleFilter[];
  /** A stream id, or 'any'. */
  stream: string;
  /** The region being looked at, which starts at the student's own (no GPS: the student picks, ADR-0042). */
  state: string;
  district: string;
  search: string;
}

export interface Region {
  state: string;
  district: string;
}

export function startingFilters(own: Region, pwdDefault: boolean): DiscoverFilters {
  return { toggles: pwdDefault ? ['pwd'] : [], stream: 'any', state: own.state, district: own.district, search: '' };
}

/** "Yes" to a disability question turns the PwD filter on by default. Unknown, "prefer not to say" and "no" leave it off (DISC-3). */
export function answeredDisability(input: ProfileInput, questions: readonly { field_id: string; value_type: string; sensitive_class: string }[]): boolean {
  return questions.some((question) => {
    if (question.sensitive_class !== 'disability' || question.value_type !== 'boolean') return false;
    const answer = input.answers[question.field_id];
    return answer?.state === 'answered' && answer.value === true;
  });
}

export function toggle(filters: DiscoverFilters, id: ToggleFilter, on: boolean): DiscoverFilters {
  const rest = filters.toggles.filter((item) => item !== id);
  return { ...filters, toggles: on ? [...rest, id] : rest };
}

export function regionChanged(filters: DiscoverFilters, own: Region): boolean {
  return filters.state !== own.state || filters.district !== own.district;
}

export interface FilterContext {
  records: ReadonlyMap<string, DiscoverRecord>;
  /** The district and state of the pack the opportunities come from. */
  pack: Region;
  /** The words each opportunity is searched by, in the student's language. */
  words(record: DiscoverRecord): string;
}

function passesToggle(id: ToggleFilter, result: OpportunityResult, record: DiscoverRecord | undefined): boolean {
  switch (id) {
    case 'open_now':
      return ['open_now', 'closing_soon', 'rolling'].includes(result.timing.state);
    case 'closing_14':
      return result.timing.state === 'closing_soon';
    case 'prepare_now':
      return result.prepare_now.shown;
    case 'girls_only':
      return record?.girls_only === true;
    case 'pwd':
      return record?.pwd_relevant === true;
    case 'no_exam':
      return record?.exam_needed !== true;
  }
}

function passesStream(filters: DiscoverFilters, record: DiscoverRecord | undefined): boolean {
  const streams = record?.streams ?? [];
  return filters.stream === 'any' || streams.length === 0 || streams.includes(filters.stream);
}

/**
 * National always passes; a state one when the pack's state is the chosen one; a district one when the pack's district is.
 * A record's own `state` is the sheet's text, not a code, so it is never compared with the codes (ADR-0042 addendum).
 */
function passesRegion(filters: DiscoverFilters, context: FilterContext, record: DiscoverRecord | undefined): boolean {
  const scope = record?.geographic_scope ?? 'district';
  if (scope === 'national') return true;
  if (scope === 'state') return context.pack.state === filters.state;
  return context.pack.district === filters.district;
}

export function matchesSearch(query: string, words: string): boolean {
  const needle = query.trim().toLocaleLowerCase();
  return needle === '' || words.toLocaleLowerCase().includes(needle);
}

/** The ids (in the engine's order) a category tab shows after the filters and the search. */
export function visibleIds(
  ids: readonly string[],
  category: Category,
  filters: DiscoverFilters,
  results: ReadonlyMap<string, OpportunityResult>,
  context: FilterContext,
): string[] {
  return ids.filter((id) => {
    const result = results.get(id);
    const record = context.records.get(id);
    if (!result || !record || !inCategory(category, record)) return false;
    return (
      filters.toggles.every((toggleId) => passesToggle(toggleId, result, record)) &&
      passesStream(filters, record) &&
      passesRegion(filters, context, record) &&
      matchesSearch(filters.search, context.words(record))
    );
  });
}

export function resultMap(evaluation: EvaluationResult): Map<string, OpportunityResult> {
  return new Map(evaluation.results.map((result) => [result.opportunity_id, result]));
}
