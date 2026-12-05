/*
 * Los sobres del draft: se compran con las monedas de los juegos y lo que sale se queda en tu
 * colección. Una carta repetida se cambia por unas monedas, siempre menos de lo que costó.
 */
import { isTopCard } from '../data/pools';
import { m } from '../i18n';
import { shuffle, type Rng } from '../lib/core';
import { personId, type PromoKind } from './promo';
import { drawPack, type Odds } from './ratings';

export type PackId = PromoKind | 'daily' | 'bronze' | 'silver' | 'gold' | 'stars' | 'legend';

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
  /** Probabilidad de que una sea de promo */
  promo: number;
  /** El sobre de una promo: no salen las cartas de las demás */
  only?: PromoKind;
  /** Al menos una de esta media */
  sure?: number;
  /** Colores del sobre: claro y oscuro */
  foil: [string, string];
}

export const PACKS: PackType[] = [
  { id: 'once', name: m('Sobre Once del Año'), detail: m('Promo: cinco cartas, una del Once del Año segura'), price: 600, cards: 5, odds: [[86, 0.2], [80, 0.6], [71, 0.2]], legend: 0.08, idol: 0.15, promo: 1, only: 'once', foil: ['#4a78f0', '#050c33'] },
  { id: 'navidad', name: m('Sobre de Navidad'), detail: m('Promo: cinco cartas, una de Navidad segura'), price: 250, cards: 5, odds: [[86, 0.08], [80, 0.42], [71, 0.5]], legend: 0.04, idol: 0.1, promo: 1, only: 'navidad', foil: ['#d8f4ff', '#1b6aa8'] },
  { id: 'goleadores', name: m('Sobre de goleadores'), detail: m('Promo: cinco cartas, un goleador seguro'), price: 250, cards: 5, odds: [[86, 0.08], [80, 0.42], [71, 0.5]], legend: 0.04, idol: 0.1, promo: 1, only: 'goleadores', foil: ['#ff9ad8', '#5a0d3c'] },
  { id: 'promesas', name: m('Sobre de promesas'), detail: m('Promo: cinco cartas, una promesa segura'), price: 250, cards: 5, odds: [[86, 0.08], [80, 0.42], [71, 0.5]], legend: 0.04, idol: 0.1, promo: 1, only: 'promesas', foil: ['#c9a6ff', '#15103a'] },
  { id: 'daily', name: m('Sobre del día'), detail: m('Cinco cartas gratis, una vez al día'), price: 0, cards: 5, odds: [[86, 0.02], [80, 0.12], [71, 0.36], [0, 0.5]], legend: 0.01, idol: 0.04, promo: 0.1, foil: ['#38bdf8', '#0c3a63'] },
  { id: 'bronze', name: m('Sobre de bronce'), detail: m('Cinco cartas, casi todas de bronce'), price: 30, cards: 5, odds: [[80, 0.03], [71, 0.17], [0, 0.8]], legend: 0, idol: 0, promo: 0.03, foil: ['#d08a52', '#4a2a14'] },
  { id: 'silver', name: m('Sobre de plata'), detail: m('Cinco cartas, una de 80 o más segura'), price: 80, cards: 5, odds: [[86, 0.04], [80, 0.2], [71, 0.76]], legend: 0.01, idol: 0.04, promo: 0.12, sure: 80, foil: ['#e2e8f0', '#475569'] },
  { id: 'gold', name: m('Sobre de oro'), detail: m('Cinco cartas, una de 86 o más segura'), price: 200, cards: 5, odds: [[86, 0.1], [80, 0.55], [71, 0.35]], legend: 0.05, idol: 0.15, promo: 0.3, sure: 86, foil: ['#f5b73b', '#7a4f0a'] },
  { id: 'stars', name: m('Sobre de estrellas'), detail: m('Cinco cartas de 80 o más y opción alta de leyenda'), price: 400, cards: 5, odds: [[88, 0.2], [86, 0.2], [80, 0.6]], legend: 0.18, idol: 0.35, promo: 0.5, sure: 88, foil: ['#ff4d6a', '#5b0a1c'] },
  { id: 'legend', name: m('Sobre de leyenda'), detail: m('Una leyenda que todavía no tienes'), price: 600, cards: 1, odds: [[0, 1]], legend: 1, idol: 0, promo: 0, foil: ['#8ff4ff', '#3b1d99'] },
];

/** Las cartas de un sobre. El de leyenda prefiere una que no tengas. */
export function openPack<T extends { id: string; position: string; idol?: number; promo?: number; campaign?: PromoKind }>(
  pack: PackType, pool: T[], rating: (p: T) => number, owned: Set<string>, rng: Rng = Math.random,
): T[] {
  if (pack.id === 'legend') {
    const legends = pool.filter((p) => isTopCard(p));
    const missing = legends.filter((p) => !owned.has(p.id));
    return shuffle(missing.length ? missing : legends, rng).slice(0, 1);
  }
  const anyone = () => true;
  const stock = pack.only ? pool.filter((p) => !p.promo || p.campaign === pack.only) : pool;
  const wants = Array<string>(pack.cards).fill('any');
  const cards = drawPack(stock, rating, wants, new Set(), pack.odds, pack.legend, rng, anyone, pack.idol, pack.promo);
  if (pack.sure && !cards.some((p) => rating(p) >= pack.sure!)) {
    const [good] = drawPack(stock, rating, ['any'], new Set(cards.map((p) => personId(p.id))), [[pack.sure, 1]], 0, rng, anyone);
    // Se cambia la peor de las normales: una especial no se quita
    const plain = cards.flatMap((p, i) => (isTopCard(p) || p.idol || p.promo ? [] : [i]));
    if (good && plain.length) cards[plain.reduce((low, i) => (rating(cards[i]) < rating(cards[low]) ? i : low))] = good;
  }
  // De mayor a menor media; a igual media, la leyenda delante
  return cards.sort((a, b) => rating(b) - rating(a) || Number(isTopCard(b)) - Number(isTopCard(a)));
}

/** Las monedas que devuelve una carta repetida */
export const spare = (rating: number, legend: boolean) => (legend ? 100 : rating >= 90 ? 40 : rating >= 86 ? 20 : rating >= 80 ? 8 : rating >= 71 ? 4 : 2);
