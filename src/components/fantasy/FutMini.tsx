/*
 * La carta del fantasy, en cuadrícula: a la izquierda puntos, puesto y escudo; al
 * lado la foto; debajo el nombre y una casilla. Todas son iguales salvo la estrella de cada club.
 * Se dibuja siempre a 64×90 y se escala, así guarda las proporciones en cualquier pantalla.
 */
import { motion } from 'framer-motion';
import { useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useArt, type FPlayer } from '../../lib/fantasy';
import { locale, t } from '../../i18n';
import { PlayerPortrait, TeamCrest } from '../club';
import { StarsContext } from './stars';

export interface Cell {
  value: ReactNode;
  label: ReactNode;
  /** «vs escudo» en vez de «12 M€» */
  labelFirst?: boolean;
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

function Foot({ value, label, labelFirst }: Cell) {
  const word = <span className="truncate text-[6.5px] font-extrabold uppercase tracking-wide text-muted">{label}</span>;
  return (
    <span className="flex h-[14px] min-w-0 shrink-0 items-center justify-center gap-[2px] bg-raised leading-none">
      {labelFirst && word}
      <b className="display flex items-center text-[11px] leading-none">{value}</b>
      {!labelFirst && word}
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
          className="chamfer block size-full p-[1.25px]"
          style={{
            '--cut': '7px',
            background: star
              ? 'linear-gradient(150deg, #fff3c4, #f5b73b 35%, #9a6a12 65%, #ffe08a)'
              : 'linear-gradient(160deg, rgb(255 255 255 / 0.55), rgb(255 255 255 / 0.14) 32%, rgb(255 255 255 / 0.1) 68%, rgb(0 245 140 / 0.6))',
          } as CSSProperties}
        >
          <span className="chamfer flex size-full flex-col overflow-hidden bg-surface" style={{ '--cut': '6px' } as CSSProperties}>
            <span
              className="relative min-h-0 flex-1 overflow-hidden"
              style={{ background: star ? 'linear-gradient(165deg, #5c4614, #2a200c 55%, #14100a)' : 'linear-gradient(165deg, #2a3d6b, #152140 55%, #0b1224)' }}
            >
              <span aria-hidden className="absolute inset-0 bg-[linear-gradient(118deg,transparent_44%,rgb(255_255_255/0.09)_45%_58%,transparent_59%)]" />
              <span className="absolute -right-[5px] bottom-0 block">
                <PlayerPortrait player={art(player)} size={52} bare />
              </span>
              <span className="absolute inset-y-0 left-0 z-10 flex w-[20px] flex-col items-center bg-gradient-to-r from-black/55 to-transparent pt-[5px] leading-none">
                <b className={`display flex h-[13px] items-center text-[13.5px] leading-none ${star ? 'text-gold' : 'text-volt'}`}>{score ?? player.points}</b>
                <span className="text-[5.5px] font-extrabold uppercase tracking-wide text-muted">{t('PTS')}</span>
                <span aria-hidden className="my-[3px] h-px w-[10px] bg-white/30" />
                <b className="display text-[9px] uppercase leading-none">{t(player.position)}</b>
                <span className="mt-[3px] grid h-[13px] place-items-center"><TeamCrest team={player.team} size={12} /></span>
              </span>
              {star && (
                <>
                  {/* Un reflejo que pasa de vez en cuando */}
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                    initial={{ x: '-130%' }}
                    animate={{ x: '260%' }}
                    transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 3.2, ease: 'easeInOut' }}
                  />
                  <span aria-label={t('Estrella de su club')} className="absolute bottom-0 right-0 z-10 grid size-[13px] place-items-center rounded-tl-[6px] bg-gold text-[9px] leading-none text-night">★</span>
                </>
              )}
            </span>
            <span className={`display block h-[16px] shrink-0 truncate px-0.5 text-center text-[11.5px] uppercase italic leading-[16px] ${star ? 'bg-[linear-gradient(90deg,#d9992a,#ffe08a,#d9992a)] text-night' : 'border-t border-volt/60 bg-night text-ink'}`}>
              {player.name.split(' ').slice(-1)[0]}
            </span>
            <Foot {...(side ?? { value: millions(player.value), label: 'M€' })} />
          </span>
        </span>
        {captain && <span aria-label={t('Capitán')} className="display absolute -top-2 left-1/2 z-10 grid size-[17px] -translate-x-1/2 place-items-center rounded-full border border-night bg-volt text-[10px] text-night shadow-[0_0_10px_rgb(0_245_140/0.8)]">C</span>}
        {player.suspended && <span className="display absolute inset-x-0 top-[46px] z-30 bg-crimson px-0.5 text-center text-[9px] text-white">{t('Sancionado')}</span>}
      </span>
    </span>
  );
}
