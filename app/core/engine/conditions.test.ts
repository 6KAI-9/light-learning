import { describe, expect, test } from 'vitest';
import { ageRange, evaluateCondition, monthWhenAgeCertain } from './conditions';
import type { Answer, AnswerValue, ConditionType, Operator, PackCondition } from '../types';

const TODAY = '2026-11-23';
const answered = (value: AnswerValue): Answer => ({ state: 'answered', value });

function cond(
  condition_type: ConditionType,
  operator: Operator,
  value: PackCondition['value'] = null,
  value_2: PackCondition['value_2'] = null,
  as_of_date: string | null = null,
): PackCondition {
  return {
    condition_id: 'cond_fixture',
    group_id: 'grp_fixture',
    field_id: 'f_fixture',
    condition_type,
    operator,
    value,
    value_2,
    as_of_date,
    fix_type: 'action',
  };
}

const ALL_OPERATORS: Array<[ConditionType, Operator, PackCondition['value'], PackCondition['value_2']]> = [
  ['choice', 'eq', 'a', null],
  ['choice', 'neq', 'a', null],
  ['choice', 'in', ['a', 'b'], null],
  ['choice', 'not_in', ['a', 'b'], null],
  ['multi_choice', 'contains_any', ['a'], null],
  ['multi_choice', 'contains_none', ['a'], null],
  ['flag', 'is_true', null, null],
  ['flag', 'is_false', null, null],
  ['number', 'gte', 10, null],
  ['number', 'gt', 10, null],
  ['number', 'lte', 10, null],
  ['number', 'lt', 10, null],
  ['number', 'between', 10, 20],
  ['age', 'age_gte', 18, null],
  ['age', 'age_gt', 18, null],
  ['age', 'age_lte', 18, null],
  ['age', 'age_lt', 18, null],
  ['age', 'age_between', 14, 18],
  ['document', 'has_document', null, null],
];

describe('[row 6] unknown is never a fail (ENG-2, INT-3)', () => {
  test.each(ALL_OPERATORS)('%s %s: unanswered, unknown and prefer-not-to-say give unknown', (type, op, v, v2) => {
    const c = cond(type, op, v, v2);
    expect(evaluateCondition(c, undefined, TODAY)).toBe('unknown');
    expect(evaluateCondition(c, { state: 'unknown' }, TODAY)).toBe('unknown');
    expect(evaluateCondition(c, { state: 'prefer_not_to_say' }, TODAY)).toBe('unknown');
  });

  test.each(ALL_OPERATORS)('%s %s: a value of the wrong type gives unknown, not fail', (type, op, v, v2) => {
    const wrong: AnswerValue = type === 'flag' || type === 'document' ? 'yes' : type === 'choice' ? true : false;
    expect(evaluateCondition(cond(type, op, v, v2), answered(wrong), TODAY)).toBe('unknown');
  });

  test('a malformed birth month gives unknown', () => {
    expect(evaluateCondition(cond('age', 'age_gte', 18), answered('2009-13'), TODAY)).toBe('unknown');
  });

  test('an unrecognised operator gives unknown', () => {
    const c = cond('choice', 'gte' as Operator, 'a');
    expect(evaluateCondition(c, answered('a'), TODAY)).toBe('unknown');
  });
});

describe('choice, multi-choice, flag and document operators', () => {
  test.each<[Operator, PackCondition['value'], string, string]>([
    ['eq', 'a', 'a', 'pass'],
    ['eq', 'a', 'b', 'fail'],
    ['neq', 'a', 'b', 'pass'],
    ['neq', 'a', 'a', 'fail'],
    ['in', ['a', 'b'], 'b', 'pass'],
    ['in', ['a', 'b'], 'c', 'fail'],
    ['not_in', ['a', 'b'], 'c', 'pass'],
    ['not_in', ['a', 'b'], 'a', 'fail'],
  ])('choice %s %j with %s is %s', (op, v, answer, expected) => {
    expect(evaluateCondition(cond('choice', op, v), answered(answer), TODAY)).toBe(expected);
  });

  test.each<[Operator, string[], string]>([
    ['contains_any', ['b', 'z'], 'pass'],
    ['contains_any', ['z'], 'fail'],
    ['contains_none', ['z'], 'pass'],
    ['contains_none', ['b', 'z'], 'fail'],
  ])('multi_choice %s %j is %s', (op, answer, expected) => {
    const value = answer.includes('b') ? ['b', 'c'] : ['c'];
    expect(evaluateCondition(cond('multi_choice', op, ['b']), answered(value), TODAY)).toBe(expected);
  });

  test('flags and documents', () => {
    expect(evaluateCondition(cond('flag', 'is_true'), answered(true), TODAY)).toBe('pass');
    expect(evaluateCondition(cond('flag', 'is_true'), answered(false), TODAY)).toBe('fail');
    expect(evaluateCondition(cond('flag', 'is_false'), answered(false), TODAY)).toBe('pass');
    expect(evaluateCondition(cond('flag', 'is_false'), answered(true), TODAY)).toBe('fail');
    expect(evaluateCondition(cond('document', 'has_document'), answered(true), TODAY)).toBe('pass');
    expect(evaluateCondition(cond('document', 'has_document'), answered(false), TODAY)).toBe('fail');
  });
});

