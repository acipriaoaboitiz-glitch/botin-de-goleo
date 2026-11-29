/*
 * Puntos fantasy a partir del acta de ESPN. Sin dependencias: lo usan igual la
 * función del servidor (que manda) y las pruebas de la app.
 */

export type Position = 'POR' | 'DEF' | 'MED' | 'DEL';

export interface PointLine {
  label: string;
  points: number;
}

export interface PlayerRow {
  /** Identificador del jugador en ESPN */
  id: string;
  minutes: number;
  goals: number;
  assists: number;
  yellow: number;
  red: number;
  points: number;
  breakdown: PointLine[];
}

export interface Performance {
  position: Position;
  /** 0 si no llegó a jugar */
  minutes: number;
  goals: number;
  assists: number;
  ownGoals: number;
  yellow: number;
  red: number;
  penaltiesSaved: number;
  penaltiesMissed: number;
  /** Goles encajados por su equipo mientras estaba en el campo */
  conceded: number;
  saves: number;
  shotsOnTarget: number;
}

const GOAL: Record<Position, number> = { POR: 6, DEF: 6, MED: 5, DEL: 4 };
const CLEAN: Record<Position, number> = { POR: 4, DEF: 4, MED: 1, DEL: 0 };

/** Extra por rendimiento. Lo calcula la app con las estadísticas: no es una nota oficial. */
export function bonusFor(p: Performance): number {
  const score =
    p.goals * 3 + p.assists * 2 + p.shotsOnTarget * 0.5 + p.penaltiesSaved * 2 +
    (p.position === 'POR' ? p.saves * 0.6 : 0) +
    (p.minutes > 60 && p.conceded === 0 && (p.position === 'POR' || p.position === 'DEF') ? 1.5 : 0);
  return score >= 8 ? 4 : score >= 5.5 ? 3 : score >= 3.5 ? 2 : score >= 2 ? 1 : 0;
}

export function breakdownFor(p: Performance): PointLine[] {
  if (p.minutes <= 0) return [];
  const lines: PointLine[] = [
    p.minutes > 60 ? { label: `Más de 60 minutos (${p.minutes}')`, points: 2 } : { label: `Ha jugado (${p.minutes}')`, points: 1 },
  ];
  const add = (count: number, each: number, label: string) => {
    if (count > 0 && each) lines.push({ label: count > 1 ? `${label} ×${count}` : label, points: count * each });
  };
  add(p.goals, GOAL[p.position], 'Gol');
  add(p.assists, 3, 'Asistencia');
  add(p.minutes > 60 && p.conceded === 0 ? 1 : 0, CLEAN[p.position], 'Portería a cero');
  add(p.penaltiesSaved, 5, 'Penalti parado');
  add(p.penaltiesMissed, -2, 'Penalti fallado');
  // Una expulsión cuenta sola, sin sumar además las amarillas
  if (p.red > 0) lines.push({ label: p.yellow > 1 ? 'Doble amarilla' : 'Tarjeta roja', points: -3 });
  else add(p.yellow > 0 ? 1 : 0, -1, 'Tarjeta amarilla');
  add(p.ownGoals, -2, 'Gol en propia');
  add(1, bonusFor(p), 'Rendimiento (calculado por la app)');
  return lines;
}

export const totalOf = (lines: PointLine[]): number => lines.reduce((sum, l) => sum + l.points, 0);

/* ---------------------------------------------------------------- Lectura del acta */

interface RawEvent {
  type?: { text?: string };
  clock?: { displayValue?: string };
  team?: { id?: string };
  participants?: { athlete?: { id?: string } }[];
}

interface RawEntry {
  starter?: boolean;
  subbedIn?: boolean | { didSub?: boolean };
  subbedOut?: boolean | { didSub?: boolean };
  athlete?: { id?: string };
  position?: { abbreviation?: string };
  plays?: { clock?: { displayValue?: string }; substitution?: boolean }[];
  stats?: { name: string; value: number }[];
}

interface RawSummary {
  rosters?: { homeAway?: string; team?: { id?: string }; roster?: RawEntry[] }[];
  keyEvents?: RawEvent[];
  header?: { competitions?: { status?: { displayClock?: string; type?: { state?: string; completed?: boolean } } }[] };
}

/** "56'" -> 56; el descuento ("90'+3'") no cuenta. */
const minuteOf = (clock: string | undefined): number | undefined => {
  const found = /\d+/.exec(clock ?? '');
  return found ? Math.min(90, Number(found[0])) : undefined;
};

