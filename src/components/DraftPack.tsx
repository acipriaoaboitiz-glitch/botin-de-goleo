/* El sobre antes de abrirse: de metal, tiembla cada vez más fuerte y revienta en un fogonazo.
   Con `flare`, como en el EA FC: sube por un túnel de luz, la luz se tiñe del color de la mejor carta y revienta en ese color. */
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { PackArt } from './PackArt';

/** Cuánto tarda en reventar, en segundos */
export const TEAR = 0.65;
/** El sobre del FUT Draft, con su túnel de luz y el color de la mejor carta: más largo */
export const FLARE_TEAR = 1.8;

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
          <motion.span className="absolute inset-y-0 left-0 w-16 -skew-x-12 bg-white/45 blur-md will-change-transform" initial={{ x: '-150%' }} animate={{ x: '380%' }} transition={{ duration: TEAR * 0.85, ease: 'easeInOut' }} />
        </span>
      </motion.span>
      {/* El fogonazo justo al romperse */}
      <motion.span aria-hidden className="pointer-events-none fixed inset-0 bg-white" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0.9] }} transition={{ duration: TEAR, times: [0, 0.78, 1] }} />
    </button>
  );
}

/** Los momentos del sobre, en fracciones de su duración: sube, la luz se tiñe y revienta */
const AT = { rise: 0.2, tint: 0.42, burst: 0.86 };

/**
 * El túnel de los sobres del FIFA: marcos de luz que vienen del fondo y pasan a tu lado, cada vez más rápido.
 * Solo se mueven escala y opacidad, que hace la tarjeta gráfica: va fluido hasta en móviles modestos.
 */
const RINGS = 6;
function Rings({ color, speed, still }: { color: string; speed: number; still?: boolean }) {
  return (
    <>
      {Array.from({ length: RINGS }, (_, i) => (
        <motion.span
          key={i}
          className="absolute left-1/2 top-[46%] h-[62vmax] w-[100vmax] rounded-[3vmax] will-change-transform"
          // El brillo del marco va pintado con degradados (sin sombras difuminadas, que en pantallas grandes pesan)
          style={{ x: '-50%', y: '-50%', padding: '0.9vmax', background: `linear-gradient(${color}, ${color}) border-box`, WebkitMask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)', mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)', opacity: 0 }}
          initial={{ scale: 0.04, opacity: 0 }}
          animate={still ? { scale: 0.3 + i * 0.15, opacity: 0.4 } : { scale: [0.04, 1.15], opacity: [0, 0.9, 0.9, 0] }}
          transition={still ? undefined : { duration: speed, times: [0, 0.25, 0.8, 1], ease: 'easeIn', repeat: Infinity, delay: (i * speed) / RINGS }}
        />
      ))}
    </>
  );
}

export function Tunnel({ color, still, speed = 1.3 }: { color: string; still?: boolean; speed?: number }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* La luz al fondo del túnel */}
      <span className="absolute left-1/2 top-[46%] size-[40vmax] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(circle, ${color}aa, ${color}33 35%, transparent 65%)` }} />
      {/* Las aristas del túnel: líneas quietas desde el fondo hasta las esquinas */}
      <svg className="absolute inset-0 size-full opacity-50" viewBox="0 0 100 100" preserveAspectRatio="none">
        {[[0, 0], [100, 0], [0, 100], [100, 100], [0, 50], [100, 50], [50, 100], [25, 100], [75, 100]].map(([x, y]) => (
          <line key={`${x}-${y}`} x1="50" y1="46" x2={x} y2={y} stroke={color} strokeWidth="0.25" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 1.5 }} />
        ))}
      </svg>
      <Rings color={color} speed={speed} still={still} />
      {/* Las paredes se oscurecen hacia los bordes */}
      <span className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 60% at 50% 46%, transparent 40%, rgb(4 6 10 / 0.85) 100%)' }} />
    </span>
  );
}

function FlarePack({ tone, onSkip, foil, flare }: { tone: string; onSkip: () => void; foil: [string, string]; flare: string }) {
  const d = FLARE_TEAR;
  const [tinted, setTinted] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTinted(true), d * AT.tint * 1000);
    return () => clearTimeout(timer);
  }, [d]);
  return (
    <button type="button" onClick={onSkip} aria-label={t('Abriendo el sobre…')} className="relative mx-auto mt-4 grid h-80 w-full place-items-center pc:h-[26rem]">
      <span aria-hidden className="pointer-events-none fixed inset-0 bg-[#04060a]">
        {/* El túnel, blanco y, a mitad, de golpe del color de la mejor carta */}
        <Tunnel color={tinted ? flare : '#dfe8f7'} speed={1} />
        <motion.span className="absolute inset-0 bg-white" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0.55, 0] }} transition={{ duration: d, times: [0, AT.tint - 0.01, AT.tint, AT.tint + 0.08] }} />
      </span>

      {/* El halo detrás del sobre: blanco y luego del color de la mejor carta */}
      <motion.span aria-hidden className="absolute size-72 rounded-full" style={{ background: 'radial-gradient(circle, #ffffffaa, transparent 65%)' }} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: [0, 0.6, 0], scale: [0.6, 1, 1] }} transition={{ duration: d, times: [0, AT.tint, AT.tint + 0.05] }} />
      <motion.span aria-hidden className="absolute size-80 rounded-full" style={{ background: `radial-gradient(circle, ${flare}, ${flare}55 40%, transparent 68%)` }} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: [0, 0, 1, 1], scale: [0.8, 0.8, 1.1, 1.7] }} transition={{ duration: d, times: [0, AT.tint, AT.tint + 0.06, 1] }} />

      <motion.span
        className="relative block w-44 will-change-transform pc:w-52"
        initial={{ y: 260, scale: 0.55, opacity: 0 }}
        animate={{ y: [260, 0, 0, -8], opacity: [0, 1, 1, 1], scale: [0.55, 1, 1.03, 1.22], rotate: [0, 0, 0, -3, 3, -5, 5, -7, 7, 0] }}
        transition={{
          duration: d,
          times: [0, AT.rise, AT.burst - 0.12, 1],
          ease: 'easeOut',
          rotate: { duration: d, times: [0, AT.tint, 0.5, 0.56, 0.62, 0.68, 0.74, 0.8, 0.86, 1] },
        }}
      >
        <PackArt foil={foil} name={tone} shine={false} />
        {/* El contorno se enciende del color de la mejor carta */}
        <motion.span aria-hidden className="pointer-events-none absolute -inset-1.5 rounded-xl" style={{ boxShadow: `0 0 22px 6px ${flare}` }} initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1] }} transition={{ duration: d, times: [0, AT.tint, AT.tint + 0.06] }} />
        {/* El brillo que lo cruza */}
        <span aria-hidden className="absolute inset-0 overflow-hidden">
          <motion.span className="absolute inset-y-0 left-0 w-[40%] -skew-x-12 will-change-transform" style={{ background: `linear-gradient(90deg, transparent, ${flare}cc, transparent)` }} initial={{ x: '-120%' }} animate={{ x: ['-120%', '-120%', '320%'] }} transition={{ duration: d, times: [0, AT.tint, AT.burst] }} />
        </span>
      </motion.span>

      {/* Revienta en el color de la mejor carta */}
      <motion.span aria-hidden className="pointer-events-none fixed inset-0" style={{ background: `radial-gradient(circle at 50% 50%, #fff, ${flare} 35%, ${flare}88 75%)` }} initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1] }} transition={{ duration: d, times: [0, AT.burst, 1] }} />
    </button>
  );
}
