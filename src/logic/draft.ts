/* El reparto de los sobres del draft: siempre cinco para elegir, y qué cartas salen a escena. */
import { LINE_OF, type Role, type Spot } from '../data/formations';
import type { Promo } from '../data/promo';
import type { Rng } from '../lib/core';
import { answers, positionsOf } from './positions';
import { personId } from './promo';
import { drawPack, PACK_ODDS, type Odds } from './ratings';

/** Lo que pide una carta de un sobre: un puesto concreto (los titulares) o una línea (el banquillo) */
export type Want = Spot | Role;

/** Los suplentes del banquillo, uno por hueco */
export const BENCH: Role[] = ['POR', 'DEF', 'DEF', 'MED', 'MED', 'DEL', 'DEL'];
/** Los huecos de reserva, para quien quieras: con once titulares y siete suplentes, 22 en total */
export const RESERVE = 4;

/** El extremo de la misma banda */
const FLANK: Partial<Record<Want, Want>> = { MD: 'ED', MI: 'EI' };
const lineOf = (want: Want): Want => (LINE_OF as Partial<Record<Want, Role>>)[want] ?? want;

/**
 * Un sobre del draft: cada carta, de lo que se pide. Si de algún puesto quedan muy pocos, completan
 * los de su banda, si no los de su línea y, en último caso, cualquiera: nunca salen menos opciones.
 */
export function drawOptions<T extends { id: string; position: Role; idol?: number; promo?: Promo }>(
  pool: T[], rating: (p: T) => number, wants: Want[], skip: Set<string>, odds: Odds = PACK_ODDS, legend = 0, rng: Rng = Math.random, idol = 0, promo = 0,
): T[] {
  const suits = (p: T, want: string) => answers(positionsOf(p), want as Want);
  // Quien no ha pedido porteros no se los encuentra de relleno
  const anyone = (p: T) => p.position !== 'POR' || wants.some((w) => w === 'POR');
  let cards = drawPack(pool, rating, wants, skip, odds, legend, rng, suits, idol, promo);
  for (const [to, match] of [[(w: Want) => FLANK[w] ?? w, suits], [lineOf, suits], [(w: Want) => w, anyone]] as const) {
    const short = wants.length - cards.length;
    if (!short) break;
    const taken = new Set([...skip, ...cards.map((c) => personId(c.id))]);
    cards = [...cards, ...drawPack(pool, rating, wants.slice(-short).map(to), taken, odds, 0, rng, match)];
  }
  return cards;
}

export type Walkout = 'flash' | 'star' | 'legend';

/** La puesta en escena de una carta: una corta de 87 a 88, la grande desde 89 y la propia de las leyendas */
export const walkoutOf = (rating: number, legend: boolean): Walkout | undefined =>
  legend ? 'legend' : rating >= 89 ? 'star' : rating >= 87 ? 'flash' : undefined;
