import { describe, expect, it } from 'vitest';
import { nextRarity, RARITIES, rarityOf } from './rarity';

describe('rareza de la carta de carrera', () => {
  it('sube con la media', () => {
    expect(rarityOf(50).id).toBe('bronze');
    expect(rarityOf(59).id).toBe('bronze');
    expect(rarityOf(60).id).toBe('silver');
    expect(rarityOf(99).id).toBe('goat');
    const seen = new Set(Array.from({ length: 50 }, (_, i) => rarityOf(50 + i).id));
    expect(seen.size).toBe(RARITIES.length);
  });

  it('dice cuál viene después', () => {
    expect(nextRarity(56)?.from).toBe(60);
    expect(nextRarity(97)).toBeUndefined();
  });
});
