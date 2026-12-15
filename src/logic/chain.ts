/*
 * Las misiones en cadena del draft: siempre hay una a la vista y, al cumplirla, sale la siguiente.
 * Van por dificultad (fácil, media, difícil y épica), mezcladas para que enganchen: una fácil
 * después de una dura, y de vez en cuando una épica que paga mucho. No se acaban nunca.
 */
import { seeded } from '../lib/core';
import { MISSION_NATIONS, type Side } from './missions';

export type ChainKind = 'chemistry' | 'rating' | 'nation' | 'wins';
/** 0 fácil, 1 media, 2 difícil, 3 épica */
export type Tier = 0 | 1 | 2 | 3;

export interface ChainMission {
  level: number;
  kind: ChainKind;
  tier: Tier;
  target: number;
  coins: number;
  /** Las normales dan además un sobre de oro, las difíciles uno de élite y las épicas uno de estrellas */
  pack?: 'gold' | 'elite' | 'stars';
  /** El país que se pide, en inglés como en los jugadores */
  nation?: string;
}

/** El orden de las dificultades, que se repite */
const PATTERN: Tier[] = [0, 1, 0, 2, 1, 2, 3];
const KINDS: ChainKind[] = ['chemistry', 'nation', 'rating', 'wins'];
const TARGETS: Record<Exclude<ChainKind, 'nation'>, number[]> = { chemistry: [60, 75, 88, 100], rating: [80, 84, 87, 89], wins: [1, 2, 2, 3] };
/** Jugadores del país pedido, para el país que más sale; los demás, en proporción */
const NATION = [2, 3, 5, 7];
const COINS = [80, 160, 300, 600];
/** Cada vuelta entera paga un poco más, hasta un tope */
const RAISE = 20;
const MAX_RAISE = 120;

export function chainMission(level: number): ChainMission {
  const tier = PATTERN[level % PATTERN.length];
  // Dos seguidas nunca son del mismo tipo
  const kind = KINDS[(level + Math.floor(level / KINDS.length)) % KINDS.length];
  const coins = COINS[tier] + Math.min(MAX_RAISE, Math.floor(level / PATTERN.length) * RAISE);
  const pack = tier === 3 ? 'stars' : tier === 2 ? 'elite' : tier === 1 ? 'gold' : undefined;
  if (kind !== 'nation') return { level, kind, tier, target: TARGETS[kind][tier], coins, pack };
  const [nation, common] = MISSION_NATIONS[Math.floor(seeded(`cadena:${level}`)() * MISSION_NATIONS.length)];
  const most = Math.max(...MISSION_NATIONS.map(([, n]) => n));
  return { level, kind, tier, nation, target: Math.max(1, Math.round((NATION[tier] * common) / most)), coins, pack };
}

/** Por dónde va un draft en la misión (las del torneo, con las rondas ganadas) */
export const chainValue = (mission: ChainMission, side: Side, wins = 0) =>
  mission.kind === 'nation' ? side.nations.filter((n) => n === mission.nation).length
    : mission.kind === 'chemistry' ? side.chemistry
    : mission.kind === 'rating' ? side.rating
    : wins;

/** Las que se cumplen de seguido, hasta tres de una vez: de cada una sale la siguiente */
const MAX_AT_ONCE = 3;

/** Cobra la misión de ahora si se cumple, y las siguientes que también se cumplan */
export function claimChain(level: number, side: Side, wins?: number): { level: number; coins: number; done: ChainMission[] } {
  const done: ChainMission[] = [];
  let at = level;
  while (done.length < MAX_AT_ONCE) {
    const mission = chainMission(at);
    // Las del torneo se miran al acabar cada partido; las demás, al finalizar el draft
    if ((mission.kind === 'wins') !== (wins !== undefined)) break;
    if (chainValue(mission, side, wins) < mission.target) break;
    done.push(mission);
    at++;
  }
  return { level: at, coins: done.reduce((total, m) => total + m.coins, 0), done };
}
