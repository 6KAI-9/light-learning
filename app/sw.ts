// The service worker: keeps the app shell on the phone so the app opens with no network
// (APP-1, row 1), and never swaps a running version without the student agreeing (APP-3).
//
// This file is bundled on its own to /sw.js and runs as a classic worker, so it must not
// import or export anything. The build replaces the manifest placeholder below with the
// list of shell files and their content hashes.

interface PrecacheFile {
  url: string;
  revision: string;
}

interface PrecacheManifest {
  build: string;
  files: PrecacheFile[];
}

const sw = self as unknown as ServiceWorkerGlobalScope;
const manifest = JSON.parse('__LL_PRECACHE_MANIFEST__') as PrecacheManifest;

const SHELL_PREFIX = 'll-shell-';
const SHELL_CACHE = `${SHELL_PREFIX}${manifest.build}`;
// Pack files outlive app versions, so this cache is not tied to a build.
const PACK_CACHE = 'll-packs-v1';
const SHELL_DOCUMENT = '/index.html';
const REVISION_HEADER = 'x-ll-revision';
const DOWNLOAD_ATTEMPTS = 3;
const RETRY_BASE_MS = 500;
const PARALLEL_DOWNLOADS = 4;

const shellUrls = new Set(manifest.files.map((file) => file.url));

const OFFLINE_PAGE = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Light Learning</title>
<body style="font:18px/1.5 system-ui,sans-serif;padding:24px;background:#f6f7fb;color:#141a3a">
<h1>Light Learning</h1><p>Connect to the internet once to finish setting up this app.</p>
<p><a href="/" style="color:#1d4ed8">Try again</a></p></body></html>`;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// The copy we keep is rebuilt rather than stored as received: a host may answer through a
// redirect, and a redirected response cannot be served for a page navigation.
async function download(file: PrecacheFile): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < DOWNLOAD_ATTEMPTS; attempt += 1) {
    if (attempt > 0) await wait(RETRY_BASE_MS * 3 ** (attempt - 1));
    try {
      const response = await fetch(file.url, { cache: 'no-cache', credentials: 'same-origin' });
      const type = response.headers.get('content-type') ?? '';
      if (!response.ok) throw new Error(`${file.url} answered ${response.status}`);
      // A static host's fallback page must never be stored in place of a script or icon.
      if (type.includes('text/html') && !file.url.endsWith('.html')) {
        throw new Error(`${file.url} answered with a web page`);
      }
      const headers = new Headers(response.headers);
      headers.set(REVISION_HEADER, file.revision);
      return new Response(await response.blob(), { status: 200, headers });
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

// Finished files are skipped, so an interrupted install resumes instead of starting over,
// and an update downloads only the files that really changed.
async function cacheFile(shell: Cache, file: PrecacheFile, older: Cache[]): Promise<void> {
  const current = await shell.match(file.url);
  if (current?.headers.get(REVISION_HEADER) === file.revision) return;
  for (const cache of older) {
    const previous = await cache.match(file.url);
    if (previous?.headers.get(REVISION_HEADER) === file.revision) {
      await shell.put(file.url, previous);
      return;
    }
  }
  await shell.put(file.url, await download(file));
}

async function olderShellCaches(): Promise<Cache[]> {
  const names = await caches.keys();
  const older = names.filter((name) => name.startsWith(SHELL_PREFIX) && name !== SHELL_CACHE);
  return Promise.all(older.map((name) => caches.open(name)));
}

async function precacheShell(): Promise<void> {
  const shell = await caches.open(SHELL_CACHE);
  const older = await olderShellCaches();
  const queue = [...manifest.files];
  const worker = async (): Promise<void> => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      await cacheFile(shell, file, older);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, worker));
}

async function removeOldShells(): Promise<void> {
  const names = await caches.keys();
  const stale = names.filter((name) => name.startsWith(SHELL_PREFIX) && name !== SHELL_CACHE);
  await Promise.all(stale.map((name) => caches.delete(name)));
}

async function serveDocument(request: Request): Promise<Response> {
  const shell = await caches.open(SHELL_CACHE);
  const cached = await shell.match(SHELL_DOCUMENT);
  if (cached) return cached;
  try {
    return await fetch(request);
  } catch {
    return new Response(OFFLINE_PAGE, {
      status: 503,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  }
}

async function serveFromCache(cacheName: string, key: string, request: Request): Promise<Response> {
  const cache = await caches.open(cacheName);
  return (await cache.match(key)) ?? fetch(request);
}

async function reportStatus(port: MessagePort | undefined): Promise<void> {
  if (!port) return;
  const shell = await caches.open(SHELL_CACHE);
  const stored = await shell.keys();
  port.postMessage({
    type: 'LL_SHELL_STATUS',
    build: manifest.build,
    cachedFiles: stored.length,
    totalFiles: manifest.files.length,
  });
}

// There is deliberately no skipWaiting here: a new version waits until the student accepts
// it (APP-3). A first install has nothing to wait for and activates straight away.
sw.addEventListener('install', (event) => {
  event.waitUntil(precacheShell());
});

sw.addEventListener('activate', (event) => {
  event.waitUntil(removeOldShells().then(() => sw.clients.claim()));
});

sw.addEventListener('message', (event) => {
  const type = (event.data as { type?: unknown } | null)?.type;
  if (type === 'LL_SKIP_WAITING') event.waitUntil(sw.skipWaiting());
  if (type === 'LL_SHELL_STATUS') event.waitUntil(reportStatus(event.ports[0]));
});

sw.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(serveDocument(request));
  } else if (url.pathname.startsWith('/packs/')) {
    // The pack downloader asks with "no-store" because it needs the network's copy.
    if (request.cache !== 'no-store') event.respondWith(serveFromCache(PACK_CACHE, url.pathname, request));
  } else if (shellUrls.has(url.pathname)) {
    event.respondWith(serveFromCache(SHELL_CACHE, url.pathname, request));
  }
});
