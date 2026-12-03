import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { ballAt, freeKickCam, GOAL, impactTime, newFreeKick, onPlane, PENALTY_CAM, PENALTY_SPOT, PENALTY_Z, penaltyFlight, project, readSwipe, strokeOf, swipePower, swipeTarget, takeFreeKick, type FreeKick, type Touch } from './shot3d';

const width = 360;
/** Un gesto recto (o arqueado), desde cerca del balón del penalti o desde donde se diga */
const gesture = (dx: number, dy: number, ms = 200, bulge = 0, from = { x: 180, y: 373 }): Touch[] =>
  Array.from({ length: 9 }, (_, i) => {
    const k = i / 8;
    return { x: from.x + dx * k + bulge * Math.sin(Math.PI * k), y: from.y + dy * k, t: ms * k };
  });
/** Sin dispersión: el azar siempre en el centro */
const still = () => 0;

describe('la cámara', () => {
  it('proyectar y deshacer dan el mismo punto, también de lado', () => {
    for (const cam of [PENALTY_CAM, freeKickCam({ x: 5, y: 0.11, z: 0 }, 22)]) {
      const point = { x: -2.5, y: 1.8, z: 22 };
      const back = onPlane(cam, width, project(cam, width, point), 22);
      expect(back.x).toBeCloseTo(point.x, 6);
      expect(back.y).toBeCloseTo(point.y, 6);
    }
  });

  it('en el penalti la portería y el balón caben en un móvil', () => {
    const left = project(PENALTY_CAM, width, { x: -GOAL.half, y: GOAL.height, z: PENALTY_Z });
    const ball = project(PENALTY_CAM, width, PENALTY_SPOT);
    expect(left.x).toBeGreaterThan(10);
    expect(ball.y).toBeLessThan(width * 1.2);
    expect(ball.y).toBeGreaterThan(left.y);
  });
});

describe('el gesto', () => {
  it('un toque o un gesto hacia abajo no chutan', () => {
    expect(readSwipe(gesture(0, -4), width)).toBeUndefined();
    expect(readSwipe(gesture(0, 120), width)).toBeUndefined();
  });

  it('cuanto más rápido, más fuerte; arqueado, con comba hacia ese lado', () => {
    const slow = readSwipe(gesture(0, -140, 600), width)!;
    const fast = readSwipe(gesture(0, -140, 120), width)!;
    expect(swipePower(fast.speed)).toBeGreaterThan(swipePower(slow.speed));
    expect(slow.curve).toBe(0);
    expect(readSwipe(gesture(0, -140, 200, 40), width)!.curve).toBeGreaterThan(0.5);
    expect(readSwipe(gesture(0, -140, 200, -40), width)!.curve).toBeLessThan(-0.5);
  });

  it('hacia arriba y a la izquierda se apunta a la escuadra izquierda', () => {
    const target = swipeTarget(PENALTY_CAM, width, PENALTY_SPOT, readSwipe(gesture(-130, -240), width)!, PENALTY_Z);
    expect(target.x).toBeLessThan(-2);
    expect(target.y).toBeGreaterThan(1.2);
    expect(target.y).toBeLessThan(GOAL.height);
  });

  it('el balón va adonde se suelta el dedo', () => {
    const from = project(PENALTY_CAM, width, PENALTY_SPOT);
    for (const aim of [{ x: -3, y: 2, z: PENALTY_Z }, { x: 0, y: 1.2, z: PENALTY_Z }, { x: 3.2, y: 0.5, z: PENALTY_Z }]) {
      const to = project(PENALTY_CAM, width, aim);
      const target = swipeTarget(PENALTY_CAM, width, PENALTY_SPOT, readSwipe(gesture(to.x - from.x, to.y - from.y, 200, 0, from), width)!, PENALTY_Z);
      expect(target.x).toBeCloseTo(aim.x, 5);
      expect(target.y).toBeCloseTo(aim.y, 5);
    }
  });

  it('en la falta, la línea puede dibujarse despacio, arqueada o empezar fuera del balón: va donde acaba', () => {
    const rng = seeded('punteria');
    for (let i = 0; i < 20; i++) {
      const kick = newFreeKick(rng);
      const cam = freeKickCam(kick.ball, kick.goalZ);
      const ball = project(cam, width, kick.ball);
      for (const aim of [{ x: -3, y: 2 }, { x: 2.5, y: 0.8 }]) {
        const to = project(cam, width, { ...aim, z: kick.goalZ });
        for (const [off, ms, bulge] of [[0, 1500, 0], [0, 900, 50], [30, 200, 0], [-30, 2500, -40]]) {
          const start = { x: ball.x + off, y: ball.y + Math.abs(off) };
          const path = gesture(to.x - start.x, to.y - start.y, ms, bulge, start);
          const target = swipeTarget(cam, width, kick.ball, readSwipe(strokeOf(path), width)!, kick.goalZ);
          expect(target.x).toBeCloseTo(aim.x, 5);
          expect(target.y).toBeCloseTo(aim.y, 5);
        }
      }
    }
  });

  it('un golpe corto se alarga hasta la parte baja de la portería', () => {
    const target = swipeTarget(PENALTY_CAM, width, PENALTY_SPOT, readSwipe(gesture(20, -110), width)!, PENALTY_Z);
    expect(target.y).toBeCloseTo(0.35, 5);
    expect(Math.abs(target.x)).toBeLessThan(GOAL.half);
  });

  it('un golpe de dedo normal no sale pasado de fuerza', () => {
    const from = project(PENALTY_CAM, width, PENALTY_SPOT);
    const to = project(PENALTY_CAM, width, { x: 2.9, y: 1.8, z: PENALTY_Z });
    for (const ms of [150, 220, 300]) {
      const power = swipePower(readSwipe(gesture(to.x - from.x, to.y - from.y, ms), width)!.speed);
      expect(power).toBeGreaterThanOrEqual(62);
      expect(power).toBeLessThanOrEqual(88);
    }
  });
});

