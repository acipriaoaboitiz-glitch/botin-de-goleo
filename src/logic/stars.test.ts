import { describe, expect, it } from 'vitest';
import { clubStars } from './stars';

const player = (id: string, team: string, value: number, points = 0, active = true) => ({ id, team, value, points, active });

describe('estrella de cada club', () => {
  it('elige una por club: la de más precio', () => {
    expect([...clubStars([player('a', 'x', 5), player('b', 'x', 9), player('c', 'y', 1)])]).toEqual(['b', 'c']);
  });

  it('a igual precio gana quien tiene más puntos', () => {
    expect([...clubStars([player('a', 'x', 5, 10), player('b', 'x', 5, 20)])]).toEqual(['b']);
  });

  it('no cuenta a quien ya no está ni a quien no tiene precio', () => {
    expect([...clubStars([player('a', 'x', 50, 0, false), player('b', 'x', 3), player('c', 'y', 0)])]).toEqual(['b']);
  });
});
