import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import type { Zone } from './arcade';
import { habit, keeperChoice, ringPower, RING_MS, scatter, SWEET, takePenalty } from './penalty';

const rate = (times: number, test: () => boolean) => {
  let n = 0;
  for (let i = 0; i < times; i++) if (test()) n++;
  return n / times;
};
const low = { x: -34, y: -8 };

describe('el anillo de concentración', () => {
  it('se cierra y vuelve a abrirse', () => {
    expect(ringPower(0)).toBe(0);
    expect(ringPower(RING_MS)).toBe(100);
    expect(ringPower(RING_MS * 1.5)).toBe(50);
    expect(ringPower(RING_MS * 2)).toBe(0);
  });
});

describe('puntería según la media', () => {
  it('se desvía menos quien es mejor y quien chuta en el tramo bueno', () => {
    expect(scatter(90, 70)).toBeLessThan(scatter(65, 70));
    expect(scatter(80, 70)).toBeLessThan(scatter(80, 100));
    expect(scatter(80, SWEET.from)).toBeLessThan(scatter(80, 20));
  });

  it('un buen lanzador con buena fuerza casi nunca la tira fuera', () => {
    const rng = seeded('3');
    const out = rate(4000, () => takePenalty({ aim: low, power: 72, rating: 88, keeperRating: 80, history: [] }, rng).result === 'fuera');
    expect(out).toBeLessThan(0.03);
  });

  it('en el tramo bueno marca la mayoría', () => {
    const rng = seeded('4');
    const goals = rate(4000, () => takePenalty({ aim: low, power: 74, rating: 82, keeperRating: 80, history: [] }, rng).result === 'gol');
    expect(goals).toBeGreaterThan(0.6);
    expect(goals).toBeLessThan(0.9);
  });

  it('apurar la escuadra pasado de fuerza se paga', () => {
    const rng = seeded('5');
    const out = rate(2000, () => takePenalty({ aim: { x: 44, y: -35 }, power: 98, rating: 70, keeperRating: 80, history: [] }, rng).result === 'fuera');
    expect(out).toBeGreaterThan(0.8);
  });

  it('flojo lo atrapa', () => {
    expect(takePenalty({ aim: { x: 0, y: -10 }, power: 10, rating: 99, keeperRating: 80, history: [] }, seeded('1')).result).toBe('parada');
  });
});

describe('el portero aprende', () => {
  const right: Zone[] = Array(8).fill({ col: 2, row: 0 });

  it('si siempre tiras al mismo lado, se va más hacia allí, sin certeza', () => {
    const a = seeded('7');
    const b = seeded('7');
    const fresh = rate(4000, () => keeperChoice([], a).col === 2);
    const learnt = rate(4000, () => keeperChoice(right, b).col === 2);
    expect(learnt).toBeGreaterThan(fresh + 0.2);
    expect(learnt).toBeLessThan(0.85);
  });

  it('se nota la costumbre solo con varios tiros', () => {
    expect(habit(right)).toBe(2);
    expect(habit(right.slice(0, 2))).toBeUndefined();
    expect(habit([{ col: 0, row: 0 }, { col: 1, row: 0 }, { col: 2, row: 0 }, { col: 0, row: 1 }])).toBeUndefined();
  });
});
