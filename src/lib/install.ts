/* Instalar la web como app: el aviso del navegador se guarda para ofrecerlo desde dentro. */
import { useSyncExternalStore } from 'react';

interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
}

let waiting: InstallEvent | undefined;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    waiting = e as InstallEvent;
    tell();
  });
  window.addEventListener('appinstalled', () => {
    waiting = undefined;
    tell();
  });
}

/** Ya se ha abierto como app, sin barras del navegador. */
export const standalone = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);

/** iPhone o iPad (los iPad nuevos dicen ser un Mac, pero tienen pantalla táctil). */
const isApple = () =>
  typeof navigator !== 'undefined' &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
const isAndroid = () => typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
/** En iPhone, Safari o Chrome: los dos saben añadirla desde Compartir. */
const appleBrowser = () => (typeof navigator !== 'undefined' && /crios/i.test(navigator.userAgent) ? 'chrome' : 'safari');

export function useInstall() {
  const ready = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => !!waiting,
    () => false,
  );
  const install = async () => {
    await waiting?.prompt();
    waiting = undefined;
    tell();
  };
  return { installed: standalone(), ready, apple: isApple(), android: isAndroid(), appleBrowser: appleBrowser(), install };
}
