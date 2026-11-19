import { describe, expect, test } from 'vitest';
import { TeacherApiError } from '../index';
import { createHttpTeacherApi } from './http';

type Call = { url: string; init: RequestInit };
function fake(status: number, body: unknown) {
  const calls: Call[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { calls, api: createHttpTeacherApi('https://api.test', fetcher) };
}

describe('teacher API client (TCH-1)', () => {
  test('[row 17] signs in with the OAuth2 password form and returns the token', async () => {
    const { api, calls } = fake(200, { access_token: 'tok', token_type: 'bearer' });
    expect(await api.signIn('teacher', 'secret')).toBe('tok');
    expect(calls[0]?.url).toBe('https://api.test/v1/auth/token');
    expect(String(calls[0]?.init.body)).toBe('grant_type=password&username=teacher&password=secret');
  });
  test('[row 17] a wrong password is bad_login', async () => {
    const { api } = fake(400, { error: 'invalid_grant' });
    await expect(api.signIn('a', 'b')).rejects.toMatchObject({ kind: 'bad_login' });
  });
  test('[row 17] sends the bearer token and reads the class list', async () => {
    const { api, calls } = fake(200, { classes: [{ class_code: '000000', name: 'Demo', student_count: 1 }] });
    expect(await api.classes('tok')).toHaveLength(1);
    expect(new Headers(calls[0]?.init.headers).get('Authorization')).toBe('Bearer tok');
  });
  test('[row 17] an expired token is signed_out; a network error is offline', async () => {
    await expect(fake(401, {}).api.classes('old')).rejects.toBeInstanceOf(TeacherApiError);
    await expect(fake(401, {}).api.classView('old', '000000')).rejects.toMatchObject({ kind: 'signed_out' });
    const down = createHttpTeacherApi('https://api.test', (async () => {
      throw new TypeError('network');
    }) as unknown as typeof fetch);
    await expect(down.classes('t')).rejects.toMatchObject({ kind: 'offline' });
  });
  test('[row 17] follow-up writes only followed_up', async () => {
    const { api, calls } = fake(200, { profile_id: 'p', followed_up: true });
    await api.setFollowedUp('tok', '000000', 'p', true);
    expect(calls[0]?.init.method).toBe('PATCH');
    expect(calls[0]?.init.body).toBe('{"followed_up":true}');
    expect(calls[0]?.url).toBe('https://api.test/v1/teacher/classes/000000/students/p');
  });
  test('[row 27] reads the demo status without a token and resets with one', async () => {
    const status = { class_code: '000000', clock: 'c', is_clean: true, seeded_stuck_present: true, student_count: 1 };
    const read = fake(200, status);
    expect(await read.api.demoStatus()).toEqual(status);
    expect(read.calls[0]?.url).toBe('https://api.test/v1/demo/status');
    expect(new Headers(read.calls[0]?.init.headers).get('Authorization')).toBeNull();
    const reset = fake(200, status);
    await reset.api.demoReset('tok');
    expect(reset.calls[0]?.init.method).toBe('POST');
    expect(reset.calls[0]?.url).toBe('https://api.test/v1/demo/reset');
    expect(new Headers(reset.calls[0]?.init.headers).get('Authorization')).toBe('Bearer tok');
  });
});
