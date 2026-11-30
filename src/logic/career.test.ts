import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { advance, END_AGE, newCareer, offers, retired, totals, type Club } from './career';

const clubs: Club[] = Array.from({ length: 80 }, (_, i) => ({ id: `c${i}`, level: 55 + (i % 36), league: 'x', country: i % 2 ? 'ES' : 'AR', tier: 1 + (i % 2) }));
const who = { name: 'Prueba', number: 10, foot: 'derecha', nation: 'ES', position: 'DC', pace: 'normal' } as const;

const play = (seed: string, position: 'DC' | 'POR' = 'DC') => {
  const rng = seeded(seed);
  let career = newCareer({ ...who, position });
  for (let i = 0; i < 40 && !retired(career); i++) career = advance(career, offers(career, clubs, rng)[0], rng);
  return career;
};

describe('carrera', () => {
  it('empieza con tres canteras distintas de su país', () => {
    const first = offers(newCareer(who), clubs, seeded('a'));
    expect(first.map((o) => o.kind)).toEqual(['cantera', 'cantera', 'cantera']);
    expect(new Set(first.map((o) => o.club.id)).size).toBe(3);
    expect(first.every((o) => o.club.country === 'ES')).toBe(true);
  });

  it('siempre termina, como tarde a los 38, y los números cuadran', () => {
    for (let n = 0; n < 30; n++) {
      const career = play(`s${n}`);
      expect(retired(career)).toBe(true);
      expect(career.age).toBeLessThanOrEqual(END_AGE);
      expect(career.seasons.length).toBe(career.age - 16);
      expect(career.seasons.every((s) => s.games >= 0 && s.goals >= 0 && s.ovr >= 45 && s.ovr <= 99)).toBe(true);
    }
  });

  it('un delantero marca mucho más que un portero', () => {
    expect(totals(play('x')).goals).toBeGreaterThan(totals(play('x', 'POR')).goals + 20);
  });

  it('llegar muy arriba es raro y nunca se pasa de 99', () => {
    const peaks = Array.from({ length: 300 }, (_, n) => totals(play(`p${n}`)).peak);
    expect(Math.max(...peaks)).toBeLessThanOrEqual(99);
    expect(peaks.filter((p) => p >= 95).length).toBeLessThan(15);
  });

  it('la misma semilla da la misma carrera', () => {
    expect(play('igual')).toEqual(play('igual'));
  });
});
