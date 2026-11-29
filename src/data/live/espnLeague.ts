/*
 * Las otras ligas, todo desde ESPN. Solo se consulta la que se está mirando:
 * tres meses de partidos y la tabla, y cada pocos segundos mientras hay juego.
 * LaLiga no pasa por aquí (la usan la porra y el fantasy).
 */
import { useEffect, useMemo, useState } from 'react';
import { registerTeams, type Team } from '../teams';
import { ESPN_SITE, newGoals, type LiveMatch } from './espn';
import { parseBoard, parseLeaders, parseRoster, parseStandings, type LeagueMatch, type LeagueRow, type LeagueScorer, type SquadPlayer } from './leagueParse';
import { resource } from './store';
import { nextDelay } from './useLiveFootballData';

export interface LeagueData {
  teams: Team[];
  matches: LeagueMatch[];
  table: LeagueRow[];
}

async function get(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`ESPN respondió ${response.status}`);
  return response.json();
}

const compact = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

async function loadLeague(code: string): Promise<LeagueData> {
  const now = new Date();
  const boards = await Promise.all(
    [-1, 0, 1].map(async (n) => {
      const month = compact(new Date(now.getFullYear(), now.getMonth() + n, 1)).slice(0, 6);
      return parseBoard(await get(`${ESPN_SITE}/${code}/scoreboard?dates=${month}&limit=300`), code);
    }),
  );
  const matches = boards.flatMap((b) => b.matches);
  if (!matches.length) throw new Error('Sin partidos');
  const teams = [...new Map(boards.flatMap((b) => b.teams).map((team) => [team.id, team])).values()];
  // Sin tabla se siguen viendo los partidos
  const table = await get(`https://site.api.espn.com/apis/v2/sports/soccer/${code}/standings`)
    .then((data) => parseStandings(data, code))
    .catch(() => []);
  return { teams, matches, table };
}

const once = <T>(make: (code: string) => T) => {
  const made = new Map<string, T>();
  return (code: string): T => made.get(code) ?? made.set(code, make(code)).get(code)!;
};

const leagues = once((code) => resource<LeagueData>(`liga-${code}`, 10 * 60_000, () => loadLeague(code)));
const scorers = once((code) =>
  resource<LeagueScorer[]>(`goles-${code}`, 60 * 60_000, async () =>
    parseLeaders(await get(`${ESPN_SITE}/${code}/statistics`), code),
  ),
);

const byId = (list: LeagueMatch[]) => Object.fromEntries(list.map((m) => [m.id, m]));

/** Partidos, equipos y tabla de una liga. `code` no debe cambiar mientras el componente viva. */
export function useLeagueData(code: string) {
  const base = leagues(code).use();
  const [today, setToday] = useState<Record<string, LeagueMatch>>({});
  const [goalAt, setGoalAt] = useState<Record<string, number>>({});

  // Los equipos se apuntan antes de pintar nada que los nombre
  useMemo(() => registerTeams(base.data?.teams ?? []), [base.data?.teams]);
  const matches = useMemo(
    () => (base.data?.matches ?? []).map((m) => today[m.id] ?? m),
    [base.data?.matches, today],
  );

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    let seen: Record<string, LiveMatch> = {};
    const tick = async () => {
      let wait = 20_000;
      if (!document.hidden) {
        const data = await leagues(code).ensure();
        let list = (data?.matches ?? []).map((m) => seen[m.id] ?? m) as LeagueMatch[];
        wait = nextDelay(list, Date.now());
        if (wait < 60_000) {
          try {
            const now = byId(parseBoard(await get(`${ESPN_SITE}/${code}/scoreboard?dates=${compact(new Date())}`), code).matches);
            const before = byId(list);
            list = list.map((m) => now[m.id] ?? m);
            if (!alive) return;
            const scored = newGoals(before, byId(list));
            if (scored.length) setGoalAt((g) => ({ ...g, ...Object.fromEntries(scored.map((id) => [id, Date.now()])) }));
            seen = { ...seen, ...now };
            setToday(seen as Record<string, LeagueMatch>);
          } catch (error) {
            console.warn('No se pudo actualizar el directo', error);
          }
        }
      }
      if (alive) timer = setTimeout(tick, wait);
    };
    void tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [code]);

  return { data: base.data, matches, goalAt, loading: base.loading, error: base.error, retry: base.retry };
}

export const useLeagueScorers = (code: string) => scorers(code).use();

/** Plantilla de un equipo, pedida al abrir su ficha. */
export function useRoster(code: string, team: string | undefined) {
  const [result, setResult] = useState<{ team: string; players?: SquadPlayer[]; error: boolean }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!team) return;
    let alive = true;
    setResult(undefined);
    get(`${ESPN_SITE}/${code}/teams/${encodeURIComponent(team.split(':')[1])}/roster`)
      .then((data) => alive && setResult({ team, players: parseRoster(data), error: false }))
      .catch(() => alive && setResult({ team, error: true }));
    return () => {
      alive = false;
    };
  }, [code, team, attempt]);
  const current = result && result.team === team ? result : undefined;
  return { players: current?.players, error: current?.error ?? false, loading: !!team && !current, retry: () => setAttempt((n) => n + 1) };
}
