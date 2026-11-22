// The frame around every screen (UI-4): header, navigation, footer. Student tabs and teacher
// tabs list only screens that exist today; later phases add theirs.
import type { ReactNode } from 'react';
import { Check, Compass, House, MessageCircleQuestionMark, School, UserRound, Users, type LucideIcon } from 'lucide-react';
import { useRouter } from '../router';
import './shell.css';
import { useAppOptional } from '../state/AppContext';
import { useVoiceStatus } from '../student/voice-hooks';
import { useShellState } from './chrome-context';
import { Header } from './Header';
import { useLabel, type Label } from './labels';
import { NavLink } from './NavLink';

interface Tab {
  to: string;
  match: (path: string) => boolean;
  icon: LucideIcon;
  name: (label: Label) => string;
}

const STUDENT_TABS: Tab[] = [
  { to: '/home', match: (p) => p === '/home' || p === '/', icon: House, name: (l) => l('ui.nav_home', 'Home') },
  { to: '/matches', match: (p) => p === '/matches' || p.startsWith('/opportunity/'), icon: Compass, name: (l) => l('ui.nav_matches', 'Matches') },
  { to: '/ask', match: (p) => p.startsWith('/ask'), icon: MessageCircleQuestionMark, name: (l) => l('ui.nav_ask', 'Ask') },
  { to: '/family', match: (p) => p === '/family', icon: Users, name: (l) => l('ui.nav_family', 'Family') },
  { to: '/class', match: (p) => p === '/class', icon: School, name: (l) => l('ui.nav_class', 'Class') },
];

const TEACHER_TABS: Tab[] = [
  { to: '/teacher', match: (p) => p === '/teacher', icon: School, name: (l) => l('ui.nav_teacher_class', 'Class') },
  { to: '/teacher/profile', match: (p) => p === '/teacher/profile', icon: UserRound, name: (l) => l('ui.nav_teacher_profile', 'Profile') },
  { to: '/', match: () => false, icon: House, name: (l) => l('ui.nav_student_app', 'Student app') },
];

function MainNav({ tabs, name }: { tabs: Tab[]; name: string }) {
  const { path } = useRouter();
  const label = useLabel();
  return (
    <nav className="ll-nav" aria-label={name}>
      <ul className="ll-nav__list">
        {tabs.map((tab) => (
          <li key={tab.to}>
            <NavLink to={tab.to} className="ll-nav__link" current={tab.match(path)}>
              <tab.icon aria-hidden="true" />
              <span>{tab.name(label)}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Row 19 hook: the voice chain's current line, tier and phase. Never blocks anything. */
function VoiceProbe() {
  const voice = useVoiceStatus();
  return <span className="ll-offscreen" data-testid="voice-status" data-key={voice.key ?? ''} data-phase={voice.phase} data-route={voice.route ?? 'none'} />;
}

function VoiceStatusProbe() {
  return useAppOptional() ? <VoiceProbe /> : null;
}

function OfflineStatus() {
  const label = useLabel();
  const app = useAppOptional();
  const status = useShellState();
  // Before a language and district are chosen there is nothing more to wait for than the app itself.
  const waitsForPacks = app !== null && app.settings.language !== null && app.settings.district !== null;
  const ready = status.state === 'ready' && !app?.choosing && (waitsForPacks ? app.packsComplete : true);
  let text: string;
  if (ready) text = app?.bundle ? app.t('ui.ready_offline') : label('ui.ready_offline', 'Ready offline');
  else if (status.state === 'failed' || status.state === 'unsupported') text = label('ui.not_saved', 'Not saved on this phone yet');
  else text = label('ui.downloading_count', 'Downloading {done}/{total}', { done: status.cachedFiles, total: status.totalFiles });
  return (
    <>
      <span className="ll-offscreen" data-testid="shell-status" data-state={status.state === 'ready' && !ready ? 'installing' : status.state} />
      <p className={`ll-footer__status${ready ? ' is-ready' : ''}`} role="status" data-testid={ready ? 'ready-offline' : 'offline-progress'}>
        {ready && <Check aria-hidden="true" size={16} strokeWidth={3} />}
        {text}
      </p>
    </>
  );
}

function Footer() {
  const label = useLabel();
  return (
    <footer className="ll-footer">
      <OfflineStatus />
      <nav aria-label={label('ui.footer_links', 'More')} className="ll-footer__links">
        <NavLink to="/teacher" className="ll-footer__link">
          {label('ui.footer_teachers', 'For teachers')}
        </NavLink>
        <NavLink to="/links" className="ll-footer__link">
          {label('ui.footer_useful_links', 'Useful links')}
        </NavLink>
        <NavLink to="/faq" className="ll-footer__link">
          {label('ui.footer_faq', 'FAQ')}
        </NavLink>
        <NavLink to="/how-we-decide" className="ll-footer__link">
          {label('ui.footer_how', 'How we decide')}
        </NavLink>
        <NavLink to="/privacy" className="ll-footer__link">
          {label('ui.footer_privacy', 'Privacy')}
        </NavLink>
        <NavLink to="/device-check" className="ll-footer__link">
          {label('ui.footer_device', 'Check this device')}
        </NavLink>
      </nav>
    </footer>
  );
}

export type NavKind = 'student' | 'teacher' | 'none';

export function Shell({ children, nav = 'none' }: { children: ReactNode; nav?: NavKind }) {
  const label = useLabel();
  const tabs = nav === 'student' ? STUDENT_TABS : nav === 'teacher' ? TEACHER_TABS : null;
  return (
    <div className={`ll-app${tabs ? ' ll-app--nav' : ''}`}>
      <VoiceStatusProbe />
      <Header />
      <div className="ll-body">
        {tabs && <MainNav tabs={tabs} name={nav === 'teacher' ? label('ui.nav_teacher', 'Teacher') : label('ui.nav_student', 'Main')} />}
        <div className="ll-content">{children}</div>
      </div>
      <Footer />
    </div>
  );
}
