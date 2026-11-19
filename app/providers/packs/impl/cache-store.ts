// Pack storage on the phone, in the browser's Cache Storage. Files arrive one by one, are
// checked against their manifest hash, and are never fetched twice (APP-1, §4.5).
import type { EnsureOptions, PackFile, PackIndex, PackManifest, PackProgress, PackStore, ReleaseRecord } from '../index';

export const PACK_CACHE_NAME = 'll-packs-v1';

const INDEX_KEY = '/packs/index.json';
const RELEASE_KEY = '/packs/release.json';
const SHA_HEADER = 'x-ll-sha256';
const PARALLEL_DOWNLOADS = 3;
const DEFAULT_RETRY_DELAYS_MS = [1000, 4000];

export interface PackCache {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
}

export interface PackStoreOptions {
  fetch: typeof fetch;
  openCache: () => Promise<PackCache>;
  retryDelaysMs?: number[];
}

const packUrl = (packId: string, path: string): string => `/packs/${packId}/${path}`;

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function createCachePackStore(options: PackStoreOptions): PackStore {
  const { openCache } = options;
  const retryDelays = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  // "no-store" also tells our service worker to let this request reach the network.
  const request = (url: string) => options.fetch(url, { cache: 'no-store', credentials: 'same-origin' });

  async function downloadFile(url: string, file: PackFile): Promise<Response> {
    let lastError: unknown = new Error(`could not fetch ${url}`);
    for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
      if (attempt > 0) await wait(retryDelays[attempt - 1] ?? 0);
      try {
        const response = await request(url);
        if (!response.ok) throw new Error(`${url} answered ${response.status}`);
        const bytes = await response.arrayBuffer();
        if ((await sha256Hex(bytes)) !== file.sha256) throw new Error(`${url} does not match its hash`);
        const type = response.headers.get('content-type') ?? 'application/octet-stream';
        return new Response(bytes, { headers: { 'content-type': type, [SHA_HEADER]: file.sha256 } });
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  }

  async function loadManifest(cache: PackCache, packId: string, contentHash: string): Promise<PackManifest> {
    const key = packUrl(packId, 'manifest.json');
    const stored = await cache.match(key);
    const storedManifest = stored ? ((await stored.json()) as PackManifest) : null;
    if (storedManifest?.content_hash === contentHash) return storedManifest;
    try {
      const response = await request(key);
      if (!response.ok) throw new Error(`${key} answered ${response.status}`);
      const text = await response.text();
      await cache.put(key, new Response(text, { headers: { 'content-type': 'application/json' } }));
      return JSON.parse(text) as PackManifest;
    } catch (error) {
      // Offline with an older build of this pack: the older build still works.
      if (storedManifest) return storedManifest;
      throw error;
    }
  }

  return {
    async loadIndex() {
      const cache = await openCache();
      try {
        const response = await request(INDEX_KEY);
        if (!response.ok) throw new Error(`${INDEX_KEY} answered ${response.status}`);
        const text = await response.text();
        await cache.put(INDEX_KEY, new Response(text, { headers: { 'content-type': 'application/json' } }));
        return JSON.parse(text) as PackIndex;
      } catch (error) {
        const stored = await cache.match(INDEX_KEY);
        if (stored) return (await stored.json()) as PackIndex;
        throw error;
      }
    },

    async ensurePack(packId, contentHash, onProgress, ensureOptions?: EnsureOptions) {
      const cache = await openCache();
      const progress: PackProgress = { packId, state: 'downloading', doneFiles: 0, totalFiles: 0, downloadedFiles: 0 };
      const report = () => onProgress?.({ ...progress });

      let manifest: PackManifest;
      try {
        manifest = await loadManifest(cache, packId, contentHash);
      } catch {
        progress.state = 'failed';
        report();
        return { ...progress };
      }
      const wanted = ensureOptions?.include ? manifest.files.filter(ensureOptions.include) : manifest.files;
      progress.totalFiles = wanted.length;
      report();

      let failed = false;
      const queue = [...wanted];
      const worker = async () => {
        for (let file = queue.shift(); file; file = queue.shift()) {
          const url = packUrl(packId, file.path);
          try {
            const stored = await cache.match(url);
            if (stored?.headers.get(SHA_HEADER) !== file.sha256) {
              await cache.put(url, await downloadFile(url, file));
              progress.downloadedFiles += 1;
            }
            progress.doneFiles += 1;
          } catch {
            // The other files still download, so a later run has less left to fetch.
            failed = true;
          }
          report();
        }
      };
      await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, worker));

      progress.state = failed ? 'failed' : 'ready';
      report();
      return { ...progress };
    },

    async readJson<T>(packId: string, path: string) {
      const cache = await openCache();
      const stored = await cache.match(packUrl(packId, path));
      if (!stored) throw new Error(`${packId}/${path} is not on this phone`);
      return (await stored.json()) as T;
    },

    async readRelease() {
      const cache = await openCache();
      try {
        const response = await request(RELEASE_KEY);
        if (response.ok) {
          const body = await response.text();
          await cache.put(RELEASE_KEY, new Response(body, { headers: { 'content-type': 'application/json' } }));
          return JSON.parse(body) as ReleaseRecord;
        }
      } catch {
        // Offline: fall back to the copy kept on the phone.
      }
      const stored = await cache.match(RELEASE_KEY);
      return stored ? ((await stored.json()) as ReleaseRecord) : null;
    },
  };
}

export function createBrowserPackStore(): PackStore {
  return createCachePackStore({
    fetch: (input, init) => window.fetch(input, init),
    openCache: () => caches.open(PACK_CACHE_NAME),
  });
}
