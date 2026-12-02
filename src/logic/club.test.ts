import { describe, expect, it } from 'vitest';
import { recordOf, type Result } from './club';

const game = (id: string, home: string, away: string, at: number, score?: [number, number], extra: Partial<Result> = {}): Result =>
  ({ id, home, away, at, score, done: !!score, ...extra });

describe('cómo le va a un club', () => {
  const now = 1_000_000;
  const matches = [
    game('1', 'a', 'b', 100, [2, 0]),
    game('2', 'c', 'a', 200, [1, 1]),
    game('3', 'a', 'd', 300, [0, 3]),
    game('4', 'e', 'f', 350, [5, 5]),
    game('5', 'a', 'e', now + 500),
    game('6', 'b', 'a', now + 900),
    game('7', 'a', 'f', now + 1_000, [1, 0], { live: true, done: false }),
  ];

  it('cuenta el balance y la racha desde su lado', () => {
    const r = recordOf('a', matches, now);
    expect([r.played, r.won, r.drawn, r.lost, r.gf, r.gc]).toEqual([3, 1, 1, 1, 3, 4]);
    expect(r.form).toEqual(['G', 'E', 'P']);
    expect(r.last.map((m) => m.id)).toEqual(['3', '2', '1']);
  });

  it('separa lo que viene, con lo que se está jugando en su sitio', () => {
    expect(recordOf('a', matches, now).next.map((m) => m.id)).toEqual(['5', '6', '7']);
    expect(recordOf('zzz', matches, now).played).toBe(0);
  });
});
