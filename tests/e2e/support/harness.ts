// End-to-end harness (ROADMAP §14.1): a phone-sized screen from the `phone` project, the CPU slowed
// 4x, the network off through CDP, and a preview server a test can really stop. Always the
// production build in dist/, never the dev server.
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { test as base, type BrowserContext, type Page } from '@playwright/test';

export const CPU_SLOWDOWN = 4;
const SERVER_START_MS = 20_000;

export async function slowCpu(context: BrowserContext, page: Page): Promise<void> {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
}

/** Switches the network off for the whole context, service worker traffic included. */
export async function networkOff(context: BrowserContext, page: Page): Promise<void> {
  await context.setOffline(true);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
}

/** Waits until the worker controls the page and every shell file is cached. */
export async function waitForOfflineShell(page: Page): Promise<void> {
  // The status element may be hidden on student screens, so wait for its state, not its visibility.
  await page.locator('[data-testid="shell-status"][data-state="ready"]').first().waitFor({ state: 'attached', timeout: 30_000 });
}

async function isListening(url: string): Promise<boolean> {
  try {
    await fetch(url, { cache: 'no-store' });
    return true;
  } catch {
    return false;
  }
}

export interface PreviewServer {
  url: string;
  stop(): Promise<void>;
}

/** Serves the existing production build on its own port, so a test can stop it. */
export async function startPreview(port: number): Promise<PreviewServer> {
  const url = `http://localhost:${port}`;
  if (await isListening(url)) throw new Error(`port ${port} is already in use`);
  const vite = path.resolve('node_modules/vite/bin/vite.js');
  const child: ChildProcess = spawn(
    process.execPath,
    [vite, 'preview', '--config', 'vite.config.ts', '--port', String(port), '--strictPort'],
    { stdio: 'ignore' },
  );
  const deadline = Date.now() + SERVER_START_MS;
  while (!(await isListening(url))) {
    if (child.exitCode !== null) throw new Error(`vite preview exited with code ${child.exitCode}`);
    if (Date.now() > deadline) {
      child.kill('SIGKILL');
      throw new Error(`vite preview did not start on port ${port}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  let stopped = false;
  return {
    url,
    async stop() {
      if (stopped) return;
      stopped = true;
      const exited = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGTERM');
      await exited;
      if (await isListening(url)) throw new Error(`the preview server on port ${port} is still answering`);
    },
  };
}

/** Every test runs on a phone-sized screen with the CPU slowed, and records uncaught page errors. */
export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ context, page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await slowCpu(context, page);
      await use(errors);
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
