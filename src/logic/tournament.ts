/* El torneo del draft: tres rondas seguidas (cuartos, semifinal y final) contra once rivales cada vez más fuertes. */
import type { Rng } from '../lib/core';

export const ROUNDS = ['quarter', 'semi', 'final'] as const;
export type Round = (typeof ROUNDS)[number];

/**
 * Monedas por ganar cada ronda (en puntos: se cobran por 25); la final, además, da la copa.
 * Con lo de caer eliminado, en total: cuartos 10.000, semis 20.000, final perdida 35.000 y campeón 60.000.
 */
export const ROUND_COINS: Record<Round, number> = { quarter: 400, semi: 600, final: 1400 };
/** Monedas por quedar eliminado: el premio más pequeño de un draft, 10.000 */
export const CONSOLATION = 400;

/** El premio en cartas según dónde acabes: caer en cuartos no da ninguno */
export type Prize = 'champion' | 'runner' | 'semi';
export const prizeFor = (round: Round, won: boolean): Prize | undefined =>
  round === 'final' ? (won ? 'champion' : 'runner') : round === 'semi' && !won ? 'semi' : undefined;

export interface Score {
  mine: number;
  theirs: number;
  /** Empate a goles: se decidió a penaltis */
  penalties: boolean;
  won: boolean;
}

/** Goles de un equipo: Poisson, para que haya sorpresas pero mande el nivel. */
function goals(expected: number, rng: Rng): number {
  const limit = Math.exp(-expected);
  let count = 0;
  let p = rng();
  while (p > limit) {
    count++;
    p *= rng();
  }
  return count;
}

/** Un partido: cada 10 puntos de nivel valen medio gol de ventaja; si empatan, penaltis casi a cara o cruz. */
export function playMatch(mine: number, theirs: number, rng: Rng = Math.random): Score {
  const edge = (mine - theirs) / 10;
  const a = goals(Math.max(0.3, 1.5 + edge * 0.55), rng);
  const b = goals(Math.max(0.3, 1.5 - edge * 0.55), rng);
  if (a !== b) return { mine: a, theirs: b, penalties: false, won: a > b };
  return { mine: a, theirs: b, penalties: true, won: rng() < 0.5 + Math.max(-0.15, Math.min(0.15, edge * 0.04)) };
}

/** Los minutos en que cayeron los goles, de menor a mayor. */
export const goalMinutes = (count: number, rng: Rng = Math.random) =>
  Array.from({ length: count }, () => 1 + Math.floor(rng() * 90)).sort((x, y) => x - y);

/* ---------------------------------------------------------------- Las jugadas */

export interface Footballer {
  id: string;
  position: string;
  rating: number;
}

export type EventKind = 'goal' | 'save' | 'post' | 'miss' | 'yellow';

export interface MatchEvent<P extends Footballer = Footballer> {
  minute: number;
  /** De tu once */
  mine: boolean;
  kind: EventKind;
  /** Quien remata, o quien ve la amarilla */
  player: P;
  /** El pase de gol */
  assist?: P;
  /** El portero que la para */
  keeper?: P;
}

export interface Story<P extends Footballer = Footballer> {
  events: MatchEvent<P>[];
  /** [tú, rival] */
  stats: { possession: [number, number]; shots: [number, number]; onTarget: [number, number]; saves: [number, number] };
  mvp: { player: P; mine: boolean };
  /** La tanda, si hubo que ir a penaltis: [tú, rival] */
  shootout?: [number, number];
}

const SCORING: Record<string, number> = { DEL: 6, MED: 3, DEF: 1, POR: 0 };
const PASSING: Record<string, number> = { DEL: 3, MED: 5, DEF: 2, POR: 0.1 };

function pickBy<P extends Footballer>(players: P[], weight: Record<string, number>, rng: Rng): P {
  const weights = players.map((p) => (weight[p.position] ?? 1) * Math.max(5, p.rating - 50));
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < players.length; i++) {
    roll -= weights[i];
    if (roll < 0) return players[i];
  }
  return players[players.length - 1];
}

/** El partido jugada a jugada a partir del marcador: goles, paradones, palos, fallos y tarjetas. */
export function matchStory<P extends Footballer>(
  score: Score, mine: P[], theirs: P[], strength: [number, number], rng: Rng = Math.random,
): Story<P> {
  const events: MatchEvent<P>[] = [];
  const minute = () => 1 + Math.floor(rng() * 90);
  const times = (max: number) => Math.floor(rng() * (max + 1));
  for (const side of [true, false]) {
    const attack = side ? mine : theirs;
    const defence = side ? theirs : mine;
    const keeper = defence.find((p) => p.position === 'POR') ?? defence[0];
    const better = strength[side ? 0 : 1] > strength[side ? 1 : 0] ? 1 : 0;
    const add = (kind: EventKind, count: number, make: () => Omit<MatchEvent<P>, 'minute' | 'mine' | 'kind'>) => {
      for (let i = 0; i < count; i++) events.push({ minute: minute(), mine: side, kind, ...make() });
    };
    const shooter = () => pickBy(attack, SCORING, rng);
    add('goal', side ? score.mine : score.theirs, () => {
      const player = shooter();
      const others = attack.filter((p) => p.id !== player.id);
      return { player, assist: others.length && rng() < 0.65 ? pickBy(others, PASSING, rng) : undefined };
    });
    add('save', 1 + times(1) + better, () => ({ player: shooter(), keeper }));
    add('post', rng() < 0.3 ? 1 : 0, () => ({ player: shooter() }));
    add('miss', 1 + times(1), () => ({ player: shooter() }));
    add('yellow', times(2), () => ({ player: pickBy(attack, { DEF: 5, MED: 4, DEL: 2, POR: 0.3 }, rng) }));
  }
  events.sort((a, b) => a.minute - b.minute || Number(b.kind === 'goal') - Number(a.kind === 'goal'));

  const count = (side: boolean, ...kinds: EventKind[]) => events.filter((e) => e.mine === side && kinds.includes(e.kind)).length;
  const share = Math.round(Math.max(32, Math.min(68, 50 + (strength[0] - strength[1]) * 0.8 + (rng() - 0.5) * 10)));
  const stats: Story['stats'] = {
    possession: [share, 100 - share],
    shots: [count(true, 'goal', 'save', 'post', 'miss'), count(false, 'goal', 'save', 'post', 'miss')],
    onTarget: [count(true, 'goal', 'save'), count(false, 'goal', 'save')],
    saves: [count(false, 'save'), count(true, 'save')],
  };

  // La figura: goles, pases y paradas, con un empujón para el que gana
  const merit = new Map<string, { player: P; mine: boolean; value: number }>();
  const credit = (player: P | undefined, side: boolean, value: number) => {
    if (!player) return;
    const key = `${side}:${player.id}`;
    const entry = merit.get(key) ?? { player, mine: side, value: side === score.won ? 1 : 0 };
    entry.value += value;
    merit.set(key, entry);
  };
  for (const e of events) {
    if (e.kind === 'goal') { credit(e.player, e.mine, 3); credit(e.assist, e.mine, 1.5); }
    if (e.kind === 'save') credit(e.keeper, !e.mine, 0.9);
  }
  const best = [...merit.values()].sort((a, b) => b.value - a.value || b.player.rating - a.player.rating)[0];

  let shootout: [number, number] | undefined;
  if (score.penalties) {
    const lost = 2 + Math.floor(rng() * 3);
    shootout = score.won ? [lost + 1, lost] : [lost, lost + 1];
  }
  return { events, stats, mvp: { player: best.player, mine: best.mine }, shootout };
}
