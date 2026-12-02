import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import {
  cpuCell, cpuStat, draftRating, hints, linkOf, minePoints, mineBoard, packFor, rarity, rarityPoints, solved, teamStrength, versus, winnerOf, type Board, type Traits,
} from './modes';

describe('tres en raya', () => {
  it('reconoce la línea ganadora', () => {
    const board: Board = ['X', 'X', 'X', null, 'O', 'O', null, null, null];
    expect(winnerOf(board)).toEqual({ mark: 'X', line: [0, 1, 2] });
    expect(winnerOf(Array(9).fill(null))).toBeUndefined();
  });

  it('el rival gana si puede y si no, tapa; siempre dentro de lo que puede elegir', () => {
    const always = () => 0;
    // O tiene 3 y 4: gana en el 5
    expect(cpuCell(['X', null, 'X', 'O', 'O', null, null, null, null], [1, 5, 6, 7, 8], always)).toBe(5);
    // X amenaza 0-1-2 y O no puede ganar: tapa el 1
    expect(cpuCell(['X', null, 'X', null, 'O', null, null, null, null], [1, 3, 5, 6, 7, 8], always)).toBe(1);
    // Solo puede elegir entre las suyas
    expect(cpuCell(Array(9).fill(null), [2, 7], always)).toBe(2);
    expect(cpuCell(Array(9).fill(null), [])).toBeUndefined();
  });
});

describe('buscaminas', () => {
  it('monta el tablero con los aciertos escondidos entre las minas', () => {
    const board = mineBoard(['a', 'b', 'c', 'd', 'e'], ['x', 'y', 'z', 'w', 'v', 'u', 'q', 'r', 's', 't'], 4, 12, seeded('mina'))!;
    expect(board).toHaveLength(12);
    expect(board.filter((t) => t.safe)).toHaveLength(4);
    expect(mineBoard(['a'], ['x'], 4, 12)).toBeUndefined();
  });

  it('cada acierto vale más que el anterior', () => {
    expect([1, 2, 3, 4].map(minePoints)).toEqual([10, 30, 60, 100]);
  });
});

describe('el menos famoso', () => {
  it('lo más conocido casi no puntúa y lo más raro vale 100', () => {
    const items = [{ id: 'a', f: 90 }, { id: 'b', f: 50 }, { id: 'c', f: 10 }];
    const share = rarity(items, (i) => i.f, (i) => i.id);
    expect([share.get('a'), share.get('b'), share.get('c')]).toEqual([0, 0.5, 1]);
    expect([0, 0.5, 1].map(rarityPoints)).toEqual([0, 25, 100]);
  });
});

describe('cartas', () => {
  it('compara y el rival elige lo que más le sobra', () => {
    expect([versus(5, 3), versus(2, 2), versus(1, 9)]).toEqual([1, 0, -1]);
    const stat = cpuStat({ goals: 30, played: 10, fame: 5 }, { goals: 10, played: 10, fame: 5 }, () => 0.9);
    expect(stat).toBe('goals');
  });
});

describe('pistas', () => {
  const target: Traits = { league: 'esp.1', team: 'bar', nation: 'Spain', position: 'MED', number: 8, goals: 12 };
  it('marca acierto, fallo y si hay que subir o bajar', () => {
    const marks = hints({ league: 'esp.1', team: 'rma', nation: 'Spain', position: 'DEL', number: 10, goals: 4 }, target);
    expect(marks).toEqual({ league: 'hit', team: 'miss', nation: 'hit', position: 'miss', number: 'down', goals: 'up' });
    expect(solved(marks)).toBe(false);
    expect(solved(hints(target, target))).toBe(true);
  });
});

describe('la cadena', () => {
  it('enlaza por club y, si no, por país; las leyendas, por cualquiera de sus clubes', () => {
    const a = { id: '1', team: 'bar', nation: 'Spain' };
    expect(linkOf(a, { id: '2', team: 'bar', nation: 'Brazil' })).toBe('club');
    expect(linkOf(a, { id: '3', team: 'rma', nation: 'Spain' })).toBe('nation');
    expect(linkOf(a, { id: '4', team: 'rma', nation: 'Brazil' })).toBeUndefined();
    expect(linkOf({ ...a, team: 'x', clubs: ['x', 'bar'] }, { id: '5', team: 'bar', nation: 'Italy' })).toBe('club');
  });
});

describe('draft', () => {
  it('puntúa de 60 a 99 y reparte sobres sin repetir', () => {
    expect([draftRating(0), draftRating(1)]).toEqual([99, 60]);
    const pool = [1, 2, 3, 4, 5, 6].map((n) => ({ id: String(n), position: n % 2 ? 'DEF' : 'MED' }));
    const pack = packFor(pool, 'DEF', new Set(['1']), 4, seeded('sobre'));
    expect(pack.map((p) => p.id).sort()).toEqual(['3', '5']);
    expect(teamStrength([80, 90])).toBe(85);
  });
});
