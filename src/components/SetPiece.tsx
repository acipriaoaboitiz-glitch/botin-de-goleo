/*
 * El escenario de los lanzamientos (penaltis y faltas): un estadio de noche con portería de red
 * con fondo, y unos futbolistas dibujados con los colores de su club y, si hay foto, su cara.
 * Todo comparte las mismas medidas: la portería va de -50 a 50 y mide 40 de alto, sobre la línea y = 0.
 */
import { motion } from 'framer-motion';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { photoOf } from '../data/live/portraits';
import { teamById } from '../data/teams';
import { keeperShirt, realKit } from '../data/realKits';
import { useArt } from '../lib/fantasy';
import type { FPlayer } from '../lib/fantasy';
import { PlayerPortrait } from './club';

export const VIEW = { x: -60, y: -54, w: 120, h: 92 };
export const VIEWBOX = `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`;
export const pctX = (x: number) => ((x - VIEW.x) / VIEW.w) * 100;
export const pctY = (y: number) => ((y - VIEW.y) / VIEW.h) * 100;

const CROWD = ['#f5b73b', '#38bdf8', '#e2e8f0', '#ff2e4c', '#64748b', '#334155', '#00f58c'];

/** Cielo, focos, dos gradas con banderas, vallas, césped en perspectiva y la portería. */
function Backdrop({ colors }: { colors: string[] }) {
  const id = useId().replace(/:/g, '');
  const post = { fill: 'none', stroke: '#f8fafc', strokeLinecap: 'round' as const };
  const crowd = [...colors, ...colors, ...CROWD];
  return (
    <svg viewBox={VIEWBOX} className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#02040b" />
          <stop offset="1" stopColor="#1a2c55" />
        </linearGradient>
        <radialGradient id={`${id}light`}>
          <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="0.16" stopColor="#d6e6ff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#cfe0ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}beam`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cfe0ff" stopOpacity="0.2" />
          <stop offset="1" stopColor="#cfe0ff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}grass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a3320" />
          <stop offset="1" stopColor="#1d7d46" />
        </linearGradient>
        <radialGradient id={`${id}pool`}>
          <stop offset="0" stopColor="#d9ffe8" stopOpacity="0.22" />
          <stop offset="1" stopColor="#d9ffe8" stopOpacity="0" />
        </radialGradient>
        <pattern id={`${id}net`} width="3.2" height="3.2" patternUnits="userSpaceOnUse">
          <path d="M0 0H3.2M0 0V3.2" stroke="#fff" strokeOpacity="0.3" strokeWidth="0.22" fill="none" />
        </pattern>
      </defs>
      <rect x="-60" y="-60" width="120" height="60" fill={`url(#${id}sky)`} />
      {/* La cubierta del estadio */}
      <path d="M-60 -52Q0 -62 60 -52V-49Q0 -58 -60 -49Z" fill="#0c1530" />
      {/* Dos gradas llenas, separadas por una visera iluminada */}
      {Array.from({ length: 12 }, (_, row) => {
        const y = -46 + row * 3.3 + (row > 5 ? 1.6 : 0);
        return (
          <g key={row} opacity={0.28 + (row % 6) * 0.12}>
            <rect x="-60" y={y} width="120" height="3.3" fill={row % 2 ? '#0c1428' : '#111d37'} />
            {Array.from({ length: 52 }, (_, i) => (
              <g key={i} transform={`translate(${-59 + i * 2.32 + ((row * 17 + i * 7) % 5) * 0.22} ${y + 1.5 + ((i * 13 + row) % 4) * 0.2})`}>
                <circle r="0.66" fill="#c99474" />
                <path d="M-0.95 1.7a0.95 1.2 0 0 1 1.900 0z" fill={crowd[(i * 5 + row * 3) % crowd.length]} />
              </g>
            ))}
          </g>
        );
      })}
      <rect x="-60" y="-26.4" width="120" height="1.7" fill="#05101f" />
      <rect x="-60" y="-25.9" width="120" height="0.5" fill={colors[0] ?? '#00f58c'} opacity="0.9" />
      {/* Banderas que ondean */}
      {[-45, -20, 8, 33, 50].map((x, i) => (
        <motion.g key={x} style={{ transformBox: 'fill-box', transformOrigin: 'left bottom' }} animate={{ rotate: [-9, 9, -9], skewY: [0, 7, 0] }} transition={{ duration: 0.9 + i * 0.17, repeat: Infinity, ease: 'easeInOut' }}>
          <path d={`M${x} ${-9 - (i % 2) * 18}v-7`} stroke="#cbd5e1" strokeWidth="0.35" />
          <rect x={x} y={-16 - (i % 2) * 18} width="7" height="4.2" fill={colors[i % Math.max(1, colors.length)] ?? '#00f58c'} stroke="#05070b" strokeWidth="0.25" />
        </motion.g>
      ))}
      {/* Focos en las torres, con sus haces */}
      {[-49, 49].map((x) => (
        <g key={x}>
          <path d={`M${x} -54L${x - 24} 30H${x + 24}Z`} fill={`url(#${id}beam)`} />
          <circle cx={x} cy={-53} r="11" fill={`url(#${id}light)`} />
          {[-3.6, -1.2, 1.2, 3.6].map((d) => [-54.2, -51.8].map((y) => <circle key={`${d}${y}`} cx={x + d} cy={y} r="0.78" fill="#fff" />))}
        </g>
      ))}
      {/* Flashes de las cámaras */}
      {[[-30, -37], [14, -43], [37, -19], [-12, -15], [52, -33], [-51, -21]].map(([x, y], i) => (
        <motion.circle key={i} cx={x} cy={y} r="1" fill="#fff" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }} transition={{ duration: 0.3, repeat: Infinity, repeatDelay: 1.3 + i * 0.7, delay: i * 0.45 }} />
      ))}
      {/* Vallas luminosas */}
      <rect x="-60" y="-6.4" width="120" height="6.4" fill="#05101f" />
      {[-60, -20, 20].map((x, i) => (
        <g key={x}>
          <rect x={x + 0.5} y="-5.8" width="39" height="5.3" rx="0.6" fill={['#00a862', '#b9831c', '#0f6fb5'][i]} />
          <text x={x + 20} y="-1.9" textAnchor="middle" fontSize="3.6" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif" fill="#fff" letterSpacing="0.5">BOTÍN DE GOLEO</text>
          <motion.rect y="-5.8" width="6" height="5.3" fill="#fff" opacity="0.28" animate={{ x: [x + 0.5, x + 33.5] }} transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1.2 + i * 0.5 }} />
        </g>
      ))}
      {/* Césped cortado a franjas que se abren hacia quien lanza */}
      <rect x="-60" y="0" width="120" height="44" fill={`url(#${id}grass)`} />
      {Array.from({ length: 12 }, (_, i) => i % 2 === 0 && (
        <path key={i} d={`M${-60 + i * 10} 0h10L${-110 + (i + 1) * 18.4} 44h-18.4Z`} fill="#fff" opacity="0.055" />
      ))}
      {[4, 10, 18, 30].map((y, i) => <rect key={y} x="-60" y={y} width="120" height={2 + i * 2} fill="#000" opacity="0.07" />)}
      <ellipse cx="0" cy="16" rx="52" ry="20" fill={`url(#${id}pool)`} />
      <g stroke="#fff" strokeOpacity="0.6" strokeWidth="0.5" fill="none">
        <path d="M-60 0.4H60" />
        <path d="M-54 0L-66 18H66L54 0" />
        <path d="M-30 0L-33.5 6.8H33.5L30 0" />
        <path d="M-18 18Q0 33 18 18" />
        <path d="M-60 41Q0 36 60 41" strokeOpacity="0.2" />
      </g>
      <ellipse cx="0" cy="25.4" rx="2" ry="0.85" fill="#fff" opacity="0.9" />
      {/* La red con fondo: el techo y los costados caen hacia atrás */}
      <g>
        <path d="M-50 -40H50L44 -33V-3.5H-44V-33Z" fill="#02060e" opacity="0.5" />
        <path d="M-44 -33H44V-3.5H-44Z" fill={`url(#${id}net)`} />
        <path d="M-50 -40H50L44 -33H-44Z" fill={`url(#${id}net)`} />
        <path d="M-50 -40L-44 -33V-3.5L-50 0ZM50 -40L44 -33V-3.5L50 0Z" fill={`url(#${id}net)`} />
        <path d="M-50 -40L-44 -33V-3.5L-50 0M50 -40L44 -33V-3.5L50 0M-44 -33H44M-44 -3.5H44" stroke="#cbd5e1" strokeOpacity="0.55" strokeWidth="0.35" fill="none" />
      </g>
      {/* Postes y larguero, con su sombra */}
      <path d="M-50 0.8V-39.2H50V0.8" {...post} stroke="#000" strokeOpacity="0.45" strokeWidth="2.4" transform="translate(0.6 0.4)" />
      <path d="M-50 0.6V-40H50V0.6" {...post} strokeWidth="2.1" />
      <path d="M-49.5 0.4V-39.5H49.5" {...post} stroke="#fff" strokeWidth="0.55" />
    </svg>
  );
}

