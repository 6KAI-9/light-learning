// The bell and its panel (UI-4, NAV-1): deadline alerts for the opportunities the student matched, with an unread count.
// An alert is a sentence from the language pack; opening it marks it read, and that stays in the student's vault.
import { Bell, CalendarClock, CircleCheck, Clock, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { DeadlineAlert } from '../state/alerts';
import { useAppOptional } from '../state/AppContext';
import { useAlerts } from '../state/use-alerts';
import { useLabel } from './labels';

const SENTENCE = {
  closes: { key: 'ui.alert_closes', fallback: '{name} closes in {days} days.' },
  opens: { key: 'ui.alert_opens_soon', fallback: '{name} opens soon.' },
  open: { key: 'ui.alert_now_open', fallback: '{name} is now open.' },
} as const;

const ICON = { closes: Clock, opens: CalendarClock, open: CircleCheck } as const;

function AlertRow({ alert, read, onOpen }: { alert: DeadlineAlert; read: boolean; onOpen: () => void }) {
  const app = useAppOptional();
  const label = useLabel();
  const record = app?.pack?.opportunities.find((item) => item.opportunity_id === alert.opportunity_id);
  const name = record ? (app?.bundle?.has(record.name_key) ? app.t(record.name_key) : (record as { name_en?: string }).name_en ?? record.opportunity_id) : alert.opportunity_id;
  const sentence = SENTENCE[alert.kind];
  const Icon = ICON[alert.kind];
  return (
    <li>
      <button type="button" className={`ll-alert-row${read ? ' is-read' : ''}`} data-testid={`alert-${alert.id}`} data-read={read ? 'true' : 'false'} onClick={onOpen}>
        <Icon aria-hidden="true" size={20} />
        <span>{label(sentence.key, sentence.fallback, { name, days: alert.days ?? 0 })}</span>
        {!read && <span className="ll-alert-row__dot" aria-hidden="true" />}
      </button>
    </li>
  );
}

export function NotificationsButton() {
  const label = useLabel();
  const { alerts, unread, read, markRead } = useAlerts();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        button.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);
  return (
    <>
      <button
        type="button"
        ref={button}
        className="ll-icon-button ll-bell"
        aria-label={label('ui.notifications_unread', 'Notifications, {count} unread', { count: unread })}
        aria-expanded={open}
        data-testid="bell"
        data-unread={unread}
        onClick={() => setOpen((value) => !value)}
      >
        <Bell aria-hidden="true" />
        {unread > 0 && (
          <span className="ll-badge" aria-hidden="true" data-testid="bell-count">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="ll-panel ll-panel--small" role="dialog" aria-modal="false" aria-label={label('ui.notifications', 'Notifications')} data-testid="notifications-panel">
          <div className="ll-panel__head">
            <h2 className="ll-panel__title">{label('ui.notifications', 'Notifications')}</h2>
            <button type="button" className="ll-icon-button" aria-label={label('ui.a11y_close', 'Close')} onClick={close}>
              <X aria-hidden="true" />
            </button>
          </div>
          {alerts.length === 0 ? (
            <div className="ll-empty">
              <span className="ll-badge-icon ll-badge-icon--large">
                <Bell aria-hidden="true" size={24} />
              </span>
              <p>{label('ui.notifications_none', 'No notifications yet')}</p>
            </div>
          ) : (
            <ul className="ll-alert-list">
              {alerts.map((alert) => (
                <AlertRow key={alert.id} alert={alert} read={read(alert)} onOpen={() => void markRead(alert)} />
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
