// Parts shared by the student screens. Every meaning here is carried by a shape or picture
// and by words, never by colour alone (PRD §7).
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { GapParam, Status } from '../../core';
import type { SlotValues } from '../../providers/language';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';

export function useVoiceStatus() {
  const { voice } = useApp().services;
  return useSyncExternalStore(voice.subscribe, voice.getStatus);
}

/** Speaks an item whenever it comes on screen (INT-1). */
export function useSpeakOnShow(key: string | null, values?: SlotValues) {
  const { say, bundle } = useApp();
  const signature = JSON.stringify(values ?? null);
  useEffect(() => {
    if (key) say(key, signature === 'null' ? undefined : (JSON.parse(signature) as SlotValues));
    // `say` changes on every render, so the spoken item itself is what triggers this.
  }, [key, signature, bundle]);
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

export function formatParams(params: GapParam[], locale: string): SlotValues {
  const values: SlotValues = {};
  for (const param of params) values[param.name] = formatSlot(param.kind, param.value, locale);
  return values;
}

export function formatSlot(kind: string, value: string | number, locale: string): string | number {
  if (kind === 'date') return formatDate(String(value), locale);
  if (kind === 'month') return formatMonth(String(value), locale);
  return value;
}

export function formatDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export function formatMonth(month: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
}

export function SpeakerButton({
  itemKey,
  values,
  testId,
  large = false,
}: {
  itemKey: string;
  values?: SlotValues;
  testId: string;
  large?: boolean;
}) {
  const { say, t } = useApp();
  const voice = useVoiceStatus();
  const active = voice.key === itemKey && (voice.phase === 'speaking' || voice.phase === 'trying');
  return (
    <button
      type="button"
      className={`ll-speaker${large ? ' ll-speaker--large' : ''}${active ? ' is-speaking' : ''}`}
      aria-label={t('ui.replay')}
      data-testid={testId}
      data-voice-phase={voice.key === itemKey ? voice.phase : 'idle'}
      data-voice-route={voice.key === itemKey ? (voice.route ?? 'none') : 'none'}
      onClick={() => say(itemKey, values)}
    >
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  );
}

export function Picture({ id, size = 72 }: { id: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (!id || failed) {
    return (
      <svg className="ll-picture" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="10" fill="#e4e7f5" />
        <path d="M24 10l14 14-14 14-14-14z" fill="#1f2a7a" />
        <path d="M24 18l6 6-6 6-6-6z" fill="#f5b700" />
      </svg>
    );
  }
  return (
    <img
      className="ll-picture"
      src={`/pictures/${id}.svg`}
      width={size}
      height={size}
      alt=""
      onError={() => setFailed(true)}
    />
  );
}

const STATUS_VIEW: Record<Status, { key: string; icon: string; tone: string }> = {
  eligible: { key: 'ui.status_eligible', icon: '✓', tone: 'good' },
  near: { key: 'ui.status_near', icon: '◐', tone: 'near' },
  need_info: { key: 'ui.status_need_info', icon: '?', tone: 'info' },
  not_eligible: { key: 'ui.status_not_eligible', icon: '✕', tone: 'bad' },
};

export function StatusChip({ status, testId }: { status: Status; testId?: string }) {
  const { t } = useApp();
  const view = STATUS_VIEW[status];
  return (
    <span className={`ll-chip ll-chip--${view.tone}`} data-testid={testId} data-status={status}>
      <span aria-hidden="true">{view.icon}</span>
      {t(view.key)}
    </span>
  );
}

/** Row 19 hook: the voice chain's current line, tier and phase. Never blocks anything. */
function VoiceStatusProbe() {
  const voice = useVoiceStatus();
  return (
    <span
      className="ll-offscreen"
      data-testid="voice-status"
      data-key={voice.key ?? ''}
      data-phase={voice.phase}
      data-route={voice.route ?? 'none'}
    />
  );
}

function ReadyOffline() {
  const { t, packsComplete, services } = useApp();
  const { shell } = services;
  const status = useSyncExternalStore(shell.subscribe, shell.getStatus);
  return (
    <>
      <VoiceStatusProbe />
      <span className="ll-offscreen" data-testid="shell-status" data-state={status.state} />
      {status.updateWaiting && (
        <span className="ll-update" role="status" data-testid="update-prompt">
          <span aria-hidden="true">⟳ </span>
          {t('ui.update_ready')}
          <button type="button" className="ll-bar__button" data-testid="update-accept" onClick={shell.applyUpdate}>
            {t('ui.update_now')}
          </button>
        </span>
      )}
      {status.state === 'ready' && packsComplete && (
        <span className="ll-ready" data-testid="ready-offline">
          <span aria-hidden="true">✓ </span>
          {t('ui.ready_offline')}
        </span>
      )}
    </>
  );
}

export function Frame({ children, showBack = false }: { children: ReactNode; showBack?: boolean }) {
  const { t, bundle, index, settings } = useApp();
  const router = useRouter();
  const language = index?.language_packs.find((pack) => pack.language === settings.language);
  return (
    <div className="ll-student">
      <div className="ll-weave" aria-hidden="true" />
      <header className="ll-bar">
        {showBack && bundle && (
          <button type="button" className="ll-bar__button" data-testid="back" onClick={router.back}>
            <span aria-hidden="true">‹ </span>
            {t('ui.back')}
          </button>
        )}
        <ReadyOffline />
        {bundle && language && (
          <button
            type="button"
            className="ll-bar__button ll-bar__end"
            aria-label={t('ui.choose_language')}
            data-testid="change-language"
            onClick={() => router.go('/language')}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
            {language.native_name}
          </button>
        )}
      </header>
      <main className="ll-screen" data-testid="app-shell">
        {children}
      </main>
    </div>
  );
}
