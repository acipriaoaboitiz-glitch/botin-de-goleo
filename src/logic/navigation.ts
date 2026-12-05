/* Moverse entre las pantallas principales: su orden, el color de cada una y cuándo un gesto o una
   tecla cuentan. Sin pantalla, para poder probarlo. */

export const SECTIONS = ['liga', 'porra', 'draft', 'fantasy', 'juegos', 'club'] as const;
export type Section = (typeof SECTIONS)[number];

/** La luz de cada pantalla: en vivo rojo anaranjado, porra esmeralda, premios dorado, mercado azul */
export const ACCENTS: Record<Section, string> = {
  liga: '#ff5a36',
  porra: '#00f58c',
  draft: '#f5b73b',
  fantasy: '#2e9bff',
  juegos: '#b27bff',
  club: '#9db8e8',
};

export const isSection = (route: string): route is Section => (SECTIONS as readonly string[]).includes(route);

/** De qué pantalla principal cuelga una ruta */
export const sectionOf = (route: string): Section => {
  const head = route.split('/')[0];
  return isSection(head) ? head : 'liga';
};

/** La pantalla de al lado. Solo entre las principales: dentro de un juego no se salta, que se perdería la partida. */
export function neighbour(route: string, step: -1 | 1): Section | undefined {
  return isSection(route) ? SECTIONS[SECTIONS.indexOf(route) + step] : undefined;
}

export interface KeyPress {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  isComposing?: boolean;
}

/** Q y E hacen de gatillos: -1 a la izquierda, 1 a la derecha */
export function bumper(e: KeyPress): -1 | 0 | 1 {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return 0;
  const key = e.key.toLowerCase();
  return key === 'q' ? -1 : key === 'e' ? 1 : 0;
}

/** Los bordes son del sistema: ahí el iPhone vuelve atrás */
const EDGE = 24;

/** Qué pide un arrastre del dedo: pasar a la siguiente (1), volver a la anterior (-1) o nada */
export function swipeStep({ dx, dy, ms, startX, width }: { dx: number; dy: number; ms: number; startX: number; width: number }): -1 | 0 | 1 {
  if (startX < EDGE || startX > width - EDGE) return 0;
  // Corto, lento o torcido es alguien bajando por la pantalla
  if (ms > 600 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return 0;
  return dx < 0 ? 1 : -1;
}

/** Dónde cae cada botón del abanico, contado desde el disparador: repartidos en un arco por encima */
export function arc(count: number, radius: number, from = 172, to = 8): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((from + ((to - from) * i) / Math.max(1, count - 1)) * Math.PI) / 180;
    return { x: Math.round(Math.cos(angle) * radius), y: Math.round(-Math.sin(angle) * radius) };
  });
}
