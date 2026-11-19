// A tiny stand-in for a host that can be redeployed while a phone is already installed (P7, APP-3).
// `makeBuild` copies the production build in dist/ and stamps it with a visible label, keeping the
// service worker's file list and build id consistent, so the copy is a genuinely different release.
// `startHost` serves one build at a time and can switch to another: a "deploy".
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};
const MANIFEST = /JSON\.parse\("((?:\\.|[^"\\])*)"\)/;
const sha = (data: string | Buffer, length: number) => createHash('sha256').update(data).digest('hex').slice(0, length);

export function makeBuild(label: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), `ll-build-${label}-`));
  cpSync('dist', dir, { recursive: true });
  const indexPath = path.join(dir, 'index.html');
  const html = readFileSync(indexPath, 'utf8').replace('<head>', `<head><meta name="ll-test-build" content="${label}">`);
  if (!html.includes('ll-test-build')) throw new Error('index.html has no <head>');
  writeFileSync(indexPath, html);
  const swPath = path.join(dir, 'sw.js');
  const worker = readFileSync(swPath, 'utf8');
  const found = MANIFEST.exec(worker);
  if (!found?.[1]) throw new Error('sw.js has no embedded file list');
  const manifest = JSON.parse(JSON.parse(`"${found[1]}"`)) as { build: string; files: { url: string; revision: string }[] };
  const entry = manifest.files.find((file) => file.url === '/index.html');
  if (!entry) throw new Error('index.html is not in the precache list');
  entry.revision = sha(readFileSync(indexPath), 16);
  manifest.build = sha(JSON.stringify(manifest.files), 12);
  writeFileSync(swPath, worker.replace(MANIFEST, () => `JSON.parse(${JSON.stringify(JSON.stringify(manifest))})`));
  return dir;
}

export interface Host {
  url: string;
  /** From now on, serve this build. */
  deploy(dir: string): void;
  stop(): Promise<void>;
}

export async function startHost(port: number, first: string): Promise<Host> {
  let current = first;
  const server: Server = createServer((request, response) => {
    const requested = decodeURIComponent((request.url ?? '/').split('?')[0] ?? '/');
    let file = path.join(current, requested === '/' ? 'index.html' : requested);
    if (!file.startsWith(current)) file = path.join(current, 'index.html');
    let body: Buffer;
    try {
      body = readFileSync(file);
    } catch {
      file = path.join(current, 'index.html'); // a screen address: the app shell answers
      body = readFileSync(file);
    }
    response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    response.end(body);
  });
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${port}`,
    deploy(dir) {
      current = dir;
    },
    stop: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
