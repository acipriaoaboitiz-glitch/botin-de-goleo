/*
 * Lectores del texto de Wikipedia (wikitext). Funciones puras: reciben texto
 * y devuelven datos. Si Wikipedia cambia un formato, se arregla aquí.
 */
import type { Role } from '../formations';
import { teamIdByName } from '../teams';

export type Score = [number, number];

const stripNoise = (text: string) =>
  text.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '');

/** Cuerpos de las plantillas cuyo nombre cumple el patrón, respetando anidados. */
export function templates(text: string, name: RegExp): string[] {
  const out: string[] = [];
  const open = /\{\{\s*([^|{}\n]+?)\s*(?=\||\}\})/g;
  for (let m = open.exec(text); m; m = open.exec(text)) {
    if (!name.test(m[1])) continue;
    let depth = 0;
    for (let i = m.index; i < text.length - 1; i++) {
      const pair = text[i] + text[i + 1];
      if (pair === '{{') {
        depth++;
        i++;
      } else if (pair === '}}') {
        depth--;
        i++;
        if (depth === 0) {
          out.push(text.slice(m.index + 2, i - 1));
          break;
        }
      }
    }
  }
  return out;
}

/** Divide por "|" sin romper enlaces ni plantillas. */
export function splitPipes(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < body.length; i++) {
    const pair = body[i] + (body[i + 1] ?? '');
    if (pair === '{{' || pair === '[[') {
      depth++;
      current += pair;
      i++;
    } else if (pair === '}}' || pair === ']]') {
      depth--;
      current += pair;
      i++;
    } else if (body[i] === '|' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += body[i];
    }
  }
  parts.push(current);
  return parts;
}

function params(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of splitPipes(body).slice(1)) {
    const m = /^\s*([\w ]+?)\s*=([\s\S]*)$/.exec(part);
    if (m) out[m[1].toLowerCase()] = m[2].trim();
  }
  return out;
}

export interface Link {
  title: string;
  label: string;
}

export function firstLink(value: string): Link | undefined {
  const m = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/.exec(value);
  if (!m) return undefined;
  const title = m[1].trim();
  return { title, label: (m[2] || title).replace(/\s*\([^)]*\)$/, '').trim() };
}

/** Texto visible: sin plantillas, con los enlaces convertidos en su etiqueta. */
export function plain(value: string): string {
  // {{nobreak|X}} y similares solo envuelven texto: se conserva X
  let text = stripNoise(value).replace(/\{\{\s*(?:nobreak|nowrap)\s*\|((?:\[\[[^\]]*\]\]|[^{}])*)\}\}/gi, '$1');
  for (let i = 0; i < 4; i++) text = text.replace(/\{\{[^{}]*\}\}/g, '');
  return text
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/'{2,}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const teamOf = (value: string): string | undefined => {
  const link = firstLink(value);
  return teamIdByName(plain(value)) ?? (link && teamIdByName(link.title));
};

/* ---------------------------------------------------------------- Resultados */

/** Matriz de resultados de la plantilla de la clasificación. Clave: "local-visitante". */
export function parseResults(wikitext: string): { results: Record<string, Score>; updated?: string } {
  const results: Record<string, Score> = {};
  const text = stripNoise(wikitext);
  for (const m of text.matchAll(/^\s*\|\s*match_([A-Z]{3})_([A-Z]{3})\s*=(.*)$/gm)) {
    const score = /(\d+)\s*[–-]\s*(\d+)/.exec(m[3]);
    if (score) results[`${m[1].toLowerCase()}-${m[2].toLowerCase()}`] = [Number(score[1]), Number(score[2])];
  }
  return { results, updated: /\|\s*update\s*=\s*([^\n|}]+)/.exec(text)?.[1].trim() };
}

/* ---------------------------------------------------------------- Plantillas de jugadores */

export interface SquadEntry {
  id: string;
  name: string;
  /** Artículo del jugador, si lo tiene */
  title?: string;
  no?: number;
  role: Role;
  nat: string;
}

const ROLES: Record<string, Role> = { GK: 'POR', DF: 'DEF', MF: 'MED', FW: 'DEL' };

