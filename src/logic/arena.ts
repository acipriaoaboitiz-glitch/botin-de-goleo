/* Reglas de Contrarreloj, Quesito y Pirámide, sin pantalla. */
import { shuffle, type Rng } from '../lib/core';

export interface ArenaPlayer {
  id: string;
  team: string;
  nation: string | null;
}

/* ---------------------------------------------------------------- Contrarreloj */

export const RUSH_SECONDS = 60;

export interface Question {
  player: ArenaPlayer;
  kind: 'club' | 'nation';
  options: string[];
  answer: string;
}

/** Cuatro opciones distintas, una buena. */
export function question(player: ArenaPlayer, others: ArenaPlayer[], rng: Rng): Question | undefined {
  const kind: Question['kind'] = player.nation && rng() < 0.5 ? 'nation' : 'club';
  const of = (p: ArenaPlayer) => (kind === 'nation' ? p.nation : p.team);
  const answer = of(player);
  if (!answer) return undefined;
  const wrong = [...new Set(others.map(of).filter((x): x is string => !!x && x !== answer))];
  if (wrong.length < 3) return undefined;
  return { player, kind, answer, options: shuffle([answer, ...shuffle(wrong, rng).slice(0, 3)], rng) };
}

/** Encadenar aciertos multiplica: x1, x2 a los tres, x3 a los seis… hasta x5. */
export const multiplier = (streak: number) => Math.min(5, 1 + Math.floor(streak / 3));

/* ---------------------------------------------------------------- Quesito */

export interface Slice {
  nation: string;
  count: number;
}

/** Las nacionalidades de una plantilla, de más a menos. */
export function slices(squad: ArenaPlayer[]): Slice[] {
  const count = new Map<string, number>();
  for (const p of squad) if (p.nation) count.set(p.nation, (count.get(p.nation) ?? 0) + 1);
  return [...count].map(([nation, n]) => ({ nation, count: n })).sort((a, b) => b.count - a.count || a.nation.localeCompare(b.nation));
}

/** Cuántos trozos se ven en cada intento: un tercio, dos tercios y todos. */
export const visible = (total: number, tries: number) => Math.ceil((total * Math.min(3, tries + 1)) / 3);

/* ---------------------------------------------------------------- Pirámide */

export const PYRAMID = [1, 2, 3, 4];

/** Diez con valores lo más distintos posible, para que el orden se pueda saber. */
export function pyramidPick<P>(players: P[], value: (p: P) => number, rng: Rng): P[] | undefined {
  const seen = new Map<number, P>();
  for (const p of shuffle(players, rng)) if (value(p) > 0 && !seen.has(value(p))) seen.set(value(p), p);
  const distinct = [...seen.values()];
  const pool = distinct.length >= 10 ? distinct : players.filter((p) => value(p) > 0);
  return pool.length >= 10 ? shuffle(pool, rng).slice(0, 10) : undefined;
}

/** Cuáles están en su sitio: vale cualquiera con el mismo valor. */
export function pyramidMarks<P>(placed: P[], value: (p: P) => number): boolean[] {
  const right = [...placed].map(value).sort((a, b) => b - a);
  return placed.map((p, i) => value(p) === right[i]);
}
