/*
 * Los retratos de la UEFA llegan sobre fondo blanco o de color: se les quita al enseñarlos,
 * para que queden como los demás. No se guarda ninguna imagen.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { colourBackdrop } from '../data/live/portraits';
import { measureHead, type HeadBox } from '../logic/head';
import { removeBackdrop, removeColourBackdrop, whiteBackdrop } from '../logic/matte';

const hasBackdrop = (url: string) => url.startsWith('https://img.uefa.com/');

const ready = new Map<string, string>();
/** Fotos que el navegador no dejó recortar: se enseñan tal cual, con el fondo difuminado. */
const raw = new Set<string>();
export const uncut = (url: string | undefined) => !!url && raw.has(url);
const heads = new Map<string, HeadBox>();
/** Dónde quedó la cabeza en una foto recortada aquí. */
export const headOf = (url: string) => heads.get(url);
const jobs = new Map<string, Promise<void>>();

/** Si la web no deja leer la foto (CORS) o falla el recorte, se usa la original: mejor la cara con fondo que sin cara. */
async function cut(url: string): Promise<void> {
  try {
    // Primero por el reenvío de la app (deja leer la foto); si no está, directa
    await cutOut(url, `/api/foto?u=${encodeURIComponent(url)}`).catch(() => cutOut(url, url));
  } catch {
    raw.add(url);
    ready.set(url, url);
  }
}

async function cutOut(url: string, from: string): Promise<void> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.referrerPolicy = 'no-referrer';
  image.src = from;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  // Las de la UEFA vienen unas sobre blanco y otras sobre color (las más nuevas): se mira el borde de arriba
  (colourBackdrop(url) || !whiteBackdrop(pixels.data, canvas.width) ? removeColourBackdrop : removeBackdrop)(pixels.data, canvas.width, canvas.height);
  const head = measureHead(pixels.data, canvas.width, canvas.height);
  if (head) heads.set(url, head);
  context.putImageData(pixels, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
  if (!blob) throw new Error('sin imagen');
  ready.set(url, URL.createObjectURL(blob));
}

/**
 * La dirección que hay que pintar: la misma, o la copia ya recortada (undefined
 * mientras se prepara). Con `near`, no se descarga hasta que ese hueco se acerca
 * a la pantalla.
 */
export function useCutPhoto(url: string | undefined, onError: () => void, near?: RefObject<Element | null>): string | undefined {
  const [, redraw] = useState(0);
  const fail = useRef(onError);
  fail.current = onError;
  const pending = !!url && hasBackdrop(url) && !ready.has(url);

  useEffect(() => {
    if (!pending) return;
    let alive = true;
    const start = () => {
      let job = jobs.get(url);
      if (!job) {
        job = cut(url).finally(() => jobs.delete(url));
        jobs.set(url, job);
      }
      job.then(() => alive && redraw((n) => n + 1), () => alive && fail.current());
    };
    const element = near?.current;
    if (!element || !('IntersectionObserver' in window)) {
      start();
      return () => {
        alive = false;
      };
    }
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      watch.disconnect();
      start();
    }, { rootMargin: '200px' });
    watch.observe(element);
    return () => {
      alive = false;
      watch.disconnect();
    };
  }, [url, pending]);

  return url && hasBackdrop(url) ? ready.get(url) : url;
}
