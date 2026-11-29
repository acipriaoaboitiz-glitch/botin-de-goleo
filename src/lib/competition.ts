/*
 * Porra y fantasy fuera de LaLiga. El calendario sale del servidor del juego (es
 * el que cierra los pronósticos) y la jornada es la semana, porque ESPN no numera
 * las de las otras ligas. LaLiga sigue por su camino de siempre.
 */
import { useEffect, useState } from 'react';
import { competitionByCode } from '../data/competitions';
import type { Fixture } from '../data/fixtures';
import { loadSquads, OTHER_LEAGUES } from '../data/pools';
import { formatDay, t } from '../i18n';
import { rpc } from './server';
import { useRemote } from './useRemote';

/** La Superliga: jugadores y partidos de las siete ligas a la vez. */
export const WORLD = 'world';

export const competitionName = (code: string) => (code === WORLD ? t('Superliga Mundial') : competitionByCode(code).name);

/** Lunes de una semana, con la misma cuenta que el servidor (la 1 es la del 29 de junio de 2026). */
export const weekStart = (round: number) => new Date(Date.UTC(2026, 5, 29 + (round - 1) * 7, 12));

/** Para huecos pequeños: "J14" en LaLiga; fuera, el lunes de la semana ("30/11"). */
export const roundShort = (competition: string, round: number) => {
  if (competition === 'esp.1') return `J${round}`;
  const monday = weekStart(round);
  return `${monday.getUTCDate()}/${monday.getUTCMonth() + 1}`;
};

export const roundTitle = (competition: string, round: number) =>
  competition === 'esp.1'
    ? t('Jornada {n}', { n: round })
    : t('Semana del {date}', { date: formatDay(weekStart(round)) });

/** Las jornadas que existen, en orden: fuera de LaLiga hay semanas sin partidos. */
export const roundsOf = (fixtures: Fixture[]) => [...new Set(fixtures.map((f) => f.round))].sort((a, b) => a - b);

/** Un partido tal como lo manda `botin_fixtures`. */
export interface ServerMatch {
  key: string;
  round: number;
  home: string;
  away: string;
  kickoff: string;
  state: 'pre' | 'in' | 'post';
  completed: boolean;
  homeScore: number | null;
  awayScore: number | null;
  minute: string;
  espn: string | null;
}

export function serverFixture(m: ServerMatch): Fixture {
  const score: [number, number] | undefined =
    m.homeScore !== null && m.awayScore !== null ? [m.homeScore, m.awayScore] : undefined;
  // Sin hora confirmada, la sincronización guarda las 06:00 UTC (ningún partido se juega a esa hora)
  const at = new Date(m.kickoff);
  const tbc = m.state === 'pre' && at.getUTCHours() === 6 && at.getUTCMinutes() === 0;
  return {
    id: m.key,
    key: m.key,
    round: m.round,
    date: new Date(m.kickoff).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' }),
    kickoff: m.kickoff,
    tbc,
    home: m.home,
    away: m.away,
    score: m.completed ? score : undefined,
    live: m.state === 'in' && score ? { score, minute: m.minute } : undefined,
    espn: m.espn ?? undefined,
  };
}

/** Nombres y escudos de los equipos de fuera, apuntados antes de pintar. */
const ready = new Map<string, Promise<unknown>>();
const done = new Set<string>();

export function useTeams(competition: string): boolean {
  const codes = competition === WORLD ? OTHER_LEAGUES : OTHER_LEAGUES.filter((c) => c === competition);
  const [, redraw] = useState(0);
  const loaded = codes.every((c) => done.has(c));

  useEffect(() => {
    if (loaded) return;
    let alive = true;
    void Promise.all(
      codes.map((code) => {
        const load = ready.get(code) ?? loadSquads(code).then(() => done.add(code));
        ready.set(code, load);
        // Si falla la descarga, se vuelve a intentar la próxima vez
        return load.catch(() => ready.delete(code));
      }),
    ).then(() => alive && redraw((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [competition, loaded]);

  return loaded;
}

export interface Calendar {
  status: 'loading' | 'error' | 'ready';
  fixtures: Fixture[];
  retry: () => void;
}

/** Calendario de otra liga o de la Superliga. `competition` no debe cambiar mientras viva el componente. */
export function useServerFixtures(competition: string): Calendar {
  const [live, setLive] = useState(false);
  const remote = useRemote(
    `fixtures:${competition}`,
    async () => (await rpc<ServerMatch[]>('botin_fixtures', { p_competition: competition })).map(serverFixture),
    live ? 30_000 : 120_000,
  );
  const teams = useTeams(competition);
  const playing = !!remote.data?.some((f) => f.live);
  useEffect(() => setLive(playing), [playing]);

  return {
    status: remote.data && teams ? 'ready' : remote.error ? 'error' : 'loading',
    fixtures: remote.data ?? [],
    retry: remote.reload,
  };
}
