/* El marcador del draft: la valoración en su escudo, la química que se va llenando y la puntuación total. */
import { motion } from 'framer-motion';
import { t } from '../i18n';
import { spring } from '../lib/core';
import { MAX_CHEMISTRY } from '../logic/chemistry';
import { levelOf, type Level } from '../logic/tiers';
import { CountUp } from './ui';

/** Los tramos de la barra de química */
const BARS = 20;

const SHIELD: Record<Level, string> = {
  bronze: 'linear-gradient(160deg, #f2c9a0, #c97d3c 45%, #6b3d17)',
  silver: 'linear-gradient(160deg, #ffffff, #b8c4d6 45%, #5d6b82)',
  platinum: 'linear-gradient(160deg, #d9fff0, #34e0a1 45%, #127a5a)',
  gold: 'linear-gradient(160deg, #fff3c4, #f5b73b 45%, #9a6a12)',
  top: 'linear-gradient(160deg, #ffd9de, #ff4d6a 45%, #8a1226)',
};

export function DraftBoard({ rating, chemistry, filled, total, compact }: { rating: number; chemistry: number; filled: number; total: number; /** En una sola franja, sobre el campo a pantalla completa */ compact?: boolean }) {
  if (compact) {
    return (
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5 rounded-2xl border border-white/[0.1] bg-white/[0.05] px-2.5 py-1.5 pc:gap-5 pc:px-4">
        <span aria-label={`${t('Valoración')} ${rating}`} className="grid size-11 place-items-center text-night pc:size-14" style={{ background: SHIELD[levelOf(rating)], clipPath: 'polygon(50% 0, 100% 14%, 100% 68%, 50% 100%, 0 68%, 0 14%)' }}>
          <span className="display -mt-0.5 -translate-x-[0.09em] text-[1.5rem] italic leading-none pc:text-[2rem]"><CountUp value={rating} /></span>
        </span>
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-1.5 text-[11px] font-extrabold uppercase pc:gap-2 pc:text-sm pc:tracking-wider">
            <span className="truncate text-volt">{t('Química')} <CountUp value={chemistry} /><span className="hidden pc:inline">/{MAX_CHEMISTRY}</span></span>
            <span className="shrink-0 text-ink">{filled}/{total}</span>
          </div>
          <div aria-hidden className="mt-1.5 flex gap-[2px]">
            {Array.from({ length: BARS }, (_, i) => ({ i, on: i < Math.round((chemistry * BARS) / MAX_CHEMISTRY) })).map(({ i, on }) => (
              <span key={i} className={`h-2.5 min-w-0 flex-1 -skew-x-12 rounded-[1px] pc:h-3.5 ${on ? 'bg-volt shadow-[0_0_8px_rgb(0_245_140/0.8)]' : 'bg-white/25'}`} />
            ))}
          </div>
        </div>
        <div className="text-center">
          <p className="display -translate-x-[0.09em] text-[1.9rem] italic leading-none text-gold drop-shadow-[0_0_14px_rgb(245_183_59/0.7)] pc:text-[2.6rem]"><CountUp value={rating + chemistry} /></p>
          <p className="text-[8px] font-extrabold uppercase tracking-widest text-muted">{t('Total')}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="@container">
    <div className="card grid grid-cols-[auto_1fr_auto] items-center gap-3 !p-3 @[30rem]:gap-7 @[30rem]:!p-6">
      <div className="text-center">
        <motion.div
          key={levelOf(rating)}
          initial={{ rotateY: 180, scale: 0.7 }}
          animate={{ rotateY: 0, scale: 1 }}
          transition={spring}
          className="grid size-[4.5rem] place-items-center text-night drop-shadow-[0_6px_10px_rgb(0_0_0/0.6)] @[30rem]:size-28"
          style={{ background: SHIELD[levelOf(rating)], clipPath: 'polygon(50% 0, 100% 14%, 100% 68%, 50% 100%, 0 68%, 0 14%)' }}
        >
          <span className="display -mt-1 -translate-x-[0.09em] text-[2.4rem] italic leading-none @[30rem]:text-[3.9rem]"><CountUp value={rating} /></span>
        </motion.div>
        <p className="mt-1 text-[9px] font-extrabold uppercase tracking-widest text-muted @[30rem]:mt-2 @[30rem]:text-xs">{t('Valoración')}</p>
      </div>

      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-volt @[30rem]:text-sm">{t('Química')}</p>
          <p className="display text-2xl italic text-volt @[30rem]:text-5xl"><CountUp value={chemistry} /><span className="text-sm not-italic text-faint @[30rem]:text-xl">/{MAX_CHEMISTRY}</span></p>
        </div>
        {/* Los tramos se encienden en cadena */}
        <div aria-hidden className="mt-1 flex gap-[2px] @[30rem]:mt-3 @[30rem]:gap-1">
          {Array.from({ length: BARS }, (_, i) => ({ i, on: i < Math.round((chemistry * BARS) / MAX_CHEMISTRY) })).map(({ i, on }) => (
            <motion.span
              key={i}
              className={`h-4 min-w-0 flex-1 -skew-x-12 rounded-[1px] @[30rem]:h-6 ${on ? 'bg-volt shadow-[0_0_8px_rgb(0_245_140/0.8)]' : 'bg-white/10'}`}
              initial={false}
              animate={{ scaleY: on ? [1.7, 1] : 1 }}
              transition={{ delay: i * 0.015 }}
            />
          ))}
        </div>
        <p className="mt-1.5 text-[10px] font-extrabold uppercase tracking-widest text-muted @[30rem]:mt-2.5 @[30rem]:text-xs">{t('Cartas')} {filled}/{total}</p>
      </div>

      <div className="text-center">
        <p className="display -translate-x-[0.09em] text-[3rem] italic leading-none text-gold drop-shadow-[0_0_18px_rgb(245_183_59/0.7)] @[30rem]:text-[5.25rem]"><CountUp value={rating + chemistry} /></p>
        <p className="mt-1 text-[9px] font-extrabold uppercase tracking-widest text-muted @[30rem]:text-xs">{t('Total')}</p>
      </div>
    </div>
    </div>
  );
}
