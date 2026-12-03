/*
 * La química del draft, al estilo del juego: cada titular tiene de 0 a 3 puntos según cuántos
 * compartan su club, su país y su liga. Las leyendas siempre tienen 3, cuentan doble para su
 * país y suman uno a todas las ligas. El once completo llega como mucho a 33.
 */
export interface Mate {
  id: string;
  club: string;
  nation: string | null;
  league: string;
  legend: boolean;
}

export const MAX_CHEMISTRY = 33;
/** Cuántos hacen falta para cada punto */
const STEPS = { club: [2, 4, 7], nation: [2, 5, 8], league: [3, 5, 8] };

const reached = (count: number, steps: number[]) => steps.filter((s) => count >= s).length;

export function chemistry(squad: Mate[]): { each: Map<string, number>; total: number } {
  const clubs = new Map<string, number>();
  const nations = new Map<string, number>();
  const leagues = new Map<string, number>();
  const add = (map: Map<string, number>, key: string, n = 1) => map.set(key, (map.get(key) ?? 0) + n);
  let icons = 0;
  for (const p of squad) {
    if (p.legend) {
      icons++;
      if (p.nation) add(nations, p.nation, 2);
    } else {
      add(clubs, p.club);
      add(leagues, p.league);
      if (p.nation) add(nations, p.nation);
    }
  }
  const each = new Map(squad.map((p) => [p.id, p.legend ? 3 : Math.min(3,
    reached(clubs.get(p.club) ?? 0, STEPS.club)
    + (p.nation ? reached(nations.get(p.nation) ?? 0, STEPS.nation) : 0)
    + reached((leagues.get(p.league) ?? 0) + icons, STEPS.league),
  )]));
  return { each, total: Math.min(MAX_CHEMISTRY, [...each.values()].reduce((a, b) => a + b, 0)) };
}

export type Link = 'strong' | 'weak' | 'none';

/** Cómo se llevan dos que juegan cerca: verde si comparten club o dos cosas, ámbar si una. */
export function linkBetween(a: Mate, b: Mate): Link {
  const icon = a.legend || b.legend;
  const club = !icon && a.club === b.club;
  const shared = Number(club) + Number(!!a.nation && a.nation === b.nation) + Number(icon || a.league === b.league);
  return club || shared >= 2 ? 'strong' : shared === 1 ? 'weak' : 'none';
}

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

/** Lo que la química suma al nivel a la hora de jugar un partido: de 0 a 6. */
export const chemistryBoost = (total: number) => Math.floor(total / 5);
