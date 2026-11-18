// INT-2, INT-6, §1.8: only questions that can change a result, in tiers, sensitive ones last.
// "Can change a result" is checked here by brute force through evaluateOpportunities, so this
// test does not rely on the interview's own scoring.
import { describe, expect, test } from 'vitest';
import { evaluateOpportunities, nextInterviewStep } from '../../app/core/index';
import type { Answer, AnswerValue, DataPack, InterviewStep, PackOpportunity, PackQuestion, ProfileInput } from '../../app/core/index';
import { NOW, ONE, loadCases, loadPack, loadPersonas, persona, profileOf } from './support/packs';

const main = loadPack(ONE);
const questionById = new Map(main.questions.map((q) => [q.question_id, q]));
const questionByField = new Map(main.questions.map((q) => [q.field_id, q]));
const MONTHS = ['2000-01', '2005-06', '2008-11', '2009-03', '2012-01'];

function possibleValues(question: PackQuestion): AnswerValue[] {
  if (question.value_type === 'month') return MONTHS;
  if (question.value_type === 'multi_enum') {
    const values = question.options.map((o) => String(o.value));
    return [[], values, ...values.map((value) => [value])];
  }
  if (question.value_type === 'number_range') {
    return question.options.map((o) => ({ ...(o.range_min === null ? {} : { min: o.range_min }), ...(o.range_max === null ? {} : { max: o.range_max }) }));
  }
  return question.options.map((o) => o.value as AnswerValue);
}

const fieldsOf = (opportunity: PackOpportunity) => new Set(opportunity.conditions.map((c) => c.field_id));

/** Every way of filling the opportunity's other unanswered fields, one choice being "no entry". */
function assignments(opportunity: PackOpportunity, answers: ProfileInput['answers'], skip: string): Record<string, Answer>[] {
  let all: Record<string, Answer>[] = [{}];
  for (const field of fieldsOf(opportunity)) {
    const question = questionByField.get(field);
    if (field === skip || answers[field] || !question) continue;
    const choices: (Answer | null)[] = [null, ...possibleValues(question).map((value): Answer => ({ state: 'answered', value }))];
    all = all.flatMap((partial) => choices.map((choice) => (choice ? { ...partial, [field]: choice } : partial)));
  }
  return all;
}

function canChangeResult(question: PackQuestion, answers: ProfileInput['answers']): boolean {
  const relocation = answers.f_can_relocate;
  const cannotMove = relocation?.state === 'answered' && relocation.value === false;
  return main.opportunities.some((opportunity) => {
    const isRelocationQuestion = question.field_id === 'f_can_relocate' && opportunity.needs_relocation === true;
    if (!isRelocationQuestion && !fieldsOf(opportunity).has(question.field_id)) return false;
    if (cannotMove && opportunity.needs_relocation === true) return false;
    const single: DataPack = { ...main, opportunities: [opportunity] };
    return assignments(opportunity, answers, question.field_id).some((rest) => {
      const outcomes = possibleValues(question).map((value) => {
        const profile = profileOf({ ...(answers as Record<string, Answer>), ...rest, [question.field_id]: { state: 'answered', value } });
        const got = evaluateOpportunities(profile, single, NOW).results[0];
        return `${got?.status}/${got?.visible}`;
      });
      return new Set(outcomes).size > 1;
    });
  });
}

type Reply = (step: Extract<InterviewStep, { type: 'question' }>) => Answer;

function walk(reply: Reply, start: ProfileInput = profileOf({}), pack: DataPack = main): { steps: InterviewStep[]; before: ProfileInput['answers'][] } {
  const profile = start;
  const steps: InterviewStep[] = [];
  const before: ProfileInput['answers'][] = [];
  for (let turn = 0; turn < pack.questions.length + 3; turn += 1) {
    before.push({ ...profile.answers });
    const step = nextInterviewStep(profile, pack, NOW);
    steps.push(step);
    if (step.type === 'done') return { steps, before };
    if (step.type === 'interest_cards') profile.interest_step_done = true;
    if (step.type === 'why_we_ask') profile.answers.f_why_we_ask_ack = { state: 'answered', value: true };
    if (step.type === 'question') profile.answers[step.field_id] = reply(step);
  }
  throw new Error('the interview did not finish');
}

const replyAs = (answers: Record<string, Answer>): Reply => (step) => answers[step.field_id] ?? { state: 'unknown' };

interface WalkStep {
  type: string;
  question_id?: string;
  answer?: Answer;
  note?: string;
}

