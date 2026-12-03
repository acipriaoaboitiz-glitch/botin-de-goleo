/* Reglas de los minijuegos, sin nada de pantalla para poder probarlas. */
import { shuffle, type Rng } from '../lib/core';

/* ---------------------------------------------------------------- Monedas y rachas */

export interface Rewards {
  coins: number;
  /** Días seguidos jugando */
  streak: number;
  /** Último día jugado, "2026-11-29" */
  day: string;
}

export const NO_REWARDS: Rewards = { coins: 0, streak: 0, day: '' };

/** Un nivel cada 100 monedas ganadas. */
export const levelOf = (coins: number) => 1 + Math.floor(coins / 100);

/** Lo que cuesta un sobre de la colección. */
export const PACK_PRICE = 100;

const previousDay = (day: string) => {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
};

export function reward(current: Rewards, coins: number, day: string): Rewards {
  const streak = current.day === day ? current.streak : current.day === previousDay(day) ? current.streak + 1 : 1;
  return { coins: current.coins + coins, streak, day };
}

/** La racha se pierde si ayer no se jugó. */
export const currentStreak = (current: Rewards, day: string) =>
  current.day === day || current.day === previousDay(day) ? current.streak : 0;

/* ---------------------------------------------------------------- Jugador misterioso */

export const MYSTERY_TRIES = 5;
/** Cuadros por lado de la foto en cada intento; 0 es la foto limpia. */
export const PIXELS = [10, 14, 20, 30, 52];

export const mysteryCoins = (tries: number) => Math.max(0, 120 - (tries - 1) * 20);

/* ---------------------------------------------------------------- Cuadrícula */

export interface GridPlayer {
  id: string;
  team: string;
  /** Las leyendas valen para cualquiera de sus clubes */
  clubs?: string[];
  nation: string | null;
}

export interface Grid {
  teams: string[];
  nations: string[];
}

const clubsOf = (player: GridPlayer) => player.clubs ?? [player.team];

export const fits = (player: GridPlayer, nation: string, team: string) => player.nation === nation && clubsOf(player).includes(team);

/**
 * Tres países y tres clubes en los que las nueve casillas tienen respuesta.
 * Se intenta que haya al menos dos por casilla.
 */
export function makeGrid(players: GridPlayer[], rng: Rng = Math.random): Grid | undefined {
  const count = new Map<string, Map<string, number>>();
  for (const p of players) {
    if (!p.nation) continue;
    const teams = count.get(p.nation) ?? new Map<string, number>();
    for (const club of clubsOf(p)) teams.set(club, (teams.get(club) ?? 0) + 1);
    count.set(p.nation, teams);
  }
  for (const minimum of [2, 1]) {
    const nations = [...count.keys()].filter((n) => [...count.get(n)!.values()].filter((v) => v >= minimum).length >= 3);
    if (nations.length < 3) continue;
    for (let attempt = 0; attempt < 400; attempt++) {
      const picked = shuffle(nations, rng).slice(0, 3);
      const teams = [...count.get(picked[0])!.keys()].filter((t) => picked.every((n) => (count.get(n)!.get(t) ?? 0) >= minimum));
      if (teams.length >= 3) return { nations: picked, teams: shuffle(teams, rng).slice(0, 3) };
    }
  }
  return undefined;
}

/* ---------------------------------------------------------------- Penaltis */

export interface Zone {
  /** 0 izquierda, 1 centro, 2 derecha */
  col: 0 | 1 | 2;
  /** 0 abajo, 1 arriba */
  row: 0 | 1;
}

export type PenaltyResult = 'gol' | 'parada' | 'fuera';

export function penalty(aim: Zone, power: number, rng: Rng = Math.random): { result: PenaltyResult; keeper: Zone } {
  const side = rng();
  const keeper: Zone = { col: side < 0.4 ? 0 : side < 0.6 ? 1 : 2, row: rng() < 0.55 ? 0 : 1 };
  // Demasiada fuerza se va alta, sobre todo apuntando arriba
  if (power > 95 || (aim.row === 1 && power > 87)) return { result: 'fuera', keeper };
  const read = keeper.col === aim.col;
  if (power < 25 || (read && (keeper.row === aim.row || power < 55))) return { result: 'parada', keeper };
  return { result: 'gol', keeper };
}

/* ---------------------------------------------------------------- Falta directa */

export interface Shot {
  /** -1 a 1: dónde se apunta a lo ancho */
  aim: number;
  /** -1 a 1: comba a izquierda o derecha */
  curve: number;
  /** 0 a 100 */
  power: number;
  /** Cómo se ha golpeado; sin él, un golpeo normal */
  kind?: StrikeKind;
  /** Cuánto baila en el aire el balón de efecto raro */
  wobble?: number;
}

/** Tipos de golpeo y lo que hace la barrera cuando se chuta */
export type StrikeKind = 'rosca' | 'potente' | 'raro';
export type WallMove = 'firme' | 'salta' | 'adelanta';

/**
 * El gesto convertido en golpeo: la media de quien lanza decide cuánto se tuerce la puntería.
 * Con rosca la comba es mayor; potente va casi recto pero el portero llega peor; con efecto
 * raro el balón baila por el camino y despista.
 */
