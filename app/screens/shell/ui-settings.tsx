// Theme and accessibility settings (UI-1, A11Y-1). The app opens in light mode whatever the device says (ADR-0037). They apply to <html> at once, so nothing
// needs a reload, and are announced through one polite live region. Logged out they live in
// localStorage; while a student is unlocked they are kept in that student's vault instead.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export type Theme = 'light' | 'dark';
export const TEXT_SIZES = [100, 125, 150, 200] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export interface A11ySettings {
  textSize: TextSize;
  contrast: boolean;
  reduceMotion: boolean;
  simple: boolean;
  readAloud: boolean;
  /** The voice is muted: no prompt speaks by itself. Kept per student in the vault (VOX-1). */
  muted: boolean;
}

export const DEFAULT_A11Y: A11ySettings = { textSize: 100, contrast: false, reduceMotion: false, simple: false, readAloud: false, muted: false };
export const THEME_KEY = 'll.theme';
export const A11Y_KEY = 'll.a11y';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readTheme(): Theme | null {
  try {
    const saved = storage()?.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

export function parseA11y(raw: unknown): A11ySettings {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const size = TEXT_SIZES.find((candidate) => candidate === value.textSize) ?? 100;
  return {
    textSize: size,
    contrast: value.contrast === true,
    reduceMotion: value.reduceMotion === true,
    simple: value.simple === true,
    readAloud: value.readAloud === true,
    muted: value.muted === true,
  };
}

function readDeviceA11y(): A11ySettings {
  try {
    return parseA11y(JSON.parse(storage()?.getItem(A11Y_KEY) ?? '{}'));
  } catch {
    return DEFAULT_A11Y;
  }
}

function applyToDocument(theme: Theme, a11y: A11ySettings): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', a11y.contrast ? 'contrast' : theme);
  root.setAttribute('data-text-size', String(a11y.textSize));
  if (a11y.reduceMotion) root.setAttribute('data-motion', 'reduce');
  else root.removeAttribute('data-motion');
}

/** Where an unlocked student's settings are kept (their vault). */
export interface SessionBinding {
  stored: A11ySettings | undefined;
  save(settings: A11ySettings): void;
}

export interface UiSettings {
  theme: Theme;
  a11y: A11ySettings;
  toggleTheme(): void;
  setA11y(change: Partial<A11ySettings>, announcement: string): void;
  announce(message: string): void;
  bindSession(binding: SessionBinding | null): void;
  /** The accessibility panel in the header, which a screen (the profile) can also open. */
  panelOpen: boolean;
  setPanelOpen(open: boolean): void;
}

const UiSettingsContext = createContext<UiSettings | null>(null);

export function useUiSettings(): UiSettings {
  const value = useContext(UiSettingsContext);
  if (!value) throw new Error('useUiSettings must be used inside UiSettingsProvider');
  return value;
}

export function UiSettingsProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => readTheme() ?? 'light');
  const [a11y, setA11yState] = useState<A11ySettings>(readDeviceA11y);
  const [message, setMessage] = useState('');
  const [panelOpen, setPanelOpen] = useState(false);
  const binding = useRef<SessionBinding | null>(null);
  const saved = useRef(readTheme() !== null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => applyToDocument(theme, a11y), [theme, a11y]);

  const announce = useCallback((text: string) => {
    // A changed string is what a screen reader notices, so a repeat gets a trailing space.
    setMessage((previous) => (previous === text ? `${text} ` : text));
  }, []);

  const toggleTheme = useCallback(() => {
    const next: Theme = themeRef.current === 'dark' ? 'light' : 'dark';
    themeRef.current = next;
    saved.current = true;
    setThemeState(next);
    try {
      storage()?.setItem(THEME_KEY, next);
    } catch {
      // Private windows can refuse storage; the choice still holds until the page closes.
    }
  }, []);

  const latest = useRef(a11y);
  latest.current = a11y;

  const setA11y = useCallback(
    (change: Partial<A11ySettings>, announcement: string) => {
      const next = { ...latest.current, ...change };
      latest.current = next;
      setA11yState(next);
      if (binding.current) binding.current.save(next);
      else {
        try {
          storage()?.setItem(A11Y_KEY, JSON.stringify(next));
        } catch {
          // Private windows can refuse storage; the setting still holds for this visit.
        }
      }
      announce(announcement);
    },
    [announce],
  );

  const bindSession = useCallback((next: SessionBinding | null) => {
    binding.current = next;
    if (next?.stored) setA11yState(parseA11y(next.stored));
    else if (!next) setA11yState(readDeviceA11y());
  }, []);

  const value = useMemo(
    () => ({ theme, a11y, toggleTheme, setA11y, announce, bindSession, panelOpen, setPanelOpen }),
    [theme, a11y, toggleTheme, setA11y, announce, bindSession, panelOpen],
  );

  return (
    <UiSettingsContext.Provider value={value}>
      {children}
      <div className="ll-offscreen" role="status" aria-live="polite" data-testid="a11y-announcer">
        {message}
      </div>
    </UiSettingsContext.Provider>
  );
}
