/*
 * La promo Jóvenes Promesas: las 24 mejores medias de la app entre los de 21 años o menos el 5 de
 * diciembre de 2026 con foto comprobada, con la media de su carta de siempre ese día. Las fechas de
 * nacimiento, de las plantillas de ESPN y, en LaLiga, de la lista pública de la UEFA: de LaLiga
 * solo entran los de clubes inscritos en Europa. Detrás de cada nombre, su año.
 */
import { withListPromo } from '../logic/promo';
import type { GamePlayer } from './pools';

export const PROMESAS: Record<string, number> = {
  '362150': 89, // Lamine Yamal, 2007
  '368992': 86, // Pau Cubarsí, 2007
  '336388': 86, // Désiré Doué, 2005
  '310452': 84, // Arda Güler, 2005
  '366509': 83, // Kenan Yildiz, 2005
  '402479': 82, // Yan Diomande, 2006
  '356000': 82, // Dean Huijsen, 2005
  '345581': 81, // Warren Zaïre-Emery, 2006
  '355980': 80, // Jérémy Jacquet, 2005
  '376481': 80, // Estêvão, 2007
  '362674': 79, // Pio Esposito, 2005
  '328466': 79, // Kobbie Mainoo, 2005
  '402841': 79, // Lennart Karl, 2008
  '319368': 79, // Antonio Nusa, 2005
  '340206': 79, // Leny Yoro, 2005
  '379588': 78, // Rio Ngumoha, 2008
  '376423': 77, // Marc Bernal, 2007
  '382839': 77, // Alysson, 2006
  '353363': 77, // Mika Godts, 2005
  '380286': 77, // Carlos Espí, 2005
  '328464': 77, // Nico O'Reilly, 2005
  '356075': 77, // Trey Nyoni, 2007
  '350661': 77, // Lewis Koumas, 2005
  '352758': 77, // Myles Lewis-Skelly, 2006
};

export const withPromesas = (players: GamePlayer[]) => withListPromo(players, 'promesas', PROMESAS);
