/*
 * Los jugadores de los minijuegos que no vienen del servidor: las plantillas de
 * las otras seis ligas (una foto del día) y las leyendas (datos de la Wikipedia).
 * Se descargan solo cuando se piden.
 */
import type { FPlayer } from '../lib/fantasy';
import type { Promo } from './promo';
import type { Role } from './formations';
import { registerTeams, teamById, teamIdByName, type Team } from './teams';

export interface Legend {
  /** Artículo de la Wikipedia de donde sale todo */
  source: string;
  born?: string;
  leagueGoals: number;
  caps: number;
  nationalGoals: number;
  worldCups: number;
  champions: number;
  ballonDor: number;
  /** Clubes en los que jugó, sin filiales, de más a menos partidos */
  clubs: string[];
}

export interface GamePlayer extends FPlayer {
  /** Todos los clubes que cuentan en la cuadrícula; si no hay, solo `team` */
  clubs?: string[];
  legend?: Legend;
  /** Carta de «Ídolo» del draft, con su media (ver data/idols.ts) */
  idol?: number;
  /** Carta de una promo del draft: su identificador es el del jugador con un prefijo (ver logic/promo.ts) */
  promo?: Promo;
  /** La media de las promos de lista fija; la de Navidad se calcula (ver data/promo.ts) */
  promoOvr?: number;
}

/** Ídolos que por lo que ganaron son leyenda, tengan la edad que tengan. Guardan su identificador para no tocar las colecciones. */
export const ELDERS = new Set(
  ['nedved', 'batistuta', 'riquelme', 'busquets', 'alves', 'terry', 'hugosanchez', 'lineker', 'sneijder', 'ballack', 'makelele', 'fabregas', 'zola', 'redondo', 'deco', 'stam', 'gattuso', 'inzaghi', 'voller', 'dimaria', 'larsson', 'kluivert', 'lucio', 'suker'].map((id) => `ido:${id}`),
);

export const isLegend = (id: string) => id.startsWith('leg:') || ELDERS.has(id);
/** Carta de leyenda en el draft: la que allí baja a ídolo ya no la lleva */
export const isTopCard = (p: { id: string; idol?: number }) => isLegend(p.id) && !p.idol;
export const legendGoals = (l: Legend) => l.leagueGoals + l.nationalGoals;
export const legendTitles = (l: Legend) => l.worldCups + l.champions + l.ballonDor;

const base = { number: null, value: 0, points: 0, assists: 0, minutes: 0, suspended: false, active: true };

const team = (id: string, name: string, code: string, colors: [string, string], logo?: string): Team =>
  ({ id, name, code, colors, logo, source: name, wiki: '', aliases: [] });

export async function loadLegends(): Promise<{ players: GamePlayer[]; generated: string }> {
  return history((await import('./legends.json')).default, 'leg');
}

/** Los ídolos retirados del draft. Mejor después de las plantillas: así sus clubes son los de la app. */
export async function loadIdols(): Promise<{ players: GamePlayer[]; generated: string }> {
  return history((await import('./idols.json')).default, 'ido');
}

interface History {
  generated: string;
  clubs: object;
  players: { id: string; name: string; source: string; nation: string; position: string; born?: string | null; clubs: object[]; leagueGoals: number; caps: number; nationalGoals: number; worldCups: number; champions: number; ballonDor: number }[];
}

/** Fichas de carrera entera (leyendas e ídolos) convertidas en jugadores */
function history(data: History, prefix: 'leg' | 'ido'): { players: GamePlayer[]; generated: string } {
  const clubs = data.clubs as Record<string, { name: string; wiki: string; logo?: string; color?: string }>;

  // Los de LaLiga usan el identificador de la app, y así tienen su escudo de siempre
  const ids = new Map<string, string>();
  const extra: Team[] = [];
  for (const [key, club] of Object.entries(clubs)) {
    const known = teamIdByName(club.name) ?? teamIdByName(club.wiki);
    ids.set(key, known ?? `club:${key}`);
    if (!known) {
      const color = /^[0-9a-f]{6}$/i.test(club.color ?? '') ? `#${club.color}` : '#334155';
      extra.push(team(`club:${key}`, club.name, club.name.slice(0, 3).toUpperCase(), [color, '#64748b'], club.logo));
    }
  }
  registerTeams(extra);

  /** Sin escudo no sirve de pista ni de columna */
  const shown = (id: string) => !id.startsWith('club:') || !!teamById(id).logo;

  const players = data.players.map((p): GamePlayer => {
    const played = (p.clubs as { id?: string; apps: number }[]).filter((c) => !!c.id);
    const apps = new Map<string, number>();
    for (const c of played) apps.set(ids.get(c.id!)!, (apps.get(ids.get(c.id!)!) ?? 0) + c.apps);
    const list = [...apps.keys()].sort((a, b) => apps.get(b)! - apps.get(a)!);
    // El club de la carta: donde más jugó, entre los que tienen escudo
    const crests = list.filter(shown);
    const main = crests[0] ?? list[0];
    return {
      ...base,
      id: `${prefix}:${p.id}`,
      team: main,
      name: p.name,
      position: p.position as Role,
      played: played.reduce((a, c) => a + c.apps, 0),
      goals: p.leagueGoals + p.nationalGoals,
      nation: p.nation,
      clubs: crests,
      legend: { ...p, born: p.born ?? undefined, clubs: crests },
    };
  });
  return { players, generated: data.generated };
}

