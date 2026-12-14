/* El sobre antes de abrirse: de metal, tiembla cada vez más fuerte y revienta en un fogonazo.
   Con `flare`, como en el EA FC: sube por un túnel de luz, la luz se tiñe del color de la mejor carta y revienta en ese color. */
import { motion } from 'framer-motion';
import { t } from '../i18n';
import { PackArt } from './PackArt';

/** Cuánto tarda en reventar, en segundos */
export const TEAR = 0.65;
/** El sobre del FUT Draft, con su túnel de luz y el color de la mejor carta: más largo */
export const FLARE_TEAR = 2.3;

/** El color del sobre según para qué hueco sea */
const FOIL: Record<string, [string, string]> = {
  captain: ['#f5b73b', '#7a4f0a'],
  starter: ['#00f58c', '#064e3b'],
  bench: ['#38bdf8', '#0c3a63'],
  reserve: ['#a78bfa', '#2e1a66'],
};

export function DraftPack({ tone, onSkip, kind: forced, foil, flare }: {
  tone: string;
  onSkip: () => void;
  kind?: 'captain';
  /** Los colores de un sobre de la tienda */
  foil?: [string, string];
  /** El color de la mejor carta del sobre: la luz lo enseña antes de abrirlo */
  flare?: string;
}) {
  const kind = forced ?? (tone === t('Capitán') ? 'captain' : tone === t('Banquillo') ? 'bench' : tone === t('Reserva') ? 'reserve' : 'starter');
  const [light, dark] = foil ?? FOIL[kind];
  if (flare) return <FlarePack tone={tone} onSkip={onSkip} foil={[light, dark]} flare={flare} />;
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
        className="relative block w-44"
        initial={{ y: 60, scale: 0.7, opacity: 0 }}
        animate={{ y: 0, opacity: 1, scale: [0.8, 1, 1, 1.18], rotate: [0, -3, 3, -5, 5, -8, 8, 0] }}
        transition={{ duration: TEAR }}
      >
        <PackArt foil={[light, dark]} name={tone} shine={false} />
        {/* El brillo que lo recorre justo antes de romperse */}
        <span aria-hidden className="absolute inset-0 overflow-hidden">
          <motion.span className="absolute inset-y-0 w-16 -skew-x-12 bg-white/45 blur-md" initial={{ left: '-40%' }} animate={{ left: '140%' }} transition={{ duration: TEAR * 0.85, ease: 'easeInOut' }} />
        </span>
      </motion.span>
      {/* El fogonazo justo al romperse */}
      <motion.span aria-hidden className="pointer-events-none fixed inset-0 bg-white" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0.9] }} transition={{ duration: TEAR, times: [0, 0.78, 1] }} />
    </button>
  );
}

/** Los momentos del sobre del EA FC, en fracciones de su duración */
const AT = { rise: 0.22, tint: 0.5, burst: 0.88 };

