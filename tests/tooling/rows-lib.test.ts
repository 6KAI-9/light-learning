// Proves the row mapping and gate evaluation in scripts/rows-lib.mjs (ADR-0013).
import { describe, expect, test } from 'vitest';
// @ts-expect-error -- plain ESM module without type declarations
import * as lib from '../../scripts/rows-lib.mjs';

type Result = { runner: string; source: string; file: string; title: string; status: string };
const r = (runner: string, title: string, status = 'passed'): Result => ({ runner, source: 't', file: 'f', title, status });
const noStages = { passed: new Set<string>(), failed: new Set<string>(), skipped: new Set<string>() };
const ctx = (stages = noStages, files: string[] = []) => ({ stages, fileExists: (p: string) => files.includes(p) });

describe('row tags', () => {
  test('TypeScript [row N] and Python row_N_ tags are read, and row 1 is not row 12', () => {
    expect([...lib.tagsOf('[row 4] [row 9] Lakshmi timing').rows]).toEqual([4, 9]);
    expect([...lib.tagsOf('tests.api.test_sync::test_row_14_double_send').rows]).toEqual([14]);
    expect([...lib.tagsOf('test_row_1_offline[param]').rows]).toEqual([1]);
    expect(lib.tagsOf('[row 12] summary').rows.has(1)).toBe(false);
    expect(lib.tagsOf('test_arrow_14_thing').rows.size).toBe(0);
  });

  test('the matrix has 27 MUST rows, 11 SHOULD rows and 18 demo-path rows', () => {
    expect(lib.MUST_ROWS).toHaveLength(27);
    expect(lib.MUST_ROWS).not.toContain(16);
    expect(lib.SHOULD_ROWS).toHaveLength(11);
    expect(lib.DEMO_PATH_ROWS).toHaveLength(18);
  });
});

describe('result parsers', () => {
  test('Vitest JSON', () => {
    const json = { testResults: [{ name: 'a.test.ts', assertionResults: [
      { fullName: 'engine [row 4] eligible', title: '[row 4] eligible', ancestorTitles: ['engine'], status: 'passed' },
      { fullName: 'engine [row 6] unknown', title: '[row 6] unknown', ancestorTitles: ['engine'], status: 'pending' },
    ] }] };
    expect(lib.parseVitest(json).map((x: Result) => x.status)).toEqual(['passed', 'skipped']);
  });

  test('Playwright JSON keeps describe titles and maps unexpected to failed', () => {
    const json = { suites: [{ title: 'offline.spec.ts', specs: [], suites: [{ title: '[row 1] offline', specs: [
      { title: 'reloads with the server stopped', file: 'offline.spec.ts', tests: [{ status: 'unexpected' }] },
    ] }] }] };
    const [only] = lib.parsePlaywright(json);
    expect(only.title).toContain('[row 1]');
    expect(only.status).toBe('failed');
  });

  test('pytest JUnit XML', () => {
    const xml = '<testsuite><testcase classname="tests.api.test_sync" name="test_row_14_ok" time="0.1"/>' +
      '<testcase classname="tests.api.test_sync" name="test_row_15_leak"><failure message="x">boom</failure></testcase>' +
      '<testcase classname="t" name="test_row_18_skip"><skipped/></testcase></testsuite>';
    expect(lib.parseJUnit(xml).map((x: Result) => x.status)).toEqual(['passed', 'failed', 'skipped']);
  });
});

