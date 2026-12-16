/*
 * Los «ídolos» del draft: muy grandes, de antes y de ahora (93 a 99). Los retirados
 * salen de idols.json (datos de la Wikipedia, `npm run idolos`); los que siguen jugando cambian su
 * carta de siempre por la de ídolo, así nadie sale dos veces. Las medias van puestas a mano.
 */
import { normalize } from '../lib/core';
import { isLegend, type GamePlayer } from './pools';
import { teamById } from './teams';

/** Entre 93 y 99, como las leyendas por arriba (que van de 96 a 99) */
export const IDOL_MIN = 93;
export const IDOL_MAX = 99;

/** Los retirados, por su identificador en idols.json */
export const PAST: Record<string, number> = {
  nedved: 98, batistuta: 98,
  riquelme: 97,
  busquets: 96, sneijder: 96, alves: 96, ballack: 96, terry: 96, redondo: 96, juninho: 96,
  fabregas: 95, tevez: 95, trezeguet: 95, makelele: 95, cazorla: 95, godin: 95, morientes: 95, larsson: 95,
  kluivert: 95, suker: 95, deco: 95, adriano: 95, vieri: 95, stam: 95, pires: 95,
  lucio: 94, gattuso: 94, inzaghi: 94, mendieta: 94,
  valeron: 94, overmars: 94, berbatov: 94, marquez: 94, ayala: 94,
  forlan: 93, okocha: 93, park: 93, aimar: 93, guti: 93, joaquin: 93, litmanen: 93, veron: 93, makaay: 93, kanoute: 93,
  mandzukic: 94, dimaria: 95,
  toni: 93, dinatale: 93, ljungberg: 93, kanu: 93, saviola: 93, cambiasso: 93, milito: 93, senna: 93,
};

/** Leyendas de los demás juegos que en el draft se quedan en ídolo: no salen entre los iconos del juego de referencia */
export const DEMOTED: Record<string, number> = {
  ramos: 97, robben: 97, lahm: 96, rooney: 96, aguero: 96, villa: 96,
  ribery: 95, schweinsteiger: 95, yayatoure: 95, vanpersie: 95, torres: 95, davidsilva: 95, pique: 95, marcelo: 95, ozil: 95, bale: 95, hazard: 95,
  essien: 94,
};

/** Los que siguen jugando, por su nombre en las plantillas */
export const NOW: Record<string, number> = {
  'Luka Modrić': 97, 'Kevin De Bruyne': 96, 'Manuel Neuer': 95,
  "N'Golo Kanté": 93, 'Iago Aspas': 93, 'Koke': 93, 'Sadio Mané': 93, 'Isco': 93, 'David de Gea': 93, 'Paulo Dybala': 93,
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
      if (isLegend(p.id)) return [p];
      const rating = PAST[p.id.slice(4)];
      return rating ? [{ ...p, idol: rating }] : [];
    }),
  ];
}
