/*
 * Los dos escudos propios. Leyenda: medallón de oro y marfil con corona, estrella y laurel.
 * Ídolo: blasón carmesí con filo dorado, doble llama y chispas. En SVG de 24×24, se leen igual de pequeños.
 */
import { useId } from 'react';
import type { Special } from '../logic/special';

/** Una hoja de laurel: centro, giro y tamaño */
const leaf = (x: number, y: number, turn: number, s = 1) => {
  const r = (turn * Math.PI) / 180;
  const [dx, dy] = [Math.cos(r) * 1.25 * s, Math.sin(r) * 1.25 * s];
  const [nx, ny] = [-Math.sin(r) * 0.55 * s, Math.cos(r) * 0.55 * s];
  const p = (u: number, v: number) => `${u.toFixed(2)} ${v.toFixed(2)}`;
  return `M${p(x - dx, y - dy)}Q${p(x + nx, y + ny)} ${p(x + dx, y + dy)}Q${p(x - nx, y - ny)} ${p(x - dx, y - dy)}Z`;
};
/** El laurel abraza la estrella por abajo y los lados, dentro del medallón */
const LAUREL = [228, 202, 176, 150].flatMap((deg, i) => {
  const at = (d: number, side: 1 | -1): [number, number] => {
    const a = (d * Math.PI) / 180;
    return [12 + side * Math.cos(a) * 5.3, 13.2 - Math.sin(a) * 5.3];
  };
  // Cada hoja apunta hacia la siguiente, siguiendo la curva hacia arriba, y algo abierta hacia fuera
  return ([1, -1] as const).map((side) => {
    const [x, y] = at(deg, side);
    const [nx, ny] = at(deg - 20, side);
    const turn = (Math.atan2(ny - y, nx - x) * 180) / Math.PI - side * 18;
    return leaf(x, y, turn, 1.25 - i * 0.07);
  });
}).join('');
/** Las cuentas del aro */
const BEADS = Array.from({ length: 24 }, (_, i) => {
  const a = (i * 2 * Math.PI) / 24;
  return `M${(12 + Math.cos(a) * 8.5).toFixed(2)} ${(13.2 + Math.sin(a) * 8.5).toFixed(2)}m-0.38 0a0.38 0.38 0 1 0 0.76 0a0.38 0.38 0 1 0 -0.76 0`;
}).join('');
const STAR = 'M12 9.4 13.05 11.55 15.4 11.9 13.7 13.55 14.1 15.9 12 14.8 9.9 15.9 10.3 13.55 8.6 11.9 10.95 11.55Z';
const CROWN = 'M7.6 5.2 8.7 1.6 10.4 3.7 12 0.8 13.6 3.7 15.3 1.6 16.4 5.2Z';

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
            {paint('o', ['#fff6cf', '#f2c75a', '#a8761c', '#ffe7a0'])}
            {paint('p', ['#fffdf6', '#f5e6c2'], true)}
            {paint('g', ['#fff0b0', '#d9a23a', '#8a5a10'], true)}
          </defs>
          {/* La corona, asomando por arriba */}
          <path d={CROWN} fill={url('o')} stroke="#7a4f0c" strokeWidth="0.3" strokeLinejoin="round" />
          {/* El medallón: aro de oro con cuentas, fondo marfil */}
          <circle cx="12" cy="13.2" r="9.6" fill={url('o')} stroke="#7a4f0c" strokeWidth="0.35" />
          <path d={BEADS} fill="#fff6cf" opacity="0.9" />
          <circle cx="12" cy="13.2" r="7.4" fill={url('p')} stroke="#a8761c" strokeWidth="0.45" />
          <path d={LAUREL} fill={url('g')} />
          <path d={STAR} fill={url('g')} stroke="#7a4f0c" strokeWidth="0.3" strokeLinejoin="round" />
          {/* Brillo del oro */}
          <path d="M5.2 9.5A8 8 0 0 1 12 4.6V6.3A6.4 6.4 0 0 0 6.7 10.2Z" fill="#fff" opacity="0.55" />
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
