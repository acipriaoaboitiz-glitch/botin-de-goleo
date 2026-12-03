import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { currentStreak, fits, freeKick, makeGrid, mysteryCoins, NO_REWARDS, penalty, reward, strikeShot, swipeShot, type GridPlayer } from './arcade';

describe('monedas y rachas', () => {
  it('la racha sube un día seguido, no dos veces el mismo y se pierde si fallas uno', () => {
    const first = reward(NO_REWARDS, 50, '2026-11-29');
    expect(first).toEqual({ coins: 50, streak: 1, day: '2026-11-29' });
    expect(reward(first, 10, '2026-11-29').streak).toBe(1);
    expect(reward(first, 10, '2026-11-30').streak).toBe(2);
    expect(reward(first, 10, '2026-12-02').streak).toBe(1);
    expect(currentStreak(first, '2026-11-30')).toBe(1);
    expect(currentStreak(first, '2026-12-01')).toBe(0);
  });

  it('el misterioso paga menos cuanto más tardas', () => {
    expect(mysteryCoins(1)).toBe(120);
    expect(mysteryCoins(5)).toBe(40);
  });
});

describe('cuadrícula', () => {
  const players: GridPlayer[] = ['a', 'b', 'c', 'd'].flatMap((team) =>
    ['España', 'Francia', 'Brasil'].flatMap((nation) => [1, 2].map((n) => ({ id: `${team}${nation}${n}`, team, nation }))),
  );

  it('las nueve casillas tienen respuesta', () => {
    const grid = makeGrid(players, seeded('x'))!;
    expect(new Set(grid.teams).size).toBe(3);
    expect(new Set(grid.nations).size).toBe(3);
    for (const n of grid.nations) for (const t of grid.teams) expect(players.some((p) => fits(p, n, t))).toBe(true);
  });

  it('sin datos suficientes no hay tablero', () => {
    expect(makeGrid(players.slice(0, 4))).toBeUndefined();
  });
});

describe('penaltis', () => {
  const low = () => 0;

  it('el portero que adivina el sitio la para', () => {
    expect(penalty({ col: 0, row: 0 }, 70, low).result).toBe('parada');
  });
  it('al otro lado es gol', () => {
    expect(penalty({ col: 2, row: 0 }, 70, low).result).toBe('gol');
  });
  it('pasarse de fuerza la manda fuera y quedarse corto la regala', () => {
    expect(penalty({ col: 2, row: 1 }, 92, low).result).toBe('fuera');
    expect(penalty({ col: 2, row: 0 }, 10, low).result).toBe('parada');
  });
});

describe('falta directa', () => {
  it('flojo y recto a la barrera', () => {
    expect(freeKick({ aim: -0.4, curve: 0, power: 55 }, -12).result).toBe('barrera');
  });
  it('a la escuadra puntúa de oro', () => {
    expect(freeKick({ aim: 0.65, curve: 0, power: 82 }, -12).result).toBe('diana');
  });
  it('demasiado fuerte o demasiado abierto se va fuera', () => {
    expect(freeKick({ aim: 0.4, curve: 0, power: 100 }, -12).result).toBe('fuera');
    expect(freeKick({ aim: 1, curve: 0, power: 75 }, -12).result).toBe('fuera');
  });
  it('el viento desvía el balón', () => {
    expect(freeKick({ aim: 0.65, curve: 0, power: 82 }, -12, 14).result).toBe('fuera');
  });
  it('flojo hacia el portero es parada', () => {
    expect(freeKick({ aim: 0.25, curve: 0, power: 62 }, -12).result).toBe('parada');
  });
});

