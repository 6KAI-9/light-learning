// Parts shared by the student screens. Every meaning here is carried by a shape or picture
// and by words, never by colour alone (PRD §7).
import { createContext, useContext, type ReactNode } from 'react';
import { Check, ChevronLeft, CircleDashed, CircleQuestionMark, Volume2, X, type LucideIcon } from 'lucide-react';
import type { GapParam, Status } from '../../core';
import type { SlotValues } from '../../providers/language';
import { Shell } from '../shell/Chrome';
import { VoiceToggle } from '../shell/VoiceToggle';
import { useVoiceStatus } from './voice-hooks';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';

export { useVoiceStatus, useSpeakOnShow } from './voice-hooks';
export { useOnline } from '../shell/online';
export { Picture } from '../shell/Picture';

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
      <Volume2 aria-hidden="true" size={large ? 28 : 24} />
    </button>
  );
}

const STATUS_VIEW: Record<Status, { key: string; Icon: LucideIcon; tone: string }> = {
  eligible: { key: 'ui.status_eligible', Icon: Check, tone: 'good' },
  near: { key: 'ui.status_near', Icon: CircleDashed, tone: 'near' },
  need_info: { key: 'ui.status_need_info', Icon: CircleQuestionMark, tone: 'info' },
  not_eligible: { key: 'ui.status_not_eligible', Icon: X, tone: 'bad' },
};

export function StatusChip({ status, testId }: { status: Status; testId?: string }) {
  const { t } = useApp();
  const view = STATUS_VIEW[status];
  return (
    <span className={`ll-chip ll-chip--${view.tone}`} data-testid={testId} data-status={status}>
      <view.Icon aria-hidden="true" size={18} />
      {t(view.key)}
    </span>
  );
}

export const EmbeddedContext = createContext(false);

/** A heading that is a level-2 when the screen sits inside the landing page, which owns the one h1. */
export function Heading({ className, children, testId }: { className?: string; children: ReactNode; testId?: string }) {
  const embedded = useContext(EmbeddedContext);
  const Tag = embedded ? 'h2' : 'h1';
  return (
    <Tag className={className} data-testid={testId}>
      {children}
    </Tag>
  );
}

export function Frame({ children, showBack = false }: { children: ReactNode; showBack?: boolean }) {
  const { t, bundle } = useApp();
  const router = useRouter();
  const embedded = useContext(EmbeddedContext);
  const { session } = useApp();
  if (embedded) return <>{children}</>;
  return (
    <Shell nav={session ? 'student' : 'none'}>
      <main className="ll-screen" data-testid="app-shell">
        <div className="ll-toprow">
          {showBack && bundle && (
            <button type="button" className="ll-back" data-testid="back" onClick={router.back}>
              <ChevronLeft aria-hidden="true" />
              {t('ui.back')}
            </button>
          )}
          <VoiceToggle />
        </div>
        {children}
      </main>
    </Shell>
  );
}
