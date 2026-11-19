// The teacher API over HTTP. The base URL is a build setting, never a secret.
import { TeacherApiError, type ClassStudent, type DemoStatus, type ClassSummary, type ClassView, type TeacherApi } from '../index';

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
    if (!response.ok) throw new TeacherApiError('failed');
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
      if (!response.ok) throw new TeacherApiError('failed');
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
