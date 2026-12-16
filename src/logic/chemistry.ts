/*
 * La química del draft, la de siempre: cada titular se une con sus vecinos por una línea verde,
 * naranja o roja según lo que compartan. Con esas líneas y el puesto donde juega, cada uno suma de
 * 0 a 10, y el once llega como mucho a 100. El puesto manda: en uno parecido rinde menos, y fuera
 * de su línea casi nada.
 */
import type { Fit } from './positions';

export interface Mate {
  id: string;
  nation: string | null;
  league: string;
  club: string;
  /** Leyenda o ídolo: enlaza en verde con cualquiera */
  wild: boolean;
  /** Cómo le sienta el hueco donde juega */
  fit?: Fit;
}

export const MAX_CHEMISTRY = 100;
export const MAX_PLAYER = 10;

export type Link = 'strong' | 'weak' | 'none';

/**
 * Cómo se llevan dos que juegan cerca: verde si son del mismo club o comparten país y liga, naranja si
 * solo una de esas dos y roja si ninguna. Con una leyenda o un ídolo de por medio, siempre verde.
 */
export function linkBetween(a: Mate, b: Mate): Link {
  if (a.club === b.club) return 'strong';
  const shared = Number(!!a.nation && a.nation === b.nation) + Number(a.league === b.league);
  // Leyendas e ídolos: verde con cualquiera
  if (a.wild || b.wild) return 'strong';
  return shared === 2 ? 'strong' : shared === 1 ? 'weak' : 'none';
}

const LINK_VALUE: Record<Link, number> = { strong: 1, weak: 0.5, none: 0 };
/** Según el puesto: de cuánto parte y hasta dónde llega */
const PLACE: Record<Fit, [number, number]> = { green: [3, MAX_PLAYER], orange: [1, 7], red: [0, 3] };
/** Con las líneas así de bien (de media) ya se llega al tope */
const FULL = 0.75;

/** Hasta qué distancia de lado a lado se une un hueco con los de la línea de al lado */
const REACH = 26;
/** Más separados que esto, dos de la misma línea ya no se unen entre ellos */
const GAP = 45;

/**
 * Qué huecos del campo van unidos, como las líneas de química del FIFA: los vecinos de cada línea y,
 * hacia delante y hacia atrás, los más cercanos de la primera línea que tenga alguno a mano (un
 * lateral salta al interior de su banda si en medio solo hay un mediocentro). El portero solo se une
 * con los centrales, nunca con los laterales.
 */
export function neighbours(slots: { id: string; x: number; y: number; role?: string; spot?: string }[]): [string, string][] {
  const rows = [...new Set(slots.map((s) => s.y))].sort((a, b) => a - b).map((y) => slots.filter((s) => s.y === y).sort((a, b) => a.x - b.x));
  const pairs = new Map<string, [string, string]>();
  const add = (a: string, b: string) => pairs.set([a, b].sort().join('|'), [a, b]);
  const keeper = (s: { id: string; role?: string; spot?: string }) => s.role === 'POR' || s.spot === 'POR' || s.id.startsWith('POR');
  const central = (s: { x: number; spot?: string }) => (s.spot ? s.spot === 'DFC' : Math.abs(s.x - 50) <= REACH);
  rows.forEach((row, i) => {
    row.slice(1).forEach((s, j) => {
      // Dos de la misma línea con el campo entero en medio no se unen (la línea cruzaría a otras):
      // cada uno se une con el más cercano de la línea de arriba y de la de abajo
      if (s.x - row[j].x <= GAP) return add(row[j].id, s.id);
      for (const lone of [row[j], s]) {
        for (const next of [rows[i - 1], rows[i + 1]]) {
          if (!next?.length) continue;
          const d = Math.min(...next.map((o) => Math.abs(o.x - lone.x)));
          next.filter((o) => !keeper(o) && Math.abs(o.x - lone.x) <= d + 1).forEach((o) => add(lone.id, o.id));
        }
      }
    });
    for (const s of row) {
      for (const step of [1, -1]) {
        for (let j = i + step; j >= 0 && j < rows.length; j += step) {
          let near = rows[j].filter((o) => Math.abs(o.x - s.x) <= REACH);
          if (keeper(s)) near = rows[j].filter(central);
          else near = near.filter((o) => !keeper(o) || central(s));
          if (!near.length) continue;
          const closest = Math.min(...near.map((o) => Math.abs(o.x - s.x)));
          // El portero, con todos los centrales; los demás, con los más cercanos
          near.filter((o) => keeper(s) || keeper(o) || Math.abs(o.x - s.x) <= closest + 1).forEach((o) => add(s.id, o.id));
          break;
        }
      }
    }
  });
  // Como en el FIFA: las bandas de arriba (MI/MD/EI/ED) se unen también con el delantero centro más cercano
  const striker = (s: { x: number; spot?: string; role?: string }) => (s.spot ? s.spot === 'DC' : s.role === 'DEL' && Math.abs(s.x - 50) <= REACH);
  const winger = (s: { x: number; spot?: string; role?: string }) =>
    s.spot ? ['MI', 'MD', 'EI', 'ED'].includes(s.spot) : (s.role === 'MED' || s.role === 'DEL') && Math.abs(s.x - 50) > REACH;
  const nines = slots.filter(striker);
  for (const w of slots.filter(winger)) {
    const ahead = nines.filter((n) => n.y <= w.y);
    if (!ahead.length) continue;
    const d = Math.min(...ahead.map((n) => Math.hypot(n.x - w.x, n.y - w.y)));
    ahead.filter((n) => Math.hypot(n.x - w.x, n.y - w.y) <= d + 1).forEach((n) => add(w.id, n.id));
  }
  return [...pairs.values()];
}

/** La química del once: `xi` es quién juega en cada hueco; los huecos vacíos no cuentan. */
export function chemistry(slots: { id: string; x: number; y: number }[], xi: Record<string, Mate | undefined>): { each: Map<string, number>; total: number } {
  const pairs = neighbours(slots);
  const each = new Map<string, number>();
  for (const slot of slots) {
    const player = xi[slot.id];
    if (!player) continue;
    const links = pairs.flatMap(([a, b]) => {
      const other = a === slot.id ? xi[b] : b === slot.id ? xi[a] : undefined;
      return other ? [LINK_VALUE[linkBetween(player, other)]] : [];
    });
    const share = links.length ? Math.min(1, links.reduce((x, y) => x + y, 0) / links.length / FULL) : 0;
    const [from, to] = PLACE[player.fit ?? 'green'];
    each.set(player.id, Math.round(from + (to - from) * share));
  }
  return { each, total: Math.min(MAX_CHEMISTRY, [...each.values()].reduce((a, b) => a + b, 0)) };
}

/** Lo que la química suma al nivel a la hora de jugar un partido: de 0 a 6. */
export const chemistryBoost = (total: number) => Math.floor((total * 6) / MAX_CHEMISTRY);
