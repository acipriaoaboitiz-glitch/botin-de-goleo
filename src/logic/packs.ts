/*
 * Los sobres del draft: se compran con las monedas de los juegos y lo que sale se queda en tu
 * colección. Una carta repetida se cambia por unas monedas, siempre menos de lo que costó.
 * Además de los de siempre hay sobres de tiempo limitado, que van cambiando con el reloj del móvil.
 */
import { groupOf, isTopCard, type GamePlayer } from '../data/pools';
import { baseId, promoActive, type Promo } from '../data/promo';
import { m } from '../i18n';
import { shuffle, type Rng } from '../lib/core';
import { personId, type ListPromo } from './promo';
import { drawPack, type Odds } from './ratings';

/** Los player pick de la tienda: eliges una carta entre unas pocas */
export type PickId = 'pick_gold' | 'pick_stars' | 'pick_promo' | 'pick_idol' | 'pick_legend';

export type PackId = PickId | ListPromo | 'runner' | 'semi' | 'daily' | 'bronze' | 'silver' | 'gold' | 'attack' | 'creators' | 'wall' | 'elite' | 'idols' | 'stars' | 'legend' | 'flash' | 'week' | 'weekend' | 'month';

export interface PackType {
  id: PackId;
  name: string;
  detail: string;
  price: number;
  cards: number;
  /** Tramos de media: [mínima, peso] de mayor a menor */
  odds: Odds;
  /** Probabilidad de que una sea leyenda */
  legend: number;
  /** Probabilidad de que una sea un ídolo */
  idol: number;
  /** Probabilidad de que una sea de una promo de lista fija */
  promo?: number;
  /** El sobre de una promo: no salen las cartas de las demás */
  only?: ListPromo;
  /** Al menos una de esta media */
  sure?: number;
  /** Con un ídolo seguro */
  sureIdol?: boolean;
  /** Con una carta de la promo (Navidad) segura */
  surePromo?: boolean;
  /** Solo jugadores de estos puestos */
  positions?: string[];
  /** Solo jugadores de esta liga */
  league?: string;
  /** Colores del sobre: claro y oscuro */
  foil: [string, string];
}

