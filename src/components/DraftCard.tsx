/*
 * La carta del draft, con forma de carta de colección: el metal según su nivel (violeta si es una
 * leyenda), la media grande, la cara centrada, el nombre y abajo país, liga y club. Se dibuja
 * siempre a 64×92 y se escala, así guarda las proporciones en el campo, en el sobre y a escena.
 */
import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { competitionByCode } from '../data/competitions';
import { countryEs } from '../data/countries';
import { groupOf, isLegend, type GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { useArt } from '../lib/fantasy';
import { cardName } from '../logic/ratings';
import { levelOf, type Level } from '../logic/tiers';
import { Flag, PlayerPortrait, TeamCrest } from './club';
import { LeagueLogo } from './LeagueCarousel';

const WIDTH = 64;
const HEIGHT = 92;

/** La silueta: hombros redondeados, costados rectos y el pico de abajo */
const SHAPE = 'M32 0.8C37 3.6 43 4 48 2.6C52 6.6 57 7.6 63.2 7.4V72C63.2 77 60.5 79.5 55 81C44 83.5 37 86.5 32 91.2C27 86.5 20 83.5 9 81C3.5 79.5 0.8 77 0.8 72V7.4C7 7.6 12 6.6 16 2.6C21 4 27 3.6 32 0.8Z';

/** Cada categoría: el borde, el fondo de arriba a abajo, el brillo y la tinta */
const LOOK: Record<Level | 'legend', { rim: [string, string, string]; fill: [string, string, string]; shine: string; ink: string }> = {
  bronze: { rim: ['#ffd9b0', '#a4602c', '#f0b583'], fill: ['#8a5730', '#5b361c', '#2a190d'], shine: '#ffcf9e', ink: '#ffe7d1' },
  silver: { rim: ['#ffffff', '#7f8ea8', '#e6edf9'], fill: ['#8d9bb4', '#55627a', '#252d3d'], shine: '#e8f0ff', ink: '#ffffff' },
  platinum: { rim: ['#d6ffee', '#149a72', '#a8ffdc'], fill: ['#14976f', '#0b5a45', '#052619'], shine: '#9dffd9', ink: '#eafff6' },
  gold: { rim: ['#fff6cc', '#c8901c', '#ffe79a'], fill: ['#f3cf6c', '#b98a24', '#5c420c'], shine: '#fff2b8', ink: '#fffbea' },
  top: { rim: ['#ffe3e6', '#d02542', '#ffb0bb'], fill: ['#d42c4a', '#7c1128', '#2d050e'], shine: '#ffc2cb', ink: '#fff0f2' },
  legend: { rim: ['#eaffff', '#7d4dff', '#6ef6ff'], fill: ['#5b2fd6', '#2a127a', '#0a0530'], shine: '#8ff4ff', ink: '#f1fdff' },
};

/** Cuánto hay que agrandar la carta para llenar su hueco. */
function useScale() {
  const ref = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current!;
    const update = () => el.offsetWidth && setScale(el.offsetWidth / WIDTH);
    update();
    const watch = new ResizeObserver(update);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, scale] as const;
}

export function DraftCard({ player, rating }: { player: GamePlayer; rating: number }) {
  const legend = isLegend(player.id);
  const level = legend ? 'legend' : levelOf(rating);
  const look = LOOK[level];
  const special = level === 'gold' || level === 'top' || level === 'legend';
  const art = useArt();
  const [ref, scale] = useScale();
  const id = useId().replace(/:/g, '');
  const name = cardName(player.name);
  const nation = player.nation ? countryEs(player.nation) : undefined;
  return (
    <span ref={ref} className="relative block w-full select-none [-webkit-touch-callout:none] [&_img]:pointer-events-none" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
      <span className="absolute left-0 top-0 block origin-top-left" style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="absolute inset-0 size-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}f`} x1="0.1" y1="0" x2="0.4" y2="1">
              {look.fill.map((c, i) => <stop key={i} offset={i / 2} stopColor={c} />)}
            </linearGradient>
            <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1">
              {look.rim.map((c, i) => <stop key={i} offset={i / 2} stopColor={c} />)}
            </linearGradient>
            <radialGradient id={`${id}g`} cx="0.66" cy="0.3" r="0.55">
              <stop offset="0" stopColor={look.shine} stopOpacity="0.75" />
              <stop offset="1" stopColor={look.shine} stopOpacity="0" />
            </radialGradient>
            <clipPath id={`${id}c`}><path d={SHAPE} /></clipPath>
          </defs>
          <path d={SHAPE} fill={`url(#${id}f)`} />
          <g clipPath={`url(#${id}c)`}>
            <rect width={WIDTH} height={HEIGHT} fill={`url(#${id}g)`} />
            {/* Rayos que salen de detrás del jugador y un reflejo cruzado */}
            {special && Array.from({ length: 14 }, (_, i) => (
              <path key={i} d="M42 27L39 -50h6Z" fill={look.shine} opacity="0.13" transform={`rotate(${(i * 360) / 14} 42 27)`} />
            ))}
            <path d="M-4 60L44 -4h11L7 60Z" fill="#fff" opacity="0.07" />
            <path d="M14 66L66 -2h4L19 66Z" fill="#fff" opacity="0.06" />
          </g>
          <path d={SHAPE} fill="none" stroke={`url(#${id}r)`} strokeWidth="1.5" />
          <path d={SHAPE} fill="none" stroke={`url(#${id}r)`} strokeWidth="0.5" opacity="0.7" transform="translate(32 46) scale(0.925 0.945) translate(-32 -46)" />
        </svg>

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
          <span aria-hidden className="mx-auto block h-px w-[46px]" style={{ background: `linear-gradient(90deg, transparent, ${look.rim[2]}, transparent)` }} />
          <span
            className="display block truncate px-0.5 uppercase italic leading-[14px] [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]"
            style={{ color: look.ink, fontSize: name.length > 13 ? 7.5 : name.length > 10 ? 9 : name.length > 8 ? 11 : 12.5 }}
          >
            {name}
          </span>
          <span aria-hidden className="mx-auto block h-px w-[46px]" style={{ background: `linear-gradient(90deg, transparent, ${look.rim[2]}, transparent)` }} />
          {/* País, liga y club */}
          <span aria-hidden className="mt-[2px] flex h-[11px] items-center justify-center gap-[4px]">
            {nation && <Flag nation={nation} size={11} />}
            {!legend && <LeagueLogo competition={competitionByCode(groupOf(player))} size={11} />}
            <TeamCrest team={player.team} size={12} />
          </span>
        </span>

        {/* Las especiales sueltan un destello de vez en cuando */}
        {special && (
          <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={{ clipPath: `path('${SHAPE}')` }}>
            <motion.span
              className="absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent"
              initial={{ x: '-140%' }}
              animate={{ x: '300%' }}
              transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 2.8, ease: 'easeInOut' }}
            />
          </span>
        )}
      </span>
    </span>
  );
}
