import { describe, expect, it } from 'vitest';
import { pickFresh, remember } from './fresh';

const id = (x: string) => x;

describe('sin repetir', () => {
  it('deja fuera lo que salió hace poco', () => {
    expect(pickFresh(['a', 'b', 'c'], id, ['a'], 2)).toEqual(['b', 'c']);
  });

  it('si no quedan suficientes, recupera lo más antiguo', () => {
    expect(pickFresh(['a', 'b', 'c'], id, ['c', 'a', 'b'], 2)).toEqual(['c', 'a']);
  });

  it('la memoria tiene tope y no duplica', () => {
    expect(remember(['a', 'b'], ['a', 'c'], 3)).toEqual(['b', 'a', 'c']);
    expect(remember(['a', 'b', 'c'], ['d'], 3)).toEqual(['b', 'c', 'd']);
  });
});
