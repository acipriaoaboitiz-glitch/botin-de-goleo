import { describe, expect, it } from 'vitest';
import { atHome, DEMOTED, IDOL_MAX, IDOL_MIN, NOW, PAST, withIdols } from '../data/idols';
import idols from '../data/idols.json';
import { ELDERS, groupOf, isTopCard, loadIdols, loadLegends, loadSquads, type GamePlayer } from '../data/pools';
import { teamById } from '../data/teams';
import { seeded } from '../lib/core';
import { openPack, PACKS } from './packs';
import { positionsOf } from './positions';
import { drawPack, LEGEND_MAX, LEGEND_MIN, ratingsFor } from './ratings';

const squad = (id: string, name: string, idol?: number) => ({ id, name, team: 'x', position: 'MED' as const, played: 1, goals: 0, value: 0, idol }) as unknown as GamePlayer;

describe('los ídolos del draft', () => {
  it('van de 93 a 99, y las leyendas de 96 a 99', () => {
    for (const rating of [...Object.values(PAST), ...Object.values(NOW), ...Object.values(DEMOTED)]) {
      expect(rating).toBeGreaterThanOrEqual(IDOL_MIN);
      expect(rating).toBeLessThanOrEqual(IDOL_MAX);
    }
    expect([IDOL_MIN, IDOL_MAX, LEGEND_MIN, LEGEND_MAX]).toEqual([93, 99, 96, 99]);
  });

  it('todos los retirados tienen media y puesto, y ninguno es ya leyenda', async () => {
    const [{ players }, legends] = await Promise.all([loadIdols(), loadLegends()]);
    expect(players).toHaveLength(idols.players.length);
    const taken = new Set(legends.players.map((p) => p.name));
    for (const p of players) {
      // Los que por lo que ganaron suben a leyenda: sin media de ídolo
      expect(PAST[p.id.slice(4)] === undefined, p.name).toBe(ELDERS.has(p.id));
      expect(taken.has(p.name), p.name).toBe(false);
      if (p.position === 'POR') expect(positionsOf(p).main).toBe('POR');
    }
  });

  it('cada retirado luce el club donde más jugó, enlazado con las plantillas si sigue en ellas', async () => {
    const squads = (await loadSquads('eng.1')).players;
    const legends = (await loadLegends()).players;
    // Como en el draft: las leyendas van en el mismo montón, con sus clubes sueltos
    const home = atHome((await loadIdols()).players, [...squads, ...legends]);
    const clubOf = (id: string) => teamById(home.find((p) => p.id === `ido:${id}`)!.team).name;
    expect(clubOf('terry')).toBe('Chelsea');
    expect(home.find((p) => p.id === 'ido:terry')!.team.startsWith('eng.1:')).toBe(true);
  });

  it('las leyendas que bajan lucen carta de ídolo en el draft, sin duplicarse ni tocar las demás', async () => {
    const legends = (await loadLegends()).players;
    const out = withIdols(legends, []);
    expect(out).toHaveLength(legends.length);
    for (const [id, rating] of Object.entries(DEMOTED)) {
      const card = out.find((p) => p.id === `leg:${id}`)!;
      expect(isTopCard(card), id).toBe(false);
      expect(groupOf(card), id).not.toBe('leyendas');
      expect(ratingsFor(out, (t) => t).get(card.id)).toBe(rating);
      // En los demás juegos siguen siendo leyendas
      expect(isTopCard(legends.find((p) => p.id === card.id)!), id).toBe(true);
    }
    for (const id of ['messi', 'seedorf', 'vandersar', 'cech']) expect(isTopCard(out.find((p) => p.id === `leg:${id}`)!), id).toBe(true);
    expect(ratingsFor(out, (t) => t).get('leg:seedorf')).toBe(LEGEND_MIN);
  });

  it('los ídolos con palmarés de leyenda suben sin cambiar de identificador', async () => {
    const out = withIdols([], (await loadIdols()).players);
    for (const id of ELDERS) {
      const card = out.find((p) => p.id === id)!;
      expect(isTopCard(card), id).toBe(true);
      expect(ratingsFor(out, (t) => t).get(id)).toBeGreaterThanOrEqual(LEGEND_MIN);
    }
  });

  it('el que sigue jugando cambia su carta: no sale dos veces', () => {
    const out = withIdols([squad('1', 'Luka Modric'), squad('2', 'Otro Cualquiera')], []);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ id: '1', idol: NOW['Luka Modrić'] });
    expect(out[1].idol).toBeUndefined();
    expect(ratingsFor(out, (t) => t).get('1')).toBe(NOW['Luka Modrić']);
  });

  const pool = [...Array.from({ length: 30 }, (_, i) => squad(`n${i}`, `N ${i}`)), ...Array.from({ length: 5 }, (_, i) => squad(`ido:${i}`, `I ${i}`, 90)), squad('leg:a', 'L')];
  const rating = (p: GamePlayer) => p.idol ?? (p.id === 'leg:a' ? 95 : 80);

  it('no salen en el sorteo corriente: solo con su probabilidad, y uno por sobre', () => {
    const wants = Array<string>(5).fill('MED');
    for (let i = 0; i < 40; i++) expect(drawPack(pool, rating, wants, new Set(), [[0, 1]], 0, seeded(`sin${i}`)).some((p) => p.idol)).toBe(false);
    const cards = drawPack(pool, rating, wants, new Set(), [[0, 1]], 0, seeded('con'), undefined, 1);
    expect(cards.filter((p) => p.idol)).toHaveLength(1);
    expect(new Set(cards.map((p) => p.id)).size).toBe(5);
  });

  it('el sobre de leyenda solo da leyendas', () => {
    const pack = PACKS.find((p) => p.id === 'legend')!;
    expect(openPack(pack, pool, rating, new Set(), seeded('l')).map((p) => p.id)).toEqual(['leg:a']);
  });
});