/**
 * El escenario. Con `zoom`, la cámara se acerca a ese punto, como en la repetición de un gol;
 * con `shake`, tiembla (sin salirse nunca del marco). `hud` va encima y no se amplía: el marcador.
 */
export function Stadium({ children, overlay, hud, colors = [], zoom, shake }: { children: ReactNode; /** Lo que no se amplía: carteles */ overlay?: ReactNode; hud?: ReactNode; colors?: string[]; zoom?: { x: number; y: number }; shake?: boolean }) {
  return (
    <div className="card relative mx-auto w-full overflow-hidden !rounded-3xl [contain:paint]" style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}>
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{ scale: zoom ? [1, 1.28, 1.22] : 1, x: shake ? [0, -6, 5, -3, 2, 0] : 0 }}
        transition={{
          scale: zoom ? { delay: 0.85, duration: 1.2, times: [0, 0.4, 1] } : { duration: 0.3 },
          x: { delay: 0.8, duration: 0.45 },
        }}
        style={{ transformOrigin: zoom ? `${pctX(zoom.x)}% ${pctY(zoom.y)}%` : '50% 50%' }}
      >
        <Backdrop colors={colors} />
        {children}
      </motion.div>
      {overlay}
      {hud && <div className="pointer-events-none absolute inset-x-0 top-0 z-[45] p-2">{hud}</div>}
      {/* Viñeta de retransmisión */}
      <span aria-hidden className="pointer-events-none absolute inset-0 z-50 shadow-[inset_0_0_40px_rgb(0_0_0/0.6)]" />
    </div>
  );
}

