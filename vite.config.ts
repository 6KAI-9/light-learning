// Production build and preview for the installable app (ADR-0001).
// Lead-owned shared file. End-to-end tests always run against `vite build` +
// `vite preview`, never the dev server (ROADMAP §14.1, CLAUDE.md).
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'app',
  publicDir: 'public',
  plugins: [react()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    sourcemap: false,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
});
