// Spotting a new app version that is waiting (APP-3). The waiting worker never takes over by itself:
// the student is asked first, and only an accepted update tells it to skip waiting.
export interface WorkerLike {
  state: string;
  addEventListener(type: 'statechange', listener: () => void): void;
}

export interface RegistrationLike {
  waiting: WorkerLike | null;
  installing: WorkerLike | null;
  addEventListener(type: 'updatefound', listener: () => void): void;
}

/**
 * Calls `onWaiting` when a new version has finished installing and an older one is still running the page.
 * On a first install there is no running version, so nothing is announced.
 */
export function watchForUpdate(registration: RegistrationLike, hasController: () => boolean, onWaiting: () => void): void {
  if (registration.waiting && hasController()) onWaiting();
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && hasController()) onWaiting();
    });
  });
}
