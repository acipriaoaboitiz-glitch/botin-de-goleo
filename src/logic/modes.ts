/* Reglas de los juegos de duelo y de adivinar por pistas, sin pantalla para poder probarlas. */
import { shuffle, type Rng } from '../lib/core';

/* ---------------------------------------------------------------- Tres en raya */

export type Mark = 'X' | 'O';
export type Board = (Mark | null)[];

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

export const winnerOf = (board: Board): { mark: Mark; line: number[] } | undefined => {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return { mark: board[a]!, line };
  }
  return undefined;
};

/**
 * Casilla que elige el rival entre las que puede rellenar: gana si puede, tapa
 * la tuya, prefiere el centro y las esquinas, y a veces se despista.
 */
export function cpuCell(board: Board, options: number[], rng: Rng = Math.random): number | undefined {
  if (!options.length) return undefined;
  const completes = (mark: Mark) => options.find((i) => LINES.some((line) => line.includes(i) && line.every((j) => (j === i ? true : board[j] === mark))));
  const smart = rng() < 0.8;
  const pick = (smart && (completes('O') ?? completes('X'))) || [4, 0, 2, 6, 8, 1, 3, 5, 7].find((i) => options.includes(i) && smart);
  return pick ?? shuffle(options, rng)[0];
}

/* ---------------------------------------------------------------- Buscaminas */

export interface Tile<T> {
  item: T;
  safe: boolean;
}

/** Un tablero con `safe` aciertos escondidos entre minas, mezclado. */
export function mineBoard<T>(good: T[], bad: T[], safe: number, size: number, rng: Rng = Math.random): Tile<T>[] | undefined {
  if (good.length < safe || bad.length < size - safe) return undefined;
  return shuffle(
    [...shuffle(good, rng).slice(0, safe).map((item) => ({ item, safe: true })), ...shuffle(bad, rng).slice(0, size - safe).map((item) => ({ item, safe: false }))],
    rng,
  );
}

/** Puntos acumulados tras `found` aciertos seguidos: cada uno vale más que el anterior. */
export const minePoints = (found: number) => Array.from({ length: found }, (_, i) => 10 * (i + 1)).reduce((a, b) => a + b, 0);

/* ---------------------------------------------------------------- El menos famoso */

/** De 0 (el más conocido) a 1 (el menos), por orden de fama dentro de su grupo. */
export function rarity<T>(items: T[], fameOf: (item: T) => number, idOf: (item: T) => string): Map<string, number> {
  const sorted = [...items].sort((a, b) => fameOf(b) - fameOf(a));
  const last = Math.max(1, sorted.length - 1);
  return new Map(sorted.map((item, i) => [idOf(item), i / last]));
}

/** Lo que vale un acierto: el más conocido, casi nada; el más raro, 100. */
export const rarityPoints = (share: number) => Math.round(share * share * 100);

/* ---------------------------------------------------------------- Cartas */

export type Stat = 'goals' | 'played' | 'fame';

/** Quién gana con ese dato: 1 tú, -1 el rival, 0 empate. */
export const versus = (a: number, b: number) => Math.sign(a - b);

/** El dato que elige el rival: el que más sobra en su carta frente a la media. */
export function cpuStat(card: Record<Stat, number>, average: Record<Stat, number>, rng: Rng = Math.random): Stat {
  const stats = Object.keys(card) as Stat[];
  if (rng() < 0.2) return shuffle(stats, rng)[0];
  return [...stats].sort((a, b) => card[b] / (average[b] || 1) - card[a] / (average[a] || 1))[0];
}

/* ---------------------------------------------------------------- Futbolle: adivinar por pistas */

export type Hint = 'hit' | 'miss' | 'up' | 'down' | 'near';

export interface Traits {
  league: string;
  team: string;
  nation: string | null;
  position: string;
  number: number | null;
  goals: number;
}

/** Cómo se compara cada rasgo de lo que se ha dicho con el jugador secreto. */
export function hints(guess: Traits, target: Traits): Record<keyof Traits, Hint> {
  const same = (a: unknown, b: unknown): Hint => (a === b ? 'hit' : 'miss');
  const number = (a: number | null, b: number | null, close: number): Hint =>
    a === null || b === null ? 'miss' : a === b ? 'hit' : Math.abs(a - b) <= close ? (b > a ? 'up' : 'down') : b > a ? 'up' : 'down';
  return {
    league: same(guess.league, target.league),
    team: same(guess.team, target.team),
    nation: same(guess.nation, target.nation),
    position: same(guess.position, target.position),
    number: number(guess.number, target.number, 3),
    goals: guess.goals === target.goals ? 'hit' : target.goals > guess.goals ? 'up' : 'down',
  };
}

/** Acierto de verdad: todo igual (no basta con el nombre repetido). */
export const solved = (marks: Record<keyof Traits, Hint>) => Object.values(marks).every((h) => h === 'hit');

/* ---------------------------------------------------------------- La cadena */

export interface Linkable {
  id: string;
  team: string;
  nation: string | null;
  clubs?: string[];
}

/** Dos jugadores se enlazan si comparten club o país. */
export function linkOf(a: Linkable, b: Linkable): 'club' | 'nation' | undefined {
  const clubs = (p: Linkable) => p.clubs ?? [p.team];
  if (clubs(a).some((c) => clubs(b).includes(c))) return 'club';
  if (a.nation && a.nation === b.nation) return 'nation';
  return undefined;
}

/** Cuántos enlaces tiene sentido pedir: puntos por eslabón, con premio al club. */
export const linkPoints = (kind: 'club' | 'nation', length: number) => (kind === 'club' ? 20 : 10) + Math.min(length, 10);

/* ---------------------------------------------------------------- Draft */

export const DRAFT_ROLES = ['POR', 'DEF', 'DEF', 'DEF', 'DEF', 'MED', 'MED', 'MED', 'DEL', 'DEL', 'DEL'] as const;

/** De 60 a 99 según lo conocido que es dentro de su grupo. */
export const draftRating = (share: number) => 60 + Math.round(39 * (1 - share));

/** Un sobre de opciones para un puesto, sin repetir a nadie. */
export function packFor<T extends { id: string; position: string }>(pool: T[], role: string, used: Set<string>, size = 4, rng: Rng = Math.random): T[] {
  return shuffle(pool.filter((p) => p.position === role && !used.has(p.id)), rng).slice(0, size);
}

export const teamStrength = (ratings: number[]) => (ratings.length ? Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length) : 0);
