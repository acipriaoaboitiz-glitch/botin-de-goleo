/*
 * La plantilla de cartas: cómo le sienta cada hueco a un jugador, la química y el nivel (los mismos en
 * el draft y en «Mi equipo») y las cuentas de tu equipo: el mejor once, cambiar de dibujo y mover cartas.
 * En «Mi equipo» solo se guarda qué carta va en cada hueco; nunca juegan dos versiones de la misma persona.
 */
import { DRAFT_SHAPES, type DraftShape, type Role, type Slot, type Spot } from '../data/formations';
import { groupOf, isTopCard, type GamePlayer } from '../data/pools';
import { chemistry, type Mate } from './chemistry';
import { fitOf, positionsOf, type Fit } from './positions';
import { BENCH, RESERVE } from './draft';
import { squadLevel } from './tiers';

export const benchKey = (i: number) => `bench-${i}`;
export const reserveKey = (i: number) => `reserve-${i}`;
export const BENCH_KEYS = BENCH.map((_, i) => benchKey(i));
export const RESERVE_KEYS = Array.from({ length: RESERVE }, (_, i) => reserveKey(i));
const OFF_PITCH = [...BENCH_KEYS, ...RESERVE_KEYS];

/** Cómo le sienta un hueco a un jugador */
export const fitIn = (p: GamePlayer, slot: Slot): Fit => fitOf(positionsOf(p), slot.spot!);

/** Lo que cuenta de un jugador para la química: su club, su país y su liga; las leyendas y los ídolos, con cualquiera */
export const mate = (p: GamePlayer): Mate => ({ id: p.id, nation: p.nation, league: groupOf(p) === 'club' ? p.id : groupOf(p), club: p.team, wild: isTopCard(p) || !!p.idol });
/** El once de la química: en cada hueco, quién juega y cómo le sienta */
export const lineup = (xi: Record<string, GamePlayer>, slots: Slot[]): Record<string, Mate> =>
  Object.fromEntries(slots.flatMap((s) => (xi[s.id] ? [[s.id, { ...mate(xi[s.id]), fit: fitIn(xi[s.id], s) }]] : [])));
export const chemistryOf = (xi: Record<string, GamePlayer>, slots: Slot[]) => chemistry(slots, lineup(xi, slots));

/** Nivel de una plantilla: los titulares cuentan entero (el capitán doble) y los suplentes que se le pasen (el banquillo), a medias. */
export const levelOfSquad = (xi: Record<string, GamePlayer>, slots: Slot[], lead: string | undefined, subs: GamePlayer[], rating: (p: GamePlayer) => number) =>
  squadLevel([
    ...slots.filter((s) => xi[s.id]).map((s) => ({ rating: rating(xi[s.id]), weight: s.id === lead ? 2 : 1 })),
    ...subs.map((p) => ({ rating: rating(p), weight: 0.5 })),
  ]);

/* ------------------------------------------------------------------ Mi equipo */

/** Qué carta hay en cada hueco: los del dibujo, el banquillo y la reserva */
export type Seats = Record<string, string>;

export interface MyTeam {
  shape: DraftShape;
  at: Seats;
}

/** Dos cartas de la misma persona (la de ahora y la de ídolo, por ejemplo) */
export const personOf = (p: { name: string; nation: string | null }) => `${p.name}|${p.nation ?? ''}`;

export const keysOf = (shape: DraftShape) => [...DRAFT_SHAPES[shape].map((s) => s.id), ...OFF_PITCH];

/** Los filtros al elegir carta: vacío es «todo» */
export interface Filters {
  /** Un puesto concreto (el que juega de verdad) o una línea entera */
  position: Spot | Role | '';
  /** Código de liga, o 'leyendas' o 'idolos' */
  league: string;
  nation: string;
}

export const NO_FILTERS: Filters = { position: '', league: '', nation: '' };

export function passes(p: GamePlayer, { position, league, nation }: Filters): boolean {
  if (position === 'DEF' || position === 'MED' || position === 'DEL') {
    if (p.position !== position) return false;
  } else if (position && fitOf(positionsOf(p), position) !== 'green') return false;
  if (league && (league === 'idolos' ? !p.idol : groupOf(p) !== league)) return false;
  return !nation || p.nation === nation;
}

