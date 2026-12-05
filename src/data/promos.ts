/* Todas las promos del draft de una vez: cada una añade sus cartas a las de siempre. */
import { withGoleadores } from './goleadores';
import { withNavidad } from './navidad';
import { withOnce } from './once';
import type { GamePlayer } from './pools';
import { withPromesas } from './promesas';

export const withPromos = (players: GamePlayer[]) => withPromesas(withGoleadores(withNavidad(withOnce(players))));
