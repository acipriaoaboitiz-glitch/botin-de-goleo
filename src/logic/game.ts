import type { Score } from '../data/fixtures';
import { FORMATIONS, type FormationName, type Role, type Slot } from '../data/formations';
import { NATION_PLAYERS, NATIONS, TOP_NATIONS, type NationPlayer } from '../data/nations';
import { SQUADS, type LegendPlayer, type LegendSquad } from '../data/worldcups';
import { normalize, seeded, shuffle, type Rng } from '../lib/core';

/* ---------------------------------------------------------------- Porra */

export const outcome = ([h, a]: Score) => Math.sign(h - a);

/** Los pronósticos de un partido se cierran este tiempo antes de que empiece. */
export const PORRA_CLOSE_MS = 60 * 60_000;

/**
 * Puntúa por cercanía: pleno 10; ganador y misma diferencia de goles 7; ganador
 * fallando un solo gol 5; solo el ganador (o el empate) 3; sin acertar el signo
 * pero sí los goles de un equipo 1. El comodín lo duplica. El servidor puntúa igual.
 */
export function pointsFor(prediction: Score | undefined, result: Score | undefined, joker = false): number {
  if (!prediction || !result) return 0;
  const [ph, pa] = prediction;
  const [h, a] = result;
  let points: number;
  if (ph === h && pa === a) points = 10;
  else if (outcome(prediction) === outcome(result)) {
    points = ph - pa === h - a ? 7 : Math.abs(ph - h) + Math.abs(pa - a) === 1 ? 5 : 3;
  } else points = ph === h || pa === a ? 1 : 0;
  return joker ? points * 2 : points;
}

/* ---------------------------------------------------------------- Partidos simulados */

function poisson(mean: number, rng: Rng): number {
  const limit = Math.exp(-mean);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng();
  } while (p > limit);
  return k - 1;
}

export function simulateScore(ratingA: number, ratingB: number, rng: Rng = Math.random): Score {
  const diff = (ratingA - ratingB) / 10;
  const mean = (d: number) => Math.min(5, Math.max(0.15, 1.35 * Math.exp(d * 0.55)));
  return [poisson(mean(diff), rng), poisson(mean(-diff), rng)];
}

/* ---------------------------------------------------------------- Siete de Siete */

export type Lineup<T> = Record<string, T | undefined>;

export interface Pick extends LegendPlayer {
  squadId: string;
}

export const openSlot = (formation: FormationName, lineup: Lineup<unknown>, role: Role): Slot | undefined =>
  FORMATIONS[formation].find((s) => s.role === role && !lineup[s.id]);

export function canPick(formation: FormationName, lineup: Lineup<Pick>, player: LegendPlayer): boolean {
  const taken = Object.values(lineup).some((p) => p?.name === player.name);
  return !taken && !!openSlot(formation, lineup, player.role);
}

/** Sortea una selección que tenga al menos un jugador que aún quepa en el once. */
export function rollSquad(
  formation: FormationName, lineup: Lineup<Pick>, previous?: string, rng: Rng = Math.random,
): LegendSquad {
  const options = SQUADS.filter((s) => s.id !== previous && s.players.some((p) => canPick(formation, lineup, p)));
  return options[Math.floor(rng() * options.length)];
}

export function teamRating(players: { rating: number }[]): number {
  return players.length ? Math.round(players.reduce((a, p) => a + p.rating, 0) / players.length) : 0;
}

export interface RunMatch {
  rival: LegendSquad;
  score: Score;
  penalties?: boolean;
  won: boolean;
}

export function simulateRun(rating: number, rng: Rng = Math.random): RunMatch[] {
  return shuffle(SQUADS, rng)
    .slice(0, 7)
    .map((rival) => {
      const score = simulateScore(rating, teamRating(rival.players) - 2, rng);
      if (score[0] !== score[1]) return { rival, score, won: score[0] > score[1] };
      return { rival, score, penalties: true, won: rng() < 0.5 };
    });
}

/* ---------------------------------------------------------------- Once Naciones */

export const FORMATION_11: FormationName = '4-3-3';

export function nationOrder(seed: string | null, onlyTop: boolean): string[] {
  const rng = seed === null ? Math.random : seeded(seed);
  return shuffle(onlyTop ? TOP_NATIONS : NATIONS, rng).slice(0, 11);
}

/** Busca por nombre completo o apellido, sin importar tildes ni mayúsculas. */
export function findPlayers(query: string, pool: NationPlayer[] = NATION_PLAYERS): NationPlayer[] {
  const q = normalize(query);
  if (q.length < 3) return [];
  const full = pool.filter((p) => normalize(p.name) === q);
  if (full.length) return full;
  return pool.filter((p) => {
    const parts = normalize(p.name).split(' ');
    return parts.some((_, i) => i > 0 && parts.slice(i).join(' ') === q);
  });
}

export type Guess =
  | { ok: true; player: NationPlayer; slot: Slot }
  | { ok: false; reason: 'desconocido' | 'otro-pais' | 'sin-hueco'; player?: NationPlayer };

export function tryGuess(
  query: string, nation: string, lineup: Lineup<NationPlayer>, pool: NationPlayer[] = NATION_PLAYERS,
): Guess {
  const taken = new Set(Object.values(lineup).map((p) => p?.name));
  const found = findPlayers(query, pool).filter((p) => !taken.has(p.name));
  if (!found.length) return { ok: false, reason: 'desconocido' };
  const local = found.filter((p) => p.nation === nation);
  if (!local.length) return { ok: false, reason: 'otro-pais', player: found[0] };
  for (const player of local) {
    const slot = openSlot(FORMATION_11, lineup, player.role);
    if (slot) return { ok: true, player, slot };
  }
  return { ok: false, reason: 'sin-hueco', player: local[0] };
}

/** ¿Queda algún jugador de este país que quepa en los huecos libres? */
export function nationPlayable(nation: string, lineup: Lineup<NationPlayer>): boolean {
  return NATION_PLAYERS.some((p) => p.nation === nation && !!openSlot(FORMATION_11, lineup, p.role));
}
