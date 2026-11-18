import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const WORKFLOW = '.github/workflows/keep-alive.yml';
const read = () => (existsSync(WORKFLOW) ? readFileSync(WORKFLOW, 'utf8') : '');

describe('API keep-alive workflow (ADR-0007, ADR-0026)', () => {
  it('runs often enough to stop the free Render service sleeping', () => {
    // Render's free plan sleeps after 15 idle minutes.
    expect(read()).toMatch(/cron:\s*'\*\/10 \* \* \* \*'/);
  });

  it('pings the deployed health endpoint and fails visibly when it is down', () => {
    const workflow = read();
    expect(workflow).toContain('https://light-learning-api-3p53.onrender.com');
    expect(workflow).toContain('$API_URL/health');
    expect(workflow).toContain('--fail');
  });

  it('stops pinging when the review window ends', () => {
    const workflow = read();
    expect(workflow).toContain('2026-11-24T00:00:00+05:30');
    expect(workflow).toMatch(/exit 0/);
  });

  it('needs no repository permissions', () => {
    expect(read()).toMatch(/^permissions: \{\}$/m);
  });
});
