/* Junta lo leído de Wikipedia con el calendario: plantillas, partidos y clasificación. */
import { normalize } from '../../lib/core';
import { kickoffOf, type Fixture } from '../fixtures';
import { TEAMS } from '../teams';
import { imageUrls, pageTexts } from './api';
import type { LiveMatch } from './espn';
import {
  parseClub, parseMatches, parseResults, parseScorers, parseSquad,
  type MatchDetail, type PlayerEvent, type Score, type Scorer, type SquadEntry,
} from './parse';

export type { PlayerEvent, Scorer };

export interface Player extends SquadEntry {
  team: string;
}

export interface Kit {
  left: string;
  body: string;
  right: string;
  /** Imágenes del dibujo de cada pieza, si existen */
  la?: string;
  b?: string;
  ra?: string;
}

export interface Club {
  crest?: string;
  stadium?: string;
  coach?: string;
  kit?: Kit;
  awayKit?: Kit;
  squad: Player[];
}

export type Clubs = Record<string, Club>;

export interface MatchInfo {
  date?: string;
  kickoff?: string;
  score?: Score;
  events: PlayerEvent[];
}

export interface Season {
  /** Clave "local-visitante" */
  results: Record<string, Score>;
  matches: Record<string, MatchInfo>;
  scorers: Scorer[];
  updated?: string;
}

const SEASON = '2026–27';

export async function loadClubs(): Promise<Clubs> {
  const texts = await pageTexts(TEAMS.map((t) => t.wiki));
  const parsed = TEAMS.map((team) => {
    const text = texts[team.wiki] ?? '';
    return { team, info: parseClub(text), squad: parseSquad(text) };
  });
  if (parsed.filter((p) => p.squad.length >= 11).length < 15) throw new Error('No se pudieron leer las plantillas');

  const kitFiles = (info: (typeof parsed)[number]['info'], side: 'home' | 'away' = 'home') => {
    const k = info[side];
    return {
      la: k?.la ? `Kit left arm${k.la}.png` : undefined,
      b: k?.b ? `Kit body${k.b}.png` : undefined,
      ra: k?.ra ? `Kit right arm${k.ra}.png` : undefined,
    };
  };
  const crests = await imageUrls(parsed.flatMap((p) => p.info.crestFile ?? []), 128);
  const pieces = await imageUrls(parsed.flatMap((p) => [...Object.values(kitFiles(p.info)), ...Object.values(kitFiles(p.info, 'away'))].filter((f): f is string => !!f)));

  const taken = new Set<string>();
  const clubs: Clubs = {};
  for (const { team, info, squad } of parsed) {
    const drawn = (side: 'home' | 'away'): Kit | undefined => {
      const files = kitFiles(info, side);
      const kit = info[side];
      return kit && {
        left: kit.leftarm || team.colors[0],
        body: kit.body || team.colors[0],
        right: kit.rightarm || team.colors[0],
        la: files.la && pieces[files.la],
        b: files.b && pieces[files.b],
        ra: files.ra && pieces[files.ra],
      };
    };
    clubs[team.id] = {
      crest: info.crestFile ? crests[info.crestFile] : undefined,
      stadium: info.stadium,
      coach: info.coach,
      kit: drawn('home'),
      awayKit: drawn('away'),
      squad: squad.filter((p) => !taken.has(p.id) && taken.add(p.id)).map((p) => ({ ...p, team: team.id })),
    };
  }
  return clubs;
}

/** Cada partido sale en la página de los dos clubes: por equipo se usa la que más detalle trae. */
export function mergeMatches(all: MatchDetail[]): Record<string, MatchInfo> {
  const weight = (events: PlayerEvent[]) => events.reduce((a, e) => a + e.goals + e.ownGoals + e.yellow + e.red, 0);
  const groups = new Map<string, MatchDetail[]>();
  for (const m of all) {
    const key = `${m.home}-${m.away}`;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }

  const out: Record<string, MatchInfo> = {};
  for (const [key, versions] of groups) {
    const events = [versions[0].home, versions[0].away].flatMap((team) =>
      versions
        .map((v) => v.events.filter((e) => e.team === team))
        .reduce((best, list) => (weight(list) > weight(best) ? list : best), []),
    );
    // Fecha y hora salen de la misma página; la que tiene hora confirmada manda
    const when = versions.find((v) => v.kickoff) ?? versions.find((v) => v.date);
    out[key] = {
      date: when?.date,
      kickoff: when?.kickoff,
      score: versions.find((v) => v.score)?.score,
      events,
    };
  }
  return out;
}