export const PACKS: PackType[] = [
  { id: 'once', name: m('Sobre Once del Año'), detail: m('Promo: cinco cartas, una del Once del Año segura'), price: 80_000, cards: 5, odds: [[86, 0.08], [80, 0.4], [71, 0.52]], legend: 0.03, idol: 0.06, promo: 1, only: 'once', foil: ['#4a78f0', '#050c33'] },
  { id: 'goleadores', name: m('Sobre promo Goleadores'), detail: m('Promo: cinco cartas, un goleador seguro'), price: 15_000, cards: 5, odds: [[86, 0.03], [80, 0.25], [71, 0.72]], legend: 0.015, idol: 0.04, promo: 1, only: 'goleadores', foil: ['#ff9ad8', '#5a0d3c'] },
  { id: 'promesas', name: m('Sobre de promesas'), detail: m('Promo: cinco cartas, una promesa segura'), price: 15_000, cards: 5, odds: [[86, 0.03], [80, 0.25], [71, 0.72]], legend: 0.015, idol: 0.04, promo: 1, only: 'promesas', foil: ['#c9a6ff', '#15103a'] },
  { id: 'halloween', name: m('Sobre promo Halloween'), detail: m('Promo: cinco cartas, una de Halloween segura'), price: 15_000, cards: 5, odds: [[86, 0.03], [80, 0.25], [71, 0.72]], legend: 0.015, idol: 0.04, promo: 1, only: 'halloween', foil: ['#ff8a1f', '#2a0a3d'] },
  { id: 'daily', name: m('Sobre del día'), detail: m('Cinco cartas gratis, una vez al día'), price: 0, cards: 5, odds: [[86, 0.005], [80, 0.05], [71, 0.25], [0, 0.695]], legend: 0.002, idol: 0.01, promo: 0.04, foil: ['#38bdf8', '#0c3a63'] },
  { id: 'bronze', name: m('Sobre de bronce'), detail: m('Cinco cartas, casi todas de bronce'), price: 500, cards: 5, odds: [[80, 0.01], [71, 0.12], [0, 0.87]], legend: 0, idol: 0, promo: 0.01, foil: ['#d08a52', '#4a2a14'] },
  { id: 'silver', name: m('Sobre de plata'), detail: m('Cinco cartas, una de 80 o más segura'), price: 2_500, cards: 5, odds: [[86, 0.015], [80, 0.1], [71, 0.885]], legend: 0.003, idol: 0.015, sure: 80, promo: 0.05, foil: ['#e2e8f0', '#475569'] },
  { id: 'gold', name: m('Sobre de oro'), detail: m('Cinco cartas, una de 86 o más segura'), price: 7_500, cards: 5, odds: [[86, 0.04], [80, 0.35], [71, 0.61]], legend: 0.015, idol: 0.05, sure: 86, promo: 0.12, foil: ['#f5b73b', '#7a4f0a'] },
  { id: 'attack', name: m('Sobre goleador'), detail: m('Cinco delanteros, uno de 86 o más seguro'), price: 10_000, cards: 5, odds: [[86, 0.05], [80, 0.32], [71, 0.63]], legend: 0.015, idol: 0.05, sure: 86, positions: ['DEL'], promo: 0.08, foil: ['#fb7185', '#7f1d1d'] },
  { id: 'creators', name: m('Sobre de creadores'), detail: m('Cinco centrocampistas, uno de 86 o más seguro'), price: 10_000, cards: 5, odds: [[86, 0.05], [80, 0.32], [71, 0.63]], legend: 0.015, idol: 0.05, sure: 86, positions: ['MED'], promo: 0.08, foil: ['#a3e635', '#2f5d0b'] },
  { id: 'wall', name: m('Sobre muralla'), detail: m('Porteros y defensas, uno de 86 o más seguro'), price: 10_000, cards: 5, odds: [[86, 0.05], [80, 0.32], [71, 0.63]], legend: 0.015, idol: 0.05, sure: 86, positions: ['POR', 'DEF'], promo: 0.08, foil: ['#94a3b8', '#0f2a4a'] },
  { id: 'elite', name: m('Sobre de élite'), detail: m('Tres cartas, todas de 86 o más'), price: 35_000, cards: 3, odds: [[90, 0.05], [88, 0.17], [86, 0.78]], legend: 0.03, idol: 0.07, promo: 0.12, foil: ['#f43f5e', '#3f0720'] },
  { id: 'idols', name: m('Sobre de ídolos'), detail: m('Tres cartas y un ídolo seguro'), price: 60_000, cards: 3, odds: [[86, 0.08], [80, 0.92]], legend: 0.01, idol: 0, sureIdol: true, promo: 0.08, foil: ['#ff8a1f', '#7a1460'] },
  { id: 'stars', name: m('Sobre de estrellas'), detail: m('Cinco cartas de 80 o más y opción alta de leyenda'), price: 50_000, cards: 5, odds: [[88, 0.07], [86, 0.13], [80, 0.8]], legend: 0.06, idol: 0.12, sure: 88, promo: 0.2, foil: ['#ff4d6a', '#5b0a1c'] },
  { id: 'legend', name: m('Sobre de leyenda'), detail: m('Una leyenda que todavía no tienes'), price: 100_000, cards: 1, odds: [[0, 1]], legend: 1, idol: 0, foil: ['#8ff4ff', '#3b1d99'] },
];

/** El player pick de quien pierde la final: tres figuras, casi siempre sin ídolo y nunca leyenda */
export const RUNNER: PackType = {
  id: 'runner', name: m('Premio de subcampeón'), detail: m('Salen tres figuras de 86 o más que aún no tienes. Solo puedes quedarte con una.'),
  price: 0, cards: 3, odds: [[90, 0.03], [88, 0.12], [86, 0.85]], legend: 0, idol: 0.06, foil: ['#e2e8f0', '#33415c'],
};
/** El sobre de quien cae en semifinales: el de plata, gratis */
export const SEMI: PackType = { ...PACKS.find((p) => p.id === 'silver')!, id: 'semi', name: m('Premio de semifinalista'), price: 0 };

