// Row 47, AUTH-1: the auth card on the landing page, on a 360 px phone.
//   Two tabs, Student and Teacher; inside each, two modes, Log in and Sign up (a segmented control), a link under the form
//   ("New here? Sign up" / "Already have a profile? Log in"), a "Need help?" link to the FAQ, and the last tab used is
//   remembered on this device. The wording is "Log in" and "Sign up", never "Sign On".
// Expected wording comes from FEATURES_V3 AUTH-1, not from the app. Finders are by role and name (support/auth.ts).
import type { Page } from '@playwright/test';
import { expect, test, waitForOfflineShell } from './support/harness';
import { NAME, type Who, card, chooseMode, chooseWho, isSelected, switchLink } from './support/auth';

test.use({ viewport: { width: 360, height: 640 } });

async function landing(page: Page): Promise<void> {
  await page.goto('/');
  await expect(card(page)).toBeVisible();
}

test('[row 47] the card has a Student tab and a Teacher tab, and the Student tab is selected on a first visit', async ({ page }) => {
  await landing(page);
  const student = card(page).getByRole('tab', { name: NAME.student });
  const teacher = card(page).getByRole('tab', { name: NAME.teacher });
  await expect(student).toBeVisible();
  await expect(teacher).toBeVisible();
  expect(await isSelected(student)).toBe(true);
  expect(await isSelected(teacher)).toBe(false);
  await expect(card(page).getByRole('tablist').first()).toBeVisible();
});

for (const who of ['student', 'teacher'] as Who[]) {
  test(`[row 47] the ${who} tab has Log in and Sign up modes, and selecting one shows it as selected and the other as not`, async ({ page }) => {
    await landing(page);
    await chooseWho(page, who);
    const logIn = card(page).getByRole('tab', { name: NAME.logIn });
    const signUp = card(page).getByRole('tab', { name: NAME.signUp });
    await expect(logIn).toBeVisible();
    await expect(signUp).toBeVisible();
    await chooseMode(page, 'sign up');
    expect(await isSelected(signUp)).toBe(true);
    expect(await isSelected(logIn)).toBe(false);
    await chooseMode(page, 'log in');
    expect(await isSelected(logIn)).toBe(true);
    expect(await isSelected(signUp)).toBe(false);
  });

  test(`[row 47] the ${who} tab links "New here? Sign up" under the Log in form and "Already have a profile? Log in" under the Sign up form`, async ({ page }) => {
    await landing(page);
    await chooseWho(page, who);
    await chooseMode(page, 'log in');
    await expect(switchLink(page, 'newHere')).toBeVisible();
    await switchLink(page, 'newHere').click();
    await expect(card(page).getByRole('tab', { name: NAME.signUp })).toHaveAttribute('aria-selected', 'true');
    await expect(switchLink(page, 'haveProfile')).toBeVisible();
    await switchLink(page, 'haveProfile').click();
    await expect(card(page).getByRole('tab', { name: NAME.logIn })).toHaveAttribute('aria-selected', 'true');
  });
}

test('[row 47] the Teacher tab asks for an email and a password to log in, and the AUTH-3 fields to sign up', async ({ page }) => {
  await landing(page);
  await chooseWho(page, 'teacher');
  await chooseMode(page, 'log in');
  await expect(card(page).getByLabel(/^email$/i)).toBeVisible();
  await expect(card(page).getByLabel(/^password$/i)).toBeVisible();
  await expect(card(page).getByRole('button', { name: NAME.logIn })).toBeVisible();
  await chooseMode(page, 'sign up');
  for (const label of [/^name$/i, /^designation$/i, /^institution$/i, /^institution type$/i, /^district$/i, /^email$/i, /^password$/i]) {
    await expect(card(page).getByLabel(label), `sign-up field ${label}`).toBeVisible();
  }
  await expect(card(page).getByRole('button', { name: NAME.signUp })).toBeVisible();
});

test('[row 47] "Need help?" is a link to the FAQ', async ({ page }) => {
  await landing(page);
  const help = card(page).getByRole('link', { name: NAME.help });
  await expect(help).toBeVisible();
  expect(await help.getAttribute('href')).toMatch(/faq/i);
  await chooseWho(page, 'teacher');
  await expect(card(page).getByRole('link', { name: NAME.help })).toBeVisible();
});

test('[row 47] the last tab used is restored on this device, after a reload and after one with the network off', async ({ context, page }) => {
  await landing(page);
  await chooseWho(page, 'teacher');
  await page.reload();
  await expect(card(page)).toBeVisible();
  expect(await isSelected(card(page).getByRole('tab', { name: NAME.teacher }))).toBe(true);
  expect(await isSelected(card(page).getByRole('tab', { name: NAME.student }))).toBe(false);

  await chooseWho(page, 'student');
  await page.reload();
  await expect(card(page)).toBeVisible();
  expect(await isSelected(card(page).getByRole('tab', { name: NAME.student }))).toBe(true);

  await chooseWho(page, 'teacher');
  await waitForOfflineShell(page);
  await context.setOffline(true);
  await page.reload();
  await expect(card(page)).toBeVisible();
  expect(await isSelected(card(page).getByRole('tab', { name: NAME.teacher }))).toBe(true);
});

test('[row 47] the card says "Log in" and "Sign up", and never "Sign On"', async ({ page }) => {
  await landing(page);
  const text = await card(page).innerText();
  expect(text).toMatch(/log ?in/i);
  expect(text).toMatch(/sign ?up/i);
  expect(text).not.toMatch(/sign on/i);
});
