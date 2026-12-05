/*
 * Las cartas de promo (Once del Año, Navidad, Goleadores y Jóvenes Promesas): una segunda carta de un jugador, con otro
 * identificador y más media. Cuanto más baja es su carta base, más se le suma; ninguna llega a las
 * leyendas.
 */
export type PromoKind = 'once' | 'navidad' | 'goleadores' | 'promesas';
/** En el orden en que se enseñan */
export const PREFIX: Record<PromoKind, string> = { once: 'onc:', navidad: 'nav:', goleadores: 'gol:', promesas: 'jov:' };
export const PROMOS = Object.keys(PREFIX) as PromoKind[];
const ANY_PREFIX = new RegExp(`^(${Object.values(PREFIX).join('|')})`);

/** Quién es el de la carta: su carta de siempre y las de promo son la misma persona */
export const personId = (id: string) => id.replace(ANY_PREFIX, '');

/** Las leyendas empiezan en 95: las promos se quedan por debajo, menos el Once del Año */
export const PROMO_MAX = 94;
/** El Once del Año va de 95 a 97: por debajo solo de los cuatro más grandes (98) */
export const ONCE_MIN = 95;
export const ONCE_MAX = 97;

/** Puntos que suma según la media base: [hasta esta media, puntos] */
const BOOSTS: [number, number][] = [[69, 12], [72, 11], [75, 10], [77, 9], [79, 8], [81, 7], [83, 6], [85, 5], [87, 4], [89, 3]];

export const promoRating = (base: number) => Math.min(PROMO_MAX, base + (BOOSTS.find(([upTo]) => base <= upTo)?.[1] ?? 2));

export const onceRating = (base: number) => Math.min(ONCE_MAX, Math.max(ONCE_MIN, base + 7));

/**
 * Las cartas de siempre más las de una promo, según la media base de cada uno (por número de ESPN).
 * La de siempre (o la de ídolo) se queda como está; la de promo de un ídolo sale al menos un punto
 * por encima de la suya: una promo no empeora.
 */
export function withPromo<T extends { id: string; idol?: number; promo?: number; campaign?: PromoKind }>(players: T[], kind: PromoKind, bases: Record<string, number>, rate: (base: number) => number = promoRating, max = PROMO_MAX): T[] {
  return [
    ...players,
    ...players.flatMap(({ idol, ...p }) => {
      const base = bases[p.id];
      if (!base) return [];
      const promo = Math.min(max, Math.max(rate(base), (idol ?? 0) + 1));
      return [{ ...p, id: PREFIX[kind] + p.id, promo, campaign: kind } as unknown as T];
    }),
  ];
}
