import { Check, Clock, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import type { OfflineShell, ShellState } from '../providers/offline';

const VIEW: Record<ShellState, { Icon: LucideIcon; text: string; tone: string }> = {
  ready: { Icon: Check, text: 'App saved on this phone', tone: 'good' },
  installing: { Icon: Clock, text: 'Saving the app on this phone', tone: 'warn' },
  failed: { Icon: TriangleAlert, text: 'Could not save the app yet', tone: 'bad' },
  unsupported: { Icon: TriangleAlert, text: 'This browser cannot save the app', tone: 'bad' },
};

export function useShellStatus(shell: OfflineShell) {
  return useSyncExternalStore(shell.subscribe, shell.getStatus);
}

export function ShellStatusBadge({ shell }: { shell: OfflineShell }) {
  const status = useShellStatus(shell);
  const view = VIEW[status.state];
  return (
    <p
      className={`ll-chip ll-chip--${view.tone === 'warn' ? 'near' : view.tone}`}
      role="status"
      data-testid="shell-status"
      data-state={status.state}
    >
      <view.Icon aria-hidden="true" size={16} />
      {view.text}
    </p>
  );
}
