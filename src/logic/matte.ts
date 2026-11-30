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
