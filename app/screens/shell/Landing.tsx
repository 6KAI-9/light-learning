// The landing page for someone who has not unlocked a profile (UI-2, own brand). It holds the
// existing start and profile-picker screens inside its card; AUTH-1 rebuilds that card in phase B.
import { useEffect, useState } from 'react';
import { Award, BookOpen, Compass, GraduationCap, Info, Landmark, ListChecks, Library, MessageCircleQuestionMark, Wrench, X, type LucideIcon } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { findNotice, isDismissed, type Notice } from '../state/notice';
import { CreateProfileScreen, ProfilesScreen } from '../student/ProfileScreens';
import { LanguageScreen, RegionScreen } from '../student/SetupScreens';
import { EmbeddedContext, formatDate } from '../student/common';
import { Shell } from './Chrome';
import './landing.css';
import { fill, useLabel } from './labels';
import { NavLink } from './NavLink';
import { useReadAloud } from './read-aloud';
import { useUiSettings } from './ui-settings';

const DISMISSED_KEY = 'll.notice.dismissed';

function dismissedNotice(): string | null {
  try {
    return window.localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

/** The nearest deadline from the pack, and whether this visitor has dismissed that very notice. */
function useNotice() {
  const { index, settings, pack, services } = useApp();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(dismissedNotice);

  useEffect(() => {
    if (!index) return;
    let active = true;
    void findNotice(services.packs, index.data_packs, settings.district, pack, settings.demo, services.clock).then((found) => {
      if (active) {
        setNotice(found);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [index, settings.district, settings.demo, pack, services.packs, services.clock]);

  const dismiss = () => {
    if (!notice) return;
    setDismissed(notice.id);
    try {
      window.localStorage.setItem(DISMISSED_KEY, notice.id);
    } catch {
      // Without storage the notice returns next visit, which is harmless.
    }
  };
  const shown = notice && !isDismissed(notice, dismissed) ? notice : null;
  return { notice: shown, loaded, dismiss };
}

function useNoticeText(notice: Notice | null) {
  const { bundle, t } = useApp();
  if (!notice) return null;
  const name = bundle?.has(notice.opportunity.name_key) ? t(notice.opportunity.name_key) : notice.opportunity.name_en;
  return { name, date: formatDate(notice.closesOn, bundle?.speechLang ?? 'en-IN') };
}

function NoticeStrip({ notice, text, onDismiss }: { notice: Notice; text: { name: string; date: string }; onDismiss: () => void }) {
  const label = useLabel();
  return (
    <section className="ll-notice" aria-label={label('ui.notice_label', 'Notice')} data-testid="notice-strip" data-notice={notice.id}>
      <Info aria-hidden="true" className="ll-notice__icon" />
      <p className="ll-notice__text">{label('ui.notice_closes', 'Applications for {name} close on {date}.', text)}</p>
      <NavLink to="/matches" className="ll-notice__link">
        {label('ui.notice_see_open', "See what's open now")}
      </NavLink>
      <button type="button" className="ll-icon-button" aria-label={label('ui.notice_dismiss', 'Dismiss notice')} onClick={onDismiss} data-testid="notice-dismiss">
        <X aria-hidden="true" />
      </button>
    </section>
  );
}

const CATEGORIES: { key: string; fallback: string; icon: LucideIcon }[] = [
  { key: 'ui.cat_scholarships', fallback: 'Scholarships', icon: GraduationCap },
  { key: 'ui.cat_exams', fallback: 'Govt exams', icon: Landmark },
  { key: 'ui.cat_courses', fallback: 'Free courses', icon: BookOpen },
  { key: 'ui.cat_certifications', fallback: 'Certifications', icon: Award },
  { key: 'ui.cat_apprenticeships', fallback: 'Apprenticeships', icon: Wrench },
  { key: 'ui.cat_resources', fallback: 'Resources', icon: Library },
];

const STEPS: { key: string; title: string; text: string; icon: LucideIcon }[] = [
  { key: 'ui.how_1', title: 'Answer a few questions', text: 'Tap pictures or listen. Say "I do not know" any time.', icon: MessageCircleQuestionMark },
  { key: 'ui.how_2', title: 'See what fits', text: 'We check real opportunities near you and say what is missing and when to apply.', icon: Compass },
  { key: 'ui.how_3', title: 'Follow the steps', text: 'Collect the papers, ask your teacher, and mark "I applied".', icon: ListChecks },
];

function AuthCard() {
  const { settings, profiles } = useApp();
  const label = useLabel();
  return (
    <section className="ll-authcard" aria-label={label('ui.auth_label', 'Log in or sign up')} data-testid="auth-card">
      <EmbeddedContext.Provider value={true}>
        {!settings.language ? <LanguageScreen /> : !settings.district ? <RegionScreen /> : profiles.length === 0 ? <CreateProfileScreen /> : <ProfilesScreen />}
      </EmbeddedContext.Provider>
    </section>
  );
}

export function Landing() {
  const label = useLabel();
  const { a11y } = useUiSettings();
  const { notice, loaded, dismiss } = useNotice();
  const noticeText = useNoticeText(notice);
  // Read aloud says the headline, the supporting line and the notice, once the notice is known.
  useReadAloud(
    loaded
      ? [{ key: 'ui.hero_title' }, { key: 'ui.hero_lead' }, ...(noticeText ? [{ key: 'ui.notice_closes', values: noticeText }] : [])]
      : null,
  );
  const showHow = () => {
    const target = document.getElementById('how-it-works');
    target?.scrollIntoView({ behavior: a11y.reduceMotion ? 'auto' : 'smooth', block: 'start' });
    target?.focus({ preventScroll: true });
  };
  return (
    <Shell>
      <main className="ll-landing" data-testid="app-shell">
        {notice && noticeText && <NoticeStrip notice={notice} text={noticeText} onDismiss={dismiss} />}
        <div className="ll-hero">
          <div className="ll-hero__text">
            <p className="ll-hero__overline">{label('ui.hero_overline', 'From your village to a real application')}</p>
            <h1 className="ll-hero__title">{label('ui.hero_title', 'Find scholarships, exams and apprenticeships you can actually apply for')}</h1>
            <p className="ll-hero__lead">
              {label('ui.hero_lead', 'Answer a few questions. We check real opportunities in your district and tell you what is missing and when you can apply. It works with no internet.')}
            </p>
            <button type="button" className="ll-button ll-button--quiet" onClick={showHow} data-testid="see-how">
              {label('ui.hero_cta', 'See how it works')}
            </button>
          </div>
          <AuthCard />
          <img
            className="ll-hero__image"
            src="/img/hero-student.svg"
            width="560"
            height="420"
            alt={label('ui.hero_alt', 'A student studying by lamplight, with a village and a school behind')}
          />
        </div>
        <nav className="ll-categories" aria-label={label('ui.cat_label', 'Opportunity types')}>
          <ul className="ll-categories__list">
            {CATEGORIES.map((category) => (
              <li key={category.key}>
                <NavLink to="/matches" className="ll-category">
                  <category.icon aria-hidden="true" />
                  <span>{label(category.key, category.fallback)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <section className="ll-how" id="how-it-works" tabIndex={-1} aria-labelledby="ll-how-title">
          <h2 id="ll-how-title">{label('ui.how_title', 'How it works')}</h2>
          <ol className="ll-how__list">
            {STEPS.map((step, position) => (
              <li className="ll-how__card" key={step.key}>
                <span className="ll-how__icon" aria-hidden="true">
                  <step.icon />
                </span>
                <h3>
                  <span className="ll-how__number">{fill('{n}.', { n: position + 1 })}</span> {label(`${step.key}_title`, step.title)}
                </h3>
                <p>{label(`${step.key}_text`, step.text)}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </Shell>
  );
}
