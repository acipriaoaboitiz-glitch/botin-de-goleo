/*
 * La promo Goleadores: los cuatro que más goles llevaban en la liga de cada país, entre los que
 * tienen foto comprobada (cinco en Turquía, por empate), con la media de su carta de siempre. Foto
 * de las plantillas de la app: LaLiga el 5 de diciembre de 2026, las demás el 29 de noviembre.
 * A igualdad de goles, quien jugó menos partidos. No es una lista oficial de nadie.
 */
import { withListPromo } from '../logic/promo';
import type { GamePlayer } from './pools';

export const GOLEADORES: Record<string, number> = {
  // LaLiga
  '231050': 89, // Raphinha, 19 goles
  '231388': 91, // Kylian Mbappé, 14
  '390389': 75, // Yassir Zabiri, 12
  '362150': 89, // Lamine Yamal, 12
  // Premier
  '253989': 90, // Erling Haaland, 9
  '235662': 88, // Alexander Isak, 7
  '102368': 76, // Evanilson, 6
  '308524': 79, // Nicolas Jackson, 6
  // Serie A
  '259481': 80, // Donyell Malen, 12
  '319265': 72, // Antonio Raimondo, 8
  '217331': 86, // Marcus Thuram, 8
  '258158': 76, // Nikola Krstovic, 7
  // Bundesliga
  '170257': 75, // Niclas Füllkrug, 11
  '212330': 82, // Patrik Schick, 9
  '146804': 73, // Michael Gregoritsch, 7
  '234376': 75, // Phillip Tietz, 7
  // Ligue 1
  '271137': 73, // Lassine Sinayoko, 9
  '311118': 73, // Elye Wahi, 9
  '259743': 80, // Amine Gouiri, 8
  '323850': 70, // Esteban Lepaul, 7
  // Turquía
  '356402': 72, // Gift Orban, 12
  '235677': 82, // Dusan Vlahovic, 11
  '228296': 87, // Victor Osimhen, 9
  '173896': 91, // Mohamed Salah, 9
  '216937': 71, // Eldor Shomurodov, 9
  // Arabia
  '180639': 82, // Ivan Toney, 16
  '242736': 80, // Youssef En-Nesyri, 8
  '22774': 85, // Cristiano Ronaldo, 8
  '198825': 84, // Ollie Watkins, 7
};

export const withGoleadores = (players: GamePlayer[]) => withListPromo(players, 'goleadores', GOLEADORES);
