/*
 * El crucigrama de futbolistas: de un nombre sale su respuesta, y con las respuestas se monta
 * una cuadrícula en la que todas se cruzan, sin letras pegadas que formen palabras sueltas.
 */
import { shuffle, type Rng } from '../lib/core';

export type Dir = 'across' | 'down';

export interface Word {
  id: string;
  answer: string;
}

export interface Entry extends Word {
  row: number;
  col: number;
  dir: Dir;
  number: number;
}

export interface Puzzle {
  rows: number;
  cols: number;
  entries: Entry[];
}

export const MIN_LENGTH = 3;
export const MAX_LENGTH = 10;

/** Como se le conoce y como se escribe: el apellido (o el nombre único), sin espacios ni acentos. */
export function answerOf(name: string): string | undefined {
  const words = name
    .replace(/\([^)]*\)/g, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ø/gi, 'o')
    .replace(/ł/gi, 'l')
    .replace(/đ/gi, 'd')
    .replace(/ß/g, 'ss')
    .replace(/æ/gi, 'ae')
    .trim()
    .split(/\s+/);
  const junior = /^(jr\.?|junior)$/i.test(words.at(-1) ?? '');
  const known = words.length === 1 ? words[0] : junior ? words[0] : words.slice(1).join('');
  const answer = known.replace(/[^a-z]/gi, '').toUpperCase();
  return answer.length >= MIN_LENGTH && answer.length <= MAX_LENGTH ? answer : undefined;
}

export const cellKey = (row: number, col: number) => `${row},${col}`;

/** Las casillas que ocupa una respuesta, en orden. */
export const cellsOf = (e: Pick<Entry, 'row' | 'col' | 'dir' | 'answer'>) =>
  Array.from({ length: e.answer.length }, (_, i) => cellKey(e.row + (e.dir === 'down' ? i : 0), e.col + (e.dir === 'across' ? i : 0)));

interface Placed extends Word {
  row: number;
  col: number;
  dir: Dir;
}

type Grid = Map<string, { letter: string; dirs: Set<Dir> }>;

/** Cuántos cruces tendría la palabra ahí, o nada si no cabe. */
function fits(grid: Grid, word: Placed): number | undefined {
  const down = word.dir === 'down';
  const at = (i: number, side = 0) => cellKey(word.row + (down ? i : side), word.col + (down ? side : i));
  // Antes y después tiene que quedar hueco
  if (grid.has(at(-1)) || grid.has(at(word.answer.length))) return undefined;
  let crosses = 0;
  for (let i = 0; i < word.answer.length; i++) {
    const cell = grid.get(at(i));
    if (cell) {
      if (cell.letter !== word.answer[i] || cell.dirs.has(word.dir)) return undefined;
      crosses++;
    } else if (grid.has(at(i, -1)) || grid.has(at(i, 1))) {
      // Una letra nueva no puede tocar a otra de lado
      return undefined;
    }
  }
  return crosses;
}

function put(grid: Grid, word: Placed) {
  cellsOf(word).forEach((key, i) => {
    const cell = grid.get(key) ?? { letter: word.answer[i], dirs: new Set<Dir>() };
    cell.dirs.add(word.dir);
    grid.set(key, cell);
  });
}

function bounds(words: Placed[]) {
  const rows = words.flatMap((w) => [w.row, w.row + (w.dir === 'down' ? w.answer.length - 1 : 0)]);
  const cols = words.flatMap((w) => [w.col, w.col + (w.dir === 'across' ? w.answer.length - 1 : 0)]);
  const top = Math.min(...rows);
  const left = Math.min(...cols);
  return { top, left, rows: Math.max(...rows) - top + 1, cols: Math.max(...cols) - left + 1 };
}

/** Un intento: se coloca una larga y las demás van cruzando donde mejor queda. */
function attempt(words: Word[], count: number, maxCols: number, maxRows: number, rng: Rng): Placed[] {
  const [first, ...rest] = words;
  const placed: Placed[] = [{ ...first, row: 0, col: 0, dir: 'across' }];
  const grid: Grid = new Map();
  put(grid, placed[0]);
  const taken = new Set([first.answer]);
  for (const word of rest) {
    if (placed.length === count) break;
    if (taken.has(word.answer)) continue;
    let best: { spot: Placed; score: number } | undefined;
    for (const other of placed) {
      const dir: Dir = other.dir === 'across' ? 'down' : 'across';
      for (let i = 0; i < other.answer.length; i++) {
        for (let j = 0; j < word.answer.length; j++) {
          if (other.answer[i] !== word.answer[j]) continue;
          const spot: Placed = {
            ...word,
            dir,
            row: dir === 'down' ? other.row - j : other.row + i,
            col: dir === 'down' ? other.col + i : other.col - j,
          };
          const crosses = fits(grid, spot);
          if (!crosses) continue;
          const box = bounds([...placed, spot]);
          if (box.cols > maxCols || box.rows > maxRows) continue;
          const score = crosses * 100 - box.cols * box.rows + rng() * 8;
          if (!best || score > best.score) best = { spot, score };
        }
      }
    }
    if (best) {
      placed.push(best.spot);
      put(grid, best.spot);
      taken.add(word.answer);
    }
  }
  return placed;
}

/** Una cuadrícula con `count` respuestas cruzadas, o nada si con esas palabras no sale. */
export function buildCrossword(words: Word[], rng: Rng, count = 9, maxCols = 11, maxRows = 12): Puzzle | undefined {
  if (words.length < count) return undefined;
  for (let tries = 0; tries < 60; tries++) {
    const sample = shuffle(words, rng).slice(0, 90);
    // De entrada, una larga: es la que más cruces permite
    const start = sample.findIndex((w) => w.answer.length >= 7);
    if (start > 0) sample.unshift(...sample.splice(start, 1));
    const placed = attempt(sample, count, maxCols, maxRows, rng);
    if (placed.length < count) continue;
    const box = bounds(placed);
    const moved = placed.map((w) => ({ ...w, row: w.row - box.top, col: w.col - box.left })).sort((a, b) => a.row - b.row || a.col - b.col);
    // La numeración, de arriba abajo; dos que empiezan en la misma casilla comparten número
    const numbers = new Map<string, number>();
    const entries = moved.map((w): Entry => {
      const key = cellKey(w.row, w.col);
      if (!numbers.has(key)) numbers.set(key, numbers.size + 1);
      return { ...w, number: numbers.get(key)! };
    });
    return { rows: box.rows, cols: box.cols, entries };
  }
  return undefined;
}

/** Si lo escrito en las casillas de una respuesta es justo la respuesta. */
export const isSolved = (entry: Entry, letters: Record<string, string>) => cellsOf(entry).every((key, i) => letters[key] === entry.answer[i]);

/** Puntos de una partida resuelta: por respuesta, menos las pistas pedidas, y con premio al reloj. */
export const crosswordPoints = (solved: number, total: number, hints: number, seconds: number, level: number) =>
  Math.max(0, solved * 100 * level - hints * 60) + (solved === total ? Math.max(0, 600 - seconds) : 0);
