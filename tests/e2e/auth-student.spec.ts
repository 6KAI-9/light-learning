// Row 48, AUTH-2: student sign-up and log-in work on the phone with the network off, the picker shows only an avatar and a
// first name, and a wrong PIN cannot open another student's profile.
// Everything after the first "Ready offline" runs in airplane mode (the browser's offline mode); the language and district packs
// are downloaded first, as a student does before leaving signal (FEATURES_V3 section 0 rule 3).
import type { BrowserContext, Page } from '@playwright/test';
import { expect, networkOff, test, waitForOfflineShell } from './support/harness';
import { PIN_A, PIN_B, chooseLanguageAndRegion, enterPin } from './support/flow';
import { card, chooseMode, chooseWho, fillStudentDetails, signUpStudent, storageDump, switchLink } from './support/auth';

/** Language and district chosen, the app saved, then the network cut and the page reloaded from the phone's own copy. */
async function airplane(context: BrowserContext, page: Page): Promise<void> {
  await chooseLanguageAndRegion(page);
  await waitForOfflineShell(page);
  await networkOff(context, page);
  await page.reload();
  await expect(card(page)).toBeVisible();
}

async function toLogIn(page: Page): Promise<void> {
  await page.goto('/');
  await expect(card(page)).toBeVisible();
  await chooseWho(page, 'student');
  await chooseMode(page, 'log in');
}

/** The offline-first rule: nothing in sign-up or log-in asks the server for anything. */
function watchServerCalls(page: Page): string[] {
  const calls: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/v1/')) calls.push(`${request.method()} ${request.url()}`);
  });
  return calls;
}

