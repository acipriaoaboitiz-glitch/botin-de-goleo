/* Simulador de carrera: de los 16 a la retirada. Sin pantalla, para poder probarlo. */
import { shuffle, type Rng } from '../lib/core';

export interface Club {
  id: string;
  /** Nivel de 60 a 92 */
  level: number;
  /** Código de su liga */
  league: string;
}

export type Position = 'POR' | 'DEF' | 'MED' | 'DEL';
export type Pace = 'intensa' | 'normal' | 'expres';
export const YEARS: Record<Pace, number> = { intensa: 1, normal: 2, expres: 4 };

export type Trophy = 'liga' | 'copa' | 'champions' | 'mundial' | 'balon';

export interface Season {
  age: number;
  club: string;
  ovr: number;
  games: number;
  goals: number;
  assists: number;
  trophies: Trophy[];
}

export interface Career {
  name: string;
  number: number;
  foot: 'izquierda' | 'derecha';
  nation: string;
  position: Position;
  pace: Pace;
  age: number;
  ovr: number;
  /** Club al que perteneces; vacío antes de la cantera */
  club: string;
  caps: number;
  seasons: Season[];
  /** Lo que arrastras de la última decisión especial */
  form: number;
}

export const START_AGE = 16;
export const END_AGE = 38;

export const newCareer = (who: Pick<Career, 'name' | 'number' | 'foot' | 'nation' | 'position' | 'pace'>): Career => ({
  ...who, age: START_AGE, ovr: 50, club: '', caps: 0, seasons: [], form: 0,
});

export const retired = (c: Career) => c.age >= END_AGE || (c.age >= 32 && c.ovr < 62);

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const between = (rng: Rng, min: number, max: number) => min + rng() * (max - min);

/** Valor de mercado en euros. */
export function marketValue(ovr: number, age: number): number {
  const youth = age <= 21 ? 1.4 : age <= 27 ? 1.2 : age <= 31 ? 0.8 : 0.3;
  return Math.round((Math.pow(Math.max(0, ovr - 45) / 10, 3.4) * 1.4e6 * youth + 1e5) / 1e4) * 1e4;
}

/* ---------------------------------------------------------------- Ofertas */

export type Offer = { kind: 'cantera' | 'cesion' | 'fichaje' | 'seguir'; club: Club };

/** Tres clubes distintos acordes a tu nivel; desde la segunda decisión también puedes quedarte. */
export function offers(career: Career, clubs: Club[], rng: Rng): Offer[] {
  const current = clubs.find((c) => c.id === career.club);
  const loan = !!current && career.age <= 21 && career.ovr < current.level - 8;
  const kind: Offer['kind'] = !current ? 'cantera' : loan ? 'cesion' : 'fichaje';
  const target = !current ? 66 : loan ? career.ovr + 8 : career.ovr + (career.age < 28 ? 3 : -3);
  const pool = clubs.filter((c) => c.id !== career.club && (kind !== 'cantera' || c.level <= 76));
  // Los más cercanos a tu nivel, y de ellos tres al azar
  const near = [...pool].sort((a, b) => Math.abs(a.level - target) - Math.abs(b.level - target)).slice(0, 18);
  const three = shuffle(near, rng).slice(0, 3).map((club) => ({ kind, club }));
  return current ? [...three.slice(0, 2), { kind: 'seguir' as const, club: current }] : three;
}

/* ---------------------------------------------------------------- Temporadas */

const GOALS: Record<Position, number> = { POR: 0, DEF: 0.06, MED: 0.18, DEL: 0.55 };
const ASSISTS: Record<Position, number> = { POR: 0.01, DEF: 0.1, MED: 0.28, DEL: 0.18 };

function growth(age: number, played: number, rng: Rng): number {
  // De joven se aprende aunque se juegue poco
  const minutes = clamp(played / 30, age <= 21 ? 0.75 : 0.45, 1.2);
  if (age <= 20) return between(rng, 2.5, 7.5) * minutes;
  if (age <= 23) return between(rng, 1, 5.5) * minutes;
  if (age <= 28) return between(rng, -0.6, 3) * minutes;
  if (age <= 31) return between(rng, -2, 1);
  if (age <= 34) return between(rng, -4, -1);
  return between(rng, -6, -2);
}

