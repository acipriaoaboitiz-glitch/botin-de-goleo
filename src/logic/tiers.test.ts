import { describe, expect, it } from 'vitest';
import { levelOf } from './tiers';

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
