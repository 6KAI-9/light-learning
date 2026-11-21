// A stand-in for the teacher endpoints of CONTRACTS 6.5, 6.6 and 6.11, for the phase B screen specs (rows 47 and 51).
// It answers only what those sections say, in the shapes they say, and records every request so a spec can check what
// the phone sent. The real API's own behaviour is proved in tests/api (row 49); this only lets the screens be checked
// before and apart from it. Not the unit under test: the screens are.
import type { BrowserContext, Route } from '@playwright/test';

export type Verification = { kind: 'none' | 'seed' | 'email' | 'invite'; detail: string | null };

export interface TeacherAccount {
  name: string;
  designation: 'teacher' | 'lecturer' | 'principal' | 'training_officer' | 'coordinator';
  institution: string;
  institution_type: 'school' | 'junior_college' | 'iti' | 'polytechnic' | 'degree_college' | 'ngo';
  district: string;
  email: string;
  password: string;
  verification: Verification;
  office_hours: string | null;
  classes: { class_code: string; name: string }[];
}

export interface Seen {
  method: string;
  path: string;
  headers: Record<string, string>;
  json: unknown;
  form: Record<string, string> | null;
}

export interface TeacherMock {
  seen: Seen[];
  accounts: TeacherAccount[];
  /** What the next sign-up answers: created (201, default), taken (409) or weak (422). */
  signUp: { next: 'created' | 'taken' | 'weak' };
  /** Wrong log-in attempts per email, as the server's limiter counts them (5 per 10 minutes; the 6th is refused). */
  attempts: Map<string, number>;
  requests(method: string, path: string): Seen[];
}

const profileOf = (account: TeacherAccount) => ({
  name: account.name,
  designation: account.designation,
  institution: account.institution,
  institution_type: account.institution_type,
  district: account.district,
  email: account.email,
  verification: account.verification,
  office_hours: account.office_hours,
  classes: account.classes,
});

const errorBody = (code: string, message: string) => ({ error: { code, message } });

export async function mockTeacherApi(context: BrowserContext, accounts: TeacherAccount[] = []): Promise<TeacherMock> {
  const mock: TeacherMock = {
    seen: [],
    accounts: [...accounts],
    signUp: { next: 'created' },
    attempts: new Map(),
    requests: (method, path) => mock.seen.filter((item) => item.method === method && item.path === path),
  };
  const bearer = (headers: Record<string, string>) => {
    const token = (headers.authorization ?? '').replace(/^Bearer /i, '');
    return mock.accounts.find((account) => `token-for-${account.email.toLowerCase()}` === token);
  };

  await context.route('**/v1/**', async (route: Route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const headers = request.headers();
    const body = request.postData();
    const form = headers['content-type']?.includes('application/x-www-form-urlencoded') && body ? Object.fromEntries(new URLSearchParams(body)) : null;
    let json: unknown = null;
    if (body && !form) {
      try {
        json = JSON.parse(body);
      } catch {
        json = null;
      }
    }
    mock.seen.push({ method: request.method(), path: pathname, headers, json, form });
    const send = (status: number, payload: unknown, extra: Record<string, string> = {}) =>
      route.fulfill({ status, contentType: 'application/json', headers: extra, body: JSON.stringify(payload) });

    if (request.method() === 'POST' && pathname === '/v1/teachers') {
      if (mock.signUp.next === 'taken') return send(409, errorBody('email_taken', 'That email is already registered.'));
      if (mock.signUp.next === 'weak') return send(422, errorBody('weak_password', 'That password is too easy to guess.'));
      const sent = json as Omit<TeacherAccount, 'verification' | 'office_hours' | 'classes'>;
      const account: TeacherAccount = { ...sent, verification: { kind: 'none', detail: null }, office_hours: null, classes: [] };
      mock.accounts.push(account);
      return send(201, profileOf(account));
    }
    if (request.method() === 'POST' && pathname === '/v1/auth/token') {
      const username = (form?.username ?? '').toLowerCase();
      const account = mock.accounts.find((candidate) => candidate.email.toLowerCase() === username);
      const failures = mock.attempts.get(username) ?? 0;
      if (failures >= 5) return send(429, errorBody('rate_limited', 'Too many attempts. Try again in a few minutes.'), { 'retry-after': '600' });
      if (!account || account.password !== form?.password) {
        mock.attempts.set(username, failures + 1);
        return send(400, { error: 'invalid_grant', error_description: 'Incorrect email or password.' });
      }
      mock.attempts.delete(username); // ADR-0040 (7): a success clears the count
      return send(200, { access_token: `token-for-${account.email.toLowerCase()}`, token_type: 'bearer', expires_in: 43200, role: 'teacher' });
    }
    if (request.method() === 'GET' && pathname === '/v1/teacher/profile') {
      const account = bearer(headers);
      return account ? send(200, profileOf(account)) : send(401, errorBody('not_authenticated', 'Sign in first.'));
    }
    if (request.method() === 'GET' && pathname === '/v1/teacher/classes') {
      const account = bearer(headers);
      if (!account) return send(401, errorBody('not_authenticated', 'Sign in first.'));
      return send(200, { classes: account.classes.map((item) => ({ ...item, student_count: 0 })) });
    }
    const classView = pathname.match(/^\/v1\/teacher\/classes\/(\d{6})$/);
    if (request.method() === 'GET' && classView) {
      const account = bearer(headers);
      const owned = account?.classes.find((item) => item.class_code === classView[1]);
      if (!account) return send(401, errorBody('not_authenticated', 'Sign in first.'));
      if (!owned) return send(404, errorBody('not_found', 'Not found.'));
      return send(200, { class_code: owned.class_code, name: owned.name, generated_at: '2026-11-23T11:00:00+05:30', students: [] });
    }
    const card = pathname.match(/^\/v1\/classes\/(\d{6})\/teacher$/);
    if (request.method() === 'GET' && card) {
      const owner = mock.accounts.find((account) => account.classes.some((item) => item.class_code === card[1]));
      if (!owner) return send(404, errorBody('not_found', 'Not found.'));
      // CONTRACTS 6.11: only these four fields.
      return send(200, { name: owner.name, designation: owner.designation, institution: owner.institution, verification: owner.verification });
    }
    return route.abort('failed');
  });
  return mock;
}
