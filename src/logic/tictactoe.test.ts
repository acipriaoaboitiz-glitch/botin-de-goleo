import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { claim, isOver, newDuel, pass, roomCode, type Contender } from './tictactoe';

const grid = { nations: ['ES', 'FR', 'BR'], teams: ['a', 'b', 'c'] };
const man = (id: string, nation: string, team: string): Contender => ({ id, name: id, nation, team });

describe('TikTakToe a dos', () => {
  it('el acierto marca la casilla y pasa el turno', () => {
    const next = claim(newDuel(grid), 'X', 4, man('p', 'FR', 'b'))!;
    expect(next.board[4]).toBe('X');
    expect(next.turn).toBe('O');
    expect(next.last?.result).toBe('ok');
  });

  it('fallar pierde el turno y repetir jugador no', () => {
    const wrong = claim(newDuel(grid), 'X', 0, man('p', 'FR', 'b'))!;
    expect(wrong.board[0]).toBeNull();
    expect(wrong.turn).toBe('O');
    const one = claim(newDuel(grid), 'X', 0, man('p', 'ES', 'a'))!;
    const again = claim(one, 'O', 1, man('p', 'ES', 'b'))!;
    expect(again.last?.result).toBe('used');
    expect(again.turn).toBe('O');
  });

  it('no se juega fuera de turno ni sobre una casilla ocupada', () => {
    const d = newDuel(grid);
    expect(claim(d, 'O', 0, man('p', 'ES', 'a'))).toBeUndefined();
    const one = claim(d, 'X', 0, man('p', 'ES', 'a'))!;
    expect(claim(one, 'O', 0, man('q', 'ES', 'a'))).toBeUndefined();
    expect(claim(one, 'O', 12, man('q', 'ES', 'a'))).toBeUndefined();
    expect(pass(one, 'X')).toBeUndefined();
    expect(pass(one, 'O')?.turn).toBe('X');
  });

  it('tres en raya gana, suma el marcador y en la revancha empieza el otro', () => {
    let d = newDuel(grid);
    const moves: [number, Contender][] = [[0, man('a', 'ES', 'a')], [3, man('d', 'FR', 'a')], [1, man('b', 'ES', 'b')], [4, man('e', 'FR', 'b')], [2, man('c', 'ES', 'c')]];
    for (const [cell, p] of moves) d = claim(d, d.turn, cell, p)!;
    expect(isOver(d)).toBe(true);
    expect(d.score).toEqual({ X: 1, O: 0 });
    expect(claim(d, 'O', 5, man('f', 'FR', 'c'))).toBeUndefined();
    const next = newDuel(grid, d);
    expect(next.turn).toBe('O');
    expect(next.score).toEqual({ X: 1, O: 0 });
  });

  it('el código de sala tiene cuatro cifras', () => {
    expect(roomCode(() => 0.0042)).toBe('0042');
    for (let i = 0; i < 20; i++) expect(roomCode(seeded(`s${i}`))).toMatch(/^\d{4}$/);
  });
});
