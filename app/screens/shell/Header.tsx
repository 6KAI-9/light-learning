// The header on every screen (UI-4): logo, language, notifications, theme, accessibility, and the
// student's picture once unlocked. It also shows the offline chip and the update prompt.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Accessibility, Bell, Globe, Moon, Sun, WifiOff, X } from 'lucide-react';
import { useRouter } from '../router';
import { useAppOptional } from '../state/AppContext';
import { A11yPanel } from './A11yPanel';
import { useChrome, useShellState } from './chrome-context';
import { useLabel } from './labels';
import { LogoMark } from './Logo';
import { useOnline } from './online';
import { Picture } from './Picture';
import { NavLink } from './NavLink';
import { useUiSettings } from './ui-settings';

/** Notifications arrive in phase C (NAV-1); until then the bell is honest: none, and a real empty state. */
const UNREAD = 0;

function NotificationsButton() {
  const label = useLabel();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        button.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);
  return (
    <>
      <button
        type="button"
        ref={button}
        className="ll-icon-button ll-bell"
        aria-label={label('ui.notifications_unread', 'Notifications, {count} unread', { count: UNREAD })}
        aria-expanded={open}
        data-testid="bell"
        data-unread={UNREAD}
        onClick={() => setOpen((value) => !value)}
      >
        <Bell aria-hidden="true" />
        {UNREAD > 0 && (
          <span className="ll-badge" aria-hidden="true" data-testid="bell-count">
            {UNREAD}
          </span>
        )}
      </button>
      {open && (
        <div className="ll-panel ll-panel--small" role="dialog" aria-modal="false" aria-label={label('ui.notifications', 'Notifications')} data-testid="notifications-panel">
          <div className="ll-panel__head">
            <h2 className="ll-panel__title">{label('ui.notifications', 'Notifications')}</h2>
            <button type="button" className="ll-icon-button" aria-label={label('ui.a11y_close', 'Close')} onClick={close}>
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="ll-empty">
            <span className="ll-badge-icon ll-badge-icon--large">
              <Bell aria-hidden="true" size={24} />
            </span>
            <p>{label('ui.notifications_none', 'No notifications yet')}</p>
          </div>
        </div>
      )}
    </>
  );
}

function ThemeButton() {
  const label = useLabel();
  const { theme, toggleTheme, announce } = useUiSettings();
  const toDark = theme === 'light';
  const name = toDark ? label('ui.theme_to_dark', 'Switch to dark theme') : label('ui.theme_to_light', 'Switch to light theme');
  return (
    <button
      type="button"
      className="ll-icon-button"
      aria-label={name}
      data-testid="theme-toggle"
      onClick={() => {
        toggleTheme();
        announce(toDark ? label('ui.theme_dark_on', 'Dark theme on') : label('ui.theme_light_on', 'Light theme on'));
      }}
    >
      {toDark ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
    </button>
  );
}

function UpdatePrompt() {
  const { shell } = useChrome();
  const app = useAppOptional();
  const status = useShellState();
  const label = useLabel();
  if (!status.updateWaiting || !app) return null;
  return (
    <p className="ll-strip" role="status" data-testid="update-prompt">
      <span>{app.t('ui.update_ready')}</span>
      <button type="button" className="ll-button ll-button--small" data-testid="update-accept" onClick={shell.applyUpdate}>
        {app.bundle ? app.t('ui.update_now') : label('ui.update_now', 'Update now')}
      </button>
    </p>
  );
}

export function Header() {
  const label = useLabel();
  const app = useAppOptional();
  const router = useRouter();
  const online = useOnline();
  const { panelOpen, setPanelOpen } = useUiSettings();
  const panelButton = useRef<HTMLButtonElement>(null);
  const closePanel = useCallback(() => {
    setPanelOpen(false);
    panelButton.current?.focus();
  }, [setPanelOpen]);
  const language = app?.index?.language_packs.find((pack) => pack.language === app.settings.language);
  const session = app?.session ?? null;
  return (
    <header className={`ll-header${session ? ' ll-header--signed' : ''}`} data-testid="app-header">
      <div className="ll-wrap ll-header__row">
        <NavLink to="/" className="ll-logo" testId="logo">
          <LogoMark />
          <span className="ll-logo__word">{label('ui.app_name', 'Light Learning')}</span>
        </NavLink>
        <div className="ll-header__tools">
          <button
            type="button"
            className="ll-icon-button ll-icon-button--wide"
            aria-label={app?.bundle ? app.t('ui.choose_language') : label('ui.choose_language', 'Choose your language')}
            data-testid="change-language"
            onClick={() => router.go('/language')}
          >
            <Globe aria-hidden="true" />
            {language && (
              <span className="ll-header__lang" lang="en">
                {language.language.toUpperCase()}
              </span>
            )}
          </button>
          <NotificationsButton />
          <ThemeButton />
          <button
            type="button"
            className="ll-icon-button"
            aria-label={label('ui.a11y_open', 'Accessibility settings')}
            aria-expanded={panelOpen}
            ref={panelButton}
            data-testid="a11y-button"
            onClick={() => setPanelOpen(!panelOpen)}
          >
            <Accessibility aria-hidden="true" />
          </button>
          {session && (
            <button
              type="button"
              className="ll-icon-button ll-avatar-button"
              aria-label={label('ui.profile_of', 'Profile: {name}', { name: session.profile.first_name })}
              data-testid="header-avatar"
              onClick={() => router.go('/profile')}
            >
              <Picture id={session.profile.picture} size={36} />
            </button>
          )}
        </div>
      </div>
      {panelOpen && <A11yPanel onClose={closePanel} />}
      {!online && (
        <p className="ll-strip ll-strip--offline" role="status" data-testid="offline-chip">
          <WifiOff aria-hidden="true" />
          {label('ui.offline_chip', 'Offline: everything you need still works')}
        </p>
      )}
      <UpdatePrompt />
    </header>
  );
}
