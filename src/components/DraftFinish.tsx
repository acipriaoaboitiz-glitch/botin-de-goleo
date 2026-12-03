/* El draft, finalizado: el rótulo, las tres cifras que suben una tras otra, las figuras de la plantilla y a jugar. */
import { animate, motion, useReducedMotion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { celebrate, vibrate } from '../lib/fx';
import { DraftCard } from './DraftCard';
import { Button, ICON } from './ui';

/** En qué momento entra cada cosa, en milisegundos: valoración, química, total, figuras y botón */
const STEPS = [450, 1000, 1550, 2150, 2850];

function Count({ to, quiet }: { to: number; quiet: boolean }) {
  const [shown, setShown] = useState(quiet ? to : 0);
  useEffect(() => {
    if (quiet) return setShown(to);
    const controls = animate(0, to, { duration: 0.6, ease: 'easeOut', onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [to, quiet]);
  return <>{shown}</>;
}

export function DraftFinish({ rating, chemistry, stars, onDone }: {
  rating: number;
  chemistry: number;
  /** Las mejores cartas de la plantilla, de mayor a menor */
  stars: { player: GamePlayer; rating: number }[];
  onDone: () => void;
}) {
  const reduced = useReducedMotion();
  const quiet = !!reduced || document.documentElement.hasAttribute('data-saver');
  const [step, setStep] = useState(quiet ? STEPS.length : 0);

  useEffect(() => {
    play('whistle');
    vibrate([40, 40, 90]);
    if (quiet) return;
    const timers = STEPS.map((at, i) => setTimeout(() => {
      setStep((s) => Math.max(s, i + 1));
      if (i === 2) celebrate('goal', true);
      else if (i < 2) vibrate(25);
    }, at));
    return () => timers.forEach(clearTimeout);
  }, []);

  const figure = (shown: boolean, label: string, value: number, tone: string, size: string) => (
    <motion.div className="min-w-0 flex-1" initial={false} animate={shown ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 2.2, y: -20 }} transition={spring}>
      <p className={`display -translate-x-[0.06em] italic leading-none ${size} ${tone}`}>{shown ? <Count to={value} quiet={quiet} /> : 0}</p>
      <p className="mt-1 text-[10px] font-extrabold uppercase tracking-widest text-muted">{label}</p>
    </motion.div>
  );

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={t('Draft completado')}
      className="fixed inset-0 z-[75] flex flex-col items-center justify-center overflow-y-auto bg-[#04060a] px-4 py-6 text-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      // Un toque salta la espera
      onClick={() => setStep(STEPS.length)}
    >
      {!quiet && (
        <>
          <motion.span aria-hidden className="pointer-events-none fixed inset-0 bg-white" initial={{ opacity: 0.85 }} animate={{ opacity: 0 }} transition={{ duration: 0.6 }} />
          <motion.span aria-hidden className="pointer-events-none fixed left-1/2 top-1/2 size-[160vmax] -translate-x-1/2 -translate-y-1/2 opacity-40" style={{ background: 'repeating-conic-gradient(from 0deg, rgb(245 183 59 / 0.22) 0 6deg, transparent 6deg 18deg)', maskImage: 'radial-gradient(circle, black 10%, transparent 62%)' }} animate={{ rotate: 360 }} transition={{ duration: 40, repeat: Infinity, ease: 'linear' }} />
        </>
      )}

      <div className="relative m-auto w-full max-w-2xl">
        <motion.div initial={quiet ? false : { scale: 3.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 230, damping: 18, delay: quiet ? 0 : 0.1 }}>
          <Trophy {...ICON} size={44} className="mx-auto text-gold drop-shadow-[0_0_20px_rgb(245_183_59/0.8)]" />
          <h2 className="display mt-2 text-5xl uppercase italic leading-none text-ink pc:text-7xl">{t('Draft completado')}</h2>
        </motion.div>

        <div className="mx-auto mt-7 flex max-w-md items-end gap-2">
          {figure(step >= 1, t('Valoración'), rating, 'text-ink', 'text-6xl')}
          {figure(step >= 2, t('Química'), chemistry, 'text-volt', 'text-6xl')}
          {figure(step >= 3, t('Total'), rating + chemistry, 'text-gold drop-shadow-[0_0_22px_rgb(245_183_59/0.8)]', 'text-7xl')}
        </div>

        <ul className="mt-8 flex justify-center gap-1.5 pc:gap-4">
          {stars.map((s, i) => (
            <motion.li key={s.player.id} className="min-w-0 max-w-28 flex-1" initial={false} animate={step >= 4 ? { opacity: 1, y: 0, rotate: 0, scale: 1 } : { opacity: 0, y: 80, rotate: (i - 2) * 14, scale: 0.6 }} transition={{ ...spring, delay: quiet ? 0 : i * 0.08 }}>
              <DraftCard player={s.player} rating={s.rating} />
            </motion.li>
          ))}
        </ul>

        <motion.div className="mt-8" initial={false} animate={step >= 5 ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }} style={{ pointerEvents: step >= 5 ? 'auto' : 'none' }}>
          <Button className="mx-auto w-full max-w-sm !min-h-14 !text-lg uppercase" onClick={onDone}>{t('Jugar el torneo')}</Button>
        </motion.div>
      </div>
    </motion.div>,
    document.getElementById('app-frame') ?? document.body,
  );
}
