/* Simulador de carrera: de los 16 a la retirada. Sin pantalla, para poder probarlo. */
import { shuffle, type Rng } from '../lib/core';

export interface Club {
  id: string;
  /** Nivel de 50 a 92 */
  level: number;
  /** Código de su liga */
  league: string;
  /** País ISO de la liga */
  country: string;
  /** 1 es la máxima categoría */
  tier: number;
}

export type Position = 'EI' | 'DC' | 'ED' | 'MI' | 'MCO' | 'MD' | 'LI' | 'MC' | 'LD' | 'MCD' | 'DFC' | 'POR';
export type Pace = 'intensa' | 'normal' | 'expres';
export const YEARS: Record<Pace, number> = { intensa: 1, normal: 2, expres: 3 };

export type Trophy = 'liga' | 'copa' | 'europa' | 'champions' | 'continente' | 'mundial' | 'bota' | 'balon';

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
  /** Goles con la selección */
  intl: number;
  seasons: Season[];
  /** Lo que arrastras de la última decisión especial */
  form: number;
}

export const START_AGE = 16;
export const MAX_OVR = 99;
export const END_AGE = 38;
/** Media que se gana de más, por temporada, por cada punto de buena forma */
const SPARK = 0.2;
/** A partir de esta media la buena forma ya no basta para crecer más */
export const SPARK_LIMIT = 86;

