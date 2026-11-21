// Joining a teacher's class by its 6-digit code (TCH-0). Works offline: the code is saved on the phone
// and one class_joined event waits to be sent at the next sync. Nothing sensitive is queued.
import { CircleCheck, Delete, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { joinClass, pendingClassCode } from '../state/class-join';
import { TeacherCardLoader } from '../teacher/TeacherCardLoader';
import { Frame, SpeakerButton, useSpeakOnShow } from './common';

const CODE_LENGTH = 6;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function ClassScreen() {
  const { session, pack, update, t, say } = useApp();
  const router = useRouter();
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState(false);
  const saved = session ? pendingClassCode(session.state) : null;
  useSpeakOnShow('ui.class_code_prompt');

  if (!session || !pack) return null;

  const press = (digit: string) => {
    setProblem(false);
    if (code.length < CODE_LENGTH) setCode(code + digit);
  };

  const submit = async () => {
    let refused = false;
    await update((state, instant) => {
      const result = joinClass(state, session.profile, code, pack, instant, () => crypto.randomUUID());
      refused = !result.ok;
      return result.ok ? result.state : state;
    });
    if (refused) {
      setProblem(true);
      say('ui.class_code_invalid');
      return;
    }
    say('ui.class_saved');
    router.replace('/home');
  };

  return (
    <Frame showBack>
      <div className="ll-ask">
        <h1 className="ll-prompt">{t('ui.class_code_prompt')}</h1>
        <SpeakerButton itemKey="ui.class_code_prompt" testId="replay-prompt" large />
      </div>
      {saved && (
        <p className="ll-callout" data-testid="class-code-saved" data-code={saved}>
          <CircleCheck aria-hidden="true" size={18} />
          <span>
            {t('ui.class_code_current')} <strong>{saved}</strong>
          </span>
        </p>
      )}
      {saved && <TeacherCardLoader code={saved} />}
      <div className="ll-pin">
        <div className="ll-pin__dots" role="img" aria-label={`${code.length} / ${CODE_LENGTH}`} data-testid="class-code-dots" data-length={code.length}>
          {Array.from({ length: CODE_LENGTH }, (_, position) => (
            <span key={position} className={position < code.length ? 'is-filled' : ''} />
          ))}
        </div>
        <div className="ll-pin__keys">
          {KEYS.map((digit) => (
            <button type="button" key={digit} data-testid={`class-key-${digit}`} onClick={() => press(digit)}>
              {digit}
            </button>
          ))}
          <button type="button" disabled={code.length === 0} aria-label={t('ui.back')} data-testid="class-erase" onClick={() => setCode(code.slice(0, -1))}>
            <Delete aria-hidden="true" />
          </button>
          <button type="button" data-testid="class-key-0" onClick={() => press('0')}>
            0
          </button>
        </div>
      </div>
      {problem && (
        <p role="alert" className="ll-alert" data-testid="class-code-error">
          <TriangleAlert aria-hidden="true" size={20} />
          {t('ui.class_code_invalid')}
        </p>
      )}
      <button type="button" className="ll-action" disabled={code.length !== CODE_LENGTH} data-testid="class-submit" onClick={() => void submit()}>
        {t('ui.join_class')}
      </button>
    </Frame>
  );
}
