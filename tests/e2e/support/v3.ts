// Shared finders for the v3 overhaul specs (rows 39-46). FEATURES_V3 section 0 rule 7: every element is found by
// role and accessible name, never by CSS class or layout. The names below are the ones agreed with the app
// teammate (see docs/reviews/v3-phase-a.md); changing a name in the app means changing it here, once.
// Attributes on <html> (data-theme, data-text-size, data-motion) are the ADR-0035 (1) contract, not styling.
import type { BrowserContext, Locator, Page } from '@playwright/test';
import { expect, networkOff, waitForOfflineShell } from './harness';
import { PIN_A, chooseLanguageAndRegion, createProfile, openMatch, unlock, walkAsha } from './flow';

export const NAME = {
  home: /light learning/i,
  language: /language/i,
  bell: /notification/i,
  theme: /theme|dark|light mode/i,
  a11y: /accessibility/i,
  avatar: /profile|asha/i,
  card: /log ?in|sign ?up|welcome|get started/i,
  notice: /notice|announcement/i,
  dismiss: /dismiss|close/i,
  offlineChip: /everything you need still works/i,
  readyOffline: /ready offline/i,
} as const;

export const banner = (page: Page): Locator => page.getByRole('banner');

export const themeToggle = (page: Page): Locator =>
  banner(page).getByRole('button', { name: NAME.theme }).or(banner(page).getByRole('switch', { name: NAME.theme })).first();

export const a11yButton = (page: Page): Locator => banner(page).getByRole('button', { name: NAME.a11y }).first();

export const theme = (page: Page): Promise<string | null> => page.locator('html').getAttribute('data-theme');

export const bodyBackground = (page: Page): Promise<string> =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

/** The accessibility panel, whichever container role the app chose. */
export const panel = (page: Page): Locator =>
  page
    .getByRole('dialog', { name: NAME.a11y })
    .or(page.getByRole('region', { name: NAME.a11y }))
    .or(page.getByRole('complementary', { name: NAME.a11y }))
    .or(page.getByRole('group', { name: NAME.a11y }))
    .first();

export async function openPanel(page: Page): Promise<void> {
  if (!(await panel(page).isVisible().catch(() => false))) await a11yButton(page).click();
  await expect(panel(page)).toBeVisible();
}

export async function closePanel(page: Page): Promise<void> {
  if (!(await panel(page).isVisible().catch(() => false))) return;
  const close = panel(page).getByRole('button', { name: /close|done|ok/i }).first();
  if (await close.isVisible().catch(() => false)) await close.click();
  else await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
}

/** A setting control inside the panel: a switch, checkbox, radio or button with this name. */
export const setting = (page: Page, name: RegExp): Locator => {
  const inside = panel(page);
  return inside
    .getByRole('switch', { name })
    .or(inside.getByRole('checkbox', { name }))
    .or(inside.getByRole('radio', { name }))
    .or(inside.getByRole('button', { name }))
    .first();
};

export const TEXT_SIZES = [100, 125, 150, 200] as const;
export const textSize = (percent: number): RegExp => new RegExp(`(^|\\D)${percent}\\s*(%|percent)`, 'i');

/** True when a switch, checkbox, radio or toggle button reports itself on. */
export async function isOn(control: Locator): Promise<boolean> {
  return control.evaluate((el) => {
    const checked = el.getAttribute('aria-checked') ?? el.getAttribute('aria-pressed') ?? el.getAttribute('aria-current');
    if (checked !== null) return checked === 'true' || checked === 'page';
    return (el as HTMLInputElement).checked === true;
  });
}

/** Text held by every live region right now. */
export const liveText = (page: Page): Promise<string> =>
  page.evaluate(() =>
    [...document.querySelectorAll('[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"]')]
      .map((el) => (el.textContent ?? '').trim())
      .filter(Boolean)
      .join(' | '),
  );

/** The screens of release 2, each reached the way a student or teacher reaches it. */
export interface Screen {
  name: string;
  /** Moves from the previous screen to this one without reloading. */
  reach(page: Page): Promise<void>;
}

export const STUDENT_SCREENS: Screen[] = [
  {
    name: 'landing',
    reach: async (page) => {
      await page.goto('/');
      await expect(page.getByTestId('language-en')).toBeVisible();
    },
  },
  {
    name: 'region',
    reach: async (page) => {
      await page.getByTestId('language-en').click();
      await expect(page.getByTestId('region-fixture_district_one')).toBeVisible();
    },
  },
  {
    name: 'profile name',
    reach: async (page) => {
      await page.getByTestId('region-fixture_district_one').click();
      await expect(page.getByTestId('first-name')).toBeVisible();
    },
  },
  {
    // AUTH-2: name, picture, birth month and year, class or stage are one details screen; the picture is chosen on it.
    name: 'profile picture',
    reach: async (page) => {
      await page.getByTestId('first-name').fill('Asha');
      await page.getByTestId('avatar_sun').click();
      await page.getByLabel(/birth.?month/i).selectOption('03');
      await page.getByLabel(/birth.?year/i).selectOption('2009');
      await page.getByLabel(/class.?or.?stage/i).selectOption('class_12');
      await expect(page.getByTestId('next')).toBeEnabled();
    },
  },
  {
    name: 'PIN pad',
    reach: async (page) => {
      await page.getByTestId('next').click();
      await expect(page.getByTestId('pin-key-1')).toBeVisible();
    },
  },
  {
    // The PIN is typed twice (AUTH-2): the pad starts again for the confirmation.
    name: 'home',
    reach: async (page) => {
      for (const digit of PIN_A) await page.getByTestId(`pin-key-${digit}`).click();
      for (const digit of PIN_A) await page.getByTestId(`pin-key-${digit}`).click();
      await expect(page.getByTestId('profile-name')).toHaveText('Asha');
    },
  },
  {
    name: 'interview question',
    reach: async (page) => {
      await page.getByTestId('start-interview').click();
      await expect(page.getByTestId('question')).toBeVisible();
    },
  },
  {
    name: 'matches',
    reach: async (page) => {
      await walkAsha(page);
      await expect(page.getByTestId('matches')).toBeVisible();
    },
  },
  {
    name: 'opportunity',
    reach: async (page) => {
      await openMatch(page, 'a');
    },
  },
  {
    name: 'family summary',
    reach: async (page) => {
      await page.goto('/');
      await unlock(page, 'Asha', PIN_A);
      await page.getByTestId('open-family').click();
      await expect(page.getByTestId('family-summary')).toBeVisible();
    },
  },
  {
    name: 'teacher sign-in',
    reach: async (page) => {
      await page.goto('/teacher');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    },
  },
];

/** Walks the student journey once and runs `check` on every screen. */
export async function eachScreen(page: Page, check: (screen: Screen) => Promise<void>): Promise<void> {
  for (const screen of STUDENT_SCREENS) {
    await screen.reach(page);
    await check(screen);
  }
}

/** Waits for the saved-app badge, then turns the network off the browser's way. */
export async function goOffline(context: BrowserContext, page: Page): Promise<void> {
  await waitForOfflineShell(page);
  await networkOff(context, page);
}

/** Student set up by the existing flow, locked again, on the picker. */
export async function studentOnPicker(page: Page): Promise<void> {
  await chooseLanguageAndRegion(page);
  await createProfile(page, 'Asha', PIN_A);
  await page.goto('/');
}