/** Un lado del marcador de la tele: escudo, nombre y lo que lleva. */
export function ScoreBug({ left, right, middle, below }: { left: ReactNode; right?: ReactNode; middle: ReactNode; below?: ReactNode }) {
  return (
    <div className="mx-auto w-fit max-w-full">
      <div className="flex items-stretch overflow-hidden rounded-lg border border-white/15 bg-[#05070b]/85 text-[11px] font-extrabold uppercase shadow-[0_6px_18px_rgb(0_0_0/0.5)] backdrop-blur-sm">
        <div className="flex min-w-0 items-center gap-1.5 px-2 py-1">{left}</div>
        <div className="display flex items-center bg-white px-2.5 text-lg italic tabular-nums text-night">{middle}</div>
        {right && <div className="flex min-w-0 items-center gap-1.5 px-2 py-1">{right}</div>}
      </div>
      {below && <div className="mt-1 flex justify-center">{below}</div>}
    </div>
  );
}

export type Pose = 'ready' | 'left' | 'right' | 'up' | 'wall' | 'run';

const W = 60;
const H = 100;

/**
 * Brazos y piernas de cada postura, con proporciones de futbolista (la cabeza es un octavo del cuerpo).
 * Hombros en y = 23, cadera en y = 60 y pies en y = 96.
 */
