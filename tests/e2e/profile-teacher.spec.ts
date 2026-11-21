// Row 51 (e2e half), PROF-2, and the Teacher tab of the auth card (AUTH-1, AUTH-3), on screens only.
//   - a teacher signs up and logs in from the card; the phone sends exactly the CONTRACTS 6.11 sign-up body and the 6.5 token form;
//   - the teacher's profile shows name, designation, institution, institution type, district, the verification badge,
//     the classes with their codes, and the office-hours line when there is one;
//   - a student who joined a class sees the teacher card: name, designation, institution and badge, and nothing else.
// The API is stood in for by support/teacher-mock.ts (shapes from CONTRACTS 6.5, 6.6, 6.11); the real endpoints are row 49 (tests/api).
// Expected texts are the AUTH-3 wording ("Junior College", "Training Officer") and AUTH-4's badge wording ("Unverified teacher",
// "Verified: email at [domain]", "Verified: invited by [name]"), not the app's output.
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './support/harness';
import { PIN_A, enterPin } from './support/flow';
import { card, chooseMode, chooseWho, firstStudent } from './support/auth';
import { type TeacherAccount, type Verification, mockTeacherApi } from './support/teacher-mock';

const DESIGNATION = { teacher: 'Teacher', lecturer: 'Lecturer', principal: 'Principal', training_officer: 'Training Officer', coordinator: 'Coordinator' } as const;
const INSTITUTION_TYPE = { school: 'School', junior_college: 'Junior College', iti: 'ITI', polytechnic: 'Polytechnic', degree_college: 'Degree College', ngo: 'NGO' } as const;

const MEENA: TeacherAccount = {
  name: 'Meena Rao',
  designation: 'lecturer',
  institution: 'FIXTURE Junior College',
  institution_type: 'junior_college',
  district: 'fixture_district_one',
  email: 'meena.rao@fixture.example',
  password: 'a-long-fixture-password',
  verification: { kind: 'none', detail: null },
  office_hours: 'Mon to Fri, 4 to 5 pm',
  classes: [{ class_code: '123456', name: 'FIXTURE Class 12 A' }, { class_code: '234567', name: 'FIXTURE Class 11 B' }],
};

const profileLink = (page: Page): Locator =>
  page.getByRole('link', { name: /^(my )?profile$/i }).or(page.getByRole('button', { name: /^(my )?profile$/i })).first();

async function teacherForm(page: Page, mode: 'log in' | 'sign up'): Promise<void> {
  await page.goto('/');
  await expect(card(page)).toBeVisible();
  await chooseWho(page, 'teacher');
  await chooseMode(page, mode);
}

async function logInAs(page: Page, who: Pick<TeacherAccount, 'email' | 'password'>): Promise<void> {
  await teacherForm(page, 'log in');
  await card(page).getByLabel(/^email$/i).fill(who.email);
  await card(page).getByLabel(/^password$/i).fill(who.password);
  await card(page).getByRole('button', { name: /^log ?in$/i }).click();
}

async function openTeacherProfile(page: Page): Promise<void> {
  await expect(profileLink(page)).toBeVisible({ timeout: 20_000 });
  await profileLink(page).click();
  await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(/profile/i);
}

async function fillSignUp(page: Page, who: TeacherAccount, password = who.password): Promise<void> {
  await card(page).getByLabel(/^name$/i).fill(who.name);
  await card(page).getByLabel(/^designation$/i).selectOption(who.designation);
  await card(page).getByLabel(/^institution$/i).fill(who.institution);
  await card(page).getByLabel(/^institution type$/i).selectOption(who.institution_type);
  await card(page).getByLabel(/^district$/i).selectOption(who.district);
  await card(page).getByLabel(/^email$/i).fill(who.email);
  await card(page).getByLabel(/^password$/i).fill(password);
}

const badgeFor = (verification: Verification): { shown: RegExp; hidden?: RegExp } => {
  switch (verification.kind) {
    case 'none':
      return { shown: /unverified teacher/i };
    case 'email':
      return { shown: new RegExp(`verified:? ?email at ${(verification.detail ?? '').replace(/\./g, '\\.')}`, 'i'), hidden: /unverified/i };
    case 'invite':
      return { shown: new RegExp(`verified:? ?invited by ${verification.detail}`, 'i'), hidden: /unverified/i };
    default:
      return { shown: /verified/i, hidden: /unverified/i };
  }
};

