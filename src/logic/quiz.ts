/* Reglas de Apellido, Conexiones, Top 10 e Impostor, sin pantalla para poder probarlas. */
import { normalize, shuffle, type Rng } from '../lib/core';

export interface QuizPlayer {
  id: string;
  name: string;
  team: string;
  /** Las leyendas cuentan con cualquiera de sus clubes */
  clubs?: string[];
  nation: string | null;
  goals: number;
}

/* ---------------------------------------------------------------- Apellido */

export const SURNAME_TRIES = 6;

/** La última palabra del nombre, en mayúsculas sin acentos; solo si sirve para jugar. */
export function surnameOf(name: string): string | undefined {
  const last = normalize(name.replace(/\([^)]*\)/g, '')).split(' ').at(-1) ?? '';
  return /^[a-z]{4,9}$/.test(last) ? last.toUpperCase() : undefined;
}

export type Mark = 'hit' | 'near' | 'miss';

/** Cada letra de la respuesta solo se puede señalar una vez; primero las que están en su sitio. */
export function markGuess(guess: string, answer: string): Mark[] {
  const marks: Mark[] = [...guess].map((letter, i) => (answer[i] === letter ? 'hit' : 'miss'));
  const left: Record<string, number> = {};
  [...answer].forEach((letter, i) => {
    if (marks[i] !== 'hit') left[letter] = (left[letter] ?? 0) + 1;
  });
  [...guess].forEach((letter, i) => {
    if (marks[i] === 'miss' && left[letter]) {
      marks[i] = 'near';
      left[letter]--;
    }
  });
  return marks;
}

export const surnameCoins = (tries: number) => Math.max(0, 120 - (tries - 1) * 20);

/* ---------------------------------------------------------------- Grupos: club o país */

export interface Category {
  kind: 'club' | 'nation';
  value: string;
}

export const inCategory = (p: QuizPlayer, c: Category) =>
  c.kind === 'nation' ? p.nation === c.value : (p.clubs ?? [p.team]).includes(c.value);

/** Categorías con al menos `size` jugadores. */
export function categories(players: QuizPlayer[], size: number): Category[] {
  const count = new Map<string, number>();
  const add = (key: string) => count.set(key, (count.get(key) ?? 0) + 1);
  for (const p of players) {
    for (const club of p.clubs ?? [p.team]) add(`club|${club}`);
    if (p.nation) add(`nation|${p.nation}`);
  }
  return [...count]
    .filter(([, n]) => n >= size)
    .map(([key]) => {
      const [kind, value] = key.split('|') as [Category['kind'], string];
      return { kind, value };
    });
}

export interface Group<P> {
  category: Category;
  players: P[];
}

/** Dos con el mismo nombre en un tablero no se podrían distinguir. */
const unique = <P extends QuizPlayer>(players: P[]) => [...new Map(players.map((p) => [p.name, p])).values()];

/** Cuatro grupos de cuatro; cada jugador encaja en uno solo de los cuatro. */
export function makeConnections<P extends QuizPlayer>(players: P[], rng: Rng = Math.random): Group<P>[] | undefined {
  const pool = unique(players);
  const all = categories(pool, 4);
  if (all.length < 4) return undefined;
  const clubs = all.filter((c) => c.kind === 'club');
  const nations = all.filter((c) => c.kind === 'nation');
  for (let attempt = 0; attempt < 300; attempt++) {
    // Mitad clubes y mitad países cuando se puede: así hay cruces que despistan
    const mixed = [...shuffle(clubs, rng).slice(0, 2), ...shuffle(nations, rng).slice(0, 2)];
    const picked = mixed.length === 4 && attempt < 200 ? mixed : shuffle(all, rng).slice(0, 4);
    const groups = picked.map((category) => ({
      category,
      players: shuffle(
        pool.filter((p) => inCategory(p, category) && picked.every((o) => o === category || !inCategory(p, o))),
        rng,
      ).slice(0, 4),
    }));
    if (groups.every((g) => g.players.length === 4)) return groups;
  }
  return undefined;
}

export interface Impostor<P> {
  category: Category;
  players: P[];
  impostor: string;
}

/** Cinco comparten club o país y uno no. */
export function makeImpostor<P extends QuizPlayer>(players: P[], rng: Rng = Math.random): Impostor<P> | undefined {
  const pool = unique(players);
  const all = categories(pool, 5);
  if (!all.length) return undefined;
  const kinds = shuffle(['club', 'nation'] as const, rng);
  for (const kind of kinds) {
    for (const category of shuffle(all.filter((c) => c.kind === kind), rng)) {
      const inside = shuffle(pool.filter((p) => inCategory(p, category)), rng).slice(0, 5);
      // Sin país apuntado no se sabe si de verdad es de fuera
      const outside = shuffle(pool.filter((p) => !inCategory(p, category) && (kind === 'club' || !!p.nation)), rng)[0];
      if (inside.length === 5 && outside) return { category, players: shuffle([...inside, outside], rng), impostor: outside.id };
    }
  }
  return undefined;
}

/** Dieciséis categorías con respuesta y una cola de jugadores en la que todas se pueden llenar. */
export function makeBingo<P extends QuizPlayer>(players: P[], rng: Rng = Math.random): { categories: Category[]; players: P[] } | undefined {
  const pool = unique(players);
  const all = categories(pool, 3);
  if (all.length < 16) return undefined;
  const clubs = shuffle(all.filter((c) => c.kind === 'club'), rng);
  const nations = shuffle(all.filter((c) => c.kind === 'nation'), rng);
  const picked = [...clubs.slice(0, 16 - Math.min(6, nations.length)), ...nations.slice(0, 6)];
  const board = shuffle([...picked, ...nations.slice(6), ...clubs.slice(16 - Math.min(6, nations.length))].slice(0, 16), rng);
  const queue = new Map<string, P>();
  // Dos que encajen en cada casilla, y relleno hasta cuarenta
  for (const c of board) for (const p of shuffle(pool.filter((x) => inCategory(x, c) && !queue.has(x.id)), rng).slice(0, 2)) queue.set(p.id, p);
  for (const p of shuffle(pool.filter((x) => board.some((c) => inCategory(x, c))), rng)) if (queue.size < 40) queue.set(p.id, p);
  return { categories: board, players: shuffle([...queue.values()], rng) };
}

/* ---------------------------------------------------------------- Top 10 */

export const TOP_LIVES = 5;

/** Los diez que más goles llevan, de más a menos. */
export function topScorers<P extends QuizPlayer>(players: P[]): P[] | undefined {
  const list = players.filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));
  return list.length >= 10 ? list.slice(0, 10) : undefined;
}

/**
 * En qué puesto entra el jugador elegido. Quien empata a goles con un puesto
 * libre también vale: no se puede exigir acertar un desempate.
 */
export function topSlot(board: QuizPlayer[], found: (QuizPlayer | undefined)[], pick: QuizPlayer): number {
  if (found.some((p) => p?.id === pick.id)) return -1;
  const own = board.findIndex((p, i) => p.id === pick.id && !found[i]);
  return own >= 0 ? own : board.findIndex((p, i) => p.goals === pick.goals && !found[i]);
}
