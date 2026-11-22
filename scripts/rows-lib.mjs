// Map test results to behavioural-matrix rows and evaluate phase gates (ADR-0013).
// Lead-owned. Pure functions only; scripts/rows.mjs does the file I/O.
// Tests: tests/tooling/rows-lib.test.ts.

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const MUST_ROWS = [...range(1, 15), ...range(17, 28)];
export const SHOULD_ROWS = [16, ...range(29, 38)];
export const DEMO_PATH_ROWS = [1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 14, 15, 17, 19, 21, 22, 24, 27];

// v3 overhaul rows (docs/FEATURES_V3.md, PRD §12, ADR-0034). Kept apart from MUST_ROWS and
// SHOULD_ROWS so `allMust` and every gate-pN mean exactly what they meant before v3.
export const V3_MUST_ROWS = range(39, 59);
export const V3_SHOULD_ROWS = range(60, 68);
// Rows green in the v3 baseline `make ci` (Fri 20 Nov 2026, HEAD 8006e9d; docs/STATE.md, Lead,
// "v3 baseline"): every row except 30, which is human-only. Every v3 gate requires them, so no
// row green at baseline can go red. Lead edits this only with a DECISIONS.md entry.
export const V3_BASELINE_ROWS = [...range(1, 29), ...range(31, 38)];

// MUST rows descoped by ADR (ROADMAP §1.5) and SHOULD rows cut (§15). Lead edits these
// only together with the matching DECISIONS.md entry: { <row>: 'ADR-00xx' }.
export const DESCOPED = { 59: 'ADR-0041' };
export const CUT = { 60: 'ADR-0044', 62: 'ADR-0046', 63: 'ADR-0046', 67: 'ADR-0046', 68: 'ADR-0046' };

const req = (row, runners) => ({ row, runners });

// Mirrors ROADMAP §15's machine-gate column and docs/TEST_PLAN.md.
export const PHASES = {
  p0: { rows: [req(1, ['playwright'])], stages: ['e2e', 'urls'] },
  p1: {
    rows: [req(4), req(6), req(7), req(9), req(8, ['vitest', 'pytest']), req(2, ['vitest']), req(15, ['vitest'])],
    optional: [37],
    stages: ['build-pack', 'coverage'],
  },
  p2: {
    rows: [req(1), req(2), req(3), req(5), req(10), req(11), req(25), req(8, ['playwright'])],
    optional: [29, 31, 36],
  },
  p3: { rows: [req(19), req(20), req(26)], optional: [32], stages: ['completeness'] },
  p4: { rows: [req(12), req(13)], optional: [30, 38] },
  p5: { rows: [req(14), req(15), req(17), req(18)], optional: [16, 33], stages: ['openapi-check'] },
  p6: { rows: [req(22), req(23), req(24)] },
  p7: { allMust: true, optional: [34, 35], stages: ['release-check', 'size-budget-enforced'] },
  p8: { allMust: true, files: ['metrics/field-test.json'] },
  p9: { citi: true },
  p10: { allMust: true, stages: ['release-check'] },
  release: { rows: [req(21)], stages: ['release-check'] },
  // v3 gates (ADR-0034): one per phase A–D, then all R2-MUST rows with the SHOULD pass optional.
  v3a: v3Gate(range(39, 46)),
  v3b: v3Gate(range(47, 52)),
  v3c: v3Gate(range(53, 56)),
  v3d: v3Gate(range(57, 59)),
  v3: { ...v3Gate(V3_MUST_ROWS), optional: V3_SHOULD_ROWS },
};

function v3Gate(rows) {
  return { rows: [...V3_BASELINE_ROWS, ...rows].map((row) => req(row)) };
}

const TS_ROW = /\[row (\d+)\]/g;
const PY_ROW = /(?:^|[^A-Za-z0-9])row_(\d+)(?=[^0-9]|$)/g;
const TS_CITI = /\[citi ([\w.-]+)\]/g;
const PY_CITI = /(?:^|[^A-Za-z0-9])citi_([a-z0-9]+)(?=_|[^a-z0-9]|$)/g;

