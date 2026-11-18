// ENG-2, INT-3: an unknown is never a fail, and the interview never stalls on one.
import { describe, expect, test } from 'vitest';
import { evaluateOpportunities, nextInterviewStep } from '../../app/core/index';
import type { Answer, ConditionType, Operator, Outcome, PackCondition, Status } from '../../app/core/index';
import { NOW, ONE, loadCases, loadPack, loadPersonas, persona, profileOf, singleConditionPack } from './support/packs';

const main = loadPack(ONE);

interface OperatorRule {
  condition_type: ConditionType;
  operator: Operator;
  value: PackCondition['value'];
  value_2: PackCondition['value_2'];
  as_of_date: string | null;
  cases: { answer: Answer | null; expected: Outcome; note: string }[];
}

const STATUS_FOR: Record<Outcome, Status> = { pass: 'eligible', fail: 'near', unknown: 'need_info' };
const rules = loadCases<{ rules: OperatorRule[] }>('operators').rules;
const operatorCases = rules.flatMap((rule) => rule.cases.map((item) => ({ rule, ...item, operator: rule.operator })));

describe('three-valued conditions (§1.4)', () => {
  test.each(operatorCases)('[row 6] $operator gives $expected: $note', ({ rule, answer, expected }) => {
    const { condition_type, operator, value, value_2, as_of_date } = rule;
    const pack = singleConditionPack(main, { condition_type, operator, value, value_2, as_of_date });
    const evaluation = evaluateOpportunities(profileOf(answer ? { f_case: answer } : {}), pack, NOW);
    const got = evaluation.results[0];
    expect(got?.conditions[0]?.outcome).toBe(expected);
    expect(got?.status).toBe(STATUS_FOR[expected]);
  });
});

describe('unknown never counts against a student', () => {
  test('[row 6] with nothing answered, every opportunity is Need info', () => {
    const evaluation = evaluateOpportunities(profileOf({}), main, NOW);
    expect(new Set(evaluation.results.map((item) => item.status))).toEqual(new Set(['need_info']));
    expect(evaluation.see_all).toEqual([]);
  });

  test.each([['unknown'], ['prefer_not_to_say']] as const)(
    '[row 6] turning any answer into %s never creates a new Not eligible',
    (state) => {
      for (const item of loadPersonas(ONE)) {
        const before = evaluateOpportunities(profileOf(item.answers), main, NOW);
        const already = new Set(before.results.filter((r) => r.status === 'not_eligible').map((r) => r.opportunity_id));
        for (const field of Object.keys(item.answers)) {
          const after = evaluateOpportunities(profileOf({ ...item.answers, [field]: { state } }), main, NOW);
          const added = after.results.filter((r) => r.status === 'not_eligible' && !already.has(r.opportunity_id));
          expect(added.map((r) => r.opportunity_id), `${item.persona_id} ${field}`).toEqual([]);
        }
      }
    },
  );

  test('[row 6] every sensitive answer withheld leaves those opportunities at Need info', () => {
    const evaluation = evaluateOpportunities(profileOf(persona(ONE, 'dev').answers), main, NOW);
    for (const id of ['h', 'i', 'j', 'k']) {
      expect(evaluation.results.find((r) => r.opportunity_id === `opp_fixture_${id}`)?.status, id).toBe('need_info');
    }
  });
});

describe('the interview with unknown answers', () => {
  const SENSITIVE = new Set(main.questions.filter((q) => q.sensitive_class !== 'none').map((q) => q.question_id));

  test.each([['unknown'], ['prefer_not_to_say']] as const)(
    '[row 6] answering %s to everything reaches the end, offering the right choices',
    (state) => {
      const profile = profileOf({});
      const asked: string[] = [];
      for (let turn = 0; turn < main.questions.length + 3; turn += 1) {
        const step = nextInterviewStep(profile, main, NOW);
        if (step.type === 'done') break;
        if (step.type === 'interest_cards') profile.interest_step_done = true;
        if (step.type === 'why_we_ask') profile.answers.f_why_we_ask_ack = { state: 'answered', value: true };
        if (step.type !== 'question') continue;
        expect(asked, 'a question came back after being answered').not.toContain(step.question_id);
        asked.push(step.question_id);
        expect(step.show_dont_know).toBe(true);
        expect(step.show_prefer_not_to_say, step.question_id).toBe(SENSITIVE.has(step.question_id));
        const usable = state === 'prefer_not_to_say' && !step.show_prefer_not_to_say ? 'unknown' : state;
        profile.answers[step.field_id] = { state: usable };
      }
      expect(nextInterviewStep(profile, main, NOW).type).toBe('done');
      expect(asked.length).toBeGreaterThan(0);
    },
  );

  test.each([['unknown'], ['prefer_not_to_say']] as const)(
    '[row 6] a follow-up is never asked when its parent is %s',
    (state) => {
      const profile = profileOf({ f_fixture_works: { state } });
      for (let turn = 0; turn < main.questions.length + 3; turn += 1) {
        const step = nextInterviewStep(profile, main, NOW);
        if (step.type === 'done') break;
        if (step.type === 'interest_cards') profile.interest_step_done = true;
        if (step.type === 'why_we_ask') profile.answers.f_why_we_ask_ack = { state: 'answered', value: true };
        if (step.type !== 'question') continue;
        expect(step.question_id).not.toBe('q_fixture_work_hours');
        profile.answers[step.field_id] = { state: 'unknown' };
      }
    },
  );
});
