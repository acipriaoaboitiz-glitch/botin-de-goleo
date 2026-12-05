import { describe, expect, it } from 'vitest';
import { GOLEADORES, withGoleadores } from '../data/goleadores';
import { NAVIDAD, withNavidad } from '../data/navidad';
import type { GamePlayer } from '../data/pools';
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
import { openPack, PACKS } from './packs';
import { positionsOf } from './positions';
import { LEGEND_MIN, drawPack, ratingsFor } from './ratings';
import { ONCE_MAX, personId, PREFIX, promoRating, PROMO_MAX, PROMOS } from './promo';

const player = (id: string, extra: Partial<GamePlayer> = {}) => ({ id, name: id, team: 'rma', position: 'DEL', played: 1, goals: 0, value: 0, ...extra }) as GamePlayer;

describe('promo Goleadores', () => {
  it('es otra carta, con su propia promo y su media', () => {
    const out = withGoleadores(withNavidad([player('231388'), player('1')]));
    expect(out.map((p) => [p.id, p.campaign])).toEqual([['231388', undefined], ['1', undefined], ['nav:231388', 'navidad'], ['gol:231388', 'goleadores']]);
    expect(personId('gol:231388')).toBe('231388');
    for (const base of Object.values(GOLEADORES)) expect(promoRating(base)).toBeLessThan(LEGEND_MIN);
  });
});

describe('todas las promos', () => {
  const everyone = ['231388', '362150', '231050', '92800', '134283', '368992'];
  const pool = withPromos([...everyone, '1', '2', '3', '4', '5', '6'].map((id) => player(id)));

  it('todas las cartas de un jugador son la misma persona', () => {
    const mbappe = pool.filter((p) => personId(p.id) === '231388');
    expect(mbappe.map((p) => p.campaign)).toEqual([undefined, 'once', 'navidad', 'goleadores']);
    expect(PROMOS.map((k) => personId(`${PREFIX[k]}7`))).toEqual(['7', '7', '7', '7']);
  });

  it('nadie sale dos veces, y cada sobre de promo solo da la suya', () => {
    for (const id of PROMOS) {
      const pack = PACKS.find((p) => p.id === id)!;
      const owners = pool.filter((p) => p.campaign === id).map((p) => personId(p.id));
      for (let i = 0; i < 150; i++) {
        const cards = openPack(pack, pool, (p) => p.promo ?? 75, new Set());
        expect(new Set(cards.map((c) => personId(c.id))).size).toBe(cards.length);
        // Con tan pocos jugadores, a veces ya han salido de siempre todos los que tienen esa promo
        expect(cards.some((c) => c.campaign === id) || owners.every((o) => cards.some((c) => c.id === o))).toBe(true);
        expect(cards.every((c) => !c.campaign || c.campaign === id)).toBe(true);
      }
    }
  });

  it('el Once del Año son once cartas de 95 a 97, sin Courtois', () => {
    expect(Object.keys(ONCE)).toHaveLength(11);
    expect(ONCE['134283']).toBeUndefined();
    const cards = withOnce(Object.keys(ONCE).map((id) => player(id))).filter((p) => p.campaign);
    expect(cards).toHaveLength(11);
    for (const card of cards) {
      expect(card.promo).toBeGreaterThanOrEqual(LEGEND_MIN);
      expect(card.promo).toBeLessThanOrEqual(ONCE_MAX);
    }
  });

  it('Mbappé juega de extremo izquierdo solo en su carta del Once', () => {
    expect(positionsOf({ id: 'onc:231388', position: 'DEL' })).toMatchObject({ main: 'EI', other: ['DC'] });
    expect(positionsOf({ id: '231388', position: 'DEL' }).main).toBe('DC');
  });

  it('mezclado con las demás promos, el Once sale mucho menos', () => {
    const mixed = withPromos(['231388', '362150', '1', '2', '3', '4', '5', '6', '7', '8'].map((id) => player(id)));
    const rng = seeded('once');
    const drawn = Array.from({ length: 1000 }, () => drawPack(mixed, () => 80, Array<string>(4).fill('DEL'), new Set(), [[0, 1]], 0, rng, undefined, 0, 1))
      .flat().filter((p) => p.campaign);
    const share = drawn.filter((p) => p.campaign === 'once').length / drawn.length;
    expect(share).toBeGreaterThan(0.03);
    expect(share).toBeLessThan(0.18);
  });

  it('las promesas de fuera de LaLiga tienen 21 años o menos', () => {
    const born = new Map([eng, ita, ger, fra, tur, ksa].flatMap((l) => (l.players as unknown as string[][]).map((p) => [p[0], p[8]])));
    const dated = Object.keys(PROMESAS).filter((id) => born.get(id));
    expect(dated.length).toBeGreaterThan(12);
    for (const id of dated) expect(born.get(id)! >= '2004-12-06').toBe(true);
  });
});

