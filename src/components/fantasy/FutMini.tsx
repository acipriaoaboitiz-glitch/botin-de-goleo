/*
 * La carta del fantasy: la misma silueta de colección que el draft, coloreada según la calidad del
 * jugador. A la izquierda puntos, puesto y escudo; la cara; debajo el nombre y una casilla.
 */
import { useContext, type ReactNode } from 'react';
import { useArt, type FPlayer } from '../../lib/fantasy';
import { locale, t } from '../../i18n';
import { cardName } from '../../logic/ratings';
import { levelOf } from '../../logic/tiers';
import { CardShell, LOOKS, type Metal } from '../CardShell';
import { PlayerPortrait, TeamCrest } from '../club';
import { nameSize } from '../DraftCard';
import { RatingsContext, StarsContext } from './stars';

export type { Metal };

export interface Cell {
  value: ReactNode;
  label: ReactNode;
  /** «vs escudo» en vez de «12 M€» */
  labelFirst?: boolean;
}

/** El precio en millones, sin la coletilla: la pone la etiqueta de la casilla. */
export const millions = (value: number) => (value / 1e6).toLocaleString(locale(), { maximumFractionDigits: 1 });

export function FutMini({ player, captain, score, side, label, metal, legend }: {
  player: FPlayer;
  captain?: boolean;
  /** Puntos de la casilla izquierda; sin ellos, los de toda la temporada */
  score?: ReactNode;
  /** La casilla de abajo; sin ella, el precio */
  side?: Cell;
  /** Lo que significa la cifra de la izquierda; sin él, «PTS» */
  label?: ReactNode | false;
  /** Color de la carta; sin él, el que le toque por su calidad */
  metal?: Metal;
  /** Una leyenda: lleva su estrella */
  legend?: boolean;
}) {
  const art = useArt();
  const star = useContext(StarsContext).has(player.id);
  const rating = useContext(RatingsContext).get(player.id);
  const kind: Metal = metal ?? (legend ? 'legend' : rating !== undefined ? levelOf(rating) : star ? 'gold' : 'plain');
  const look = LOOKS[kind];
  const name = cardName(player.name);
  const cell = side ?? { value: millions(player.value), label: 'M€' };
  const word = <span className="text-[6px] font-extrabold uppercase tracking-wide opacity-70">{cell.label}</span>;
  return (
    <CardShell
      metal={kind}
      special={star || legend || kind === 'gold' || kind === 'top'}
      above={captain && <span aria-label={t('Capitán')} className="display absolute -top-2 left-1/2 z-30 grid size-[18px] -translate-x-1/2 place-items-center rounded-full border border-night bg-volt text-[11px] text-night shadow-[0_0_10px_rgb(0_245_140/0.9)]">C</span>}
    >
      <span className="absolute block [mask-image:linear-gradient(to_bottom,black_80%,transparent_99%)]" style={{ left: 15, top: 8, width: 48, height: 48 }}>
        <PlayerPortrait player={art(player)} size={48} bare />
      </span>

      <span className="absolute flex w-[19px] flex-col items-center leading-none [text-shadow:0_1px_2px_rgb(0_0_0/0.65)]" style={{ left: 3.5, top: 12, color: look.ink }}>
        <b className="display flex h-[17px] items-center text-[18px] italic leading-none">{score ?? player.points}</b>
        {label !== false && <span className="text-[5.5px] font-extrabold uppercase tracking-wide opacity-80">{label ?? t('PTS')}</span>}
        <span aria-hidden className="my-[2px] h-px w-[12px]" style={{ background: look.rim[2] }} />
        <b className="display text-[8.5px] uppercase leading-none">{t(player.position)}</b>
        <span className="mt-[2px] grid h-[12px] place-items-center"><TeamCrest team={player.team} size={12} /></span>
      </span>
      {(star || legend) && <span aria-label={legend ? t('Leyenda') : t('Estrella de su club')} className="absolute z-10 text-[11px] leading-none [text-shadow:0_1px_3px_#000]" style={{ right: 5, top: 12, color: legend ? look.shine : '#ffd978' }}>★</span>}

      <span className="absolute inset-x-[4px] block text-center" style={{ top: 55 }}>
        <span aria-hidden className="mx-auto block h-px w-[46px]" style={{ background: `linear-gradient(90deg, transparent, ${look.rim[2]}, transparent)` }} />
        <span className="display block truncate px-0.5 uppercase italic leading-[14px] [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]" style={{ color: look.ink, fontSize: nameSize(name) }}>{name}</span>
        {/* La casilla: precio o rival */}
        <span className="mx-auto mt-[1px] flex h-[12px] w-fit min-w-[34px] items-center justify-center gap-[2px] rounded-full bg-black/60 px-[5px] leading-none text-white">
          {cell.labelFirst && word}
          <b className="display flex items-center text-[10px] leading-none">{cell.value}</b>
          {!cell.labelFirst && word}
        </span>
      </span>
      {player.suspended && <span className="display absolute inset-x-[3px] top-[43px] z-30 rounded-sm bg-crimson text-center text-[8px] text-white">{t('Sancionado')}</span>}
    </CardShell>
  );
}
