// A very small path router: the app has few routes and every byte counts on a weak phone.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

interface Router {
  path: string;
  go(path: string): void;
  replace(path: string): void;
  back(): void;
}

const RouterContext = createContext<Router | null>(null);

export function useRouter(): Router {
  const router = useContext(RouterContext);
  if (!router) throw new Error('useRouter must be used inside RouterProvider');
  return router;
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = useCallback((next: string) => {
    window.history.pushState(null, '', next);
    setPath(next);
    window.scrollTo(0, 0);
  }, []);

  const replace = useCallback((next: string) => {
    window.history.replaceState(null, '', next);
    setPath(next);
    window.scrollTo(0, 0);
  }, []);

  const back = useCallback(() => window.history.back(), []);
  const value = useMemo(() => ({ path, go, replace, back }), [path, go, replace, back]);
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}