test.describe('teacher sign-up and log-in from the card', () => {
  test('[row 51] a teacher signs up from the card: the phone sends the 6.11 body, then the 6.5 token request, and lands signed in', async ({ context, page }) => {
    const mock = await mockTeacherApi(context);
    await teacherForm(page, 'sign up');
    await fillSignUp(page, MEENA);
    await card(page).getByRole('button', { name: /^sign ?up$/i }).click();
    await expect(profileLink(page)).toBeVisible({ timeout: 20_000 });

    const [signUp] = mock.requests('POST', '/v1/teachers');
    expect(signUp?.json).toEqual({
      name: 'Meena Rao',
      designation: 'lecturer',
      institution: 'FIXTURE Junior College',
      institution_type: 'junior_college',
      district: 'fixture_district_one',
      email: 'meena.rao@fixture.example',
      password: 'a-long-fixture-password',
    });
    // Sign-up never returns a token, so the client logs in next, as the OAuth2 password flow says (CONTRACTS 6.5, 6.11).
    const [token] = mock.requests('POST', '/v1/auth/token');
    expect(token?.form).toEqual({ grant_type: 'password', username: 'meena.rao@fixture.example', password: 'a-long-fixture-password' });
    expect(signUp?.headers.authorization, 'sign-up is sent with no credentials').toBeUndefined();
  });

  test('[row 47] a teacher who typed an easy password sees the problem and is not signed in', async ({ context, page }) => {
    const mock = await mockTeacherApi(context);
    mock.signUp.next = 'weak';
    await teacherForm(page, 'sign up');
    await fillSignUp(page, MEENA, 'short-pw');
    await card(page).getByRole('button', { name: /^sign ?up$/i }).click();
    await expect(page.getByRole('alert').filter({ hasText: /password/i }).first()).toBeVisible();
    await expect(profileLink(page)).toHaveCount(0);
    expect(mock.requests('POST', '/v1/auth/token'), 'no log-in after a refused sign-up').toEqual([]);
  });

  test('[row 47] a teacher who signs up with an email already registered is told so', async ({ context, page }) => {
    const mock = await mockTeacherApi(context, [MEENA]);
    mock.signUp.next = 'taken';
    await teacherForm(page, 'sign up');
    await fillSignUp(page, MEENA);
    await card(page).getByRole('button', { name: /^sign ?up$/i }).click();
    await expect(page.getByRole('alert').filter({ hasText: /email/i }).first()).toBeVisible();
    await expect(profileLink(page)).toHaveCount(0);
  });

  test('[row 47] a teacher logs in with the right password, and a wrong one is refused with a message and no sign-in', async ({ context, page }) => {
    const mock = await mockTeacherApi(context, [MEENA]);
    await logInAs(page, { email: MEENA.email, password: 'not-the-password' });
    await expect(page.getByRole('alert').filter({ hasText: /not right|incorrect|wrong/i }).first()).toBeVisible();
    await expect(profileLink(page)).toHaveCount(0);
    await card(page).getByLabel(/^password$/i).fill(MEENA.password);
    await card(page).getByRole('button', { name: /^log ?in$/i }).click();
    await expect(profileLink(page)).toBeVisible({ timeout: 20_000 });
    expect(mock.requests('POST', '/v1/auth/token').length).toBe(2);
  });

  test('[row 47] after five wrong passwords the sixth attempt is refused as "too many attempts", even with the right password', async ({ context, page }) => {
    const mock = await mockTeacherApi(context, [MEENA]);
    await logInAs(page, { email: MEENA.email, password: 'wrong-wrong-1' });
    for (let attempt = 2; attempt <= 5; attempt += 1) {
      await card(page).getByLabel(/^password$/i).fill(`wrong-wrong-${attempt}`);
      await card(page).getByRole('button', { name: /^log ?in$/i }).click();
      await expect.poll(() => mock.requests('POST', '/v1/auth/token').length).toBe(attempt);
    }
    await card(page).getByLabel(/^password$/i).fill(MEENA.password);
    await card(page).getByRole('button', { name: /^log ?in$/i }).click();
    await expect(page.getByRole('alert').filter({ hasText: /too many|try again|wait/i }).first()).toBeVisible();
    await expect(profileLink(page)).toHaveCount(0);
  });
});

