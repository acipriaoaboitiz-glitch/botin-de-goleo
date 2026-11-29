/* Descarga con copia local: se enseña lo guardado al momento y se actualiza por detrás. */
import { useEffect, useSyncExternalStore } from 'react';
import { parseCalendar, URL_CALENDAR, type Fixture } from '../fixtures';
import { loadClubs, loadSeason, type Clubs, type Season } from './league';

export interface Resource<T> {
  data?: T;
  loading: boolean;
  error: boolean;
}

const HOUR = 3_600_000;

export function resource<T>(key: string, ttl: number, load: () => Promise<T>) {
  const storageKey = `botin:v1:${key}`;
  let at = 0;
  let state: Resource<T> = { loading: false, error: false };
  let pending: Promise<T | undefined> | undefined;
  const listeners = new Set<() => void>();

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as { at: number; data: T } | null;
    if (saved) {
      at = saved.at;
      state = { ...state, data: saved.data };
    }
  } catch {
    /* sin copia válida */
  }

  const publish = (next: Resource<T>) => {
    state = next;
    listeners.forEach((l) => l());
  };

  const refresh = (): Promise<T | undefined> => {
    pending ??= (async () => {
      publish({ data: state.data, loading: true, error: false });
      try {
        const data = await load();
        at = Date.now();
        try {
          localStorage.setItem(storageKey, JSON.stringify({ at, data }));
        } catch {
          /* sin espacio: queda en memoria */
        }
        publish({ data, loading: false, error: false });
      } catch (error) {
        console.warn(`No se pudo actualizar "${key}"`, error);
        publish({ data: state.data, loading: false, error: true });
      }
      pending = undefined;
      return state.data;
    })();
    return pending;
  };

  const stale = () => !state.data || Date.now() - at > ttl;
  const ensure = () => (stale() ? refresh() : Promise.resolve(state.data));

  return {
    ensure,
    refresh,
    use(): Resource<T> & { retry: () => void } {
      const current = useSyncExternalStore(
        (l) => {
          listeners.add(l);
          return () => {
            listeners.delete(l);
          };
        },
        () => state,
      );
      useEffect(() => {
        void ensure();
      }, []);
      return { ...current, retry: () => void refresh() };
    },
  };
}

const clubs = resource<Clubs>('clubs-2', 24 * HOUR, loadClubs);
const season = resource<Season>('season', HOUR, loadSeason);
const calendar = resource<Fixture[]>('calendar-v2', 6 * HOUR, async () => {
  const response = await fetch(URL_CALENDAR);
  if (!response.ok) throw new Error(`openfootball respondió ${response.status}`);
  const fixtures = parseCalendar(await response.json());
  if (!fixtures.length) throw new Error('calendario vacío');
  return fixtures;
});

export const useClubs = () => clubs.use();
export const useSeason = () => season.use();

export type CalendarState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; fixtures: Fixture[]; offline: boolean };

export function useCalendar(): CalendarState {
  const { data, error, retry } = calendar.use();
  if (data) return { status: 'ready', fixtures: data, offline: error };
  return error ? { status: 'error', retry } : { status: 'loading' };
}
