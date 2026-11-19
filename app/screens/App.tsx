import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react';
import { TeacherScreen } from './teacher/TeacherScreen';
import { RouterProvider, useRouter } from './router';
import { AppProvider, useApp, type Services } from './state/AppContext';
import { DemoScreen } from './student/DemoScreen';
import { PreflightScreen } from './student/PreflightScreen';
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
  if (path === '/interview') return <InterviewScreen />;
  if (path === '/matches') return <MatchesScreen />;
  if (path === '/class') return <ClassScreen />;
  if (path === '/family') return <FamilyScreen />;
  return <HomeScreen />;
}

function Routes({ services }: { services: Services }) {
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
    <AppProvider services={services}>
      <StudentRoutes />
    </AppProvider>
  );
}

export function App({ services }: { services: Services }) {
  return (
    <RouterProvider>
      <Routes services={services} />
    </RouterProvider>
  );
}