const POSES: Record<Pose, { arms: [string, string]; hands: [number, number][]; legs: [string, string] }> = {
  ready: { arms: ['M19 24Q11 34 12 45', 'M41 24Q49 34 48 45'], hands: [[12, 47], [48, 47]], legs: ['M26 60L23 78L22 95', 'M34 60L37 78L38 95'] },
  left: { arms: ['M19 24Q12 12 8 2', 'M41 24Q31 10 21 2'], hands: [[8, 0], [21, 0]], legs: ['M26 60L26 78L29 95', 'M34 60L43 76L51 88'] },
  right: { arms: ['M19 24Q29 10 39 2', 'M41 24Q48 12 52 2'], hands: [[39, 0], [52, 0]], legs: ['M26 60L17 76L9 88', 'M34 60L34 78L31 95'] },
  up: { arms: ['M19 24Q14 10 17 0', 'M41 24Q46 10 43 0'], hands: [[17, -2], [43, -2]], legs: ['M26 60L24 78L25 95', 'M34 60L36 78L35 95'] },
  wall: { arms: ['M19 24Q15 42 27 53', 'M41 24Q45 42 33 53'], hands: [[27, 54], [33, 54]], legs: ['M27 60L26 78L26 96', 'M33 60L34 78L34 96'] },
  run: { arms: ['M19 24Q9 28 5 19', 'M41 24Q50 33 52 44'], hands: [[5, 18], [52, 45]], legs: ['M26 60L18 74L13 88', 'M34 60L37 78L35 96'] },
};

function useScale() {
  const ref = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current!;
    const update = () => el.offsetWidth && setScale(el.offsetWidth / W);
    update();
    const watch = new ResizeObserver(update);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, scale] as const;
}

/** Si un color es claro (para escribir encima en oscuro). */
const light = (hex: string) => {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.62;
};

/** El apellido, como va a la espalda. */
const backName = (name?: string) => (name ?? '').trim().split(/\s+/).at(-1)?.toUpperCase().slice(0, 11) ?? '';

/**
 * Un futbolista de cuerpo entero con los colores de su club. De frente lleva su cara si hay foto;
 * con `back` se le ve de espaldas, con el apellido y el dorsal, como el que lanza en la tele.
 */