export function playSeason(career: Career, club: Club, rng: Rng): { season: Season; ovr: number; caps: number } {
  const edge = career.ovr + career.form - club.level;
  const games = Math.round(clamp(26 + edge * 0.9 + between(rng, -6, 8), 4, 46));
  const quality = Math.pow(clamp((career.ovr + career.form) / 80, 0.4, 1.25), 3);
  const goals = Math.round(games * GOALS[career.position] * quality * between(rng, 0.6, 1.4));
  const assists = Math.round(games * ASSISTS[career.position] * quality * between(rng, 0.6, 1.4));
  const ovr = Math.round(clamp(career.ovr + growth(career.age, games, rng), 45, 97));

  const trophies: Trophy[] = [];
  const boost = games > 20 ? clamp(edge / 200, -0.05, 0.08) : 0;
  const strong = clamp((club.level - 70) / 40, 0, 0.55);
  if (rng() < strong + boost) trophies.push('liga');
  if (rng() < strong * 0.7 + boost) trophies.push('copa');
  if (club.level >= 82 && rng() < (club.level - 80) / 55 + boost) trophies.push('champions');
  const called = career.age >= 18 && career.ovr >= 76;
  const caps = called ? Math.round(between(rng, 3, 11)) : 0;
  // Mundial cada cuatro temporadas
  if (called && career.age % 4 === 2 && rng() < (career.ovr - 74) / 90) trophies.push('mundial');
  if (career.ovr >= 88 && games >= 28 && rng() < (career.ovr - 86) / 16 + (trophies.includes('champions') ? 0.2 : 0)) trophies.push('balon');

  return { season: { age: career.age, club: club.id, ovr: career.ovr, games, goals, assists, trophies }, ovr, caps };
}

/** Juega las temporadas que hay hasta la siguiente decisión. */
export function advance(career: Career, offer: Offer, rng: Rng): Career {
  let next = { ...career, club: offer.kind === 'cesion' ? career.club : offer.club.id };
  const years = career.age === START_AGE ? 2 : YEARS[career.pace];
  for (let i = 0; i < years && !retired(next); i++) {
    const played = playSeason(next, offer.club, rng);
    next = { ...next, age: next.age + 1, ovr: played.ovr, caps: next.caps + played.caps, seasons: [...next.seasons, played.season] };
  }
  // El préstamo y el ánimo duran un tramo
  return { ...next, form: 0 };
}

/* ---------------------------------------------------------------- Momentos decisivos */

export interface Moment {
  id: 'lesion' | 'penalti' | 'agente' | 'capitan';
  /** Probabilidad de que salga bien la opción arriesgada */
  odds: number;
  win: number;
  lose: number;
}

export const MOMENTS: Moment[] = [
  { id: 'lesion', odds: 0.45, win: 3, lose: -6 },
  { id: 'penalti', odds: 0.65, win: 4, lose: -4 },
  { id: 'agente', odds: 0.5, win: 3, lose: -3 },
  { id: 'capitan', odds: 0.7, win: 2, lose: -2 },
];

/** La arriesgada puede salir bien o mal; la prudente no cambia nada. */
export function decide(career: Career, moment: Moment, risky: boolean, rng: Rng): { career: Career; good?: boolean } {
  if (!risky) return { career };
  const good = rng() < moment.odds;
  const delta = good ? moment.win : moment.lose;
  return { career: { ...career, ovr: clamp(career.ovr + Math.sign(delta), 45, 97), form: delta }, good };
}

/* ---------------------------------------------------------------- Resumen */

export function totals(career: Career) {
  const sum = (pick: (s: Season) => number) => career.seasons.reduce((a, s) => a + pick(s), 0);
  const trophies = career.seasons.flatMap((s) => s.trophies);
  return {
    games: sum((s) => s.games),
    goals: sum((s) => s.goals),
    assists: sum((s) => s.assists),
    trophies,
    peak: Math.max(career.ovr, ...career.seasons.map((s) => s.ovr)),
    clubs: new Set(career.seasons.map((s) => s.club)).size,
  };
}

/** Puntuación de leyenda, para comparar carreras. */
export function legacy(career: Career): number {
  const x = totals(career);
  const weight: Record<Trophy, number> = { liga: 30, copa: 15, champions: 80, mundial: 120, balon: 150 };
  return x.trophies.reduce((a, t) => a + weight[t], 0) + x.goals + x.assists + Math.round(x.games / 4) + career.caps + Math.max(0, x.peak - 60) * 5;
}
