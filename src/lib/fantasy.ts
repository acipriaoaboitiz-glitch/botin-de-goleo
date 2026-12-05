/* Tipos y utilidades del fantasy. Las reglas de dinero y puntos las aplica el servidor. */
import { useCallback } from 'react';
import { kickoffOf, type Fixture } from '../data/fixtures';
import { FORMATIONS, type FormationName, type Role } from '../data/formations';
import { matchByName } from '../data/live/league';
import { usePlayers } from '../data/live/useLeague';
import type { PortraitPlayer } from '../components/club';
import { personId } from '../logic/promo';
import type { PointLine } from '../logic/stats';
import { rpc } from './server';
import { useSession } from './session';
import { useRemote } from './useRemote';
import { locale } from '../i18n';

export interface FPlayer {
  /** Identificador de ESPN */
  id: string;
  team: string;
  name: string;
  position: Role;
  number: number | null;
  /** Valor de mercado en euros: el de LaLiga Fantasy si lo hay; si no, calculado por la app */
  value: number;
  points: number;
  played: number;
  goals: number;
  assists: number;
  minutes: number;
  suspended: boolean;
  /** Partidos que le quedan de sanción, si se saben */
  suspendedGames?: number;
  active: boolean;
  /** Nacionalidad según ESPN, en inglés */
  nation: string | null;
}

export interface SquadPlayer extends FPlayer {
  clause: number;
  /** Precio pedido si está en venta */
  ask: number | null;
}

export interface MarketPlayer extends FPlayer {
  price: number;
  seller: string | null;
  sellerName: string | null;
  myBid: number | null;
}

export interface SavedLineup {
  formation: FormationName;
  players: string[];
  captain: string | null;
}

export interface Line {
  match: string;
  player: string;
  /** Ya con el doble del capitán */
  points: number;
  captain: boolean;
  live: boolean;
}

export interface FantasyState {
  balance: number;
  /** Primer partido de la jornada pedida */
  startsAt: string | null;
  inRed: boolean | null;
  lineup: SavedLineup | null;
  lockedLineup: SavedLineup | null;
  squad: SquadPlayer[];
  standings: { id: string; name: string; total: number; round_points: number; in_red: boolean; squad_value: number }[];
  lines: Line[];
  market: MarketPlayer[];
  closesAt: string;
  rivals: { id: string; name: string; players: (FPlayer & { clause: number })[] }[];
  news: { at: string; who: string; reason: 'puja' | 'clausula' | 'venta-mercado'; player: string; amount: number }[];
}

export interface PlayerGame {
  match: string;
  round: number;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  live: boolean;
  points: number;
  breakdown: PointLine[];
}

export interface Extras {
  /** Escudos puestos ahora mismo en la liga; `mine` marca el tuyo */
  shields: { player: string; owner: string; until: string; mine: boolean }[];
  /** Jugadores tuyos que aún no se pueden volver a proteger */
  resting: string[];
  daily: { claimed: boolean; streak: number; amount: number };
}

export interface PricePoint {
  day: string;
  value: number;
}

export const money = (euros: number) => `${(euros / 1e6).toLocaleString(locale(), { maximumFractionDigits: 1 })} M€`;

export function useFantasy(leagueId: string | undefined, round: number, live: boolean) {
  const { session } = useSession();
  return useRemote(
    session && leagueId && round ? `fantasy:${session.id}:${leagueId}:${round}` : undefined,
    () => rpc<FantasyState>('botin_fantasy', { p_token: session!.token, p_league: leagueId, p_round: round }),
    live ? 20_000 : 60_000,
  );
}

/** El premio diario y los escudos de la liga. */
export function useExtras(leagueId: string | undefined) {
  const { session } = useSession();
  return useRemote(
    session && leagueId ? `extras:${session.id}:${leagueId}` : undefined,
    async () => {
      const raw = await rpc<Extras>('botin_extras', { p_token: session!.token, p_league: leagueId });
      return { ...raw, shields: raw.shields.map((s) => ({ ...s, mine: s.owner === session!.id })) };
    },
    60_000,
  );
}

/** Todos los jugadores de una competición, con su puesto. */
export const usePlayerList = (competition = 'esp.1') =>
  useRemote(`players:${competition}`, () => rpc<FPlayer[]>('botin_players', { p_competition: competition }), 10 * 60_000);

/** Empareja un jugador del servidor con su ficha de Wikipedia para encontrar el retrato. */
export function useArt() {
  const { players } = usePlayers();
  return useCallback(
    (p: { id: string; name: string; team: string; number?: number | null; idol?: number }): PortraitPlayer => {
      // Leyendas e ídolos retirados no están en ninguna plantilla: van con su propio identificador
      if (p.id.startsWith('leg:') || p.id.startsWith('ido:')) return { id: p.id, name: p.name, team: p.team, idol: p.idol };
      const found = matchByName(players.filter((x) => x.team === p.team), p.name);
      const espn = personId(p.id);
      return { id: found?.id ?? `espn:${espn}`, espn, name: p.name, team: p.team, no: p.number ?? undefined, idol: p.idol };
    },
    [players],
  );
}

/** Reparte los titulares en los huecos del dibujo según su puesto. */
export function placeLineup(
  formation: FormationName, ids: string[], positionOf: (id: string) => Role | undefined,
): Record<string, string> {
  const placed: Record<string, string> = {};
  const left = [...ids];
  for (const slot of FORMATIONS[formation]) {
    const i = left.findIndex((id) => positionOf(id) === slot.role);
    if (i >= 0) placed[slot.id] = left.splice(i, 1)[0];
  }
  return placed;
}

/** Al cambiar de dibujo se queda quien siga teniendo hueco. */
export function fitFormation(
  formation: FormationName, lineup: SavedLineup, positionOf: (id: string) => Role | undefined,
): SavedLineup {
  const players = Object.values(placeLineup(formation, lineup.players, positionOf));
  return { formation, players, captain: lineup.captain && players.includes(lineup.captain) ? lineup.captain : null };
}

/** Primer partido de la jornada, sin contar aplazados. Igual que en el servidor. */
export function roundStart(fixtures: Fixture[], round: number, whole = false): number | undefined {
  const times = fixtures.filter((f) => f.round === round).map((f) => kickoffOf(f).getTime()).sort((a, b) => a - b);
  // En la Superliga la semana entera empieza con su primer partido
  if (whole) return times[0];
  const mid = times[Math.floor((times.length - 1) / 2)];
  return times.find((t) => t >= mid - 4 * 86_400_000);
}

/** Contra quién juega un equipo a partir de una jornada. */
export function nextRival(fixtures: Fixture[], team: string, round: number): string | undefined {
  const next = fixtures
    .filter((f) => f.round >= round && (f.home === team || f.away === team))
    .sort((a, b) => a.round - b.round)[0];
  return next && (next.home === team ? next.away : next.home);
}

export const average = (p: { points: number; played: number }) => (p.played ? Math.round((p.points / p.played) * 10) / 10 : 0);

/** "2 d 05:12:09" */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  const days = Math.floor(s / 86_400);
  return `${days ? `${days} d ` : ''}${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

/** El mejor once posible por valor, sin sancionados si hay otro. */
export function autoLineup(formation: FormationName, squad: FPlayer[]): SavedLineup {
  const best = [...squad].sort((a, b) => Number(a.suspended) - Number(b.suspended) || b.value - a.value);
  const position = new Map(squad.map((p) => [p.id, p.position]));
  const players = Object.values(placeLineup(formation, best.map((p) => p.id), (id) => position.get(id)));
  return { formation, players, captain: best.find((p) => players.includes(p.id))?.id ?? null };
}
