/*
 * TheSportsDB: retratos recortados (de frente y sin fondo) y camisetas.
 * Sin clave propia usa la pública de pruebas, limitada a unas 30 consultas/minuto.
 */
import { normalize } from '../../lib/core';
import { teamIdByName } from '../teams';

const KEY = import.meta.env?.VITE_THESPORTSDB_KEY || '123';
export const SPORTSDB = `https://www.thesportsdb.com/api/v1/json/${KEY}`;

export interface SportsDbPlayer {
  strPlayer?: string;
  strTeam?: string;
  strSport?: string;
  strCutout?: string | null;
  dateBorn?: string | null;
}

export interface SportsDbTeam {
  idTeam: string;
  strTeam: string;
  strSport?: string;
  strBadge?: string | null;
  strEquipment?: string | null;
}

const words = (name: string) => normalize(name.replace(/\([^)]*\)/g, '')).split(' ').filter(Boolean);

/** Mismo nombre, o uno contenido en el otro ("Joan García" / "Joan García Pons"). */
export function sameName(a: string, b: string): boolean {
  const x = words(a);
  const y = words(b);
  if (!x.length || !y.length) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.every((w) => long.includes(w));
}

/**
 * Retrato del jugador entre los resultados. Solo vale si además juega en su
 * club: es preferible una silueta a la cara de otra persona.
 */
export function pickCutout(results: SportsDbPlayer[], player: { name: string; team: string }): string | undefined {
  return results.find(
    (r) =>
      r.strSport === 'Soccer' &&
      !!r.strCutout &&
      teamIdByName(r.strTeam ?? '') === player.team &&
      sameName(r.strPlayer ?? '', player.name),
  )?.strCutout ?? undefined;
}

/**
 * Retrato de una leyenda o un ídolo retirado: su club de entonces ya no sirve de pista, así que
 * se exigen una palabra del nombre en común y la misma fecha de nacimiento.
 */
export const pickRetired = (results: SportsDbPlayer[], name: string, born: string): string | undefined =>
  results.find(
    (r) => r.strSport === 'Soccer' && !!r.strCutout && r.dateBorn === born && words(r.strPlayer ?? '').some((w) => words(name).includes(w)),
  )?.strCutout ?? undefined;

export const pickTeam = (results: SportsDbTeam[], teamId: string): SportsDbTeam | undefined =>
  results.find((r) => r.strSport === 'Soccer' && teamIdByName(r.strTeam) === teamId);
