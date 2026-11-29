import { teamBySource } from './teams';

export type Score = [number, number];

export interface Fixture {
  id: string;
  round: number;
  date: string;
  home: string;
  away: string;
  score?: Score;
  /** Saque inicial en ISO, si se conoce */
  kickoff?: string;
  /** Solo mientras se juega: `score` queda vacío hasta el final */
  live?: { score: Score; minute: string };
  /** Identificador en la fuente del directo */
  espn?: string;
  /** Clave en el servidor, fuera de LaLiga (en LaLiga son los dos equipos) */
  key?: string;
  /** La hora de `kickoff` es provisional: se cierra con ella, pero no se enseña */
  tbc?: boolean;
}

/** Momento en que empieza (y se cierran los pronósticos). Sin hora: mediodía. */
export const kickoffOf = (f: Pick<Fixture, 'date' | 'kickoff'>) => new Date(f.kickoff ?? `${f.date}T12:00:00`);

/** openfootball/football.json: datos de dominio público (CC0). */
export const URL_CALENDAR = 'https://raw.githubusercontent.com/openfootball/football.json/master/2026-27/es.1.json';

interface RawMatch {
  round?: string;
  date?: string;
  team1?: string;
  team2?: string;
  score?: { ft?: [number, number] };
}

export function parseCalendar(data: unknown): Fixture[] {
  const matches = (data as { matches?: RawMatch[] })?.matches;
  if (!Array.isArray(matches)) return [];
  const out: Fixture[] = [];
  for (const m of matches) {
    const round = Number(/\d+/.exec(m.round ?? '')?.[0]);
    const home = teamBySource(m.team1 ?? '');
    const away = teamBySource(m.team2 ?? '');
    if (!round || !m.date || !home || !away) continue;
    out.push({
      id: `${round}-${home.id}-${away.id}`,
      round,
      date: m.date,
      home: home.id,
      away: away.id,
      score: m.score?.ft,
    });
  }
  return out;
}

/**
 * Jornada que se está jugando o la siguiente. Se mira la fecha en que se juega el
 * grueso de la jornada: un partido aplazado no la deja abierta durante meses.
 */
export function currentRound(fixtures: Fixture[], today: Date): number {
  const limit = new Date(today.getTime() - 86_400_000).toISOString().slice(0, 10);
  const dates = new Map<number, string[]>();
  for (const f of fixtures) dates.set(f.round, [...(dates.get(f.round) ?? []), f.date]);
  const rounds = [...dates.keys()].sort((a, b) => a - b);
  const main = (round: number) => {
    const sorted = dates.get(round)!.sort();
    return sorted[Math.floor((sorted.length - 1) * 0.75)];
  };
  return rounds.find((r) => main(r) >= limit) ?? rounds.at(-1) ?? 1;
}
