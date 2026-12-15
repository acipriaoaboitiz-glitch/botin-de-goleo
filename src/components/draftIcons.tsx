/*
 * Iconos del draft: minimalistas, de línea fina y redondeada en un solo color (el del texto),
 * sin degradados ni volumen. La moneda sí va en dorado porque es la moneda.
 */
import { useId, type ReactNode } from 'react';
import { fmtCoins } from '../logic/arcade';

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

/** La moneda del juego, estilo FIFA: toda dorada, con su aro y el logo de la app en relieve en el centro */
export function IconCoin({ className }: Props) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe58a" />
          <stop offset="0.5" stopColor="#f6c23c" />
          <stop offset="1" stopColor="#d99a14" />
        </linearGradient>
        {/* El logo como molde: donde es claro (las letras) se ve; el fondo oscuro, no */}
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
          <image href="./icon.svg" x="11" y="11" width="42" height="42" />
        </mask>
      </defs>
      <circle cx="32" cy="32" r="29" fill={`url(#${id}c)`} stroke="#8a5a04" strokeWidth="3" />
      <circle cx="32" cy="32" r="22" fill="none" stroke="#b07806" strokeWidth="2.5" opacity="0.8" />
      {/* Relieve: un brillo arriba y el logo en oro oscuro encima */}
      <rect x="0" y="0" width="64" height="64" fill="#fff6cc" mask={`url(#${id}m)`} transform="translate(-0.7 -0.7)" opacity="0.9" />
      <rect x="0" y="0" width="64" height="64" fill="#7a4a00" mask={`url(#${id}m)`} />
      <path d="M12 25a21 21 0 0 1 13-13" stroke="#fff8d6" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.75" />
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
        {fmtCoins(coins)}
      </b>
    </span>
  );
}
