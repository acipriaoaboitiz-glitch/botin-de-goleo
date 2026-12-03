/*
 * Precios reales de LaLiga Fantasy para los jugadores de LaLiga.
 *
 * La API de LaLiga Fantasy no usa los identificadores de ESPN, así que se emparejan por nombre:
 * primero se averigua qué club suyo es cada club nuestro (el que más jugadores comparte) y,
 * dentro de cada club, cada jugador con el nombre que mejor le encaje.
 */

export interface OurPlayer {
  id: string;
  team: string;
  name: string;
}

export interface FantasyPlayer {
  /** Nombre corto, el que se ve en el juego ("Mbappé") */
  nickname?: string;
  /** Nombre completo ("Kylian Mbappé Lottin") */
  name?: string;
  team?: { id?: string | number; name?: string } | null;
  /** La API de 2026-27 manda solo el identificador del club */
  teamId?: string | number;
  marketValue?: number | string | null;
  /** 5 es el entrenador */
  positionId?: number | string;
}

/** La lista pública de jugadores de la temporada 2026-27 (competición 1: LaLiga) */
export const LALIGA_FANTASY_PLAYERS = 'https://fantasy-api.llt-services.com/api/v1/competition/1/players?x-lang=es';

const norm = (s = '') =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const words = (s?: string) => norm(s).split(' ').filter((w) => w.length > 1);
const within = (a: string[], b: string[]) => a.length > 0 && a.every((w) => b.includes(w));

/** Cuánto se parecen dos nombres: 3 igual, 2 uno contiene al otro, 1 mismo apellido final, 0 nada. */
export function nameScore(ours: string, theirs: FantasyPlayer): number {
  const o = norm(ours);
  const nick = norm(theirs.nickname);
  const full = norm(theirs.name);
  if (o && (o === nick || o === full)) return 3;
  const ow = words(ours);
  const nw = words(theirs.nickname);
  const fw = words(theirs.name);
  if (within(nw, ow) || within(ow, fw) || within(ow, nw)) return 2;
  // Los apodos recortados («Vini Jr.», «Ez Abde»): cada trozo empieza una palabra nuestra y alguno es largo
  const short = nw.map((w) => (w === 'jr' ? 'junior' : w));
  if (short.length > 1 && short.some((w) => w.length >= 4) && short.every((w) => ow.some((x) => x.startsWith(w)))) return 2;
  const last = ow.at(-1);
  if (last && last.length > 2 && (nw.at(-1) === last || fw.at(-1) === last)) return 1;
  return 0;
}

const valueOf = (p: FantasyPlayer) => {
  const v = Number(p.marketValue);
  return Number.isFinite(v) && v > 0 ? Math.round(v) : undefined;
};

/** El precio de LaLiga Fantasy de cada jugador nuestro que se haya podido emparejar. */
export function matchPrices(ours: OurPlayer[], theirs: FantasyPlayer[]): { id: string; value: number }[] {
  const clubOf = (p: FantasyPlayer) => p.team?.id ?? p.teamId;
  const listed = theirs.filter((p) => valueOf(p) && String(p.positionId ?? '') !== '5' && clubOf(p) != null);
  const theirTeams = new Map<string, FantasyPlayer[]>();
  for (const p of listed) {
    const key = String(clubOf(p));
    theirTeams.set(key, [...(theirTeams.get(key) ?? []), p]);
  }
  const ourTeams = new Map<string, OurPlayer[]>();
  for (const p of ours) ourTeams.set(p.team, [...(ourTeams.get(p.team) ?? []), p]);

  // Qué club suyo es cada uno nuestro: el que comparte más nombres claros
  const pairs: { ours: string; theirs: string; shared: number }[] = [];
  for (const [team, squad] of ourTeams) {
    for (const [key, list] of theirTeams) {
      const shared = squad.filter((p) => list.some((f) => nameScore(p.name, f) >= 2)).length;
      if (shared >= 3) pairs.push({ ours: team, theirs: key, shared });
    }
  }
  pairs.sort((a, b) => b.shared - a.shared);
  const usedOurs = new Set<string>();
  const usedTheirs = new Set<string>();
  const out: { id: string; value: number }[] = [];
  for (const pair of pairs) {
    if (usedOurs.has(pair.ours) || usedTheirs.has(pair.theirs)) continue;
    usedOurs.add(pair.ours);
    usedTheirs.add(pair.theirs);
    // Dentro del club, primero los emparejamientos más seguros
    const options = ourTeams.get(pair.ours)!.flatMap((p) =>
      theirTeams.get(pair.theirs)!.map((f, i) => ({ p, i, f, score: nameScore(p.name, f) })),
    ).filter((x) => x.score > 0);
    options.sort((a, b) => b.score - a.score);
    const takenOurs = new Set<string>();
    const takenTheirs = new Set<number>();
    for (const o of options) {
      if (takenOurs.has(o.p.id) || takenTheirs.has(o.i)) continue;
      // Un apellido suelto solo vale si no hay otro igual en el club
      if (o.score === 1 && options.filter((x) => x.p.id === o.p.id && x.score === 1).length > 1) continue;
      takenOurs.add(o.p.id);
      takenTheirs.add(o.i);
      out.push({ id: o.p.id, value: valueOf(o.f)! });
    }
  }
  return out;
}
