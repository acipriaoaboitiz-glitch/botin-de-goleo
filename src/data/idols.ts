/*
 * Los «ídolos» del draft: muy grandes, de antes y de ahora, sin llegar a leyenda. Los retirados
 * salen de idols.json (datos de la Wikipedia, `npm run idolos`); los que siguen jugando cambian su
 * carta de siempre por la de ídolo, así nadie sale dos veces. Las medias van puestas a mano.
 */
import { normalize } from '../lib/core';
import { isLegend, type GamePlayer } from './pools';
import { teamById } from './teams';

/** Ni por debajo ni por encima: las leyendas empiezan en 95 */
export const IDOL_MIN = 88;
export const IDOL_MAX = 93;

/** Los retirados, por su identificador en idols.json */
export const PAST: Record<string, number> = {
  nedved: 92, batistuta: 92,
  riquelme: 91,
  busquets: 90, sneijder: 90, alves: 90, ballack: 90, terry: 90, zola: 90,
  fabregas: 89, pique: 89, tevez: 89, trezeguet: 89, makelele: 89, cazorla: 89, godin: 89, morientes: 89,
  ginola: 89, kohler: 89, abedipele: 89, vialli: 89, voller: 89, larsson: 89, kluivert: 89, suker: 89,
  forlan: 88, okocha: 88, park: 88, aimar: 88, guti: 88, joaquin: 88, litmanen: 88, veron: 88,
};

/** Leyendas de los demás juegos que en el draft se quedan en ídolo: no salen entre los iconos del juego de referencia */
export const DEMOTED: Record<string, number> = { robben: 91, villa: 91, seedorf: 90, ozil: 89 };

/** Los que siguen jugando, por su nombre en las plantillas */
export const NOW: Record<string, number> = {
  'Luka Modrić': 91, 'Kevin De Bruyne': 90, 'Manuel Neuer': 89,
  "N'Golo Kanté": 88, 'Iago Aspas': 88, 'Koke': 88, 'Sadio Mané': 88, 'Isco': 88, 'David de Gea': 88, 'Paulo Dybala': 88,
};

const BY_NAME = new Map(Object.entries(NOW).map(([name, rating]) => [normalize(name), rating]));

/** Clubes que en las plantillas de fuera se llaman de otra manera */
const ALIAS: Record<string, string> = { 'manchester city': 'man city', 'manchester united': 'man utd', 'inter milan': 'internazionale', 'bayer leverkusen': 'leverkusen' };

const clubKey = (name: string) => {
  const key = normalize(name).replace(/\b(ac|afc|fc|cf)\b/g, ' ').replace(/\s+/g, ' ').trim();
  return ALIAS[key] ?? key;
};

/** El club donde más jugó cada ídolo retirado, con el identificador de las plantillas si hoy sigue en ellas: así enlaza en la química. */
export function atHome(players: GamePlayer[], squads: GamePlayer[]): GamePlayer[] {
  // Los clubes sueltos de las leyendas no cuentan: taparían al de la plantilla
  const teams = new Set(squads.flatMap((p) => (p.team.startsWith('club:') ? [] : [p.team])));
  const known = new Map([...teams].map((id) => [clubKey(teamById(id).name), id]));
  return players.map((p) => {
    const retired = p.id.startsWith('ido:') || (isLegend(p.id) && !!p.idol);
    const team = retired && p.team.startsWith('club:') ? known.get(clubKey(teamById(p.team).name)) : undefined;
    return team ? { ...p, team } : p;
  });
}

/** Las plantillas de siempre con los ídolos: los de ahora y las leyendas que bajan, marcados; los retirados, añadidos. */
export function withIdols(players: GamePlayer[], past: GamePlayer[]): GamePlayer[] {
  return [
    ...players.map((p) => {
      const rating = isLegend(p.id) ? DEMOTED[p.id.slice(4)] : BY_NAME.get(normalize(p.name));
      return rating ? { ...p, idol: rating } : p;
    }),
    ...past.flatMap((p) => {
      const rating = PAST[p.id.slice(4)];
      return rating ? [{ ...p, idol: rating }] : [];
    }),
  ];
}