describe('the hand-worked walk (§1.8)', () => {
  const walkCase = loadCases<{ never_asked: string[]; steps: WalkStep[] }>('interview-walk');

  test('[row 7] Asha gets exactly the hand-worked sequence', () => {
    const answers = new Map(walkCase.steps.filter((s) => s.question_id).map((s) => [s.question_id, s.answer as Answer]));
    const { steps } = walk((step) => answers.get(step.question_id) ?? { state: 'unknown' });
    const label = (s: { type: string; question_id?: string }) => (s.type === 'question' ? s.question_id : s.type);
    expect(steps.map(label)).toEqual(walkCase.steps.map(label));
  });

  test('[row 7] the hand-listed questions are never asked', () => {
    const { steps } = walk(replyAs(persona(ONE, 'asha').answers));
    const asked = steps.flatMap((s) => (s.type === 'question' ? [s.question_id] : []));
    for (const id of walkCase.never_asked) expect(asked).not.toContain(id);
  });
});

describe.each(loadPersonas(ONE).map((item) => [item.persona_id, item] as const))('the interview for %s', (_id, item) => {
  const { steps, before } = walk(replyAs(item.answers));
  const questions = steps.flatMap((step, index) => (step.type === 'question' ? [{ step, answers: before[index] ?? {} }] : []));

  test('[row 7] every question asked can change some result', () => {
    for (const { step, answers } of questions) {
      const question = questionById.get(step.question_id);
      if (!question) throw new Error(`unknown question ${step.question_id}`);
      expect(canChangeResult(question, answers), step.question_id).toBe(true);
    }
  });

  test('[row 7] tier 1 comes first, then interest cards, then why we ask, then tier 3', () => {
    const kinds = steps.map((step) => (step.type === 'question' ? `tier${step.tier}` : step.type));
    const lastTier1 = kinds.lastIndexOf('tier1');
    const cards = kinds.indexOf('interest_cards');
    expect(cards).toBeGreaterThan(lastTier1);
    const firstTier3 = kinds.indexOf('tier3');
    if (firstTier3 >= 0) {
      expect(kinds.indexOf('why_we_ask')).toBe(firstTier3 - 1);
      expect(firstTier3).toBeGreaterThan(cards);
    }
    expect(kinds.at(-1)).toBe('done');
  });

  test('[row 7] the why-we-ask screen reports the matches found so far', () => {
    const index = steps.findIndex((step) => step.type === 'why_we_ask');
    const step = steps[index];
    if (step?.type !== 'why_we_ask') return;
    const profile = { ...profileOf((before[index] ?? {}) as Record<string, Answer>), interest_step_done: true };
    expect(step.counts).toEqual(evaluateOpportunities(profile, main, NOW).counts);
  });

  test('[row 7] the useless and unneeded questions are never asked, and none is asked twice', () => {
    const asked = questions.map(({ step }) => step.question_id);
    expect(new Set(asked).size).toBe(asked.length);
    expect(asked).not.toContain('q_fixture_never_asked');
    expect(asked).not.toContain('q_fixture_sensitive_unneeded');
  });
});

describe('questions that depend on other answers', () => {
  test('[row 7] the follow-up is not asked when its parent answer rules it out', () => {
    const { steps } = walk(replyAs(persona(ONE, 'bharat').answers));
    expect(steps.some((s) => s.type === 'question' && s.question_id === 'q_fixture_work_hours')).toBe(false);
  });

  test('[row 7] the hostel question is moot once the gender rule of F has failed', () => {
    const { steps } = walk(replyAs(persona(ONE, 'chitra').answers));
    expect(steps.some((s) => s.type === 'question' && s.question_id === 'q_fixture_hostel')).toBe(false);
  });
});

describe('a sensitive question for an opportunity the student cannot see (§1.8)', () => {
  const m = main.opportunities.find((item) => item.opportunity_id === 'opp_fixture_m');
  const incomeRule = main.opportunities.find((item) => item.opportunity_id === 'opp_fixture_h')?.conditions[0];
  if (!m || !incomeRule) throw new Error('fixture opportunities M and H are missing');
  const pack: DataPack = { ...main, opportunities: [{ ...m, conditions: [...m.conditions, incomeRule] }] };
  const stage: Answer = { state: 'answered', value: 'class_12' };
  const asksIncome = (canMove: boolean) => {
    const answers: Record<string, Answer> = { f_education_stage: stage, f_can_relocate: { state: 'answered', value: canMove } };
    return walk(() => ({ state: 'unknown' }), profileOf(answers), pack).steps.some(
      (s) => s.type === 'question' && s.question_id === 'q_fixture_income',
    );
  };

  test('[row 7] it is asked when the student can move', () => expect(asksIncome(true)).toBe(true));
  test('[row 7] it is not asked when the opportunity stays hidden', () => expect(asksIncome(false)).toBe(false));
});
