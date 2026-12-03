import { describe, expect, it } from 'vitest';
import { DRAFT_SHAPES } from '../data/formations';
import { chemistry, chemistryBoost, linkBetween, neighbours, type Mate } from './chemistry';

let id = 0;
const mate = (club: string, nation: string, league: string, legend = false): Mate => ({ id: String(id++), club, nation, league, legend });

describe('química del draft', () => {
  it('sin nada en común no hay química', () => {
    expect(chemistry([mate('a', 'x', '1'), mate('b', 'y', '2'), mate('c', 'z', '3')]).total).toBe(0);
  });

  it('dos del mismo club o del mismo país dan un punto a cada uno', () => {
    expect(chemistry([mate('a', 'x', '1'), mate('a', 'y', '2')]).total).toBe(2);
    expect(chemistry([mate('a', 'x', '1'), mate('b', 'x', '2')]).total).toBe(2);
  });

  it('la liga pide tres', () => {
    expect(chemistry([mate('a', 'x', '1'), mate('b', 'y', '1')]).total).toBe(0);
    expect(chemistry([mate('a', 'x', '1'), mate('b', 'y', '1'), mate('c', 'z', '1')]).total).toBe(3);
  });

  it('nadie pasa de 3 y un once clavado llega a 33', () => {
    const squad = Array.from({ length: 11 }, () => mate('a', 'x', '1'));
    const result = chemistry(squad);
    expect([...result.each.values()].every((v) => v === 3)).toBe(true);
    expect(result.total).toBe(33);
  });

  it('la leyenda tiene 3, cuenta doble para su país y suma a todas las ligas', () => {
    const legend = mate('viejo', 'x', 'leyendas', true);
    const local = mate('a', 'x', '1');
    const other = mate('b', 'y', '1');
    const result = chemistry([legend, local, other]);
    expect(result.each.get(legend.id)).toBe(3);
    // País: la leyenda vale dos y él uno. Liga: dos de la liga más la leyenda
    expect(result.each.get(local.id)).toBe(2);
    expect(result.each.get(other.id)).toBe(1);
  });

  it('el enlace es verde con club o dos cosas, ámbar con una', () => {
    expect(linkBetween(mate('a', 'x', '1'), mate('a', 'y', '1'))).toBe('strong');
    expect(linkBetween(mate('a', 'x', '1'), mate('b', 'x', '1'))).toBe('strong');
    expect(linkBetween(mate('a', 'x', '1'), mate('b', 'y', '1'))).toBe('weak');
    expect(linkBetween(mate('a', 'x', '1'), mate('b', 'y', '2'))).toBe('none');
    expect(linkBetween(mate('v', 'x', 'leyendas', true), mate('b', 'y', '2'))).toBe('weak');
  });

  it('en todas las formaciones nadie se queda suelto', () => {
    for (const slots of Object.values(DRAFT_SHAPES)) {
      const joined = new Set(neighbours(slots).flat());
      expect(joined.size).toBe(11);
    }
  });

  it('la ayuda en el partido crece con la química', () => {
    expect(chemistryBoost(0)).toBe(0);
    expect(chemistryBoost(33)).toBe(6);
  });
});