describe('gates never pass on missing or skipped tests', () => {
  test('gate-p1 fails with no tests and no pack build', () => {
    const out = lib.evaluateGate('p1', [], ctx());
    expect(out.ok).toBe(false);
    expect(out.lines.join('\n')).toContain('no tagged test');
  });

  test('a skipped test makes its row red', () => {
    expect(lib.rowStatus([r('vitest', '[row 4] a'), r('vitest', '[row 4] b', 'skipped')], 4).status).toBe('red');
  });

  test('runner scoping: a red e2e test for row 8 does not block gate-p1, which counts only Vitest and pytest', () => {
    const results = [4, 6, 7, 9, 2, 15].map((n) => r('vitest', `[row ${n}] ok`));
    results.push(r('pytest', 'm::test_row_8_build_fails_without_quote'), r('playwright', '[row 8] why screen', 'failed'));
    const stages = { passed: new Set(['build-pack', 'coverage']), failed: new Set<string>(), skipped: new Set<string>() };
    expect(lib.evaluateGate('p1', results, ctx(stages)).ok).toBe(true);
  });

  test('a required stage that was skipped fails the gate', () => {
    const results = [4, 6, 7, 9, 2, 15].map((n) => r('vitest', `[row ${n}] ok`));
    results.push(r('pytest', 'm::test_row_8_ok'));
    const stages = { passed: new Set(['coverage']), failed: new Set<string>(), skipped: new Set(['build-pack']) };
    const out = lib.evaluateGate('p1', results, ctx(stages));
    expect(out.ok).toBe(false);
    expect(out.lines.join('\n')).toContain('SKIPPED');
  });

  test('an optional row fails the gate only when it has a failing test', () => {
    const base = [19, 20, 26].map((n) => r('vitest', `[row ${n}] ok`));
    const stages = { passed: new Set(['completeness']), failed: new Set<string>(), skipped: new Set<string>() };
    expect(lib.evaluateGate('p3', base, ctx(stages)).ok).toBe(true);
    expect(lib.evaluateGate('p3', [...base, r('playwright', '[row 32] telugu', 'failed')], ctx(stages)).ok).toBe(false);
  });

  test('gate-p8 requires the field-test results file', () => {
    const all = lib.MUST_ROWS.map((n: number) => r('vitest', `[row ${n}] ok`));
    expect(lib.evaluateGate('p8', all, ctx()).ok).toBe(false);
    expect(lib.evaluateGate('p8', all, ctx(noStages, ['metrics/field-test.json'])).ok).toBe(true);
  });

  test('the report counts rows by tier', () => {
    const out = lib.report([r('vitest', '[row 4] ok'), r('vitest', '[row 31] ok')]);
    expect(out.by_tier.MUST.green).toBe(1);
    expect(out.by_tier.MUST.none).toBe(26);
    expect(out.by_tier.SHOULD.green).toBe(1);
    expect(out.rows[4].demo_path).toBe(true);
  });
});

// A test file that crashes on load reports no tagged tests, so its rows could look green from
// other files. Found at the P1 hard stop (ADR-0028): personas.test.ts crashed and gate-p1 passed.
describe('crashed suites never give a false PASS', () => {
  const p1Green = () => {
    const results = [4, 6, 7, 9, 2, 15].map((n) => r('vitest', `[row ${n}] ok`));
    results.push(r('pytest', 'm::test_row_8_build_fails_without_quote'));
    return results;
  };
  const stages = { passed: new Set(['build-pack', 'coverage']), failed: new Set<string>(), skipped: new Set<string>() };

  test('a Vitest file that failed with no failed test is recorded as crashed', () => {
    const json = { testResults: [{ name: 'personas.test.ts', status: 'failed', message: 'TypeError: x', assertionResults: [] }] };
    const [only] = lib.parseVitest(json);
    expect(only).toMatchObject({ status: 'failed', crashed: true, file: 'personas.test.ts' });
  });

  test('a Vitest file whose tests ran keeps its own results and is not crashed', () => {
    const json = { testResults: [{ name: 'a.test.ts', status: 'failed', assertionResults: [
      { fullName: '[row 4] x', title: '[row 4] x', status: 'failed' },
    ] }] };
    expect(lib.parseVitest(json).some((x: { crashed?: boolean }) => x.crashed)).toBe(false);
  });

  test('a pytest collection error is recorded as crashed', () => {
    const xml = '<testsuite><testcase classname="" name="tests.api.test_sync" time="0"><error message="collection failure">boom</error></testcase></testsuite>';
    expect(lib.parseJUnit(xml)[0]).toMatchObject({ status: 'failed', crashed: true });
  });

  test('a Playwright load error is recorded as crashed', () => {
    const json = { suites: [], errors: [{ message: 'SyntaxError in hindi.spec.ts', location: { file: 'hindi.spec.ts' } }] };
    expect(lib.parsePlaywright(json)).toEqual([expect.objectContaining({ status: 'failed', crashed: true })]);
  });

  test('any crashed suite fails the gate even when every required row is green', () => {
    const results = [...p1Green(), { runner: 'vitest', source: 'vitest-data', file: 'personas.test.ts', title: 'suite crashed on load', status: 'failed', crashed: true }];
    const out = lib.evaluateGate('p1', results, ctx(stages));
    expect(out.ok).toBe(false);
    expect(out.lines.join('\n')).toContain('personas.test.ts');
  });

  test('without a crash the same results still pass', () => {
    expect(lib.evaluateGate('p1', p1Green(), ctx(stages)).ok).toBe(true);
  });
});
