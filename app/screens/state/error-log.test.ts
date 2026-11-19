import { describe, expect, test } from 'vitest';
import { createErrorLog, ERROR_LOG_MAX, placeOf, type KeyValueStore } from './error-log';

const memoryStore = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};
const NOW = '2026-11-23T11:00:00+05:30';

describe('local error log (DEM-3)', () => {
  test('[row 28] records the time, the place and a short message', () => {
    const log = createErrorLog(memoryStore(), () => NOW);
    log.record(new TypeError('x is undefined'), '/matches');
    expect(log.list()).toEqual([{ at: NOW, where: '/matches', message: 'TypeError: x is undefined' }]);
  });
  test('[row 28] keeps only the newest entries and cuts long messages', () => {
    const log = createErrorLog(memoryStore(), () => NOW);
    for (let i = 0; i < ERROR_LOG_MAX + 5; i += 1) log.record(new Error(`e${i}`), '/');
    expect(log.list()).toHaveLength(ERROR_LOG_MAX);
    expect(log.list().at(-1)?.message).toBe(`Error: e${ERROR_LOG_MAX + 4}`);
    log.record('y'.repeat(1000), '/');
    expect(log.list().at(-1)?.message.length).toBe(200);
  });
  test('[row 28] drops IDs from the logged place', () => {
    expect(placeOf('/opportunity/opp_abc/why')).toBe('/opportunity');
    expect(placeOf('/')).toBe('/');
  });
  test('[row 28] a store that throws never causes a second failure', () => {
    const broken: KeyValueStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    const log = createErrorLog(broken, () => NOW);
    expect(() => log.record(new Error('a'), '/')).not.toThrow();
    expect(log.list()).toHaveLength(1);
    expect(createErrorLog(null, () => NOW).list()).toEqual([]);
  });
  test('[row 28] can be cleared', () => {
    const log = createErrorLog(memoryStore(), () => NOW);
    log.record(new Error('a'), '/');
    log.clear();
    expect(log.list()).toEqual([]);
  });
});
