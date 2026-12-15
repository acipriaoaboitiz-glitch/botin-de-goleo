/*
 * Iconos ilustrados del draft, rellenos y con volumen, como los de los juegos de sobres
 * (Pacybits, FIFA Companion): no son de línea, llevan degradado, brillo y un contorno oscuro.
 */
import { useId } from 'react';

type Props = { className?: string };

/** Un degradado con su id propio, para que varios iconos en pantalla no se pisen */
const useIds = () => useId().replace(/:/g, '');

export function IconBall({ className }: Props) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <radialGradient id={`${id}b`} cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#e6ecf5" />
          <stop offset="1" stopColor="#9fb0c8" />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="58" rx="16" ry="3.5" fill="#000" opacity="0.35" />
      <circle cx="32" cy="30" r="24" fill={`url(#${id}b)`} stroke="#0b1220" strokeWidth="3" />
      {/* El pentágono del centro y los trozos de los de alrededor, como un balón clásico */}
      <path d="M32 20l9 6.5-3.4 10.5H26.4L23 26.5z" fill="#111827" />
      <path d="M32 20v-6M41 26.5l6-2M37.6 37l4 5M26.4 37l-4 5M23 26.5l-6-2" stroke="#111827" strokeWidth="2.2" />
      <path d="M26 7.6a24 24 0 0 1 12 0L36 14h-8z" fill="#111827" />
      <path d="M54.2 22a24 24 0 0 1 1.5 12l-6.4-1.5 -2.3-8z" fill="#111827" />
      <path d="M8.3 34a24 24 0 0 1 1.5-12l5.2 2.5-2.3 8z" fill="#111827" />
      <path d="M17 48.5l4.5-6.5 7 1.5-1 9.5a24 24 0 0 1-10.5-4.5z" fill="#111827" />
      <path d="M47 48.5l-4.5-6.5-7 1.5 1 9.5a24 24 0 0 0 10.5-4.5z" fill="#111827" />
      <ellipse cx="23" cy="18" rx="7" ry="4" fill="#fff" opacity="0.7" transform="rotate(-30 23 18)" />
    </svg>
  );
}