export const newCareer = (who: Pick<Career, 'name' | 'number' | 'foot' | 'nation' | 'position' | 'pace'>): Career => ({
  ...who, age: START_AGE, ovr: 50, club: '', caps: 0, intl: 0, seasons: [], form: 0,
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

/** Tres clubes: la cantera, de tu país; desde la segunda decisión también puedes quedarte. */
export function offers(career: Career, clubs: Club[], rng: Rng): Offer[] {
  const current = clubs.find((c) => c.id === career.club);
  const home = clubs.filter((c) => c.country === career.nation);
  if (!current) {
    // Si tu país no tiene liga aquí, empiezas en un club modesto de cualquier sitio
    const pool = home.length >= 3 ? home : clubs.filter((c) => c.level <= 64);
    const modest = [...pool].sort((a, b) => a.level - b.level).slice(0, Math.max(3, Math.ceil(pool.length / 2)));
    return shuffle(modest, rng).slice(0, 3).map((club) => ({ kind: 'cantera' as const, club }));
  }
  const loan = career.age <= 21 && career.ovr < current.level - 8;
  const kind: Offer['kind'] = loan ? 'cesion' : 'fichaje';
  const target = loan ? career.ovr + 6 : career.ovr + (career.age < 28 ? 3 : -3);
  const near = (list: Club[], n: number) => list.filter((c) => c.id !== career.club).sort((a, b) => Math.abs(a.level - target) - Math.abs(b.level - target)).slice(0, n);
  // Mientras no destaques, casi siempre te llaman de casa o de la liga en la que estás
  const close = clubs.filter((c) => c.country === current.country || c.country === career.nation);
  const picked: Club[] = [];
  for (let i = 0; picked.length < 2 && i < 20; i++) {
    const local = close.length >= 4 && career.ovr < 74 && rng() < 0.75;
    const options = near(local ? close : clubs, local ? 6 : 24).filter((c) => !picked.includes(c));
    if (options.length) picked.push(options[Math.floor(rng() * options.length)]);
  }
  return [...picked.map((club) => ({ kind, club })), { kind: 'seguir' as const, club: current }];
}

/* ---------------------------------------------------------------- Temporadas */

/**
 * Cuanto más arriba, más cuesta subir: cada punto por encima de 80 es más caro
 * que el anterior, y llegar a 99 es casi imposible. Bajar cuesta lo de siempre.
 */
export function improve(ovr: number, change: number, rng: Rng): number {
  const ease = change <= 0 ? 1 : ovr >= 96 ? 0.22 : ovr >= 93 ? 0.3 : ovr >= 89 ? 0.38 : ovr >= 84 ? 0.65 : ovr >= 78 ? 0.95 : 1;
  // Las fracciones se sortean: así un avance pequeño no se pierde ni se regala
  return clamp(Math.floor(ovr + change * ease + rng()), 45, MAX_OVR);
}

const GOALS: Record<Position, number> = { DC: 0.62, EI: 0.38, ED: 0.38, MCO: 0.3, MI: 0.2, MD: 0.2, MC: 0.14, MCD: 0.07, LI: 0.05, LD: 0.05, DFC: 0.07, POR: 0 };
const ASSISTS: Record<Position, number> = { DC: 0.15, EI: 0.28, ED: 0.28, MCO: 0.34, MI: 0.27, MD: 0.27, MC: 0.2, MCD: 0.11, LI: 0.15, LD: 0.15, DFC: 0.03, POR: 0.01 };

function growth(age: number, played: number, rng: Rng): number {
  // De joven se aprende aunque se juegue poco
  const minutes = clamp(played / 30, age <= 21 ? 0.8 : 0.5, 1.2);
  if (age <= 20) return between(rng, 2.5, 7.5) * minutes;
  if (age <= 23) return between(rng, 1, 5.5) * minutes;
  if (age <= 28) return between(rng, -0.6, 3) * minutes;
  if (age <= 31) return between(rng, -2, 1);
  if (age <= 34) return between(rng, -4, -1);
  return between(rng, -6, -2);
}

/** Partidos que cabe esperar según lo que te sobra o te falta para ese club. */
const gamesFor = (edge: number) => 26 + edge * 0.9;
/** Cuanto mejor es el club dentro de su categoría, más fácil ganar */
const strength = (level: number) => (level >= 80 ? clamp((level - 70) / 40, 0, 0.55) : clamp((level - 56) / 90, 0.04, 0.2));

export type Role = 'estrella' | 'titular' | 'rotacion' | 'suplente';

/** Lo que te espera si firmas: tu papel en la plantilla y cuántos títulos están a tiro (de 1 a 3). */
export function prospects(career: Career, club: Club): { role: Role; games: number; titles: 1 | 2 | 3 } {
  const games = Math.round(clamp(gamesFor(career.ovr + career.form - club.level) + 1, 4, 46));
  const role: Role = games >= 34 ? 'estrella' : games >= 24 ? 'titular' : games >= 14 ? 'rotacion' : 'suplente';
  const chance = strength(club.level);
  return { role, games, titles: chance >= 0.3 ? 3 : chance >= 0.14 ? 2 : 1 };
}

export function playSeason(career: Career, club: Club, rng: Rng): { season: Season; ovr: number; caps: number; intl: number } {
  const edge = career.ovr + career.form - club.level;
  const games = Math.round(clamp(gamesFor(edge) + between(rng, -6, 8), 4, 46));
  const quality = Math.pow(clamp((career.ovr + career.form) / 80, 0.4, 1.25), 3);
  const goals = Math.round(games * GOALS[career.position] * quality * between(rng, 0.6, 1.4));
  const assists = Math.round(games * ASSISTS[career.position] * quality * between(rng, 0.6, 1.4));
  // Si vienes de ganar la jugada decisiva, creces más; ya cerca de la cima eso no basta
  const spark = career.ovr < SPARK_LIMIT ? Math.max(0, career.form) * SPARK : 0;
  const ovr = improve(career.ovr, growth(career.age, games, rng) + spark, rng);

  const trophies: Trophy[] = [];
  const boost = games > 20 ? clamp(edge / 200, -0.05, 0.08) : 0;
  const strong = strength(club.level);
  if (rng() < strong + boost) trophies.push('liga');
  if (rng() < strong * 0.7 + boost) trophies.push('copa');
  if (club.tier === 1 && club.level >= 80 && rng() < (club.level - 78) / 55 + boost) trophies.push('champions');
  else if (club.tier === 1 && club.level >= 70 && rng() < (club.level - 66) / 90) trophies.push('europa');
  const called = career.age >= 18 && career.ovr >= 74;
  const caps = called ? Math.round(between(rng, 3, 11)) : 0;
  const intl = Math.round(caps * GOALS[career.position] * quality * between(rng, 0.5, 1.2));
  // Mundial cada cuatro temporadas; el torneo continental, dos después
  if (called && career.age % 4 === 2 && rng() < (career.ovr - 72) / 90) trophies.push('mundial');
  if (called && career.age % 4 === 0 && rng() < (career.ovr - 70) / 60) trophies.push('continente');
  if (goals >= 30 && rng() < (goals - 28) / 20) trophies.push('bota');
  if (career.ovr >= 88 && games >= 28 && rng() < (career.ovr - 86) / 16 + (trophies.includes('champions') ? 0.2 : 0)) trophies.push('balon');

  return { season: { age: career.age, club: club.id, ovr: career.ovr, games, goals, assists, trophies }, ovr, caps, intl };
}

/** Juega las temporadas que hay hasta la siguiente decisión. */
export function advance(career: Career, offer: Offer, rng: Rng): Career {
  let next = { ...career, club: offer.kind === 'cesion' ? career.club : offer.club.id };
  const years = YEARS[career.pace];
  for (let i = 0; i < years && !retired(next); i++) {
    const played = playSeason(next, offer.club, rng);
    next = { ...next, age: next.age + 1, ovr: played.ovr, caps: next.caps + played.caps, intl: next.intl + played.intl, seasons: [...next.seasons, played.season] };
  }
  // El préstamo y el ánimo duran un tramo
  return { ...next, form: 0 };
}

/* ---------------------------------------------------------------- Momentos decisivos */

export interface Moment {
  id: 'lesion' | 'penalti' | 'agente' | 'capitan' | 'concentracion' | 'posicion' | 'prensa' | 'dieta';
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
  { id: 'concentracion', odds: 0.65, win: 4, lose: -3 },
  { id: 'posicion', odds: 0.5, win: 5, lose: -4 },
  { id: 'prensa', odds: 0.4, win: 3, lose: -2 },
  { id: 'dieta', odds: 0.8, win: 2, lose: -1 },
];

/** La arriesgada puede salir bien o mal; la prudente no cambia nada. */
export function decide(career: Career, moment: Moment, risky: boolean, rng: Rng, played?: boolean): { career: Career; good?: boolean } {
  if (!risky) return { career };
  // Lo que se juega con las manos (el penalti) ya viene resuelto
  const good = played ?? rng() < moment.odds;
  const delta = good ? moment.win : moment.lose;
  return { career: { ...career, ovr: improve(career.ovr, delta, rng) }, good };
}

/* ---------------------------------------------------------------- Partido clave */

/** Qué título se juega: el continental si tu club está arriba; si no, la copa o el de selecciones. */
export function keyTrophy(career: Career, club: Club, rng: Rng): Trophy {
  if (career.ovr >= 78 && rng() < 0.25) return 'continente';
  return club.tier === 1 && club.level >= 82 && rng() < 0.5 ? 'champions' : 'copa';
}

/**
 * Lo que decides en la jugada: ganarla pone el título en la última temporada y
 * te deja en buena forma para el tramo siguiente; perderla, al revés. No sube
 * la media directamente: eso solo lo hacen las temporadas.
 */
export function playKeyMatch(career: Career, trophy: Trophy, won: boolean): Career {
  const last = career.seasons.at(-1);
  const seasons = won && last && !last.trophies.includes(trophy)
    ? [...career.seasons.slice(0, -1), { ...last, trophies: [...last.trophies, trophy] }]
    : career.seasons;
  return { ...career, seasons, form: won ? 3 : -3 };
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
  const weight: Record<Trophy, number> = { liga: 30, copa: 15, europa: 40, champions: 80, continente: 60, mundial: 120, bota: 50, balon: 150 };
  return x.trophies.reduce((a, t) => a + weight[t], 0) + x.goals + x.assists + Math.round(x.games / 4) + career.caps + Math.max(0, x.peak - 60) * 5;
}
