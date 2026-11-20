#!/usr/bin/env node
// CLI over scripts/rows-lib.mjs (ADR-0013). Lead-owned.
//   node scripts/rows.mjs report        write metrics/tests.json from metrics/.raw/*
//   node scripts/rows.mjs gate <pN>     exit 0 only if gate pN's rows, stages and files are green
//   node scripts/rows.mjs gate release  row 21 + the release-check stage
//   node scripts/rows.mjs gate <v3a..v3d|v3>  v3 overhaul gates (ADR-0034)
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { evaluateGate, parseJUnit, parsePlaywright, parseVitest, report } from './rows-lib.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const RAW = path.join(ROOT, 'metrics', '.raw');

function loadResults() {
  if (!existsSync(RAW)) return [];
  const results = [];
  for (const name of readdirSync(RAW).sort()) {
    const file = path.join(RAW, name);
    try {
      if (name.startsWith('vitest') && name.endsWith('.json')) {
        results.push(...parseVitest(JSON.parse(readFileSync(file, 'utf8')), name));
      } else if (name === 'playwright.json') {
        results.push(...parsePlaywright(JSON.parse(readFileSync(file, 'utf8'))));
      } else if (name.endsWith('.xml')) {
        results.push(...parseJUnit(readFileSync(file, 'utf8'), name));
      }
    } catch (err) {
      console.error(`rows: could not read ${name}: ${err.message}`);
    }
  }
  return results;
}

function stageSet(name) {
  const file = path.join(RAW, name);
  return new Set(existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);
}

const [cmd, arg] = process.argv.slice(2);
const results = loadResults();

if (cmd === 'report') {
  const out = { generated_by: 'scripts/rows.mjs (make ci)', ...report(results) };
  mkdirSync(path.join(ROOT, 'metrics'), { recursive: true });
  writeFileSync(path.join(ROOT, 'metrics', 'tests.json'), JSON.stringify(out, null, 2) + '\n');
  const t = out.by_tier;
  const line = (k) => (t[k] ? `${k} ${t[k].green}/${t[k].total} green` : `${k} 0`);
  console.log(`rows report: ${line('MUST')}, ${line('SHOULD')}; v3 ${line('R2-MUST')}, ${line('R2-SHOULD')} (${results.length} tests seen) -> metrics/tests.json`);
} else if (cmd === 'gate' && arg) {
  const ctx = {
    stages: { passed: stageSet('passed-stages.txt'), failed: stageSet('failed-stages.txt'), skipped: stageSet('skipped-stages.txt') },
    fileExists: (p) => existsSync(path.join(ROOT, p)),
  };
  const { ok, lines } = evaluateGate(arg, results, ctx);
  console.log(`gate-${arg}: ${results.length} tests seen`);
  for (const l of lines) console.log(l);
  console.log(ok ? `gate-${arg}: PASS` : `gate-${arg}: FAIL`);
  process.exit(ok ? 0 : 1);
} else {
  console.error('usage: node scripts/rows.mjs report | gate <p0..p10|v3a..v3d|v3|release>');
  process.exit(2);
}
