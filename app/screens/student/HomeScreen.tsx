// The student's home: who is signed in, applications sent (PTH-6), and the next thing to do.
import { ChevronRight, Compass, FileText, LogOut, MessageCircleQuestionMark, RefreshCw, School, Send, Users, type LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { nextInterviewStep } from '../../core';
import { useRouter } from '../router';
import { useApp, type SyncOutcome } from '../state/AppContext';
import { appliedCount } from '../state/profile-state';
import { useLabel } from '../shell/labels';
import { useVox } from '../state/vox';
import { Frame, Picture, SpeakerButton, useSpeakOnShow } from './common';

function NavRow({ icon: Icon, testId, to, children }: { icon: LucideIcon; testId: string; to: string; children: string }) {
  const router = useRouter();
  return (
    <li>
      <button type="button" className="ll-row" data-testid={testId} onClick={() => router.go(to)}>
        <span className="ll-badge-icon">
          <Icon aria-hidden="true" size={20} />
        </span>
        <span className="ll-row__label">{children}</span>
        <ChevronRight className="ll-row__chevron" aria-hidden="true" size={20} />
      </button>
    </li>
  );
}

export function HomeScreen() {
  const { session, pack, evaluation, now, t, syncNow, syncAndLock } = useApp();
  const [syncState, setSyncState] = useState<'idle' | 'busy' | 'check_code' | SyncOutcome['status']>('idle');
  const router = useRouter();
  const label = useLabel();
  const input = session?.state.input;
  const finished = useMemo(
    () => (input && pack ? nextInterviewStep(input, pack, now()).type === 'done' : false),
    [input, pack],
  );
  const count = session ? appliedCount(session.state) : 0;
  const matches = evaluation?.shown.length ?? null;
  // With the context items in the pack the greeting replaces the bare count; without them the count is said as before.
  const greeted = useVox();
  useSpeakOnShow(greeted ? null : 'ui.applied_count', { count });

  if (!session) return null;
  return (
    <Frame>
      <div className="ll-who">
        <Picture id={session.profile.picture} size={56} />
        <h1 data-testid="profile-name">{session.profile.first_name}</h1>
      </div>

      <section className="ll-card ll-home__summary">
        <div className="ll-fact">
          <span className="ll-badge-icon">
            <Send aria-hidden="true" size={20} />
          </span>
          <p className="ll-count" data-testid="applied-count" data-count={count}>
            {t('ui.applied_count', { count })}
          </p>
          <SpeakerButton itemKey="ui.applied_count" values={{ count }} testId="replay-prompt" />
        </div>
        {finished && matches !== null && (
          <div className="ll-fact">
            <span className="ll-badge-icon">
              <Compass aria-hidden="true" size={20} />
            </span>
            <p>{t('ui.matches_so_far', { count: matches })}</p>
          </div>
        )}
      </section>

      {finished ? (
        <button type="button" className="ll-action" data-testid="open-matches" onClick={() => router.go('/matches')}>
          {t('ui.matches')}
        </button>
      ) : (
        <button type="button" className="ll-action" data-testid="start-interview" onClick={() => router.go('/interview')}>
          {t('ui.start_interview')}
        </button>
      )}

      <ul className="ll-rows">
        {!finished && (
          <NavRow icon={Compass} testId="open-matches" to="/matches">
            {t('ui.matches')}
          </NavRow>
        )}
        {finished && (
          <NavRow icon={Users} testId="open-family" to="/family">
            {t('ui.family_summary')}
          </NavRow>
        )}
        {finished && (
          <NavRow icon={FileText} testId="open-documents" to="/documents">
            {label('ui.docs_open', 'My documents')}
          </NavRow>
        )}
        <NavRow icon={MessageCircleQuestionMark} testId="open-ask" to="/ask">
          {t('ui.ask')}
        </NavRow>
        <NavRow icon={School} testId="open-class" to="/class">
          {t('ui.join_class')}
        </NavRow>
      </ul>

      <div className="ll-actions-row">
        <button
          type="button"
          className="ll-textbtn"
          data-testid="sync-now"
          disabled={syncState === 'busy'}
          onClick={() => {
            setSyncState('busy');
            void syncNow().then(
              (outcome) => setSyncState(outcome.status === 'done' && outcome.refused.includes('unknown_class_code') ? 'check_code' : outcome.status),
              () => setSyncState('failed'),
            );
          }}
        >
          <RefreshCw aria-hidden="true" size={18} />
          {t('ui.sync_now')}
        </button>
        <button
          type="button"
          className="ll-textbtn"
          data-testid="switch-student"
          onClick={() => {
            void syncAndLock().then(() => router.replace('/'));
          }}
        >
          <LogOut aria-hidden="true" size={18} />
          {t('ui.switch_student')}
        </button>
      </div>
      {syncState !== 'idle' && syncState !== 'busy' && (
        <p className="ll-callout" role="status" data-testid="sync-status" data-state={syncState}>
          {t(`ui.sync_${syncState}`)}
        </p>
      )}
    </Frame>
  );
}
