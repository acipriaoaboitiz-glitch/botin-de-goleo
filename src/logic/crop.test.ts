import { describe, expect, it } from 'vitest';
import prime from '../data/legends-prime.json';
import { headCrop } from './crop';

describe('encuadre de las fotos de leyenda', () => {
  it('el cuadro nunca se sale de la foto y contiene la cabeza', () => {
    for (const [id, shot] of Object.entries(prime)) {
      const { side, x, y } = headCrop(shot);
      const [fx, fy, fh] = shot.at;
      expect(x, id).toBeGreaterThanOrEqual(0);
      expect(y, id).toBeGreaterThanOrEqual(0);
      expect(x + side, id).toBeLessThanOrEqual(shot.ratio + 1e-9);
      expect(y + side, id).toBeLessThanOrEqual(1 + 1e-9);
      // De la coronilla a la barbilla, dentro
      expect(fy - fh / 2, id).toBeGreaterThanOrEqual(y - 0.02);
      expect(fy + fh / 2, id).toBeLessThanOrEqual(y + side + 0.02);
      expect(fx * shot.ratio, id).toBeGreaterThan(x);
      expect(fx * shot.ratio, id).toBeLessThan(x + side);
    }
  });
});