function FlarePack({ tone, onSkip, foil, flare }: { tone: string; onSkip: () => void; foil: [string, string]; flare: string }) {
  const d = FLARE_TEAR;
  return (
    <button type="button" onClick={onSkip} aria-label={t('Abriendo el sobre…')} className="relative mx-auto mt-4 grid h-80 w-full place-items-center pc:h-[26rem]">
      {/* El pasillo: suelo y techo en perspectiva que corren hacia ti, con líneas de luz que se tiñen del color de la mejor carta */}
      <span aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden [perspective:420px]">
        {(['floor', 'ceiling'] as const).map((side) => (
          <span key={side} className={`absolute left-1/2 h-[120vh] w-[260vmax] ${side === 'floor' ? 'top-1/2 origin-top [transform:translateX(-50%)_rotateX(78deg)]' : 'bottom-1/2 origin-bottom [transform:translateX(-50%)_rotateX(-78deg)]'}`}>
            <motion.span
              className="absolute inset-0"
              style={{ backgroundImage: 'repeating-linear-gradient(to bottom, var(--lane) 0 3px, transparent 3px 90px), repeating-linear-gradient(to right, var(--lane) 0 2px, transparent 2px 14vmax)', maskImage: `linear-gradient(${side === 'floor' ? 'to bottom' : 'to top'}, transparent, #000 25%, #000 60%, transparent)` }}
              initial={{ backgroundPositionY: '0px', opacity: 0, ['--lane' as string]: '#ffffff55' }}
              animate={{ backgroundPositionY: side === 'floor' ? '-1080px' : '1080px', opacity: [0, 0.9, 0.9, 1], ['--lane' as string]: ['#ffffff55', '#ffffff55', `${flare}cc`, `${flare}ff`] }}
              transition={{ duration: d, ease: 'easeIn', opacity: { duration: d, times: [0, AT.rise, AT.tint, 1] }, ['--lane' as string]: { duration: d, times: [0, AT.tint, AT.tint + 0.08, 1] } }}
            />
          </span>
        ))}
      </span>
      {/* Haces de luz que suben desde el suelo, blancos y luego del color de la mejor carta */}
      <span aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
        {[-30, -18, -7, 7, 18, 30].map((x, i) => (
          <motion.span
            key={x}
            className="absolute bottom-0 h-[130%] w-[7vmin] origin-bottom blur-xl"
            style={{ left: `calc(50% + ${x}vmin)`, background: 'linear-gradient(to top, #fff, transparent 75%)' }}
            initial={{ opacity: 0, scaleY: 0.2, rotate: x * 0.6 }}
            animate={{ opacity: [0, 0.35, 0.3, 0.55, 0], scaleY: [0.2, 1, 1, 1.1, 1.2], rotate: [x * 0.6, x * 0.6, x * 0.45, x * 0.3, x * 0.3] }}
            transition={{ duration: d, times: [0, AT.rise, AT.tint, AT.burst, 1], delay: i * 0.03 }}
          />
        ))}
        {[-30, -18, -7, 7, 18, 30].map((x, i) => (
          <motion.span
            key={`c${x}`}
            className="absolute bottom-0 h-[130%] w-[8vmin] origin-bottom blur-xl"
            style={{ left: `calc(50% + ${x}vmin)`, background: `linear-gradient(to top, ${flare}, transparent 80%)`, rotate: `${x * 0.3}deg` }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0, 0.85, 1] }}
            transition={{ duration: d, times: [0, AT.tint, AT.burst, 1], delay: i * 0.03 }}
          />
        ))}
        {/* El suelo encendido */}
        <motion.span
          className="absolute -bottom-[20vmin] left-1/2 h-[45vmin] w-[90vmin] -translate-x-1/2 rounded-[50%] blur-3xl"
          initial={{ backgroundColor: '#ffffff', opacity: 0 }}
          animate={{ backgroundColor: ['#ffffff', '#ffffff', flare, flare], opacity: [0, 0.35, 0.6, 0.9] }}
          transition={{ duration: d, times: [0, AT.tint, AT.tint + 0.08, 1] }}
        />
      </span>

      {/* El halo detrás del sobre, que cambia al color de la mejor carta */}
      <motion.span
        aria-hidden
        className="absolute size-72 rounded-full blur-3xl"
        initial={{ backgroundColor: foil[0], opacity: 0, scale: 0.6 }}
        animate={{ backgroundColor: [foil[0], foil[0], flare, flare], opacity: [0, 0.45, 0.8, 1], scale: [0.6, 0.9, 1.1, 1.6] }}
        transition={{ duration: d, times: [0, AT.tint, AT.tint + 0.06, 1] }}
      />
      {/* Rayos que giran cada vez más rápido */}
      <motion.span
        aria-hidden
        className="absolute size-[34rem] rounded-full"
        style={{ background: `repeating-conic-gradient(from 0deg, ${flare}88 0deg 4deg, transparent 4deg 20deg)`, maskImage: 'radial-gradient(circle, #000, transparent 62%)' }}
        initial={{ opacity: 0, rotate: 0 }}
        animate={{ opacity: [0, 0, 0.7, 1], rotate: 240 }}
        transition={{ duration: d, times: [0, AT.tint, AT.burst, 1], rotate: { duration: d, ease: 'easeIn' } }}
      />

      <motion.span
        className="relative block w-44 pc:w-52"
        initial={{ y: 240, scale: 0.6, opacity: 0 }}
        animate={{
          y: [240, 0, -6, 0, -10],
          opacity: [0, 1, 1, 1, 1],
          scale: [0.6, 1, 1, 1.04, 1.25],
          rotate: [0, 0, 0, -2, 2, -4, 4, -7, 7, 0],
        }}
        transition={{
          duration: d,
          times: [0, AT.rise, AT.tint, AT.burst - 0.1, 1],
          ease: 'easeOut',
          rotate: { duration: d, times: [0, AT.tint, 0.58, 0.63, 0.68, 0.73, 0.78, 0.83, 0.88, 1] },
        }}
      >
        <PackArt foil={foil} name={tone} shine={false} />
        {/* El contorno se enciende del color de la mejor carta */}
        <motion.span
          aria-hidden
          className="pointer-events-none absolute -inset-1 rounded-2xl"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0, 1, 1] }}
          transition={{ duration: d, times: [0, AT.tint, AT.tint + 0.08, 1] }}
          style={{ boxShadow: `0 0 26px 6px ${flare}, inset 0 0 18px ${flare}` }}
        />
        {/* Los brillos que lo recorren antes de romperse */}
        <span aria-hidden className="absolute inset-0 overflow-hidden">
          <motion.span className="absolute inset-y-0 w-16 -skew-x-12 bg-white/50 blur-md" initial={{ left: '-40%' }} animate={{ left: ['-40%', '-40%', '140%', '140%'] }} transition={{ duration: d, times: [0, AT.rise, AT.tint, 1] }} />
          <motion.span className="absolute inset-y-0 w-20 -skew-x-12 blur-md" style={{ background: `${flare}cc` }} initial={{ left: '-40%' }} animate={{ left: ['-40%', '-40%', '140%'] }} transition={{ duration: d, times: [0, AT.tint + 0.05, AT.burst] }} />
        </span>
      </motion.span>

      {/* Revienta en el color de la mejor carta */}
      <motion.span aria-hidden className="pointer-events-none fixed inset-0" style={{ background: `radial-gradient(circle at 50% 50%, #fff, ${flare} 35%, ${flare}55 70%)` }} initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1] }} transition={{ duration: d, times: [0, AT.burst, 1] }} />
    </button>
  );
}

/** El pasillo de luz sin fin, de un color: el fondo de la salida a escena de una gran carta */
export function Tunnel({ color, still }: { color: string; still?: boolean }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden [perspective:420px]">
      {(['floor', 'ceiling'] as const).map((side) => (
        <span key={side} className={`absolute left-1/2 h-[120vh] w-[260vmax] ${side === 'floor' ? 'top-1/2 origin-top [transform:translateX(-50%)_rotateX(78deg)]' : 'bottom-1/2 origin-bottom [transform:translateX(-50%)_rotateX(-78deg)]'}`}>
          <motion.span
            className="absolute inset-0 opacity-70"
            style={{ backgroundImage: `repeating-linear-gradient(to bottom, ${color} 0 3px, transparent 3px 90px), repeating-linear-gradient(to right, ${color}aa 0 2px, transparent 2px 14vmax)`, maskImage: `linear-gradient(${side === 'floor' ? 'to bottom' : 'to top'}, transparent, #000 25%, #000 60%, transparent)` }}
            animate={still ? undefined : { backgroundPositionY: side === 'floor' ? ['0px', '-90px'] : ['0px', '90px'] }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
          />
        </span>
      ))}
    </span>
  );
}

