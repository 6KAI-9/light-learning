// Browser implementation of the offline shell: registers /sw.js and asks it how much of
// the app shell is stored on this phone.
import { watchForUpdate } from './update-watch';
import { INITIAL_SHELL_STATUS, type OfflineShell, type ShellStatus } from '../index';

const STATUS_TIMEOUT_MS = 3000;
const POLL_INTERVAL_MS = 500;
const MAX_POLLS = 120;

interface StatusReply {
  type: 'LL_SHELL_STATUS';
  build: string;
  cachedFiles: number;
  totalFiles: number;
}

function askWorker(worker: ServiceWorker): Promise<StatusReply | null> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), STATUS_TIMEOUT_MS);
    channel.port1.onmessage = (event: MessageEvent<StatusReply>) => {
      clearTimeout(timer);
      resolve(event.data);
    };
    worker.postMessage({ type: 'LL_SHELL_STATUS' }, [channel.port2]);
  });
}

export function createBrowserOfflineShell(): OfflineShell {
  let status: ShellStatus = INITIAL_SHELL_STATUS;
  let started = false;
  let accepted = false;
  let waiting: ServiceWorkerRegistration | null = null;
  const listeners = new Set<() => void>();

  const publish = (next: ShellStatus): void => {
    const same =
      next.state === status.state &&
      next.build === status.build &&
      next.cachedFiles === status.cachedFiles &&
      next.totalFiles === status.totalFiles &&
      next.updateWaiting === status.updateWaiting;
    if (same) return;
    status = next;
    listeners.forEach((listener) => listener());
  };

  const refresh = async (): Promise<boolean> => {
    const worker = navigator.serviceWorker.controller;
    if (!worker) return false;
    const reply = await askWorker(worker);
    if (!reply) return false;
    const complete = reply.totalFiles > 0 && reply.cachedFiles >= reply.totalFiles;
    publish({
      state: complete ? 'ready' : 'installing',
      updateWaiting: status.updateWaiting,
      build: reply.build,
      cachedFiles: reply.cachedFiles,
      totalFiles: reply.totalFiles,
    });
    return complete;
  };

  const track = async (): Promise<void> => {
    for (let poll = 0; poll < MAX_POLLS; poll += 1) {
      if (await refresh()) return;
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }
  };

  const register = async (): Promise<void> => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      waiting = registration;
      watchForUpdate(registration, () => navigator.serviceWorker.controller !== null, () => publish({ ...status, updateWaiting: true }));
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        // Only an accepted update reloads the page; the first install takes control quietly.
        if (accepted) window.location.reload();
        else void track();
      });
      if (navigator.onLine) void registration.update().catch(() => undefined);
      await track();
    } catch {
      // A page already served by a working service worker stays usable offline, where
      // the registration request itself is expected to fail.
      if (!navigator.serviceWorker.controller) publish({ ...status, state: 'failed' });
      else await track();
    }
  };

  return {
    start() {
      if (started) return;
      started = true;
      if (!('serviceWorker' in navigator)) {
        publish({ ...status, state: 'unsupported' });
        return;
      }
      void register();
    },
    getStatus: () => status,
    applyUpdate() {
      accepted = true;
      waiting?.waiting?.postMessage({ type: 'LL_SKIP_WAITING' });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
