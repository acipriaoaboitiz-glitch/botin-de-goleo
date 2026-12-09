/*
 * La promo Halloween: los que dan miedo al rival, elegidos a mano entre los que tienen foto
 * comprobada, de todas las ligas, con la media de su carta de siempre el 9 de diciembre de 2026.
 * No es una lista oficial de nadie.
 */
import { withListPromo } from '../logic/promo';
import type { GamePlayer } from './pools';

export const HALLOWEEN: Record<string, number> = {
  // LaLiga
  '134283': 89, // Thibaut Courtois
  '149622': 88, // Jan Oblak
  '169438': 87, // Antonio Rüdiger
  '235818': 88, // Federico Valverde
  '265919': 85, // Aurélien Tchouaméni
  '252107': 89, // Vinícius Júnior
  '277206': 87, // Julián Álvarez
  '323838': 81, // Giuliano Simeone
  '312146': 85, // Nico Williams
  '229018': 85, // Mikel Oyarzabal
  '256587': 82, // Takefusa Kubo
  '354334': 83, // Fermín López
  // Premier
  '238262': 87, // Declan Rice
  '203669': 88, // Martin Ødegaard
  '236322': 88, // Gabriel Magalhães
  '299910': 86, // Josko Gvardiol
  '158626': 86, // Emiliano Martínez
  '149981': 84, // Granit Xhaka
  // Serie A
  '249280': 87, // Alessandro Bastoni
  '189026': 87, // Mike Maignan
  '225607': 84, // Christian Pulisic
  // Bundesliga
  '190161': 89, // Joshua Kimmich
  '286831': 88, // Michael Olise
  '186381': 86, // Serhou Guirassy
  // Ligue 1
  '274745': 88, // Khvicha Kvaratskhelia
  '159047': 87, // Marquinhos
  // Turquía
  '258917': 85, // Rafael Leão
  '276221': 83, // Mason Greenwood
};

export const withHalloween = (players: GamePlayer[]) => withListPromo(players, 'halloween', HALLOWEEN);
