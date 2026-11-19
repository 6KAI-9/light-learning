// The real API for end-to-end tests (P5): the FastAPI app on an embedded PostgreSQL, started by
// support/e2e_server.py. The built phone app calls /v1/... on its own origin; `bridgeApi` forwards those
// calls from the browser to this server, so the phone's own request code runs unchanged.
import { spawn, type ChildProcess } from 'node:child_process';
import type { BrowserContext, Request } from '@playwright/test';

export const TEACHER = { username: 'fixture_teacher', password: 'fixture-teacher-password', classCode: '123456' };
export const DEMO_TEACHER = { username: 'demo_teacher', password: 'fixture-demo-password', classCode: '000000' };
const START_MS = 90_000;

export interface ApiServer {
  url: string;
  stop(): Promise<void>;
}

export async function startApi(port: number): Promise<ApiServer> {
  const child: ChildProcess = spawn('uv', ['run', '--locked', 'python', 'tests/e2e/support/e2e_server.py', String(port)], {
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, PYTHONPATH: process.cwd() },
  });
  const url = `http://127.0.0.1:${port}`;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('the API did not become ready')), START_MS);
    child.stdout?.on('data', (chunk: Buffer) => {
      if (chunk.toString().includes('READY')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once('exit', (code) => reject(new Error(`the API exited with code ${code}`)));
  });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if ((await fetch(`${url}/health`).catch(() => null))?.ok) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return {
    url,
    async stop() {
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGTERM');
      await exited;
    },
  };
}

export interface Bridge {
  /** Every /v1 request the phone made, including ones refused while `online` was false. */
  seen: Request[];
  /** Set false to cut the phone off from the API, as airplane mode does. */
  online: { value: boolean };
}

/** Sends the browser's /v1 calls to the API and keeps each request, so a test can read what the phone sent. */
export async function bridgeApi(context: BrowserContext, api: ApiServer): Promise<Bridge> {
  const bridge: Bridge = { seen: [], online: { value: true } };
  await context.route('**/v1/**', async (route) => {
    const request = route.request();
    bridge.seen.push(request);
    if (!bridge.online.value) return route.abort('internetdisconnected');
    const { pathname, search } = new URL(request.url());
    try {
      const sent = request.postDataBuffer();
      await route.fulfill({
        response: await route.fetch({ url: `${api.url}${pathname}${search}`, ...(sent ? { postData: sent } : {}) }),
      });
    } catch {
      await route.abort('failed');
    }
  });
  return bridge;
}

/** A teacher token from the real sign-in endpoint, to read the class view straight from the API. */
export async function teacherToken(api: ApiServer, who: { username: string; password: string }): Promise<string> {
  const response = await fetch(`${api.url}/v1/auth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'password', username: who.username, password: who.password }),
  });
  if (!response.ok) throw new Error(`teacher sign-in failed: ${response.status}`);
  return ((await response.json()) as { access_token: string }).access_token;
}

export async function classView(api: ApiServer, token: string, classCode: string): Promise<{ students: Record<string, unknown>[] }> {
  const response = await fetch(`${api.url}/v1/teacher/classes/${classCode}`, { headers: { authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`class view failed: ${response.status}`);
  return (await response.json()) as { students: Record<string, unknown>[] };
}
