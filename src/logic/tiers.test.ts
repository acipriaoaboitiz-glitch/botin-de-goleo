import { describe, expect, it } from 'vitest';
import { levelOf, squadLevel } from './tiers';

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

describe('nivel de la plantilla', () => {
  it('pondera: el capitán doble y el banquillo a medias', () => {
    expect(squadLevel([{ rating: 80, weight: 2 }, { rating: 60, weight: 1 }])).toBe(73);
    expect(squadLevel([{ rating: 90, weight: 1 }, { rating: 70, weight: 0.5 }])).toBe(83);
    expect(squadLevel([])).toBe(0);
  });
});
