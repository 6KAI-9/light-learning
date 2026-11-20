// Gives the shell the offline-shell provider, so it also works on screens outside the student app.
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { OfflineShell, ShellStatus } from '../../providers/offline';

interface Chrome {
  shell: OfflineShell;
}

const ChromeContext = createContext<Chrome | null>(null);

export function ChromeProvider({ shell, children }: { shell: OfflineShell; children: ReactNode }) {
  return <ChromeContext.Provider value={{ shell }}>{children}</ChromeContext.Provider>;
}

export function useChrome(): Chrome {
  const value = useContext(ChromeContext);
  if (!value) throw new Error('useChrome must be used inside ChromeProvider');
  return value;
}

export function useShellState(): ShellStatus {
  const { shell } = useChrome();
  return useSyncExternalStore(shell.subscribe, shell.getStatus);
}
