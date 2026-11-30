import { describe, expect, it } from 'vitest';
import type { PenaltyResult } from './arcade';
import { rivalShot, winner } from './shootout';

const g = (n: number, m = 0): PenaltyResult[] => [...Array<PenaltyResult>(n).fill('gol'), ...Array<PenaltyResult>(m).fill('parada')];
/** Tiro raso a la izquierda y entre los palos */
const rolls = () => {
  const list = [0.1, 0.1, 0.5, 0.5];
  return () => list.shift()!;
};

describe('tanda de penaltis', () => {
  it('se decide en cuanto el otro ya no puede alcanzar', () => {
    expect(winner(g(3), g(0, 3))).toBe('tu');
    expect(winner(g(0, 3), g(3))).toBe('rival');
    expect(winner(g(2), g(1))).toBeUndefined();
  });

  it('en muerte súbita hace falta que lancen los dos', () => {
    expect(winner(g(5), g(5))).toBeUndefined();
    expect(winner(g(6), g(5))).toBeUndefined();
    expect(winner(g(6), g(5, 1))).toBe('tu');
    expect(winner(g(5, 1), g(5, 1))).toBeUndefined();
  });

  it('tirarse al otro lado es gol y adivinar el sitio suele parar', () => {
    expect(rivalShot({ col: 2, row: 0 }, rolls()).result).toBe('gol');
    expect(rivalShot({ col: 0, row: 0 }, rolls()).result).toBe('parada');
  });
});
