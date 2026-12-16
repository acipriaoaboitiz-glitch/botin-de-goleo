/*
 * Los dos escudos propios. Leyenda: escudo heráldico violeta noche con corona, estrella y laurel de oro.
 * Ídolo: blasón carmesí con filo dorado, doble llama y chispas. En SVG de 24×24, se leen igual de pequeños.
 */
import { useId } from 'react';
import type { Special } from '../logic/special';

/** Una hoja de laurel en su sitio: centro, giro y tamaño */
const leaf = (x: number, y: number, turn: number, s = 1) =>
  `M${x} ${y}m${(-1.25 * s * Math.cos((turn * Math.PI) / 180)).toFixed(2)} ${(-1.25 * s * Math.sin((turn * Math.PI) / 180)).toFixed(2)}` +
  `a${(1.3 * s).toFixed(2)} ${(0.55 * s).toFixed(2)} ${turn} 1 0 ${(2.5 * s * Math.cos((turn * Math.PI) / 180)).toFixed(2)} ${(2.5 * s * Math.sin((turn * Math.PI) / 180)).toFixed(2)}` +
  `a${(1.3 * s).toFixed(2)} ${(0.55 * s).toFixed(2)} ${turn} 1 0 ${(-2.5 * s * Math.cos((turn * Math.PI) / 180)).toFixed(2)} ${(-2.5 * s * Math.sin((turn * Math.PI) / 180)).toFixed(2)}Z`;
/** Las ramas suben por los dos lados de la estrella */
const LAUREL = [
  leaf(7.9, 18.6, 38, 1.35), leaf(6.3, 16.5, 62, 1.35), leaf(5.5, 13.9, 82, 1.25),
  leaf(16.1, 18.6, -38, 1.35), leaf(17.7, 16.5, -62, 1.35), leaf(18.5, 13.9, -82, 1.25),
].join('');

const SHIELD = 'M12 1.2 20.6 3.9C21.3 4.1 21.7 4.7 21.7 5.4V11.7C21.7 17.2 17.7 20.9 12 23 6.3 20.9 2.3 17.2 2.3 11.7V5.4C2.3 4.7 2.7 4.1 3.4 3.9Z';
const SHIELD_IN = 'M12 3.1 19.4 5.4V11.6C19.4 16.1 16.3 19.2 12 20.9 7.7 19.2 4.6 16.1 4.6 11.6V5.4Z';
const STAR = 'M12 7.2 13.3 9.9 16.2 10.3 14.1 12.4 14.6 15.3 12 13.9 9.4 15.3 9.9 12.4 7.8 10.3 10.7 9.9Z';
const CROWN = 'M8.6 5.6 9.6 3.3 11 4.7 12 2.4 13 4.7 14.4 3.3 15.4 5.6Z';

const CREST = 'M12 1 21.6 6.2V15.2C21.6 18.6 17.6 21.4 12 23.2 6.4 21.4 2.4 18.6 2.4 15.2V6.2Z';
const CREST_IN = 'M12 3.1 19.5 7.2V14.9C19.5 17.5 16.3 19.6 12 21 7.7 19.6 4.5 17.5 4.5 14.9V7.2Z';
const FLAME = 'M12.7 3.6C13.4 7 18.1 9 18.1 13.6 18.1 17.1 15.4 19.6 12 19.6S5.9 17.1 5.9 13.9C5.9 11.5 7.1 9.9 8.5 8.7 8.6 10.4 9.3 11.4 10.4 11.9 9.9 8.6 10.8 5.6 12.7 3.6Z';
const CORE = 'M12.4 10C12.8 12 15.4 13.2 15.4 15.6 15.4 17.6 13.9 18.9 12 18.9S8.6 17.6 8.6 15.8C8.6 14.4 9.4 13.4 10.3 12.8 10.4 13.9 10.9 14.5 11.5 14.8 11.3 13 11.6 11.3 12.4 10Z';

export function SpecialBadge({ kind, size }: { kind: Special; size: number }) {
  const id = useId().replace(/:/g, '');
  const paint = (name: string, stops: string[], vertical = false) => (
    <linearGradient id={id + name} x1={vertical ? 0.5 : 0.2} y1="0" x2={vertical ? 0.5 : 0.8} y2="1">
      {stops.map((c, i) => <stop key={i} offset={i / (stops.length - 1)} stopColor={c} />)}
    </linearGradient>
  );
  const url = (name: string) => `url(#${id}${name})`;
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="shrink-0 overflow-visible drop-shadow-[0_1px_3px_rgb(0_0_0/0.6)]">
      {kind === 'legend' ? (
        <>
          <defs>
            {paint('f', ['#6a3cf0', '#2a1180', '#090322'])}
            {paint('r', ['#fff8dc', '#ffd76a', '#a8761c', '#ffe9a0'])}
            {paint('g', ['#fffbe8', '#ffe08a', '#d49a2a'], true)}
            <radialGradient id={`${id}h`} cx="0.5" cy="0.45" r="0.5">
              <stop offset="0" stopColor="#b48cff" stopOpacity="0.6" />
              <stop offset="1" stopColor="#b48cff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path d={SHIELD} fill={url('f')} stroke={url('r')} strokeWidth="1.5" strokeLinejoin="round" />
          <path d={SHIELD_IN} fill="none" stroke="#ffe08a" strokeWidth="0.35" opacity="0.7" />
          <circle cx="12" cy="11.6" r="6.5" fill={url('h')} />
          <path d={LAUREL} fill={url('g')} opacity="0.9" />
          <path d={STAR} fill={url('g')} stroke="#fff8dc" strokeWidth="0.3" strokeLinejoin="round" />
          <path d={CROWN} fill={url('g')} stroke="#5a3a08" strokeWidth="0.25" strokeLinejoin="round" />
          {/* Brillo del esmalte */}
          <path d="M4 5.6 11.2 3.3V7.8C8.5 8.4 6 9.6 4 11.5Z" fill="#fff" opacity="0.13" />
        </>
      ) : (
        <>
          <defs>
            {paint('f', ['#c4281f', '#5c0a1c', '#140208'])}
            {paint('r', ['#fff4d6', '#ffc04d', '#c9561a', '#ffe08a'])}
            {paint('o', ['#ffe07a', '#ff8a1f', '#e0401a'], true)}
            {paint('c', ['#ffffff', '#fff2b8', '#ffc04d'], true)}
          </defs>
          <path d={CREST} fill={url('f')} stroke={url('r')} strokeWidth="1.5" strokeLinejoin="round" />
          <path d={CREST_IN} fill="none" stroke="#ffc04d" strokeWidth="0.35" opacity="0.7" />
          <path d={FLAME} fill={url('o')} stroke="#ffe9c7" strokeWidth="0.3" strokeLinejoin="round" />
          <path d={CORE} fill={url('c')} />
          {/* Chispas */}
          <circle cx="7" cy="6.4" r="0.55" fill="#ffd25a" />
          <circle cx="17.6" cy="7.4" r="0.45" fill="#fff2b8" />
          <circle cx="16.4" cy="4.9" r="0.3" fill="#ffd25a" />
          <path d="M4.5 7.2 11 3.6V7.4C8.6 8.4 6.4 9.9 4.5 11.8Z" fill="#fff" opacity="0.12" />
        </>
      )}
    </svg>
  );
}
