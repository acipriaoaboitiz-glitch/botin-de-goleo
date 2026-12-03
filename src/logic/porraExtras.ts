/* Preguntas extra de la porra, duelos uno contra uno y cómo quedaría la liga si todo acabara ahora. */
import type { Score } from '../data/fixtures';
import { pointsFor } from './game';

export type QuestionId = 'goles' | 'partido' | 'cero' | 'casa';

/** Lo que vale acertar cada una. El servidor puntúa igual (porra-preguntas.sql). */
export const QUESTION_POINTS: Record<QuestionId, number> = { goles: 5, partido: 10, cero: 4, casa: 6 };
export const QUESTIONS_TOTAL = Object.values(QUESTION_POINTS).reduce((a, b) => a + b, 0);

export interface PorraExtrasData {
  /** `null` cuando la jornada tiene muy pocos partidos para preguntar */
  questions: {
    matches: string[];
    closes: string;
    closed: boolean;
    resolved: boolean;
    line: number;
    low: number;
    high: number;
  } | null;
  mine: Partial<Record<QuestionId, string>>;
  /** Lo de los demás, solo con las preguntas ya cerradas */
  others: { user: string; question: QuestionId; answer: string }[];
  results: { goles: string; partido: string[]; cero: string; casa: string } | null;
  points: { user: string; total: number; round: number }[];
  members: { id: string; joined: string }[];
  /** Puntos de cada uno en las jornadas ya terminadas */
  history: { round: number; first: string; user: string; points: number }[];
  streaks: { user: string; best: number; full: number }[];
}

export function isRight(question: QuestionId, answer: string | undefined, results: PorraExtrasData['results']): boolean {
  if (!results || !answer) return false;
  return question === 'partido' ? results.partido.includes(answer) : results[question] === answer;
}

/** La clasificación con los puntos de las preguntas sumados, ya ordenada. */
export function withExtras<R extends { id: string; name: string; total: number; round_points: number; exact: number }>(
  rows: R[], points: PorraExtrasData['points'],
): R[] {
  const by = new Map(points.map((p) => [p.user, p]));
  return rows
    .map((r) => ({ ...r, total: r.total + (by.get(r.id)?.total ?? 0), round_points: r.round_points + (by.get(r.id)?.round ?? 0) }))
    .sort((a, b) => b.total - a.total || b.exact - a.exact || a.name.localeCompare(b.name));
}

/**
 * Quién se mide con quién en una jornada: todos contra todos por turnos. Con un
 * número impar, uno descansa (rival `null`).
 */
export function pairings(ids: string[], round: number): [string, string | null][] {
  const list: (string | null)[] = [...ids].sort();
  if (list.length < 2) return [];
  if (list.length % 2) list.push(null);
  const size = list.length;
  const turn = (((round - 1) % (size - 1)) + (size - 1)) % (size - 1);
  const rest = list.slice(1);
  const circle = [list[0], ...rest.slice(turn), ...rest.slice(0, turn)];
  return Array.from({ length: size / 2 }, (_, i) => {
    const a = circle[i];
    const b = circle[size - 1 - i];
    return (a === null ? [b!, null] : [a, b]) as [string, string | null];
  });
}

/** Los que ya estaban en la liga cuando empezó la jornada. */
export const playingIn = (members: PorraExtrasData['members'], first: string) =>
  members.filter((m) => new Date(m.joined) < new Date(first)).map((m) => m.id);

export interface DuelRecord {
  won: number;
  drawn: number;
  lost: number;
}

/** Ganados, empatados y perdidos de cada uno. No cuenta si ninguno de los dos jugó. */
export function duelRecords(history: PorraExtrasData['history'], members: PorraExtrasData['members']): Map<string, DuelRecord> {
  const records = new Map<string, DuelRecord>(members.map((m) => [m.id, { won: 0, drawn: 0, lost: 0 }]));
  const rounds = new Map(history.map((h) => [h.round, h.first]));
  for (const [round, first] of rounds) {
    const points = new Map(history.filter((h) => h.round === round).map((h) => [h.user, h.points]));
    for (const [a, b] of pairings(playingIn(members, first), round)) {
      if (!b || (!points.has(a) && !points.has(b))) continue;
      const gap = (points.get(a) ?? 0) - (points.get(b) ?? 0);
      const mine = records.get(a)!;
      const theirs = records.get(b)!;
      if (gap === 0) { mine.drawn++; theirs.drawn++; }
      else if (gap > 0) { mine.won++; theirs.lost++; }
      else { mine.lost++; theirs.won++; }
    }
  }
  return records;
}

/** Lo que daría tu pronóstico si ahora marcara el de casa o el de fuera. */
export function nextGoal(pick: Score, score: Score, joker: boolean): [number, number] {
  return [pointsFor(pick, [score[0] + 1, score[1]], joker), pointsFor(pick, [score[0], score[1] + 1], joker)];
}
