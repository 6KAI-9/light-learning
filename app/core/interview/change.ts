// Can a question change an opportunity's result (§1.8, INT-2)?
//
// Trying every combination of open answers would be too slow on a cheap phone, so groups that
// share no open field are analysed apart and combined as small summaries. Status depends only
// on (any cannot-change failure, fixable failures capped at 3, any unknown group): 16 values.
import { evaluateCondition } from '../engine/conditions';
import { asBoolean } from '../engine/normalize';
import { groupConditions, groupOutcome, isFixable, statusFromCounts } from '../engine/status';
import type { CalendarDate, Outcome, PackCondition, PackOpportunity, PackQuestion, Status } from '../types';
import { fieldDomain, type Answers, type Possible } from './domain';

const RELOCATION_FIELD = 'f_can_relocate';
/** Above this many combinations we answer "yes": asking once too often beats never asking. */
const MAX_COMBINATIONS = 4096;

type Summary = number;
const PASSED: Summary = 0;
const summarize = (cannotChange: number, fixable: number, unknown: number): Summary =>
  cannotChange * 8 + Math.min(fixable, 3) * 2 + unknown;
const combine = (a: Summary, b: Summary): Summary =>
  summarize((a >> 3) | (b >> 3), ((a >> 1) & 3) + ((b >> 1) & 3), (a & 1) | (b & 1));
const statusOf = (s: Summary): Status =>
  statusFromCounts({ cannotChange: s >> 3 === 1, fixable: (s >> 1) & 3, unknown: (s & 1) === 1 });

interface Group {
  members: PackCondition[];
  fields: string[];
}
interface Component {
  groups: Group[];
  fields: string[];
}
export interface OpportunityModel {
  neverVisible: boolean;
  relocationOpen: boolean;
  domains: Map<string, Possible[]>;
  outcomes: Map<PackCondition, Outcome[]>;
  components: Component[];
  base: Summary;
  today: CalendarDate;
}

function groupSummary(group: Group, model: OpportunityModel, chosen: Map<string, number>): Summary {
  const outcomes = group.members.map((member) => {
    const table = model.outcomes.get(member) as Outcome[];
    return table[chosen.get(member.field_id) ?? 0] as Outcome;
  });
  const outcome = groupOutcome(outcomes);
  if (outcome === 'pass') return PASSED;
  if (outcome === 'unknown') return summarize(0, 0, 1);
  return group.members.some(isFixable) ? summarize(0, 1, 0) : summarize(1, 0, 0);
}

function buildComponents(groups: Group[]): Component[] {
  const components: Component[] = [];
  for (const group of groups) {
    const touching = components.filter((c) => c.fields.some((field) => group.fields.includes(field)));
    const merged: Component = {
      groups: [...touching.flatMap((c) => c.groups), group],
      fields: [...new Set([...touching.flatMap((c) => c.fields), ...group.fields])],
    };
    for (const old of touching) components.splice(components.indexOf(old), 1);
    components.push(merged);
  }
  return components;
}

export function buildModel(
  opportunity: PackOpportunity,
  questionsByField: Map<string, PackQuestion>,
  answers: Answers,
  today: CalendarDate,
): OpportunityModel {
  const needsMove = asBoolean(opportunity.needs_relocation);
  const domainOf = (field: string) =>
    fieldDomain(field, questionsByField.get(field), opportunity.conditions, answers, today);
  const relocation = needsMove ? domainOf(RELOCATION_FIELD) : [];
  const isNo = (p: Possible) => p?.state === 'answered' && p.value === false;

  const domains = new Map<string, Possible[]>();
  const outcomes = new Map<PackCondition, Outcome[]>();
  for (const condition of opportunity.conditions) {
    const field = condition.field_id;
    if (!domains.has(field)) {
      const domain = domainOf(field);
      // While the opportunity is visible, the relocation answer cannot be "no".
      domains.set(field, needsMove && field === RELOCATION_FIELD ? domain.filter((p) => !isNo(p)) : domain);
    }
    outcomes.set(condition, (domains.get(field) as Possible[]).map((p) => evaluateCondition(condition, p, today)));
  }

  const open = (field: string) => (domains.get(field) as Possible[]).length > 1;
  const model: OpportunityModel = {
    neverVisible: relocation.length === 1 && isNo(relocation[0]),
    relocationOpen: relocation.length > 1 && relocation.some(isNo),
    domains,
    outcomes,
    components: [],
    base: PASSED,
    today,
  };
  const groups: Group[] = [...groupConditions(opportunity.conditions).values()].map((members) => ({
    members,
    fields: [...new Set(members.map((m) => m.field_id).filter(open))],
  }));
  for (const group of groups.filter((g) => g.fields.length === 0)) {
    model.base = combine(model.base, groupSummary(group, model, new Map()));
  }
  model.components = buildComponents(groups.filter((g) => g.fields.length > 0));
  return model;
}

function combinations(fields: string[], model: OpportunityModel): number {
  return fields.reduce((total, field) => total * (model.domains.get(field) as Possible[]).length, 1);
}

function forEachAssignment(
  fields: string[],
  model: OpportunityModel,
  chosen: Map<string, number>,
  visit: () => boolean,
  index = 0,
): boolean {
  const field = fields[index];
  if (field === undefined) return visit();
  const size = (model.domains.get(field) as Possible[]).length;
  for (let value = 0; value < size; value += 1) {
    chosen.set(field, value);
    if (forEachAssignment(fields, model, chosen, visit, index + 1)) return true;
  }
  return false;
}

const summarizeGroups = (groups: Group[], model: OpportunityModel, chosen: Map<string, number>): Summary =>
  groups.reduce((total, group) => combine(total, groupSummary(group, model, chosen)), PASSED);

/** Does some assignment of the other open fields make two answers to `field` give different results? */
export function canChangeResult(model: OpportunityModel, field: string): boolean {
  if (model.neverVisible) return false;
  if (field === RELOCATION_FIELD && model.relocationOpen) return true;
  const target = model.components.find((component) => component.fields.includes(field));
  if (!target) return false;

  const others = target.fields.filter((f) => f !== field);
  const rest = model.components.filter((component) => component !== target);
  if (combinations(others, model) > MAX_COMBINATIONS) return true;
  if (rest.some((component) => combinations(component.fields, model) > MAX_COMBINATIONS)) return true;

  let reachable = new Set<Summary>([model.base]);
  for (const component of rest) {
    const summaries = new Set<Summary>();
    const chosen = new Map<string, number>();
    forEachAssignment(component.fields, model, chosen, () => {
      summaries.add(summarizeGroups(component.groups, model, chosen));
      return false;
    });
    const next = new Set<Summary>();
    for (const a of reachable) for (const b of summaries) next.add(combine(a, b));
    reachable = next;
  }

  const size = (model.domains.get(field) as Possible[]).length;
  const chosen = new Map<string, number>();
  return forEachAssignment(others, model, chosen, () => {
    const summaries = new Set<Summary>();
    for (let value = 0; value < size; value += 1) {
      chosen.set(field, value);
      summaries.add(summarizeGroups(target.groups, model, chosen));
    }
    for (const outside of reachable) {
      const statuses = new Set([...summaries].map((summary) => statusOf(combine(outside, summary))));
      if (statuses.size > 1) return true;
    }
    return false;
  });
}