export function strikeShot(shot: Shot, kind: StrikeKind, rating: number, rng: Rng = Math.random): Shot {
  const limit = (v: number) => Math.min(1, Math.max(-1, v));
  const skill = Math.min(1, Math.max(0, (rating - 55) / 40));
  const error = (0.07 - 0.055 * skill) * (kind === 'rosca' ? 1 : kind === 'potente' ? 1.4 : 1.2);
  const aim = limit(shot.aim + (rng() - 0.5) * 2 * error);
  const curve = limit(shot.curve * (kind === 'rosca' ? 1.35 : kind === 'potente' ? 0.35 : 0.2));
  const wobble = kind === 'raro' ? (rng() < 0.5 ? -1 : 1) * (2 + rng() * 4) : undefined;
  return { aim, curve, power: shot.power, kind, wobble };
}

/**
 * El gesto de chutar: se arrastra el dedo desde el balón. La dirección apunta,
 * lo largo es la fuerza y lo que se arquea el recorrido, la comba.
 * Los puntos van en unidades del dibujo (y crece hacia abajo).
 */
export function swipeShot(path: { x: number; y: number }[]): Shot | undefined {
  const start = path[0];
  const end = path.at(-1);
  if (!start || !end) return undefined;
  const dx = end.x - start.x;
  const rise = start.y - end.y;
  // Un toque o un gesto hacia abajo no es un disparo
  if (rise < 8) return undefined;
  // Lo que más se separa de la línea recta entre el principio y el final
  let bend = 0;
  for (const p of path) {
    const along = Math.min(1, Math.max(0, (start.y - p.y) / rise));
    const off = p.x - (start.x + dx * along);
    if (Math.abs(off) > Math.abs(bend)) bend = off;
  }
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
  return {
    // Apuntar es una dirección: hacia una esquina de la portería, sin pasarse del palo
    aim: clamp((dx / Math.max(rise, 25)) * 0.8, -1, 1),
    curve: clamp(bend / 9, -1, 1),
    // Un deslizamiento del balón a la portería es un chut medio: solo uno larguísimo se va por encima
    power: Math.round(clamp(Math.hypot(dx * 0.5, rise) * 1.45, 0, 100)),
  };
}

/** La portería va de -50 a 50 y mide 40 de alto. */
export const GOAL = { half: 50, height: 40 };
export const WALL = { half: 10, height: 22, at: 0.45 };

/** Altura con la que llega a la línea de gol. */
const reachHeight = (power: number) => (power - 40) * 0.82;

/** Posición del balón en el camino (t de 0 a 1). La comba abre el balón y lo trae de vuelta. */
export function flight(shot: Shot, t: number, wind = 0): { x: number; y: number } {
  return {
    // El viento empuja cada vez más según avanza el balón
    x: shot.aim * 62 * t + shot.curve * 30 * Math.sin(Math.PI * t) + wind * t * t + (shot.wobble ?? 0) * Math.sin(2.5 * Math.PI * t) * t,
    y: Math.max(0, reachHeight(shot.power) * t + 10 * 4 * t * (1 - t)),
  };
}

export type KickResult = 'diana' | 'gol' | 'parada' | 'barrera' | 'fuera';

export const KICK_POINTS: Record<KickResult, number> = { diana: 200, gol: 100, parada: 0, barrera: 0, fuera: 0 };

/** Dónde corta el balón la barrera según lo que haga: saltando deja hueco por debajo; adelantándose tapa antes. */
export function wallAt(wallX: number, move: WallMove = 'firme') {
  if (move === 'salta') return { at: WALL.at, x: wallX, top: 28, bottom: 10.5 };
  if (move === 'adelanta') return { at: 0.36, x: wallX * 0.8, top: WALL.height, bottom: -1 };
  return { at: WALL.at, x: wallX, top: WALL.height, bottom: -1 };
}

export function freeKick(shot: Shot, wallX: number, wind = 0, move: WallMove = 'firme'): { result: KickResult; keeperX: number } {
  // El portero se coloca en el palo que no tapa la barrera
  const home = wallX < 0 ? 16 : -16;
  const wall = wallAt(wallX, move);
  const there = flight(shot, wall.at, wind);
  if (Math.abs(there.x - wall.x) < WALL.half && there.y < wall.top && there.y > wall.bottom) return { result: 'barrera', keeperX: home };
  const end = flight(shot, 1, wind);
  const raw = reachHeight(shot.power);
  if (Math.abs(end.x) > GOAL.half || raw > GOAL.height) return { result: 'fuera', keeperX: home };
  // La escuadra es imparable
  if (Math.abs(end.x) >= 34 && end.y >= 27) return { result: 'diana', keeperX: end.x * 0.6 };
  // Al golpeo potente y al de efecto raro llega peor
  const reach = (11 + Math.max(0, 90 - shot.power) * 0.25) * (shot.kind === 'potente' ? 0.72 : shot.kind === 'raro' ? 0.78 : 1);
  if (end.y < 31 && Math.abs(end.x - home) < reach) return { result: 'parada', keeperX: end.x };
  return { result: 'gol', keeperX: home + Math.sign(end.x - home) * reach * 0.5 };
}
