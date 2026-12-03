/*
 * Las equipaciones reales de la temporada 2026-27 (las de Wikipedia): el color de cada parte y el
 * dibujo transparente del cuerpo, que va encima del color. Si el dibujo no carga, queda el color.
 */
import KITS from './kits-2627.json';

export interface RealKit {
  body: string;
  left: string;
  right: string;
  /** Dibujo del cuerpo: rayas, franjas, detalles. Transparente donde manda el color */
  pattern?: string;
}

type Raw = { left?: string; body?: string; right?: string; b?: string };
const ALL = KITS as Record<string, { home?: Raw; away?: Raw }>;

/** La equipación de un club, o nada si no la tenemos. */
export function realKit(team: string, which: 'home' | 'away' = 'home'): RealKit | undefined {
  const raw = ALL[team]?.[which];
  if (!raw?.body) return undefined;
  return { body: raw.body, left: raw.left ?? raw.body, right: raw.right ?? raw.body, pattern: raw.b };
}

/** Los porteros visten distinto que sus compañeros: un color de portero fijo para cada club. */
const KEEPER = ['#16a34a', '#facc15', '#7c3aed', '#f97316', '#0ea5e9', '#e11d48', '#111827'];
export function keeperShirt(team: string): string {
  let h = 0;
  for (const c of team) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return KEEPER[h % KEEPER.length];
}
