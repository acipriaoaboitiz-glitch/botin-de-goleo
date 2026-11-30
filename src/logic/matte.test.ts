import { describe, expect, it } from 'vitest';
import { removeBackdrop } from './matte';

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
