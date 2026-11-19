import { lazy, Suspense, useEffect, useMemo, useSyncExternalStore } from 'react';
import { ErrorBoundary } from './ErrorBoundary';
import { createErrorLog, placeOf, type ErrorLog } from './state/error-log';
import { TeacherScreen } from './teacher/TeacherScreen';
import { RouterProvider, useRouter } from './router';
import { AppProvider, useApp, type Services } from './state/AppContext';
import { DemoScreen } from './student/DemoScreen';
import { PreflightScreen } from './student/PreflightScreen';
import { AskScreen } from './student/AskScreen';
import { ClassScreen } from './student/ClassScreen';
import { FamilyScreen } from './student/FamilyScreen';
import { HomeScreen } from './student/HomeScreen';
import { InterviewScreen } from './student/InterviewScreen';
import { MatchesScreen } from './student/MatchesScreen';
import { OpportunityScreen, WhyScreen } from './student/OpportunityScreen';
import { CreateProfileScreen, ProfilesScreen } from './student/ProfileScreens';
import { LanguageScreen, RegionScreen } from './student/SetupScreens';
import './student/student.css';

const DeviceCheck = lazy(() => import('./device-check/DeviceCheck'));

// No language pack is available yet on these two screens, so their words live here.
function BootScreen({ failed }: { failed: boolean }) {
  const { retryBoot, services } = useApp();
  const { shell } = services;
  const status = useSyncExternalStore(shell.subscribe, shell.getStatus);
  const router = useRouter();
  return (
    <main className="ll-page" data-testid="app-shell" aria-busy={!failed}>
      <span className="ll-offscreen" data-testid="shell-status" data-state={status.state} />
      <h1>Light Learning</h1>
      {failed ? (
        <>
          <p role="alert" data-testid="boot-failed">
            The app could not load its content. Connect to the internet once, then try again.
          </p>
          <button type="button" className="ll-button" onClick={retryBoot}>
            Try again
          </button>
          <button type="button" className="ll-button ll-button--quiet" onClick={() => router.go('/device-check')}>
            Check this device
          </button>
        </>
      ) : (
        <p role="status">Loading…</p>
      )}
    </main>
  );
}

function StudentRoutes() {
  const { boot, settings, session } = useApp();
  const { path, replace } = useRouter();
  const needsHome = session !== null && (path === '/' || path === '/profiles' || path === '/profiles/new');

  useEffect(() => {
    if (needsHome) replace('/home');
  }, [needsHome, replace]);

  if (boot !== 'ready') return <BootScreen failed={boot === 'failed'} />;
  if (!settings.language || path === '/language') return <LanguageScreen />;
  if (!settings.district) return <RegionScreen />;
  if (path === '/demo') return <DemoScreen />;
  if (path === '/preflight') return <PreflightScreen />;
  if (!session) return path === '/profiles/new' ? <CreateProfileScreen /> : <ProfilesScreen />;

  const opportunity = /^\/opportunity\/([a-z0-9_]+)(\/why)?$/.exec(path);
  if (opportunity?.[1]) {
    return opportunity[2] ? <WhyScreen opportunityId={opportunity[1]} /> : <OpportunityScreen opportunityId={opportunity[1]} />;
  }
  const ask = /^\/ask(?:\/([a-z0-9_]+))?$/.exec(path);
  if (ask) return <AskScreen opportunityId={ask[1] ?? null} />;
  if (path === '/interview') return <InterviewScreen />;
  if (path === '/matches') return <MatchesScreen />;
  if (path === '/class') return <ClassScreen />;
  if (path === '/family') return <FamilyScreen />;
  return <HomeScreen />;
}

function localStore() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** What a student sees when a screen fails: a clear sign, a way to try again and a way home. */
function Recover({ reset }: { reset: () => void }) {
  const { t, bundle } = useApp();
  const router = useRouter();
  return (
    <main className="ll-page" data-testid="error-state">
      <p className="ll-alert" role="alert" data-testid="error-message">
        <span aria-hidden="true">! </span>
        {bundle ? t('ui.error_title') : 'Something went wrong. Try again.'}
      </p>
      <button type="button" className="ll-action" data-testid="error-retry" onClick={reset}>
        <span aria-hidden="true">↻ </span>
        {bundle ? t('ui.error_retry') : 'Try again'}
      </button>
      <button
        type="button"
        className="ll-action ll-action--quiet"
        data-testid="error-home"
        onClick={() => {
          reset();
          router.replace('/');
        }}
      >
        <span aria-hidden="true">⌂ </span>
        {bundle ? t('ui.home') : 'Home'}
      </button>
    </main>
  );
}

function Routes({ services, log }: { services: Services; log: ErrorLog }) {
  const { path } = useRouter();
  if (path === '/device-check') {
    return (
      <Suspense fallback={<main className="ll-page">Loading…</main>}>
        <DeviceCheck shell={services.shell} />
      </Suspense>
    );
  }
  if (path === '/teacher') return <TeacherScreen api={services.teacher} packs={services.packs} />;
  return (
    <AppProvider services={services} onBootError={(error) => log.record(error, 'start-up')}>
      <ErrorBoundary log={log} where={placeOf(path)} resetKey={path} fallback={(reset) => <Recover reset={reset} />}>
        <StudentRoutes />
      </ErrorBoundary>
    </AppProvider>
  );
}

export function App({ services }: { services: Services }) {
  const log = useMemo(() => createErrorLog(localStore(), () => services.clock.now()), [services.clock]);
  // Failures outside a screen's render are logged too, so the log tells the whole story.
  useEffect(() => {
    const onError = (event: ErrorEvent) => log.record(event.error ?? event.message, placeOf(window.location.pathname));
    const onRejection = (event: PromiseRejectionEvent) => log.record(event.reason, placeOf(window.location.pathname));
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [log]);
  return (
    <RouterProvider>
      <Routes services={services} log={log} />
    </RouterProvider>
  );
}
