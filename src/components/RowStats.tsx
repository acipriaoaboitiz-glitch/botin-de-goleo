/* Los seis atributos de una carta en una tira, con color según lo buenos que son */
import type { GamePlayer } from '../data/pools';
import { statsOf } from '../logic/cardStats';
import { positionsOf } from '../logic/positions';

/** Los seis atributos de la carta en una tira, con color según lo buenos que son */
export function RowStats({ player, rating, big }: { player: GamePlayer; rating: number; big?: boolean }) {
  const { labels, values } = statsOf(player, positionsOf(player).main, rating);
  const tone = (v: number) => (v >= 90 ? 'text-volt' : v >= 80 ? 'text-lime-300' : v >= 70 ? 'text-gold' : 'text-orange-400');
  return (
    <span className={`grid grid-cols-6 rounded-lg bg-black/30 ${big ? 'gap-3 px-4 py-2' : 'mt-1 gap-0.5 px-1 py-1'}`}>
      {labels.map((label, i) => (
        <span key={label} className="flex flex-col items-center leading-none">
          <span className={`font-extrabold uppercase tracking-wide text-muted ${big ? 'text-[11px]' : 'text-[8px]'}`}>{label}</span>
          <b className={`display mt-0.5 ${big ? 'text-2xl' : 'text-[15px]'} ${tone(values[i])}`}>{values[i]}</b>
        </span>
      ))}
    </span>
  );
}
