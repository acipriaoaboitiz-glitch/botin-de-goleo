import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { currentStreak, fits, freeKick, makeGrid, mysteryCoins, NO_REWARDS, penalty, reward, type GridPlayer } from './arcade';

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
  it('flojo hacia el portero es parada', () => {
    expect(freeKick({ aim: 0.25, curve: 0, power: 62 }, -12).result).toBe('parada');
  });
});
