/*
 * Directo desde el marcador público de ESPN. No pide clave, pero tampoco está
 * documentado: si cambia, la app sigue funcionando con Wikipedia.
 */
import type { Role } from '../formations';
import { teamIdByName } from '../teams';
import type { PlayerEvent, Score } from './parse';

export const ESPN_SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';

/** Cómo se reconoce un equipo de ESPN: en LaLiga, por el nombre (los ids propios de la app). */
export type TeamId = (team: { id?: string; displayName?: string } | undefined) => string | undefined;
const byName: TeamId = (team) => teamIdByName(team?.displayName ?? '');

export type MatchState = 'pre' | 'in' | 'post';
export type EventKind = 'gol' | 'penalti' | 'propia' | 'amarilla' | 'roja';

export interface LiveEvent {
  kind: EventKind;
  minute: string;
  /** Equipo al que se apunta (en un gol en propia, el beneficiado) */
  team: string;
  player: string;
}

export interface LiveMatch {
  id: string;
  home: string;
  away: string;
  kickoff: string;
  /** ESPN aún no ha fijado la hora */
  tbc?: boolean;
  state: MatchState;
  /** Verdadero solo si el partido ha terminado (no aplazado ni suspendido) */
  completed: boolean;
  score?: Score;
  /** "67'", "Descanso"... */
  minute: string;
  events: LiveEvent[];
}

interface RawTeam {
  homeAway?: string;
  score?: string;
  team?: { id?: string; displayName?: string };
}

interface RawDetail {
  type?: { text?: string };
  clock?: { displayValue?: string };
  team?: { id?: string };
  athletesInvolved?: { displayName?: string }[];
  scoringPlay?: boolean;
  ownGoal?: boolean;
  penaltyKick?: boolean;
  redCard?: boolean;
  yellowCard?: boolean;
  shootout?: boolean;
}

interface RawEvent {
  id: string;
  date: string;
  status?: { displayClock?: string; type?: { name?: string; state?: string; completed?: boolean } };
  competitions?: { timeValid?: boolean; competitors?: RawTeam[]; details?: RawDetail[] }[];
}

const kindOf = (d: RawDetail): EventKind | undefined => {
  if (d.shootout) return undefined;
  if (d.scoringPlay) return d.ownGoal ? 'propia' : d.penaltyKick ? 'penalti' : 'gol';
  if (d.redCard) return 'roja';
  return d.yellowCard ? 'amarilla' : undefined;
};

const iso = (date: string) => new Date(date).toISOString();

export function parseScoreboard(data: unknown, idOf: TeamId = byName): LiveMatch[] {
  const events = (data as { events?: RawEvent[] })?.events;
  if (!Array.isArray(events)) return [];

  return events.flatMap((e) => {
    const competition = e.competitions?.[0];
    const side = (which: string) => competition?.competitors?.find((c) => c.homeAway === which);
    const [h, a] = [side('home'), side('away')];
    const home = idOf(h?.team);
    const away = idOf(a?.team);
    if (!home || !away) return [];

    const state = (e.status?.type?.state ?? 'pre') as MatchState;
    const byEspnId: Record<string, string> = { [h!.team!.id!]: home, [a!.team!.id!]: away };

    return [{
      id: e.id,
      home,
      away,
      kickoff: iso(e.date),
      tbc: competition?.timeValid === false || undefined,
      state,
      completed: state === 'post' && !!e.status?.type?.completed,
      score: state === 'pre' ? undefined : ([Number(h!.score ?? 0), Number(a!.score ?? 0)] as Score),
      minute: e.status?.type?.name === 'STATUS_HALFTIME' ? 'Descanso' : (e.status?.displayClock ?? ''),
      events: (competition?.details ?? []).flatMap((d) => {
        const kind = kindOf(d);
        const team = byEspnId[d.team?.id ?? ''];
        const player = d.athletesInvolved?.[0]?.displayName;
        return kind && team && player ? [{ kind, team, player, minute: d.clock?.displayValue ?? '' }] : [];
      }),
    }];
  });
}

