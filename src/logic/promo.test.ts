import { describe, expect, it } from 'vitest';
import type { GamePlayer } from '../data/pools';
import { baseId, PROMO_SQUAD, promoActive, promoBoost, promoPicks, promoRating, withPromo } from '../data/promo';
import { levelOf } from './tiers';

const player = (i: number, value = 0) => ({ id: `p${i}`, name: `Jugador ${i}`, team: 'x', position: 'MED', played: 10, goals: i % 7, value }) as unknown as GamePlayer;

describe('la promo de Navidad', () => {
  it('sube más a los de media baja que a los de arriba, sin pasar de 99', () => {
    expect([65, 75, 80, 85, 90, 95, 98].map(promoBoost)).toEqual([7, 5, 4, 3, 2, 1, 1]);
    expect(promoRating(98)).toBe(99);
    expect(promoRating(70)).toBeGreaterThan(70);
  });

  it('dura del 1 de diciembre al día de Reyes', () => {
    expect(promoActive(new Date(2026, 11, 1))).toBe(true);
    expect(promoActive(new Date(2027, 0, 6))).toBe(true);
    expect(promoActive(new Date(2027, 0, 7))).toBe(false);
    expect(promoActive(new Date(2026, 10, 30))).toBe(false);
  });

  it('son futbolistas actuales y conocidos, como una promo de verdad', () => {
    const pool = [...Array.from({ length: 100 }, (_, i) => player(i)), ...PROMO_SQUAD.map((name, i) => ({ ...player(500 + i), name }))];
    const picks = promoPicks(pool, '2026');
    expect(picks.map((p) => p.name)).toEqual(PROMO_SQUAD);
  });

  it('sin la lista, completa al azar y siempre con los mismos', () => {
    const pool = Array.from({ length: 300 }, (_, i) => player(i, i * 1000));
    const picks = promoPicks(pool, '2026');
    expect(picks).toHaveLength(44);
    expect(promoPicks([...pool].reverse(), '2026').map((p) => p.id)).toEqual(picks.map((p) => p.id));
    const out = withPromo(pool, picks);
    expect(out).toHaveLength(344);
    const card = out.find((p) => p.promo)!;
    expect(out.some((p) => p.id === baseId(card.id) && !p.promo)).toBe(true);
  });

  it('las cartas normales solo son de bronce, plata u oro', () => {
    expect(new Set([50, 65, 71, 75, 80, 86, 90, 99].map(levelOf))).toEqual(new Set(['bronze', 'silver', 'gold']));
  });
});
