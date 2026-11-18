// Scaffold entry point (§0). The app teammate owns this file from P0 and replaces
// it with the real app shell: the install, the service worker and "Ready offline ✓".
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <StrictMode>
      <main>
        <h1>Light Learning</h1>
      </main>
    </StrictMode>,
  );
}
