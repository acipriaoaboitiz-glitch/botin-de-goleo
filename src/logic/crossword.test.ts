import { describe, expect, it } from 'vitest';
import { seeded } from '../lib/core';
import { answerOf, buildCrossword, cellsOf, crosswordPoints, isSolved, type Puzzle } from './crossword';

const NAMES = [
  'Lionel Messi', 'Cristiano Ronaldo', 'Pedri', 'Rodri', 'Luís Figo', 'Zinedine Zidane', 'Virgil van Dijk', 'Erling Haaland',
  'Kylian Mbappé', 'Luka Modrić', 'Toni Kroos', 'Harry Kane', 'Mohamed Salah', 'Neymar', 'Karim Benzema', 'Antoine Griezmann',
  'Jude Bellingham', 'Phil Foden', 'Bukayo Saka', 'Declan Rice', 'Lamine Yamal', 'Gavi', 'Martin Ødegaard', 'Paolo Maldini',
  'Andrés Iniesta', 'Sergio Ramos', 'Iker Casillas', 'Thierry Henry', 'Ronaldinho', 'Kaká', 'Francesco Totti', 'Andrea Pirlo',
];
const WORDS = NAMES.map((name) => ({ id: name, answer: answerOf(name)! })).filter((w) => w.answer);

/** Todas las tiras de dos o más letras seguidas que se leen en la cuadrícula. */
function runs(puzzle: Puzzle) {
  const letters = new Map<string, string>();
  for (const e of puzzle.entries) cellsOf(e).forEach((k, i) => letters.set(k, e.answer[i]));
  const found: string[] = [];
  for (const across of [true, false]) {
    for (let a = 0; a < (across ? puzzle.rows : puzzle.cols); a++) {
      let word = '';
      for (let b = 0; b <= (across ? puzzle.cols : puzzle.rows); b++) {
        const letter = letters.get(across ? `${a},${b}` : `${b},${a}`);
        if (letter) word += letter;
        else {
          if (word.length > 1) found.push(word);
          word = '';
        }
      }
    }
  }
  return found;
}

describe('crucigrama', () => {
  it('saca la respuesta como se le conoce', () => {
    expect(answerOf('Luís Figo')).toBe('FIGO');
    expect(answerOf('Pedri')).toBe('PEDRI');
    expect(answerOf('Virgil van Dijk')).toBe('VANDIJK');
    expect(answerOf('Martin Ødegaard')).toBe('ODEGAARD');
    expect(answerOf('Vinícius Júnior')).toBe('VINICIUS');
    expect(answerOf('Ng')).toBeUndefined();
    expect(answerOf('Trent Alexander-Arnold')).toBeUndefined();
  });

  it('monta nueve respuestas cruzadas sin palabras sueltas', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const puzzle = buildCrossword(WORDS, seeded(seed))!;
      expect(puzzle.entries).toHaveLength(9);
      expect(puzzle.cols).toBeLessThanOrEqual(11);
      expect(puzzle.rows).toBeLessThanOrEqual(12);
      expect(runs(puzzle).sort()).toEqual(puzzle.entries.map((e) => e.answer).sort());
      // Todo está unido: desde la primera se llega a todas
      const seen = new Set([0]);
      for (let grew = true; grew;) {
        grew = false;
        puzzle.entries.forEach((e, i) => {
          if (seen.has(i)) return;
          if ([...seen].some((j) => cellsOf(puzzle.entries[j]).some((k) => cellsOf(e).includes(k)))) {
            seen.add(i);
            grew = true;
          }
        });
      }
      expect(seen.size).toBe(9);
    }
  });

  it('la misma semilla da el mismo crucigrama', () => {
    expect(buildCrossword(WORDS, seeded('hoy'))).toEqual(buildCrossword(WORDS, seeded('hoy')));
  });

  it('sin palabras suficientes no hay crucigrama', () => {
    expect(buildCrossword(WORDS.slice(0, 5), seeded('x'))).toBeUndefined();
  });

  it('comprueba lo escrito y puntúa', () => {
    const entry = { id: '1', answer: 'GAVI', row: 0, col: 0, dir: 'across' as const, number: 1 };
    expect(isSolved(entry, { '0,0': 'G', '0,1': 'A', '0,2': 'V', '0,3': 'I' })).toBe(true);
    expect(isSolved(entry, { '0,0': 'G' })).toBe(false);
    expect(crosswordPoints(9, 9, 0, 120, 1)).toBe(1380);
    expect(crosswordPoints(3, 9, 10, 120, 1)).toBe(0);
  });
});
