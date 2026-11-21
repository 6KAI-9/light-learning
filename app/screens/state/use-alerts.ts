// The student's deadline alerts and which of them have been opened (NAV-1). Without an unlocked profile there are none.
import { useCallback, useMemo } from 'react';
import { istDate } from '../../core';
import { computeAlerts, isRead, markAlertRead, type DeadlineAlert } from './alerts';
import { useAppOptional } from './AppContext';

export function useAlerts() {
  const app = useAppOptional();
  const evaluation = app?.evaluation ?? null;
  const state = app?.session?.state ?? null;
  const update = app?.update;
  const today = app ? istDate(app.now()) : null;
  const alerts = useMemo(() => (evaluation && today ? computeAlerts(evaluation, today) : []), [evaluation, today]);
  const read = useCallback((alert: DeadlineAlert) => (state ? isRead(state, alert) : true), [state]);
  const markRead = useCallback((alert: DeadlineAlert) => update?.((current) => markAlertRead(current, alert.id)) ?? Promise.resolve(), [update]);
  const unread = alerts.filter((alert) => !read(alert)).length;
  return { alerts, unread, read, markRead };
}
