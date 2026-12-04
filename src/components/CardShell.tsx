/*
 * La silueta de las cartas de colección, la comparten el draft y tu carrera: el metal
 * según el nivel, los rayos de las especiales y su destello. Lo de dentro se coloca en una carta
 * de 64×92 y se escala entero, así guarda las proporciones en cualquier hueco.
 */
import { motion } from 'framer-motion';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Level } from '../logic/tiers';
import { CardFiligree, CardTexture } from './CardArt';

export const CARD_W = 64;
export const CARD_H = 92;

/** Hombros redondeados, costados rectos y el pico de abajo */
const SHAPE = 'M32 0.8C37 3.6 43 4 48 2.6C52 6.6 57 7.6 63.2 7.4V72C63.2 77 60.5 79.5 55 81C44 83.5 37 86.5 32 91.2C27 86.5 20 83.5 9 81C3.5 79.5 0.8 77 0.8 72V7.4C7 7.6 12 6.6 16 2.6C21 4 27 3.6 32 0.8Z';

/** El interior del marco: lo que va en la carta se recorta aquí y no se sale nunca */
const INSIDE = 'M32 2.4C37 5 43 5.4 47.6 4.1C51.6 7.9 56.4 8.9 61.8 8.8V71.7C61.8 76.3 59.3 78.4 54.6 79.7C43.8 82.2 37 85.2 32 89.6C27 85.2 20.2 82.2 9.4 79.7C4.7 78.4 2.2 76.3 2.2 71.7V8.8C7.6 8.9 12.4 7.9 16.4 4.1C21 5.4 27 5 32 2.4Z';

export type Metal = Level | 'idol' | 'legend' | 'xmas' | 'plain' | 'onyx' | 'goat';

/** Cada categoría: el borde, el fondo de arriba a abajo, el brillo y la tinta */
export const LOOKS: Record<Metal, { rim: [string, string, string]; fill: [string, string, string]; shine: string; ink: string }> = {
  bronze: { rim: ['#ffd9b0', '#a4602c', '#f0b583'], fill: ['#8a5730', '#5b361c', '#2a190d'], shine: '#ffcf9e', ink: '#ffe7d1' },
  silver: { rim: ['#ffffff', '#7f8ea8', '#e6edf9'], fill: ['#8d9bb4', '#55627a', '#252d3d'], shine: '#e8f0ff', ink: '#ffffff' },
  platinum: { rim: ['#d6ffee', '#149a72', '#a8ffdc'], fill: ['#14976f', '#0b5a45', '#052619'], shine: '#9dffd9', ink: '#eafff6' },
  gold: { rim: ['#fff6cc', '#c8901c', '#ffe79a'], fill: ['#f3cf6c', '#b98a24', '#5c420c'], shine: '#fff2b8', ink: '#fffbea' },
  top: { rim: ['#ffe3e6', '#d02542', '#ffb0bb'], fill: ['#d42c4a', '#7c1128', '#2d050e'], shine: '#ffc2cb', ink: '#fff0f2' },
  idol: { rim: ['#ffe9c7', '#ff5a1f', '#ff7ad0'], fill: ['#ff8a1f', '#b81d6b', '#2a0830'], shine: '#ffd29a', ink: '#fff6ec' },
  xmas: { rim: ['#fff8e1', '#d4a017', '#ffffff'], fill: ['#d7263d', '#8e0e22', '#0c3b24'], shine: '#ffe9a8', ink: '#ffffff' },
  legend: { rim: ['#eaffff', '#7d4dff', '#6ef6ff'], fill: ['#5b2fd6', '#2a127a', '#0a0530'], shine: '#8ff4ff', ink: '#f1fdff' },
  onyx: { rim: ['#fff2b8', '#b8860b', '#ffe27a'], fill: ['#453a28', '#1b150b', '#050402'], shine: '#ffd766', ink: '#ffe9a8' },
  goat: { rim: ['#ffffff', '#ff7ad9', '#7af7ff'], fill: ['#d253b4', '#4d34b8', '#07152f'], shine: '#ffffff', ink: '#ffffff' },
  plain: { rim: ['#cfe0ff', '#2f4a80', '#00f58c'], fill: ['#31508f', '#18274a', '#0a1020'], shine: '#9ec2ff', ink: '#ffffff' },
};

/** Cuánto hay que agrandar lo dibujado para llenar su hueco. */
export function useScale() {
  const ref = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current!;
    const update = () => el.offsetWidth && setScale(el.offsetWidth / CARD_W);
    update();
    const watch = new ResizeObserver(update);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, scale] as const;
}

export function CardShell({ metal, special, children }: {
  metal: Metal;
  /** Con rayos detrás y un destello de vez en cuando */
  special?: boolean;
  children: ReactNode;
}) {
  const look = LOOKS[metal];
  const [ref, scale] = useScale();
  const id = useId().replace(/:/g, '');
  return (
    <span ref={ref} className="relative block w-full select-none [-webkit-touch-callout:none] [&_img]:pointer-events-none" style={{ aspectRatio: `${CARD_W} / ${CARD_H}` }}>
      <span className="absolute left-0 top-0 block origin-top-left" style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})` }}>
        <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} className="absolute inset-0 size-full" aria-hidden>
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
            <rect width={CARD_W} height={CARD_H} fill={`url(#${id}g)`} />
            {special && Array.from({ length: 14 }, (_, i) => (
              <path key={i} d="M42 27L39 -50h6Z" fill={look.shine} opacity="0.13" transform={`rotate(${(i * 360) / 14} 42 27)`} />
            ))}
            <path d="M-4 60L44 -4h11L7 60Z" fill="#fff" opacity="0.07" />
            <path d="M14 66L66 -2h4L19 66Z" fill="#fff" opacity="0.06" />
            <CardTexture metal={metal} look={look} id={id} />
          </g>
          <path d={SHAPE} fill="none" stroke={`url(#${id}r)`} strokeWidth={metal === 'legend' || metal === 'idol' || metal === 'xmas' ? 2 : 1.5} />
          <path d={SHAPE} fill="none" stroke={`url(#${id}r)`} strokeWidth="0.5" opacity="0.7" transform="translate(32 46) scale(0.925 0.945) translate(-32 -46)" />
          {/* La de Navidad, con el borde de bastón de caramelo */}
          {metal === 'xmas' && <path d={SHAPE} fill="none" stroke="#d7263d" strokeWidth="2" strokeDasharray="2.4 2.4" />}
          <CardFiligree metal={metal} look={look} id={id} />
        </svg>
        {metal === 'goat' && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-60 mix-blend-overlay"
            style={{ clipPath: `path('${SHAPE}')`, backgroundImage: 'linear-gradient(115deg, #ff2d8f, #ffe03d, #2dffa8, #2dd4ff, #9d4dff, #ff2d8f)', backgroundSize: '300% 300%' }}
            animate={{ backgroundPosition: ['0% 0%', '100% 100%'] }}
            transition={{ duration: 3, repeat: Infinity, repeatType: 'mirror', ease: 'linear' }}
          />
        )}
        <span className="absolute inset-0 block" style={{ clipPath: `path('${INSIDE}')` }}>{children}</span>
        {special && (
          <span aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden" style={{ clipPath: `path('${SHAPE}')` }}>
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
