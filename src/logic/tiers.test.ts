import { describe, expect, it } from 'vitest';
import { levelOf, ratingOf, squadLevel } from './tiers';

describe('categorías por nivel', () => {
  it('corta justo en los límites', () => {
    expect([60, 70, 71, 79, 80, 85, 86, 89, 90, 99].map(levelOf)).toEqual([
      'bronze', 'bronze', 'silver', 'silver', 'platinum', 'platinum', 'gold', 'gold', 'top', 'top',
    ]);
  });
  it('lo más bajo sigue siendo bronce', () => {
    expect(levelOf(45)).toBe('bronze');
  });
});

describe('nivel de un jugador', () => {
  it('las leyendas siempre son de 95 para arriba y el 99 es raro', () => {
    const all = Array.from({ length: 101 }, (_, i) => ratingOf(i / 100, 'leyendas', true));
    expect(Math.min(...all)).toBe(95);
    expect(Math.max(...all)).toBe(99);
    expect(all.filter((r) => r === 99).length).toBeLessThan(10);
  });
  it('un jugador normal no pasa de 94 y solo el 2 % de arriba llega a top', () => {
    const all = Array.from({ length: 1001 }, (_, i) => ratingOf(i / 1000, 'esp.1', false));
    expect(Math.max(...all)).toBe(94);
    expect(all.filter((r) => r >= 90).length).toBeLessThan(25);
    expect(all.filter((r) => r <= 70).length).toBeGreaterThan(450);
  });
  it('las ligas menores valen un poco menos', () => {
    expect(ratingOf(0.5, 'tur.1', false)).toBeLessThan(ratingOf(0.5, 'eng.1', false));
  });
});

describe('nivel de la plantilla', () => {
  it('pondera: el capitán doble y el banquillo a medias', () => {
    expect(squadLevel([{ rating: 80, weight: 2 }, { rating: 60, weight: 1 }])).toBe(73);
    expect(squadLevel([{ rating: 90, weight: 1 }, { rating: 70, weight: 0.5 }])).toBe(83);
    expect(squadLevel([])).toBe(0);
  });
});
