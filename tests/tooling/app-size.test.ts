// Row 35 (APP-4): the app code a phone downloads stays under 400 KB compressed (ADR-0037). This test makes its
// own production build in a temporary folder, so it never measures a stale dist/, and measures it
// with the same function `make size` and `make gate-p7` use. Lead-owned.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
// @ts-expect-error -- plain ESM module without type declarations
import { BUDGET_BYTES as BUDGET, measureAppSize as measure } from '../../scripts/size-budget.mjs';

type Measured = { total: number; files: { file: string; gzip_bytes: number }[] };
const BUDGET_BYTES = BUDGET as number;
const measureAppSize = measure as (dir: string) => Measured;

const ROOT = path.resolve(import.meta.dirname, '../..');
let outDir = '';

beforeAll(() => {
  outDir = mkdtempSync(path.join(tmpdir(), 'll-size-'));
  execFileSync('npx', ['vite', 'build', '--config', 'vite.config.ts', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'], {
    cwd: ROOT,
    stdio: 'pipe',
    // Vitest sets NODE_ENV=test, which would bundle React's development build. Measure what ships.
    env: { ...process.env, NODE_ENV: 'production' },
  });
}, 120_000);

afterAll(() => {
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

describe('app download size (APP-4)', () => {
  test('[row 35] the JS, CSS and HTML of a fresh production build stay under 400 KB gzip (ADR-0037)', () => {
    const { total, files } = measureAppSize(outDir);
    // A build with no script would pass any budget, so prove the measurement saw the real app.
    expect(files.some((f) => f.file.endsWith('.js') && f.file.includes('assets'))).toBe(true);
    expect(files.some((f) => f.file.endsWith('index.html'))).toBe(true);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(BUDGET_BYTES);
  });

  test('[row 35] data packs and audio are not counted as app code', () => {
    const { files } = measureAppSize(outDir);
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(f.file.split(path.sep)).not.toContain('packs');
      expect(f.file.split(path.sep)).not.toContain('audio');
    }
  });

  test('the budget is the PRD figure: 400 KB read as 400,000 bytes gzip (ADR-0037)', () => {
    expect(BUDGET_BYTES).toBe(400_000);
  });
});
