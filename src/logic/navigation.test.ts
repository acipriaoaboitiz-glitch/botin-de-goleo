import { describe, expect, it } from 'vitest';
import { ACCENTS, arc, bumper, neighbour, sectionOf, SECTIONS, swipeStep } from './navigation';

describe('moverse por la app', () => {
  it('cada pantalla principal tiene su color', () => {
    expect(new Set(SECTIONS.map((s) => ACCENTS[s])).size).toBe(SECTIONS.length);
  });

  it('una ruta de dentro cuelga de su pantalla', () => {
    expect(sectionOf('juegos/falta')).toBe('juegos');
    expect(sectionOf('draft')).toBe('draft');
    expect(sectionOf('nada')).toBe('liga');
  });

  it('salta a la de al lado, sin dar la vuelta', () => {
    expect(neighbour('liga', 1)).toBe('porra');
    expect(neighbour('porra', -1)).toBe('liga');
    expect(neighbour('liga', -1)).toBeUndefined();
    expect(neighbour('club', 1)).toBeUndefined();
  });

  it('dentro de un juego no se salta', () => {
    expect(neighbour('juegos/crucigrama', 1)).toBeUndefined();
    expect(neighbour('draft/jugar', -1)).toBeUndefined();
  });

  it('Q y E cuentan solas, no con atajos ni mantenidas', () => {
    expect(bumper({ key: 'q' })).toBe(-1);
    expect(bumper({ key: 'E' })).toBe(1);
    expect(bumper({ key: 'e', ctrlKey: true })).toBe(0);
    expect(bumper({ key: 'q', metaKey: true })).toBe(0);
    expect(bumper({ key: 'e', repeat: true })).toBe(0);
    expect(bumper({ key: 'w' })).toBe(0);
  });

  it('el dedo cambia de pantalla solo con un arrastre claro y lejos del borde', () => {
    const swipe = { dx: -120, dy: 10, ms: 200, startX: 200, width: 390 };
    expect(swipeStep(swipe)).toBe(1);
    expect(swipeStep({ ...swipe, dx: 120 })).toBe(-1);
    expect(swipeStep({ ...swipe, dx: -40 })).toBe(0);
    expect(swipeStep({ ...swipe, dy: 100 })).toBe(0);
    expect(swipeStep({ ...swipe, ms: 900 })).toBe(0);
    expect(swipeStep({ ...swipe, startX: 8 })).toBe(0);
    expect(swipeStep({ ...swipe, startX: 385 })).toBe(0);
  });

  it('el abanico es un arco por encima del botón, de izquierda a derecha', () => {
    const spots = arc(6, 150);
    expect(spots).toHaveLength(6);
    expect(spots.every((p) => p.y < 0)).toBe(true);
    expect(spots.map((p) => p.x)).toEqual([...spots.map((p) => p.x)].sort((a, b) => a - b));
    expect(spots[0].x).toBe(-spots[5].x);
  });
});
