import { describe, expect, it } from 'vitest';
import { removeBackdrop, removeColourBackdrop, whiteBackdrop } from './matte';

/** Dibuja una foto a partir de letras: B blanco, R rojo. */
const photo = (rows: string[]) =>
  new Uint8ClampedArray(rows.join('').split('').flatMap((c) => (c === 'B' ? [255, 255, 255, 255] : [200, 20, 20, 255])));
const alphas = (data: Uint8ClampedArray, width: number) =>
  Array.from({ length: data.length / 4 / width }, (_, y) =>
    Array.from({ length: width }, (_, x) => (data[(y * width + x) * 4 + 3] ? 'x' : '.')).join(''),
  );

describe('removeBackdrop', () => {
  it('borra el blanco de fuera y deja la figura', () => {
    const data = photo(['BBBBB', 'BRRRB', 'BRRRB', 'BRRRB']);
    removeBackdrop(data, 5, 4);
    expect(alphas(data, 5)).toEqual(['.....', '.xxx.', '.xxx.', '.xxx.']);
  });

  it('respeta lo blanco encerrado dentro y el que solo se toca por abajo', () => {
    const data = photo(['BBBBBBB', 'BRRRRRB', 'BRRBRRB', 'BRRRRRB', 'BRRBRRB']);
    removeBackdrop(data, 7, 5);
    expect(alphas(data, 7)).toEqual(['.......', '.xxxxx.', '.xxxxx.', '.xxxxx.', '.xxxxx.']);
  });
});

describe('removeColourBackdrop', () => {
  it('borra un fondo de color que cambia poco a poco y deja la figura', () => {
    const colours: Record<string, number[]> = { G: [120, 130, 125], g: [124, 133, 128], R: [200, 20, 20] };
    const rows = ['GGGGG', 'gRRRg', 'GRRRG', 'gRRRg'];
    const data = new Uint8ClampedArray(rows.join('').split('').flatMap((c) => [...colours[c], 255]));
    removeColourBackdrop(data, 5, 4);
    const seen = alphas(data, 5);
    expect(seen[0]).toBe('.....');
    expect(seen.slice(1).every((row) => row[0] === '.' && row[2] === 'x' && row[4] === '.')).toBe(true);
  });
});

describe('whiteBackdrop', () => {
  it('distingue el fondo blanco del de color', () => {
    expect(whiteBackdrop(photo(['BBBBB', 'BRRRB']), 5)).toBe(true);
    expect(whiteBackdrop(photo(['RRRRR', 'BRRRB']), 5)).toBe(false);
  });
});
