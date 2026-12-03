/*
 * Los lanzamientos en tres dimensiones: la cámara detrás del balón, el gesto del dedo convertido
 * en tiro, el vuelo (con comba y rebotes) y qué pasa en una falta con su barrera y su portero.
 * Todo en metros: `x` a lo ancho, `y` hacia arriba y `z` desde el balón hacia la portería.
 */
import type { Rng } from '../lib/core';

export interface V3 {
  x: number;
  y: number;
  z: number;
}

export const GOAL = { half: 3.66, height: 2.44, depth: 1.9 };
export const BALL_R = 0.11;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const skillOf = (rating: number) => clamp((rating - 60) / 35, 0, 1);

/* ---------------------------------------------------------------- Cámara */

export interface Cam extends V3 {
  /** Giro a los lados, en radianes */
  yaw: number;
  /** Distancia focal y altura del horizonte, en anchos de pantalla */
  focal: number;
  horizon: number;
}

export interface Screen {
  x: number;
  y: number;
  /** Cuántos píxeles mide un metro a esa distancia */
  k: number;
  depth: number;
}

export function project(cam: Cam, width: number, p: V3): Screen {
  const dx = p.x - cam.x;
  const dz = p.z - cam.z;
  const cos = Math.cos(cam.yaw);
  const sin = Math.sin(cam.yaw);
  const side = dx * cos - dz * sin;
  const depth = dx * sin + dz * cos;
  const k = (cam.focal * width) / Math.max(0.2, depth);
  return { x: width / 2 + side * k, y: cam.horizon * width - (p.y - cam.y) * k, k, depth };
}

/** El punto del plano vertical `z` que se ve en un punto de la pantalla */
export function onPlane(cam: Cam, width: number, at: { x: number; y: number }, z: number): { x: number; y: number } {
  const u = (at.x - width / 2) / (cam.focal * width);
  const cos = Math.cos(cam.yaw);
  const sin = Math.sin(cam.yaw);
  const dz = z - cam.z;
  const dx = (dz * (sin + u * cos)) / (cos - u * sin);
  const depth = dx * sin + dz * cos;
  return { x: cam.x + dx, y: cam.y + ((cam.horizon * width - at.y) * depth) / (cam.focal * width) };
}

export const PENALTY_SPOT: V3 = { x: 0, y: BALL_R, z: 0 };
export const PENALTY_Z = 11;
export const PENALTY_CAM: Cam = { x: 0, y: 2.35, z: -6.4, yaw: 0, focal: 2.05, horizon: 0.32 };

export function freeKickCam(ball: V3, goalZ: number): Cam {
  const yaw = Math.atan2(-ball.x, goalZ - ball.z);
  return { x: ball.x - Math.sin(yaw) * 6.4, y: 2.4, z: ball.z - Math.cos(yaw) * 6.4, yaw, focal: 2.35, horizon: 0.3 };
}

/* ---------------------------------------------------------------- El gesto */

export interface Touch {
  x: number;
  y: number;
  /** Milisegundos */
  t: number;
}

export interface Swipe {
  /** Dónde se ha levantado el dedo, en anchos de pantalla desde la esquina del campo */
  at: { x: number; y: number };
  /** Recorrido total, en anchos de pantalla */
  dx: number;
  dy: number;
  /** Anchos de pantalla por segundo */
  speed: number;
  /** -1 a 1: hacia qué lado se arquea */
  curve: number;
}

const apart = (a: Touch, b: Touch) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * El trozo del recorrido que cuenta: empieza cuando el dedo se pone en marcha (dudar antes no resta
 * fuerza) y acaba cuando deja de moverse, aunque se levante más tarde. La línea dibujada entra entera.
 */
export function strokeOf(path: Touch[]): Touch[] {
  let end = path.length - 1;
  while (end > 1 && apart(path[end - 1], path[path.length - 1]) < 4) end--;
  let start = 0;
  while (start < end - 1 && apart(path[start + 1], path[0]) < 6) start++;
  const stroke = path.slice(start, end + 1);
  // El sitio es el de levantar el dedo; la hora, la de cuando dejó de moverse
  if (stroke.length > 1) stroke[stroke.length - 1] = { ...path[path.length - 1], t: path[end].t };
  return stroke;
}

