import { lazy, Suspense, useEffect, useState, type MouseEvent } from 'react';
import type { OfflineShell } from '../providers/offline';
import { ShellStatusBadge } from './ShellStatusBadge';

const DeviceCheck = lazy(() => import('./device-check/DeviceCheck'));

function usePath(): [string, (path: string) => void] {
  const [path, setPath] = useState(() => window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const go = (next: string) => {
    window.history.pushState(null, '', next);
    setPath(next);
    window.scrollTo(0, 0);
  };
  return [path, go];
}

export function App({ shell }: { shell: OfflineShell }) {
  const [path, go] = usePath();
  const follow = (event: MouseEvent<HTMLAnchorElement>, to: string) => {
    event.preventDefault();
    go(to);
  };

  if (path === '/device-check') {
    return (
      <Suspense fallback={<main className="ll-page">Loading…</main>}>
        <DeviceCheck shell={shell} />
      </Suspense>
    );
  }

  return (
    <main className="ll-page" data-testid="app-shell">
      <h1>Light Learning</h1>
      <ShellStatusBadge shell={shell} />
      <a
        className="ll-button ll-button--quiet"
        href="/device-check"
        onClick={(event) => follow(event, '/device-check')}
      >
        Check this device
      </a>
    </main>
  );
}
