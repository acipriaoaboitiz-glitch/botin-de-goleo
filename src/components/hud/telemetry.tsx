/*
 * Lo que está pasando ahora mismo, para el menú: partidos en juego de las siete
 * ligas, cuándo cierra la porra, cómo va tu fantasy y tu racha. Se calcula una
 * sola vez y lo leen la barra, el dock y la cinta de marcadores.
 */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { COMPETITIONS, LALIGA } from '../../data/competitions';
import { currentRound, kickoffOf } from '../../data/fixtures';
import { matchKey } from '../../data/live/espn';
import { useLeagueData } from '../../data/live/espnLeague';
import type { LeagueMatch } from '../../data/live/leagueParse';
import { useOfficial } from '../../data/live/useLeague';
import { useRewards } from '../../lib/arcade';
import { useFantasy } from '../../lib/fantasy';
import { closed, closesAt } from '../../lib/porra';
import { useSession } from '../../lib/session';
import { useNow } from '../../lib/useRemote';

export interface TickerItem {
  key: string;
  code: string;
  home: string;
  away: string;
  at: number;
  /** Sin hora confirmada */
  tbc?: boolean;
  score?: readonly [number, number];
  /** Solo si se está jugando */
  minute?: string;
  goalAt?: number;
  /** LaLiga se abre por su partido del calendario; las demás, con el de ESPN */
  fixtureId?: string;
  match?: LeagueMatch;
}

export interface Telemetry {
  /** Lo que se juega ahora; si no hay nada, lo próximo */
  ticker: TickerItem[];
  live: number;
  /** Cuánto falta para el próximo cierre de la porra */
  porraLeft?: number;
  fantasy: { points?: number; marketLeft?: number };
  streak: number;
}

const ABROAD = COMPETITIONS.filter((c) => c.code !== LALIGA.code).map((c) => c.code);

const Context = createContext<Telemetry>({ ticker: [], live: 0, fantasy: {}, streak: 0 });
export const useTelemetry = () => useContext(Context);

/** «48m», «3h», «2d»: para la chapita de un botón. */
export function shortTime(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes < 60) return `${minutes}m`;
  return minutes < 1440 ? `${Math.floor(minutes / 60)}h` : `${Math.floor(minutes / 1440)}d`;
}

export function TelemetryProvider({ children }: { children: ReactNode }) {
  const now = useNow(30_000);
  const { fixtures, live: spain } = useOfficial();
  // La lista de ligas es fija: siempre son las mismas llamadas y en el mismo orden
  const abroad = ABROAD.map((code) => ({ code, ...useLeagueData(code) }));
  const { session, league, leagues } = useSession();
  const club = session ? (league ?? leagues[0]) : undefined;
  const mine = club && (club.competition ?? LALIGA.code) === LALIGA.code ? club : undefined;
  const playing = fixtures.some((f) => f.live);
  const round = fixtures.length ? currentRound(fixtures, new Date(now)) : 0;
  const fantasy = useFantasy(mine?.id, round, playing);
  const { streak } = useRewards();

  const matches = useMemo(() => {
    const here: TickerItem[] = fixtures.map((f) => ({
      key: `${LALIGA.code}:${f.id}`,
      code: LALIGA.code,
      home: f.home,
      away: f.away,
      at: kickoffOf(f).getTime(),
      tbc: f.tbc,
      score: f.live?.score ?? f.score,
      minute: f.live?.minute,
      goalAt: spain.goalAt[matchKey(f)],
      fixtureId: f.id,
    }));
    return here;
  }, [fixtures, spain.goalAt]);

  const others: TickerItem[] = abroad.flatMap((l) =>
    l.matches.map((x) => ({
      key: `${l.code}:${x.id}`,
      code: l.code,
      home: x.home,
      away: x.away,
      at: Date.parse(x.kickoff),
      tbc: x.tbc,
      score: x.state === 'pre' ? undefined : x.score,
      minute: x.state === 'in' ? x.minute : undefined,
      goalAt: l.goalAt[x.id],
      match: x,
    })),
  );

  const all = [...matches, ...others];
  const inPlay = all.filter((x) => x.minute !== undefined);
  const ticker = (inPlay.length ? inPlay : all.filter((x) => !x.score && x.at > now))
    .sort((a, b) => a.at - b.at)
    .slice(0, inPlay.length ? 40 : 12);

  const closes = fixtures.filter((f) => !closed(f, now)).map((f) => closesAt(f) - now);
  const lines = fantasy.data?.lines.filter((l) => l.live) ?? [];
  const market = fantasy.data?.closesAt ? Date.parse(fantasy.data.closesAt) - now : 0;

  return (
    <Context.Provider
      value={{
        ticker,
        live: inPlay.length,
        porraLeft: closes.length ? Math.min(...closes) : undefined,
        fantasy: {
          points: lines.length ? fantasy.data!.lines.reduce((a, l) => a + l.points, 0) : undefined,
          marketLeft: market > 0 ? market : undefined,
        },
        streak,
      }}
    >
      {children}
    </Context.Provider>
  );
}
