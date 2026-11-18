// Shared types for app/core. Keys are snake_case exactly as in docs/CONTRACTS.md (§0).

export type Instant = string;
export type CalendarDate = string;

// §1.2, §1.3 Profile input
export interface NumberRange {
  min?: number | null;
  max?: number | null;
}
export type AnswerValue = string | string[] | boolean | NumberRange;
export type Answer =
  | { state: 'answered'; value: AnswerValue }
  | { state: 'unknown' }
  | { state: 'prefer_not_to_say' };
export interface ProfileInput {
  answers: Record<string, Answer | undefined>;
  interest_cards: string[];
  interest_step_done: boolean;
}

// §1.4, §1.5 Conditions
export type Outcome = 'pass' | 'fail' | 'unknown';
export type ConditionType = 'choice' | 'multi_choice' | 'flag' | 'number' | 'age' | 'document';
export type Operator =
  | 'eq' | 'neq' | 'in' | 'not_in'
  | 'contains_any' | 'contains_none'
  | 'is_true' | 'is_false'
  | 'gte' | 'gt' | 'lte' | 'lt' | 'between'
  | 'age_gte' | 'age_gt' | 'age_lte' | 'age_lt' | 'age_between'
  | 'has_document';
export type FixType = 'document' | 'action' | 'wait' | 'exam' | 'cannot_change';
export type Status = 'eligible' | 'near' | 'need_info' | 'not_eligible';
export type GapFixType = Exclude<FixType, 'cannot_change'>;

// §3.2 Pack records. Scalar forms from the CSV are accepted as well (see engine/normalize.ts).
export interface SourceRef {
  url: string;
  quote: string;
  quote_language?: string;
  date_checked: CalendarDate;
}
export interface PackCondition {
  condition_id: string;
  group_id: string;
  field_id: string;
  condition_type: ConditionType;
  operator: Operator;
  value?: string | number | string[] | null;
  value_2?: string | number | null;
  as_of_date?: CalendarDate | null;
  fix_type: FixType;
  source?: SourceRef;
}
export interface PackDocument {
  document_id: string;
  required: boolean | string;
  reveals_sensitive?: string;
  source?: SourceRef;
}
export interface PackStep {
  step_id: string;
  step_order: number;
  step_phase: 'prepare' | 'apply' | 'after_apply';
  source?: SourceRef;
}
export type TimingKind = 'announced_window' | 'rolling' | 'listed_open' | 'last_cycle';
export interface TimingRow {
  timing_id: string;
  timing_kind: TimingKind;
  opens_on?: CalendarDate | null;
  closes_on?: CalendarDate | null;
  source: Pick<SourceRef, 'date_checked'> & Partial<SourceRef>;
}
export interface PackOpportunity {
  opportunity_id: string;
  sensitive: boolean;
  needs_relocation: boolean | string;
  trade_tags?: string[] | string | null;
  conditions: PackCondition[];
  documents: PackDocument[];
  pathway_steps: PackStep[];
  timing_rows: TimingRow[];
}
export type ValueType = 'enum' | 'multi_enum' | 'boolean' | 'number_range' | 'month' | 'document';
export interface PackOption {
  option_id: string;
  option_order?: number;
  picture_id?: string;
  value?: string | boolean | null;
  range_min?: number | null;
  range_max?: number | null;
  interest_tags?: string[] | string | null;
}
export interface PackQuestion {
  question_id: string;
  field_id: string;
  value_type: ValueType;
  tier: number;
  sensitive_class: string;
  priority: number;
  picture_id?: string;
  depends_on_field?: string | null;
  depends_on_values?: string[] | string | null;
  options: PackOption[];
}
export interface DataPack {
  manifest: { pack_id: string; content_hash: string };
  opportunities: PackOpportunity[];
  questions: PackQuestion[];
}

// §1.5, §1.6 Evaluation result
export interface GapParam {
  name: string;
  kind: 'number' | 'months' | 'month' | 'date';
  value: number | string;
}
export interface Gap {
  condition_id: string;
  group_id: string;
  fix_type: GapFixType;
  step_key: string;
  params: GapParam[];
  document_id?: string;
}
export type TimingState = 'open_now' | 'closing_soon' | 'rolling' | 'opens_later' | 'closed_this_cycle';
export interface LastCycle {
  opened_month: string | null;
  closed_month: string | null;
  timing_id: string;
}
export interface Timing {
  state: TimingState;
  opens_on: CalendarDate | null;
  closes_on: CalendarDate | null;
  days_to_close: number | null;
  checked_on: CalendarDate | null;
  last_cycle?: LastCycle;
  label_key: string;
  source: string | null;
}
export type PrepareItem =
  | ({ kind: 'gap' } & Gap)
  | { kind: 'document'; document_id: string; name_key: string; where_key: string }
  | { kind: 'step'; step_id: string; text_key: string };
export interface PrepareNow {
  shown: boolean;
  items: PrepareItem[];
}
export interface ConditionResult {
  condition_id: string;
  group_id: string;
  outcome: Outcome;
}
export interface OpportunityResult {
  opportunity_id: string;
  sensitive: boolean;
  status: Status;
  conditions: ConditionResult[];
  gaps: Gap[];
  unknown_question_ids: string[];
  timing: Timing;
  prepare_now: PrepareNow;
  visible: boolean;
  interest_fit: number;
}
export type StatusCounts = Record<Status, number>;
export interface EvaluationResult {
  evaluated_at: Instant;
  pack_id: string;
  pack_hash: string;
  results: OpportunityResult[];
  shown: string[];
  see_all: string[];
  hidden: string[];
  counts: StatusCounts;
}

// §1.8 Interview step
export interface StepOption {
  option_id: string;
  label_key: string;
  picture_id: string | null;
  value: AnswerValue;
}
export type InterviewStep =
  | {
      type: 'question';
      question_id: string;
      field_id: string;
      tier: number;
      prompt_key: string;
      options: StepOption[];
      show_dont_know: true;
      show_prefer_not_to_say: boolean;
    }
  | { type: 'interest_cards'; question_id: string }
  | { type: 'why_we_ask'; counts: StatusCounts }
  | { type: 'done' };