test('[row 48] with the network off a student signs up with details and a confirmed PIN, and reaches the app', async ({ context, page, pageErrors }) => {
  await airplane(context, page);
  const calls = watchServerCalls(page);
  await chooseWho(page, 'student');
  await chooseMode(page, 'sign up');
  await signUpStudent(page, { name: 'Asha', pin: PIN_A });
  // Signed in: the app greets the student and shows her name (home), or has gone straight to the first question.
  await expect(page.getByTestId('profile-name').or(page.getByTestId('question')).first()).toBeVisible();
  expect(calls, 'sign-up made no server call').toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('[row 48] with the network off a student logs in from the picker with her PIN, and the vault opens', async ({ context, page, pageErrors }) => {
  await airplane(context, page);
  await chooseWho(page, 'student');
  await chooseMode(page, 'sign up');
  await signUpStudent(page, { name: 'Asha', pin: PIN_A });
  const calls = watchServerCalls(page);

  await page.reload(); // locked again
  await expect(card(page)).toBeVisible();
  await chooseWho(page, 'student');
  await chooseMode(page, 'log in');
  await expect(page.getByTestId('profile-Asha')).toBeVisible();
  await page.getByTestId('profile-Asha').click();
  await enterPin(page, PIN_A);
  await expect(page.getByTestId('profile-name')).toHaveText('Asha');
  expect(calls, 'log-in made no server call').toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('[row 48] a second student signs up on the same phone from the picker, with the network off', async ({ context, page }) => {
  await airplane(context, page);
  await chooseWho(page, 'student');
  await chooseMode(page, 'sign up');
  await signUpStudent(page, { name: 'Asha', pin: PIN_A });
  await page.reload();
  await expect(card(page)).toBeVisible();
  await chooseWho(page, 'student');
  await chooseMode(page, 'log in');
  await expect(switchLink(page, 'newHere')).toBeVisible();
  await switchLink(page, 'newHere').click();
  await signUpStudent(page, { name: 'Bala', pin: PIN_B, avatar: 'avatar_tree', birth: '2008-07', stage: 'class_11' });
  await page.reload();
  await chooseWho(page, 'student');
  await chooseMode(page, 'log in');
  await expect(page.getByTestId('profile-Asha')).toBeVisible();
  await expect(page.getByTestId('profile-Bala')).toBeVisible();
});

test('[row 48] the picker shows each profile as an avatar and a first name only, never a photo or another field', async ({ context, page }) => {
  await airplane(context, page);
  await chooseWho(page, 'student');
  await chooseMode(page, 'sign up');
  await signUpStudent(page, { name: 'Asha', pin: PIN_A });
  await page.reload();
  await chooseWho(page, 'student');
  await chooseMode(page, 'log in');
  await switchLink(page, 'newHere').click();
  await signUpStudent(page, { name: 'Bala', pin: PIN_B, avatar: 'avatar_tree', birth: '2008-07', stage: 'class_11' });
  await toLogIn(page);
  for (const name of ['Asha', 'Bala']) {
    const tile = page.getByTestId(`profile-${name}`);
    await expect(tile).toBeVisible();
    expect((await tile.innerText()).trim(), `${name}'s tile text`).toBe(name);
    // One avatar picture at most, from a static file. No camera photo (a blob or data URL), canvas or video.
    const pictures = await tile.locator('img, canvas, video').evaluateAll((nodes) =>
      nodes.map((node) => ({ tag: node.tagName.toLowerCase(), src: node.getAttribute('src') ?? '' })),
    );
    expect(pictures.length, `${name}'s tile pictures`).toBeLessThanOrEqual(1);
    for (const picture of pictures) {
      expect(picture.tag, `${name}'s tile`).toBe('img');
      expect(picture.src, `${name}'s picture is a static avatar file`).not.toMatch(/^(blob:|data:)/);
    }
  }
  // Nothing else about the two students is on the picker: not the birth year, the class, the stage or the district.
  const pickerText = await card(page).innerText();
  for (const detail of ['2009', '2008', 'Class 12', 'Class 11', 'class_12', 'class_11', 'fixture_district_one']) {
    expect(pickerText, `the picker must not show ${detail}`).not.toContain(detail);
  }
});

test('[row 48] the picker data on the phone is still only ID, first name, picture and last-used time, and holds no detail in plain text', async ({ context, page }) => {
  await airplane(context, page);
  await chooseWho(page, 'student');
  await chooseMode(page, 'sign up');
  await signUpStudent(page, { name: 'Asha', pin: PIN_A });
  const dump = await storageDump(page);
  const rows = dump.stores.profiles as Record<string, unknown>[];
  expect(rows.map((row) => row.first_name)).toEqual(['Asha']);
  expect(Object.keys(rows[0] as object).sort()).toEqual(['first_name', 'last_used_at', 'picture', 'profile_id']);
  const text = JSON.stringify(dump);
  // Birth month, class or stage, district: sealed in the vault with the PIN, never readable in storage (ADR-0040 5).
  for (const marker of ['2009-03', 'class_12', 'f_birth_month', 'f_education_stage', 'f_district', 'f_can_relocate']) {
    expect(text, marker).not.toContain(marker);
  }
});

test('[row 48] a wrong PIN cannot open another student\'s profile, with the network off', async ({ context, page, pageErrors }) => {
  await airplane(context, page);
  await chooseWho(page, 'student');
  await chooseMode(page, 'sign up');
  await signUpStudent(page, { name: 'Asha', pin: PIN_A });
  await page.reload();
  await chooseWho(page, 'student');
  await chooseMode(page, 'log in');
  await switchLink(page, 'newHere').click();
  await signUpStudent(page, { name: 'Bala', pin: PIN_B, avatar: 'avatar_tree', birth: '2008-07', stage: 'class_11' });

  await toLogIn(page);
  await page.getByTestId('profile-Asha').click();
  await enterPin(page, PIN_B); // Bala's PIN on Asha's profile
  await expect(page.getByRole('alert').filter({ hasText: /not right/i }).first()).toBeVisible();
  await expect(page.getByTestId('profile-name')).toHaveCount(0);
  await expect(page.getByTestId('matches')).toHaveCount(0);
  await page.getByTestId('unlock-cancel').click();
  await page.getByTestId('profile-Asha').click();
  await enterPin(page, PIN_A);
  await expect(page.getByTestId('profile-name')).toHaveText('Asha');
  expect(pageErrors).toEqual([]);
});

test('[row 48] a PIN typed twice differently makes no profile; typing the same PIN twice does', async ({ context, page }) => {
  await airplane(context, page);
  await chooseWho(page, 'student');
  await chooseMode(page, 'sign up');
  await fillStudentDetails(page, { name: 'Asha', pin: PIN_A });
  await enterPin(page, PIN_A);
  await enterPin(page, PIN_B); // the confirmation does not match
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(page.getByTestId('profile-name')).toHaveCount(0);
  await expect(page.getByTestId('question')).toHaveCount(0);
  await page.reload();
  await chooseWho(page, 'student');
  await chooseMode(page, 'log in');
  await expect(page.getByTestId('profile-Asha'), 'no profile was made by the mismatch').toHaveCount(0);

  // The pad starts again from the first entry after a mismatch (sent to app as part of the contract).
  await chooseMode(page, 'sign up');
  await fillStudentDetails(page, { name: 'Asha', pin: PIN_A });
  await enterPin(page, PIN_A);
  await enterPin(page, PIN_B);
  await expect(page.getByRole('alert').first()).toBeVisible();
  await enterPin(page, PIN_A);
  await enterPin(page, PIN_A);
  await expect(page.getByTestId('profile-name').or(page.getByTestId('question')).first()).toBeVisible();
});

test('[row 48] "Forgot PIN?" says honestly that the profile cannot be recovered without the PIN', async ({ context, page }) => {
  await airplane(context, page);
  await chooseWho(page, 'student');
  await chooseMode(page, 'sign up');
  await signUpStudent(page, { name: 'Asha', pin: PIN_A });
  await toLogIn(page);
  await page.getByTestId('profile-Asha').click();
  const forgot = page.getByRole('button', { name: /forgot (your )?pin/i }).or(page.getByRole('link', { name: /forgot (your )?pin/i })).first();
  await expect(forgot).toBeVisible();
  await forgot.click();
  const explanation = page.getByText(/cannot be recovered|can.?t be recovered|cannot recover|can.?t recover|no way to recover/i).first();
  await expect(explanation).toBeVisible();
  // The same explanation also says that a teacher can help restore it online later (AUTH-2, AUTH-5).
  await expect(page.getByText(/(recover|restore)[\s\S]*teacher|teacher[\s\S]*(recover|restore)/i).first()).toBeVisible();
});
