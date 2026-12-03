/*
 * La carta del draft: el metal según su nivel (fuego si es un ídolo, violeta si es una leyenda), la media grande, la cara
 * centrada, el nombre y abajo país, liga y club.
 */
import { Flame, Star } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { competitionByCode, COMPETITIONS } from '../data/competitions';
import { SPOT_LABEL, type Spot } from '../data/formations';
import { countryEs } from '../data/countries';
import { groupOf, isTopCard, type GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { useArt } from '../lib/fantasy';
import { positionsOf, shownSpot } from '../logic/positions';
import { cardName } from '../logic/ratings';
import { levelOf } from '../logic/tiers';
import { CardShell, LOOKS } from './CardShell';
import { Flag, PlayerPortrait, TeamCrest } from './club';
import { LeagueLogo } from './LeagueCarousel';

/** El tamaño de la letra para que el nombre quepa entero */
export const nameSize = (name: string) => (name.length > 13 ? 7.5 : name.length > 10 ? 9 : name.length > 8 ? 11 : 12.5);

/** El nombre, encogido lo justo si aún así se sale: nunca con puntos suspensivos */
function Name({ name, color }: { name: string; color: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      el.style.fontSize = `${nameSize(name)}px`;
      const over = el.scrollWidth / el.clientWidth;
      if (over > 1) el.style.fontSize = `${(nameSize(name) / over) * 0.97}px`;
    };
    fit();
    // Hasta que llega la letra de la app, el ancho es otro
    void document.fonts?.ready.then(fit);
  }, [name]);
  return (
    <span ref={ref} className="display block overflow-hidden whitespace-nowrap px-0.5 uppercase italic leading-[14px] [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]" style={{ color, fontSize: nameSize(name) }}>
      {name}
    </span>
  );
}

/** Los puestos de un jugador: el suyo delante y los otros que también juega */
export function CardSpots({ player, center }: { player: GamePlayer; center?: boolean }) {
  const { natural, other } = positionsOf(player);
  return (
    <span className={`mt-2 flex flex-wrap gap-1 ${center ? 'justify-center' : ''}`}>
      {[...natural, ...other].map((spot) => (
        <b key={spot} className={`display rounded px-1.5 text-[13px] leading-5 ${natural.includes(spot) ? 'bg-volt text-night' : 'bg-white/10 text-ink'}`}>{t(SPOT_LABEL[spot])}</b>
      ))}
    </span>
  );
}

export function DraftCard({ player, rating, slot }: { player: GamePlayer; rating: number; /** El hueco donde juega */ slot?: Spot }) {
  const legend = isTopCard(player);
  const idol = !!player.idol;
  const metal = legend ? 'legend' : idol ? 'idol' : levelOf(rating);
  const league = COMPETITIONS.some((c) => c.code === groupOf(player));
  const look = LOOKS[metal];
  const art = useArt();
  const name = cardName(player.name);
  const nation = player.nation ? countryEs(player.nation) : undefined;
  const line = { background: `linear-gradient(90deg, transparent, ${look.rim[2]}, transparent)` };
  return (
    <CardShell metal={metal} special={metal === 'gold' || metal === 'top' || idol || legend}>
      {/* La cara, fundida por abajo bajo el nombre */}
      <span className="absolute block [mask-image:linear-gradient(to_bottom,black_80%,transparent_99%)]" style={{ left: 15, top: 8, width: 48, height: 48 }}>
        <PlayerPortrait player={art(player)} size={48} bare studio />
      </span>

      <span className="absolute flex w-[19px] flex-col items-center leading-none [text-shadow:0_1px_2px_rgb(0_0_0/0.65)]" style={{ left: 3.5, top: 13, color: look.ink }}>
        <b className="display -translate-x-[0.09em] text-[21px] italic leading-[0.95]">{rating}</b>
        <span aria-hidden className="my-[2px] h-px w-[12px]" style={{ background: look.rim[2] }} />
        <b className="display text-[9px] uppercase leading-none tracking-wide">{t(SPOT_LABEL[shownSpot(positionsOf(player), slot)])}</b>
      </span>

      {/* El distintivo, en la esquina: bajo el puesto pisaba el nombre */}
      {(legend || idol) && (
        <span aria-hidden className="absolute z-10 drop-shadow-[0_1px_2px_rgb(0_0_0/0.8)]" style={{ right: 6, top: 11, color: look.shine }}>
          {legend ? <Star size={9} className="fill-current" /> : <Flame size={10} className="fill-current" />}
        </span>
      )}

      {/* El nombre, entre dos filetes */}
      <span className="absolute inset-x-[4px] block text-center" style={{ top: 55 }}>
        <span aria-hidden className="mx-auto block h-px w-[46px]" style={line} />
        <Name name={name} color={look.ink} />
        <span aria-hidden className="mx-auto block h-px w-[46px]" style={line} />
        {/* País, liga y club */}
        <span aria-hidden className="mt-[2px] flex h-[11px] items-center justify-center gap-[4px]">
          {nation && <Flag nation={nation} size={11} />}
          {!legend && league && <LeagueLogo competition={competitionByCode(groupOf(player))} size={11} />}
          <TeamCrest team={player.team} size={12} />
        </span>
      </span>
    </CardShell>
  );
}
