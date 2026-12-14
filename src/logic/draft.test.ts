import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { BENCH, drawOptions, RESERVE, walkoutOf } from './draft';

const player = (id: number, position: 'POR' | 'DEF' | 'MED' | 'DEL') => ({ id: `x${id}`, position });
const rating = () => 80;

describe('los sobres del draft', () => {
  it('la plantilla completa son 22: once, siete suplentes y cuatro de reserva', () => {
    expect(11 + BENCH.length + RESERVE).toBe(22);
  });

  it('siempre hay cinco opciones, aunque de un puesto casi no quede nadie', () => {
    const pool = [player(1, 'DEF'), player(2, 'DEF'), player(3, 'MED'), player(4, 'MED'), player(5, 'DEL'), player(6, 'DEL'), player(7, 'POR')];
    const cards = drawOptions(pool, rating, ['LI', 'LI', 'LI', 'LI', 'LI'], new Set(), undefined, 0, seeded('pocos'));
    expect(cards).toHaveLength(5);
    expect(new Set(cards.map((c) => c.id)).size).toBe(5);
    expect(cards.some((c) => c.position === 'POR')).toBe(false);
  });
});

describe('quién sale a escena', () => {
  it('corta de 87 a 88, grande desde 89, propia las leyendas', () => {
    expect(walkoutOf(86, false)).toBeUndefined();
    expect(walkoutOf(87, false)).toBeUndefined();
    expect(walkoutOf(88, false)).toBe('star');
    expect(walkoutOf(89, false)).toBe('star');
    expect(walkoutOf(95, true)).toBe('legend');
  });
});
