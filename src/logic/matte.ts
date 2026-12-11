/**
 * Quita el fondo blanco liso de un retrato: borra lo blanco que se toca desde
 * arriba y desde los lados (lo blanco de dentro, como una camiseta con
 * contorno, se queda) y suaviza el borde. Cambia `rgba` en el sitio.
 */
export function removeBackdrop(rgba: Uint8ClampedArray, width: number, height: number): void {
  const lightness = (i: number) => Math.min(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
  const gone = new Uint8Array(width * height);
  const stack: number[] = [];
  const take = (i: number) => {
    if (!gone[i] && lightness(i) >= 250) {
      gone[i] = 1;
      stack.push(i);
    }
  };
  const around = (i: number) => {
    const x = i % width;
    const y = (i - x) / width;
    return [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, y > 0 ? i - width : -1, y < height - 1 ? i + width : -1].filter((n) => n >= 0);
  };

  for (let x = 0; x < width; x++) take(x);
  for (let y = 0; y < height; y++) {
    take(y * width);
    take(y * width + width - 1);
  }
  while (stack.length) around(stack.pop()!).forEach(take);

  const edge = () => {
    const found: number[] = [];
    for (let i = 0; i < gone.length; i++) if (!gone[i] && around(i).some((n) => gone[n])) found.push(i);
    return found;
  };
  // El cerco casi blanco que deja el recorte alrededor del pelo
  for (const i of edge()) if (lightness(i) >= 225) gone[i] = 1;
  const soft = edge();
  for (let i = 0; i < gone.length; i++) if (gone[i]) rgba[i * 4 + 3] = 0;
  for (const i of soft) rgba[i * 4 + 3] = Math.max(60, Math.min(255, (255 - lightness(i)) * 4));
}

const around = (i: number, width: number, height: number) => {
  const x = i % width;
  const y = (i - x) / width;
  return [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, y > 0 ? i - width : -1, y < height - 1 ? i + width : -1].filter((n) => n >= 0);
};

/**
 * Lo mismo para los retratos antiguos sobre un fondo de color (gris de estudio, césped desenfocado):
 * desde arriba y los lados altos se avanza mientras el color cambie poco a poco y se parezca al del borde.
 */
export function removeColourBackdrop(rgba: Uint8ClampedArray, width: number, height: number): void {
  const at = (i: number) => [rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]];
  const apart = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // Más abajo los lados ya son hombros
  const sides = Math.floor(height * 0.55);
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x);
  for (let y = 0; y < sides; y++) border.push(y * width, y * width + width - 1);
  const samples = border.filter((_, n) => n % 4 === 0).map(at);
  const near = (colour: number[]) => samples.reduce((best, s) => Math.min(best, apart(colour, s)), Infinity);

  const gone = new Uint8Array(width * height);
  const stack: number[] = [];
  for (const i of border) if (!gone[i]) { gone[i] = 1; stack.push(i); }
  while (stack.length) {
    const i = stack.pop()!;
    const here = at(i);
    for (const n of around(i, width, height)) {
      if (gone[n]) continue;
      const next = at(n);
      if (apart(here, next) < 11 && near(next) < 34) { gone[n] = 1; stack.push(n); }
    }
  }
  const edge = () => {
    const found: number[] = [];
    for (let i = 0; i < gone.length; i++) if (!gone[i] && around(i, width, height).some((n) => gone[n])) found.push(i);
    return found;
  };
  // El cerco del color del fondo que queda pegado al pelo
  for (let pass = 0; pass < 2; pass++) for (const i of edge()) if (near(at(i)) < 46) gone[i] = 1;
  const soft = edge();
  for (let i = 0; i < gone.length; i++) if (gone[i]) rgba[i * 4 + 3] = 0;
  for (const i of soft) rgba[i * 4 + 3] = 150;
}

/** Si la foto viene sobre blanco: la fila de arriba es casi toda blanca. Si no, el fondo es de color. */
export function whiteBackdrop(rgba: Uint8ClampedArray, width: number): boolean {
  let white = 0;
  for (let x = 0; x < width; x++) if (Math.min(rgba[x * 4], rgba[x * 4 + 1], rgba[x * 4 + 2]) >= 245) white++;
  return white >= width * 0.6;
}
