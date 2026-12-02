/* Elegir formación como en FIFA: pantalla completa, focos, el campo que se recoloca y un lanzamiento con golpe de efecto. */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FORMATION_NAMES, type FormationName } from '../data/formations';
import { m, t } from '../i18n';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { vibrate } from '../lib/fx';
import { TacticalPitch } from './TacticalPitch';
import { ICON } from './ui';

const STYLE: Record<FormationName, string> = {
  '4-3-3': m('Ataque por las bandas'),
  '4-4-2': m('Clásica y equilibrada'),
  '4-2-3-1': m('Control del centro del campo'),
  '3-5-2': m('Dominio del medio y laterales largos'),
};

export function DraftIntro({ value, onChange, onConfirm, onExit }: {
  value: FormationName;
  onChange: (f: FormationName) => void;
  onConfirm: () => void;
  onExit: () => void;
}) {
  const [launching, setLaunching] = useState(false);
  const quiet = useReducedMotion();
  const index = FORMATION_NAMES.indexOf(value);

  const move = (step: number) => {
    onChange(FORMATION_NAMES[(index + step + FORMATION_NAMES.length) % FORMATION_NAMES.length]);
    play('reveal');
    vibrate(10);
  };
  const confirm = () => {
    if (launching) return;
    setLaunching(true);
    play('whistle');
    vibrate([40, 40, 90]);
  };

  // El golpe de efecto dura lo justo antes de enseñar el campo
  useEffect(() => {
    if (!launching) return;
    const timer = setTimeout(onConfirm, quiet ? 300 : 1900);
    return () => clearTimeout(timer);
  }, [launching]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') move(1);
      else if (e.key === 'ArrowLeft') move(-1);
      else if (e.key === 'Enter') confirm();
      else if (e.key === 'Escape') onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={t('Elige tu formación')}
      className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-[#04060a]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Focos de estadio que se cruzan */}
      {[
        { from: '8%', color: 'rgb(0 229 255 / 0.22)', rotate: [-18, -8] },
        { from: '92%', color: 'rgb(184 255 0 / 0.2)', rotate: [18, 8] },
        { from: '50%', color: 'rgb(245 183 59 / 0.2)', rotate: [-4, 4] },
      ].map((beam, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="pointer-events-none absolute -top-10 h-[120%] w-40 origin-top blur-2xl"
          style={{ left: beam.from, background: `linear-gradient(to bottom, ${beam.color}, transparent 75%)` }}
          animate={{ rotate: beam.rotate, opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 5 + i, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
        />
      ))}

      <div className="relative flex items-start justify-between px-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <div>
          <motion.p initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: 0.1 }} className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-gold">{t('Draft')}</motion.p>
          <motion.h2 initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.2 }} className="display text-4xl uppercase leading-none">{t('Elige tu formación')}</motion.h2>
        </div>
        <button type="button" onClick={onExit} aria-label={t('Salir')} className="grid size-11 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
          <X {...ICON} size={20} />
        </button>
      </div>

      {/* El campo se recoloca al cambiar: los puntos se deslizan a su sitio */}
      <motion.div
        className="relative mx-auto mt-3 w-[min(92%,calc((100dvh-23rem)/1.4))] flex-1"
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.35}
        onDragEnd={(_, info) => (Math.abs(info.offset.x) > 60 ? move(info.offset.x < 0 ? 1 : -1) : undefined)}
        initial={{ opacity: 0, y: 40, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ ...spring, delay: 0.25 }}
        style={{ touchAction: 'pan-y' }}
      >
        <div className="absolute -inset-4 -z-0 rounded-[2rem] blur-3xl" style={{ background: 'radial-gradient(circle, rgb(184 255 0 / 0.18), transparent 70%)' }} />
        <TacticalPitch formation={value} nodes={{}} pulse />
      </motion.div>

      <div className="relative px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 text-center">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => move(-1)} aria-label={t('Formación anterior')} className="grid size-12 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
            <ChevronLeft {...ICON} size={24} />
          </button>
          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait">
              <motion.div key={value} initial={{ opacity: 0, y: 16, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.18 }}>
                <p className="display text-6xl leading-none text-volt drop-shadow-[0_0_22px_rgb(184_255_0/0.55)]">{value}</p>
                <p className="mt-1 text-xs font-bold uppercase tracking-widest text-muted">{t(STYLE[value])}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <button type="button" onClick={() => move(1)} aria-label={t('Formación siguiente')} className="grid size-12 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
            <ChevronRight {...ICON} size={24} />
          </button>
        </div>
        <div className="mt-2 flex justify-center gap-1.5" aria-hidden>
          {FORMATION_NAMES.map((f) => <span key={f} className={`h-1.5 rounded-full transition-all ${f === value ? 'w-6 bg-volt' : 'w-1.5 bg-white/25'}`} />)}
        </div>
        <motion.button
          type="button"
          onClick={confirm}
          whileTap={{ scale: 0.96 }}
          animate={{ boxShadow: ['0 0 0 0 rgb(184 255 0 / 0.5)', '0 0 0 14px rgb(184 255 0 / 0)'] }}
          transition={{ duration: 1.6, repeat: Infinity }}
          className="display mt-3 flex min-h-14 w-full items-center justify-center rounded-2xl bg-volt text-2xl uppercase text-night"
        >
          {t('Confirmar formación')}
        </motion.button>
        <p className="mt-2 text-[11px] text-faint">{t('Desliza o usa las flechas para cambiar.')}</p>
      </div>

      <AnimatePresence>
        {launching && (
          <motion.div className="absolute inset-0 z-10 grid place-items-center bg-[#04060a]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <motion.span aria-hidden className="absolute inset-0 bg-white" initial={{ opacity: 0.85 }} animate={{ opacity: 0 }} transition={{ duration: 0.7 }} />
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                aria-hidden
                className="absolute size-40 rounded-full border-2 border-volt"
                initial={{ scale: 0.2, opacity: 0.9 }}
                animate={{ scale: 9, opacity: 0 }}
                transition={{ duration: 1.5, delay: 0.15 + i * 0.25, ease: 'easeOut' }}
              />
            ))}
            <div className="relative text-center">
              <motion.p initial={{ scale: 4, opacity: 0, filter: 'blur(14px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.2 }} className="display text-[5.5rem] uppercase leading-none text-ink">
                {t('Tu draft')}
              </motion.p>
              <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="display mt-2 text-5xl text-volt">{value}</motion.p>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.05 }} className="mt-3 text-xs font-extrabold uppercase tracking-[0.3em] text-gold">{t('Once cartas, once decisiones')}</motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>,
    document.getElementById('app-frame') ?? document.body,
  );
}
