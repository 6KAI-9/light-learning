import { createHash } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { createCachePackStore, type PackCache } from './cache-store';
import type { PackIndex, PackManifest, PackProgress } from '../index';

const sha = (text: string) => createHash('sha256').update(text).digest('hex');

const FILES: Record<string, string> = {
  'opportunities.json': '{"opportunities":[]}',
  'questions.json': '{"questions":[]}',
  'personas.json': '{"personas":[]}',
};

const manifestFor = (files: Record<string, string>, contentHash = 'hash-1'): PackManifest => ({
  pack_id: 'fixture_district_one-v1',
  content_hash: contentHash,
  files: Object.entries(files).map(([path, text]) => ({ path, bytes: text.length, sha256: sha(text) })),
});

function fakeCache(): PackCache & { keys: () => string[] } {
  const store = new Map<string, Response>();
  return {
    match: async (key) => store.get(key)?.clone(),
    put: async (key, response) => void store.set(key, response),
    keys: () => [...store.keys()],
  };
}

interface Server {
  routes: Map<string, () => Response>;
  log: string[];
  fetch: typeof fetch;
}

function fakeServer(files: Record<string, string>, manifest = manifestFor(files)): Server {
  const routes = new Map<string, () => Response>();
  const base = '/packs/fixture_district_one-v1';
  routes.set(`${base}/manifest.json`, () => Response.json(manifest));
  for (const [path, text] of Object.entries(files)) routes.set(`${base}/${path}`, () => new Response(text));
  const log: string[] = [];
  return {
    routes,
    log,
    fetch: (async (input: RequestInfo | URL) => {
      const url = String(input);
      log.push(url);
      const route = routes.get(url);
      if (!route) throw new TypeError('network down');
      return route();
    }) as typeof fetch,
  };
}

const storeFor = (server: Server, cache: PackCache) =>
  createCachePackStore({ fetch: server.fetch, openCache: async () => cache, retryDelaysMs: [0, 0] });

const downloads = (server: Server) => server.log.filter((url) => !url.endsWith('manifest.json'));

