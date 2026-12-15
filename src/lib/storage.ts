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

const writeHooks = new Set<(key: string) => void>();
/** Avisa de cada cambio guardado desde la app (para subirlo a la cuenta). */
export function onWrite(hook: (key: string) => void) {
  writeHooks.add(hook);
  return () => {
    writeHooks.delete(hook);
  };
}

function put(key: string, value: unknown) {
  if (value === undefined) cache.delete(key);
  else cache.set(key, value);
  try {
    if (value === undefined) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* almacenamiento lleno o bloqueado: queda solo en memoria */
  }
  listeners.forEach((l) => l());
}

/** Guarda un valor y avisa a quien lo esté mirando. */
export function writeStored<T>(key: string, value: T) {
  put(key, value);
  writeHooks.forEach((h) => h(key));
}

/** Pone lo que llega de la cuenta sin volver a subirlo. `undefined` lo borra. */
export function applyRemote(key: string, value: unknown) {
  put(key, value);
}

/** Lo guardado en este dispositivo, sin pasar por la copia en memoria. */
export function storedKeys(): string[] {
  const keys: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX)) keys.push(k.slice(PREFIX.length));
    }
  } catch {
    /* sin almacenamiento */
  }
  return keys;
}

/** Estado que se guarda en este dispositivo y se comparte entre pantallas. */
export function useStored<T>(key: string, fallback: T) {
  const value = useSyncExternalStore(subscribe, () => read(key, fallback));
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = read(key, fallback);
      writeStored(key, typeof next === 'function' ? (next as (p: T) => T)(prev) : next);
    },
    // `fallback` es una constante en cada llamada
    [key],
  );
  return [value, set] as const;
}
