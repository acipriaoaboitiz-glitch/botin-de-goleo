import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { multiplier, pyramidMarks, pyramidPick, question, slices, visible, type ArenaPlayer } from './arena';

const players: ArenaPlayer[] = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, team: `t${i % 6}`, nation: `n${i % 5}` }));

describe('contrarreloj', () => {
  it('da cuatro opciones distintas con la buena dentro', () => {
    for (let n = 0; n < 20; n++) {
      const q = question(players[n], players, seeded(`q${n}`))!;
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answer);
    }
  });

  it('el multiplicador sube cada tres y tiene tope', () => {
    expect([0, 2, 3, 6, 30].map(multiplier)).toEqual([1, 1, 2, 3, 5]);
  });
});

describe('quesito', () => {
  it('cuenta nacionalidades de más a menos y destapa por tercios', () => {
    expect(slices([{ id: 'a', team: 't', nation: 'ES' }, { id: 'b', team: 't', nation: 'AR' }, { id: 'c', team: 't', nation: 'ES' }])).toEqual([{ nation: 'ES', count: 2 }, { nation: 'AR', count: 1 }]);
    expect([0, 1, 2].map((tries) => visible(9, tries))).toEqual([3, 6, 9]);
  });
});

describe('pirámide', () => {
  const value = (n: number) => n;

  it('elige diez', () => {
    expect(pyramidPick(Array.from({ length: 30 }, (_, i) => i + 1), value, seeded('p'))).toHaveLength(10);
  });

  it('marca los que están en su puesto, y los empates valen', () => {
    expect(pyramidMarks([9, 7, 7, 8], value)).toEqual([true, false, true, false]);
  });
});
