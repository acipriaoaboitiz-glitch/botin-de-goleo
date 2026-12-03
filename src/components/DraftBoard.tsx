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

export function DraftBoard({ rating, chemistry, filled, total }: { rating: number; chemistry: number; filled: number; total: number }) {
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
