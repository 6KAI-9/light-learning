import { describe, expect, test } from 'vitest';
import type { PackProgress } from '../../providers/packs';
import { fetchInBackground } from './background-fetch';

const result = (state: 'ready' | 'failed'): PackProgress => ({ packId: 'p', state, doneFiles: 0, totalFiles: 0, downloadedFiles: 0 });

describe('background fetch (APP-1, CONTRACTS §4.5)', () => {
  test('[row 1] reports ready once the rest of the pack arrives', async () => {
    const seen: boolean[] = [];
    await fetchInBackground({
      ensure: async () => result('ready'),
      report: (complete) => seen.push(complete),
      waitToRetry: async () => true,
    });
    expect(seen).toEqual([true]);
  });

  test('[row 1] keeps retrying a failed fetch until it is ready, reporting not ready meanwhile', async () => {
    const outcomes = ['failed', 'failed', 'ready'] as const;
    let call = 0;
    const seen: boolean[] = [];
    let waits = 0;
    await fetchInBackground({
      ensure: async () => result(outcomes[call++] ?? 'ready'),
      report: (complete) => seen.push(complete),
      waitToRetry: async () => {
        waits += 1;
        return true;
      },
    });
    expect(call).toBe(3);
    expect(waits).toBe(2);
    expect(seen).toEqual([false, false, true]);
  });

  test('stops quietly when told to stop waiting', async () => {
    const seen: boolean[] = [];
    await fetchInBackground({
      ensure: async () => result('failed'),
      report: (complete) => seen.push(complete),
      waitToRetry: async () => false,
    });
    expect(seen).toEqual([false]);
  });

  test('a throwing fetch counts as a failed attempt', async () => {
    let call = 0;
    const seen: boolean[] = [];
    await fetchInBackground({
      ensure: async () => {
        call += 1;
        if (call === 1) throw new Error('network down');
        return result('ready');
      },
      report: (complete) => seen.push(complete),
      waitToRetry: async () => true,
    });
    expect(seen).toEqual([false, true]);
  });
});