const flag = (v: RawEntry['subbedIn']): boolean => (typeof v === 'object' ? !!v?.didSub : !!v);

export interface MatchSheet {
  completed: boolean;
  rows: PlayerRow[];
}

export function readSummary(data: unknown, positionOf: (id: string, onPitch: string) => Position): MatchSheet {
  const raw = (data ?? {}) as RawSummary;
  const status = raw.header?.competitions?.[0]?.status;
  const completed = !!status?.type?.completed;
  const end = completed ? 90 : (minuteOf(status?.displayClock) ?? 0);
  const events = raw.keyEvents ?? [];
  const isType = (e: RawEvent, pattern: RegExp) => pattern.test(e.type?.text ?? '');

  const redAt = new Map<string, number>();
  for (const e of events) {
    const id = e.participants?.[0]?.athlete?.id;
    if (id && isType(e, /red card/i)) redAt.set(id, minuteOf(e.clock?.displayValue) ?? end);
  }
  // En un gol en propia, ESPN apunta como equipo al que lo suma
  const goals = events
    .filter((e) => isType(e, /^(goal|own goal|penalty - scored)/i))
    .map((e) => ({ team: e.team?.id ?? '', minute: minuteOf(e.clock?.displayValue) ?? 0 }));

  const players = (raw.rosters ?? []).flatMap((r) =>
    (r.roster ?? []).flatMap((entry) => {
      const id = entry.athlete?.id;
      const starter = !!entry.starter;
      const cameIn = flag(entry.subbedIn);
      if (!id || (!starter && !cameIn)) return [];
      const changes = (entry.plays ?? []).filter((p) => p.substitution).map((p) => minuteOf(p.clock?.displayValue) ?? end);
      const from = starter ? 0 : (changes[0] ?? end);
      const leftAt = flag(entry.subbedOut) ? changes[starter ? 0 : 1] : undefined;
      const to = Math.min(leftAt ?? end, redAt.get(id) ?? end);
      return [{ id, entry, team: r.team?.id ?? '', from, to, minutes: Math.max(1, to - from) }];
    }),
  );

  // Penaltis: el que falla es quien lanza; el que para, el portero rival que está en el campo
  const missed = new Map<string, number>();
  const saved = new Map<string, number>();
  const bump = (map: Map<string, number>, id: string) => map.set(id, (map.get(id) ?? 0) + 1);
  for (const e of events) {
    const taker = e.participants?.[0]?.athlete?.id;
    if (!taker || !isType(e, /^penalty - (missed|saved)/i)) continue;
    bump(missed, taker);
    if (!isType(e, /saved/i)) continue;
    const minute = minuteOf(e.clock?.displayValue) ?? 0;
    const team = players.find((p) => p.id === taker)?.team;
    const keeper = players.find(
      (p) => p.team !== team && p.entry.position?.abbreviation === 'G' && p.from <= minute && p.to >= minute,
    ) ?? players.find((p) => p.team !== team && positionOf(p.id, p.entry.position?.abbreviation ?? '') === 'POR' && p.from <= minute && p.to >= minute);
    if (keeper) bump(saved, keeper.id);
  }

  const rows = players.map((p): PlayerRow => {
    const stat = (name: string) => p.entry.stats?.find((s) => s.name === name)?.value ?? 0;
    const performance: Performance = {
      position: positionOf(p.id, p.entry.position?.abbreviation ?? ''),
      minutes: p.minutes,
      goals: stat('totalGoals'),
      assists: stat('goalAssists'),
      ownGoals: stat('ownGoals'),
      yellow: stat('yellowCards'),
      red: stat('redCards'),
      penaltiesSaved: saved.get(p.id) ?? 0,
      penaltiesMissed: missed.get(p.id) ?? 0,
      conceded: goals.filter((g) => g.team !== p.team && g.minute >= p.from && g.minute <= p.to).length,
      saves: stat('saves'),
      shotsOnTarget: stat('shotsOnTarget'),
    };
    const breakdown = breakdownFor(performance);
    return {
      id: p.id,
      minutes: performance.minutes,
      goals: performance.goals,
      assists: performance.assists,
      yellow: performance.yellow,
      red: performance.red,
      points: totalOf(breakdown),
      breakdown,
    };
  });

  return { completed, rows };
}
