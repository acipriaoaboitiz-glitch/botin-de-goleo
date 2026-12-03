/*
 * El penalti con anillo de concentración: pones la mira, el anillo se cierra sobre ella y el
 * momento en que chutas da la fuerza. La media de quien lanza decide cuánto se desvía el balón,
 * y el portero va aprendiendo hacia dónde sueles tirar.
 * Medidas del dibujo: la portería va de -50 a 50 y mide 40 de alto (y negativa hacia arriba).
 */
import type { Rng } from '../lib/core';
import type { Zone } from './arcade';

export interface Spot {
  x: number;
  y: number;
}

/** El tramo bueno de fuerza: ni blando ni pasado */
export const SWEET = { from: 62, to: 82 };

/** Cuánto tarda el anillo en cerrarse del todo; luego vuelve a abrirse */
export const RING_MS = 1100;

/** La fuerza según el momento: 0 con el anillo abierto, 100 cerrado del todo, y vuelta. */
export function ringPower(elapsed: number): number {
  const phase = (elapsed % (RING_MS * 2)) / RING_MS;
  return Math.round((phase <= 1 ? phase : 2 - phase) * 100);
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Hasta dónde puede irse el balón de la mira: menos cuanto mejor es quien lanza y mejor la fuerza. */
export function scatter(rating: number, power: number): number {
  const skill = clamp((rating - 55) / 40, 0, 1);
  const base = 7.5 - 5.5 * skill;
  const off = power < SWEET.from ? (SWEET.from - power) * 0.04 : power > SWEET.to ? (power - SWEET.to) * 0.3 : 0;
  return base + off * (1.3 - skill * 0.6);
}

export const zoneOf = (p: Spot): Zone => ({ col: p.x < -16 ? 0 : p.x > 16 ? 2 : 1, row: p.y < -20 ? 1 : 0 });

/**
 * Adónde se tira el portero. De salida reparte como cualquiera; con tus últimos tiros delante,
 * se va inclinando hacia lo que sueles hacer, sin llegar a estar seguro nunca.
 */
export function keeperChoice(history: Zone[], rng: Rng = Math.random): Zone {
  const base = [0.4, 0.2, 0.4];
  const recent = history.slice(-12);
  const trust = Math.min(0.55, recent.length * 0.09);
  const cols = base.map((b, i) => b * (1 - trust) + (recent.length ? recent.filter((z) => z.col === i).length / recent.length : 0) * trust);
  const high = recent.length ? recent.filter((z) => z.row === 1).length / recent.length : 0;
  const up = 0.45 * (1 - trust) + high * trust;
  let roll = rng();
  const at = cols.findIndex((w) => (roll -= w) < 0);
  return { col: (at < 0 ? 2 : at) as Zone['col'], row: rng() < up ? 1 : 0 };
}

/** El lado al que más tiras, si ya se te nota */
export function habit(history: Zone[]): Zone['col'] | undefined {
  const recent = history.slice(-8);
  if (recent.length < 4) return undefined;
  return ([0, 1, 2] as const).find((col) => recent.filter((z) => z.col === col).length / recent.length >= 0.6);
}

export interface PenaltyShot {
  result: 'gol' | 'parada' | 'fuera';
  /** Dónde acaba el balón */
  end: Spot;
  keeper: Zone;
  /** Se ha estrellado en el palo o el larguero */
  post: boolean;
}

export function takePenalty({ aim, power, rating, keeperRating, history }: {
  aim: Spot;
  power: number;
  rating: number;
  keeperRating: number;
  history: Zone[];
}, rng: Rng = Math.random): PenaltyShot {
  const angle = rng() * Math.PI * 2;
  const far = Math.sqrt(rng()) * scatter(rating, power);
  // Pasado de fuerza, además, se levanta
  const lift = power > 88 ? (power - 88) * 1.1 : 0;
  const end = { x: aim.x + Math.cos(angle) * far, y: Math.min(-2, aim.y + Math.sin(angle) * far - lift) };
  const keeper = keeperChoice(history, rng);
  const out = Math.abs(end.x) > 50 || end.y < -40;
  const post = !out ? false : Math.abs(end.x) < 52.5 && end.y > -42.5;
  if (out || Math.abs(end.x) > 48.5 || end.y < -38.8) return { result: 'fuera', end, keeper, post: post || !out };
  // Tan flojo que llega a las manos
  if (power < 25) return { result: 'parada', end, keeper, post: false };
  const zone = zoneOf(end);
  if (keeper.col !== zone.col) return { result: 'gol', end, keeper, post: false };
  // La escuadra con fuerza no hay quien la saque
  if (Math.abs(end.x) > 38 && end.y < -30 && power >= SWEET.from) return { result: 'gol', end, keeper, post: false };
  const skill = clamp((keeperRating - 60) / 35, 0, 1);
  const hard = clamp((power - 30) / 60, 0, 1);
  const chance = keeper.row === zone.row ? 0.95 - hard * 0.4 + skill * 0.15 : 0.45 - hard * 0.35 + skill * 0.15;
  return { result: rng() < chance ? 'parada' : 'gol', end, keeper, post: false };
}
