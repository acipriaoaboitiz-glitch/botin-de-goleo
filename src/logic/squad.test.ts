import { describe, expect, it } from 'vitest';
import { DRAFT_SHAPES } from '../data/formations';
import type { GamePlayer } from '../data/pools';
import { assign, bestTeam, move, NO_FILTERS, passes, personOf, place, remove, reshape, resolve, type MyTeam } from './squad';

const card = (id: string, position: GamePlayer['position'], rating: number, name = id) =>
  ({ id, name, nation: 'Spain', position, team: 'rma', rating }) as unknown as GamePlayer;
const rating = (p: GamePlayer) => (p as unknown as { rating: number }).rating;
const owned = [
  card('p1', 'POR', 80), card('p2', 'POR', 88),
  ...Array.from({ length: 8 }, (_, i) => card(`d${i}`, 'DEF', 70 + i)),
  ...Array.from({ length: 8 }, (_, i) => card(`m${i}`, 'MED', 70 + i)),
  ...Array.from({ length: 8 }, (_, i) => card(`f${i}`, 'DEL', 70 + i)),
];
const cards = new Map(owned.map((p) => [p.id, p]));
const slots = DRAFT_SHAPES['4-3-3'];

describe('mi equipo', () => {
  it('el mejor once pone al mejor portero en la portería y llena banquillo y reserva sin repetir', () => {
    const team = bestTeam(owned, '4-3-3', rating);
    const now = resolve(team, cards);
    expect(now['POR-0'].id).toBe('p2');
    expect(slots.every((s) => !!now[s.id])).toBe(true);
    expect(now['bench-0'].id).toBe('p1');
    const all = Object.values(now).map((p) => p.id);
    expect(all.length).toBe(22);
    expect(new Set(all).size).toBe(22);
  });

  it('el banquillo lleva a los mejores que quedan, sin mirar la posición', () => {
    const many = [...owned, card('x1', 'DEL', 86), card('x2', 'DEL', 85), card('x3', 'DEL', 84)];
    const now = resolve(bestTeam(many, '4-3-3', rating), new Map(many.map((p) => [p.id, p])));
    const bench = ['bench-0', 'bench-1', 'bench-2', 'bench-3', 'bench-4', 'bench-5', 'bench-6'].map((k) => rating(now[k]));
    expect(bench).toEqual([...bench].sort((a, b) => b - a));
    expect(bench[0]).toBe(80);
  });

  it('sin portero, la portería se queda vacía', () => {
    const xi = assign(owned.filter((p) => p.position !== 'POR'), slots, rating);
    expect(xi['POR-0']).toBeUndefined();
    expect(Object.keys(xi).length).toBe(10);
  });

  it('nunca juegan dos versiones de la misma persona', () => {
    const twice = [card('a', 'DEL', 90, 'Pele'), card('b', 'DEL', 99, 'Pele')];
    expect(Object.values(assign(twice, slots, rating)).map((p) => p.id)).toEqual(['b']);
    const team: MyTeam = { shape: '4-3-3', at: { 'DEL-0': 'a', 'DEL-1': 'b' } };
    expect(Object.keys(resolve(team, new Map(twice.map((p) => [p.id, p]))))).toHaveLength(1);
  });

  it('al cambiar de dibujo siguen los mismos once y el banquillo', () => {
    const before = bestTeam(owned, '4-3-3', rating);
    const after = reshape(before, '5-4-1', cards, rating);
    const a = resolve(before, cards);
    const b = resolve(after, cards);
    const eleven = (shape: string, list: Record<string, GamePlayer>) => DRAFT_SHAPES[shape].map((s) => list[s.id]?.id).sort();
    expect(eleven('5-4-1', b)).toEqual(eleven('4-3-3', a));
    expect(b['bench-3'].id).toBe(a['bench-3'].id);
  });

  it('los filtros dejan solo la posición, la liga y la selección pedidas', () => {
    const keeper = cards.get('p1')!;
    const forward = cards.get('f1')!;
    expect(passes(keeper, { ...NO_FILTERS, position: 'POR' })).toBe(true);
    expect(passes(forward, { ...NO_FILTERS, position: 'POR' })).toBe(false);
    expect(passes(forward, { ...NO_FILTERS, position: 'DEL' })).toBe(true);
    expect(passes(forward, { ...NO_FILTERS, league: 'esp.1', nation: 'Spain' })).toBe(true);
    expect(passes(forward, { ...NO_FILTERS, league: 'eng.1' })).toBe(false);
    expect(passes(forward, { ...NO_FILTERS, league: 'idolos' })).toBe(false);
    expect(passes(forward, { ...NO_FILTERS, nation: 'France' })).toBe(false);
    expect(passes(forward, NO_FILTERS)).toBe(true);
  });

  it('meter a quien ya está le cambia el sitio', () => {
    const team: MyTeam = { shape: '4-3-3', at: { 'DEL-0': 'f1', 'DEL-1': 'f2' } };
    expect(place(team, 'DEL-0', cards.get('f2')!, cards).at).toEqual({ 'DEL-0': 'f2', 'DEL-1': 'f1' });
    expect(place(team, 'DEL-2', cards.get('f2')!, cards).at).toEqual({ 'DEL-0': 'f1', 'DEL-2': 'f2' });
    expect(place(team, 'DEL-0', cards.get('f3')!, cards).at).toEqual({ 'DEL-0': 'f3', 'DEL-1': 'f2' });
  });

  it('arrastrar a un hueco libre muda la carta y quitarla la saca', () => {
    const team: MyTeam = { shape: '4-3-3', at: { 'DEL-0': 'f1' } };
    expect(move(team, 'DEL-0', 'bench-5').at).toEqual({ 'bench-5': 'f1' });
    expect(move(team, 'DEL-1', 'DEL-0')).toBe(team);
    expect(remove(team, 'DEL-0').at).toEqual({});
    expect(personOf(cards.get('f1')!)).toBe('f1|Spain');
  });
});
