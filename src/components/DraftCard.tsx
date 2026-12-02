/* La carta del draft: solo su número, con el color de su categoría (o violeta si es una leyenda). */
import { countryEs } from '../data/countries';
import { isLegend, type GamePlayer } from '../data/pools';
import { teamById } from '../data/teams';
import { levelOf } from '../logic/tiers';
import { Flag } from './club';
import { FutMini } from './fantasy/FutMini';

export function DraftCard({ player, rating }: { player: GamePlayer; rating: number }) {
  const legend = isLegend(player.id);
  return (
    <FutMini
      player={player}
      score={rating}
      label={false}
      metal={legend ? 'legend' : levelOf(rating)}
      legend={legend}
      side={{ value: player.nation ? <Flag nation={countryEs(player.nation)} size={12} /> : null, label: teamById(player.team).code }}
    />
  );
}
