import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/kanit/500.css';
import '@fontsource/kanit/600.css';
import '@fontsource/kanit/700.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource-variable/plus-jakarta-sans';
import './index.css';
// Se carga ya: el aviso para instalar la app llega al principio y no se repite
import './lib/install';
import App from './App';
import { redirectTarget } from './lib/redirect';
import { startCloud } from './lib/cloud';

// Si falta un trozo de la app (se ha publicado una versión nueva con esta abierta), se vuelve a
// cargar entera. Una sola vez cada medio minuto, para no quedarse dando vueltas sin conexión
window.addEventListener('vite:preloadError', () => {
  const last = Number(sessionStorage.getItem('botin:recarga') ?? 0);
  if (Date.now() - last < 30_000) return;
  sessionStorage.setItem('botin:recarga', String(Date.now()));
  window.location.reload();
});

const target = redirectTarget(window.location, readSession());

if (target) {
  window.location.replace(target);
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  // El progreso se guarda también en la cuenta
  startCloud();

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
