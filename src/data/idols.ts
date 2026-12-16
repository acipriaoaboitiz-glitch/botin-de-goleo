/*
 * Los «ídolos» del draft: muy grandes, de antes y de ahora (93 a 99). Los retirados
 * salen de idols.json (datos de la Wikipedia, `npm run idolos`); los que siguen jugando cambian su
 * carta de siempre por la de ídolo, así nadie sale dos veces. Las medias van puestas a mano.
 */
import { normalize } from '../lib/core';
import { isLegend, type GamePlayer } from './pools';
import { teamById } from './teams';

/** Entre 90 y 95: por debajo de las leyendas (que van de 95 a 99) */
export const IDOL_MIN = 90;
export const IDOL_MAX = 95;

/** Los retirados, por su identificador en idols.json */
export const PAST: Record<string, number> = {
  sneijder: 94, ballack: 94,
  redondo: 93, juninho: 93, butragueno: 93, zola: 93, makelele: 93, fabregas: 93, dimaria: 93, tevez: 93,
  larsson: 92, trezeguet: 92, kluivert: 92, suker: 92, deco: 92, adriano: 92, vieri: 92, stam: 92, pires: 92, gascoigne: 92,
  cazorla: 91, godin: 91, morientes: 91, lucio: 91, gattuso: 91, inzaghi: 91, valderrama: 91, vialli: 91, voller: 91, marquez: 91,
  mendieta: 90, valeron: 90, overmars: 90, berbatov: 90, ayala: 90, ginola: 90, kohler: 90, abedipele: 90, zamorano: 90, chilavert: 90,
  mandzukic: 90, forlan: 90, okocha: 90, park: 90, aimar: 90, guti: 90, joaquin: 90, litmanen: 90, veron: 90, makaay: 90, kanoute: 90,
  toni: 90, dinatale: 90, ljungberg: 90, kanu: 90, alowairan: 90, saviola: 90, cambiasso: 90, milito: 90, senna: 90,
};

/** Leyendas de los demás juegos que en el draft se quedan en ídolo: no salen entre los iconos del juego de referencia */
export const DEMOTED: Record<string, number> = { ozil: 93 };

/** Los que siguen jugando, por su nombre en las plantillas */
export const NOW: Record<string, number> = {
  'Luka Modrić': 95, 'Kevin De Bruyne': 94, 'Manuel Neuer': 94,
  "N'Golo Kanté": 91, 'David de Gea': 91, 'Iago Aspas': 90, 'Koke': 90, 'Sadio Mané': 90, 'Isco': 90, 'Paulo Dybala': 90,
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
