/* La tanda de penaltis completa: los lanzamientos del rival y cuándo se decide. */
import type { Rng } from '../lib/core';
import type { PenaltyResult, Zone } from './arcade';

export const ROUNDS = 5;

/** Chuta el rival y tú has elegido adónde tirarte. */
export function rivalShot(dive: Zone, rng: Rng = Math.random): { result: PenaltyResult; aim: Zone } {
  const side = rng();
  const aim: Zone = { col: side < 0.42 ? 0 : side < 0.58 ? 1 : 2, row: rng() < 0.6 ? 0 : 1 };
  if (rng() < 0.08) return { result: 'fuera', aim };
  if (dive.col !== aim.col) return { result: 'gol', aim };
  // Mismo lado y misma altura casi siempre se para; a otra altura, menos de la mitad
  return { result: rng() < (dive.row === aim.row ? 0.9 : 0.4) ? 'parada' : 'gol', aim };
}

const goals = (list: PenaltyResult[]) => list.filter((r) => r === 'gol').length;

/** Quién ha ganado ya, si se sabe. Tú lanzas primero en cada ronda. */
export function winner(mine: PenaltyResult[], theirs: PenaltyResult[]): 'tu' | 'rival' | undefined {
  const a = goals(mine);
  const b = goals(theirs);
  if (mine.length <= ROUNDS && theirs.length <= ROUNDS) {
    if (a > b + (ROUNDS - theirs.length)) return 'tu';
    if (b > a + (ROUNDS - mine.length)) return 'rival';
  }
  // Muerte súbita: solo cuenta cuando los dos han lanzado
  if (mine.length > ROUNDS && mine.length === theirs.length && a !== b) return a > b ? 'tu' : 'rival';
  return undefined;
}