export function Figure({ team, player, pose, keeper, colors, number, back }: { team: string; player?: FPlayer; pose: Pose; keeper?: boolean; colors?: [string, string]; number?: number; back?: boolean }) {
  const art = useArt();
  const [ref, scale] = useScale();
  const id = useId().replace(/:/g, '');
  const [main, second] = colors ?? teamById(team).colors;
  const worn = number ?? player?.number;
  // La equipación real de esta temporada si la tenemos (no la del portero, que viste distinto)
  const real = !colors && !keeper ? realKit(team) : undefined;
  const shirt = real?.body ?? (keeper && !colors ? keeperShirt(team) : main);
  const sleeves = [real?.left ?? shirt, real?.right ?? shirt];
  const trim = second.toLowerCase() === shirt.toLowerCase() ? (light(shirt) ? '#0b0f19' : '#ffffff') : second;
  const look = POSES[pose];
  /** Letras de la espalda: claras sobre camiseta oscura y al revés */
  const ink2 = light(shirt) ? '#0b0f19' : '#ffffff';
  const face = !back && !!player && !!photoOf(player.id);
  const skin = '#c98f6b';
  const hair = '#2a1c14';
  const ink = '#05070b';
  const limb = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const glove = keeper ? '#f1f5f9' : skin;
  return (
    <span ref={ref} aria-hidden className="relative block w-full select-none [&_img]:pointer-events-none" style={{ aspectRatio: `${W} / ${H}` }}>
      <span className="absolute left-0 top-0 block origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible">
          <defs>
            {/* Luz del foco desde arriba a la izquierda */}
            <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0.3">
              <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.38" />
            </linearGradient>
            <clipPath id={`${id}t`}><path d="M21.6 20.4Q30 18.8 38.4 20.4L38.6 33.4L38.4 49.5H21.6L21.4 33.4Z" /></clipPath>
            <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.3" />
            </linearGradient>
          </defs>
          {/* Sombra en el césped */}
          {pose !== 'left' && pose !== 'right' && <ellipse cx="30" cy="97" rx="15" ry="2.6" fill="#000" opacity="0.35" />}
          {/* Piernas: piel, medias con su franja y botas */}
          {look.legs.map((d, i) => (
            <g key={i}>
              <path d={d} {...limb} stroke={ink} strokeWidth="7.6" />
              <path d={d} {...limb} stroke={skin} strokeWidth="6" />
              <path d={d} {...limb} stroke={keeper ? shirt : trim} strokeWidth="6.2" strokeDasharray="0 19 40" />
              <path d={d} {...limb} stroke={`url(#${id}l)`} strokeWidth="6" />
              <path d={`M${d.split('L').at(-1)}h${i ? 3.5 : -3.5}`} {...limb} stroke="#0b0f19" strokeWidth="4.6" />
              <path d={`M${d.split('L').at(-1)}h${i ? 3.5 : -3.5}`} {...limb} stroke={keeper ? '#00f58c' : '#f8fafc'} strokeWidth="1" strokeOpacity="0.8" />
            </g>
          ))}
          {/* Pantalón */}
          <path d="M22 48H38L40.5 61L31 62.5L30 56L29 62.5L19.5 61Z" fill={keeper ? ink : trim} stroke={ink} strokeWidth="0.9" strokeLinejoin="round" />
          <path d="M22 48H38L40.5 61L31 62.5L30 56L29 62.5L19.5 61Z" fill={`url(#${id}s)`} />
          {/* Brazos: manga corta (larga el portero), y mano o guante */}
          {look.arms.map((d, i) => (
            <g key={i}>
              <path d={d} {...limb} stroke={ink} strokeWidth="6.6" />
              <path d={d} {...limb} stroke={keeper ? shirt : skin} strokeWidth="5" />
              {!keeper && <path d={d} {...limb} stroke={sleeves[i]} strokeWidth="5.4" strokeDasharray="9 60" />}
              <circle cx={look.hands[i][0]} cy={look.hands[i][1]} r={keeper ? 4 : 2.7} fill={glove} stroke={ink} strokeWidth="0.8" />
              {keeper && <path d={`M${look.hands[i][0] - 2.2} ${look.hands[i][1] + 1}h4.4`} stroke="#00f58c" strokeWidth="1.4" strokeLinecap="round" />}
            </g>
          ))}
          {/* Camiseta, con hombros y cintura */}
          <path d="M20 21.5Q30 19 40 21.5L44.5 26L42 34.5L38.6 33.4L38.4 49.5H21.6L21.4 33.4L18 34.5L15.5 26Z" fill={shirt} stroke={ink} strokeWidth="0.9" strokeLinejoin="round" />
          {/* Mangas y dibujo de la camiseta real */}
          {real && (
            <>
              <path d="M20 21.5L15.5 26L18 34.5L21.4 33.4L22 22Z" fill={sleeves[0]} />
              <path d="M40 21.5L44.5 26L42 34.5L38.6 33.4L38 22Z" fill={sleeves[1]} />
              {real.pattern && <image href={real.pattern} x="20.6" y="19.6" width="18.8" height="30.4" preserveAspectRatio="none" clipPath={`url(#${id}t)`} />}
            </>
          )}
          <path d="M20 21.5Q30 19 40 21.5L44.5 26L42 34.5L38.6 33.4L38.4 49.5H21.6L21.4 33.4L18 34.5L15.5 26Z" fill="none" stroke={ink} strokeWidth="0.9" strokeLinejoin="round" />
          <path d="M20 21.5Q30 19 40 21.5L44.5 26L42 34.5L38.6 33.4L38.4 49.5H21.6L21.4 33.4L18 34.5L15.5 26Z" fill={`url(#${id}s)`} />
          {/* Ribetes de manga y cuello */}
          {!keeper && <path d="M15.8 26.6L18.3 33.8M44.2 26.6L41.7 33.8" stroke={trim} strokeWidth="1.2" />}
          {back ? (
            <>
              <path d="M25.5 20.6Q30 22 34.5 20.6" fill="none" stroke={trim} strokeWidth="1.3" />
              {!!player?.name && <text x="30" y="29.2" textAnchor="middle" fontSize="4.6" fontWeight="800" letterSpacing="0.2" fontFamily="'Barlow Condensed', sans-serif" fill={ink2}>{backName(player.name)}</text>}
              {!!worn && <text x="30" y="44.5" textAnchor="middle" fontSize="15" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif" fill={ink2} stroke={trim} strokeWidth="0.7" paintOrder="stroke">{worn}</text>}
            </>
          ) : (
            <>
              <path d="M25.5 20.6Q30 25 34.5 20.6" fill="none" stroke={trim} strokeWidth="1.3" />
              {!!worn && <text x="33.5" y="31" textAnchor="middle" fontSize="6" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif" fill={trim}>{worn}</text>}
            </>
          )}
          {/* Cuello y cabeza */}
          <path d="M27.5 16.5V21M32.5 16.5V21" stroke={skin} strokeWidth="3.2" />
          <rect x="27.3" y="16" width="5.4" height="5" fill={skin} />
          <ellipse cx="30" cy="10.5" rx="6.4" ry="7.4" fill={skin} stroke={ink} strokeWidth="0.8" />
          {back ? (
            <path d="M23.6 11Q23 3 30 3T36.4 11Q36 16.5 30 17Q24 16.5 23.6 11Z" fill={hair} />
          ) : (
            <>
              <path d="M23.7 9.5Q24 3 30 3T36.3 9.5Q33.5 6.4 30 6.4T23.7 9.5Z" fill={hair} />
              <path d="M24.2 13Q30 18.6 35.8 13" fill="none" stroke="#000" strokeOpacity="0.18" strokeWidth="1.6" />
            </>
          )}
        </svg>
        {face && (
          <span className="absolute overflow-hidden rounded-full border-[0.6px] border-white/80 has-[img]:bg-[#1b2540] [&:not(:has(img))]:border-0" style={{ left: 23.2, top: 2.8, width: 13.6, height: 15 }}>
            <span className="absolute block" style={{ left: -5.2, top: -1.6 }}>
              <PlayerPortrait player={art(player!)} size={24} bare quiet />
            </span>
          </span>
        )}
      </span>
    </span>
  );
}

/** Dónde queda una figura: centrada en `x`, con los pies en `y` y `w` de ancho, en medidas del campo. */
export const place = (x: number, y: number, w: number) => ({ left: `${pctX(x - w / 2)}%`, top: `${pctY(y - (w * H) / W)}%`, width: `${(w / VIEW.w) * 100}%` });

/** El balón, dibujado en las medidas del campo con centro en el origen. */
export function BallArt({ r }: { r: number }) {
  return (
    <g>
      <circle r={r} fill="#f8fafc" stroke="#05070b" strokeWidth={r * 0.13} />
      <path d={`M0 ${-r * 0.42}L${r * 0.4} ${-r * 0.13}L${r * 0.25} ${r * 0.34}H${-r * 0.25}L${-r * 0.4} ${-r * 0.13}Z`} fill="#05070b" />
      {[0, 72, 144, 216, 288].map((a) => (
        <path key={a} transform={`rotate(${a})`} d={`M0 ${-r * 0.42}V${-r * 0.7}M${-r * 0.27} ${-r * 0.93}L0 ${-r * 0.7}L${r * 0.27} ${-r * 0.93}`} fill="none" stroke="#05070b" strokeWidth={r * 0.12} />
      ))}
      <circle r={r * 0.92} fill="none" stroke="#000" strokeOpacity="0.18" strokeWidth={r * 0.16} />
    </g>
  );
}
