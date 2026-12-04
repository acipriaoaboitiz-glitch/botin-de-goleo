/*
 * La promo de Navidad, como las promos del FIFA: una carta navideña para futbolistas actuales y
 * conocidos de las grandes ligas, de figuras a jugadores de culto, con la media subida (más cuanto
 * más baja sea). Las cartas existen siempre, para que quien
 * las consiga las conserve; solo salen en los sobres mientras dura el evento.
 */
import { normalize, seeded, shuffle } from '../lib/core';
import { isLegend, type GamePlayer } from './pools';

export type Promo = 'xmas';

/** Las cartas de la promo llevan este prefijo delante del identificador del jugador */
const PREFIX = 'nav:';
/** Si de la lista se encuentran menos que estos, se completa al azar hasta COUNT */
const ENOUGH = 24;
const COUNT = 44;

/** El equipo de la promo: futbolistas en activo, de las figuras a los de culto, de todas las ligas */
export const PROMO_SQUAD = [
  // LaLiga
  'Lamine Yamal', 'Pedri', 'Raphinha', 'Vinícius Júnior', 'Kylian Mbappé', 'Jude Bellingham', 'Federico Valverde', 'Arda Güler',
  'Thibaut Courtois', 'Julián Álvarez', 'Antoine Griezmann', 'Jan Oblak', 'Nico Williams', 'Oihan Sancet', 'Mikel Oyarzabal',
  'Iago Aspas', 'Isco', 'Álex Baena', 'Dani Olmo', 'Fermín López', 'Pau Cubarsí', 'Frenkie de Jong',
  // Premier
  'Erling Haaland', 'Mohamed Salah', 'Bukayo Saka', 'Cole Palmer', 'Declan Rice', 'Martin Ødegaard', 'Bruno Fernandes',
  'Alexander Isak', 'Florian Wirtz', 'Phil Foden', 'Virgil van Dijk', 'Morgan Rogers',
  // Serie A
  'Lautaro Martínez', 'Nicolò Barella', 'Rafael Leão', 'Kenan Yildiz', 'Scott McTominay', 'Mike Maignan', 'Christian Pulisic',
  // Bundesliga
  'Harry Kane', 'Jamal Musiala', 'Michael Olise', 'Joshua Kimmich', 'Serhou Guirassy',
  // Ligue 1
  'Ousmane Dembélé', 'Vitinha', 'Achraf Hakimi', 'Désiré Doué', 'Khvicha Kvaratskhelia', 'Bradley Barcola',
  // Turquía y Arabia
  'Victor Osimhen', 'Cristiano Ronaldo',
];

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
 * Los jugadores de la promo de esta temporada, sacados de `candidates` (los que tienen cara): los
 * de la lista que estén; si faltan muchos (sin conexión con LaLiga, por ejemplo), se completa al azar.
 */
export function promoPicks(candidates: GamePlayer[], season: string): GamePlayer[] {
  const pool = candidates.filter(ordinary).sort((a, b) => a.id.localeCompare(b.id));
  const byName = new Map<string, GamePlayer>();
  for (const p of pool) if (!byName.has(normalize(p.name))) byName.set(normalize(p.name), p);
  const listed = PROMO_SQUAD.flatMap((name) => {
    const found = byName.get(normalize(name));
    return found ? [found] : [];
  });
  if (listed.length >= ENOUGH) return listed;
  const taken = new Set(listed.map((p) => p.id));
  const rest = shuffle(pool.filter((p) => !taken.has(p.id)), seeded(`navidad-${season}`));
  return [...listed, ...rest.slice(0, COUNT - listed.length)];
}

/** La temporada de la promo: la de diciembre, también en los días de enero */
export const promoSeason = (now: Date = new Date()) => String(now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear());

/** Añade a `list` la carta de Navidad de los elegidos que estén en ella. */
export function withPromo(list: GamePlayer[], picks: GamePlayer[]): GamePlayer[] {
  const here = new Set(list.map((p) => p.id));
  return [...list, ...picks.filter((p) => here.has(p.id)).map((p) => ({ ...p, id: `${PREFIX}${p.id}`, promo: 'xmas' as const }))];
}
