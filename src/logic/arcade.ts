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

/**
 * Las monedas van en miles, como en el FIFA: los juegos cuentan en puntos pequeños
 * y cada punto vale COIN_RATE monedas al cobrarlo.
 */
export const COIN_RATE = 25;
/** Lo que se cobra de verdad por unos puntos de juego */
export const paid = (points: number) => Math.round(points * COIN_RATE);
/** Una cifra de monedas con sus puntos de miles: 7.500, 100.000 */
export const fmtCoins = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Un nivel cada 2.500 monedas ganadas. */
export const levelOf = (coins: number) => 1 + Math.floor(coins / 2500);

export const previousDay = (day: string) => {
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
