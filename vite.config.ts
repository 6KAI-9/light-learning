// Production build and preview for the installable app (ADR-0001).
// Lead-owned shared file. End-to-end tests always run against `vite build` +
// `vite preview`, never the dev server (ROADMAP §14.1, CLAUDE.md).
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const SW_PLACEHOLDER = /(["'`])__LL_PRECACHE_MANIFEST__\1/;
// Real packs by default. Only the e2e run points this at tests/fixtures/packs.
const PACK_SOURCE = process.env.LL_PACK_DIR ?? 'data/packs';

function listShellFiles(dir: string, base = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (name.startsWith('.')) return [];
    if (statSync(full).isDirectory()) return name === 'packs' && dir === base ? [] : listShellFiles(full, base);
    return [path.relative(base, full).split(path.sep).join('/')];
  });
}

// Gives /sw.js the list of shell files with content hashes (APP-1), so any app change
// also changes the worker and reaches phones as an update (APP-3), and publishes the
// packs at /packs/ (CONTRACTS §3). The install caches only the shell, never the packs.
function offlineShell(): Plugin {
  let outDir = '';
  return {
    name: 'll-offline-shell',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js');
      const files = listShellFiles(outDir)
        .filter((file) => file !== 'sw.js')
        .sort()
        .map((file) => ({
          url: `/${file}`,
          revision: createHash('sha256').update(readFileSync(path.join(outDir, file))).digest('hex').slice(0, 16),
        }));
      const build = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 12);
      const source = readFileSync(swPath, 'utf8');
      if (!SW_PLACEHOLDER.test(source)) throw new Error('sw.js has no precache placeholder');
      writeFileSync(swPath, source.replace(SW_PLACEHOLDER, () => JSON.stringify(JSON.stringify({ build, files }))));
      // Fail loudly: a build without packs boots to "could not load its content" on every phone.
      for (const required of ['index.json', 'release.json']) {
        if (!existsSync(path.join(PACK_SOURCE, required))) {
          throw new Error(`${PACK_SOURCE}/${required} is missing. Run \`make pack\`, or set LL_PACK_DIR.`);
        }
      }
      cpSync(PACK_SOURCE, path.join(outDir, 'packs'), {
        recursive: true,
        filter: (source) => !path.basename(source).startsWith('.'),
      });
    },
  };
}

// The release this build is for; /preflight compares it with release.json's app_version (ADR-0029).
const APP_VERSION: string = JSON.parse(readFileSync('package.json', 'utf8')).version;

export default defineConfig({
  root: 'app',
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  publicDir: 'public',
  plugins: [react(), offlineShell()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    sourcemap: false,
    rolldownOptions: {
      input: { index: path.resolve('app/index.html'), sw: path.resolve('app/sw.ts') },
      output: {
        // The worker must keep one stable address at the site root to control the whole app.
        entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
      },
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
});