export async function loadSeason(): Promise<Season> {
  const table = `Template:${SEASON} La Liga table`;
  const league = `${SEASON} La Liga`;
  const clubPages = TEAMS.map((t) => `${SEASON} ${t.wiki} season`);
  const texts = await pageTexts([table, league, ...clubPages]);

  const { results, updated } = parseResults(texts[table] ?? '');
  if (!Object.keys(results).length) throw new Error('No se pudieron leer los resultados');

  return {
    results,
    updated,
    matches: mergeMatches(clubPages.flatMap((title) => parseMatches(texts[title] ?? ''))),
    scorers: parseScorers(texts[league] ?? ''),
  };
}

/** Pone al calendario las fechas, horas y resultados oficiales. */
export function applySeason(fixtures: Fixture[], season: Season | undefined, now = new Date()): Fixture[] {
  if (!season) return fixtures;
  return fixtures.map((f) => {
    const key = `${f.home}-${f.away}`;
    const info = season.matches[key];
    const merged: Fixture = {
      ...f,
      date: info?.date ?? f.date,
      kickoff: info?.kickoff,
      score: season.results[key] ?? info?.score ?? f.score,
    };
    // Ya hay resultado pero la hora aún no ha llegado: la fecha de la fuente está mal
    if (merged.score && merged.kickoff && kickoffOf(merged) > now) delete merged.kickoff;
    return merged;
  });
}

const localDay = (iso: string) => new Date(iso).toLocaleDateString('sv-SE');

/** Horario oficial, marcador en juego y resultado final según el directo. */
export function applyLive(fixtures: Fixture[], matches: Record<string, LiveMatch>, now = new Date()): Fixture[] {
  return fixtures.map((f) => {
    const m = matches[`${f.home}-${f.away}`];
    if (!m) return f;
    const base: Fixture = { ...f, kickoff: m.kickoff, date: localDay(m.kickoff), espn: m.id };
    if (m.state === 'in' && m.score) return { ...base, score: undefined, live: { score: m.score, minute: m.minute } };
    if (m.completed) return { ...base, score: m.score };
    // Sin empezar no puede haber resultado
    if (m.state === 'pre' && new Date(m.kickoff) > now) return { ...base, score: undefined };
    return base;
  });
}

/** El de la plantilla con ese nombre, solo si no hay duda: entero, contenido o apellido único. */
export function matchByName<T extends { name: string }>(squad: T[], name: string): T | undefined {
  const wanted = normalize(name);
  const only = (list: T[]) => (list.length === 1 ? list[0] : undefined);
  return (
    only(squad.filter((x) => normalize(x.name) === wanted)) ??
    only(squad.filter((x) => ` ${normalize(x.name)} `.includes(` ${wanted} `) || ` ${wanted} `.includes(` ${normalize(x.name)} `))) ??
    only(squad.filter((x) => normalize(x.name).split(' ').at(-1) === wanted.split(' ').at(-1)))
  );
}

/** Qué jugador de la plantilla es el que aparece en el acta de un partido. */
export function resolvePlayer(event: PlayerEvent, squad: Player[]): Player | undefined {
  const byTitle = event.title && squad.find((p) => p.title === event.title);
  if (byTitle) return byTitle;
  const label = normalize(event.label);
  const exact = squad.find((p) => normalize(p.name) === label);
  if (exact) return exact;
  const near = squad.filter((p) => ` ${normalize(p.name)} `.includes(` ${label} `));
  return near.length === 1 ? near[0] : undefined;
}

export interface Row {
  id: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  gc: number;
  points: number;
  form: ('G' | 'E' | 'P')[];
}

/** Clasificación: puntos, diferencia de goles y goles a favor. */
export function leagueTable(fixtures: Fixture[]): Row[] {
  const rows = new Map<string, Row>(
    TEAMS.map((t) => [t.id, { id: t.id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, gc: 0, points: 0, form: [] }]),
  );
  for (const f of [...fixtures].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!f.score) continue;
    for (const [id, own, other] of [[f.home, f.score[0], f.score[1]], [f.away, f.score[1], f.score[0]]] as const) {
      const row = rows.get(id);
      if (!row) continue;
      const result = own > other ? 'G' : own === other ? 'E' : 'P';
      row.played++;
      row.gf += own;
      row.gc += other;
      row.won += result === 'G' ? 1 : 0;
      row.drawn += result === 'E' ? 1 : 0;
      row.lost += result === 'P' ? 1 : 0;
      row.points += result === 'G' ? 3 : result === 'E' ? 1 : 0;
      row.form = [...row.form, result].slice(-5) as Row['form'];
    }
  }
  return [...rows.values()].sort((a, b) => b.points - a.points || b.gf - b.gc - (a.gf - a.gc) || b.gf - a.gf);
}
