/*
 * Las seis estadísticas de la carta, como en el FIFA: ritmo, tiro, pase, regate, defensa y físico
 * (y las del portero). No hay datos reales: salen de la media y del puesto, con un pellizco propio de cada
 * jugador que siempre es el mismo (su carta de una promo sube lo mismo que su media).
 */
import type { Spot } from '../data/formations';
import { m } from '../i18n';
import { baseId } from '../data/promo';

export const FIELD_STATS = [m('RIT'), m('TIR'), m('PAS'), m('REG'), m('DEF'), m('FÍS')];
export const KEEPER_STATS = [m('EST'), m('PAR'), m('SAQ'), m('REF'), m('VEL'), m('COL')];

/** Lo que cada puesto saca por encima o por debajo de su media */
const PROFILE: Record<Spot, number[]> = {
  POR: [2, 0, -12, 3, -38, -1],
  DFC: [-14, -36, -16, -20, 3, 4],
  LD: [4, -26, -6, -4, -3, -6],
  LI: [4, -26, -6, -4, -3, -6],
  MCD: [-12, -14, -1, -7, 1, 3],
  MC: [-6, -5, 3, 0, -14, -4],
  MCO: [-2, 0, 3, 4, -36, -14],
  MD: [5, -5, 0, 3, -28, -10],
  MI: [5, -5, 0, 3, -28, -10],
  ED: [6, -2, -4, 4, -42, -12],
  EI: [6, -2, -4, 4, -42, -12],
  DC: [1, 3, -9, 0, -46, 1],
};

/** Un número de 0 a 1 que siempre sale igual para el mismo jugador y estadística */
function noise(id: string, i: number) {
  let h = 2166136261 ^ i;
  for (let k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

export function statsOf(player: { id: string }, spot: Spot, rating: number): { labels: string[]; values: number[] } {
  const id = baseId(player.id);
  const values = PROFILE[spot].map((offset, i) => Math.max(25, Math.min(99, Math.round(rating + offset + (noise(id, i) - 0.5) * 9))));
  return { labels: spot === 'POR' ? KEEPER_STATS : FIELD_STATS, values };
}
