/* Las piezas que comparten el draft y «Mi equipo»: la pantalla completa, la carta sobre el césped y las filas de suplentes. */
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SPOT_LABEL, type Slot } from '../data/formations';
import type { GamePlayer } from '../data/pools';
import { m, t } from '../i18n';
import { spring } from '../lib/core';
import { MAX_PLAYER } from '../logic/chemistry';
import { FIT_COLOR, type Fit } from '../logic/positions';
import type { Want } from '../logic/draft';
import { fitIn } from '../logic/squad';
import { DraftCard } from './DraftCard';
import { ICON } from './ui';

/** El equipo a pantalla completa. En el ordenador, la cabecera y los mandos comparten fila y todo va a lo ancho: así el campo es lo más grande posible. */
export function TeamScreen({ onBack, board, help, actions, children }: { onBack: () => void; board: ReactNode; help?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return createPortal(
    <div className="game fixed inset-0 z-[45] flex flex-col bg-[#05080d] pt-[env(safe-area-inset-top)]">
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(90% 55% at 50% 0%, rgb(0 245 140 / 0.16), transparent 70%)' }} />
      <header className="relative flex w-full shrink-0 flex-wrap items-center gap-x-2 px-2 pt-2 lg:flex-nowrap lg:gap-x-3 lg:px-4 lg:pb-2">
        <button type="button" onClick={onBack} aria-label={t('Volver')} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
          <ArrowLeft {...ICON} size={20} />
        </button>
        <div className="min-w-0 flex-1">{board}</div>
        {help}
        {actions && <div className="flex w-full gap-2 py-1.5 lg:w-[34rem] lg:shrink-0 lg:py-0">{actions}</div>}
      </header>
      {children}
    </div>,
    document.getElementById('app-frame') ?? document.body,
  );
}

/** Lo que se pide en cada hueco */
export const PICK: Record<Want, string> = {
  POR: m('Elige un portero'),
  DEF: m('Elige un defensa'),
  MED: m('Elige un centrocampista'),
  DEL: m('Elige un delantero'),
  DFC: m('Elige un defensa central'),
  LD: m('Elige un lateral derecho'),
  LI: m('Elige un lateral izquierdo'),
  MCD: m('Elige un mediocentro defensivo'),
  MC: m('Elige un mediocentro'),
  MCO: m('Elige un mediocentro ofensivo'),
  MD: m('Elige un medio derecho'),
  MI: m('Elige un medio izquierdo'),
  ED: m('Elige un extremo derecho'),
  EI: m('Elige un extremo izquierdo'),
  DC: m('Elige un delantero centro'),
};

const FIT_TEXT: Record<Fit, string> = { green: m('en su puesto'), orange: m('en un puesto parecido'), red: m('fuera de su puesto') };

/** La química de un jugador (0 a 10) en rombos, de 0 a 3 */
const pips = (points: number) => (points >= MAX_PLAYER ? 3 : points >= 7 ? 2 : points >= 4 ? 1 : 0);

/** La carta completa sobre el césped, con su puesto debajo en verde, naranja o rojo. La química se ve en las líneas. */
export function PitchCard({ player, rating, slot, chemistry: points, selected, delay = 0, lifted, onGrab }: { player: GamePlayer; rating: number; slot: Slot; chemistry: number; selected: boolean; /** Lo que espera para caer al campo, en segundos */ delay?: number; /** Va en la mano */ lifted: boolean; onGrab?: (e: ReactPointerEvent<HTMLElement>) => void }) {
  const fit = fitIn(player, slot);
  return (
    <motion.span
      initial={{ y: -60, scale: 1.7, opacity: 0 }}
      animate={{ y: 0, scale: selected ? 1.14 : 1, opacity: lifted ? 0.3 : 1 }}
      transition={{ type: 'spring', stiffness: 310, damping: 23, delay }}
      onPointerDown={onGrab}
      className={`relative block w-full rounded-lg drop-shadow-[0_8px_8px_rgb(0_0_0/0.65)] ${onGrab ? 'cursor-grab touch-pan-y' : ''} ${selected ? 'ring-2 ring-volt shadow-[0_0_24px_rgb(0_245_140/0.8)]' : ''}`}
    >
      <DraftCard player={player} rating={rating} />
      {/* Su puesto en el color de cómo encaja y, al lado, su química en tres rombos, como en el EA FC */}
      <span aria-label={`${t(SPOT_LABEL[slot.spot!])}: ${t(FIT_TEXT[fit])}. ${t('Química')} ${points}/${MAX_PLAYER}`} className="mx-auto -mt-px flex w-fit items-center overflow-hidden rounded-full border border-night bg-[#06100b]/90 shadow-[0_2px_6px_rgb(0_0_0/0.6)]">
        <b className="display block px-1.5 text-[10px] leading-[14px] text-night transition-colors duration-500" style={{ background: FIT_COLOR[fit] }}>{t(SPOT_LABEL[slot.spot!])}</b>
        <span aria-hidden className="flex items-center gap-[2px] px-1">
          {[1, 2, 3].map((pip) => (
            <span key={pip} className={`block size-[6px] rotate-45 rounded-[1px] transition-colors duration-500 ${pips(points) >= pip ? 'bg-volt shadow-[0_0_4px_#00f58c]' : 'bg-white/20'}`} />
          ))}
        </span>
      </span>
    </motion.span>
  );
}

/** Una fila de suplentes: cada hueco vacío se toca para llenarlo y el abierto se marca. */
export function Depth({ label, strip, cards, blanks, keys, target, onOpen, onTap, onGrab, selected, lifted, rating, count, dropEmpty }: {
  label: string;
  /** Siempre en una tira horizontal (la pestaña de abajo) */
  strip?: boolean;
  cards: (GamePlayer | undefined)[];
  blanks: string[];
  keys: string[];
  target?: string;
  /** Sin él, los huecos no se pueden tocar */
  onOpen?: (key: string) => void;
  /** Tocar un fichado, para cambiarlo */
  onTap?: (key: string) => void;
  selected?: string;
  /** El hueco cuya carta va en la mano */
  lifted?: string;
  /** Coger un fichado para arrastrarlo */
  onGrab?: (key: string) => (e: ReactPointerEvent<HTMLElement>) => void;
  rating: (p: GamePlayer) => number;
  count: number;
  /** Los huecos vacíos también admiten una carta arrastrada */
  dropEmpty?: boolean;
}) {
  return (
    <div>
      <p className="px-1 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-muted pc:text-xs">{label}</p>
      {/* Del mismo tamaño que las cartas del campo: así no hay que bajar tanto */}
      <ul data-row={strip ? undefined : true} className={`flex gap-2 py-1.5 ${strip ? 'pc:gap-2.5' : 'no-scrollbar -mx-1 overflow-x-auto px-1 pc:grid pc:grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] pc:gap-3 pc:overflow-visible grande:grid-cols-7'}`}>
        {Array.from({ length: count }, (_, i) => cards[i]).map((p, i) => (
          <li key={keys[i]} data-drop={onOpen && (p || dropEmpty) ? keys[i] : undefined} className={`shrink-0 ${strip ? 'w-16 pc:w-[4.5rem] grande:w-[5.5rem]' : 'w-16 pc:w-auto pc:max-w-28'}`}>
            {p ? (
              <motion.button
                key={p.id}
                type="button"
                onClick={() => onTap?.(keys[i])}
                onPointerDown={onGrab?.(keys[i])}
                disabled={!onTap}
                aria-label={`${label}: ${p.name}`}
                aria-pressed={selected === keys[i]}
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: selected === keys[i] ? 1.06 : 1, opacity: lifted === keys[i] ? 0.3 : 1 }}
                transition={spring}
                className={`block w-full rounded-lg disabled:!cursor-default ${onGrab ? 'touch-pan-x' : ''} ${selected === keys[i] ? 'ring-2 ring-volt shadow-[0_0_18px_rgb(0_245_140/0.6)]' : ''}`}
              >
                <DraftCard player={p} rating={rating(p)} />
              </motion.button>
            ) : (
              <button
                type="button"
                onClick={() => onOpen?.(keys[i])}
                disabled={!onOpen}
                aria-label={`${label}: ${blanks[i]}`}
                className={`display grid w-full place-items-center rounded-lg border border-dashed text-sm ${target === keys[i] || selected === keys[i] ? 'border-volt bg-volt/25 text-volt' : onOpen ? 'animate-pulse border-volt/60 bg-volt/10 text-volt motion-reduce:animate-none' : 'border-white/20 bg-black/20 text-white/40'}`}
                style={{ aspectRatio: '64 / 92' }}
              >
                {blanks[i]}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** En el ordenador: suplentes y reservas siempre a la vista, en un panel al lado del campo */
export function BenchPanel({ count, total, hot, hint, children }: { count: number; total: number; /** Le faltan cartas y toca llenarlo */ hot?: boolean; hint?: string; children: ReactNode }) {
  return (
    <aside className="hidden w-[22rem] shrink-0 flex-col overflow-hidden rounded-3xl border border-white/[0.1] bg-[linear-gradient(165deg,rgb(0_245_140/0.09),rgb(10_15_26/0.92)_40%)] shadow-[0_20px_50px_-24px_rgb(0_0_0/0.9)] lg:flex ancho:w-[26rem]">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
        <span className="display text-xl uppercase italic">{t('Suplentes y reservas')}</span>
        <span className={`display rounded-full px-2.5 text-base leading-6 ${hot ? 'bg-volt text-night' : 'bg-white/10 text-ink'}`}>{count}/{total}</span>
      </div>
      <div className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3 [&_ul]:!grid [&_ul]:!grid-cols-4 [&_ul]:!gap-2.5 ancho:[&_ul]:!gap-3">{children}</div>
      {hint && <p className="border-t border-white/[0.08] px-4 py-2.5 text-center text-[11px] text-muted">{hint}</p>}
    </aside>
  );
}
