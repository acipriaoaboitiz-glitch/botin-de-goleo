/** Una foto rectangular y dónde está la cabeza en ella. */
export interface HeadShot {
  /** ancho / alto */
  ratio: number;
  /** [centro x, centro y, alto de la cabeza], como fracción de la foto */
  at: number[];
  /** Cuánto del cuadro ocupa la cabeza */
  head?: number;
  /** El cuadro ya medido en la foto: [x, y, lado], en unidades de su alto. Gana a lo demás */
  frame?: number[];
}

const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);

/**
 * El cuadrado que se enseña de la foto, en unidades de su alto: la cabeza
 * queda centrada y algo por encima del medio, y nunca asoma un borde vacío.
 */
export function headCrop({ ratio, at: [fx, fy, fh], head = 0.55, frame }: HeadShot) {
  if (frame) return { x: frame[0], y: frame[1], side: frame[2] };
  const side = Math.min(fh / head, 1, ratio);
  return { side, x: clamp(fx * ratio - side / 2, ratio - side), y: clamp(fy - side * 0.42, 1 - side) };
}