export function tagsOf(title) {
  const rows = new Set();
  const citi = new Set();
  for (const m of title.matchAll(TS_ROW)) rows.add(Number(m[1]));
  for (const m of title.matchAll(PY_ROW)) rows.add(Number(m[1]));
  for (const m of title.matchAll(TS_CITI)) citi.add(m[1]);
  for (const m of title.matchAll(PY_CITI)) citi.add(m[1]);
  return { rows, citi };
}

// Vitest JSON reporter (Jest-compatible shape).
export function parseVitest(json, source = 'vitest') {
  const out = [];
  for (const file of json.testResults ?? []) {
    for (const a of file.assertionResults ?? []) {
      const title = a.fullName || [...(a.ancestorTitles ?? []), a.title].join(' ');
      const status = a.status === 'passed' ? 'passed' : a.status === 'failed' ? 'failed' : 'skipped';
      out.push({ runner: 'vitest', source, file: file.name, title, status });
    }
    // A file that failed with no failed test crashed on load: its tagged tests never ran.
    const anyFailed = (file.assertionResults ?? []).some((a) => a.status === 'failed');
    if (file.status === 'failed' && !anyFailed) {
      out.push({ runner: 'vitest', source, file: file.name, title: 'suite crashed on load', status: 'failed', crashed: true });
    }
  }
  return out;
}

// Playwright JSON reporter: nested suites -> specs -> tests (one per project).
export function parsePlaywright(json) {
  const out = [];
  const walk = (suite, titles) => {
    const here = suite.title ? [...titles, suite.title] : titles;
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const status = t.status === 'expected' ? 'passed' : t.status === 'skipped' ? 'skipped' : 'failed';
        out.push({ runner: 'playwright', source: 'playwright', file: spec.file, title: [...here, spec.title].join(' › '), status });
      }
    }
    for (const child of suite.suites ?? []) walk(child, here);
  };
  for (const s of json.suites ?? []) walk(s, []);
  for (const e of json.errors ?? []) {
    const file = e.location?.file ?? 'playwright';
    out.push({ runner: 'playwright', source: 'playwright', file, title: 'suite crashed on load', status: 'failed', crashed: true });
  }
  return out;
}

const attr = (attrs, name) => {
  const m = attrs.match(new RegExp(`\\b${name}="([^"]*)"`));
  return m ? m[1] : '';
};

// pytest --junitxml output.
export function parseJUnit(xml, source = 'pytest') {
  const out = [];
  const re = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
  for (const m of xml.matchAll(re)) {
    const attrs = m[1];
    const body = m[2] ?? '';
    const status = /<(failure|error)\b/.test(body) ? 'failed' : /<skipped\b/.test(body) ? 'skipped' : 'passed';
    const classname = attr(attrs, 'classname');
    const name = attr(attrs, 'name');
    const crashed = classname === '' && /<error\b[^>]*collection failure/.test(body);
    out.push({ runner: 'pytest', source, file: classname || name, title: `${classname}::${name}`, status, ...(crashed ? { crashed } : {}) });
  }
  return out;
}

export function rowStatus(results, row, runners) {
  const tests = results.filter(
    (r) => tagsOf(r.title).rows.has(row) && (!runners || runners.includes(r.runner)),
  );
  const count = (s) => tests.filter((t) => t.status === s).length;
  const passed = count('passed');
  const failed = count('failed');
  const skipped = count('skipped');
  const status = tests.length === 0 ? 'none' : failed || skipped ? 'red' : 'green';
  return { tests: tests.length, passed, failed, skipped, status };
}

function tierOf(row) {
  if (MUST_ROWS.includes(row)) return 'MUST';
  if (V3_MUST_ROWS.includes(row)) return 'R2-MUST';
  if (V3_SHOULD_ROWS.includes(row)) return 'R2-SHOULD';
  return 'SHOULD';
}

