import { describe, expect, it } from 'vitest';
import { autofill, completes, SBCS, squadAvg, type SbcCard } from './sbc';

const card = (id: string, rating: number, league = 'esp.1', nation = 'Spain', special = false): SbcCard => ({ id, rating, league, nation, special });
const sbc = (id: string) => SBCS.find((s) => s.id === id)!;

describe('SBC', () => {
  it('la media se redondea hacia abajo', () => {
    expect(squadAvg([card('a', 80), card('b', 81)])).toBe(80);
  });

  it('el intercambio pide cinco cartas cualesquiera', () => {
    const five = [1, 2, 3, 4, 5].map((i) => card(`c${i}`, 60));
    expect(completes(sbc('intercambio'), five)).toBe(true);
    expect(completes(sbc('intercambio'), five.slice(1))).toBe(false);
  });

  it('rellena con las repetidas y las de menos media que llegan', () => {
    const cards = Array.from({ length: 20 }, (_, i) => card(`c${i}`, 65 + i));
    const pick = autofill(sbc('plata'), cards, new Set(['c19']))!;
    expect(pick).toHaveLength(11);
    expect(completes(sbc('plata'), pick)).toBe(true);
    // No gasta las mejores si no hace falta
    expect(pick.some((c) => c.id === 'c18')).toBe(false);
  });

  it('no toca tu equipo salvo las repetidas', () => {
    const cards = Array.from({ length: 12 }, (_, i) => card(`c${i}`, 80));
    expect(autofill(sbc('plata'), cards, new Set(), new Set(['c0', 'c1']))).toBeUndefined();
    expect(autofill(sbc('plata'), cards, new Set(['c0']), new Set(['c0', 'c1']))).toHaveLength(11);
  });

  it('cumple la misma liga', () => {
    const cards = [
      ...Array.from({ length: 6 }, (_, i) => card(`e${i}`, 78, 'eng.1', 'England')),
      ...Array.from({ length: 8 }, (_, i) => card(`s${i}`, 77, 'esp.1', `P${i}`)),
    ];
    const pick = autofill(sbc('liga'), cards, new Set())!;
    expect(completes(sbc('liga'), pick)).toBe(true);
  });

  it('las estrellas piden una leyenda o ídolo', () => {
    const cards = Array.from({ length: 12 }, (_, i) => card(`c${i}`, 86));
    expect(autofill(sbc('estrellas'), cards, new Set())).toBeUndefined();
    const pick = autofill(sbc('estrellas'), [...cards, card('leg:x', 95, 'leyendas', 'Brazil', true)], new Set())!;
    expect(pick.some((c) => c.special)).toBe(true);
  });
});

describe('SBC de país', () => {
  it('junta cinco del mismo país', () => {
    const cards = [
      ...Array.from({ length: 5 }, (_, i) => card(`f${i}`, 79, 'fra.1', 'France')),
      ...Array.from({ length: 8 }, (_, i) => card(`o${i}`, 80, 'esp.1', `P${i}`)),
    ];
    const pick = autofill(SBCS.find((s) => s.id === 'nacion')!, cards, new Set())!;
    expect(pick.filter((c) => c.nation === 'France')).toHaveLength(5);
  });
});
