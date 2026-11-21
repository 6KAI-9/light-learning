// The auth card (AUTH-1, row 47): Student and Teacher tabs; in each, Log in and Sign up; a link under the form
// that switches between them; "Need help?"; and the last tab used is remembered on this device.
// Students' accounts live on the phone (AUTH-2), so the Student tab never needs a network.
import { useState, type RefObject } from 'react';
import { useApp } from '../state/AppContext';
import { CreateProfileScreen } from '../student/SignUpScreen';
import { EmbeddedContext } from '../student/common';
import { ProfilesScreen } from '../student/ProfileScreens';
import { LanguageScreen, RegionScreen } from '../student/SetupScreens';
import { useLabel } from './labels';
import { NavLink } from './NavLink';
import { TeacherAuth } from './TeacherAuth';

type Who = 'student' | 'teacher';
type Mode = 'login' | 'signup';
const WHO_KEY = 'll.auth.who';

function savedWho(): Who {
  try {
    return window.localStorage.getItem(WHO_KEY) === 'teacher' ? 'teacher' : 'student';
  } catch {
    return 'student';
  }
}

/** `controls` is the ID of the panel the tabs switch, when there is one; the Student and Teacher tabs swap the whole card, so they have none. */
function Tabs<T extends string>({ name, tabs, value, onChange, prefix, controls }: { name: string; tabs: { id: T; text: string }[]; value: T; onChange: (id: T) => void; prefix: string; controls?: string }) {
  return (
    <div role="tablist" aria-label={name} className={`ll-tabs ll-tabs--${prefix}`}>
      {tabs.map((tab) => (
        <button
          type="button"
          role="tab"
          key={tab.id}
          id={`ll-${prefix}-${tab.id}`}
          aria-selected={value === tab.id}
          aria-controls={controls}
          tabIndex={value === tab.id ? 0 : -1}
          className="ll-tab"
          data-testid={`auth-${prefix}-${tab.id}`}
          onClick={() => onChange(tab.id)}
          onKeyDown={(event) => {
            const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
            if (step === 0) return;
            const next = tabs[(tabs.findIndex((item) => item.id === value) + step + tabs.length) % tabs.length];
            if (next) {
              onChange(next.id);
              document.getElementById(`ll-${prefix}-${next.id}`)?.focus();
            }
          }}
        >
          {tab.text}
        </button>
      ))}
    </div>
  );
}

function StudentPanel({ mode, onSignUp }: { mode: Mode; onSignUp: () => void }) {
  const { settings, profiles } = useApp();
  const label = useLabel();
  if (!settings.language) return <LanguageScreen />;
  if (!settings.district) return <RegionScreen />;
  if (mode === 'signup') return <CreateProfileScreen />;
  if (profiles.length === 0) {
    return (
      <p className="ll-note" data-testid="no-profiles">
        {label('ui.no_profiles_yet', 'There is no profile on this phone yet.')}
        <button type="button" className="ll-textbtn" onClick={onSignUp}>
          {label('ui.auth_signup', 'Sign up')}
        </button>
      </p>
    );
  }
  return <ProfilesScreen />;
}

export function AuthCard({ cardRef }: { cardRef: RefObject<HTMLElement | null> }) {
  const { profiles } = useApp();
  const label = useLabel();
  const [who, setWhoState] = useState<Who>(savedWho);
  // A phone with a profile opens on Log in; a fresh phone opens on Sign up. Teachers start on Log in.
  const [modes, setModes] = useState<Record<Who, Mode | null>>({ student: null, teacher: null });
  const mode: Mode = modes[who] ?? (who === 'student' && profiles.length === 0 ? 'signup' : who === 'student' ? 'login' : 'login');

  const setWho = (next: Who) => {
    setWhoState(next);
    try {
      window.localStorage.setItem(WHO_KEY, next);
    } catch {
      // Without storage the tab is not remembered; the card still works.
    }
  };
  const setMode = (next: Mode) => setModes((current) => ({ ...current, [who]: next }));

  return (
    <section className="ll-authcard" aria-label={label('ui.auth_label', 'Log in or sign up')} data-testid="auth-card" ref={cardRef}>
      <Tabs
        prefix="who"
        name={label('ui.auth_who', 'I am a')}
        value={who}
        onChange={setWho}
        tabs={[
          { id: 'student', text: label('ui.auth_student', 'Student') },
          { id: 'teacher', text: label('ui.auth_teacher', 'Teacher') },
        ]}
      />
      <Tabs
        prefix="mode"
        controls="ll-mode-panel"
        name={label('ui.auth_mode', 'Log in or sign up')}
        value={mode}
        onChange={setMode}
        tabs={[
          { id: 'login', text: label('ui.auth_login', 'Log in') },
          { id: 'signup', text: label('ui.auth_signup', 'Sign up') },
        ]}
      />
      <div role="tabpanel" id="ll-mode-panel" aria-labelledby={`ll-mode-${mode}`} className="ll-authcard__panel">
        <EmbeddedContext.Provider value={true}>
          {who === 'student' ? <StudentPanel mode={mode} onSignUp={() => setMode('signup')} /> : <TeacherAuth mode={mode} />}
        </EmbeddedContext.Provider>
      </div>
      <div className="ll-authcard__foot">
        {mode === 'login' ? (
          <button type="button" className="ll-textbtn" data-testid="new-profile" onClick={() => setMode('signup')}>
            {label('ui.auth_new_here', 'New here? Sign up')}
          </button>
        ) : (
          <button type="button" className="ll-textbtn" data-testid="have-profile" onClick={() => setMode('login')}>
            {label('ui.auth_have_profile', 'Already have a profile? Log in')}
          </button>
        )}
        <NavLink to="/faq" className="ll-textbtn" testId="auth-help">
          {label('ui.auth_help', 'Need help?')}
        </NavLink>
      </div>
    </section>
  );
}
