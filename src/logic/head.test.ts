import { describe, expect, it } from 'vitest';
import { measureHead, photoKey, placeHead } from './head';

/** Un busto dibujado: cabeza redonda centrada en `cx` y hombros anchos debajo. */
function bust(width: number, height: number, cx: number, top: number, radius: number) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  const paint = (x: number, y: number) => {
    if (x >= 0 && x < width && y >= 0 && y < height) rgba[(y * width + x) * 4 + 3] = 255;
  };
  const cy = top + radius;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inHead = (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
      const neck = Math.abs(x - cx) <= radius * 0.5 && y >= cy && y < cy + radius * 1.4;
      const shoulders = Math.abs(x - cx) <= radius * 2.2 && y >= cy + radius * 1.4;
      if (inHead || neck || shoulders) paint(x, y);
    }
  }
  return rgba;
}

describe('encuadre de las caras', () => {
  it('encuentra la cabeza esté donde esté', () => {
    for (const [cx, top, radius] of [[100, 10, 30], [70, 40, 25], [130, 5, 36]]) {
      const [x, y, w, ratio] = measureHead(bust(200, 200, cx, top, radius), 200, 200)!;
      expect(x).toBeCloseTo(cx / 200, 1);
      expect(y).toBeCloseTo(top / 200, 1);
      expect(w).toBeCloseTo((radius * 2) / 200, 1);
      expect(ratio).toBe(1);
    }
  });

  it('sin nada que medir, o con algo que no es un busto, no arriesga', () => {
    expect(measureHead(new Uint8ClampedArray(40 * 40 * 4), 40, 40)).toBeUndefined();
    expect(measureHead(new Uint8ClampedArray(40 * 40 * 4).fill(255), 40, 40)).toBeUndefined();
  });

  it('coloca la cabeza centrada y la foto llega hasta abajo', () => {
    const place = placeHead([0.3, 0.1, 0.25, 1]);
    // El centro de la cabeza cae en la mitad del cuadro
    expect(place.left + 0.3 * place.width).toBeCloseTo(50, 5);
    expect(place.top + 0.1 * place.width).toBeCloseTo(8, 5);
    expect(place.top + place.width).toBeGreaterThanOrEqual(99.9);
  });

  it('la clave de una foto no depende del tamaño pedido', () => {
    expect(photoKey('https://x.com/media/player/cutout/abc.png/small')).toBe('cutout/abc.png');
    expect(photoKey('https://x.com/a/110x140/123.png?width=3')).toBe('110x140/123.png');
  });
});