/** Las incidencias en directo, en el formato que usa el fantasy. */
export function toPlayerEvents(match: LiveMatch): PlayerEvent[] {
  return match.events.map((e) => {
    // El gol en propia es de un jugador del rival del equipo que lo suma
    const team = e.kind === 'propia' ? (e.team === match.home ? match.away : match.home) : e.team;
    return {
      label: e.player,
      team,
      goals: e.kind === 'gol' || e.kind === 'penalti' ? 1 : 0,
      ownGoals: e.kind === 'propia' ? 1 : 0,
      yellow: e.kind === 'amarilla' ? 1 : 0,
      red: e.kind === 'roja' ? 1 : 0,
    };
  });
}

/** Devuelve los partidos a los que les acaba de subir el marcador. */
export function newGoals(
  before: Record<string, LiveMatch>, after: Record<string, LiveMatch>,
): string[] {
  const total = (m?: LiveMatch) => (m?.score ? m.score[0] + m.score[1] : 0);
  return Object.keys(after).filter((key) => {
    const previous = before[key];
    return !!previous && after[key].state === 'in' && total(after[key]) > total(previous);
  });
}

export const matchKey = (m: { home: string; away: string; key?: string }) => m.key ?? `${m.home}-${m.away}`;

/* ---------------------------------------------------------------- Detalle de un partido */

export interface LineupPlayer {
  /** Identificador de ESPN */
  id: string;
  name: string;
  number?: number;
  /** Abreviatura de posición de ESPN: G, CD-L, AM-R... */
  position: string;
  role: Role;
  starter: boolean;
  subbedIn: boolean;
  subbedOut: boolean;
  goals: number;
  assists: number;
  yellow: number;
  red: number;
}

export interface Lineup {
  team: string;
  formation: string;
  players: LineupPlayer[];
}

export interface TeamStat {
  label: string;
  home: number;
  away: number;
  suffix?: string;
}

export interface Summary {
  lineups: Lineup[];
  stats: TeamStat[];
  /** El acta tal cual, para calcular los puntos */
  raw?: unknown;
}

const STATS: [string, string, string?][] = [
  ['possessionPct', 'Posesión', '%'],
  ['totalShots', 'Tiros'],
  ['shotsOnTarget', 'A puerta'],
  ['wonCorners', 'Córners'],
  ['foulsCommitted', 'Faltas'],
  ['offsides', 'Fueras de juego'],
  ['saves', 'Paradas'],
  ['yellowCards', 'Amarillas'],
  ['redCards', 'Rojas'],
];

/** Profundidad en el campo (0 portero ... 5 delantero) y lado (0 izquierda ... 4 derecha). */
export function placeOf(position: string): { depth: number; side: number } {
  const [base, suffix] = position.toUpperCase().split('-');
  const depth = base === 'G' || base === 'GK' ? 0
    : /^(CD|D|LB|RB|SW|LWB|RWB)$/.test(base) ? 1
      : base === 'DM' ? 2
        : base === 'AM' ? 4
          : /^(F|CF|ST|LF|RF)$/.test(base) ? 5
            : 3;
  const side = /^L(B|M|W|WB|F)$/.test(base) ? 0 : /^R(B|M|W|WB|F)$/.test(base) ? 4 : suffix === 'L' ? 1 : suffix === 'R' ? 3 : 2;
  return { depth, side };
}

const roleOf = (position: string): Role => {
  const { depth } = placeOf(position);
  return depth === 0 ? 'POR' : depth === 1 ? 'DEF' : depth === 5 ? 'DEL' : 'MED';
};

