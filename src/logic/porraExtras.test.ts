import { describe, expect, it } from 'vitest';
import { duelRecords, isRight, nextGoal, pairings, playingIn, withExtras } from './porraExtras';

const ids = ['a', 'b', 'c', 'd'];

describe('duelos', () => {
  it('en una vuelta todos se miden con todos una vez', () => {
    const seen = new Set<string>();
    for (let round = 1; round <= 3; round++) {
      const pairs = pairings(ids, round);
      expect(pairs).toHaveLength(2);
      expect(new Set(pairs.flat()).size).toBe(4);
      for (const [x, y] of pairs) seen.add([x, y].sort().join(''));
    }
    expect(seen.size).toBe(6);
  });

  it('con impares descansa uno, y cada jornada otro', () => {
    const resting = [1, 2, 3].map((round) => pairings(['a', 'b', 'c'], round).find(([, y]) => y === null)![0]);
    expect(new Set(resting).size).toBe(3);
  });

  it('no depende del orden en que lleguen los miembros, y solo no hay duelo', () => {
    expect(pairings([...ids].reverse(), 5)).toEqual(pairings(ids, 5));
    expect(pairings(['a'], 1)).toEqual([]);
  });

  const members = ids.map((id) => ({ id, joined: id === 'd' ? '2026-12-01T00:00:00Z' : '2026-08-01T00:00:00Z' }));

  it('quien entra tarde no cuenta en jornadas anteriores', () => {
    expect(playingIn(members, '2026-09-01T00:00:00Z')).toEqual(['a', 'b', 'c']);
  });

  it('gana quien más puntos hace y no cuenta si ninguno jugó', () => {
    const history = [{ round: 1, first: '2026-09-01T00:00:00Z', user: 'a', points: 20 }];
    const records = duelRecords(history, members.slice(0, 2));
    expect(records.get('a')).toEqual({ won: 1, drawn: 0, lost: 0 });
    expect(records.get('b')).toEqual({ won: 0, drawn: 0, lost: 1 });
    const three = duelRecords(history, members.slice(0, 3));
    const played = [...three.values()].reduce((n, r) => n + r.won + r.drawn + r.lost, 0);
    expect(played === 0 || played === 2).toBe(true);
  });
});

describe('preguntas y directo', () => {
  it('suma las preguntas y reordena la tabla', () => {
    const rows = [
      { id: 'a', name: 'A', total: 30, round_points: 10, exact: 1 },
      { id: 'b', name: 'B', total: 25, round_points: 5, exact: 0 },
    ];
    const merged = withExtras(rows, [{ user: 'b', total: 15, round: 10 }]);
    expect(merged.map((r) => r.id)).toEqual(['b', 'a']);
    expect(merged[0]).toMatchObject({ total: 40, round_points: 15 });
  });

  it('el partido con más goles admite empates', () => {
    const results = { goles: 'mas', partido: ['x', 'y'], cero: 'no', casa: 'medias' };
    expect(isRight('partido', 'y', results)).toBe(true);
    expect(isRight('goles', 'menos', results)).toBe(false);
    expect(isRight('cero', undefined, results)).toBe(false);
  });

  it('dice qué pasa con el siguiente gol', () => {
    expect(nextGoal([2, 1], [1, 1], false)).toEqual([10, 0]);
    expect(nextGoal([2, 1], [1, 1], true)[0]).toBe(20);
  });
});
