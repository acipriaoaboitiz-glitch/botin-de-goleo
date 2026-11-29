/*
 * Partidos al minuto. Consulta cada 20 s mientras hay juego, y mucho menos el
 * resto del tiempo. Con la app en segundo plano no consulta.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { fetchDay, fetchMonth, fetchSummary, matchKey, newGoals, type LiveMatch, type Summary, type TeamId } from './espn';

export interface LiveData {
  /** Clave "local-visitante" */
  matches: Record<string, LiveMatch>;
  /** Momento del último gol detectado en cada partido */
  goalAt: Record<string, number>;
  error: boolean;
  updatedAt?: number;
}

const FAST = 20_000;
const SOON = 30_000;
const IDLE = 5 * 60_000;
const MONTHS_EVERY = 10 * 60_000;

let state: LiveData = { matches: {}, goalAt: {}, error: false };
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let busy = false;
let monthsAt = 0;

const publish = (next: LiveData) => {
  state = next;
  listeners.forEach((l) => l());
};

/** Cuánto esperar hasta la siguiente consulta. */
export function nextDelay(matches: LiveMatch[], now: number): number {
  if (matches.some((m) => m.state === 'in')) return FAST;
  const soon = matches.some((m) => {
    const wait = new Date(m.kickoff).getTime() - now;
    return m.state === 'pre' && wait < 10 * 60_000 && wait > -3 * 3_600_000;
  });
  return soon ? SOON : IDLE;
}

const index = (list: LiveMatch[]) => Object.fromEntries(list.map((m) => [matchKey(m), m]));

async function poll() {
  if (busy) return;
  busy = true;
  clearTimeout(timer);
  const now = new Date();
  try {
    let matches = state.matches;
    if (now.getTime() - monthsAt > MONTHS_EVERY) {
      const months = [-1, 0, 1].map((n) => new Date(now.getFullYear(), now.getMonth() + n, 1));
      const lists = await Promise.all(months.map(fetchMonth));
      matches = { ...matches, ...index(lists.flat()) };
      monthsAt = now.getTime();
    }
    matches = { ...matches, ...index(await fetchDay(now)) };

    const goalAt = { ...state.goalAt };
    for (const key of newGoals(state.matches, matches)) goalAt[key] = Date.now();
    publish({ matches, goalAt, error: false, updatedAt: Date.now() });
  } catch (error) {
    console.warn('No se pudo actualizar el directo', error);
    publish({ ...state, error: true });
  }
  busy = false;
  if (listeners.size) schedule(nextDelay(Object.values(state.matches), Date.now()));
}

/** Escondida no consulta, pero sigue despierta: no depende de que llegue el aviso de que ha vuelto. */
function schedule(delay: number) {
  clearTimeout(timer);
  timer = setTimeout(() => (document.hidden ? schedule(FAST) : void poll()), delay);
}

const onVisibility = () => {
  if (!document.hidden) void poll();
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange', onVisibility);
    void poll();
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      // Se espera un instante: al cambiar de pantalla otra se suscribe enseguida
      setTimeout(() => {
        if (listeners.size) return;
        clearTimeout(timer);
        document.removeEventListener('visibilitychange', onVisibility);
      }, 1000);
    }
  };
}

export const useLiveFootballData = (): LiveData => useSyncExternalStore(subscribe, () => state);

/** Alineaciones y estadísticas de un partido; se refrescan mientras se juega. */
export function useMatchSummary(match: LiveMatch | undefined, other?: { code: string; idOf: TeamId }) {
  const [result, setResult] = useState<{ id: string; data?: Summary; error: boolean }>();
  const id = match?.id;
  const playing = match?.state === 'in';
  const waiting = match?.state === 'pre';

  useEffect(() => {
    if (!id) return;
    let alive = true;
    let next: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const data = await fetchSummary(id, other?.code, other?.idOf);
        if (alive) setResult({ id, data, error: false });
      } catch {
        if (alive) setResult((r) => ({ id, data: r?.id === id ? r.data : undefined, error: true }));
      }
      if (alive && (playing || waiting)) next = setTimeout(load, playing ? FAST : 60_000);
    };
    void load();
    return () => {
      alive = false;
      clearTimeout(next);
    };
  }, [id, playing, waiting]);

  const current = result && result.id === id ? result : undefined;
  return { data: current?.data, error: current?.error ?? false, loading: !!id && !current };
}