/** Coloca a los once sobre el campo según el dibujo ("4-2-3-1"). */
export function layoutLineup(lineup: Lineup): { player: LineupPlayer; x: number; y: number }[] {
  const starters = lineup.players.filter((p) => p.starter);
  const keeper = starters.find((p) => placeOf(p.position).depth === 0) ?? starters[0];
  if (!keeper) return [];
  const rest = starters
    .filter((p) => p !== keeper)
    .sort((a, b) => placeOf(a.position).depth - placeOf(b.position).depth);

  let lines = lineup.formation.split('-').map(Number).filter((n) => n > 0);
  if (lines.reduce((a, n) => a + n, 0) !== rest.length) lines = [4, 3, 3];

  const out = [{ player: keeper, x: 50, y: 88 }];
  let from = 0;
  lines.forEach((count, i) => {
    const row = rest.slice(from, from + count).sort((a, b) => placeOf(a.position).side - placeOf(b.position).side);
    from += count;
    const y = lines.length === 1 ? 45 : 70 - (i * 55) / (lines.length - 1);
    row.forEach((player, n) => out.push({ player, x: ((n + 0.5) / row.length) * 100, y }));
  });
  return out;
}

interface RawRosterEntry {
  starter?: boolean;
  jersey?: string;
  subbedIn?: boolean | { didSub?: boolean };
  subbedOut?: boolean | { didSub?: boolean };
  athlete?: { id?: string; displayName?: string };
  position?: { abbreviation?: string };
  stats?: { name: string; value: number }[];
}

export function parseSummary(data: unknown, idOf: TeamId = byName): Summary {
  const raw = data as {
    rosters?: { homeAway?: string; formation?: string; team?: { id?: string; displayName?: string }; roster?: RawRosterEntry[] }[];
    boxscore?: { teams?: { team?: { displayName?: string }; homeAway?: string; statistics?: { name: string; displayValue: string }[] }[] };
  };

  const lineups = (raw?.rosters ?? []).flatMap((r) => {
    const team = idOf(r.team);
    if (!team || !r.roster?.length) return [];
    return [{
      team,
      formation: r.formation ?? '',
      players: r.roster.map((p) => {
        const stat = (name: string) => p.stats?.find((s) => s.name === name)?.value ?? 0;
        const flag = (v: RawRosterEntry['subbedIn']) => (typeof v === 'object' ? !!v?.didSub : !!v);
        const position = p.position?.abbreviation ?? '';
        return {
          id: p.athlete?.id ?? '',
          name: p.athlete?.displayName ?? '',
          number: Number(p.jersey) || undefined,
          position,
          role: roleOf(position),
          starter: !!p.starter,
          subbedIn: flag(p.subbedIn),
          subbedOut: flag(p.subbedOut),
          goals: stat('totalGoals'),
          assists: stat('goalAssists'),
          yellow: stat('yellowCards'),
          red: stat('redCards'),
        };
      }),
    }];
  });

  // ESPN manda primero al local
  const [home, away] = raw?.boxscore?.teams ?? [];
  const value = (team: typeof home, name: string) => {
    const found = team?.statistics?.find((s) => s.name === name);
    return found ? Number.parseFloat(found.displayValue) : undefined;
  };
  const stats = STATS.flatMap(([name, label, suffix]) => {
    const h = value(home, name);
    const a = value(away, name);
    return h === undefined || a === undefined ? [] : [{ label, home: h, away: a, suffix }];
  });

  return { lineups, stats };
}

async function get(path: string, code = 'esp.1'): Promise<unknown> {
  const response = await fetch(`${ESPN_SITE}/${code}/${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`ESPN respondió ${response.status}`);
  return response.json();
}

const compact = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

export const fetchDay = async (day: Date) => parseScoreboard(await get(`scoreboard?dates=${compact(day)}`));
/** Un mes completo (la fuente no admite rangos de fechas). */
export const fetchMonth = async (day: Date) => parseScoreboard(await get(`scoreboard?dates=${compact(day).slice(0, 6)}`));
export async function fetchSummary(id: string, code = 'esp.1', idOf: TeamId = byName): Promise<Summary> {
  const raw = await get(`summary?event=${encodeURIComponent(id)}`, code);
  return { ...parseSummary(raw, idOf), raw };
}