/** El dedo desde el balón hacia arriba. Un toque o un gesto hacia abajo no chutan. */
export function readSwipe(path: Touch[], width: number): Swipe | undefined {
  if (path.length < 2) return undefined;
  const a = path[0];
  const b = path[path.length - 1];
  const dx = (b.x - a.x) / width;
  const dy = (b.y - a.y) / width;
  const chord = Math.hypot(dx, dy);
  if (dy > -0.08 || chord < 0.1) return undefined;
  // La fuerza sale de cómo acaba el gesto; el dibujo entero solo decide la comba
  const last = path.filter((p) => b.t - p.t < 600);
  const end = last.length > 1 ? last : path;
  let length = 0;
  end.forEach((p, i) => {
    if (i) length += apart(p, end[i - 1]) / width;
  });
  let bulge = 0;
  path.forEach((p) => {
    // Cuánto se separa de la recta, con signo: positivo, hacia la derecha
    const off = (dx * ((p.y - a.y) / width) - dy * ((p.x - a.x) / width)) / chord;
    if (Math.abs(off) > Math.abs(bulge)) bulge = off;
  });
  const seconds = Math.max(0.06, (b.t - end[0].t) / 1000);
  // Un temblor del dedo no es comba
  const curve = clamp((bulge / chord) * 4, -1, 1);
  return { at: { x: b.x / width, y: b.y / width }, dx, dy, speed: length / seconds, curve: Math.abs(curve) < 0.12 ? 0 : curve };
}

/** La fuerza, de la velocidad del gesto: un golpe de dedo normal cae en el tramo bueno; solo uno a lo bruto se pasa */
export const swipePower = (speed: number) => Math.round(clamp(speed < 1.5 ? 20 + speed * 26 : 59 + (speed - 1.5) * 7, 20, 100));

/** Cuánto se alarga, como mucho, un golpe de dedo corto */
const STRETCH = 1.6;
/**
 * El balón va adonde se suelta el dedo, empiece donde empiece el gesto. Si se queda corto, antes de
 * llegar a la portería, se alarga desde el balón hasta la parte baja de ella. Un golpecito que no
 * llega a pasar por encima del balón vale por su dirección, como si hubiera salido de él.
 */
export function swipeTarget(cam: Cam, width: number, ball: V3, swipe: Swipe, goalZ: number) {
  const from = project(cam, width, ball);
  const over = from.y - swipe.at.y * width > width * 0.08;
  const vx = over ? swipe.at.x * width - from.x : swipe.dx * width;
  const vy = over ? swipe.at.y * width - from.y : swipe.dy * width;
  const low = from.y - project(cam, width, { x: 0, y: 0.35, z: goalZ }).y;
  const reach = clamp(low / -vy, 1, STRETCH);
  const spot = onPlane(cam, width, { x: from.x + vx * reach, y: from.y + vy * reach }, goalZ);
  return { x: clamp(spot.x, -7, 7), y: clamp(spot.y, BALL_R, 4.5) };
}

/* ---------------------------------------------------------------- Vuelo */

export type ShotResult = 'diana' | 'gol' | 'parada' | 'barrera' | 'poste' | 'fuera';

export interface Flight {
  from: V3;
  to: { x: number; y: number };
  goalZ: number;
  /** Cuánto se abre la comba por el camino, en metros */
  bend: number;
  /** Cuánto se eleva por encima de la recta, en metros */
  loft: number;
  /** Segundos hasta la portería */
  duration: number;
  /** Hasta dónde llega antes de chocar: 1 es la portería */
  stop: number;
  result: ShotResult;
}

export function pathAt(f: Flight, s: number): V3 {
  return {
    x: lerp(f.from.x, f.to.x, s) + f.bend * Math.sin(Math.PI * clamp(s, 0, 1)),
    y: Math.max(BALL_R, lerp(f.from.y, f.to.y, s) + f.loft * 4 * s * (1 - s)),
    z: lerp(f.from.z, f.goalZ, s),
  };
}

