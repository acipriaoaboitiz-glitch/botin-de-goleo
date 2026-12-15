/*
 * Iconos del draft: minimalistas, de línea fina y redondeada en un solo color (el del texto),
 * sin degradados ni volumen. La moneda sí va en dorado porque es la moneda.
 */
import { useId, type ReactNode } from 'react';

type Props = { className?: string };

/** Un degradado con su id propio, para que varios iconos en pantalla no se pisen */
const useIds = () => useId().replace(/:/g, '');

/** El lienzo común: 24×24, trazo de 1.75 con puntas redondas, color del texto */
const Line = ({ className, children }: Props & { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

/** Balón: círculo con el pentágono del centro y sus costuras */
export function IconBall({ className }: Props) {
  return (
    <Line className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8.2l3.6 2.6-1.4 4.2H9.8l-1.4-4.2z" fill="currentColor" stroke="none" />
      <path d="M12 8.2V3M15.6 10.8l4.9-1.6M14.2 15l3 4.2M9.8 15l-3 4.2M8.4 10.8L3.5 9.2" />
    </Line>
  );
}

/** Camiseta */
export function IconJersey({ className }: Props & { color?: [string, string]; number?: string }) {
  return (
    <Line className={className}>
      <path d="M9 3.5L4 6l-1.5 4.5 3 1V20.5h13v-9l3-1L20 6l-5-2.5a3 3 0 0 1-6 0z" />
    </Line>
  );
}

/** Sobre: una carta con su solapa y una chispa */
export function IconPack({ className }: Props & { color?: [string, string] }) {
  return (
    <Line className={className}>
      <rect x="5" y="3" width="12" height="18" rx="2" />
      <path d="M5 7.5h12" />
      <path d="M11 11.5l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2-1.5-1.4 2-.3z" />
      <path d="M20 3.5v3M18.5 5h3" />
    </Line>
  );
}

/** Colección: dos cartas, una detrás de otra */
export function IconCards({ className }: Props) {
  return (
    <Line className={className}>
      <rect x="8" y="4" width="11" height="16" rx="2" />
      <path d="M5.5 6.5l-.9.3a1.5 1.5 0 0 0-1 1.9l3.6 11a1.5 1.5 0 0 0 1.9 1l1.4-.5" />
      <circle cx="13.5" cy="10.5" r="2" />
      <path d="M10.8 16a3 3 0 0 1 5.4 0" />
    </Line>
  );
}

/** Partidos online: dos rayas que se cruzan (un duelo) */
export function IconVersus({ className }: Props) {
  return (
    <Line className={className}>
      <path d="M4 4l9 9M4 4v3.5M4 4h3.5M20 4l-9 9M20 4v3.5M20 4h-3.5" />
      <path d="M8 16l-3 3M16 16l3 3M6.5 14.5l3 3M17.5 14.5l-3 3" />
    </Line>
  );
}

/** Copa */
export function IconTrophy({ className }: Props) {
  return (
    <Line className={className}>
      <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 4M17 6h2.5a2.5 2.5 0 0 1-2.6 4M12 14v3.5M8.5 20.5h7M9.5 20.5l.5-3h4l.5 3" />
    </Line>
  );
}

/** Mi equipo: campo visto desde arriba con once puntos en 4-3-3 */
export function MiniPitch({ className }: Props) {
  const dots: [number, number][] = [[12, 21], [4.5, 16.5], [9, 17], [15, 17], [19.5, 16.5], [7, 12], [12, 12.5], [17, 12], [6, 6.5], [12, 5], [18, 6.5]];
  return (
    <Line className={className}>
      <rect x="2" y="2" width="20" height="20" rx="2.5" />
      <path d="M2 12h20" opacity="0.4" />
      {dots.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" fill="currentColor" stroke="none" />)}
    </Line>
  );
}

/** La moneda del juego: dorada, con canto, relieve de estrella y brillo */
export function IconCoin({ className }: Props) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3b0" />
          <stop offset="0.45" stopColor="#ffc93c" />
          <stop offset="1" stopColor="#c27a0a" />
        </linearGradient>
        <linearGradient id={`${id}f`} x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffe17a" />
          <stop offset="1" stopColor="#e09412" />
        </linearGradient>
      </defs>
      {/* El canto */}
      <ellipse cx="32" cy="36" rx="27" ry="27" fill="#8a4f05" stroke="#3a2100" strokeWidth="3" />
      <circle cx="32" cy="31" r="27" fill={`url(#${id}c)`} stroke="#3a2100" strokeWidth="3" />
      <circle cx="32" cy="31" r="20" fill={`url(#${id}f)`} stroke="#a8650a" strokeWidth="2.5" />
      <path d="M32 18.5l3.8 7.7 8.5 1.2-6.2 6 1.5 8.4L32 37.8l-7.6 4 1.5-8.4-6.2-6 8.5-1.2z" fill="#b06a06" stroke="#7a4300" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M32 18.5l3.8 7.7 8.5 1.2-6.2 6" fill="none" stroke="#fff3b0" strokeWidth="1.2" opacity="0.8" />
      <path d="M14 22a20 20 0 0 1 12-11" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.75" />
      <circle cx="47" cy="14" r="2.2" fill="#fff" />
    </svg>
  );
}

/** El marcador de monedas: la moneda asomando por la izquierda y la cifra en oro, sobre una placa oscura con canto dorado */
export function CoinPill({ coins, big }: { coins: number; big?: boolean }) {
  return (
    <span
      className={`relative inline-flex items-center rounded-full border-2 border-[#ffc93c] ${big ? 'h-12 pl-12 pr-4' : 'h-9 pl-9 pr-3'}`}
      style={{ background: 'linear-gradient(180deg, #2a1d06, #120c02)', boxShadow: '0 4px 0 #6b3f04, inset 0 2px 0 rgb(255 225 122 / 0.25), 0 0 18px -6px #f5b73b' }}
    >
      <IconCoin className={`absolute drop-shadow-[0_3px_3px_rgb(0_0_0/0.6)] ${big ? '-left-2 size-14' : '-left-1.5 size-10'}`} />
      <b
        className={`display bg-gradient-to-b from-[#fff3b0] via-[#ffc93c] to-[#e08a0a] bg-clip-text leading-none text-transparent tabular-nums ${big ? 'text-3xl' : 'text-xl'}`}
        style={{ filter: 'drop-shadow(0 2px 0 #3a2100)' }}
      >
        {coins.toLocaleString('es-ES')}
      </b>
    </span>
  );
}
