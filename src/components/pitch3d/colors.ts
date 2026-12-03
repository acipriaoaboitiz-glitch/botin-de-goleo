/** Mezcla un color `#rrggbb` con un gris (0 negro, 255 blanco) */
export const mix = (hex: string, to: number, amount: number) => {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * amount));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
};

export const isLight = (hex: string) => {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.62;
};
