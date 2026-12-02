import { describe, expect, it } from 'vitest';
import { goalMinutes, playMatch } from './tournament';

/** Un generador con semilla, para que la prueba no dependa del azar */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

describe('partido del torneo', () => {
  it('el de más nivel gana casi siempre, pero no siempre', () => {
    const rng = seeded(7);
    const wins = Array.from({ length: 2000 }, () => playMatch(88, 76, rng).won).filter(Boolean).length;
    expect(wins).toBeGreaterThan(1300);
    expect(wins).toBeLessThan(1900);
  });
  it('con el mismo nivel va por la mitad', () => {
    const rng = seeded(3);
    const wins = Array.from({ length: 2000 }, () => playMatch(80, 80, rng).won).filter(Boolean).length;
    expect(wins).toBeGreaterThan(850);
    expect(wins).toBeLessThan(1150);
  });
  it('un empate a goles siempre se decide a penaltis', () => {
    const rng = seeded(11);
    for (let i = 0; i < 500; i++) {
      const score = playMatch(80, 80, rng);
      if (score.mine === score.theirs) expect(score.penalties).toBe(true);
      else expect(score.penalties).toBe(false);
    }
  });
  it('los minutos de gol salen ordenados y dentro del partido', () => {
    const minutes = goalMinutes(5, seeded(1));
    expect(minutes).toHaveLength(5);
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    expect(Math.min(...minutes)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...minutes)).toBeLessThanOrEqual(90);
  });
});
