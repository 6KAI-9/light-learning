// Smoke check for a deployed app URL: does a phone get the shell and the frozen packs?
// Lead-owned. Usage: node scripts/smoke-live.mjs https://light-learning.vercel.app
// (or `make smoke-live APP_URL=…`). Exits 1 and lists every problem found.
// Catches the Thu 19 Nov boot failure: no packs in the deploy, and the SPA rewrite answering
// /packs/index.json with index.html, so the app showed "could not load its content".

const MISSING_PROBE = '/packs/__smoke_missing__.json';

async function get(fetchImpl, base, path) {
  const response = await fetchImpl(new URL(path, base).toString(), { redirect: 'follow', cache: 'no-store' });
  const type = response.headers.get('content-type') ?? '';
  return { status: response.status, type, text: await response.text() };
}

async function getJson(fetchImpl, base, path, problems) {
  const { status, type, text } = await get(fetchImpl, base, path);
  if (status !== 200) return void problems.push(`${path}: status ${status}, expected 200.`);
  if (!type.includes('application/json')) return void problems.push(`${path}: content-type "${type}", expected JSON.`);
  try {
    return JSON.parse(text);
  } catch {
    problems.push(`${path}: body is not valid JSON.`);
  }
}

/** Returns a list of problems; an empty list means the deploy is fit to boot. */
export async function smokeCheck(base, fetchImpl = globalThis.fetch) {
  const problems = [];
  const shell = await get(fetchImpl, base, '/');
  if (shell.status !== 200 || !shell.type.includes('text/html')) {
    problems.push(`/: status ${shell.status}, content-type "${shell.type}", expected the HTML shell.`);
  }
  const worker = await get(fetchImpl, base, '/sw.js');
  if (worker.status !== 200 || !worker.type.includes('javascript')) {
    problems.push(`/sw.js: status ${worker.status}, content-type "${worker.type}", expected the service worker.`);
  }
  const index = await getJson(fetchImpl, base, '/packs/index.json', problems);
  if (index && !(index.data_packs?.length > 0)) problems.push('/packs/index.json lists no data packs.');
  if (index?.data_packs?.some((p) => p.fixture)) problems.push('/packs/index.json lists a fixture pack.');
  const release = await getJson(fetchImpl, base, '/packs/release.json', problems);
  if (release) {
    if (release.fixture) problems.push('/packs/release.json is a fixture release.');
    for (const frozen of [release.data_pack, ...(release.language_packs ?? [])].filter(Boolean)) {
      const path = `/packs/${frozen.pack_id}/manifest.json`;
      const manifest = await getJson(fetchImpl, base, path, problems);
      if (manifest && manifest.content_hash !== frozen.content_hash) {
        problems.push(`${path}: content_hash differs from release.json.`);
      }
    }
  }
  const missing = await get(fetchImpl, base, MISSING_PROBE);
  if (missing.status !== 404) {
    problems.push(`${MISSING_PROBE}: status ${missing.status}, expected 404 (a missing pack file must not get index.html).`);
  }
  return problems;
}

const invokedDirectly = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (invokedDirectly) {
  const base = process.argv[2] ?? process.env.APP_URL;
  if (!base) {
    console.error('usage: node scripts/smoke-live.mjs <app-url>   (or set APP_URL)');
    process.exit(1);
  }
  const problems = await smokeCheck(base);
  for (const problem of problems) console.error(`FAIL ${problem}`);
  if (problems.length) process.exit(1);
  console.log(`smoke-live: ${base} serves the shell, the worker and the frozen packs.`);
}
