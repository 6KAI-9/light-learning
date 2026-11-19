// The offline-shell provider interface (APP-1). Screens read this; the browser
// implementation in impl/ is wired at the app root (ROADMAP §7).

export type ShellState = 'unsupported' | 'installing' | 'ready' | 'failed';

export interface ShellStatus {
  state: ShellState;
  build: string | null;
  cachedFiles: number;
  totalFiles: number;
  /** A newer version has been downloaded and waits for the student to accept it (APP-3). */
  updateWaiting: boolean;
}

export interface OfflineShell {
  /** Registers the service worker and starts tracking it. Safe to call once at startup. */
  start(): void;
  /** The latest status. Returns the same object until something changes. */
  getStatus(): ShellStatus;
  /** The student said yes: the waiting version takes over and the page reloads on it. */
  applyUpdate(): void;
  /** Calls the listener after each status change, and returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
}

export const INITIAL_SHELL_STATUS: ShellStatus = {
  state: 'installing',
  build: null,
  cachedFiles: 0,
  totalFiles: 0,
  updateWaiting: false,
};