export function parseSquad(wikitext: string): SquadEntry[] {
  const text = stripNoise(wikitext);
  const start = text.search(/\{\{\s*(fs|football squad) start/i);
  if (start < 0) return [];
  const rest = text.slice(start);
  const end = rest.search(/^==/m);
  const section = end < 0 ? rest : rest.slice(0, end);

  const out: SquadEntry[] = [];
  for (const body of templates(section, /^(fs|football squad) player$/i)) {
    const p = params(body);
    const role = ROLES[(p.pos ?? '').toUpperCase()];
    // Los cedidos a otro club no cuentan
    if (!role || !p.name || /^\s*(on loan )?(at|to) \[\[/i.test(p.other ?? '')) continue;
    const link = firstLink(p.name);
    const name = link?.label ?? plain(p.name);
    const id = link?.title ?? name;
    if (!name || out.some((x) => x.id === id)) continue;
    const no = Number(p.no);
    out.push({ id, name, title: link?.title, no: no > 0 ? no : undefined, role, nat: (p.nat ?? '').toUpperCase() });
  }
  return out;
}

/* ---------------------------------------------------------------- Ficha del club */

export interface KitSpec {
  /** Sufijo de los archivos de patrón: mangas y cuerpo */
  la: string;
  b: string;
  ra: string;
  leftarm: string;
  body: string;
  rightarm: string;
}

export interface ClubInfo {
  crestFile?: string;
  stadium?: string;
  coach?: string;
  season?: string;
  home?: KitSpec;
  away?: KitSpec;
}

export function parseClub(wikitext: string): ClubInfo {
  const text = stripNoise(wikitext);
  const field = (name: string) =>
    new RegExp(`^[ \\t]*\\|[ \\t]*${name}[ \\t]*=[ \\t]*(.*)$`, 'mi').exec(text)?.[1].trim() ?? '';
  const hex = (value: string) => (/^#?([0-9a-f]{6})/i.exec(value)?.[1] ? `#${/([0-9a-f]{6})/i.exec(value)![1]}` : '');

  const kit = (n: 1 | 2): KitSpec | undefined => {
    const spec: KitSpec = {
      la: field(`pattern_la${n}`),
      b: field(`pattern_b${n}`),
      ra: field(`pattern_ra${n}`),
      leftarm: hex(field(`leftarm${n}`)),
      body: hex(field(`body${n}`)),
      rightarm: hex(field(`rightarm${n}`)),
    };
    return spec.b || spec.body ? spec : undefined;
  };

  const image = /^[ \t]*\|[ \t]*image[ \t]*=[ \t]*(?:\[\[)?(?:File:)?([^\n|<}\]]+\.(?:svg|png))/mi.exec(text)?.[1];

  return {
    crestFile: image?.trim(),
    stadium: plain(field('stadium')) || plain(field('ground')) || undefined,
    coach: plain(field('manager')) || undefined,
    season: field('current').replace(/\[\[|\]\]/g, '').split('|')[0].trim() || undefined,
    home: kit(1),
    away: kit(2),
  };
}

/* ---------------------------------------------------------------- Partidos con goles y tarjetas */

export interface PlayerEvent {
  title?: string;
  label: string;
  /** Club del jugador */
  team: string;
  goals: number;
  ownGoals: number;
  yellow: number;
  red: number;
}

export interface MatchDetail {
  home: string;
  away: string;
  round?: number;
  date?: string;
  /** Instante del saque inicial en ISO, si se conoce la hora */
  kickoff?: string;
  score?: Score;
  events: PlayerEvent[];
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

export function parseDate(value: string): string | undefined {
  const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const tpl = /\{\{\s*start date[^|}]*\|(\d{4})\|(\d{1,2})\|(\d{1,2})/i.exec(value);
  if (tpl) return iso(+tpl[1], +tpl[2], +tpl[3]);
  const long = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(value);
  const month = long ? MONTHS.indexOf(long[2].toLowerCase()) + 1 : 0;
  return long && month ? iso(+long[3], month, +long[1]) : undefined;
}

function parseKickoff(date: string, time: string): string | undefined {
  // Los enlaces de zona horaria ("UTC+01:00") no son la hora del partido
  const clock = /(\d{1,2}):(\d{2})/.exec(time.replace(/\[\[[^\]]*\]\]/g, ''));
  if (!clock) return undefined;
  const offset = /UTC\s*\+\s*0?(\d)/i.exec(time)?.[1] ?? /\{\{\s*UTZ\s*\|[^|}]*\|\s*(\d)/i.exec(time)?.[1] ?? (/CEST/.test(time) ? '2' : '1');
  const at = new Date(`${date}T${clock[1].padStart(2, '0')}:${clock[2]}:00+0${offset}:00`);
  return Number.isNaN(at.getTime()) ? undefined : at.toISOString();
}

/** Cuenta los goles de una plantilla {{goal|minuto|nota|minuto|nota...}}. */
function countGoals(line: string): { goals: number; ownGoals: number } {
  let goals = 0;
  let ownGoals = 0;
  for (const body of templates(line, /^goal$/i)) {
    const args = splitPipes(body).slice(1);
    for (let i = 0; i < args.length; i += 2) {
      if (!/\d/.test(args[i])) continue;
      if (/o\.?g/i.test(args[i + 1] ?? '')) ownGoals++;
      else goals++;
    }
  }
  return { goals, ownGoals };
}

function parseEvents(value: string, side: string, rival: string): PlayerEvent[] {
  const out: PlayerEvent[] = [];
  for (const raw of value.split(/\n|<br\s*\/?>/i)) {
    const line = raw.replace(/^\s*\*+/, '').trim();
    if (!line) continue;
    const head = line.split('{{')[0];
    const link = firstLink(head);
    const label = link?.label ?? plain(head);
    if (!label) continue;
    const { goals, ownGoals } = countGoals(line);
    const red = /\{\{\s*(sent ?off|red ?card|red|sub ?off ?red)\b/i.test(line) ? 1 : 0;
    const yellow = !red && /\{\{\s*(yel|yellow ?card)\b/i.test(line) ? 1 : 0;
    const base = { title: link?.title, label, yellow: 0, red: 0 };
    // El gol en propia puerta aparece bajo el equipo beneficiado
    if (ownGoals) out.push({ ...base, team: rival, goals: 0, ownGoals });
    if (goals || yellow || red) out.push({ ...base, team: side, goals, ownGoals: 0, yellow, red });
  }
  return out;
}

/** Sección "La Liga" de la página de temporada de un club (excluye copas y amistosos). */
export function ligaSection(wikitext: string): string {
  const heading = /^(={2,4})[ \t]*(?:\[\[[^\]|]*\|)?(?:2026[–-]27[ \t]+)?La ?Liga(?:[ \t]+EA[ \t]+Sports)?(?:\]\])?[ \t]*\1[ \t]*$/mi.exec(wikitext);
  if (!heading) return '';
  const rest = wikitext.slice(heading.index + heading[0].length);
  const next = new RegExp(`^={2,${heading[1].length}}[^=]`, 'm').exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

export function parseMatches(seasonWikitext: string): MatchDetail[] {
  const section = stripNoise(ligaSection(seasonWikitext));
  const out: MatchDetail[] = [];
  for (const body of templates(section, /^foot ?ball ?box([ _]?collapsible)?$/i)) {
    const p = params(body);
    const home = teamOf(p.team1 ?? '');
    const away = teamOf(p.team2 ?? '');
    if (!home || !away) continue;
    const date = parseDate(p.date ?? '');
    const score = /(\d+)\s*[–-]\s*(\d+)/.exec(plain(p.score ?? ''));
    const round = Number(/\d+/.exec(plain(p.round ?? ''))?.[0]);
    out.push({
      home,
      away,
      round: round || undefined,
      date,
      kickoff: date ? parseKickoff(date, p.time ?? '') : undefined,
      score: score ? [Number(score[1]), Number(score[2])] : undefined,
      events: score ? [...parseEvents(p.goals1 ?? '', home, away), ...parseEvents(p.goals2 ?? '', away, home)] : [],
    });
  }
  return out;
}

/* ---------------------------------------------------------------- Goleadores */

export interface Scorer {
  title: string;
  name: string;
  team: string;
  goals: number;
}

export function parseScorers(leagueWikitext: string): Scorer[] {
  const text = stripNoise(leagueWikitext);
  const start = text.search(/^===+[ \t]*Top ?goalscorers[ \t]*===+/mi);
  if (start < 0) return [];
  const table = text.slice(start, text.indexOf('\n|}', start));

  const out: Scorer[] = [];
  let last = 0;
  for (const row of table.split(/\n\|-/).slice(1)) {
    const cells = row
      .split(/\n[|!]|\|\|/)
      .map((c) => splitPipes(c.replace(/^\|/, '')).at(-1)!.trim())
      .filter(Boolean);
    const at = cells.findIndex((c) => firstLink(c) && !teamOf(c));
    if (at < 0) continue;
    const link = firstLink(cells[at])!;
    const team = teamOf(cells[at + 1] ?? '');
    const number = cells.slice(at + 2).find((c) => /^\d+$/.test(c));
    if (number) last = Number(number);
    if (team && last) out.push({ title: link.title, name: link.label, team, goals: last });
  }
  return out;
}
