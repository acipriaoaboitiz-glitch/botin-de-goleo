/* Todas las promos del draft de una vez: cada una añade sus cartas a las de siempre. */
import { withGoleadores } from './goleadores';
import { withHalloween } from './halloween';
import { withOnce } from './once';
import type { GamePlayer } from './pools';
import { withPromesas } from './promesas';

export const withPromos = (players: GamePlayer[]) => withHalloween(withPromesas(withGoleadores(withOnce(players))));
