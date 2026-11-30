import { describe, expect, it } from 'vitest';
import type { Fixture, Score } from '../data/fixtures';
import { captainPick, exactFeed, filterMarket, lineupAlerts, movement, recentForm, suggestScore } from './play';

const match = (date: string, home: string, away: string, score?: Score) => ({ date, home, away, score }) as Fixture;
const player = (id: string, points: number, extra: Partial<{ suspended: boolean; position: string; price: number }> = {}) => ({
  id, points, played: 10, value: 1, price: 1, position: 'DEL', suspended: false, active: true, ...extra,
});

describe('porra', () => {
  it('la racha mira desde el lado de cada equipo y solo lo jugado', () => {
    const list = [match('2026-09-02', 'b', 'a', [2, 0]), match('2026-09-01', 'a', 'b', [3, 1]), match('2026-09-03', 'a', 'b')];
    expect(recentForm(list, 'a')).toEqual(['G', 'P']);
    expect(recentForm(list, 'b')).toEqual(['P', 'G']);
  });

  it('el marcador sugerido favorece al que llega mejor', () => {
    expect(suggestScore(['G', 'G', 'G'], ['P', 'P', 'P'])).toEqual([2, 0]);
    expect(suggestScore(['P', 'P', 'P'], ['G', 'G', 'G'])).toEqual([0, 2]);
    expect(suggestScore([], [])).toEqual([1, 1]);
  });
});

describe('muro y clasificación', () => {
  it('solo salen los plenos, con el comodín doblado', () => {
    const picks = [{ match: 'a', user: 'u1', home: 2, away: 1, joker: true }, { match: 'a', user: 'u2', home: 1, away: 0, joker: false }];
    expect(exactFeed([{ key: 'a', score: [2, 1] }], picks)).toEqual([{ match: 'a', user: 'u1', home: 2, away: 1, points: 20 }]);
  });

  it('dice quién sube y quién baja con la jornada', () => {
    const moves = movement([{ id: 'x', total: 20, round_points: 15 }, { id: 'y', total: 18, round_points: 0 }]);
    expect(moves.get('x')).toBe(1);
    expect(moves.get('y')).toBe(-1);
  });
});

describe('fantasy', () => {
  it('el capitán recomendado no está sancionado', () => {
    expect(captainPick([player('a', 90, { suspended: true }), player('b', 50)])?.id).toBe('b');
  });

  it('avisa de lo que falta antes del cierre', () => {
    const kinds = lineupAlerts([player('a', 10), player('b', 80, { suspended: false })], 'a', -1).map((a) => a.kind);
    expect(kinds).toEqual(['red', 'missing', 'weakCaptain']);
  });

  it('filtra por puesto y precio y ordena', () => {
    const list = [player('a', 10, { price: 5 }), player('b', 80, { price: 9 }), player('c', 50, { price: 2, position: 'POR' })];
    expect(filterMarket(list, { position: 'todos', sort: 'barato' }).map((p) => p.id)).toEqual(['c', 'a', 'b']);
    expect(filterMarket(list, { position: 'DEL', sort: 'media', upTo: 6 }).map((p) => p.id)).toEqual(['a']);
  });
});
