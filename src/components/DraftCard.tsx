/*
 * La carta del draft: el metal según su nivel (violeta si es una leyenda), la media grande, la cara
 * centrada, el nombre y abajo país, liga y club.
 */
import { Star } from 'lucide-react';
import { competitionByCode } from '../data/competitions';
import { countryEs } from '../data/countries';
import { groupOf, isLegend, type GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { useArt } from '../lib/fantasy';
import { cardName } from '../logic/ratings';
import { levelOf } from '../logic/tiers';
import { CardShell, LOOKS } from './CardShell';
import { Flag, PlayerPortrait, TeamCrest } from './club';
import { LeagueLogo } from './LeagueCarousel';

/** El tamaño de la letra para que el nombre quepa entero */
export const nameSize = (name: string) => (name.length > 13 ? 7.5 : name.length > 10 ? 9 : name.length > 8 ? 11 : 12.5);

export function DraftCard({ player, rating }: { player: GamePlayer; rating: number }) {
  const legend = isLegend(player.id);
  const metal = legend ? 'legend' : levelOf(rating);
  const look = LOOKS[metal];
  const art = useArt();
  const name = cardName(player.name);
  const nation = player.nation ? countryEs(player.nation) : undefined;
  const line = { background: `linear-gradient(90deg, transparent, ${look.rim[2]}, transparent)` };
  return (
    <CardShell metal={metal} special={metal === 'gold' || metal === 'top' || legend}>
      {/* La cara, fundida por abajo bajo el nombre */}
      <span className="absolute block [mask-image:linear-gradient(to_bottom,black_80%,transparent_99%)]" style={{ left: 15, top: 8, width: 48, height: 48 }}>
        <PlayerPortrait player={art(player)} size={48} bare />
      </span>

      <span className="absolute flex w-[19px] flex-col items-center leading-none [text-shadow:0_1px_2px_rgb(0_0_0/0.65)]" style={{ left: 3.5, top: 13, color: look.ink }}>
        <b className="display text-[21px] italic leading-[0.95]">{rating}</b>
        <span aria-hidden className="my-[2px] h-px w-[12px]" style={{ background: look.rim[2] }} />
        <b className="display text-[9px] uppercase leading-none tracking-wide">{t(player.position)}</b>
        {legend && <Star size={9} className="mt-[3px] fill-current" style={{ color: look.shine }} />}
      </span>

      {/* El nombre, entre dos filetes */}
      <span className="absolute inset-x-[4px] block text-center" style={{ top: 55 }}>
        <span aria-hidden className="mx-auto block h-px w-[46px]" style={line} />
        <span className="display block truncate px-0.5 uppercase italic leading-[14px] [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]" style={{ color: look.ink, fontSize: nameSize(name) }}>
          {name}
        </span>
        <span aria-hidden className="mx-auto block h-px w-[46px]" style={line} />
        {/* País, liga y club */}
        <span aria-hidden className="mt-[2px] flex h-[11px] items-center justify-center gap-[4px]">
          {nation && <Flag nation={nation} size={11} />}
          {!legend && <LeagueLogo competition={competitionByCode(groupOf(player))} size={11} />}
          <TeamCrest team={player.team} size={12} />
        </span>
      </span>
    </CardShell>
  );
}
