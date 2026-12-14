/* Elegir formación como en FIFA: pantalla completa, focos, cinco alineaciones a la vista, el campo que se recoloca y un lanzamiento con golpe de efecto. */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { DRAFT_SHAPES, shapeParts, type DraftShape } from '../data/formations';
import { t } from '../i18n';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { vibrate } from '../lib/fx';
import { TacticalPitch } from './TacticalPitch';
import { ICON } from './ui';

/** Cuántos juegan en cada línea: de las filas del dibujo, no de su nombre */
const lines = (shape: DraftShape) => {
  const count = (role: string) => DRAFT_SHAPES[shape].filter((s) => s.role === role).length;
  return t('Defensas {d} · Medios {c} · Delanteros {a}', { d: count('DEF'), c: count('MED'), a: count('DEL') });
};

/** «4-3-3 contención» */
export const shapeName = (shape: DraftShape) => {
  const { base, variant } = shapeParts(shape);
  return variant ? `${base} ${t(variant)}` : base;
};

/** La formación en pequeño: un campo con un punto por jugador. */
function Mini({ shape, active, onPick }: { shape: DraftShape; active: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={active}
      aria-label={shapeName(shape)}
      className={`min-w-0 rounded-xl border p-1 text-center transition-colors ${active ? 'border-volt bg-volt/15 shadow-[0_0_18px_rgb(0_245_140/0.35)]' : 'border-white/15 bg-white/[0.05]'}`}
    >
      <span className="relative block aspect-[10/14] w-full overflow-hidden rounded-md bg-[#0a1d13] bajo:aspect-square enano:aspect-[10/8]">
        <span aria-hidden className="absolute inset-x-[8%] top-1/2 h-px bg-white/15" />
        {DRAFT_SHAPES[shape].map((s) => (
          <span key={s.id} aria-hidden className={`absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full ${s.role === 'POR' ? 'bg-gold' : active ? 'bg-volt' : 'bg-white/80'}`} style={{ left: `${s.x}%`, top: `${s.y}%` }} />
        ))}
      </span>
      <b className={`display mt-1 block whitespace-nowrap text-[13px] leading-none pc:text-[15px] ${active ? 'text-volt' : 'text-ink'}`}>{shapeParts(shape).base}</b>
      <span className="block h-[11px] truncate text-[9px] font-bold leading-[11px] tracking-tight text-muted">{shapeParts(shape).variant ? t(shapeParts(shape).variant!) : ''}</span>
    </button>
  );
}

export function DraftIntro({ value, options, onChange, onConfirm, onExit }: {
  value: DraftShape;
  /** Las alineaciones a elegir, todas a la vista */
  options: DraftShape[];
  onChange: (f: DraftShape) => void;
  onConfirm: () => void;
  onExit: () => void;
}) {
  const [launching, setLaunching] = useState(false);
  const quiet = useReducedMotion();
  const index = options.indexOf(value);

  const move = (step: number) => {
    onChange(options[(index + step + options.length) % options.length]);
    play('reveal');
    vibrate(10);
  };
  const confirm = () => {
    if (launching) return;
    setLaunching(true);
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
          <motion.h2 initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.2 }} className="display text-4xl uppercase leading-none bajo:text-3xl">{t('Elige tu formación')}</motion.h2>
        </div>
        <button type="button" onClick={onExit} aria-label={t('Salir')} className="grid size-11 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
          <X {...ICON} size={20} />
        </button>
      </div>

      {/* En el ordenador, el campo a un lado y las formaciones al otro */}
      <div className="flex min-h-0 flex-1 flex-col pc:flex-row pc:items-center pc:justify-center pc:gap-14">
      {/* En el móvil el campo se mide con el hueco que dejan el título y los botones, para que nada se corte */}
      <div className="flex min-h-0 w-full flex-1 items-center justify-center pt-3 [container-type:size] pc:contents">
      {/* El campo se recoloca al cambiar: los puntos se deslizan a su sitio */}
      <motion.div
        className="relative w-[min(86cqw,calc(100cqh/1.4))] pc:w-[min(42vw,calc((100dvh-9rem)/1.4))] pc:flex-none"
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
        <TacticalPitch slots={DRAFT_SHAPES[value]} nodes={{}} pulse />
      </motion.div>
      </div>

      <div className="relative px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 text-center pc:w-[30rem] pc:flex-none pc:px-0 pc:pb-4">
        <div className="min-h-[3.25rem] bajo:min-h-[2.75rem] enano:min-h-0">
          <AnimatePresence mode="wait">
            <motion.div key={value} initial={{ opacity: 0, y: 12, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}>
              <p className="display text-5xl leading-none text-volt drop-shadow-[0_0_22px_rgb(184_255_0/0.55)] bajo:text-4xl enano:text-3xl">
                {shapeParts(value).base}
                {shapeParts(value).variant && <span className="ml-2 text-xl uppercase text-gold">{t(shapeParts(value).variant!)}</span>}
              </p>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-muted enano:hidden">{lines(value)}</p>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-3 grid gap-1.5 enano:mt-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
          {options.map((shape) => (
            <Mini key={shape} shape={shape} active={shape === value} onPick={() => { if (shape !== value) { onChange(shape); play('reveal'); vibrate(10); } }} />
          ))}
        </div>
        <motion.button
          type="button"
          onClick={confirm}
          whileTap={{ scale: 0.96 }}
          className="display relative mt-3 flex min-h-14 w-full items-center justify-center rounded-2xl bg-volt text-2xl uppercase text-night enano:mt-2 enano:min-h-12"
        >
          {/* La onda que late alrededor del botón: solo escala y opacidad */}
          <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-[#b8ff00]" animate={{ scale: [1, 1.05], opacity: [0.6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }} />
          {t('Confirmar formación')}
        </motion.button>
        <p className="mt-2 text-[11px] text-faint bajo:hidden">{t('Toca una formación o desliza para cambiar.')}</p>
      </div>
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
              <motion.p initial={{ scale: 4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.2 }} className="display text-[5.5rem] uppercase leading-none text-ink">
                {t('Tu draft')}
              </motion.p>
              <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="display mt-2 text-5xl text-volt">{shapeName(value)}</motion.p>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.05 }} className="mt-3 text-xs font-extrabold uppercase tracking-[0.3em] text-gold">{t('Un sobre por puesto, sin repetir')}</motion.p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>,
    document.getElementById('app-frame') ?? document.body,
  );
}