/** Las cartas de un sobre. El de leyenda prefiere una que no tengas. */
export function openPack<T extends { id: string; position: string; idol?: number; promo?: Promo }>(
  pack: PackType, pool: T[], rating: (p: T) => number, owned: Set<string>, rng: Rng = Math.random,
): T[] {
  if (pack.positions) pool = pool.filter((p) => pack.positions!.includes(p.position));
  if (pack.league) pool = pool.filter((p) => groupOf(p as unknown as GamePlayer) === pack.league);
  if (pack.id === 'legend') {
    const legends = pool.filter((p) => isTopCard(p));
    const missing = legends.filter((p) => !owned.has(p.id));
    return shuffle(missing.length ? missing : legends, rng).slice(0, 1);
  }
  const anyone = () => true;
  const stock = pack.only ? pool.filter((p) => !p.promo || p.promo === pack.only) : pool;
  const wants = Array<string>(pack.cards).fill('any');
  const cards = drawPack(stock, rating, wants, new Set(), pack.odds, pack.legend, rng, anyone, pack.idol, pack.promo);
  if (pack.sure && !cards.some((p) => rating(p) >= pack.sure!)) {
    const [good] = drawPack(stock, rating, ['any'], new Set(cards.map((p) => personId(p.id))), [[pack.sure, 1]], 0, rng, anyone);
    // Se cambia la peor de las normales: una especial no se quita
    const plain = cards.flatMap((p, i) => (isTopCard(p) || p.idol || p.promo ? [] : [i]));
    if (good && plain.length) cards[plain.reduce((low, i) => (rating(cards[i]) < rating(cards[low]) ? i : low))] = good;
  }
  if (pack.sureIdol && !cards.some((p) => p.idol)) {
    const [idol] = shuffle(pool.filter((p) => !!p.idol && !cards.some((c) => c.id === p.id)), rng);
    // Sale por la peor que no sea leyenda
    const out = cards.reduce((low, p, i) => (!isTopCard(p) && (low < 0 || rating(p) < rating(cards[low])) ? i : low), -1);
    if (idol && out >= 0) cards[out] = idol;
  }
  if (pack.surePromo && !cards.some((p) => p.promo === 'xmas')) {
    const inside = new Set(cards.map((c) => baseId(c.id)));
    const [promo] = shuffle(pool.filter((p) => p.promo === 'xmas' && !inside.has(baseId(p.id))), rng);
    // Sale por la peor normal
    const out = cards.reduce((low, p, i) => (!isTopCard(p) && !p.idol && !p.promo && (low < 0 || rating(p) < rating(cards[low])) ? i : low), -1);
    if (promo && out >= 0) cards[out] = promo;
  }
  // De mayor a menor media; a igual media, la leyenda delante
  return cards.sort((a, b) => rating(b) - rating(a) || Number(isTopCard(b)) - Number(isTopCard(a)));
}

/** Un sobre que solo está un tiempo y del que se pueden comprar unos pocos */
export interface Special extends PackType {
  /** La etiqueta de cuánto dura */
  tag: string;
  /** Compras por periodo */
  limit: number;
  /** Cada periodo cuenta sus compras aparte */
  period: string;
  /** Falso mientras no ha llegado su hora */
  open: boolean;
  /** Cuándo se acaba o, si aún no ha llegado, cuándo empieza */
  until: number;
}

/** Cada semana, una de las cinco grandes ligas */
const WEEKS: [league: string, name: string][] = [
  ['esp.1', m('Semana LaLiga')], ['eng.1', m('Semana Premier')], ['ita.1', m('Semana Serie A')],
  ['ger.1', m('Semana Bundesliga')], ['fra.1', m('Semana Ligue 1')],
];

