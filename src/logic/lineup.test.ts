import { describe, expect, it } from 'vitest';
import type { Role } from '../data/formations';
import { inSlotOrder, moveLineup, parseTarget } from './lineup';

// El id empieza por la letra del puesto: g portero, d defensa, m medio, f delantero
const position = (id: string): Role => ({ g: 'POR', d: 'DEF', m: 'MED', f: 'DEL' } as const)[id[0] as 'g' | 'd' | 'm' | 'f'];
const placed = {
  'POR-0': 'g1', 'DEF-0': 'd1', 'DEF-1': 'd2', 'DEF-2': 'd3', 'DEF-3': 'd4',
  'MED-0': 'm1', 'MED-1': 'm2', 'MED-2': 'm3', 'DEL-0': 'f1', 'DEL-1': 'f2', 'DEL-2': 'f3',
};
const eleven = inSlotOrder('4-3-3', placed);
const move = (id: string, target: Parameters<typeof moveLineup>[4], from: Record<string, string> = placed) =>
  moveLineup('4-3-3', from, position, id, target);

describe('arrastrar en el campo', () => {
  it('guarda el once en el orden de los huecos', () => {
    expect(eleven).toEqual(['g1', 'd1', 'd2', 'd3', 'd4', 'm1', 'm2', 'm3', 'f1', 'f2', 'f3']);
  });

  it('dos titulares del mismo puesto se cambian el sitio', () => {
    expect(move('d1', { slot: 'DEF-2' })).toEqual(['g1', 'd3', 'd2', 'd1', 'd4', 'm1', 'm2', 'm3', 'f1', 'f2', 'f3']);
  });

  it('un suplente entra justo donde se suelta y saca a quien estaba', () => {
    expect(move('d9', { slot: 'DEF-1' })).toEqual(['g1', 'd1', 'd9', 'd3', 'd4', 'm1', 'm2', 'm3', 'f1', 'f2', 'f3']);
  });

  it('un titular soltado sobre un suplente le cede el hueco', () => {
    expect(move('m2', { player: 'm9' })).toEqual(['g1', 'd1', 'd2', 'd3', 'd4', 'm1', 'm9', 'm3', 'f1', 'f2', 'f3']);
  });

  it('al banquillo deja el hueco libre', () => {
    expect(move('f2', { bench: true })).toEqual(eleven.filter((id) => id !== 'f2'));
  });

  it('no mezcla puestos', () => {
    expect(move('d1', { slot: 'MED-0' })).toBe('role');
    expect(move('m9', { slot: 'DEL-0' })).toBe('role');
    expect(move('g1', { player: 'd9' })).toBe('role');
  });

  it('no guarda nada si no cambia', () => {
    expect(move('d1', { slot: 'DEF-0' })).toBeNull();
    expect(move('d9', { bench: true })).toBeNull();
    expect(move('d1', { player: 'd2' })).toBeNull();
    // Con un solo defensa, moverlo a un hueco vacío de su línea no cambia lo que se guarda
    expect(move('d1', { slot: 'DEF-3' }, { 'DEF-0': 'd1' })).toBeNull();
  });

  it('un suplente rellena un hueco vacío', () => {
    expect(move('f9', { slot: 'DEL-0' }, { 'POR-0': 'g1' })).toEqual(['g1', 'f9']);
  });

  it('lee el destino escrito en el campo', () => {
    expect(parseTarget('slot:DEF-1')).toEqual({ slot: 'DEF-1' });
    expect(parseTarget('player:leg:7')).toEqual({ player: 'leg:7' });
    expect(parseTarget('bench')).toEqual({ bench: true });
    expect(parseTarget(undefined)).toBeUndefined();
  });
});
