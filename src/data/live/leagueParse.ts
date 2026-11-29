/* Lectura de lo que manda ESPN para las ligas que no son LaLiga: equipos, tabla, goleadores y plantillas. */
import { m } from '../../i18n';
import type { Role } from '../formations';
import type { Team } from '../teams';
import { parseScoreboard, type LiveMatch, type TeamId } from './espn';

/** Los equipos de otras ligas llevan la liga delante: no se mezclan con los de LaLiga. */
export const teamKey = (code: string, espnId: string) => `${code}:${espnId}`;
export const teamIdOf = (code: string): TeamId => (team) => (team?.id ? teamKey(code, team.id) : undefined);

export interface LeagueMatch extends LiveMatch {
  venue?: string;
}

export interface Zone {
  color: string;
  label: string;
}

export interface LeagueRow {
  team: string;
  played: number;
  diff: number;
  points: number;
  zone?: Zone;
}

export interface LeagueScorer {
  /** Número de ESPN */
  id: string;
  name: string;
  team: string;
  goals: number;
}

export interface SquadPlayer {
  id: string;
  name: string;
  role: Role;
  no?: number;
}

const ZONES: Record<string, string> = {
  'Champions League': m('Champions'),
  'Champions League qualifying': m('Previa de Champions'),
  'Europa League': m('Europa'),
  'Europa League qualifying': m('Previa de Europa'),
  'Conference League qualifying': m('Previa de Conference'),
  Relegation: m('Descenso'),
  Relegated: m('Descenso'),
  'Relegation playoff': m('Promoción de descenso'),
};

const hex = (color: string | undefined, fallback: string) => {
  const clean = (color ?? '').replace(/#/g, '');
  return /^[0-9a-f]{6}$/i.test(clean) ? `#${clean}` : fallback;
};

interface RawTeamInfo {
  id?: string;
  displayName?: string;
  shortDisplayName?: string;
  abbreviation?: string;
  color?: string;
  alternateColor?: string;
  logo?: string;
}

interface RawBoard {
  events?: { competitions?: { venue?: { fullName?: string }; competitors?: { team?: RawTeamInfo }[] }[]; id?: string }[];
}

/** Partidos de una consulta y los equipos que salen en ella. */
export function parseBoard(data: unknown, code: string): { teams: Team[]; matches: LeagueMatch[] } {
  const events = (data as RawBoard)?.events ?? [];
  const teams = new Map<string, Team>();
  const venues = new Map<string, string>();
  for (const e of events) {
    const competition = e.competitions?.[0];
    if (e.id && competition?.venue?.fullName) venues.set(e.id, competition.venue.fullName);
    for (const { team } of competition?.competitors ?? []) {
      if (!team?.id || !team.displayName) continue;
      const id = teamKey(code, team.id);
      const long = team.displayName;
      const name = long.length > 14 ? (team.shortDisplayName ?? long) : long;
      teams.set(id, {
        id,
        source: long,
        wiki: '',
        name,
        code: team.abbreviation ?? name.slice(0, 3).toUpperCase(),
        colors: [hex(team.color, '#334155'), hex(team.alternateColor, '#64748b')],
        aliases: [],
        logo: team.logo,
      });
    }
  }
  return {
    teams: [...teams.values()],
    matches: parseScoreboard(data, teamIdOf(code)).map((match) => ({ ...match, venue: venues.get(match.id) })),
  };
}

interface RawStandings {
  children?: {
    standings?: {
      entries?: {
        team?: { id?: string };
        note?: { color?: string; description?: string };
        stats?: { name: string; value?: number }[];
      }[];
    };
  }[];
}

export function parseStandings(data: unknown, code: string): LeagueRow[] {
  const entries = (data as RawStandings)?.children?.[0]?.standings?.entries ?? [];
  return entries
    .flatMap((entry) => {
      if (!entry.team?.id) return [];
      const stat = (name: string) => entry.stats?.find((s) => s.name === name)?.value ?? 0;
      const note = entry.note?.description;
      return [{
        rank: stat('rank'),
        team: teamKey(code, entry.team.id),
        played: stat('gamesPlayed'),
        diff: stat('pointDifferential'),
        points: stat('points'),
        zone: note ? { color: hex(entry.note?.color, '#64748b'), label: ZONES[note] ?? note } : undefined,
      }];
    })
    .sort((a, b) => a.rank - b.rank)
    .map(({ rank: _, ...row }) => row);
}

interface RawLeaders {
  stats?: { name?: string; leaders?: { value?: number; athlete?: { id?: string; displayName?: string; team?: { id?: string } } }[] }[];
}

export function parseLeaders(data: unknown, code: string): LeagueScorer[] {
  const goals = (data as RawLeaders)?.stats?.find((s) => s.name === 'goalsLeaders');
  return (goals?.leaders ?? [])
    .flatMap(({ value, athlete }) =>
      athlete?.id && athlete.displayName && athlete.team?.id && value
        ? [{ id: athlete.id, name: athlete.displayName, team: teamKey(code, athlete.team.id), goals: value }]
        : [],
    )
    .slice(0, 20);
}

const ROLES: Record<string, Role> = { G: 'POR', D: 'DEF', M: 'MED', F: 'DEL' };

export function parseRoster(data: unknown): SquadPlayer[] {
  const athletes = (data as { athletes?: { id?: string; displayName?: string; jersey?: string; position?: { abbreviation?: string } }[] })?.athletes ?? [];
  return athletes.flatMap((a) =>
    a.id && a.displayName
      ? [{ id: a.id, name: a.displayName, role: ROLES[a.position?.abbreviation ?? ''] ?? 'MED', no: Number(a.jersey) || undefined }]
      : [],
  );
}

/** Lunes (en hora de Madrid) de la semana en la que se juega. ESPN no numera las jornadas. */
export function weekOf(iso: string): string {
  const day = new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}