const monthName = (month: number) => (month === 11 ? m('Sobre de Navidad') : month === 0 ? m('Sobre de Año Nuevo') : month === 5 || month === 6 ? m('Sobre de verano') : m('Sobre del mes'));

/** Los sobres de tiempo limitado que tocan en este momento, con la hora de quien juega. */
export function specials(now: Date = new Date()): Special[] {
  const [y, mo, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
  /** Medianoche de aquí a `days` días */
  const day = (days: number) => new Date(y, mo, d + days);
  // La semana empieza el lunes
  const since = (now.getDay() + 6) % 7;
  const monday = day(-since);
  const nextMonday = day(7 - since);
  const friday = day(4 - since);
  const week = Math.round(monday.getTime() / 604_800_000);
  const [league, weekName] = WEEKS[((week % WEEKS.length) + WEEKS.length) % WEEKS.length];
  // El relámpago cambia cada cuatro horas
  const slot = Math.floor(now.getHours() / 4) * 4;
  const flashEnd = new Date(y, mo, d, slot + 4);
  const weekend = now >= friday;
  return [
    {
      id: 'flash', tag: m('Relámpago'), name: m('Sobre relámpago'), detail: m('Tres cartas de 86 o más, más barato que nunca'), price: 20_000, cards: 3,
      odds: [[90, 0.05], [88, 0.15], [86, 0.8]], legend: 0.05, idol: 0.12, promo: 0.12, foil: ['#fde047', '#6d28d9'],
      limit: 1, period: `flash:${y}-${mo}-${d}-${slot}`, open: true, until: flashEnd.getTime(),
    },
    {
      id: 'week', tag: m('Esta semana'), name: weekName, detail: m('Cinco cartas de esa liga, una de 86 o más segura'), price: 7_500, cards: 5,
      odds: [[86, 0.05], [80, 0.35], [71, 0.6]], legend: 0, idol: 0.06, promo: 0.08, sure: 86, league, foil: ['#22d3ee', '#0b3b7a'],
      limit: 5, period: `week:${week}`, open: true, until: nextMonday.getTime(),
    },
    {
      id: 'weekend', tag: m('Fin de semana'), name: m('Finde de leyendas'), detail: m('Tres cartas, un ídolo seguro y media opción de leyenda'), price: 75_000, cards: 3,
      odds: [[88, 0.15], [86, 0.85]], legend: 0.2, idol: 0, promo: 0.08, sureIdol: true, foil: ['#8ff4ff', '#7d1d9c'],
      limit: 2, period: `weekend:${week}`, open: weekend, until: (weekend ? nextMonday : friday).getTime(),
    },
    {
      id: 'month', tag: promoActive(now) ? m('Promo de Navidad') : m('Edición del mes'), name: monthName(mo),
      detail: promoActive(now) ? m('Cinco cartas y una carta de Navidad segura') : m('Cinco cartas, una de 88 o más y muchas opciones de figura'), price: 50_000, cards: 5,
      odds: [[88, 0.06], [86, 0.14], [80, 0.8]], legend: 0.08, idol: 0.18, promo: 0.12, sure: promoActive(now) ? undefined : 88, surePromo: promoActive(now),
      foil: promoActive(now) ? ['#d8f4ff', '#1b6aa8'] : ['#f9a8d4', '#1e3a8a'],
      limit: 3, period: `month:${y}-${mo}`, open: true, until: new Date(y, mo + 1, 1).getTime(),
    },
  ];
}

/** Lo que falta, en reloj: con días si queda más de uno */
export function countdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86_400);
  const two = (n: number) => String(n).padStart(2, '0');
  const clock = `${two(Math.floor(total / 3600) % 24)}:${two(Math.floor(total / 60) % 60)}:${two(total % 60)}`;
  return days ? `${days} d ${clock}` : clock;
}

/** Cuántas cartas se ofrecen en el player pick del campeón */
export const PICKS = 4;

