/* El sobre antes de abrirse: de metal, tiembla cada vez más fuerte y revienta en un fogonazo. */
import { motion } from 'framer-motion';
import { t } from '../i18n';

/** Cuánto tarda en reventar, en segundos */
export const TEAR = 0.65;

/** El color del sobre según para qué hueco sea */
const FOIL: Record<string, [string, string]> = {
  captain: ['#f5b73b', '#7a4f0a'],
  starter: ['#00f58c', '#064e3b'],
  bench: ['#38bdf8', '#0c3a63'],
  reserve: ['#a78bfa', '#2e1a66'],
};

export function DraftPack({ tone, onSkip, kind: forced, foil }: { tone: string; onSkip: () => void; kind?: 'captain'; /** Los colores de un sobre de la tienda */ foil?: [string, string] }) {
  const kind = forced ?? (tone === t('Capitán') ? 'captain' : tone === t('Banquillo') ? 'bench' : tone === t('Reserva') ? 'reserve' : 'starter');
  const [light, dark] = foil ?? FOIL[kind];
  return (
    <button type="button" onClick={onSkip} aria-label={t('Abriendo el sobre…')} className="relative mx-auto mt-6 grid h-72 w-full place-items-center">
      <motion.span aria-hidden className="absolute size-64 rounded-full blur-3xl" style={{ background: light }} animate={{ opacity: [0.2, 0.55, 0.35, 0.9], scale: [0.7, 1, 0.9, 1.35] }} transition={{ duration: TEAR }} />
      {/* Rayos que giran por detrás */}
      <motion.span
        aria-hidden
        className="absolute size-[30rem] rounded-full opacity-50"
        style={{ background: `repeating-conic-gradient(from 0deg, ${light}66 0deg 5deg, transparent 5deg 22deg)`, maskImage: 'radial-gradient(circle, #000, transparent 62%)' }}
        animate={{ rotate: 90 }}
        transition={{ duration: TEAR + 0.2, ease: 'easeIn' }}
      />
      <motion.span
        className="relative block h-64 w-44 overflow-hidden rounded-2xl border-2 border-white/50"
        style={{ background: `linear-gradient(145deg, ${light}, ${dark} 55%, ${light} 100%)`, boxShadow: `0 0 50px ${light}` }}
        initial={{ y: 60, scale: 0.7, opacity: 0 }}
        animate={{ y: 0, opacity: 1, scale: [0.8, 1, 1, 1.18], rotate: [0, -3, 3, -5, 5, -8, 8, 0] }}
        transition={{ duration: TEAR }}
      >
        <span aria-hidden className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(60deg, #fff 0 2px, transparent 2px 14px)' }} />
        <motion.span aria-hidden className="absolute inset-y-0 w-16 -skew-x-12 bg-white/45 blur-md" initial={{ left: '-40%' }} animate={{ left: '140%' }} transition={{ duration: TEAR * 0.85, ease: 'easeInOut' }} />
        <span className="absolute inset-x-0 top-0 h-5 border-b-2 border-dashed border-white/60 bg-white/20" />
        <span className="relative grid h-full place-content-center justify-items-center gap-3">
          <img src="./icon.svg" alt="" className="size-24 rounded-2xl shadow-2xl" />
          <span className="display text-2xl uppercase italic text-white [text-shadow:0_2px_6px_#000]">{tone}</span>
        </span>
      </motion.span>
      {/* El fogonazo justo al romperse */}
      <motion.span aria-hidden className="pointer-events-none fixed inset-0 bg-white" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0.9] }} transition={{ duration: TEAR, times: [0, 0.78, 1] }} />
    </button>
  );
}
