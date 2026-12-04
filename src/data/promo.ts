/*
 * La promo de Navidad: una carta navideña para jugadores reales elegidos al azar, de todos los
 * niveles, con la media subida (más cuanto más baja sea). Las cartas existen siempre, para que quien
 * las consiga las conserve; solo salen en los sobres mientras dura el evento.
 */
import { seeded, shuffle } from '../lib/core';
import { isLegend, type GamePlayer } from './pools';

export type Promo = 'xmas';

/** Las cartas de la promo llevan este prefijo delante del identificador del jugador */
const PREFIX = 'nav:';
/** Cuántos jugadores tienen carta de Navidad */
const COUNT = 44;
/** De ellos, cuántos salen entre los más conocidos: el resto, de cualquier nivel */
const STARS = 8;

export const isPromoId = (id: string) => id.startsWith(PREFIX);
/** El jugador de siempre detrás de una carta de la promo */
export const baseId = (id: string) => (isPromoId(id) ? id.slice(PREFIX.length) : id);

/** Del 1 de diciembre al 6 de enero, día de Reyes */
export const promoActive = (now: Date = new Date()) => now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);

/** Cuánto sube la media: mucho a los de abajo y poco a los de arriba (65 → +7, 80 → +4, 90 → +2) */
export const promoBoost = (base: number) => Math.max(1, Math.min(8, Math.round((99 - base) * 0.22)));
export const promoRating = (base: number) => Math.min(99, base + promoBoost(base));

const ordinary = (p: GamePlayer) => !isLegend(p.id) && !p.id.startsWith('ido:') && !p.idol && !p.promo;

/**
 * Los jugadores de la promo de esta temporada, sacados de `candidates` (los que tienen cara):
 * siempre los mismos, unos pocos entre los más conocidos y el resto de cualquier nivel.
 */
export function promoPicks(candidates: GamePlayer[], season: string): GamePlayer[] {
  const pool = candidates.filter(ordinary).sort((a, b) => a.id.localeCompare(b.id));
  const rng = seeded(`navidad-${season}`);
  const famous = [...pool].sort((a, b) => b.value - a.value || b.goals - a.goals).slice(0, 60);
  const stars = shuffle(famous, rng).slice(0, STARS);
  const taken = new Set(stars.map((p) => p.id));
  const rest = shuffle(pool.filter((p) => !taken.has(p.id)), rng).slice(0, COUNT - stars.length);
  return [...stars, ...rest];
}

/** La temporada de la promo: la de diciembre, también en los días de enero */
export const promoSeason = (now: Date = new Date()) => String(now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear());

/** Añade a `list` la carta de Navidad de los elegidos que estén en ella. */
export function withPromo(list: GamePlayer[], picks: GamePlayer[]): GamePlayer[] {
  const here = new Set(list.map((p) => p.id));
  return [...list, ...picks.filter((p) => here.has(p.id)).map((p) => ({ ...p, id: `${PREFIX}${p.id}`, promo: 'xmas' as const }))];
}
