/*
 * La carta del fantasy: negra, rectangular y la misma para todos; no tiene nada que ver con las del
 * draft. Filo de acero, fibra y cortes de luz. A la izquierda puntos, puesto y escudo; la cara; debajo
 * el nombre y una casilla. Nada se sale de la carta y nada tapa la cara.
 */
import { useContext, type ReactNode } from 'react';
import { useArt, type FPlayer } from '../../lib/fantasy';
import { locale, t } from '../../i18n';
import { cardName } from '../../logic/ratings';
import { CARD_H, CARD_W, useScale } from '../CardShell';
import { PlayerPortrait, TeamCrest } from '../club';
import { Name } from '../DraftCard';
import { StarsContext } from './stars';

export interface Cell {
  value: ReactNode;
  label: ReactNode;
  /** «vs escudo» en vez de «12 M€» */
  labelFirst?: boolean;
}

/** El precio en millones, sin la coletilla: la pone la etiqueta de la casilla. */
export const millions = (value: number) => (value / 1e6).toLocaleString(locale(), { maximumFractionDigits: 1 });

/** Las escuadras de las cuatro esquinas */
const CORNERS = 'M3.6 11V6Q3.6 3.6 6 3.6H12M52 3.6H58Q60.4 3.6 60.4 6V11M3.6 81V86Q3.6 88.4 6 88.4H12M52 88.4H58Q60.4 88.4 60.4 86V81';

