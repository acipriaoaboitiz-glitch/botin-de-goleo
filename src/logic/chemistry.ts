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
  if (a.wild || b.wild || a.club === b.club) return 'strong';
  const shared = Number(!!a.nation && a.nation === b.nation) + Number(a.league === b.league);
  return shared === 2 ? 'strong' : shared === 1 ? 'weak' : 'none';
}

const LINK_VALUE: Record<Link, number> = { strong: 1, weak: 0.5, none: 0 };
/** Según el puesto: de cuánto parte y hasta dónde llega */
const PLACE: Record<Fit, [number, number]> = { green: [3, MAX_PLAYER], orange: [1, 7], red: [0, 3] };
/** Con las líneas así de bien (de media) ya se llega al tope */
const FULL = 0.75;

/** Qué huecos del campo van unidos: los vecinos de cada línea y los más cercanos de la línea siguiente. */
export function neighbours(slots: { id: string; x: number; y: number }[]): [string, string][] {
  const rows = [...new Set(slots.map((s) => s.y))].sort((a, b) => a - b).map((y) => slots.filter((s) => s.y === y).sort((a, b) => a.x - b.x));
  const pairs = new Map<string, [string, string]>();
  const add = (a: string, b: string) => pairs.set([a, b].sort().join('|'), [a, b]);
  rows.forEach((row, i) => {
    row.slice(1).forEach((s, j) => add(row[j].id, s.id));
    const next = rows[i + 1];
    if (!next) return;
    for (const [from, to] of [[row, next], [next, row]]) {
      for (const s of from) {
        const closest = Math.min(...to.map((o) => Math.abs(o.x - s.x)));
        to.filter((o) => Math.abs(o.x - s.x) <= closest + 1).forEach((o) => add(s.id, o.id));
      }
    }
  });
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
