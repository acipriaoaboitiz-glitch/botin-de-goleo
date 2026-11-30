import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { inCategory, makeBingo, makeConnections, makeImpostor, markGuess, surnameOf, topScorers, topSlot, type QuizPlayer } from './quiz';

/** 8 clubes por 8 países, un jugador en cada cruce. */
const players: QuizPlayer[] = Array.from({ length: 64 }, (_, i) => ({
  id: `p${i}`, name: `Jugador ${i}`, team: `c${i % 8}`, nation: `n${Math.floor(i / 8)}`, goals: i % 20,
}));

describe('apellido', () => {
  it('usa la última palabra sin acentos y descarta las que no sirven', () => {
    expect(surnameOf('Kylian Mbappé')).toBe('MBAPPE');
    expect(surnameOf('Heung-Min Son')).toBeUndefined();
    expect(surnameOf('Xabi Alonso (futbolista)')).toBe('ALONSO');
  });

  it('no señala una letra repetida más veces de las que está', () => {
    expect(markGuess('AAAA', 'BANK')).toEqual(['miss', 'hit', 'miss', 'miss']);
    expect(markGuess('NABO', 'BANK')).toEqual(['near', 'hit', 'near', 'miss']);
  });
});

describe('conexiones', () => {
  it('cada jugador encaja en un solo grupo', () => {
    for (let n = 0; n < 20; n++) {
      const groups = makeConnections(players, seeded(`c${n}`))!;
      expect(groups).toHaveLength(4);
      const all = groups.flatMap((g) => g.players);
      expect(new Set(all.map((p) => p.id)).size).toBe(16);
      for (const p of all) expect(groups.filter((g) => inCategory(p, g.category))).toHaveLength(1);
    }
  });

  it('sin datos suficientes no inventa un tablero', () => {
    expect(makeConnections(players.slice(0, 6))).toBeUndefined();
  });
});

describe('impostor', () => {
  it('solo el impostor queda fuera', () => {
    for (let n = 0; n < 20; n++) {
      const round = makeImpostor(players, seeded(`i${n}`))!;
      expect(round.players.filter((p) => !inCategory(p, round.category)).map((p) => p.id)).toEqual([round.impostor]);
    }
  });
});

describe('bingo', () => {
  it('todas las casillas tienen quien las llene', () => {
    const board = makeBingo(players, seeded('b'))!;
    expect(board.categories).toHaveLength(16);
    for (const c of board.categories) expect(board.players.some((p) => inCategory(p, c))).toBe(true);
    expect(new Set(board.players.map((p) => p.id)).size).toBe(board.players.length);
  });
});

describe('top 10', () => {
  const board = topScorers(players)!;

  it('ordena de más a menos goles', () => {
    expect(board.map((p) => p.goals)).toEqual([...board.map((p) => p.goals)].sort((a, b) => b - a));
  });

  it('acepta a quien empata, pero no dos veces al mismo', () => {
    const last = board[9];
    const tied = players.find((p) => p.goals === last.goals && !board.some((b) => b.id === p.id))!;
    const found: (QuizPlayer | undefined)[] = Array(10).fill(undefined);
    const slot = topSlot(board, found, tied);
    expect(board[slot].goals).toBe(tied.goals);
    found[slot] = tied;
    expect(topSlot(board, found, tied)).toBe(-1);
  });
});
