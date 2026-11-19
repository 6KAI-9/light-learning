import { describe, expect, test } from 'vitest';
import { watchForUpdate, type RegistrationLike, type WorkerLike } from './update-watch';

function worker(state = 'installing') {
  let listener: (() => void) | null = null;
  const w: WorkerLike & { finish(next: string): void } = {
    state,
    addEventListener: (_t, l) => void (listener = l),
    finish(next) {
      w.state = next;
      listener?.();
    },
  };
  return w;
}
function registration(waiting: WorkerLike | null = null) {
  let found: (() => void) | null = null;
  const reg: RegistrationLike & { installing: WorkerLike | null; found(): void } = {
    waiting,
    installing: null,
    addEventListener: (_t, l) => void (found = l),
    found: () => found?.(),
  };
  return reg;
}

describe('update prompt (APP-3)', () => {
  test('[row 34] a worker that finishes installing while an old version runs is announced', () => {
    const reg = registration();
    let calls = 0;
    watchForUpdate(reg, () => true, () => (calls += 1));
    const next = worker();
    reg.installing = next;
    reg.found();
    expect(calls).toBe(0);
    next.finish('installed');
    expect(calls).toBe(1);
  });
  test('[row 34] a first install, with no running version, is not announced', () => {
    const reg = registration();
    let calls = 0;
    watchForUpdate(reg, () => false, () => (calls += 1));
    const first = worker();
    reg.installing = first;
    reg.found();
    first.finish('installed');
    expect(calls).toBe(0);
  });
  test('[row 34] a version already waiting at start is announced once', () => {
    let calls = 0;
    watchForUpdate(registration(worker('installed')), () => true, () => (calls += 1));
    expect(calls).toBe(1);
  });
  test('[row 34] other states of the new worker announce nothing', () => {
    const reg = registration();
    let calls = 0;
    watchForUpdate(reg, () => true, () => (calls += 1));
    const next = worker();
    reg.installing = next;
    reg.found();
    next.finish('activating');
    expect(calls).toBe(0);
  });
});
