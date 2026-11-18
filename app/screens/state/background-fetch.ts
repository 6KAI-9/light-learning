// Fetches the rest of a pack (the audio) while the screens already work, and keeps trying until it is
// all stored, so "Ready offline" is only shown when it is true (APP-1, CONTRACTS §4.5).
import type { PackProgress } from '../../providers/packs';

export interface BackgroundFetch {
  /** Stores every file of the pack that is still missing. */
  ensure(): Promise<PackProgress>;
  /** Told after each attempt whether the pack is now completely on the phone. */
  report(complete: boolean): void;
  /** Resolves true when another attempt is worth making (back online, or after a pause), false to give up. */
  waitToRetry(): Promise<boolean>;
}

export async function fetchInBackground(job: BackgroundFetch): Promise<void> {
  for (;;) {
    const ready = await job
      .ensure()
      .then((progress) => progress.state === 'ready')
      .catch(() => false);
    job.report(ready);
    if (ready) return;
    if (!(await job.waitToRetry())) return;
  }
}

/** Waits for the connection to return, or for a pause, whichever comes first. Gives up if cancelled. */
export function waitForConnectionOrPause(signal: AbortSignal, pauseMs = 30_000): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const done = (again: boolean) => {
      clearTimeout(timer);
      window.removeEventListener('online', onOnline);
      signal.removeEventListener('abort', onAbort);
      resolve(again);
    };
    const onOnline = () => done(true);
    const onAbort = () => done(false);
    const timer = setTimeout(() => done(true), pauseMs);
    window.addEventListener('online', onOnline);
    signal.addEventListener('abort', onAbort);
  });
}
