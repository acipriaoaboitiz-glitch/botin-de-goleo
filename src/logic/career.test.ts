import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { advance, END_AGE, newCareer, playKeyMatch, offers, prospects, retired, totals, type Club } from './career';

const clubs: Club[] = Array.from({ length: 80 }, (_, i) => ({ id: `c${i}`, level: 55 + (i % 36), league: 'x', country: i % 2 ? 'ES' : 'AR', tier: 1 + (i % 2) }));
const who = { name: 'Prueba', number: 10, foot: 'derecha', nation: 'ES', position: 'DC', pace: 'normal' } as const;

const play = (seed: string, position: 'DC' | 'POR' = 'DC') => {
  const rng = seeded(seed);
  let career = newCareer({ ...who, position });
  for (let i = 0; i < 40 && !retired(career); i++) career = advance(career, offers(career, clubs, rng)[0], rng);
  return career;
};

describe('carrera', () => {
  it('en un club que te queda grande calientas banquillo; en uno pequeño mandas', () => {
    const career = { ...newCareer(who), ovr: 70 };
    const big = prospects(career, { id: 'g', level: 90, league: 'x', country: 'ES', tier: 1 });
    const small = prospects(career, { id: 'p', level: 58, league: 'x', country: 'ES', tier: 2 });
    expect(big.role).toBe('suplente');
    expect(small.role).toBe('estrella');
    expect(big.titles).toBe(3);
    expect(small.titles).toBe(1);
  });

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

  it('ganar el partido clave da el título una vez y no sube la media', () => {
    const career = play('k');
    const once = playKeyMatch({ ...career, seasons: career.seasons.map((s) => ({ ...s, trophies: [] })) }, 'copa', true);
    const twice = playKeyMatch(once, 'copa', true);
    expect(twice.seasons.at(-1)!.trophies).toEqual(['copa']);
    expect(twice.ovr).toBe(career.ovr);
    expect(playKeyMatch(career, 'copa', false).form).toBe(-3);
  });

  it('la misma semilla da la misma carrera', () => {
    expect(play('igual')).toEqual(play('igual'));
  });
});
