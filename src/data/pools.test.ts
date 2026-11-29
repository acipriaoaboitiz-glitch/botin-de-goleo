import { describe, expect, it } from 'vitest';
import { loadHistoric, loadLegends } from './pools';

describe('onces de la historia', () => {
  it('cada uno tiene once jugadores, un portero, nombre y dibujo dentro del campo', async () => {
    const teams = await loadHistoric();
    expect(teams.length).toBeGreaterThanOrEqual(7);
    for (const x of teams) {
      expect(x.name, x.id).toBeTruthy();
      expect(x.players, x.id).toHaveLength(11);
      expect(new Set(x.players.map((p) => p.player.id)).size, x.id).toBe(11);
      expect(x.players.filter((p) => p.player.position === 'POR'), x.id).toHaveLength(1);
      expect(x.players.every((p) => p.x > 0 && p.x < 100 && p.y > 0 && p.y < 100), x.id).toBe(true);
    }
  });
  it('las leyendas que están en un once se reconocen como la misma', async () => {
    const ids = new Set((await loadLegends()).players.map((p) => p.id));
    const used = (await loadHistoric()).flatMap((x) => x.players.map((p) => p.player.id)).filter((id) => id.startsWith('leg:'));
    expect(used.length).toBeGreaterThan(5);
    expect(used.filter((id) => !ids.has(id))).toEqual([]);
  });
});
