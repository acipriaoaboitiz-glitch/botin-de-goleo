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

export type Metal = 'top' | 'gold' | 'platinum' | 'silver' | 'bronze' | 'plain' | 'legend';

/** Los colores de cada categoría; sin categoría, la carta normal (o la dorada si es la estrella de su club). */
const LOOK: Record<Metal, { rim: string; bg: string; band: string; num: string }> = {
  top: { rim: 'linear-gradient(150deg, #ffd9de, #ff4d6a 35%, #8a1226 65%, #ff8fa0)', bg: 'linear-gradient(165deg, #7a1228, #3a0a14 55%, #160408)', band: 'bg-[linear-gradient(90deg,#d62a47,#ffb3bd,#d62a47)] text-night', num: 'text-[#ffb3bd]' },
  platinum: { rim: 'linear-gradient(150deg, #d9fff0, #34e0a1 35%, #127a5a 65%, #8cf5cf)', bg: 'linear-gradient(165deg, #0f5a45, #093025 55%, #04150f)', band: 'bg-[linear-gradient(90deg,#1fb98a,#a0f7d6,#1fb98a)] text-night', num: 'text-[#8cf5cf]' },
  gold: { rim: 'linear-gradient(150deg, #fff3c4, #f5b73b 35%, #9a6a12 65%, #ffe08a)', bg: 'linear-gradient(165deg, #5c4614, #2a200c 55%, #14100a)', band: 'bg-[linear-gradient(90deg,#d9992a,#ffe08a,#d9992a)] text-night', num: 'text-gold' },
  silver: { rim: 'linear-gradient(150deg, #ffffff, #b8c4d6 35%, #5d6b82 65%, #e8eef8)', bg: 'linear-gradient(165deg, #4a5870, #252d3c 55%, #12161f)', band: 'bg-[linear-gradient(90deg,#9aa8bd,#eef3fa,#9aa8bd)] text-night', num: 'text-ink' },
  bronze: { rim: 'linear-gradient(150deg, #f2c9a0, #c97d3c 35%, #6b3d17 65%, #e0a26b)', bg: 'linear-gradient(165deg, #5a3a22, #2b1b10 55%, #140d08)', band: 'bg-[linear-gradient(90deg,#a8683a,#e6b185,#a8683a)] text-night', num: 'text-[#e6b185]' },
  // Las leyendas no se parecen a ningún otro color: violeta y azul eléctrico
  legend: { rim: 'linear-gradient(150deg, #e6fbff, #8a5cff 35%, #00e5ff 65%, #ff6bf0)', bg: 'linear-gradient(165deg, #3a1b82, #170c42 55%, #080520)', band: 'bg-[linear-gradient(90deg,#6a3df0,#27e0ff,#6a3df0)] text-night', num: 'text-[#7df3ff]' },
  plain: { rim: 'linear-gradient(160deg, rgb(255 255 255 / 0.55), rgb(255 255 255 / 0.14) 32%, rgb(255 255 255 / 0.1) 68%, rgb(0 245 140 / 0.6))', bg: 'linear-gradient(165deg, #2a3d6b, #152140 55%, #0b1224)', band: 'border-t border-volt/60 bg-night text-ink', num: 'text-volt' },
};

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

export function FutMini({ player, captain, score, side, label, metal, legend }: {
  player: FPlayer;
  captain?: boolean;
  /** Puntos de la casilla izquierda; sin ellos, los de toda la temporada */
  score?: ReactNode;
  /** Casilla derecha; sin ella, el precio */
  side?: Cell;
  /** Lo que significa la cifra de la izquierda; sin él, «PTS» */
  label?: ReactNode | false;
  /** Color de la carta según su nivel (el draft); sin él, normal o dorada si es estrella */
  metal?: Metal;
  /** Una leyenda: lleva su estrella */
  legend?: boolean;
}) {
  const art = useArt();
  const star = useContext(StarsContext).has(player.id);
  const look = LOOK[metal ?? (star ? 'gold' : 'plain')];
  const shine = star || metal === 'gold' || metal === 'top' || metal === 'legend' || !!legend;
  const [ref, scale] = useScale();
  return (
    <span ref={ref} className="relative block w-full select-none [-webkit-touch-callout:none] [&_img]:pointer-events-none" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
      <span className="absolute left-0 top-0 block origin-top-left" style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }}>
        <span
          className="chamfer block size-full p-[1.25px]"
          style={{
            '--cut': '7px',
            background: look.rim,
          } as CSSProperties}
        >
          <span className="chamfer flex size-full flex-col overflow-hidden bg-surface" style={{ '--cut': '6px' } as CSSProperties}>
            <span
              className="relative min-h-0 flex-1 overflow-hidden"
              style={{ background: look.bg }}
            >
              <span aria-hidden className="absolute inset-0 bg-[linear-gradient(118deg,transparent_44%,rgb(255_255_255/0.09)_45%_58%,transparent_59%)]" />
              <span className="absolute -right-[5px] bottom-0 block">
                <PlayerPortrait player={art(player)} size={52} bare />
              </span>
              <span className="absolute inset-y-0 left-0 z-10 flex w-[20px] flex-col items-center bg-gradient-to-r from-black/55 to-transparent pt-[5px] leading-none">
                <b className={`display flex h-[13px] items-center text-[13.5px] leading-none ${look.num}`}>{score ?? player.points}</b>
                {label !== false && <span className="text-[5.5px] font-extrabold uppercase tracking-wide text-muted">{label ?? t('PTS')}</span>}
                <span aria-hidden className="my-[3px] h-px w-[10px] bg-white/30" />
                <b className="display text-[9px] uppercase leading-none">{t(player.position)}</b>
                <span className="mt-[3px] grid h-[13px] place-items-center"><TeamCrest team={player.team} size={12} /></span>
              </span>
              {shine && (
                <>
                  {/* Un reflejo que pasa de vez en cuando */}
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                    initial={{ x: '-130%' }}
                    animate={{ x: '260%' }}
                    transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 3.2, ease: 'easeInOut' }}
                  />
                  {(star || legend) && <span aria-label={legend ? t('Leyenda') : t('Estrella de su club')} className={`absolute bottom-0 right-0 z-10 grid size-[13px] place-items-center rounded-tl-[6px] ${legend ? 'bg-[#7df3ff]' : 'bg-gold'} text-[9px] leading-none text-night`}>★</span>}
                </>
              )}
            </span>
            <span className={`display block h-[16px] shrink-0 truncate px-0.5 text-center text-[11.5px] uppercase italic leading-[16px] ${look.band}`}>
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