describe('ensurePack (APP-1, CONTRACTS §4.5)', () => {
  test('stores every listed file and reports ready', async () => {
    const server = fakeServer(FILES);
    const cache = fakeCache();
    const seen: PackProgress[] = [];
    const result = await storeFor(server, cache).ensurePack('fixture_district_one-v1', 'hash-1', (p) => seen.push(p));
    expect(result).toMatchObject({ state: 'ready', doneFiles: 3, totalFiles: 3, downloadedFiles: 3 });
    expect(seen.at(-1)?.state).toBe('ready');
    await expect(
      storeFor(server, cache).readJson('fixture_district_one-v1', 'questions.json'),
    ).resolves.toEqual({ questions: [] });
  });

  test('[row 1] an interrupted fetch resumes without downloading finished files again', async () => {
    const server = fakeServer(FILES);
    const cache = fakeCache();
    const healthy = server.routes.get('/packs/fixture_district_one-v1/questions.json')!;
    server.routes.delete('/packs/fixture_district_one-v1/questions.json');

    const first = await storeFor(server, cache).ensurePack('fixture_district_one-v1', 'hash-1');
    expect(first.state).toBe('failed');
    expect(first.doneFiles).toBe(2);

    server.routes.set('/packs/fixture_district_one-v1/questions.json', healthy);
    server.log.length = 0;
    const second = await storeFor(server, cache).ensurePack('fixture_district_one-v1', 'hash-1');
    expect(second).toMatchObject({ state: 'ready', doneFiles: 3, downloadedFiles: 1 });
    expect(downloads(server)).toEqual(['/packs/fixture_district_one-v1/questions.json']);
  });

  test('a finished pack downloads nothing the second time and works with no network', async () => {
    const server = fakeServer(FILES);
    const cache = fakeCache();
    await storeFor(server, cache).ensurePack('fixture_district_one-v1', 'hash-1');
    server.routes.clear();
    server.log.length = 0;
    const again = await storeFor(server, cache).ensurePack('fixture_district_one-v1', 'hash-1');
    expect(again).toMatchObject({ state: 'ready', doneFiles: 3, downloadedFiles: 0 });
    expect(downloads(server)).toEqual([]);
  });

  test('retries a file that fails once', async () => {
    const server = fakeServer(FILES);
    const path = '/packs/fixture_district_one-v1/personas.json';
    const healthy = server.routes.get(path)!;
    let failures = 1;
    server.routes.set(path, () => {
      if (failures > 0) {
        failures -= 1;
        return new Response('busy', { status: 503 });
      }
      return healthy();
    });
    const result = await storeFor(server, fakeCache()).ensurePack('fixture_district_one-v1', 'hash-1');
    expect(result.state).toBe('ready');
    expect(server.log.filter((url) => url === path)).toHaveLength(2);
  });

  test('a file whose bytes do not match its hash is never stored', async () => {
    const server = fakeServer(FILES);
    const cache = fakeCache();
    server.routes.set('/packs/fixture_district_one-v1/personas.json', () => new Response('tampered'));
    const result = await storeFor(server, cache).ensurePack('fixture_district_one-v1', 'hash-1');
    expect(result.state).toBe('failed');
    expect(cache.keys()).not.toContain('/packs/fixture_district_one-v1/personas.json');
  });

  test('a rebuilt pack replaces only the files that changed', async () => {
    const cache = fakeCache();
    await storeFor(fakeServer(FILES), cache).ensurePack('fixture_district_one-v1', 'hash-1');
    const changed = { ...FILES, 'questions.json': '{"questions":[{"question_id":"q_new"}]}' };
    const server = fakeServer(changed, manifestFor(changed, 'hash-2'));
    const result = await storeFor(server, cache).ensurePack('fixture_district_one-v1', 'hash-2');
    expect(result).toMatchObject({ state: 'ready', downloadedFiles: 1 });
    expect(downloads(server)).toEqual(['/packs/fixture_district_one-v1/questions.json']);
    await expect(storeFor(server, cache).readJson('fixture_district_one-v1', 'questions.json')).resolves.toEqual({
      questions: [{ question_id: 'q_new' }],
    });
  });

  test('with no network and no stored manifest the pack is reported as failed, not ready', async () => {
    const server = fakeServer(FILES);
    server.routes.clear();
    const result = await storeFor(server, fakeCache()).ensurePack('fixture_district_one-v1', 'hash-1');
    expect(result).toMatchObject({ state: 'failed', doneFiles: 0, totalFiles: 0 });
  });
});

describe('loadIndex', () => {
  const index: PackIndex = { schema_version: 1, data_packs: [], language_packs: [] };

  test('keeps the last index seen, for use with no network', async () => {
    const server = fakeServer(FILES);
    server.routes.set('/packs/index.json', () => Response.json(index));
    const cache = fakeCache();
    await expect(storeFor(server, cache).loadIndex()).resolves.toEqual(index);
    server.routes.clear();
    await expect(storeFor(server, cache).loadIndex()).resolves.toEqual(index);
  });

  test('rejects when it has neither a network nor a stored index', async () => {
    const server = fakeServer(FILES);
    server.routes.clear();
    await expect(storeFor(server, fakeCache()).loadIndex()).rejects.toThrow();
  });
});

describe('ensurePack with include (background audio, APP-1)', () => {
  test('stores only the files it accepts, then the rest in a later call', async () => {
    const files = { 'ui.json': '{"items":[]}', 'audio/a.wav': 'sound' };
    const server = fakeServer(files);
    const cache = fakeCache();
    const store = storeFor(server, cache);
    const words = await store.ensurePack('fixture_district_one-v1', 'hash-1', undefined, { include: (f) => !f.path.startsWith('audio/') });
    expect(words).toMatchObject({ state: 'ready', totalFiles: 1, downloadedFiles: 1 });
    expect(downloads(server)).toEqual(['/packs/fixture_district_one-v1/ui.json']);
    const rest = await store.ensurePack('fixture_district_one-v1', 'hash-1');
    expect(rest).toMatchObject({ state: 'ready', totalFiles: 2, downloadedFiles: 1 });
  });
});