/** El fondo, el mismo en todas: acero, fibra, cortes de luz y la franja del pie */
function Backdrop() {
  return (
    <svg viewBox="0 0 64 92" className="absolute -left-[1.4px] -top-[1.4px] h-[92px] w-[64px]" aria-hidden>
      <defs>
        <radialGradient id="fm-luz" cx="0.66" cy="0.28" r="0.6">
          <stop offset="0" stopColor="#7d8798" stopOpacity="0.55" />
          <stop offset="1" stopColor="#7d8798" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fm-acero" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#20242d" />
          <stop offset="0.55" stopColor="#0b0d11" />
          <stop offset="1" stopColor="#171a21" />
        </linearGradient>
        <pattern id="fm-fibra" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M.5 0V3" stroke="#fff" strokeWidth="0.45" />
        </pattern>
      </defs>
      <rect width="64" height="92" fill="url(#fm-acero)" />
      <rect width="64" height="92" fill="url(#fm-fibra)" opacity="0.07" />
      <rect width="64" height="58" fill="url(#fm-luz)" />
      <path d="M30 0H44L16 56H2Z" fill="#fff" opacity="0.05" />
      <path d="M48 0H52L24 56H20Z" fill="#fff" opacity="0.09" />
      <path d="M64 24V30L51 56H48Z" fill="#fff" opacity="0.07" />
      <g fill="none" stroke="#e8edf5" strokeWidth="0.3" opacity="0.22">
        <circle cx="39" cy="30" r="19" />
        <circle cx="39" cy="30" r="22.5" strokeDasharray="0.5 2" />
      </g>
      <path d="M0 55H64V92H0Z" fill="#040507" opacity="0.94" />
      <path d="M0 55.6H20L23 54H41L44 55.6H64" fill="none" stroke="#dfe6f0" strokeWidth="0.6" />
      <path d="M0 71H64" stroke="#dfe6f0" strokeWidth="0.25" opacity="0.35" />
      <path d="M22 88.4H42" stroke="#dfe6f0" strokeWidth="0.7" strokeLinecap="round" opacity="0.75" />
      <path d={CORNERS} fill="none" stroke="#dfe6f0" strokeWidth="0.65" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

export function FutMini({ player, captain, score, side, label }: {
  player: FPlayer;
  captain?: boolean;
  /** Puntos de la casilla izquierda; sin ellos, los de toda la temporada */
  score?: ReactNode;
  /** La casilla de abajo; sin ella, el precio */
  side?: Cell;
  /** Lo que significa la cifra de la izquierda; sin él, «PTS» */
  label?: ReactNode | false;
}) {
  const art = useArt();
  const [ref, scale] = useScale();
  const star = useContext(StarsContext).has(player.id);
  const name = cardName(player.name);
  const games = player.suspendedGames ?? 1;
  const points = score ?? player.points;
  /** Con tres cifras o más, la cifra encoge para no salirse */
  const long = String(typeof points === 'object' ? '' : points).length > 2;
  const cell = side ?? { value: millions(player.value), label: 'M€' };
  const word = <span className="text-[6px] font-extrabold uppercase tracking-wide opacity-70">{cell.label}</span>;
  return (
    <span ref={ref} className="relative block w-full select-none [-webkit-touch-callout:none] [&_img]:pointer-events-none" style={{ aspectRatio: `${CARD_W} / ${CARD_H}` }}>
      <span
        className="absolute left-0 top-0 block origin-top-left overflow-hidden rounded-[6px] p-[1.4px]"
        style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, background: 'linear-gradient(155deg, #f1f5fb, #737d8e 22%, #2a2f39 48%, #11141a 66%, #8a94a6 100%)' }}
      >
        <span className="absolute inset-[1.4px] block overflow-hidden rounded-[4.8px] bg-[#06070a]">
          <Backdrop />
          <span className="absolute block [mask-image:linear-gradient(to_bottom,black_80%,transparent_99%)]" style={{ left: 13, top: 4.5, width: 48, height: 48 }}>
            <PlayerPortrait player={art(player)} size={48} bare />
          </span>
        </span>

        <span className="absolute flex w-[18px] flex-col items-center leading-none text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.8)]" style={{ left: 5.5, top: 7 }}>
          <b className={`display flex h-[16px] items-center italic leading-none ${long ? 'text-[12.5px]' : 'text-[17px]'}`}>{points}</b>
          {label !== false && <span className="text-[5.5px] font-extrabold uppercase tracking-wide opacity-70">{label ?? t('PTS')}</span>}
          <b className="display mt-[2.5px] rounded-[2px] bg-[#e8edf5] px-[2.5px] py-[1px] text-[7px] uppercase leading-[7.5px] text-[#06070a] [text-shadow:none]">{t(player.position)}</b>
          <span className="mt-[2px] grid h-[11px] place-items-center"><TeamCrest team={player.team} size={11} /></span>
        </span>
        {/* Sancionado: la tarjeta roja arriba a la derecha, con los partidos dentro si son más de uno */}
        {player.suspended && (
          <span
            role="img"
            aria-label={games > 1 ? `${t('Sancionado')} · ${games}` : t('Sancionado')}
            className="display absolute z-30 grid h-[12.5px] w-[9px] rotate-[7deg] place-items-center rounded-[1.5px] border-[0.6px] border-white/85 text-[8.5px] leading-none text-white shadow-[0_0_7px_rgb(255_30_60/0.9)] [text-shadow:0_0.5px_1px_#000]"
            style={{ right: 5.5, top: 5, background: 'linear-gradient(160deg, #ff4d5f, #d10a26 55%, #8f0518)' }}
          >
            {games > 1 ? games : ''}
          </span>
        )}
        {star && <span aria-label={t('Estrella de su club')} className="absolute z-10 text-[10px] leading-none text-white [text-shadow:0_1px_3px_#000]" style={{ right: 5, top: player.suspended ? 19.5 : 4.5 }}>★</span>}
        {captain && <span aria-label={t('Capitán')} className="display absolute z-30 grid size-[11px] place-items-center rounded-[3px] bg-volt text-[8px] leading-none text-night shadow-[0_0_8px_rgb(0_245_140/0.9)]" style={{ right: 5, top: 42 }}>C</span>}

        <span className="absolute inset-x-[5px] block text-center" style={{ top: 56.5 }}>
          <Name name={name} color="#ffffff" />
          {/* La casilla: precio o rival */}
          <span className="mt-[2.5px] flex h-[12.5px] items-center justify-center gap-[2px] rounded-[3px] border border-white/10 bg-white/[0.07] px-[3px] leading-none text-white">
            {cell.labelFirst && word}
            <b className="display flex items-center text-[10px] leading-none">{cell.value}</b>
            {!cell.labelFirst && word}
          </span>
        </span>
      </span>
    </span>
  );
}
