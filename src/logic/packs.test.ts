import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { championPick, countdown, openPack, PACKS, RUNNER, spare, specials, type PackId } from './packs';

const TEAMS = ['rma', 'eng.1:a', 'ita.1:b', 'ger.1:c', 'fra.1:d'];
const card = (id: string, rating: number) => ({ id, position: 'DEL', rating, team: TEAMS[rating % TEAMS.length] });
const pool = [
  ...Array.from({ length: 400 }, (_, i) => card(`n${i}`, 60 + (i % 32))),
  card('leg:a', 95), card('leg:b', 97),
];
const rating = (p: { rating: number }) => p.rating;
const pack = (id: PackId) => PACKS.find((p) => p.id === id)!;

describe('sobres del draft', () => {
  it('traen sus cartas sin repetirse y de mayor a menor media', () => {
    const cards = openPack(pack('bronze'), pool, rating, new Set(), seeded('a'));
    expect(new Set(cards.map((c) => c.id)).size).toBe(5);
    expect(cards.map(rating)).toEqual(cards.map(rating).sort((a, b) => b - a));
  });

  it('los que prometen una media la cumplen', () => {
    for (const id of ['silver', 'gold', 'stars'] as const) {
      for (let i = 0; i < 40; i++) {
        const cards = openPack(pack(id), pool, rating, new Set(), seeded(`${id}${i}`));
        expect(Math.max(...cards.map(rating)), id).toBeGreaterThanOrEqual(pack(id).sure!);
      }
    }
  });

  it('el de leyenda da una que falta', () => {
    for (let i = 0; i < 10; i++) {
      expect(openPack(pack('legend'), pool, rating, new Set(['leg:a']), seeded(`l${i}`)).map((c) => c.id)).toEqual(['leg:b']);
    }
  });

  it('los de un puesto solo traen de ese puesto y el de ídolos trae uno', () => {
    const mixed = [
      ...pool,
      ...pool.slice(0, 100).map((c, i) => ({ ...c, id: `d${i}`, position: 'DEF' })),
      { ...card('ido:z', 93), idol: 93 },
    ];
    for (let i = 0; i < 20; i++) {
      expect(openPack(pack('wall'), mixed, rating, new Set(), seeded(`w${i}`)).every((c) => c.position === 'DEF')).toBe(true);
      expect(openPack(pack('idols'), mixed, rating, new Set(), seeded(`i${i}`)).map((c) => c.id)).toContain('ido:z');
    }
  });

  it('los de tiempo limitado cambian con el reloj', () => {
    // Un miércoles a las 13:30
    const wednesday = specials(new Date(2026, 11, 2, 13, 30));
    const by = (list: typeof wednesday, id: PackId) => list.find((s) => s.id === id)!;
    expect(by(wednesday, 'weekend').open).toBe(false);
    expect(by(wednesday, 'weekend').until).toBe(new Date(2026, 11, 4).getTime());
    expect(by(wednesday, 'flash').until).toBe(new Date(2026, 11, 2, 16).getTime());
    expect(by(wednesday, 'week').until).toBe(new Date(2026, 11, 7).getTime());
    expect(by(wednesday, 'month').name).toBe('Sobre de Navidad');
    const sunday = specials(new Date(2026, 11, 6, 22));
    expect(by(sunday, 'weekend').open).toBe(true);
    expect(by(sunday, 'week').period).toBe(by(wednesday, 'week').period);
    const monday = specials(new Date(2026, 11, 7, 1));
    expect(by(monday, 'week').period).not.toBe(by(wednesday, 'week').period);
    expect(by(monday, 'week').league).not.toBe(by(wednesday, 'week').league);
    expect(countdown(by(wednesday, 'flash').until - new Date(2026, 11, 2, 13, 30).getTime())).toBe('02:30:00');
    expect(countdown(90_061_000)).toBe('1 d 01:01:01');
  });

  it('el del subcampeón da tres figuras distintas y ninguna leyenda', () => {
    for (let i = 0; i < 30; i++) {
      const cards = openPack(RUNNER, pool, rating, new Set(), seeded(`r${i}`));
      expect(new Set(cards.map((c) => c.id)).size).toBe(3);
      expect(cards.every((c) => rating(c) >= 86 && !c.id.startsWith('leg:'))).toBe(true);
    }
  });

  it('el player pick del campeón da cuatro distintas, leyendas e ídolos que faltan', () => {
    const figures = [
      ...pool,
      card('leg:c', 96), card('leg:d', 98),
      ...['a', 'b', 'c'].map((n) => ({ ...card(`ido:${n}`, 94), idol: 94 })),
    ];
    for (let i = 0; i < 30; i++) {
      const ids = championPick(figures, new Set(['leg:a']), seeded(`p${i}`)).map((c) => c.id);
      expect(new Set(ids).size).toBe(4);
      expect(ids).not.toContain('leg:a');
      expect(ids.filter((id) => id.startsWith('leg:'))).toHaveLength(2);
      expect(ids.filter((id) => id.startsWith('ido:'))).toHaveLength(2);
    }
    // Si solo quedan de una clase, se completa con ella
    expect(championPick(figures, new Set(['ido:a', 'ido:b', 'ido:c']), seeded('s'))).toHaveLength(4);
  });

  it('cambiar repetidas nunca sale a cuenta', () => {
    for (const p of [...PACKS.filter((x) => x.price && x.id !== 'legend'), ...specials(new Date(2026, 11, 5))]) {
      let back = 0;
      for (let i = 0; i < 200; i++) {
        back += openPack(p, pool, rating, new Set(), seeded(`${p.id}-${i}`)).reduce((n, c) => n + spare(c.rating, c.id.startsWith('leg:')), 0);
      }
      expect(back / 200, p.id).toBeLessThan(p.price);
    }
    expect(spare(95, true)).toBeLessThan(pack('legend').price);
  });
});
