import { useMemo } from 'react';
import { matchKey, toPlayerEvents } from './espn';
import { applyLive, applySeason, leagueTable, resolvePlayer, type MatchInfo, type Player } from './league';
import { useCalendar, useClubs, useSeason } from './store';
import { useLiveFootballData } from './useLiveFootballData';

/** Calendario con fechas, horas y resultados oficiales, y la clasificación real. */
export function useOfficial() {
  const calendar = useCalendar();
  const season = useSeason();
  const live = useLiveFootballData();
  const fixtures = useMemo(
    () => (calendar.status === 'ready' ? applyLive(applySeason(calendar.fixtures, season.data), live.matches) : []),
    [calendar.status === 'ready' ? calendar.fixtures : null, season.data, live.matches],
  );
  // La clasificación solo cuenta partidos terminados
  const table = useMemo(() => leagueTable(fixtures), [fixtures]);
  // Goles y tarjetas: Wikipedia, y el directo mientras Wikipedia no los tenga
  const matches = useMemo(() => {
    const out: Record<string, MatchInfo> = { ...season.data?.matches };
    for (const m of Object.values(live.matches)) {
      const key = matchKey(m);
      if (m.completed && m.events.length && !out[key]?.events.length) {
        out[key] = { ...out[key], events: toPlayerEvents(m) };
      }
    }
    return out;
  }, [season.data, live.matches]);
  return { calendar, season, live, fixtures, table, matches };
}

/** Plantillas reales y los goles que lleva cada uno. */
export function usePlayers() {
  const clubs = useClubs();
  const { matches } = useOfficial();
  const players = useMemo<Player[]>(() => Object.values(clubs.data ?? {}).flatMap((c) => c.squad), [clubs.data]);
  const goals = useMemo(() => {
    const total = new Map<string, number>();
    for (const info of Object.values(matches)) {
      for (const e of info.events) {
        const player = e.goals ? resolvePlayer(e, players.filter((p) => p.team === e.team)) : undefined;
        if (player) total.set(player.id, (total.get(player.id) ?? 0) + e.goals);
      }
    }
    return total;
  }, [players, matches]);

  return { players, goals };
}