export function IconJersey({ className, color = ['#4fb0ff', '#1554c0'] }: Props & { color?: [string, string] }) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}j`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color[0]} />
          <stop offset="1" stopColor={color[1]} />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="59" rx="17" ry="3" fill="#000" opacity="0.35" />
      <path d="M22 6l-15 8 5 13 6-3v31h28V24l6 3 5-13-15-8c-1 4.5-5 7-10 7s-9-2.5-10-7z" fill={`url(#${id}j)`} stroke="#0b1220" strokeWidth="3" strokeLinejoin="round" />
      <path d="M29 13v42M35 13v42" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" />
      <path d="M22 6c1 4.5 5 7 10 7s9-2.5 10-7" fill="none" stroke="#fff" strokeWidth="3" />
      <text x="32" y="43" textAnchor="middle" fontSize="16" fontWeight="900" fill="#fff" stroke="#0b1220" strokeWidth="1.2" fontFamily="system-ui, sans-serif">10</text>
      <path d="M12 16l8-4" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function IconPack({ className, color = ['#ffe08a', '#d97706'] }: Props & { color?: [string, string] }) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={color[0]} />
          <stop offset="1" stopColor={color[1]} />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="60" rx="15" ry="3" fill="#000" opacity="0.35" />
      <g transform="rotate(-8 32 32)">
        <path d="M16 5h32l3 4v46l-3 4H16l-3-4V9z" fill={`url(#${id}p)`} stroke="#0b1220" strokeWidth="3" strokeLinejoin="round" />
        <path d="M13 13h38M13 51h38" stroke="#0b1220" strokeWidth="2" strokeDasharray="3 2" opacity="0.5" />
        <path d="M32 20l10 4v9c0 6-4 10-10 13-6-3-10-7-10-13v-9z" fill="#0b1220" opacity="0.85" />
        <path d="M32 25l3 6 6 .5-4.5 4 1.5 6-6-3.5-6 3.5 1.5-6-4.5-4 6-.5z" fill={color[0]} />
        <path d="M20 8l-4 44" stroke="#fff" strokeOpacity="0.5" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function IconCards({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <ellipse cx="32" cy="60" rx="20" ry="3" fill="#000" opacity="0.35" />
      {[
        { r: -18, x: -9, a: '#e9d5ff', b: '#7c3aed' },
        { r: 18, x: 9, a: '#dbe4f0', b: '#64748b' },
        { r: 0, x: 0, a: '#fff1b8', b: '#d99a0b' },
      ].map((c, i) => (
        <g key={i} transform={`translate(${c.x} 0) rotate(${c.r} 32 56)`}>
          <path d="M19 9l13-4 13 4v38l-13 9-13-9z" fill={c.b} stroke="#0b1220" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M22 12l10-3 10 3v33l-10 7-10-7z" fill={c.a} />
          <circle cx="32" cy="25" r="5" fill={c.b} opacity="0.8" />
          <path d="M25 40h14M27 44h10" stroke={c.b} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

export function IconVersus({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <ellipse cx="32" cy="59" rx="24" ry="3" fill="#000" opacity="0.35" />
      <path d="M4 14l12-5 12 5v14c0 10-6 17-12 21C10 45 4 38 4 28z" fill="#2fd16b" stroke="#0b1220" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M36 14l12-5 12 5v14c0 10-6 17-12 21-6-4-12-11-12-21z" fill="#ff4d6a" stroke="#0b1220" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M9 17l7-3v26" stroke="#fff" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M41 17l7-3v26" stroke="#fff" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" fill="none" />
      <text x="32" y="44" textAnchor="middle" fontSize="20" fontWeight="900" fontStyle="italic" fill="#ffe08a" stroke="#0b1220" strokeWidth="2.4" paintOrder="stroke" fontFamily="system-ui, sans-serif">VS</text>
    </svg>
  );
}

export function IconTrophy({ className }: Props) {
  const id = useIds();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1b8" />
          <stop offset="0.5" stopColor="#f5b73b" />
          <stop offset="1" stopColor="#a8650a" />
        </linearGradient>
      </defs>
      <path d="M18 8h28v12c0 9-6 16-14 16s-14-7-14-16z" fill={`url(#${id}t)`} stroke="#0b1220" strokeWidth="3" strokeLinejoin="round" />
      <path d="M18 12H9c0 8 4 13 10 14M46 12h9c0 8-4 13-10 14" fill="none" stroke="#0b1220" strokeWidth="5" />
      <path d="M18 12H9c0 8 4 13 10 14M46 12h9c0 8-4 13-10 14" fill="none" stroke="#f5b73b" strokeWidth="2.5" />
      <path d="M28 36h8v8h-8z" fill="#d99a0b" stroke="#0b1220" strokeWidth="2.5" />
      <path d="M19 44h26v10H19z" fill="#3b2a12" stroke="#0b1220" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 11v10" stroke="#fff" strokeOpacity="0.7" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

/** Un campo visto desde arriba con once puntos, para «Mi equipo» */
export function MiniPitch({ className }: Props) {
  const dots = [[50, 88], [18, 68], [39, 72], [61, 72], [82, 68], [28, 48], [50, 52], [72, 48], [22, 24], [50, 18], [78, 24]];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <rect x="2" y="2" width="96" height="96" rx="8" fill="#14803c" stroke="#0b1220" strokeWidth="3" />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x="2" y={2 + i * 19.2} width="96" height="9.6" fill="#1b9a4a" />)}
      <g fill="none" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.6">
        <rect x="8" y="8" width="84" height="84" rx="2" />
        <path d="M8 50h84" />
        <circle cx="50" cy="50" r="10" />
        <rect x="30" y="78" width="40" height="14" />
        <rect x="30" y="8" width="40" height="14" />
      </g>
      {dots.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y + 1.5} r="5.5" fill="#000" opacity="0.35" />
          <circle cx={x} cy={y} r="5.5" fill={i ? '#ffe08a' : '#4fb0ff'} stroke="#0b1220" strokeWidth="1.8" />
        </g>
      ))}
    </svg>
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
