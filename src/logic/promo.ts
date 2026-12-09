/*
 * Las cartas de promo son una segunda carta de un jugador, con otro identificador. La de Navidad
 * tiene sus reglas en data/promo.ts; las de lista fija (Once del Año, Goleadores y Jóvenes
 * Promesas) llevan su media puesta: cuanto más baja es la carta base, más se le suma.
 */
import type { Promo } from '../data/promo';

/** Las promos de lista fija */
export type ListPromo = Exclude<Promo, 'xmas'>;
/** En el orden en que se enseñan */
export const PREFIX: Record<Promo, string> = { once: 'onc:', xmas: 'nav:', goleadores: 'gol:', promesas: 'jov:', halloween: 'hal:' };
export const PROMOS = Object.keys(PREFIX) as Promo[];
const ANY_PREFIX = new RegExp(`^(${Object.values(PREFIX).join('|')})`);

/** Quién es el de la carta: su carta de siempre y las de promo son la misma persona */
export const personId = (id: string) => id.replace(ANY_PREFIX, '');

/** Goleadores y Promesas se quedan por debajo de las leyendas */
export const PROMO_MAX = 94;
/** El Once del Año va de 95 a 97: por debajo solo de las leyendas más grandes */
export const ONCE_MIN = 95;
export const ONCE_MAX = 97;

/** Puntos que suma según la media base: [hasta esta media, puntos] */
const BOOSTS: [number, number][] = [[69, 12], [72, 11], [75, 10], [77, 9], [79, 8], [81, 7], [83, 6], [85, 5], [87, 4], [89, 3]];

export const listRating = (base: number) => Math.min(PROMO_MAX, base + (BOOSTS.find(([upTo]) => base <= upTo)?.[1] ?? 2));

export const onceRating = (base: number) => Math.min(ONCE_MAX, Math.max(ONCE_MIN, base + 7));

/**
 * Las cartas de siempre más las de una promo de lista fija, según la media base de cada uno (por
 * número de ESPN). La de siempre (o la de ídolo) se queda como está; la de promo de un ídolo sale al
 * menos un punto por encima de la suya: una promo no empeora.
 */
export function withListPromo<T extends { id: string; idol?: number; promo?: Promo; promoOvr?: number }>(players: T[], kind: ListPromo, bases: Record<string, number>, rate: (base: number) => number = listRating, max = PROMO_MAX): T[] {
  return [
    ...players,
    ...players.flatMap(({ idol, ...p }) => {
      const base = bases[p.id];
      if (!base) return [];
      const promoOvr = Math.min(max, Math.max(rate(base), (idol ?? 0) + 1));
      return [{ ...p, id: PREFIX[kind] + p.id, promo: kind, promoOvr } as unknown as T];
    }),
  ];
}
