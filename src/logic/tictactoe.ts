/*
 * El TikTakToe a dos: cada casilla pide un jugador de ese país en ese club. Lo usan el duelo en el
 * mismo aparato y la sala privada, donde manda quien la crea y el otro solo le manda sus jugadas.
 */
import { fits, type Grid, type GridPlayer } from './arcade';
import { winnerOf, type Board, type Mark } from './modes';

export type Contender = GridPlayer & { name: string };
export type Outcome = 'ok' | 'wrong' | 'used' | 'pass';

export interface Duel<P extends Contender> {
  grid: Grid;
  board: Board;
  owner: Record<number, P>;
  turn: Mark;
  /** Quién empezó esta partida: en la siguiente sale el otro */
  starts: Mark;
  score: Record<Mark, number>;
  /** La última jugada, para contarla */
  last?: { mark: Mark; name: string; result: Outcome };
}

export const other = (mark: Mark): Mark => (mark === 'X' ? 'O' : 'X');
export const nationOf = (grid: Grid, cell: number) => grid.nations[Math.floor(cell / 3)];
export const teamOf = (grid: Grid, cell: number) => grid.teams[cell % 3];
export const isOver = (d: { board: Board }) => !!winnerOf(d.board) || d.board.every(Boolean);

export function newDuel<P extends Contender>(grid: Grid, prev?: Duel<P>): Duel<P> {
  const starts = prev ? other(prev.starts) : 'X';
  return { grid, board: Array(9).fill(null), owner: {}, turn: starts, starts, score: prev?.score ?? { X: 0, O: 0 } };
}

/**
 * La jugada de `mark` en una casilla. Quien no acierta pierde el turno y un jugador ya puesto no
 * vale (se prueba con otro). Si no le toca o la casilla no está libre, no pasa nada.
 */
export function claim<P extends Contender>(d: Duel<P>, mark: Mark, cell: number, player: P): Duel<P> | undefined {
  if (d.turn !== mark || isOver(d) || !(cell >= 0 && cell < 9) || d.board[cell]) return undefined;
  const told = (result: Outcome) => ({ mark, name: player.name, result });
  if (Object.values(d.owner).some((p) => p.id === player.id)) return { ...d, last: told('used') };
  if (!fits(player, nationOf(d.grid, cell), teamOf(d.grid, cell))) return { ...d, turn: other(mark), last: told('wrong') };
  const board = [...d.board];
  board[cell] = mark;
  const won = winnerOf(board);
  return {
    ...d,
    board,
    owner: { ...d.owner, [cell]: player },
    turn: other(mark),
    score: won ? { ...d.score, [mark]: d.score[mark] + 1 } : d.score,
    last: told('ok'),
  };
}

/** Pasar el turno sin jugar */
export const pass = <P extends Contender>(d: Duel<P>, mark: Mark): Duel<P> | undefined =>
  d.turn !== mark || isOver(d) ? undefined : { ...d, turn: other(mark), last: { mark, name: '', result: 'pass' } };

/** Un código de sala de cuatro cifras */
export const roomCode = (rng: () => number = Math.random) => String(Math.floor(rng() * 10_000)).padStart(4, '0');
