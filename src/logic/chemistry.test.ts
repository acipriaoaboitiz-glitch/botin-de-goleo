import { describe, expect, it } from 'vitest';
import { DRAFT_SHAPES, DRAFT_SHAPE_NAMES, shapeParts } from '../data/formations';
import { chemistry, chemistryBoost, linkBetween, MAX_CHEMISTRY, neighbours, type Mate } from './chemistry';

let id = 0;
const mate = (club: string, nation: string, league: string, legend = false): Mate => ({ id: String(id++), club, nation, league, legend });

describe('química del draft', () => {
  /** Tres en fila: el del centro toca a los otros dos */
  const row = [{ id: 'a', x: 20, y: 50 }, { id: 'b', x: 50, y: 50 }, { id: 'c', x: 80, y: 50 }];
  const three = (a: Mate, b: Mate, c: Mate) => chemistry(row, { a, b, c });

  it('bien colocado y sin nada en común se queda en lo mínimo', () => {
    expect([...three(mate('a', 'x', '1'), mate('b', 'y', '2'), mate('c', 'z', '3')).each.values()]).toEqual([3, 3, 3]);
  });

  it('con las líneas verdes llega a 10, y con naranjas se queda a medias', () => {
    expect([...three(mate('a', 'x', '1'), mate('a', 'y', '1'), mate('a', 'z', '1')).each.values()]).toEqual([10, 10, 10]);
    expect([...three(mate('a', 'x', '1'), mate('b', 'y', '1'), mate('c', 'z', '1')).each.values()]).toEqual([8, 8, 8]);
  });

  it('en un puesto parecido rinde menos, y fuera de su línea casi nada', () => {
    const squad = [mate('a', 'x', '1'), mate('a', 'x', '1'), mate('a', 'x', '1')];
    expect([...three({ ...squad[0], fit: 'orange' }, squad[1], { ...squad[2], fit: 'red' }).each.values()]).toEqual([7, 10, 3]);
  });

  it('un once clavado llega a 100 y no pasa de ahí', () => {
    const slots = DRAFT_SHAPES['4-3-3'] ?? Object.values(DRAFT_SHAPES)[0];
    const xi = Object.fromEntries(slots.map((s) => [s.id, mate('a', 'x', '1')]));
    expect(chemistry(slots, xi).total).toBe(MAX_CHEMISTRY);
  });

  it('el enlace es verde con club o país y liga, naranja con una de las dos y rojo sin nada', () => {
    expect(linkBetween(mate('a', 'x', '1'), mate('a', 'y', '1'))).toBe('strong');
    expect(linkBetween(mate('a', 'x', '1'), mate('b', 'x', '1'))).toBe('strong');
    expect(linkBetween(mate('a', 'x', '1'), mate('b', 'y', '1'))).toBe('weak');
    expect(linkBetween(mate('a', 'x', '1'), mate('b', 'x', '2'))).toBe('weak');
    expect(linkBetween(mate('a', 'x', '1'), mate('b', 'y', '2'))).toBe('none');
    expect(linkBetween(mate('v', 'x', 'leyendas', true), mate('b', 'y', '2'))).toBe('weak');
    expect(linkBetween(mate('v', 'x', 'leyendas', true), mate('b', 'x', '2'))).toBe('strong');
  });

  it('en todas las formaciones nadie se queda suelto', () => {
    for (const slots of Object.values(DRAFT_SHAPES)) {
      const joined = new Set(neighbours(slots).flat());
      expect(joined.size).toBe(11);
    }
  });

  it('en ninguna formación se pisan dos cartas', () => {
    for (const [name, slots] of Object.entries(DRAFT_SHAPES)) {
      expect(slots, name).toHaveLength(11);
      expect(slots.filter((s) => s.spot === 'POR'), name).toHaveLength(1);
      for (const a of slots) {
        for (const b of slots) {
          if (a !== b) expect(Math.abs(a.x - b.x) >= 17 || Math.abs(a.y - b.y) >= 15, `${name}: ${a.spot} y ${b.spot}`).toBe(true);
        }
      }
    }
  });

  it('cada dibujo suma diez jugadores de campo', () => {
    expect(DRAFT_SHAPE_NAMES.length).toBeGreaterThanOrEqual(28);
    for (const name of DRAFT_SHAPE_NAMES) {
      expect(shapeParts(name).base.split('-').reduce((total, n) => total + Number(n), 0), name).toBe(10);
    }
  });

  it('la ayuda en el partido crece con la química', () => {
    expect(chemistryBoost(0)).toBe(0);
    expect(chemistryBoost(50)).toBe(3);
    expect(chemistryBoost(MAX_CHEMISTRY)).toBe(6);
  });
});
