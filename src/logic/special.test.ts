import { describe, expect, it } from 'vitest';
import { specialOf } from './special';

describe('specialOf', () => {
  it('distingue leyendas, ídolos y jugadores de club', () => {
    expect(specialOf({ id: 'leg:zidane' })).toBe('legend');
    expect(specialOf({ id: 'ido:batistuta' })).toBe('legend');
    expect(specialOf({ id: 'ido:tevez' })).toBe('idol');
    // La leyenda que en el draft sale como ídolo, y el ídolo que aún juega
    expect(specialOf({ id: 'leg:ozil', idol: 91 })).toBe('idol');
    expect(specialOf({ id: '12345', idol: 91 })).toBe('idol');
    expect(specialOf({ id: '12345' })).toBeUndefined();
  });
});