type SquadRow = [string, string, string, string, number | null, string | null, number, number, string | null];

const SQUADS: Record<string, () => Promise<{ default: unknown }>> = {
  'eng.1': () => import('./ligas/eng.1.json'),
  'ita.1': () => import('./ligas/ita.1.json'),
  'ger.1': () => import('./ligas/ger.1.json'),
  'fra.1': () => import('./ligas/fra.1.json'),
  'tur.1': () => import('./ligas/tur.1.json'),
  'ksa.1': () => import('./ligas/ksa.1.json'),
};

export const OTHER_LEAGUES = Object.keys(SQUADS);

export async function loadSquads(code: string): Promise<{ players: GamePlayer[]; generated: string }> {
  const data = (await SQUADS[code]()).default as {
    generated: string;
    teams: { id: string; name: string; code: string; colors: string[]; logo?: string }[];
    players: SquadRow[];
  };
  registerTeams(data.teams.map((x) => team(x.id, x.name, x.code, [x.colors[0], x.colors[1]], x.logo)));
  return {
    generated: data.generated,
    players: data.players.map(([id, name, club, position, number, nation, played, goals]): GamePlayer => ({
      ...base, id, team: club, name, position: position as Role, number, nation, played, goals,
    })),
  };
}

/** De qué grupo es: su liga, o las leyendas. */
export const groupOf = (p: GamePlayer) => (isTopCard(p) ? 'leyendas' : p.team.includes(':') ? p.team.split(':')[0] : 'esp.1');

/** Lo conocido que es dentro de su grupo: el valor si lo hay; si no, goles y partidos. */
export const fame = (p: GamePlayer) => (p.legend ? legendTitles(p.legend) * 100 + p.goals : p.value || p.goals * 3 + p.played);

/**
 * Los más destacados repartidos por igual entre los grupos: si no, al mezclar
 * ligas saldrían solo los de la que tiene valor de mercado.
 */
export function famous(players: GamePlayer[], total: number): GamePlayer[] {
  const groups = new Map<string, GamePlayer[]>();
  for (const p of players) {
    const group = groupOf(p);
    groups.set(group, [...(groups.get(group) ?? []), p]);
  }
  const each = Math.ceil(total / Math.max(1, groups.size));
  return [...groups.values()].flatMap((list) => [...list].sort((a, b) => fame(b) - fame(a)).slice(0, each));
}

/** Un once de la historia, copiado de la Wikipedia (`npm run onces`). */
export interface HistoricXI {
  id: string;
  /** Identificador de equipo registrado, para su escudo y la camiseta dibujada */
  team: string;
  name: string;
  /** En inglés, si es una selección */
  nation?: string;
  year: number;
  /** El más usado de toda una temporada, no el de un partido */
  season: boolean;
  players: { player: GamePlayer; x: number; y: number }[];
}

const lineOf = (place: string) =>
  place === 'GK' ? 89
  : ['RB', 'CB', 'LB', 'SW', 'RWB', 'LWB'].includes(place) ? 70
  : place === 'DM' ? 56
  : ['CM', 'RM', 'LM'].includes(place) ? 45
  : place === 'AM' || place === 'SS' ? 33
  : 15;

const roleOf = (place: string): Role => {
  const y = lineOf(place);
  return y === 89 ? 'POR' : y === 70 ? 'DEF' : y > 33 || place === 'AM' ? 'MED' : 'DEL';
};

const sideOf = (place: string) => (place.startsWith('L') ? 0 : place.startsWith('R') ? 2 : 1);

export async function loadHistoric(): Promise<HistoricXI[]> {
  const { default: data } = await import('./onces.json');
  const list = data.teams as {
    id: string; name?: string; nation?: string; year: number; season?: boolean; logo?: string; colors: string[];
    players: { name: string; place: string; number: number; legend?: string }[];
  }[];
  const named = (x: { name?: string; nation?: string }) => x.name ?? x.nation!;
  registerTeams(list.map((x) => team(`xi:${x.id}`, named(x), named(x).slice(0, 3).toUpperCase(), [x.colors[0], x.colors[1]], x.logo)));
  return list.map((x) => ({
    id: x.id,
    team: `xi:${x.id}`,
    name: named(x),
    nation: x.nation,
    year: x.year,
    season: !!x.season,
    players: x.players.map((p) => {
      const y = lineOf(p.place);
      // De izquierda a derecha dentro de su línea
      const row = x.players.filter((o) => lineOf(o.place) === y).sort((a, b) => sideOf(a.place) - sideOf(b.place));
      return {
        x: ((row.indexOf(p) + 0.5) / row.length) * 100,
        y,
        player: {
          ...base,
          // El mismo jugador tiene el mismo identificador en todos los onces
          id: p.legend ? `leg:${p.legend}` : `xi:${p.name.toLowerCase().replace(/\s+/g, '-')}`,
          team: `xi:${x.id}`,
          name: p.name,
          position: roleOf(p.place),
          number: p.number,
          nation: null,
          played: 0,
          goals: 0,
          active: false,
        },
      };
    }),
  }));
}
