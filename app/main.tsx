/// <reference types="vite/client" />
// App root: the only place concrete providers are chosen (ROADMAP §7).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { systemClock } from './providers/clock';
import { createBrowserOfflineShell } from './providers/offline/impl/browser';
import { createBrowserPackStore } from './providers/packs/impl/cache-store';
import { createHttpAsk } from './providers/ask/impl/http';
import { createBrowserSpeechIn } from './providers/speech/impl/browser';
import { createHttpSync } from './providers/sync/impl/http';
import { createHttpTeacherApi } from './providers/teacher/impl/http';
import { createDexieStorage } from './providers/storage/impl/dexie';
import { createBrowserRecorder } from './providers/recorder/impl/browser';
import { createBrowserVoice } from './providers/voice/impl/browser';
import { App } from './screens/App';
import type { Services } from './screens/state/AppContext';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';

const services: Services = {
  shell: createBrowserOfflineShell(),
  packs: createBrowserPackStore(),
  storage: createDexieStorage(),
  voice: createBrowserVoice(),
  clock: systemClock,
  teacher: createHttpTeacherApi(import.meta.env.VITE_API_URL ?? ''),
  sync: createHttpSync(import.meta.env.VITE_API_URL ?? ''),
  ask: createHttpAsk(import.meta.env.VITE_API_URL ?? ''),
  speech: createBrowserSpeechIn(),
  recorder: createBrowserRecorder(),
};

// The service worker only exists in the production build (ROADMAP §14.1).
if (import.meta.env.PROD) services.shell.start();

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App services={services} />
    </StrictMode>,
  );
}
