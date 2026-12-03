/*
 * El escenario de los lanzamientos (penaltis y faltas): un estadio de noche con portería de red
 * con fondo, y unos futbolistas dibujados con los colores de su club y, si hay foto, su cara.
 * Todo comparte las mismas medidas: la portería va de -50 a 50 y mide 40 de alto, sobre la línea y = 0.
 */
import { motion } from 'framer-motion';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { photoOf } from '../data/live/portraits';
import { teamById } from '../data/teams';
import { useArt } from '../lib/fantasy';
import type { FPlayer } from '../lib/fantasy';
import { PlayerPortrait } from './club';

export const VIEW = { x: -60, y: -60, w: 120, h: 104 };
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

/** El escenario. Con `zoom`, la cámara se acerca a ese punto, como en la repetición de un gol. */
export function Stadium({ children, overlay, colors = [], zoom }: { children: ReactNode; /** Lo que no se amplía: carteles */ overlay?: ReactNode; colors?: string[]; zoom?: { x: number; y: number } }) {
  return (
    <div className="card relative mx-auto w-full overflow-hidden !rounded-3xl" style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}>
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{ scale: zoom ? [1, 1.28, 1.22] : 1 }}
        transition={zoom ? { delay: 0.85, duration: 1.2, times: [0, 0.4, 1] } : { duration: 0.3 }}
        style={{ transformOrigin: zoom ? `${pctX(zoom.x)}% ${pctY(zoom.y)}%` : '50% 50%' }}
      >
        <Backdrop colors={colors} />
        {children}
      </motion.div>
      {overlay}
      {/* Viñeta de retransmisión */}
      <span aria-hidden className="pointer-events-none absolute inset-0 z-50 shadow-[inset_0_0_50px_rgb(0_0_0/0.65)]" />
    </div>
  );
}

export type Pose = 'ready' | 'left' | 'right' | 'up' | 'wall' | 'run';

const W = 60;
const H = 100;

