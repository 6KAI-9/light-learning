import { useSyncExternalStore } from 'react';
import type { OfflineShell, ShellState } from '../providers/offline';

const VIEW: Record<ShellState, { icon: string; text: string; tone: string }> = {
  ready: { icon: '✓', text: 'App saved on this phone', tone: 'good' },
  installing: { icon: '…', text: 'Saving the app on this phone', tone: 'warn' },
  failed: { icon: '!', text: 'Could not save the app yet', tone: 'bad' },
  unsupported: { icon: '!', text: 'This browser cannot save the app', tone: 'bad' },
};

export function useShellStatus(shell: OfflineShell) {
  return useSyncExternalStore(shell.subscribe, shell.getStatus);
}

export function ShellStatusBadge({ shell }: { shell: OfflineShell }) {
  const status = useShellStatus(shell);
  const view = VIEW[status.state];
  return (
    <p
      className={`ll-status ll-status--${view.tone}`}
      role="status"
      data-testid="shell-status"
      data-state={status.state}
    >
      <span aria-hidden="true">{view.icon}</span>
      {view.text}
    </p>
  );
}