/** Sale rápido y se frena un poco: cuánto camino lleva en cada instante */
const eased = (k: number) => k * (1.18 - 0.18 * k);
/** Cuándo llega a donde choca */
export function impactTime(f: Flight): number {
  return f.duration * ((1.18 - Math.sqrt(1.18 * 1.18 - 0.72 * f.stop)) / 0.36);
}

/** Dónde está el balón `time` segundos después de golpearlo, incluidos los rebotes */
export function ballAt(f: Flight, time: number): V3 {
  const hit = impactTime(f);
  if (time <= hit) return pathAt(f, eased(Math.max(0, time) / f.duration));
  const at = pathAt(f, f.stop);
  const before = pathAt(f, f.stop - 0.03);
  const dt = 0.03 * f.duration;
  const v = { x: (at.x - before.x) / dt, y: (at.y - before.y) / dt, z: (at.z - before.z) / dt };
  const side = Math.sign(at.x) || 1;
  const out = {
    diana: { x: v.x * 0.15, y: v.y * 0.1, z: v.z * 0.22 },
    gol: { x: v.x * 0.15, y: v.y * 0.1, z: v.z * 0.22 },
    parada: { x: side * 3.4, y: 2.4, z: -v.z * 0.16 },
    barrera: { x: v.x * -0.2 + side * 1.2, y: 3, z: -v.z * 0.18 },
    poste: { x: -side * 2.8, y: v.y * 0.25 + 1, z: -v.z * 0.3 },
    fuera: v,
  }[f.result];
  const t = time - hit;
  const fall = at.y + out.y * t - 4.9 * t * t;
  // En el suelo se queda rodando, cada vez más despacio
  const roll = fall > BALL_R ? t : t * 0.55 + Math.min(t, 0.4) * 0.3;
  const p = { x: at.x + out.x * roll, y: Math.max(BALL_R, fall), z: at.z + out.z * roll };
  if (f.result === 'gol' || f.result === 'diana') {
    // La red lo recoge
    return { x: clamp(p.x, -GOAL.half + BALL_R, GOAL.half - BALL_R), y: p.y, z: Math.min(f.goalZ + GOAL.depth - 0.25, p.z) };
  }
  if (f.result === 'fuera') return { ...p, z: Math.min(f.goalZ + 4.5, p.z) };
  return p;
}

/* ---------------------------------------------------------------- Penalti */

/** La portería en las medidas de la lógica del penalti: de -50 a 50 y 40 de alto, `y` negativa */
export const toUnits = (p: { x: number; y: number }) => ({ x: (p.x / GOAL.half) * 50, y: (-p.y / GOAL.height) * 40 });
export const fromUnits = (p: { x: number; y: number }) => ({ x: (p.x / 50) * GOAL.half, y: Math.max(BALL_R, (-p.y / 40) * GOAL.height) });

export function penaltyFlight(to: { x: number; y: number }, power: number, curve: number, result: ShotResult): Flight {
  return {
    from: PENALTY_SPOT, to, goalZ: PENALTY_Z, bend: curve * 0.7, loft: power < 45 ? 0.35 : 0.1,
    duration: lerp(0.85, 0.42, power / 100), stop: result === 'parada' ? 0.96 : 1, result,
  };
}

/* ---------------------------------------------------------------- Falta directa */

export type WallMove = 'firme' | 'salta' | 'adelanta';

export interface FreeKick {
  ball: V3;
  goalZ: number;
  /** La barrera: a qué distancia y dónde está cada uno */
  wall: { z: number; xs: number[] };
  keeperX: number;
}

/** Cuánto mide quien está en la barrera, y cuánto sube al saltar */
export const WALL = { height: 1.84, jump: 0.42, width: 0.56 };

export function newFreeKick(rng: Rng = Math.random): FreeKick {
  const distance = 18 + Math.round(rng() * 6);
  const near = rng() < 0.5 ? -1 : 1;
  const ball = { x: near * (1 + rng() * 5), y: BALL_R, z: 0 };
  const count = distance < 21 ? 4 : 3;
  // La barrera tapa el palo de su lado
  const z = 9.15;
  const centre = lerp(ball.x, near * 2, z / distance);
  const xs = Array.from({ length: count }, (_, i) => centre + (i - (count - 1) / 2) * WALL.width);
  return { ball, goalZ: distance, wall: { z, xs }, keeperX: -near * 0.85 };
}

