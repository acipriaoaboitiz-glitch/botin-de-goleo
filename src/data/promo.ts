/*
 * La promo de Navidad, como las promos del FIFA: una carta navideña para futbolistas actuales y
 * conocidos de todas las ligas, unas pocas figuras y muchos de media tabla y de culto, con la media subida (más cuanto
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

/**
 * El equipo de la promo, como en el FIFA: unas pocas figuras y, sobre todo, jugadores conocidos de
 * clubes de media tabla, veteranos y de culto, de todas las ligas.
 */
export const PROMO_SQUAD = [
  // LaLiga: figuras
  'Lamine Yamal', 'Vinícius Júnior', 'Kylian Mbappé', 'Pedri', 'Julián Álvarez',
  // LaLiga: el resto
  'Iago Aspas', 'Isco', 'Nico Williams', 'Oihan Sancet', 'Mikel Oyarzabal', 'Álex Baena', 'Fermín López', 'Ayoze Pérez',
  'Gerard Moreno', 'Brais Méndez', 'Ante Budimir', 'Takefusa Kubo', 'Giuliano Simeone', 'Pablo Fornals', 'Dani Parejo',
  // Premier
  'Erling Haaland', 'Mohamed Salah', 'Bukayo Saka', 'Cole Palmer',
  'Bryan Mbeumo', 'Morgan Gibbs-White', 'Kaoru Mitoma', 'Chris Wood', 'Jordan Pickford', 'Dominic Solanke', 'James Maddison',
  'Yoane Wissa', 'Antoine Semenyo',
  // Serie A
  'Lautaro Martínez', 'Rafael Leão',
  'Paulo Dybala', 'Moise Kean', 'Nico Paz', 'Riccardo Orsolini', 'Mattia Zaccagni', 'Federico Dimarco', 'Albert Gudmundsson',
  // Bundesliga
  'Harry Kane', 'Jamal Musiala',
  'Patrik Schick', 'Andrej Kramarić', 'Vincenzo Grifo', 'Deniz Undav', 'Edin Džeko',
  // Ligue 1
  'Ousmane Dembélé', 'Khvicha Kvaratskhelia',
  'Florian Thauvin', 'Amine Gouiri', 'Ludovic Ajorque',
  // Turquía y Arabia
  'Cristiano Ronaldo', 'Victor Osimhen',
  'Mason Greenwood', "N'Golo Kanté", 'Leroy Sané', 'Sadio Mané', 'Salem Al-Dawsari', 'Kerem Aktürkoğlu', 'João Félix',
];

export const isPromoId = (id: string) => id.startsWith(PREFIX);
/** El jugador de siempre detrás de una carta de la promo */
export const baseId = (id: string) => (isPromoId(id) ? id.slice(PREFIX.length) : id);

/** Del 1 de diciembre al 6 de enero, día de Reyes */
export const promoActive = (now: Date = new Date()) => now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);

/** Cuánto sube la media, poco: más a los de abajo que a los de arriba (65 → +4, 75 → +3, 85 → +2, 90 → +1) */
export const promoBoost = (base: number) => Math.max(1, Math.min(4, Math.round((99 - base) * 0.12)));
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
