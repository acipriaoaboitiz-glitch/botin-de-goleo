import { describe, expect, it } from 'vitest';
import { chainMission, claimChain } from './chain';

const levels = Array.from({ length: 200 }, (_, i) => chainMission(i));

describe('misiones en cadena del draft', () => {
  it('dos seguidas nunca son del mismo tipo y salen las cuatro dificultades', () => {
    for (let i = 1; i < levels.length; i++) expect(levels[i].kind).not.toBe(levels[i - 1].kind);
    expect(new Set(levels.map((m) => m.tier))).toEqual(new Set([0, 1, 2, 3]));
    expect(new Set(levels.map((m) => m.kind)).size).toBe(4);
  });

  it('cuanto más difícil, más paga, y siempre es la misma para el mismo nivel', () => {
    expect(chainMission(17)).toEqual(chainMission(17));
    for (const m of levels.slice(0, 7)) for (const n of levels.slice(0, 7)) if (m.tier > n.tier) expect(m.coins).toBeGreaterThan(n.coins);
  });

  it('se puede cumplir: nada pide más de lo que da el draft', () => {
    for (const m of levels) {
      if (m.kind === 'chemistry') expect(m.target).toBeLessThanOrEqual(100);
      if (m.kind === 'rating') expect(m.target).toBeLessThanOrEqual(89);
      if (m.kind === 'wins') expect(m.target).toBeLessThanOrEqual(3);
      if (m.kind === 'nation') expect(m.target).toBeLessThanOrEqual(7);
    }
  });

  it('al cumplir una sale la siguiente, y las del torneo esperan al torneo', () => {
    const strong = { nations: Array(11).fill('Spain'), chemistry: 100, rating: 89 };
    const first = chainMission(0);
    expect(first.kind).not.toBe('wins');
    const got = claimChain(0, strong);
    expect(got.done[0]).toEqual(first);
    expect(got.level).toBe(got.done.length);
    expect(got.coins).toBe(got.done.reduce((a, m) => a + m.coins, 0));
    // Un draft flojo no avanza
    expect(claimChain(0, { nations: [], chemistry: 0, rating: 60 })).toEqual({ level: 0, coins: 0, done: [] });
    const cup = levels.find((m) => m.kind === 'wins')!;
    expect(claimChain(cup.level, strong).done).toEqual([]);
    expect(claimChain(cup.level, strong, 3).done[0]).toEqual(cup);
  });
});
