import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { openPack, PACKS, spare, type PackId } from './packs';

const card = (id: string, rating: number) => ({ id, position: 'DEL', rating });
const pool = [
  ...Array.from({ length: 400 }, (_, i) => card(`n${i}`, 60 + (i % 32))),
  card('leg:a', 95), card('leg:b', 97),
];
const rating = (p: { rating: number }) => p.rating;
const pack = (id: PackId) => PACKS.find((p) => p.id === id)!;

describe('sobres del draft', () => {
  it('traen sus cartas sin repetirse y de mayor a menor media', () => {
    const cards = openPack(pack('bronze'), pool, rating, new Set(), seeded('a'));
    expect(new Set(cards.map((c) => c.id)).size).toBe(5);
    expect(cards.map(rating)).toEqual(cards.map(rating).sort((a, b) => b - a));
  });

  it('los que prometen una media la cumplen', () => {
    for (const id of ['silver', 'gold', 'stars'] as const) {
      for (let i = 0; i < 40; i++) {
        const cards = openPack(pack(id), pool, rating, new Set(), seeded(`${id}${i}`));
        expect(Math.max(...cards.map(rating)), id).toBeGreaterThanOrEqual(pack(id).sure!);
      }
    }
  });

  it('el de leyenda da una que falta', () => {
    for (let i = 0; i < 10; i++) {
      expect(openPack(pack('legend'), pool, rating, new Set(['leg:a']), seeded(`l${i}`)).map((c) => c.id)).toEqual(['leg:b']);
    }
  });

  it('cambiar repetidas nunca sale a cuenta', () => {
    for (const p of PACKS.filter((x) => x.price && x.id !== 'legend')) {
      let back = 0;
      for (let i = 0; i < 200; i++) {
        back += openPack(p, pool, rating, new Set(), seeded(`${p.id}-${i}`)).reduce((n, c) => n + spare(c.rating, c.id.startsWith('leg:')), 0);
      }
      expect(back / 200, p.id).toBeLessThan(p.price);
    }
    expect(spare(95, true)).toBeLessThan(pack('legend').price);
  });
});
