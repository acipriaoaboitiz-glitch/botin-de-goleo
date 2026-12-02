/* El torneo del draft: tres rondas seguidas (cuartos, semifinal y final) contra once rivales cada vez más fuertes. */
import type { Rng } from '../lib/core';

export const ROUNDS = ['quarter', 'semi', 'final'] as const;
export type Round = (typeof ROUNDS)[number];

/** Monedas por ganar cada ronda; la final, además, da la copa. */
export const ROUND_COINS: Record<Round, number> = { quarter: 20, semi: 40, final: 150 };
/** Monedas por quedar eliminado */
export const CONSOLATION = 10;

export interface Score {
  mine: number;
  theirs: number;
  /** Empate a goles: se decidió a penaltis */
  penalties: boolean;
  won: boolean;
}

/** Goles de un equipo: Poisson, para que haya sorpresas pero mande el nivel. */
function goals(expected: number, rng: Rng): number {
  const limit = Math.exp(-expected);
  let count = 0;
  let p = rng();
  while (p > limit) {
    count++;
    p *= rng();
  }
  return count;
}

/** Un partido: cada 10 puntos de nivel valen medio gol de ventaja; si empatan, penaltis casi a cara o cruz. */
export function playMatch(mine: number, theirs: number, rng: Rng = Math.random): Score {
  const edge = (mine - theirs) / 10;
  const a = goals(Math.max(0.3, 1.5 + edge * 0.55), rng);
  const b = goals(Math.max(0.3, 1.5 - edge * 0.55), rng);
  if (a !== b) return { mine: a, theirs: b, penalties: false, won: a > b };
  return { mine: a, theirs: b, penalties: true, won: rng() < 0.5 + Math.max(-0.15, Math.min(0.15, edge * 0.04)) };
}

/** Los minutos en que cayeron los goles, de menor a mayor. */
export const goalMinutes = (count: number, rng: Rng = Math.random) =>
  Array.from({ length: count }, () => 1 + Math.floor(rng() * 90)).sort((x, y) => x - y);