test.describe('the teacher profile', () => {
  for (const verification of [
    { kind: 'none', detail: null },
    { kind: 'seed', detail: null },
    { kind: 'email', detail: 'vitap.ac.in' },
    { kind: 'invite', detail: 'Sowmiya' },
  ] satisfies Verification[]) {
    test(`[row 51] the profile shows name, designation, institution, type, district, classes with codes, office hours and the badge (${verification.kind})`, async ({ context, page }) => {
      await mockTeacherApi(context, [{ ...MEENA, verification }]);
      await logInAs(page, MEENA);
      await openTeacherProfile(page);
      const main = page.getByRole('main');
      await expect(main).toContainText(MEENA.name);
      await expect(main).toContainText(DESIGNATION[MEENA.designation]);
      await expect(main).toContainText(MEENA.institution);
      await expect(main).toContainText(INSTITUTION_TYPE[MEENA.institution_type]);
      await expect(main).toContainText(/fixture[ _]district[ _]one/i);
      for (const item of MEENA.classes) {
        await expect(main).toContainText(item.name);
        await expect(main).toContainText(item.class_code);
      }
      await expect(main).toContainText(MEENA.office_hours as string);
      const badge = badgeFor(verification);
      await expect(main).toContainText(badge.shown);
      if (badge.hidden) await expect(main).not.toContainText(badge.hidden);
    });
  }

  test('[row 51] a teacher with no office hours and no classes sees a profile with neither, and no "undefined" or "null"', async ({ context, page }) => {
    await mockTeacherApi(context, [{ ...MEENA, office_hours: null, classes: [] }]);
    await logInAs(page, MEENA);
    await openTeacherProfile(page);
    const main = page.getByRole('main');
    await expect(main).toContainText(MEENA.name);
    await expect(main).not.toContainText(/undefined|null|\[object/i);
  });

  test('[row 51] the profile page asks for the teacher\'s own profile with the teacher\'s token', async ({ context, page }) => {
    const mock = await mockTeacherApi(context, [MEENA]);
    await logInAs(page, MEENA);
    await openTeacherProfile(page);
    const [request] = mock.requests('GET', '/v1/teacher/profile');
    expect(request?.headers.authorization).toBe(`Bearer token-for-${MEENA.email}`);
  });
});

test.describe('the teacher card a student sees', () => {
  const OTHER: TeacherAccount = {
    ...MEENA,
    name: 'Ravi Teja',
    designation: 'principal',
    institution: 'FIXTURE ITI',
    institution_type: 'iti',
    email: 'ravi.teja@fixture.example',
    verification: { kind: 'email', detail: 'vitap.ac.in' },
    office_hours: 'Tuesdays, 10 to 11 am',
    classes: [{ class_code: '654321', name: 'FIXTURE ITI Fitters' }],
  };

  async function joinClass(page: Page, code: string): Promise<void> {
    await firstStudent(page, { name: 'Asha', pin: PIN_A });
    await page.goto('/');
    await expect(card(page)).toBeVisible();
    await chooseWho(page, 'student');
    await chooseMode(page, 'log in');
    await page.getByTestId('profile-Asha').click();
    await enterPin(page, PIN_A);
    await expect(page.getByTestId('profile-name')).toHaveText('Asha');
    await page.getByTestId('open-class').click();
    for (const digit of code) await page.getByTestId(`class-key-${digit}`).click();
    await page.getByTestId('class-submit').click();
    await expect(page.getByTestId('open-class')).toBeVisible();
    await page.getByTestId('open-class').click();
  }

  for (const teacher of [MEENA, OTHER]) {
    const code = (teacher.classes[0] as { class_code: string }).class_code;
    test(`[row 51] a student in class ${code} sees ${teacher.name}'s name, designation, institution and badge, and nothing else`, async ({ context, page }) => {
      const mock = await mockTeacherApi(context, [MEENA, OTHER]);
      await joinClass(page, code);
      const teacherCard = page.getByRole('region', { name: /your teacher/i });
      await expect(teacherCard).toBeVisible({ timeout: 20_000 });
      await expect(teacherCard).toContainText(teacher.name);
      await expect(teacherCard).toContainText(DESIGNATION[teacher.designation]);
      await expect(teacherCard).toContainText(teacher.institution);
      const badge = badgeFor(teacher.verification);
      await expect(teacherCard).toContainText(badge.shown);
      if (badge.hidden) await expect(teacherCard).not.toContainText(badge.hidden);

      // Nothing from the teacher's private profile: not the email, district, office hours, type or other classes.
      const shown = await teacherCard.innerText();
      for (const hidden of [teacher.email, 'fixture_district_one', teacher.office_hours as string, INSTITUTION_TYPE[teacher.institution_type]]) {
        if (hidden && !teacher.institution.includes(hidden)) expect(shown, `the student's card must not show "${hidden}"`).not.toContain(hidden);
      }
      for (const other of teacher.classes) expect(shown, 'no class list on the student card').not.toContain(other.class_code);

      // The student asked the open endpoint, with no credentials, and never the teacher's own profile.
      expect(mock.requests('GET', `/v1/classes/${code}/teacher`).length).toBeGreaterThan(0);
      for (const request of mock.requests('GET', `/v1/classes/${code}/teacher`)) expect(request.headers.authorization, 'a student sends no credentials').toBeUndefined();
      expect(mock.requests('GET', '/v1/teacher/profile'), 'a student never asks for the private profile').toEqual([]);
      expect(mock.requests('POST', '/v1/auth/token'), 'a student never logs in as a teacher').toEqual([]);
    });
  }
});