describe('promo de Navidad', () => {
  it('sube más a quien menos media tiene, sin adelantar a quien tenía más', () => {
    const bases = Array.from({ length: 40 }, (_, i) => 60 + i).filter((b) => b <= 91);
    for (const base of bases) {
      expect(promoRating(base)).toBeGreaterThan(base);
      expect(promoRating(base + 1)).toBeGreaterThanOrEqual(promoRating(base));
      expect(promoRating(base + 1) - (base + 1)).toBeLessThanOrEqual(promoRating(base) - base);
    }
    expect(promoRating(67)).toBe(79);
    expect(promoRating(80)).toBe(87);
    expect(promoRating(91)).toBe(93);
  });

  it('ninguna llega a las leyendas', () => {
    expect(PROMO_MAX).toBeLessThan(LEGEND_MIN);
    for (const base of Object.values(NAVIDAD)) expect(promoRating(base)).toBeLessThan(LEGEND_MIN);
  });

  it('añade una segunda carta sin tocar la de siempre ni heredar la de ídolo', () => {
    const list = [player('231388'), player('143564', { idol: 88 }), player('1')];
    const out = withNavidad(list);
    expect(out.slice(0, 3)).toEqual(list);
    expect(out.slice(3).map((p) => [p.id, p.promo, p.idol])).toEqual([['nav:231388', 93, undefined], ['nav:143564', 89, undefined]]);
    const ratings = ratingsFor(out, () => '');
    expect(ratings.get('nav:231388')).toBe(93);
    expect(ratings.get('143564')).toBe(88);
  });

  it('la de Navidad de un ídolo mejora la suya', () => {
    // Aspas parte de 80: por puntos se quedaría en 87, por debajo de su Ídolo de 88
    const [aspas] = withNavidad([player('92800', { idol: 88 })]).slice(1);
    expect(aspas.promo).toBe(89);
    expect(withNavidad([player('92800')])[1].promo).toBe(87);
  });

  it('en un sobre nunca salen las dos cartas del mismo', () => {
    // Pocos normales además de los dos con promo, para que coincidan a menudo
    const pool = withNavidad([player('231388'), player('362150'), ...['1', '2', '3', '4', '5', '6'].map((id) => player(id))]);
    for (let i = 0; i < 60; i++) {
      const cards = drawPack(pool, () => 80, Array<string>(4).fill('DEL'), new Set(), [[0, 1]], 0, Math.random, undefined, 0, 1);
      expect(new Set(cards.map((c) => personId(c.id))).size).toBe(cards.length);
      // Si ya han salido las dos de siempre, no queda quien dar
      const both = ['231388', '362150'].every((id) => cards.some((c) => c.id === id));
      expect(cards.some((c) => c.promo) || both).toBe(true);
    }
    const left = drawPack(pool, () => 80, ['DEL'], new Set(['231388', 'nav:362150']), [[0, 1]], 0, Math.random, undefined, 0, 1);
    expect(['231388', '362150']).not.toContain(personId(left[0].id));
  });
});
