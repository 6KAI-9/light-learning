// The student's home: who is signed in, applications sent (PTH-6), and the next thing to do.
import { useMemo, useState } from 'react';
import { nextInterviewStep } from '../../core';
import { useRouter } from '../router';
import { useApp, type SyncOutcome } from '../state/AppContext';
import { appliedCount } from '../state/profile-state';
import { Frame, Picture, SpeakerButton, useSpeakOnShow } from './common';

export function HomeScreen() {
  const { session, pack, now, t, syncNow, syncAndLock } = useApp();
  const [syncState, setSyncState] = useState<'idle' | 'busy' | 'check_code' | SyncOutcome['status']>('idle');
  const router = useRouter();
  const input = session?.state.input;
  const finished = useMemo(
    () => (input && pack ? nextInterviewStep(input, pack, now()).type === 'done' : false),
    [input, pack],
  );
  const count = session ? appliedCount(session.state) : 0;
  useSpeakOnShow('ui.applied_count', { count });

  if (!session) return null;
  return (
    <Frame>
      <div className="ll-who">
        <Picture id={session.profile.picture} size={64} />
        <h1 data-testid="profile-name">{session.profile.first_name}</h1>
      </div>
      <div className="ll-ask">
        <p className="ll-count" data-testid="applied-count" data-count={count}>
          {t('ui.applied_count', { count })}
        </p>
        <SpeakerButton itemKey="ui.applied_count" values={{ count }} testId="replay-prompt" />
      </div>
      {!finished && (
        <button type="button" className="ll-action" data-testid="start-interview" onClick={() => router.go('/interview')}>
          {t('ui.start_interview')}
        </button>
      )}
      <button
        type="button"
        className={`ll-action${finished ? '' : ' ll-action--quiet'}`}
        data-testid="open-matches"
        onClick={() => router.go('/matches')}
      >
        {t('ui.matches')}
      </button>
      {finished && (
        <button type="button" className="ll-action ll-action--quiet" data-testid="open-family" onClick={() => router.go('/family')}>
          {t('ui.family_summary')}
        </button>
      )}
      <button type="button" className="ll-action ll-action--quiet" data-testid="open-ask" onClick={() => router.go('/ask')}>
        {t('ui.ask')}
      </button>
      <button
        type="button"
        className="ll-action ll-action--quiet"
        data-testid="open-class"
        onClick={() => router.go('/class')}
      >
        {t('ui.join_class')}
      </button>
      <button
        type="button"
        className="ll-action ll-action--quiet"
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
        {t('ui.sync_now')}
      </button>
      {syncState !== 'idle' && syncState !== 'busy' && (
        <p className="ll-note" role="status" data-testid="sync-status" data-state={syncState}>
          {t(`ui.sync_${syncState}`)}
        </p>
      )}
      <button
        type="button"
        className="ll-action ll-action--quiet"
        data-testid="switch-student"
        onClick={() => {
          void syncAndLock().then(() => router.replace('/'));
        }}
      >
        {t('ui.switch_student')}
      </button>
    </Frame>
  );
}
