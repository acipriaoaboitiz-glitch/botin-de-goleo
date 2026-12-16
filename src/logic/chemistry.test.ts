import { describe, expect, it } from 'vitest';
import { DRAFT_SHAPES, DRAFT_SHAPE_NAMES, shapeParts } from '../data/formations';
import { chemistry, chemistryBoost, linkBetween, MAX_CHEMISTRY, neighbours, type Mate } from './chemistry';

let id = 0;
const mate = (nation: string, league: string, wild = false, club = `c${id}`): Mate => ({ id: String(id++), nation, league, club, wild });

describe('química del draft', () => {
  /** Tres en fila: el del centro toca a los otros dos */
  const row = [{ id: 'a', x: 20, y: 50 }, { id: 'b', x: 50, y: 50 }, { id: 'c', x: 80, y: 50 }];
  const three = (a: Mate, b: Mate, c: Mate) => chemistry(row, { a, b, c });

  it('bien colocado y sin nada en común se queda en lo mínimo', () => {
    expect([...three(mate('x', '1'), mate('y', '2'), mate('z', '3')).each.values()]).toEqual([3, 3, 3]);
  });

  it('con las líneas verdes llega a 10, y con naranjas se queda a medias', () => {
    expect([...three(mate('x', '1'), mate('x', '1'), mate('x', '1')).each.values()]).toEqual([10, 10, 10]);
    expect([...three(mate('x', '1'), mate('y', '1'), mate('z', '1')).each.values()]).toEqual([8, 8, 8]);
  });

  it('en un puesto parecido rinde menos, y fuera de su línea casi nada', () => {
    const squad = [mate('x', '1'), mate('x', '1'), mate('x', '1')];
    expect([...three({ ...squad[0], fit: 'orange' }, squad[1], { ...squad[2], fit: 'red' }).each.values()]).toEqual([7, 10, 3]);
  });

  it('un once clavado llega a 100 y no pasa de ahí', () => {
    const slots = DRAFT_SHAPES['4-3-3'] ?? Object.values(DRAFT_SHAPES)[0];
    const xi = Object.fromEntries(slots.map((s) => [s.id, mate('x', '1')]));
    expect(chemistry(slots, xi).total).toBe(MAX_CHEMISTRY);
  });

  it('verde con país y liga, naranja con solo una de las dos y rojo sin ninguna', () => {
    expect(linkBetween(mate('x', '1'), mate('x', '1'))).toBe('strong');
    expect(linkBetween(mate('x', '1'), mate('y', '1'))).toBe('weak');
    expect(linkBetween(mate('x', '1'), mate('x', '2'))).toBe('weak');
    expect(linkBetween(mate('x', '1'), mate('y', '2'))).toBe('none');
  });

  it('dos del mismo club van en verde aunque sean de países distintos', () => {
    expect(linkBetween(mate('x', '1', false, 'rma'), mate('y', '1', false, 'rma'))).toBe('strong');
    expect(linkBetween(mate('x', '1', false, 'rma'), mate('y', '1', false, 'bar'))).toBe('weak');
  });

  it('una leyenda o un ídolo va en verde con cualquiera', () => {
    expect(linkBetween(mate('x', 'leyendas', true), mate('y', '2'))).toBe('strong');
    expect(linkBetween(mate('y', '2'), mate('x', 'ido', true))).toBe('strong');
  });

  it('en el 4-1-2-1-2 abierto los interiores no se cruzan el campo: se unen con el MCD y el MCO', () => {
    const slots = DRAFT_SHAPES['4-1-2-1-2 abierta'];
    const spot = Object.fromEntries(slots.map((s) => [s.id, s.spot]));
    const pairs = neighbours(slots).map(([a, b]) => [spot[a], spot[b]].sort().join('-'));
    expect(pairs).not.toContain('MD-MI');
    expect(pairs).toContain('MCD-MI');
    expect(pairs).toContain('MCD-MD');
  });

  it('las bandas de arriba se unen con el delantero centro', () => {
    for (const slots of Object.values(DRAFT_SHAPES)) {
      if (!slots.some((s) => s.spot === 'DC')) continue;
      const pairs = neighbours(slots);
      for (const w of slots.filter((s) => ['MI', 'MD', 'EI', 'ED'].includes(s.spot ?? ''))) {
        const mates = pairs.filter((p) => p.includes(w.id)).map(([a, b]) => slots.find((s) => s.id === (a === w.id ? b : a))?.spot);
        expect(mates).toContain('DC');
      }
    }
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
