import { kickoffOf, type Fixture, type Score } from '../data/fixtures';
import { matchKey } from '../data/live/espn';
import { useOfficial } from '../data/live/useLeague';
import { PORRA_CLOSE_MS } from '../logic/game';
import { withExtras, type PorraExtrasData } from '../logic/porraExtras';
import { rpc } from './server';
import { useSession } from './session';
import { useRemote } from './useRemote';
import { formatDay, locale, t } from '../i18n';

const formatDate = (iso: string) => formatDay(new Date(`${iso}T12:00:00`), true);

/** Fecha y, si se conoce, hora del partido. */
export const formatWhen = (f: Pick<Fixture, 'date' | 'kickoff' | 'tbc'>) => {
  const day = formatDate(f.date);
  const text = day.charAt(0).toUpperCase() + day.slice(1);
  if (f.tbc) return `${text} · ${t('Hora por confirmar')}`;
  return f.kickoff
    ? `${text} · ${new Date(f.kickoff).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}`
    : text;
};

/** Cerrado desde una hora antes del partido. El servidor lo vuelve a comprobar. */
export const closed = (f: Fixture, now = Date.now()) => !!f.score || !!f.live || closesAt(f) <= now;

export const closesAt = (f: Fixture) => kickoffOf(f).getTime() - PORRA_CLOSE_MS;

/** "54 min", "3 h 20 min", "2 d 5 h": lo que queda para el cierre. */
export function timeLeft(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}

export interface RankingRow {
  id: string;
  name: string;
  total: number;
  round_points: number;
  live_points: number;
  exact: number;
  streak: number;
}

export interface Prediction {
  match: string;
  user: string;
  home: number;
  away: number;
  joker: boolean;
}

export interface PorraRound {
  ranking: RankingRow[];
  /** Las propias, y las ajenas de partidos ya cerrados */
  predictions: Prediction[];
  /** Quién ha pronosticado un partido todavía abierto */
  hidden: { match: string; user: string }[];
  /** [local, empate, visitante, votos] */
  community: Record<string, [number, number, number, number]>;
  /** Preguntas, duelos y rachas; la clasificación ya lleva sumados los puntos de las preguntas */
  extras?: PorraExtrasData;
}

/** Porra de una jornada, en una liga o (sin liga) la general. */
export function usePorra(leagueId: string | null, round: number, live: boolean, competition = 'esp.1') {
  const { session } = useSession();
  return useRemote(
    session && round ? `porra:${session.id}:${leagueId ?? 'global'}:${competition}:${round}` : undefined,
    async () => {
      const args = { p_token: session!.token, p_league: leagueId, p_round: round, p_competition: competition };
      const [data, extras] = await Promise.all([
        rpc<PorraRound>('botin_porra', args),
        // Si lo nuevo fallara, la porra de siempre sigue funcionando
        rpc<PorraExtrasData>('botin_porra_extras', args).catch(() => undefined),
      ]);
      return extras?.points ? { ...data, ranking: withExtras(data.ranking, extras.points), extras } : data;
    },
    live ? 20_000 : 60_000,
  );
}

export const myPick = (data: PorraRound | undefined, me: string | undefined, fixture: Fixture) =>
  data?.predictions.find((p) => p.user === me && p.match === matchKey(fixture));

export const scoreOf = (p: { home: number; away: number }): Score => [p.home, p.away];

/** Porcentajes local / empate / visitante que suman 100. */
export function shares(votes: [number, number, number, number] | undefined): [number, number, number] | undefined {
  if (!votes || !votes[3]) return undefined;
  const [home, draw] = [votes[0], votes[1]].map((n) => Math.round((n / votes[3]) * 100));
  return [home, draw, Math.max(0, 100 - home - draw)];
}

/** Calendario oficial con directo, y la clasificación real. */
export function usePorraData() {
  const { calendar, live, fixtures, table } = useOfficial();
  return { calendar, live, table, fixtures };
}
