/*
 * Un penalti jugado en el campo de 3D: el tuyo, que sale del gesto, y el del rival, que paras
 * tocando adónde te tiras. Es lo mismo en el juego de Penaltis y en Tu carrera.
 */
import type { Rng } from '../lib/core';
import { m } from '../i18n';
import type { PenaltyResult, Zone } from './arcade';
import { takePenalty, zoneOf } from './penalty';
import { rivalShot } from './shootout';
import { fromUnits, GOAL, PENALTY_CAM, PENALTY_SPOT, PENALTY_Z, penaltyFlight, swipePower, swipeTarget, toUnits, type Flight, type Swipe } from './shot3d';

export interface PenaltyMove {
  flight: Flight;
  keeper: { x: number; y: number; wait: number };
}

export const PENALTY_STAGE = { cam: PENALTY_CAM, goalZ: PENALTY_Z, ball: PENALTY_SPOT, keeperX: 0 };

/** Centro de cada zona de la portería, en las medidas de la lógica del penalti. */
const spot = (z: Zone) => ({ x: [-33, 0, 33][z.col], y: z.row === 1 ? -30 : -10 });
/** Un punto dentro de los palos. */
const inside = (p: { x: number; y: number }) => ({ x: Math.max(-45, Math.min(45, p.x)), y: Math.max(-36, Math.min(-4, p.y)) });
/** Un punto cualquiera de una zona, para que el rival no tire siempre al mismo sitio. */
const somewhere = (z: Zone, rng: Rng) => inside({ x: spot(z).x + (rng() - 0.5) * 18, y: spot(z).y + (rng() - 0.5) * 12 });

/** Chutas tú: el gesto da la puntería, la fuerza y el efecto. */
export function strike({ swipe, width, rating, keeperRating, history }: {
  swipe: Swipe;
  width: number;
  rating: number;
  keeperRating: number;
  history: Zone[];
}, rng: Rng = Math.random) {
  const aim = toUnits(swipeTarget(PENALTY_CAM, width, PENALTY_SPOT, swipe, PENALTY_Z));
  const power = swipePower(swipe.speed);
  const outcome = takePenalty({ aim, power, rating, keeperRating, history }, rng);
  const saved = outcome.result === 'parada';
  let to = fromUnits(outcome.end);
  if (outcome.post) to = Math.abs(outcome.end.x) > 47 ? { x: Math.sign(to.x) * GOAL.half, y: to.y } : { x: to.x, y: GOAL.height };
  const hands = saved ? to : fromUnits(spot(outcome.keeper));
  const move: PenaltyMove = { flight: penaltyFlight(to, power, swipe.curve, outcome.post ? 'poste' : outcome.result), keeper: { ...hands, wait: 0.07 } };
  return { aim, zone: zoneOf(aim), power, result: outcome.result as PenaltyResult, move };
}

/** Chuta el rival y tú te tiras donde has tocado. */
export function stop(point: { x: number; y: number }, rng: Rng = Math.random) {
  const where = inside(toUnits(point));
  const outcome = rivalShot(zoneOf(where), rng);
  const aimed = somewhere(outcome.aim, rng);
  const to = outcome.result === 'parada' ? fromUnits(where)
    : outcome.result === 'fuera' ? { x: aimed.x * 0.06, y: GOAL.height + 0.7 }
    : fromUnits(aimed);
  const move: PenaltyMove = { flight: penaltyFlight(to, 72, (rng() - 0.5) * 0.6, outcome.result), keeper: { ...fromUnits(where), wait: 0.04 } };
  return { result: outcome.result, move };
}

const TEXT: Record<PenaltyResult, string> = { gol: m('¡Gol!'), parada: m('¡Paradón!'), fuera: m('Fuera') };

/** Lo que dice el letrero cuando llega el balón; sin traducir. */
export const verdictOf = (flight: Flight, result: PenaltyResult): string =>
  flight.result === 'poste' ? m('¡Al palo!') : result === 'fuera' && flight.to.y > GOAL.height ? m('Por encima') : TEXT[result];