describe('number ranges are compared honestly (§1.4)', () => {
  const r = (min: number | null, max: number | null) => answered({ min, max });
  test.each<[Operator, number | null, number | null, string]>([
    ['gte', 10, 20, 'pass'],
    ['gte', 1, 9, 'fail'],
    ['gte', 5, 15, 'unknown'],
    ['gte', 10, 10, 'pass'],
    ['gte', null, 9, 'fail'],
    ['gte', null, 15, 'unknown'],
    ['gt', 11, 20, 'pass'],
    ['gt', 1, 10, 'fail'],
    ['gt', 10, 11, 'unknown'],
    ['lte', 1, 10, 'pass'],
    ['lte', 11, 20, 'fail'],
    ['lte', 5, 15, 'unknown'],
    ['lte', 5, null, 'unknown'],
    ['lte', 11, null, 'fail'],
    ['lt', 1, 9, 'pass'],
    ['lt', 10, 20, 'fail'],
    ['lt', 9, 10, 'unknown'],
  ])('%s 10 with band %s to %s is %s', (op, a, b, expected) => {
    expect(evaluateCondition(cond('number', op, 10), r(a, b), TODAY)).toBe(expected);
  });

  test.each<[number | null, number | null, string]>([
    [12, 18, 'pass'],
    [10, 20, 'pass'],
    [1, 9, 'fail'],
    [21, 30, 'fail'],
    [5, 15, 'unknown'],
    [15, 25, 'unknown'],
    [null, null, 'unknown'],
  ])('between 10 and 20 with band %s to %s is %s', (a, b, expected) => {
    expect(evaluateCondition(cond('number', 'between', 10, 20), r(a, b), TODAY)).toBe(expected);
  });

  test('[row 6] limits in their raw CSV form are not read: the condition stays unknown (ADR-0020)', () => {
    const rawHigh = '20' as unknown as number;
    expect(evaluateCondition(cond('number', 'between', '10', rawHigh), r(12, 18), TODAY)).toBe('unknown');
    expect(evaluateCondition(cond('number', 'gte', '10'), r(12, 18), TODAY)).toBe('unknown');
  });

  test('[row 6] a choice list in its raw pipe form stays unknown (ADR-0020)', () => {
    expect(evaluateCondition(cond('choice', 'in', 'a|b'), answered('b'), TODAY)).toBe('unknown');
    expect(evaluateCondition(cond('choice', 'eq', ['a']), answered('a'), TODAY)).toBe('unknown');
    expect(evaluateCondition(cond('multi_choice', 'contains_any', 'a|b'), answered(['a']), TODAY)).toBe('unknown');
  });

  test('a non-numeric limit gives unknown, never a pass or a fail', () => {
    expect(evaluateCondition(cond('number', 'gte', 'many'), r(12, 18), TODAY)).toBe('unknown');
  });
});

describe('age from birth month (§1.4)', () => {
  // On 2026-11-23: born Nov 2008 turns 18 inside this month, so 17 or 18.
  test('the range runs from the last-day age to the first-day age', () => {
    expect(ageRange('2008-11', TODAY)).toEqual({ min: 17, max: 18 });
    expect(ageRange('2008-10', TODAY)).toEqual({ min: 18, max: 18 });
    expect(ageRange('2008-12', TODAY)).toEqual({ min: 17, max: 17 });
  });

  test('only the deciding month is unknown', () => {
    const c = cond('age', 'age_gte', 18);
    expect(evaluateCondition(c, answered('2008-10'), TODAY)).toBe('pass');
    expect(evaluateCondition(c, answered('2008-11'), TODAY)).toBe('unknown');
    expect(evaluateCondition(c, answered('2008-12'), TODAY)).toBe('fail');
  });

  test.each<[Operator, string, string]>([
    ['age_gt', '2007-10', 'pass'],
    ['age_gt', '2008-10', 'fail'],
    ['age_gt', '2007-11', 'unknown'],
    ['age_lte', '2008-12', 'pass'],
    ['age_lte', '2008-10', 'pass'],
    ['age_lte', '2007-10', 'fail'],
    ['age_lt', '2008-12', 'pass'],
    ['age_lt', '2008-10', 'fail'],
    ['age_lt', '2008-11', 'unknown'],
  ])('%s 18 with birth month %s is %s', (op, month, expected) => {
    expect(evaluateCondition(cond('age', op, 18), answered(month), TODAY)).toBe(expected);
  });

  test('age_between is inclusive at both ends', () => {
    const c = cond('age', 'age_between', 14, 18);
    expect(evaluateCondition(c, answered('2010-01'), TODAY)).toBe('pass');
    expect(evaluateCondition(c, answered('2013-01'), TODAY)).toBe('fail');
    expect(evaluateCondition(c, answered('2000-01'), TODAY)).toBe('fail');
  });

  test('as_of_date replaces today', () => {
    const c = cond('age', 'age_gte', 18, null, '2026-07-01');
    expect(evaluateCondition(c, answered('2008-10'), TODAY)).toBe('fail');
    expect(evaluateCondition(c, answered('2008-06'), TODAY)).toBe('pass');
  });

  test('someone born on 29 February is not yet a year older on 28 February', () => {
    expect(ageRange('2008-02', '2026-02-28')).toEqual({ min: 17, max: 18 });
    expect(ageRange('2008-02', '2026-03-01')).toEqual({ min: 18, max: 18 });
  });

  test('the month a student first certainly meets a lower bound', () => {
    expect(monthWhenAgeCertain('2009-06', 18, 'age_gte')).toBe('2027-06');
    expect(monthWhenAgeCertain('2009-06', 18, 'age_gt')).toBe('2028-06');
    expect(monthWhenAgeCertain('2009-06', 14, 'age_between')).toBe('2023-06');
  });
});
