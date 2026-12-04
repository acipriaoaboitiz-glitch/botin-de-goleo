import { describe, expect, it } from 'vitest';
import { goalMinutes, matchStory, playMatch, prizeFor } from './tournament';

/** Un generador con semilla, para que la prueba no dependa del azar */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

describe('premios del torneo', () => {
  it('cuanto más lejos, mejor premio, y en cuartos solo monedas', () => {
    expect(prizeFor('quarter', false)).toBeUndefined();
    expect(prizeFor('quarter', true)).toBeUndefined();
    expect(prizeFor('semi', false)).toBe('semi');
    expect(prizeFor('semi', true)).toBeUndefined();
    expect(prizeFor('final', false)).toBe('runner');
    expect(prizeFor('final', true)).toBe('champion');
  });
});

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

describe('las jugadas del partido', () => {
  const team = (prefix: string) => ['POR', 'DEF', 'DEF', 'DEF', 'DEF', 'MED', 'MED', 'MED', 'DEL', 'DEL', 'DEL'].map((position, i) => ({ id: `${prefix}${i}`, position, rating: 80 }));
  it('los goles de las jugadas son los del marcador y los hace quien juega', () => {
    const rng = seeded(21);
    for (let i = 0; i < 200; i++) {
      const score = playMatch(84, 80, rng);
      const story = matchStory(score, team('a'), team('b'), [84, 80], rng);
      const goals = (mine: boolean) => story.events.filter((e) => e.kind === 'goal' && e.mine === mine);
      expect(goals(true)).toHaveLength(score.mine);
      expect(goals(false)).toHaveLength(score.theirs);
      for (const g of goals(true)) {
        expect(g.player.id.startsWith('a')).toBe(true);
        expect(g.player.position).not.toBe('POR');
        expect(g.assist?.id).not.toBe(g.player.id);
      }
      for (const e of story.events) if (e.kind === 'save') expect(e.keeper!.position).toBe('POR');
      expect(story.events.map((e) => e.minute)).toEqual([...story.events.map((e) => e.minute)].sort((a, b) => a - b));
      expect(story.stats.possession[0] + story.stats.possession[1]).toBe(100);
      expect(story.stats.shots[0]).toBeGreaterThanOrEqual(story.stats.onTarget[0]);
      expect(story.stats.onTarget[0]).toBeGreaterThanOrEqual(score.mine);
      if (score.penalties) expect(story.shootout![0] > story.shootout![1]).toBe(score.won);
      else expect(story.shootout).toBeUndefined();
    }
  });
});