/** El player pick del campeón: cuatro entre leyendas e ídolos que no tengas, mitad y mitad mientras queden de las dos. */
export function championPick<T extends { id: string; idol?: number }>(pool: T[], owned: Set<string>, rng: Rng = Math.random): T[] {
  const missing = pool.filter((p) => (isTopCard(p) || !!p.idol) && !owned.has(p.id));
  const legends = shuffle(missing.filter((p) => isTopCard(p)), rng);
  const idols = shuffle(missing.filter((p) => !isTopCard(p)), rng);
  const half = [...legends.slice(0, PICKS / 2), ...idols.slice(0, PICKS / 2)];
  const rest = [...legends.slice(PICKS / 2), ...idols.slice(PICKS / 2)];
  return shuffle([...half, ...rest.slice(0, PICKS - half.length)], rng);
}

/** Las monedas que devuelve una carta repetida */
export const spare = (rating: number, legend: boolean) => (legend ? 1500 : rating >= 90 ? 625 : rating >= 86 ? 300 : rating >= 80 ? 125 : rating >= 71 ? 50 : 25);

/** Un player pick de la tienda: salen unas cartas que no tienes y te quedas con una */
export interface PlayerPick {
  id: PickId;
  name: string;
  detail: string;
  price: number;
  /** Entre cuántas eliges */
  cards: number;
  foil: [string, string];
}

export const PLAYER_PICKS: PlayerPick[] = [
  { id: 'pick_gold', name: m('Player pick de oro'), detail: m('Elige 1 de 3 oros de 84 o más'), price: 12_000, cards: 3, foil: ['#f5b73b', '#7a4f0a'] },
  { id: 'pick_stars', name: m('Player pick de figuras'), detail: m('Elige 1 de 3 figuras de 87 o más'), price: 40_000, cards: 3, foil: ['#ff4d6a', '#5b0a1c'] },
  { id: 'pick_promo', name: m('Player pick de promo'), detail: m('Elige 1 de 3 cartas de promo'), price: 55_000, cards: 3, foil: ['#9fdcff', '#1b4f9e'] },
  { id: 'pick_idol', name: m('Player pick de ídolo'), detail: m('Elige 1 de 2 ídolos'), price: 80_000, cards: 2, foil: ['#ff8a1f', '#7a1460'] },
  { id: 'pick_legend', name: m('Player pick de leyenda'), detail: m('Elige 1 de 3 leyendas'), price: 100_000, cards: 3, foil: ['#8ff4ff', '#3b1d99'] },
];

export const isPick = (id: string): id is PickId => PLAYER_PICKS.some((p) => p.id === id);

/** Qué cartas pueden salir en cada player pick */
export function pickFits<T extends { id: string; idol?: number; promo?: Promo }>(id: PickId, p: T, rating: (p: T) => number): boolean {
  const special = isTopCard(p) || !!p.idol;
  if (id === 'pick_legend') return isTopCard(p);
  if (id === 'pick_idol') return !!p.idol && !isTopCard(p);
  if (id === 'pick_promo') return !!p.promo && !special;
  if (id === 'pick_stars') return !special && rating(p) >= 87;
  return !special && !p.promo && rating(p) >= 84;
}

/** Las cartas de un player pick: de las que no tienes, sin repetir persona */
export function playerPick<T extends { id: string; idol?: number; promo?: Promo }>(id: PickId, pool: T[], rating: (p: T) => number, owned: Set<string>, rng: Rng = Math.random): T[] {
  const size = PLAYER_PICKS.find((p) => p.id === id)!.cards;
  const fits = pool.filter((p) => pickFits(id, p, rating));
  const missing = fits.filter((p) => !owned.has(p.id));
  const out: T[] = [];
  const people = new Set<string>();
  for (const p of shuffle(missing.length >= size ? missing : fits, rng)) {
    if (people.has(personId(p.id))) continue;
    people.add(personId(p.id));
    out.push(p);
    if (out.length === size) break;
  }
  return out;
}
