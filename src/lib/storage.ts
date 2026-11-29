import { useCallback, useSyncExternalStore } from 'react';

const PREFIX = 'botin:v1:';
const cache = new Map<string, unknown>();
const listeners = new Set<() => void>();

function read<T>(key: string, fallback: T): T {
  if (!cache.has(key)) {
    let value: unknown = fallback;
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (raw !== null) value = JSON.parse(raw);
    } catch {
      /* sin almacenamiento o dato roto: se usa el valor inicial */
    }
    cache.set(key, value);
  }
  return cache.get(key) as T;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Lectura y escucha fuera de React (sonido, vibración, idioma). */
export const readStored = <T>(key: string, fallback: T): T => read(key, fallback);
export const onStored = subscribe;

/** Estado que se guarda en este dispositivo y se comparte entre pantallas. */
export function useStored<T>(key: string, fallback: T) {
  const value = useSyncExternalStore(subscribe, () => read(key, fallback));
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = read(key, fallback);
      const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
      cache.set(key, resolved);
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify(resolved));
      } catch {
        /* almacenamiento lleno o bloqueado: queda solo en memoria */
      }
      listeners.forEach((l) => l());
    },
    // `fallback` es una constante en cada llamada
    [key],
  );
  return [value, set] as const;
}