describe('el recorrido que cuenta', () => {
  it('quedarse con el dedo quieto antes de levantarlo no anula el chut', () => {
    const swipe = gesture(60, -170);
    const held = [...swipe, { ...swipe[swipe.length - 1], t: 2000 }];
    expect(readSwipe(strokeOf(held), width)).toEqual(readSwipe(swipe, width));
  });
  it('dudar sobre el balón no resta fuerza', () => {
    const swipe = gesture(60, -170).map((p) => ({ ...p, t: p.t + 3000 }));
    const doubted = [{ x: 180, y: 373, t: 0 }, ...swipe];
    expect(readSwipe(strokeOf(doubted), width)!.speed).toBeCloseTo(readSwipe(swipe, width)!.speed, 5);
  });
});

describe('el vuelo', () => {
  it('llega a donde se apuntó y, si es gol, se queda en la red', () => {
    const flight = penaltyFlight({ x: 2, y: 1.5 }, 75, 0, 'gol');
    const arrive = ballAt(flight, impactTime(flight));
    expect(arrive.x).toBeCloseTo(2, 1);
    expect(arrive.z).toBeCloseTo(PENALTY_Z, 1);
    expect(ballAt(flight, 4).z).toBeLessThanOrEqual(PENALTY_Z + GOAL.depth);
  });

  it('parado o al palo, vuelve hacia el campo', () => {
    for (const result of ['parada', 'poste'] as const) {
      const flight = penaltyFlight({ x: 3.6, y: 1 }, 75, 0, result);
      expect(ballAt(flight, 2).z).toBeLessThan(PENALTY_Z);
    }
  });
});

describe('la falta', () => {
  const kick: FreeKick = { ball: { x: 0, y: 0.11, z: 0 }, goalZ: 20, wall: { z: 9.15, xs: [-1.4, -0.84, -0.28, 0.28] }, keeperX: 1.15 };
  const shoot = (target: { x: number; y: number }, over: Partial<Parameters<typeof takeFreeKick>[0]> = {}) =>
    takeFreeKick({ kick, target, power: 70, curve: 0, rating: 95, keeperRating: 75, move: 'firme', ...over }, still);

  it('un raso al medio de la barrera se estrella en ella', () => {
    expect(shoot({ x: -1.2, y: 0.4 }).result).toBe('barrera');
  });

  it('por encima de la barrera y a la escuadra lejos del portero, golazo', () => {
    expect(shoot({ x: -3.2, y: 2.1 }).result).toBe('diana');
  });

  it('el raso pasa por debajo si la barrera salta', () => {
    const low = { x: -1.6, y: 0.11 };
    expect(shoot(low, { power: 88, move: 'salta' }).result).not.toBe('barrera');
    expect(shoot(low, { power: 88, move: 'firme' }).result).toBe('barrera');
  });

  it('donde está el portero, la saca; fuera de los palos, fuera', () => {
    expect(shoot({ x: 2.2, y: 1.2 }).result).toBe('parada');
    expect(shoot({ x: 5.5, y: 1.5 }).result).toBe('fuera');
    expect(shoot({ x: 1, y: 3.4 }).result).toBe('fuera');
  });

  it('todas las faltas que salen tienen la barrera entre el balón y la portería', () => {
    const rng = seeded('faltas');
    for (let i = 0; i < 60; i++) {
      const next = newFreeKick(rng);
      expect(next.goalZ).toBeGreaterThan(next.wall.z + 7);
      expect(next.wall.xs.length).toBeGreaterThanOrEqual(3);
      expect(Math.sign(next.keeperX)).toBe(-Math.sign(next.ball.x));
    }
  });

  it('desde cualquier sitio se puede marcar', () => {
    const rng = seeded('posibles');
    for (let i = 0; i < 30; i++) {
      const next = newFreeKick(rng);
      let scored = false;
      for (const x of [-3.3, -2.8, 2.8, 3.3]) {
        for (const y of [0.4, 1.6, 2.15]) {
          for (const power of [60, 75, 88]) {
            for (const curve of [-1, -0.5, 0, 0.5, 1]) {
              const shot = takeFreeKick({ kick: next, target: { x, y }, power, curve, rating: 85, keeperRating: 85, move: 'firme' }, still);
              scored ||= shot.result === 'gol' || shot.result === 'diana';
            }
          }
        }
      }
      expect(scored, `falta ${i}`).toBe(true);
    }
  });
});
