// Lint, including the boundary rules of ROADMAP §7 (ADR-0013). Lead-owned shared file.
// tests/tooling/boundary.test.ts proves these rules fire.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const nodeGlobals = {
  process: 'readonly',
  console: 'readonly',
  Buffer: 'readonly',
  URL: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
};

const SYSTEM_CLOCK =
  'app/core never reads the system clock: take "now" from the injected clock (TIM-1, DEM-1, ADR-0009).';

export default tseslint.config(
  {
    ignores: [
      'node_modules/**',
      '.venv/**',
      'dist/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'data/packs/**',
      'metrics/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.mjs', '**/*.js'],
    languageOptions: { globals: nodeGlobals },
  },
  {
    // Screens import only from app/core and the provider interfaces, never a
    // concrete provider. That's what lets us swap a voice service, an LLM or a
    // dataset in under 30 minutes (ROADMAP §7).
    files: ['app/screens/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'dexie', message: 'Screens reach storage only through a provider interface (ROADMAP §7).' },
          ],
          patterns: [
            {
              group: ['**/providers/*/impl', '**/providers/*/impl/**'],
              message:
                'Screens import a provider interface (app/providers/<name>), never a concrete provider in impl/ (ROADMAP §7).',
            },
            { group: ['**/server/**', '**/tools/**'], message: 'Screens never import server or tooling code.' },
          ],
        },
      ],
    },
  },
  {
    // app/core is pure logic: no UI, no providers, no storage, no system clock, no randomness in the engine.
    files: ['app/core/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'app/core is pure logic, no UI (ROADMAP §7).' },
            { name: 'react-dom', message: 'app/core is pure logic, no UI (ROADMAP §7).' },
            { name: 'dexie', message: 'app/core never touches storage directly; providers do.' },
          ],
          patterns: [
            {
              group: ['**/screens/**', '**/providers/**', '**/demo/**', 'react/*', 'react-dom/*'],
              message: 'app/core is pure logic: it may not import screens, providers, demo or UI (ROADMAP §7).',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: SYSTEM_CLOCK },
        { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: SYSTEM_CLOCK },
        { selector: "CallExpression[callee.name='Date']", message: SYSTEM_CLOCK },
        {
          selector: "MemberExpression[object.name='Math'][property.name='random']",
          message:
            'app/core is deterministic (ENG-4): no Math.random. For crypto salts, IVs and IDs use crypto.getRandomValues or crypto.randomUUID.',
        },
      ],
    },
  },
);
