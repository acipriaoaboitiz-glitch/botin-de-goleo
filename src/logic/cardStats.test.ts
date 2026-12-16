import { describe, expect, it } from 'vitest';
import legends from '../data/legends.json';
import idols from '../data/idols.json';
import { RETIRED_STATS } from '../data/realStats';
import { statsOf } from './cardStats';

describe('estadísticas de las cartas', () => {
  it('todas las leyendas e ídolos tienen las suyas, puestas a mano', () => {
    for (const p of [...legends.players, ...idols.players]) {
      expect(RETIRED_STATS[p.id], p.id).toHaveLength(6);
    }
  });

  it('Klose no es un velocista: remata, no corre', () => {
    const [pace, shot] = statsOf({ id: 'leg:klose' }, 'DC', 95).values;
    expect(pace).toBeLessThan(85);
    expect(shot).toBeGreaterThan(90);
  });

  it('una estrella sube con su promo, y nadie se llena de 99', () => {
    const base = statsOf({ id: '1', name: 'Kylian Mbappé' }, 'DC', 91).values;
    const promo = statsOf({ id: '1', name: 'Kylian Mbappé' }, 'DC', 94).values;
    expect(promo[1]).toBe(base[1] + 3);
    const unknown = statsOf({ id: 'x' }, 'DC', 92).values;
    expect(unknown.filter((v) => v === 99)).toHaveLength(0);
  });
});
