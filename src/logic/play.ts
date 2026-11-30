/* Ayudas de juego de la porra y el fantasy. No puntúan: eso lo hace el servidor. */
import type { Fixture, Score } from '../data/fixtures';

/** Los marcadores que más se repiten, para ponerlos de un toque. */
export const QUICK_SCORES: Score[] = [[1, 0], [2, 1], [1, 1], [0, 0], [0, 1], [1, 2]];

export type Form = ('G' | 'E' | 'P')[];

/** Cómo le fue a un equipo en sus últimos partidos terminados, del más antiguo al último. */
export function recentForm(fixtures: Fixture[], team: string, count = 5): Form {
  return fixtures
    .filter((f) => !!f.score && !f.live && (f.home === team || f.away === team))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-count)
    .map((f) => {
      const [mine, theirs] = f.home === team ? f.score! : [f.score![1], f.score![0]];
      return mine > theirs ? 'G' : mine < theirs ? 'P' : 'E';
    });
}

const strength = (form: Form) => (form.length ? form.reduce((a, r) => a + (r === 'G' ? 3 : r === 'E' ? 1 : 0), 0) / form.length : 1.3);

/** Un marcador razonable según la racha de cada uno; jugar en casa cuenta. */
export function suggestScore(home: Form, away: Form): Score {
  const gap = strength(home) + 0.35 - strength(away);
  if (gap > 1.2) return [2, 0];
  if (gap > 0.4) return [2, 1];
  if (gap < -1.2) return [0, 2];
  if (gap < -0.4) return [1, 2];
  return [1, 1];
}

/** Quién ha clavado cada resultado ya terminado. */
export function exactFeed(
  finished: { key: string; score: Score }[],
  predictions: { match: string; user: string; home: number; away: number; joker: boolean }[],
) {
  return finished.flatMap(({ key, score }) =>
    predictions
      .filter((p) => p.match === key && p.home === score[0] && p.away === score[1])
      .map((p) => ({ match: key, user: p.user, home: p.home, away: p.away, points: p.joker ? 20 : 10 })),
  );
}

/**
 * Cuántos puestos ha subido (positivo) o bajado cada uno con la jornada: se
 * compara con la tabla de antes de sumarla.
 */
export function movement(rows: { id: string; total: number; round_points: number }[]): Map<string, number> {
  const place = (value: (r: (typeof rows)[number]) => number) => new Map([...rows].sort((a, b) => value(b) - value(a)).map((r, i) => [r.id, i]));
  const before = place((r) => r.total - r.round_points);
  const now = place((r) => r.total);
  return new Map(rows.map((r) => [r.id, before.get(r.id)! - now.get(r.id)!]));
}

/* ---------------------------------------------------------------- Fantasy */

interface Rated {
  id: string;
  position: string;
  points: number;
  played: number;
  value: number;
  suspended: boolean;
  active: boolean;
}

const perGame = (p: Rated) => (p.played ? p.points / p.played : 0);

/** El titular que más suele puntuar y puede jugar. */
export function captainPick<P extends Rated>(starters: P[]): P | undefined {
  return starters
    .filter((p) => !p.suspended && p.active)
    .sort((a, b) => perGame(b) - perGame(a) || b.value - a.value)[0];
}

export type Alert =
  | { kind: 'red' }
  | { kind: 'missing'; count: number }
  | { kind: 'captain' }
  | { kind: 'out'; count: number }
  | { kind: 'weakCaptain'; id: string };

/** Lo que conviene arreglar antes de que cierre la jornada, de lo más grave a lo menos. */
export function lineupAlerts(starters: Rated[], captain: string | null, balance: number): Alert[] {
  const alerts: Alert[] = [];
  if (balance < 0) alerts.push({ kind: 'red' });
  if (starters.length < 11) alerts.push({ kind: 'missing', count: 11 - starters.length });
  const out = starters.filter((p) => p.suspended || !p.active).length;
  if (out) alerts.push({ kind: 'out', count: out });
  const best = captainPick(starters);
  const chosen = starters.find((p) => p.id === captain);
  if (!chosen) alerts.push({ kind: 'captain' });
  else if (best && perGame(best) > perGame(chosen)) alerts.push({ kind: 'weakCaptain', id: best.id });
  return alerts;
}

export type MarketSort = 'media' | 'barato' | 'caro' | 'puntos';

export function filterMarket<P extends Rated & { price: number }>(
  players: P[], { position, sort, upTo }: { position: string; sort: MarketSort; upTo?: number },
): P[] {
  const by: Record<MarketSort, (a: P, b: P) => number> = {
    media: (a, b) => perGame(b) - perGame(a) || b.points - a.points,
    barato: (a, b) => a.price - b.price,
    caro: (a, b) => b.price - a.price,
    puntos: (a, b) => b.points - a.points,
  };
  return players
    .filter((p) => (position === 'todos' || p.position === position) && (upTo === undefined || p.price <= upTo))
    .sort(by[sort]);
}
