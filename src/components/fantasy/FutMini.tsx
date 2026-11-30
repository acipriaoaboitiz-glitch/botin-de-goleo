/*
 * La carta del fantasy, en cuadrícula: foto con puesto y escudo en las esquinas,
 * nombre y dos casillas iguales. Todas son iguales salvo la estrella de cada club.
 * Se dibuja siempre a 64×90 y se escala, así guarda las proporciones en cualquier pantalla.
 */
import { motion } from 'framer-motion';
import { useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useArt, type FPlayer } from '../../lib/fantasy';
import { locale, t } from '../../i18n';
import { PlayerPortrait, TeamCrest } from '../club';
import { StarsContext } from './stars';

export interface Cell {
  value: ReactNode;
  label: ReactNode;
}

/** El precio en millones, sin la coletilla: la pone la etiqueta de la casilla. */
export const millions = (value: number) => (value / 1e6).toLocaleString(locale(), { maximumFractionDigits: 1 });

const WIDTH = 64;
const HEIGHT = 90;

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

function Box({ value, label, accent }: Cell & { accent?: boolean }) {
  return (
    <span className="flex min-w-0 flex-col items-center justify-center leading-none">
      <b className={`display flex h-[12px] items-center text-[13px] leading-none ${accent ? 'text-volt' : 'text-ink'}`}>{value}</b>
      <span className="mt-px max-w-full truncate text-[6.5px] font-extrabold uppercase tracking-wide text-muted">{label}</span>
    </span>
  );
}

export function FutMini({ player, captain, score, side }: {
  player: FPlayer;
  captain?: boolean;
  /** Puntos de la casilla izquierda; sin ellos, los de toda la temporada */
  score?: ReactNode;
  /** Casilla derecha; sin ella, el precio */
  side?: Cell;
}) {
  const art = useArt();
  const star = useContext(StarsContext).has(player.id);
  const [ref, scale] = useScale();
  return (
    <span ref={ref} className="relative block w-full select-none [-webkit-touch-callout:none] [&_img]:pointer-events-none" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
      <span className="absolute left-0 top-0 block origin-top-left" style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }}>
        <span
          className={`block size-full rounded-[9px] shadow-[0_6px_14px_-4px_rgb(0_0_0/0.8)] ${star ? 'p-[1.5px]' : 'p-px'}`}
          style={{ background: star ? 'linear-gradient(150deg, #fff3c4, #f5b73b 35%, #9a6a12 65%, #ffe08a)' : 'rgb(255 255 255 / 0.16)' }}
        >
          <span className="flex size-full flex-col overflow-hidden rounded-[8px] bg-surface">
            <span
              className="relative flex min-h-0 flex-1 items-end justify-center overflow-hidden"
              style={{ background: star ? 'linear-gradient(180deg, #4a3810, #1a150b)' : 'linear-gradient(180deg, #1d2740, var(--color-raised))' }}
            >
              <PlayerPortrait player={art(player)} size={52} bare />
              <b className="display absolute left-0 top-0 grid h-[15px] w-[19px] place-items-center rounded-br-[6px] bg-night/80 text-[9px] uppercase leading-none text-muted">{t(player.position)}</b>
              <span className="absolute right-0 top-0 grid h-[15px] w-[19px] place-items-center rounded-bl-[6px] bg-night/80">
                <TeamCrest team={player.team} size={13} />
              </span>
              {star && (
                <>
                  {/* Un reflejo que pasa de vez en cuando */}
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                    initial={{ x: '-130%' }}
                    animate={{ x: '260%' }}
                    transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 3.2, ease: 'easeInOut' }}
                  />
                  <span aria-label={t('Estrella de su club')} className="absolute bottom-0 right-0 grid size-[13px] place-items-center rounded-tl-[6px] bg-gold text-[9px] leading-none text-night">★</span>
                </>
              )}
            </span>
            <span className={`display block h-[15px] shrink-0 truncate px-0.5 text-center text-[11px] uppercase leading-[15px] ${star ? 'bg-gold text-night' : 'border-y border-white/10 bg-night text-ink'}`}>
              {player.name.split(' ').slice(-1)[0]}
            </span>
            <span className="grid h-[21px] shrink-0 grid-cols-2 divide-x divide-white/10">
              <Box value={score ?? player.points} label={t('PTS')} accent />
              <Box {...(side ?? { value: millions(player.value), label: 'M€' })} />
            </span>
          </span>
        </span>
        {captain && <span aria-label={t('Capitán')} className="display absolute -top-2 left-1/2 z-10 grid size-[17px] -translate-x-1/2 place-items-center rounded-full border border-night bg-volt text-[10px] text-night shadow-[0_0_10px_rgb(0_245_140/0.8)]">C</span>}
        {player.suspended && <span className="display absolute inset-x-0 top-6 z-10 bg-crimson px-0.5 text-center text-[9px] text-white">{t('Sancionado')}</span>}
      </span>
    </span>
  );
}
