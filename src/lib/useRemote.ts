/* Datos del servidor que se refrescan solos y se comparten entre pantallas. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

const cache = new Map<string, unknown>();
const listeners = new Set<() => void>();
let version = 0;
/** Varias pantallas piden lo mismo a la vez: una sola llamada. */
const flying = new Map<string, Promise<unknown>>();

function shared<T>(key: string, load: () => Promise<T>): Promise<T> {
  let request = flying.get(key) as Promise<T> | undefined;
  if (!request) {
    request = load().finally(() => flying.delete(key));
    flying.set(key, request);
  }
  return request;
}

/** Tras cambiar algo en el servidor: todas las pantallas vuelven a preguntar. */
export function invalidate() {
  version++;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useRemote<T>(key: string | undefined, load: () => Promise<T>, every = 60_000) {
  const stamp = useSyncExternalStore(subscribe, () => version);
  const loader = useRef(load);
  loader.current = load;
  const [result, setResult] = useState<{ key?: string; error?: string }>({});

  useEffect(() => {
    if (!key) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const run = async () => {
      clearTimeout(timer);
      try {
        const data = await shared(`${key}#${stamp}`, () => loader.current());
        if (!alive) return;
        cache.set(key, data);
        setResult({ key });
      } catch (error) {
        if (!alive) return;
        setResult({ key, error: (error as Error).message });
      }
      const next = () => (document.hidden ? (timer = setTimeout(next, every)) : void run());
      timer = setTimeout(next, every);
    };
    const onVisible = () => {
      if (!document.hidden) void run();
    };
    document.addEventListener('visibilitychange', onVisible);
    void run();
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [key, every, stamp]);

  const data = key ? (cache.get(key) as T | undefined) : undefined;
  const error = result.key === key ? result.error : undefined;
  return { data, error, loading: !!key && data === undefined && !error, reload: invalidate };
}

/** La hora, refrescada: para cerrar pronósticos y mover las cuentas atrás. */
export function useNow(every = 15_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}