/** Quién está de verdad en cada hueco: cartas que aún tienes y que siguen en la app, sin repetir persona */
export function resolve(team: MyTeam, cards: Map<string, GamePlayer>): Record<string, GamePlayer> {
  const seen = new Set<string>();
  const out: Record<string, GamePlayer> = {};
  for (const key of keysOf(team.shape)) {
    const p = cards.get(team.at[key]);
    if (!p || seen.has(personOf(p))) continue;
    seen.add(personOf(p));
    out[key] = p;
  }
  return out;
}

/** Lo que resta jugar fuera de sitio al elegir quién va dónde */
const COST: Record<Fit, number> = { green: 0, orange: 5, red: 25 };

/**
 * Reparte jugadores por el campo: primero las parejas que más valen (la media menos lo que estorba
 * el puesto). La portería es de los porteros; solo si `all` obliga a sentar a todos se rellena con lo que quede.
 */
export function assign(players: GamePlayer[], slots: Slot[], rating: (p: GamePlayer) => number, all = false): Record<string, GamePlayer> {
  const xi: Record<string, GamePlayer> = {};
  const used = new Set<string>();
  const pairs = slots
    .flatMap((slot) => players.map((p) => ({ slot, p, value: rating(p) - COST[fitIn(p, slot)] })))
    .sort((a, b) => b.value - a.value);
  const seat = ({ slot, p }: (typeof pairs)[number]) => {
    if (xi[slot.id] || used.has(personOf(p))) return;
    xi[slot.id] = p;
    used.add(personOf(p));
  };
  pairs.filter(({ slot, p }) => (slot.role === 'POR') === (p.position === 'POR')).forEach(seat);
  if (all) pairs.forEach(seat);
  return xi;
}

const idsOf = (list: Record<string, GamePlayer>): Seats => Object.fromEntries(Object.entries(list).map(([key, p]) => [key, p.id]));

/** El mejor equipo con tus cartas: el once por puestos, un suplente de cada línea y las mejores de reserva */
export function bestTeam(owned: GamePlayer[], shape: DraftShape, rating: (p: GamePlayer) => number): MyTeam {
  const team = assign(owned, DRAFT_SHAPES[shape], rating);
  const used = new Set(Object.values(team).map(personOf));
  const left = [...owned].sort((a, b) => rating(b) - rating(a));
  const take = (key: string, ok: (p: GamePlayer) => boolean) => {
    const p = left.find((x) => !used.has(personOf(x)) && ok(x));
    if (!p) return;
    team[key] = p;
    used.add(personOf(p));
  };
  BENCH.forEach((role, i) => take(benchKey(i), (p) => p.position === role));
  // Si de alguna línea no hay, entra quien sea: antes en el banquillo que en la reserva
  BENCH_KEYS.forEach((key) => team[key] || take(key, () => true));
  RESERVE_KEYS.forEach((key) => take(key, () => true));
  return { shape, at: idsOf(team) };
}

/** Al cambiar de dibujo, los mismos once se recolocan donde mejor les va; los suplentes no se mueven */
export function reshape(team: MyTeam, shape: DraftShape, cards: Map<string, GamePlayer>, rating: (p: GamePlayer) => number): MyTeam {
  const now = resolve(team, cards);
  const eleven = DRAFT_SHAPES[team.shape].flatMap((s) => (now[s.id] ? [now[s.id]] : []));
  const bench = Object.fromEntries(OFF_PITCH.flatMap((key) => (now[key] ? [[key, now[key].id]] : [])));
  return { shape, at: { ...bench, ...idsOf(assign(eleven, DRAFT_SHAPES[shape], rating, true)) } };
}

/** Mete una carta en un hueco. Si esa persona ya estaba en otro, se cambian el sitio; si no, quien había sale */
export function place(team: MyTeam, key: string, player: GamePlayer, cards: Map<string, GamePlayer>): MyTeam {
  const now = resolve(team, cards);
  const from = Object.keys(now).find((k) => personOf(now[k]) === personOf(player));
  const at = { ...team.at };
  if (from && from !== key) {
    if (now[key]) at[from] = now[key].id;
    else delete at[from];
  }
  at[key] = player.id;
  return { ...team, at };
}

/** Arrastrar: lo que hay en `from` pasa a `to` y, si había alguien, ocupa su sitio */
export function move(team: MyTeam, from: string, to: string): MyTeam {
  const a = team.at[from];
  const b = team.at[to];
  if (!a || from === to) return team;
  const at = { ...team.at, [to]: a };
  if (b) at[from] = b;
  else delete at[from];
  return { ...team, at };
}

export function remove(team: MyTeam, key: string): MyTeam {
  const at = { ...team.at };
  delete at[key];
  return { ...team, at };
}