describe('falta con el dedo', () => {
  it('un toque o un gesto hacia abajo no chuta', () => {
    expect(swipeShot([{ x: 0, y: 22 }])).toBeUndefined();
    expect(swipeShot([{ x: 0, y: 0 }, { x: 0, y: 20 }])).toBeUndefined();
  });
  it('la dirección, la comba y la fuerza salen del dibujo', () => {
    const straight = swipeShot([{ x: 0, y: 22 }, { x: 7.5, y: 2 }, { x: 15, y: -18 }])!;
    expect(straight.aim).toBeCloseTo(0.3);
    expect(straight.curve).toBeCloseTo(0);
    const bent = swipeShot([{ x: 0, y: 22 }, { x: -9, y: 2 }, { x: 0, y: -18 }])!;
    expect(bent.curve).toBe(-1);
    expect(swipeShot([{ x: 0, y: 22 }, { x: 0, y: -40 }])!.power).toBeGreaterThan(swipeShot([{ x: 0, y: 22 }, { x: 0, y: 8 }])!.power);
  });
});

describe('falta: un deslizamiento normal no se va fuera', () => {
  it('del balón a la portería sale un chut medio, no por encima del larguero', () => {
    const shot = swipeShot([{ x: 0, y: 25 }, { x: 10, y: 2 }, { x: 20, y: -20 }])!;
    expect(shot.power).toBeLessThan(80);
    expect(freeKick(shot, 12).result).not.toBe('fuera');
  });
  it('apuntar a una esquina de la portería no se pasa del palo', () => {
    const shot = swipeShot([{ x: 0, y: 25 }, { x: 18, y: 0 }, { x: 36, y: -25 }])!;
    expect(shot.aim).toBeLessThanOrEqual(0.8);
    expect(freeKick(shot, -12).result).not.toBe('fuera');
  });
});

describe('falta: golpeos y barrera', () => {
  const kinds = ['rosca', 'potente', 'raro'] as const;
  /** Dedos de verdad: del balón a cualquier punto de la portería, con algo de arco */
  const natural = (kind: (typeof kinds)[number], move: 'firme' | 'salta' | 'adelanta', seed: string) => {
    const rng = seeded(seed);
    const count = { fuera: 0, marca: 0 };
    for (let i = 0; i < 3000; i++) {
      const end = { x: rng() * 90 - 45, y: -30 + rng() * 28 };
      const bend = (rng() - 0.5) * 10;
      const swipe = swipeShot([{ x: 0, y: 25 }, { x: end.x / 2 + bend, y: (25 + end.y) / 2 }, end])!;
      const wallX = rng() < 0.5 ? -12 : 12;
      const { result } = freeKick(strikeShot(swipe, kind, 70, rng), wallX, 0, move);
      if (result === 'fuera') count.fuera++;
      if (result === 'gol' || result === 'diana') count.marca++;
    }
    return { fuera: count.fuera / 3000, marca: count.marca / 3000 };
  };

  it('ningún golpeo manda fuera los gestos normales, y todos dejan marcar', () => {
    for (const kind of kinds) {
      for (const move of ['firme', 'salta', 'adelanta'] as const) {
        const rate = natural(kind, move, kind + move);
        expect(rate.fuera, kind + ' ' + move).toBeLessThan(0.25);
        expect(rate.marca, kind + ' ' + move).toBeGreaterThan(0.15);
      }
    }
  });

  it('a la barrera que salta se le puede colar un tiro raso', () => {
    const low = { aim: 0.22, curve: 0, power: 38 };
    expect(freeKick(low, 12, 0, 'firme').result).toBe('barrera');
    expect(freeKick(low, 12, 0, 'salta').result).toBe('gol');
  });

  it('quien lanza mejor tuerce menos la puntería', () => {
    const miss = (rating: number) => Math.abs(strikeShot({ aim: 0.5, curve: 0, power: 70 }, 'rosca', rating, () => 1).aim - 0.5);
    expect(miss(92)).toBeLessThan(miss(62));
  });
});

describe('leyendas en la cuadrícula', () => {
  it('vale cualquiera de sus clubes', () => {
    const legend: GridPlayer = { id: 'leg:x', team: 'barcelona', clubs: ['barcelona', 'club:ac-milan'], nation: 'Brazil' };
    expect(fits(legend, 'Brazil', 'club:ac-milan')).toBe(true);
    expect(fits(legend, 'Brazil', 'real-madrid')).toBe(false);
    expect(fits({ id: '1', team: 'barcelona', nation: 'Brazil' }, 'Brazil', 'barcelona')).toBe(true);
  });
});
