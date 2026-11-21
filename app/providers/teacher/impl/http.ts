// The teacher API over HTTP. The base URL is a build setting, never a secret.
import {
  TeacherApiError,
  type ClassStudent,
  type DemoStatus,
  type ClassSummary,
  type ClassView,
  type TeacherApi,
  type TeacherCard,
  type TeacherError,
  type TeacherProfile,
} from '../index';

/** The error code the server names in its §6.2 body, if the body has one. */
async function errorCode(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as { error?: { code?: unknown } };
    return typeof body.error?.code === 'string' ? body.error.code : null;
  } catch {
    return null;
  }
}

/** Maps a failed response to one of the kinds a screen can word. Never reads or echoes what was submitted. */
async function failure(response: Response): Promise<TeacherApiError> {
  if (response.status === 429) return new TeacherApiError('rate_limited');
  if (response.status === 404) return new TeacherApiError('not_found');
  const code = await errorCode(response);
  const known: Record<string, TeacherError> = { email_taken: 'email_taken', weak_password: 'weak_password' };
  return new TeacherApiError((code && known[code]) || 'failed');
}

export function createHttpTeacherApi(baseUrl: string, fetcher: typeof fetch = (input, init) => window.fetch(input, init)): TeacherApi {
  async function call(path: string, init: RequestInit, token?: string): Promise<Response> {
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    let response: Response;
    try {
      response = await fetcher(`${baseUrl}${path}`, { ...init, headers });
    } catch {
      throw new TeacherApiError('offline');
    }
    if (response.status === 401 || response.status === 403) throw new TeacherApiError('signed_out');
    if (!response.ok) throw await failure(response);
    return response;
  }

  return {
    async signIn(username, password) {
      let response: Response;
      try {
        response = await fetcher(`${baseUrl}/v1/auth/token`, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ grant_type: 'password', username, password }),
        });
      } catch {
        throw new TeacherApiError('offline');
      }
      if (response.status === 400 || response.status === 401) throw new TeacherApiError('bad_login');
      if (!response.ok) throw await failure(response);
      return ((await response.json()) as { access_token: string }).access_token;
    },
    async classes(token) {
      const response = await call('/v1/teacher/classes', { method: 'GET' }, token);
      return ((await response.json()) as { classes: ClassSummary[] }).classes;
    },
    async classView(token, classCode) {
      const response = await call(`/v1/teacher/classes/${encodeURIComponent(classCode)}`, { method: 'GET' }, token);
      return (await response.json()) as ClassView;
    },
    async signUp(input) {
      let response: Response;
      try {
        response = await fetcher(`${baseUrl}/v1/teachers`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) });
      } catch {
        throw new TeacherApiError('offline');
      }
      if (!response.ok) throw await failure(response);
      return (await response.json()) as TeacherProfile;
    },
    async profile(token) {
      return (await (await call('/v1/teacher/profile', { method: 'GET' }, token)).json()) as TeacherProfile;
    },
    async updateProfile(token, patch) {
      const response = await call('/v1/teacher/profile', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch) }, token);
      return (await response.json()) as TeacherProfile;
    },
    async classTeacher(classCode) {
      return (await (await call(`/v1/classes/${encodeURIComponent(classCode)}/teacher`, { method: 'GET' })).json()) as TeacherCard;
    },
    async demoStatus() {
      return (await (await call('/v1/demo/status', { method: 'GET' })).json()) as DemoStatus;
    },
    async demoReset(token) {
      return (await (await call('/v1/demo/reset', { method: 'POST' }, token)).json()) as DemoStatus;
    },
    async setFollowedUp(token, classCode, profileId, followedUp) {
      const response = await call(
        `/v1/teacher/classes/${encodeURIComponent(classCode)}/students/${encodeURIComponent(profileId)}`,
        { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ followed_up: followedUp }) },
        token,
      );
      return (await response.json()) as ClassStudent;
    },
  };
}