// metrics/tests.json: matrix rows passed, by tier (PRD §8.1). v3 rows get their own tiers.
export function report(results) {
  const rows = {};
  const byTier = {};
  for (const row of [...MUST_ROWS, ...SHOULD_ROWS, ...V3_MUST_ROWS, ...V3_SHOULD_ROWS].sort((a, b) => a - b)) {
    const tier = tierOf(row);
    const s = rowStatus(results, row);
    const status = DESCOPED[row] ? 'descoped' : CUT[row] ? 'cut' : s.status;
    rows[row] = { tier, demo_path: DEMO_PATH_ROWS.includes(row), ...s, status, adr: DESCOPED[row] ?? CUT[row] ?? null };
    byTier[tier] ??= { total: 0, green: 0, red: 0, none: 0, descoped: 0, cut: 0 };
    byTier[tier].total += 1;
    byTier[tier][status] += 1;
  }
  return { rows, by_tier: byTier, tests_seen: results.length };
}

// Evaluate one gate. ctx: { stages: {passed:Set, failed:Set, skipped:Set}, fileExists(path) }.
export function evaluateGate(phase, results, ctx) {
  const spec = PHASES[phase];
  if (!spec) return { ok: false, lines: [`unknown gate "${phase}" (known: ${Object.keys(PHASES).join(', ')})`] };
  const lines = [];
  let ok = true;

  // A crashed suite hides its rows' results, so no gate can pass while one exists (ADR-0028).
  for (const c of results.filter((x) => x.crashed)) {
    ok = false;
    lines.push(`  RED   suite crashed on load: ${c.file} (${c.source}); its rows cannot be counted`);
  }

  const required = spec.allMust ? MUST_ROWS.map((row) => req(row)) : (spec.rows ?? []);
  for (const { row, runners } of required) {
    if (DESCOPED[row]) {
      lines.push(`  row ${row}: descoped by ${DESCOPED[row]}`);
      continue;
    }
    const s = rowStatus(results, row, runners);
    const scope = runners ? ` (${runners.join('+')})` : '';
    const good = s.status === 'green';
    if (!good) ok = false;
    const why = s.status === 'none' ? 'no tagged test' : `${s.passed} passed, ${s.failed} failed, ${s.skipped} skipped`;
    lines.push(`  ${good ? 'GREEN' : 'RED  '} row ${row}${scope}: ${why}`);
  }

  for (const row of spec.optional ?? []) {
    if (CUT[row] || DESCOPED[row]) {
      lines.push(`  row ${row} (optional): cut by ${CUT[row] ?? DESCOPED[row]}`);
      continue;
    }
    const s = rowStatus(results, row);
    if (s.status === 'red') ok = false;
    const label = s.status === 'none' ? 'not built' : s.status.toUpperCase();
    lines.push(`  ${s.status === 'red' ? 'RED  ' : '     '} row ${row} (optional): ${label}`);
  }

  if (spec.citi) {
    const citi = results.filter((r) => tagsOf(r.title).citi.size > 0);
    const bad = citi.filter((r) => r.status !== 'passed');
    if (bad.length) ok = false;
    lines.push(
      citi.length === 0
        ? '  no [citi …] tests yet: nothing new from Citi to prove (check docs/BRIEF.md "PoC window additions")'
        : `  citi tests: ${citi.length - bad.length}/${citi.length} passing`,
    );
  }

  for (const stage of spec.stages ?? []) {
    if (stage === 'size-budget-enforced' && CUT[35]) {
      lines.push(`  stage ${stage}: skipped, row 35 cut by ${CUT[35]}`);
      continue;
    }
    const passed = ctx.stages.passed.has(stage) && !ctx.stages.failed.has(stage);
    if (!passed) ok = false;
    const state = ctx.stages.failed.has(stage)
      ? 'FAILED'
      : ctx.stages.skipped.has(stage)
        ? 'SKIPPED (entry point not built yet)'
        : ctx.stages.passed.has(stage)
          ? 'passed'
          : 'did not run';
    lines.push(`  ${passed ? 'GREEN' : 'RED  '} stage ${stage}: ${state}`);
  }

  for (const file of spec.files ?? []) {
    const exists = ctx.fileExists(file);
    if (!exists) ok = false;
    lines.push(`  ${exists ? 'GREEN' : 'RED  '} file ${file}: ${exists ? 'present' : 'missing'}`);
  }

  return { ok, lines };
}
