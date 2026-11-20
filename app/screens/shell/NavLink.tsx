// A real link that moves inside the app without a page load; a modified click still opens a new tab.
import type { ReactNode } from 'react';
import { useRouter } from '../router';

export function NavLink({
  to,
  children,
  className,
  current = false,
  testId,
}: {
  to: string;
  children: ReactNode;
  className?: string;
  current?: boolean;
  testId?: string;
}) {
  const router = useRouter();
  return (
    <a
      href={to}
      className={className}
      aria-current={current ? 'page' : undefined}
      data-testid={testId}
      onClick={(event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        router.go(to);
      }}
    >
      {children}
    </a>
  );
}
