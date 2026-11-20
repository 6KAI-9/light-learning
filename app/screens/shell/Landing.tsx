// The landing page for someone who has not unlocked a profile (UI-2, ADR-0038 "Portal"). It holds the
// existing start and profile-picker screens inside its card; AUTH-1 rebuilds that card in phase B.
import { useEffect, useRef, useState } from 'react';
import { Award, BookOpen, ChevronRight, GraduationCap, Info, Landmark, Library, Wrench, X, type LucideIcon } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { findLandingFacts, isDismissed, type LandingFacts, type Notice } from '../state/notice';
import { CreateProfileScreen, ProfilesScreen } from '../student/ProfileScreens';
import { LanguageScreen, RegionScreen } from '../student/SetupScreens';
import { EmbeddedContext, formatDate } from '../student/common';
import { Shell } from './Chrome';
import { useLabel } from './labels';
import { NavLink } from './NavLink';
import { useReadAloud } from './read-aloud';
import { useUiSettings } from './ui-settings';
import './landing.css';

const DISMISSED_KEY = 'll.notice.dismissed';

function dismissedNotice(): string | null {
  try {
    return window.localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
}

/** The nearest deadline and the counts by type from the pack, and whether this very notice was dismissed. */
function useLandingFacts() {
  const { index, settings, pack, services } = useApp();
  const [facts, setFacts] = useState<LandingFacts>({ notice: null, counts: {} });
  const [loaded, setLoaded] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(dismissedNotice);

  useEffect(() => {
    if (!index) return;
    let active = true;
    void findLandingFacts(services.packs, index.data_packs, settings.district, pack, settings.demo, services.clock).then((found) => {
      if (active) {
        setFacts(found);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [index, settings.district, settings.demo, pack, services.packs, services.clock]);

  const dismiss = () => {
    if (!facts.notice) return;
    setDismissed(facts.notice.id);
    try {
      window.localStorage.setItem(DISMISSED_KEY, facts.notice.id);
    } catch {
      // Without storage the notice returns next visit, which is harmless.
    }
  };
  const notice = facts.notice && !isDismissed(facts.notice, dismissed) ? facts.notice : null;
  return { notice, counts: facts.counts, loaded, dismiss };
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
      <div className="ll-wrap ll-notice__row">
        <Info aria-hidden="true" className="ll-notice__icon" size={18} />
        <p className="ll-notice__text">
          {label('ui.notice_closes', 'Applications for {name} close on {date}.', text)}
        </p>
        <NavLink to="/matches" className="ll-notice__link">
          {label('ui.notice_see_open', "See what's open now")}
        </NavLink>
        <button type="button" className="ll-icon-button ll-notice__close" aria-label={label('ui.notice_dismiss', 'Dismiss notice')} onClick={onDismiss} data-testid="notice-dismiss">
          <X aria-hidden="true" size={18} />
        </button>
      </div>
    </section>
  );
}

interface Category {
  key: string;
  fallback: string;
  icon: LucideIcon;
  /** Pack `type` values this tile counts; a tile with none shows no count. */
  types: string[];
}

const CATEGORIES: Category[] = [
  { key: 'ui.cat_scholarships', fallback: 'Scholarships', icon: GraduationCap, types: ['scholarship'] },
  { key: 'ui.cat_exams', fallback: 'Govt exams', icon: Landmark, types: ['entrance_exam'] },
  { key: 'ui.cat_courses', fallback: 'Free courses', icon: BookOpen, types: [] },
  { key: 'ui.cat_certifications', fallback: 'Certifications', icon: Award, types: [] },
  { key: 'ui.cat_apprenticeships', fallback: 'Apprenticeships', icon: Wrench, types: ['apprenticeship'] },
  { key: 'ui.cat_resources', fallback: 'Resources', icon: Library, types: [] },
];

const STEPS = [
  { key: 'ui.how_1', title: 'Answer a few questions', text: 'Tap pictures or listen. "I do not know" is always fine.' },
  { key: 'ui.how_2', title: 'See what fits', text: 'Every result shows the official rule it comes from.' },
  { key: 'ui.how_3', title: 'Follow the steps', text: 'Collect the papers, ask your teacher, and mark "I applied".' },
];

function AuthCard({ cardRef }: { cardRef: React.RefObject<HTMLElement | null> }) {
  const { settings, profiles } = useApp();
  const label = useLabel();
  return (
    <section className="ll-authcard" aria-label={label('ui.auth_label', 'Log in or sign up')} data-testid="auth-card" ref={cardRef}>
      <EmbeddedContext.Provider value={true}>
        {!settings.language ? <LanguageScreen /> : !settings.district ? <RegionScreen /> : profiles.length === 0 ? <CreateProfileScreen /> : <ProfilesScreen />}
      </EmbeddedContext.Provider>
    </section>
  );
}

export function Landing() {
  const label = useLabel();
  const { a11y } = useUiSettings();
  const { notice, counts, loaded, dismiss } = useLandingFacts();
  const noticeText = useNoticeText(notice);
  const card = useRef<HTMLElement>(null);
  // Read aloud says the headline, the supporting line and the notice, once the notice is known.
  useReadAloud(
    loaded
      ? [{ key: 'ui.hero_title' }, { key: 'ui.hero_lead' }, ...(noticeText ? [{ key: 'ui.notice_closes', values: noticeText }] : [])]
      : null,
  );
  const behavior = a11y.reduceMotion ? 'auto' : 'smooth';
  const startFlow = () => {
    card.current?.scrollIntoView({ behavior, block: 'start' });
    card.current?.querySelector<HTMLElement>('button, input, a[href]')?.focus({ preventScroll: true });
  };
  const showHow = () => {
    const target = document.getElementById('how-it-works');
    target?.scrollIntoView({ behavior, block: 'start' });
    target?.focus({ preventScroll: true });
  };
  return (
    <Shell>
      {notice && noticeText && <NoticeStrip notice={notice} text={noticeText} onDismiss={dismiss} />}
      <main className="ll-landing ll-wrap" data-testid="app-shell">
        <div className="ll-hero">
          <div className="ll-hero__text">
            <h1 className="ll-hero__title">{label('ui.hero_title', 'Scholarships and exams you can actually apply for.')}</h1>
            <p className="ll-hero__lead">
              {label('ui.hero_lead', 'Answer a few questions. We check real opportunities in your district and tell you what is missing, and when to apply. It works without internet.')}
            </p>
            <div className="ll-hero__cta">
              <button type="button" className="ll-button" onClick={startFlow} data-testid="find-opportunities">
                {label('ui.hero_cta_primary', 'Find what I can apply for')}
              </button>
              <a
                href="#how-it-works"
                className="ll-textlink"
                onClick={(event) => {
                  event.preventDefault();
                  showHow();
                }}
                data-testid="see-how"
              >
                {label('ui.hero_cta', 'See how it works')}
                <ChevronRight aria-hidden="true" size={18} />
              </a>
            </div>
          </div>
          <div className="ll-hero__photo">
            <img src="/img/hero-tall.webp" width="800" height="1000" alt={label('ui.hero_alt', 'A student reading a book between library shelves')} />
          </div>
          <AuthCard cardRef={card} />
        </div>
        <nav className="ll-categories" aria-label={label('ui.cat_label', 'Browse by category')}>
          <ul className="ll-categories__list">
            {CATEGORIES.map((category) => {
              const count = category.types.reduce((sum, type) => sum + (counts[type] ?? 0), 0);
              return (
                <li key={category.key}>
                  <NavLink to="/matches" className="ll-category">
                    <category.icon aria-hidden="true" size={24} />
                    <span className="ll-category__name">{label(category.key, category.fallback)}</span>
                    <small className="ll-category__count">{count > 0 ? label('ui.cat_count', '{count} verified', { count }) : '\u00a0'}</small>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
        <section className="ll-how" id="how-it-works" tabIndex={-1} aria-labelledby="ll-how-title">
          <h2 id="ll-how-title">{label('ui.how_title', 'How it works')}</h2>
          <ol className="ll-how__list">
            {STEPS.map((step) => (
              <li className="ll-how__step" key={step.key}>
                <h3>{label(`${step.key}_title`, step.title)}</h3>
                <p>{label(`${step.key}_text`, step.text)}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </Shell>
  );
}
