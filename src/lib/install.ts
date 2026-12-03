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

const isApple = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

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
  return { installed: standalone(), ready, apple: isApple(), install };
}
