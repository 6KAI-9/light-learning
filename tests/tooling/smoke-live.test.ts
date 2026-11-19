// Proves scripts/smoke-live.mjs fails on the Thu 19 Nov boot failure and passes a good deploy.
// The fake is the deployed site, not the unit under test: smokeCheck's logic runs for real.
import { describe, expect, test } from 'vitest';
// @ts-expect-error -- plain ESM module without type declarations
import { smokeCheck } from '../../scripts/smoke-live.mjs';

type Page = { status?: number; type: string; body: string };
type Site = Record<string, Page>;
const json = (value: unknown) => ({ type: 'application/json; charset=utf-8', body: JSON.stringify(value) });
const SHELL = { type: 'text/html; charset=utf-8', body: '<!doctype html><title>Light Learning</title>' };

function goodSite(): Site {
  return {
    '/': SHELL,
    '/sw.js': { type: 'application/javascript', body: 'self.addEventListener("fetch",()=>{})' },
    '/packs/index.json': json({ data_packs: [{ pack_id: 'd-v1', fixture: false }], language_packs: [] }),
    '/packs/release.json': json({
      app_version: '0.0.0',
      data_pack: { pack_id: 'd-v1', content_hash: 'aaa' },
      language_packs: [{ pack_id: 'lang-en-v1', content_hash: 'bbb' }],
      fixture: false,
    }),
    '/packs/d-v1/manifest.json': json({ content_hash: 'aaa' }),
    '/packs/lang-en-v1/manifest.json': json({ content_hash: 'bbb' }),
  };
}

/** Serves the site; anything unlisted gets `fallback` (404, or index.html like a catch-all rewrite). */
function serve(site: Site, fallback: 'notFound' | 'spaRewrite' = 'notFound') {
  return async (url: string) => {
    const page: Page = site[new URL(url).pathname] ?? (fallback === 'spaRewrite' ? SHELL : { status: 404, type: 'text/plain', body: 'Not found' });
    return new Response(page.body, { status: page.status ?? 200, headers: { 'content-type': page.type } });
  };
}

describe('smoke-live', () => {
  test('a deploy with the shell, worker and frozen packs passes', async () => {
    expect(await smokeCheck('https://app.test', serve(goodSite()))).toEqual([]);
  });

  test('the Thu 19 Nov failure (no packs, catch-all rewrite serving HTML) fails', async () => {
    const site = goodSite();
    for (const path of Object.keys(site)) if (path.startsWith('/packs/')) delete site[path];
    const problems: string[] = await smokeCheck('https://app.test', serve(site, 'spaRewrite'));
    expect(problems.some((p) => p.startsWith('/packs/index.json: content-type "text/html'))).toBe(true);
    expect(problems.some((p) => p.startsWith('/packs/release.json'))).toBe(true);
    expect(problems.some((p) => p.includes('expected 404'))).toBe(true);
  });

  test('a manifest that differs from release.json fails', async () => {
    const site = goodSite();
    site['/packs/lang-en-v1/manifest.json'] = json({ content_hash: 'changed' });
    expect(await smokeCheck('https://app.test', serve(site))).toEqual([
      '/packs/lang-en-v1/manifest.json: content_hash differs from release.json.',
    ]);
  });

  test('a fixture release fails', async () => {
    const site = goodSite();
    site['/packs/release.json'] = json({ ...JSON.parse(site['/packs/release.json']!.body), fixture: true });
    expect(await smokeCheck('https://app.test', serve(site))).toEqual(['/packs/release.json is a fixture release.']);
  });
});