/** La barrera en el momento del golpeo: la que se adelanta, además, se cierra hacia el centro */
export function wallDuring(kick: FreeKick, move: WallMove) {
  const shift = move === 'adelanta' ? -Math.sign(kick.ball.x) * 0.3 : 0;
  return { z: kick.wall.z - (move === 'adelanta' ? 1.1 : 0), xs: kick.wall.xs.map((x) => x + shift), jumps: move === 'salta' };
}

export const KICK_POINTS: Record<ShotResult, number> = { diana: 200, gol: 100, parada: 0, barrera: 0, poste: 0, fuera: 0 };

export function takeFreeKick({ kick, target, power, curve, rating, keeperRating, move }: {
  kick: FreeKick;
  target: { x: number; y: number };
  power: number;
  curve: number;
  rating: number;
  keeperRating: number;
  move: WallMove;
}, rng: Rng = Math.random): Flight & { keeper: { x: number; y: number; wait: number } } {
  // Se va poco de donde se apunta: algo más quien lanza peor, y bastante si se le pega a lo bruto
  const spread = (1 - skillOf(rating)) * 0.2 + 0.06 + Math.max(0, power - 90) * 0.03;
  const angle = rng() * Math.PI * 2;
  const far = Math.sqrt(rng()) * spread;
  const to = {
    x: target.x + Math.cos(angle) * far,
    y: Math.max(BALL_R, target.y + Math.sin(angle) * far + Math.max(0, power - 92) * 0.06),
  };
  const flight: Flight = {
    from: kick.ball, to, goalZ: kick.goalZ,
    bend: curve * 1.9,
    // Apuntando abajo sale raso; arriba, bombeada por encima de la barrera
    loft: lerp(2.3, 1.2, power / 100) * clamp((to.y - 0.1) / 1.1, 0.08, 1),
    duration: lerp(1.3, 0.72, power / 100) * (kick.goalZ / 20),
    stop: 1,
    result: 'fuera',
  };
  const skill = skillOf(keeperRating);
  const wait = 0.36 - skill * 0.14;
  const keeper = { x: Math.sign(to.x - kick.keeperX) * Math.min(Math.abs(to.x - kick.keeperX), 3) + kick.keeperX, y: clamp(to.y, 0.3, 2.3), wait };

  const wall = wallDuring(kick, move);
  const s = (wall.z - kick.ball.z) / (kick.goalZ - kick.ball.z);
  const pass = pathAt(flight, s);
  const bottom = wall.jumps ? WALL.jump : 0;
  const blocked = wall.xs.some((x) => Math.abs(pass.x - x) < WALL.width / 2 + BALL_R * 0.5) && pass.y + BALL_R > bottom && pass.y - BALL_R < WALL.height + bottom;
  if (blocked) return { ...flight, stop: s, result: 'barrera', keeper: { x: kick.keeperX, y: 1, wait } };

  const ax = Math.abs(to.x);
  const post = (ax >= GOAL.half - 0.09 && ax <= GOAL.half + 0.13 && to.y <= GOAL.height + 0.1) || (ax <= GOAL.half + 0.13 && to.y >= GOAL.height - 0.07 && to.y <= GOAL.height + 0.12);
  if (post) return { ...flight, result: 'poste', keeper };
  if (ax > GOAL.half || to.y > GOAL.height) return { ...flight, result: 'fuera', keeper };

  const reach = Math.max(0, flight.duration - wait) * (2.4 + skill * 1.5) + 0.75;
  const need = Math.hypot(to.x - kick.keeperX, (to.y - 1.1) * 1.2);
  // No siempre llega igual: a veces vuela de más y a veces se queda corto
  if (power < 28 || need < reach * (0.5 + rng() * 1.2)) return { ...flight, stop: 0.97, result: 'parada', keeper: { x: to.x, y: to.y, wait } };
  const corner = ax > 2.7 && to.y > 1.65;
  return { ...flight, result: corner ? 'diana' : 'gol', keeper };
}
