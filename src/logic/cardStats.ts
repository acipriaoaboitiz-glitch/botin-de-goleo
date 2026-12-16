/*
 * Las seis estadísticas de la carta, como en el FIFA: ritmo, tiro, pase, regate, defensa y físico
 * (y las del portero). No hay datos reales: salen de la media y del puesto, con un pellizco propio de cada
 * jugador que siempre es el mismo (su carta de una promo sube lo mismo que su media).
 */
import type { Spot } from '../data/formations';
import { m } from '../i18n';
import { baseId } from '../data/promo';
import { RETIRED_STATS, STAR_STATS } from '../data/realStats';
import { normalize } from '../lib/core';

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

const STARS = new Map(Object.entries(STAR_STATS).map(([name, stats]) => [normalize(name), stats]));

/** Por encima de 90 cuesta cada punto: así no sale una carta llena de 99 */
const soften = (v: number) => (v > 90 ? 90 + (v - 90) * 0.5 : v);
const fit = (v: number) => Math.max(25, Math.min(99, Math.round(v)));

export function statsOf(player: { id: string; name?: string }, spot: Spot, rating: number): { labels: string[]; values: number[] } {
  const id = baseId(player.id);
  const labels = spot === 'POR' ? KEEPER_STATS : FIELD_STATS;
  // Las conocidas, puestas a mano; las estrellas suben o bajan con su media (promos, ídolos)
  const retired = /^(leg|ido):/.test(id) ? RETIRED_STATS[id.slice(4)] : undefined;
  if (retired) return { labels, values: retired.map(fit) };
  const star = player.name ? STARS.get(normalize(player.name)) : undefined;
  if (star) return { labels, values: star.slice(1).map((v) => fit(v + rating - star[0])) };
  const values = PROFILE[spot].map((offset, i) => fit(soften(rating + offset + (noise(id, i) - 0.5) * 9)));
  return { labels, values };
}

/** Cada estadística de la carta, desglosada en sus atributos como en la ficha del FIFA */
const FIELD_PARTS = [
  [m('Aceleración'), m('Velocidad punta')],
  [m('Colocación'), m('Definición'), m('Potencia'), m('Tiros lejanos'), m('Voleas'), m('Penaltis')],
  [m('Visión'), m('Centros'), m('Precisión en faltas'), m('Pase corto'), m('Pase largo'), m('Efecto')],
  [m('Agilidad'), m('Equilibrio'), m('Reacciones'), m('Control del balón'), m('Regate'), m('Compostura')],
  [m('Intercepciones'), m('Cabezazo'), m('Marcaje'), m('Entrada de pie'), m('Entrada agresiva')],
  [m('Salto'), m('Resistencia'), m('Fuerza'), m('Agresividad')],
];
const KEEPER_PARTS = [[m('Estirada')], [m('Paradas')], [m('Saque')], [m('Reflejos')], [m('Aceleración'), m('Velocidad punta')], [m('Colocación')]];
const FIELD_NAMES = [m('Ritmo'), m('Tiro'), m('Pase'), m('Regate'), m('Defensa'), m('Físico')];
const KEEPER_NAMES = [m('Estirada'), m('Paradas'), m('Saque'), m('Reflejos'), m('Velocidad'), m('Colocación')];

export interface StatGroup {
  short: string;
  name: string;
  value: number;
  parts: { name: string; value: number }[];
}

export interface CardDetail {
  groups: StatGroup[];
  /** Pie bueno: derecho o izquierdo */
  foot: 'R' | 'L';
  /** Filigranas y pierna mala, de una a cinco estrellas */
  skills: number;
  weak: number;
}

const clamp = (v: number) => Math.max(20, Math.min(99, Math.round(v)));

export function detailOf(player: { id: string }, spot: Spot, rating: number): CardDetail {
  const id = baseId(player.id);
  const { labels, values } = statsOf(player, spot, rating);
  const keeper = spot === 'POR';
  const parts = keeper ? KEEPER_PARTS : FIELD_PARTS;
  const names = keeper ? KEEPER_NAMES : FIELD_NAMES;
  const groups = values.map((value, g) => {
    const list = parts[g];
    const raw = list.map((_, k) => (list.length === 1 ? 0 : (noise(id, 10 + g * 7 + k) - 0.5) * 16));
    // Los atributos rodean a la estadística: su media es la de la carta
    const mean = raw.reduce((a, b) => a + b, 0) / raw.length;
    return { short: labels[g], name: names[g], value, parts: list.map((name, k) => ({ name, value: clamp(value + raw[k] - mean) })) };
  });
  const lefty = spot === 'LI' || spot === 'MI' || spot === 'EI' ? noise(id, 90) < 0.55 : noise(id, 90) < 0.2;
  const dribble = keeper ? 0 : values[3];
  const skills = keeper ? 1 : dribble >= 86 ? 5 - Number(noise(id, 91) < 0.4) : dribble >= 78 ? 4 - Number(noise(id, 91) < 0.3) : dribble >= 66 ? 3 - Number(noise(id, 91) < 0.3) : 2;
  const weak = 2 + Math.floor(noise(id, 92) * (rating >= 85 ? 3.99 : 3));
  return { groups, foot: lefty ? 'L' : 'R', skills, weak };
}
