/// <reference types="vite/client" />
// App root: the only place concrete providers are chosen (ROADMAP §7).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserOfflineShell } from './providers/offline/impl/browser';
import { App } from './screens/App';
import './styles/base.css';

const shell = createBrowserOfflineShell();

// The service worker only exists in the production build (ROADMAP §14.1).
if (import.meta.env.PROD) shell.start();

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App shell={shell} />
    </StrictMode>,
  );
}
