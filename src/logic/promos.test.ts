import { describe, expect, it } from 'vitest';
import { GOLEADORES, withGoleadores } from '../data/goleadores';
import type { GamePlayer } from '../data/pools';
import { withPromo } from '../data/promo';
import eng from '../data/ligas/eng.1.json';
import fra from '../data/ligas/fra.1.json';
import ger from '../data/ligas/ger.1.json';
import ita from '../data/ligas/ita.1.json';
import ksa from '../data/ligas/ksa.1.json';
import tur from '../data/ligas/tur.1.json';
import { ONCE, withOnce } from '../data/once';
import { PROMESAS } from '../data/promesas';
import { withPromos } from '../data/promos';
import { seeded } from '../lib/core';
import { openPack, PACKS, specials } from './packs';
import { positionsOf } from './positions';
import { LEGEND_MIN, drawPack, ratingsFor } from './ratings';
import { listRating, ONCE_MAX, personId, PREFIX, PROMO_MAX, PROMOS } from './promo';

const player = (id: string, extra: Partial<GamePlayer> = {}) => ({ id, name: id, team: 'rma', position: 'DEL', played: 1, goals: 0, value: 0, ...extra }) as GamePlayer;

describe('promo Goleadores', () => {
  it('es otra carta, con su propia promo y su media', () => {
    const list = [player('231388'), player('1')];
    const out = withGoleadores(withPromo(list, [list[0]]));
    expect(out.map((p) => [p.id, p.promo])).toEqual([['231388', undefined], ['1', undefined], ['nav:231388', 'xmas'], ['gol:231388', 'goleadores']]);
    expect(personId('gol:231388')).toBe('231388');
    for (const base of Object.values(GOLEADORES)) expect(listRating(base)).toBeLessThan(LEGEND_MIN);
  });
});

describe('todas las promos', () => {
  const everyone = ['231388', '362150', '231050', '92800', '134283', '368992'];
  /** Todas las promos juntas, como en el draft: la de Navidad y encima las de lista */
  const dressed = (ids: string[]) => {
    const list = ids.map((id) => player(id));
    return withPromos(withPromo(list, list.slice(0, 2)));
  };
  const pool = dressed([...everyone, '1', '2', '3', '4', '5', '6']);
  const rating = (p: GamePlayer) => p.promoOvr ?? 75;

  it('todas las cartas de un jugador son la misma persona', () => {
    const mbappe = pool.filter((p) => personId(p.id) === '231388');
    expect(mbappe.map((p) => p.promo)).toEqual([undefined, 'xmas', 'once', 'goleadores']);
    expect(PROMOS.map((k) => personId(`${PREFIX[k]}7`))).toEqual(['7', '7', '7', '7', '7']);
  });

  it('nadie sale dos veces, y cada sobre de promo solo da la suya', () => {
    for (const id of ['once', 'goleadores', 'promesas', 'halloween'] as const) {
      const pack = PACKS.find((p) => p.id === id)!;
      const owners = pool.filter((p) => p.promo === id).map((p) => personId(p.id));
      for (let i = 0; i < 150; i++) {
        const cards = openPack(pack, pool, rating, new Set());
        expect(new Set(cards.map((c) => personId(c.id))).size).toBe(cards.length);
        // Con tan pocos jugadores, a veces ya han salido de siempre todos los que tienen esa promo
        expect(cards.some((c) => c.promo === id) || owners.every((o) => cards.some((c) => c.id === o))).toBe(true);
        expect(cards.every((c) => !c.promo || c.promo === id)).toBe(true);
      }
    }
  });

  it('el Once del Año son once cartas de 95 a 97, sin Courtois', () => {
    expect(Object.keys(ONCE)).toHaveLength(11);
    expect(ONCE['134283']).toBeUndefined();
    const dealt = withOnce(Object.keys(ONCE).map((id) => player(id)));
    const cards = dealt.filter((p) => p.promo);
    expect(cards).toHaveLength(11);
    // La media es la suya: la regla de subida de la de Navidad no la toca
    const ratings = ratingsFor(dealt, () => '');
    for (const card of cards) expect(ratings.get(card.id)).toBe(card.promoOvr);
    expect(ratings.get('onc:231388')).toBe(97);
    for (const card of cards) {
      expect(card.promoOvr).toBeGreaterThanOrEqual(95);
      expect(card.promoOvr).toBeLessThanOrEqual(ONCE_MAX);
    }
  });

  it('Mbappé juega de extremo izquierdo solo en su carta del Once', () => {
    expect(positionsOf({ id: 'onc:231388', position: 'DEL' })).toMatchObject({ main: 'EI', other: ['DC', 'MI'] });
    expect(positionsOf({ id: '231388', position: 'DEL' })).toMatchObject({ main: 'DC', other: ['EI', 'MI'] });
  });

  it('mezclado con las demás promos, el Once sale mucho menos', () => {
    const mixed = dressed(['231388', '362150', '1', '2', '3', '4', '5', '6', '7', '8']);
    const rng = seeded('once');
    const drawn = Array.from({ length: 1000 }, () => drawPack(mixed, () => 80, Array<string>(4).fill('DEL'), new Set(), [[0, 1]], 0, rng, undefined, 0, 1))
      .flat().filter((p) => p.promo && p.promo !== 'xmas');
    const share = drawn.filter((p) => p.promo === 'once').length / drawn.length;
    expect(share).toBeGreaterThan(0.03);
    expect(share).toBeLessThan(0.18);
  });

  it('el sobre de Navidad del mes da una de Navidad, no cualquier promo', () => {
    const month = specials(new Date(2026, 11, 5)).find((s) => s.id === 'month')!;
    let given = 0;
    for (let i = 0; i < 100; i++) {
      const cards = openPack(month, pool, rating, new Set());
      const xmas = cards.some((c) => c.promo === 'xmas');
      if (xmas) given++;
      // Solo falta si los dos que la tienen ya han salido con otra carta
      expect(xmas || ['231388', '362150'].every((id) => cards.some((c) => personId(c.id) === id))).toBe(true);
    }
    expect(given).toBeGreaterThan(40);
  });

  it('goleadores y promesas se quedan por debajo de las leyendas', () => {
    expect(PROMO_MAX).toBeLessThan(LEGEND_MIN);
    expect(PROMOS.map((k) => PREFIX[k])).toEqual(['onc:', 'nav:', 'gol:', 'jov:', 'hal:']);
  });

  it('las promesas de fuera de LaLiga tienen 21 años o menos', () => {
    const born = new Map([eng, ita, ger, fra, tur, ksa].flatMap((l) => (l.players as unknown as string[][]).map((p) => [p[0], p[8]])));
    const dated = Object.keys(PROMESAS).filter((id) => born.get(id));
    expect(dated.length).toBeGreaterThan(12);
    for (const id of dated) expect(born.get(id)! >= '2004-12-06').toBe(true);
  });
});
