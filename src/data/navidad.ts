/*
 * La promo de Navidad: quién tiene carta y con qué media base (la de su carta de siempre el 4 de
 * diciembre de 2026). Por número de ESPN, que por nombre hay varios que se confunden.
 */
import { withPromo } from '../logic/promo';
import type { GamePlayer } from './pools';

export const NAVIDAD: Record<string, number> = {
  // LaLiga
  '362150': 89, // Lamine Yamal
  '252107': 89, // Vinícius Júnior
  '231388': 91, // Kylian Mbappé
  '250465': 89, // Pedri
  '277206': 87, // Julián Álvarez
  '92800': 80, // Iago Aspas
  '143564': 84, // Isco
  '312146': 85, // Nico Williams
  '291616': 83, // Oihan Sancet
  '229018': 85, // Mikel Oyarzabal
  '297373': 84, // Álex Baena
  '354334': 83, // Fermín López
  '192133': 80, // Ayoze Pérez
  '156172': 81, // Gerard Moreno
  '207288': 81, // Ante Budimir
  '256587': 82, // Takefusa Kubo
  '323838': 81, // Giuliano Simeone
  '227714': 80, // Pablo Fornals
  // Premier
  '253989': 90, // Erling Haaland
  '173896': 91, // Mohamed Salah
  '280555': 88, // Bukayo Saka
  '296395': 87, // Cole Palmer
  '271170': 84, // Bryan Mbeumo
  '243396': 82, // Morgan Gibbs-White
  '274278': 81, // Kaoru Mitoma
  '134190': 80, // Chris Wood
  '159443': 84, // Jordan Pickford
  '194115': 80, // Dominic Solanke
  '194450': 83, // James Maddison
  '224077': 80, // Yoane Wissa
  '273292': 82, // Antoine Semenyo
  // Serie A
  '219713': 88, // Lautaro Martínez
  '258917': 85, // Rafael Leão
  '164839': 85, // Paulo Dybala
  '248633': 82, // Moise Kean
  '337970': 83, // Nico Paz
  '234426': 82, // Riccardo Orsolini
  '204669': 81, // Mattia Zaccagni
  '194748': 85, // Federico Dimarco
  '224044': 67, // Albert Gudmundsson
  // Bundesliga
  '142200': 89, // Harry Kane
  '303821': 88, // Jamal Musiala
  '212330': 82, // Patrik Schick
  '139520': 81, // Andrej Kramarić
  '179571': 80, // Vincenzo Grifo
  '273300': 81, // Deniz Undav
  '102337': 69, // Edin Džeko
  // Ligue 1
  '229744': 90, // Ousmane Dembélé
  '274745': 88, // Khvicha Kvaratskhelia
  '156898': 80, // Florian Thauvin
  '259743': 80, // Amine Gouiri
  '192015': 73, // Ludovic Ajorque
  // Turquía y Arabia
  '22774': 85, // Cristiano Ronaldo
  '228296': 87, // Victor Osimhen
  '276221': 83, // Mason Greenwood
  '173556': 83, // N’Golo Kanté
  '202641': 83, // Leroy Sané
  '169797': 82, // Sadio Mané
  '163850': 79, // Salem Al-Dawsari
  '306789': 80, // Kerem Aktürkoğlu
  '276350': 81, // João Félix
};

export const withNavidad = (players: GamePlayer[]) => withPromo(players, 'navidad', NAVIDAD);