/** Brazos y piernas de cada postura: [brazo izq, brazo der, guante izq, guante der, pierna izq, pierna der] */
const POSES: Record<Pose, { arms: [string, string]; hands: [number, number][]; legs: [string, string] }> = {
  ready: { arms: ['M19 40Q8 45 6 55', 'M41 40Q52 45 54 55'], hands: [[6, 58], [54, 58]], legs: ['M24 66L17 80L16 95', 'M36 66L43 80L44 95'] },
  left: { arms: ['M19 40Q9 25 10 9', 'M41 40Q30 22 22 8'], hands: [[10, 6], [22, 5]], legs: ['M25 66L24 81L28 95', 'M36 66L45 79L53 90'] },
  right: { arms: ['M19 40Q30 22 38 8', 'M41 40Q51 25 50 9'], hands: [[38, 5], [50, 6]], legs: ['M24 66L15 79L7 90', 'M35 66L36 81L32 95'] },
  up: { arms: ['M19 40Q13 24 17 8', 'M41 40Q47 24 43 8'], hands: [[17, 5], [43, 5]], legs: ['M25 66L22 81L24 95', 'M35 66L38 81L36 95'] },
  wall: { arms: ['M19 40Q14 55 27 61', 'M41 40Q46 55 33 61'], hands: [[27, 61], [33, 61]], legs: ['M26 66L24 81L24 96', 'M34 66L36 81L36 96'] },
  run: { arms: ['M19 40Q8 44 7 32', 'M41 40Q53 49 51 61'], hands: [[7, 31], [51, 62]], legs: ['M25 66L12 76L9 90', 'M35 66L45 79L43 96'] },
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

/** Un futbolista de cuerpo entero con los colores de su club; la cara, la suya si hay foto. */
export function Figure({ team, player, pose, keeper, colors, number }: { team: string; player?: FPlayer; pose: Pose; keeper?: boolean; colors?: [string, string]; number?: number }) {
  const art = useArt();
  const [ref, scale] = useScale();
  const id = useId().replace(/:/g, '');
  const [main, second] = colors ?? teamById(team).colors;
  const worn = number ?? player?.number;
  const shirt = main;
  const trim = second.toLowerCase() === main.toLowerCase() ? '#ffffff' : second;
  const look = POSES[pose];
  const face = !!player && !!photoOf(player.id);
  const skin = '#d9a47c';
  const limb = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <span ref={ref} aria-hidden className="relative block w-full select-none [&_img]:pointer-events-none" style={{ aspectRatio: `${W} / ${H}` }}>
      <span className="absolute left-0 top-0 block origin-top-left" style={{ width: W, height: H, transform: `scale(${scale})` }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0.4">
              <stop offset="0" stopColor="#000" stopOpacity="0.35" />
              <stop offset="0.45" stopColor="#fff" stopOpacity="0.14" />
              <stop offset="1" stopColor="#000" stopOpacity="0.4" />
            </linearGradient>
          </defs>
          {/* Piernas: piel, medias y botas */}
          {look.legs.map((d, i) => (
            <g key={i}>
              <path d={d} {...limb} stroke="#05070b" strokeWidth="9.4" />
              <path d={d} {...limb} stroke={skin} strokeWidth="7.4" />
              <path d={d} {...limb} stroke={trim} strokeWidth="7.6" strokeDasharray="0 15 40" />
              <path d={`M${d.split('L').at(-1)}h${i ? 4 : -4}`} {...limb} stroke="#0b0f19" strokeWidth="6" />
            </g>
          ))}
          {/* Pantalón */}
          <path d="M19 56h22l3 15-10 1-4-8-4 8-10-1z" fill={trim} stroke="#05070b" strokeWidth="1" />
          <path d="M19 56h22l3 15-10 1-4-8-4 8-10-1z" fill={`url(#${id}s)`} />
          {/* Brazos, con manga y guante o mano */}
          {look.arms.map((d, i) => (
            <g key={i}>
              <path d={d} {...limb} stroke="#05070b" strokeWidth="9" />
              <path d={d} {...limb} stroke={keeper ? shirt : skin} strokeWidth="7" />
              <path d={d} {...limb} stroke={shirt} strokeWidth="7.4" strokeDasharray="13 60" />
              {keeper ? (
                <g transform={`translate(${look.hands[i][0]} ${look.hands[i][1]})`}>
                  <circle r="6.2" fill="#f8fafc" stroke="#05070b" strokeWidth="1.1" />
                  <path d="M-3.4 1.6h6.8" stroke="#00f58c" strokeWidth="2.2" strokeLinecap="round" />
                </g>
              ) : (
                <circle cx={look.hands[i][0]} cy={look.hands[i][1]} r="3.4" fill={skin} stroke="#05070b" strokeWidth="0.8" />
              )}
            </g>
          ))}
          {/* Camiseta */}
          <path d="M23 33q7 4 14 0l8 4 1 9-5 2-1 10H20l-1-10-5-2 1-9z" fill={shirt} stroke="#05070b" strokeWidth="1.1" />
          <path d="M23 33q7 4 14 0l8 4 1 9-5 2-1 10H20l-1-10-5-2 1-9z" fill={`url(#${id}s)`} />
          <path d="M23 33q7 6 14 0" fill="none" stroke={trim} strokeWidth="2.2" />
          {!!worn && <text x="30" y="52" textAnchor="middle" fontSize="12" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif" fill="#fff" stroke="#05070b" strokeWidth="2.4" paintOrder="stroke">{worn}</text>}
          {/* Cabeza dibujada: se ve si no hay foto y mientras llega */}
          <circle cx="30" cy="19" r="13.4" fill={skin} stroke="#05070b" strokeWidth="0.9" />
          <path d="M17.5 16q2-12 12.500-11.500T42.5 16q-5-5-12.5-4.5T17.5 16z" fill="#3b2a1f" />
          <path d="M25 21h.2M35 21h.2M26 26q4 2.600 8 0" stroke="#2a1a12" strokeWidth="1.7" strokeLinecap="round" fill="none" />
        </svg>
        {face && (
          <span className="absolute overflow-hidden rounded-full border border-white/90 has-[img]:bg-[#1b2540] [&:not(:has(img))]:border-0" style={{ left: 16.6, top: 5.6, width: 26.8, height: 26.8 }}>
            <span className="absolute block" style={{ left: -10.3, top: -4 }}>
              <PlayerPortrait player={art(player!)} size={46} bare quiet />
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
