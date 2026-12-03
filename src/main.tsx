import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource-variable/plus-jakarta-sans';
import './index.css';
// Se carga ya: el aviso para instalar la app llega al principio y no se repite
import './lib/install';
import App from './App';
import { redirectTarget } from './lib/redirect';

const target = redirectTarget(window.location, readSession());

if (target) {
  window.location.replace(target);
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function readSession(): string | null {
  try {
    return localStorage.getItem('botin:v1:session');
  } catch {
    return null;
  }
}
