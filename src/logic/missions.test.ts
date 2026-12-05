import { describe, expect, it } from 'vitest';
import { countryEs } from '../data/countries';
import { loadLegends, loadSquads, OTHER_LEAGUES } from '../data/pools';
import { ALL_BONUS, claim, dailyMissions, doneOn, MISSION_NATIONS, NO_MISSIONS, valueOf, type Side } from './missions';

const DAY = '2026-12-05';

/** Un once que cumple justo lo que se pide ese día */
const fitting = (day: string): Side => {
  const [nation, chemistry, rating] = dailyMissions(day);
  return { nations: Array.from({ length: 11 }, (_, i) => (i < nation.target ? nation.nation! : 'Japan')), chemistry: chemistry.target, rating: rating.target };
};

const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10));

describe('misiones del día del draft', () => {
  it('el mismo día salen las mismas y el país cambia de un día al siguiente', () => {
    expect(dailyMissions(DAY)).toEqual(dailyMissions(DAY));
    for (let i = 1; i < days.length; i++) expect(dailyMissions(days[i])[0].nation).not.toBe(dailyMissions(days[i - 1])[0].nation);
    expect(new Set(days.map((d) => dailyMissions(d)[0].nation)).size).toBe(MISSION_NATIONS.length);
  });

  it('nunca piden a la vez la química y la valoración más altas', () => {
    for (const day of days) {
      const [, chemistry, rating] = dailyMissions(day);
      expect(chemistry.target === 95 && rating.target === 89, day).toBe(false);
    }
  });

  it('de cada país pedido hay de sobra en la app', async () => {
    const players = [...(await Promise.all(OTHER_LEAGUES.map(loadSquads))).flatMap((r) => r.players), ...(await loadLegends()).players];
    for (const [nation, target] of MISSION_NATIONS) {
      expect(players.filter((p) => p.nation === nation).length, countryEs(nation)).toBeGreaterThan(target * 10);
    }
  });

  it('cuenta solo los titulares de ese país', () => {
    const [nation] = dailyMissions(DAY);
    expect(valueOf(nation, { nations: [nation.nation!, null, 'Japan', nation.nation!], chemistry: 0, rating: 0 })).toBe(2);
  });

  it('cada meta paga una sola vez al día, y las tres juntas dan el extra', () => {
    const first = claim(NO_MISSIONS, DAY, fitting(DAY));
    expect(first.fresh).toEqual(['nation', 'chemistry', 'rating', 'all']);
    expect(first.coins).toBe(dailyMissions(DAY).reduce((a, m) => a + m.coins, ALL_BONUS));
    const again = claim(first.log, DAY, fitting(DAY));
    expect(again).toMatchObject({ coins: 0, fresh: [] });
    expect(again.log).toBe(first.log);
  });

  it('cumplidas en drafts distintos se cobran, pero sin el extra', () => {
    const full = fitting(DAY);
    const [, chemistry] = dailyMissions(DAY);
    const onlyChemistry = claim(NO_MISSIONS, DAY, { nations: [], chemistry: full.chemistry, rating: 0 });
    expect(onlyChemistry).toMatchObject({ coins: chemistry.coins, fresh: ['chemistry'] });
    const rest = claim(onlyChemistry.log, DAY, { ...full, chemistry: 0 });
    expect(rest.fresh).toEqual(['nation', 'rating']);
    expect(doneOn(rest.log, DAY)).not.toContain('all');
  });

  it('al día siguiente se vuelve a empezar', () => {
    const first = claim(NO_MISSIONS, DAY, fitting(DAY));
    expect(doneOn(first.log, '2026-12-06')).toEqual([]);
    expect(claim(first.log, '2026-12-06', fitting('2026-12-06')).fresh).toHaveLength(4);
  });
});
