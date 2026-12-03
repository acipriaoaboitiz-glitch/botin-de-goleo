/*
 * Dónde está la cabeza en un retrato recortado. Cada web encuadra a su manera, así que se mide
 * cada foto y luego todas se enseñan con la cabeza del mismo tamaño y en el mismo sitio.
 */

/** [centro x (del ancho), coronilla (del alto), ancho de la cabeza (del ancho), ancho/alto de la foto] */
export type HeadBox = [number, number, number, number];

export function measureHead(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number): HeadBox | undefined {
  /** De cada fila, dónde empieza y acaba lo que se ve */
  const rows: ({ from: number; to: number; count: number; sum: number } | undefined)[] = [];
  for (let y = 0; y < height; y++) {
    let from = -1;
    let to = -1;
    let count = 0;
    let sum = 0;
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] < 128) continue;
      if (from < 0) from = x;
      to = x;
      count++;
      sum += x;
    }
    rows.push(count ? { from, to, count, sum } : undefined);
  }
  // Una mota suelta no es la coronilla
  const top = rows.findIndex((r) => !!r && r.count >= width * 0.03);
  if (top < 0) return undefined;

  // Se baja desde la coronilla ensanchando la cabeza hasta que aparecen los hombros
  let head = 0;
  let end = top;
  for (let y = top; y < height; y++) {
    const row = rows[y];
    if (!row) break;
    const span = row.to - row.from + 1;
    const deep = y - top;
    if (deep > head * 0.65 && span > head * 1.32) break;
    if (deep > head * 1.25) break;
    head = Math.max(head, span);
    end = y;
  }
  // Brazos en alto, una foto sin recortar o algo que no es un busto: no se arriesga
  if (head < width * 0.08 || head > width * 0.72 || end - top < head * 0.5) return undefined;

  // El centro, con los píxeles de la parte alta: el pelo y la cara, sin hombros
  let sum = 0;
  let count = 0;
  for (let y = top; y <= Math.min(end, top + Math.round(head * 0.9)); y++) {
    sum += rows[y]?.sum ?? 0;
    count += rows[y]?.count ?? 0;
  }
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return [round((sum / count + 0.5) / width), round(top / height), round(head / width), round(width / height)];
}

/** Lo que ocupa la cabeza en el cuadro del retrato, y a qué altura queda la coronilla */
const HEAD = 0.43;
const TOP = 0.08;

/** Posición de la foto dentro de un cuadro, en % de su lado. */
export function placeHead([cx, top, head, ratio]: HeadBox) {
  let width = Math.min(3, Math.max(0.8, HEAD / head));
  // La foto tiene que llegar hasta abajo: si no, asomaría el corte
  const reach = (1 - TOP) / (1 - top);
  width = Math.min(3, Math.max(width, reach * ratio));
  return { width: width * 100, left: (0.5 - cx * width) * 100, top: (TOP - (top * width) / ratio) * 100 };
}

/** Una foto que es casi solo cabeza: llevada hasta abajo saldría enorme. */
export const isCloseUp = ([, , head]: HeadBox) => head > 0.5;

/** La de solo cabeza, más recogida y centrada; no llega abajo, así que quien la enseña la funde. */
export function placeCloseUp([cx, top, head, ratio]: HeadBox) {
  const width = 0.46 / head;
  return { width: width * 100, left: (0.5 - cx * width) * 100, top: (TOP - (top * width) / ratio) * 100 };
}

/** Nombre corto de una foto para la tabla de encuadres: sus dos últimos tramos. */
export const photoKey = (url: string) => url.split('?')[0].replace(/\/(small|medium)$/, '').split('/').slice(-2).join('/');
