/*
 * El acabado de metal de las cartas, al estilo de las tarjetas reflectantes: el grano cepillado, el
 * reflejo en diagonal y el canto pulido que atrapa la luz. En las cartas que se enseñan en grande,
 * además, la luz se mece y, con ratón, la carta se inclina y un destello sigue al puntero. Sin
 * cámara y sin desenfoques; con el ahorro de datos o menos movimiento, quieto.
 */
import { useEffect, useRef, type PointerEvent } from 'react';
import { quiet } from '../lib/fx';

/** Un desorden que siempre sale igual */
const noise = (n: number) => {
  const v = Math.sin(n * 91.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Las rayas del cepillado, claras u oscuras: tramos sueltos en una tesela de 64×6 (repetidos al otro lado para que empalmen) */
const grain = (seed: number) => Array.from({ length: 11 }, (_, i) => {
  const y = ((i + noise(seed + i)) * 6) / 11;
  const x = noise(seed + i + 31) * 64;
  const long = 14 + noise(seed + i + 67) * 40;
  return [x, x - 64].map((from) => `M${from.toFixed(1)} ${y.toFixed(2)}h${long.toFixed(1)}`).join('');
}).join('');
const LIGHT = grain(3);
const DARK = grain(57);

export function Brushed({ id }: { id: string }) {
  return (
    <>
      <pattern id={`${id}bg`} width="64" height="6" patternUnits="userSpaceOnUse">
        <path d={LIGHT} stroke="#fff" strokeWidth="0.22" opacity="0.5" />
        <path d={DARK} stroke="#000" strokeWidth="0.22" opacity="0.36" />
      </pattern>
      <rect width="64" height="92" fill={`url(#${id}bg)`} opacity="0.32" />
    </>
  );
}

/** El reflejo: una banda ancha de luz y otra fina, que bajan de izquierda a derecha, con su sombra en medio */
export function Reflection({ id, sway }: { id: string; sway?: boolean }) {
  return (
    <g style={{ transform: 'translateX(calc(var(--shift, 0) * 1px))', transition: 'transform 0.25s ease-out' }}>
      <g className={sway ? 'card-sway' : undefined}>
        <linearGradient id={`${id}rf`} gradientUnits="userSpaceOnUse" x1="62" y1="4" x2="6" y2="50">
          <stop offset="0.06" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.22" stopColor="#fff" stopOpacity="0.17" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.02" />
          <stop offset="0.46" stopColor="#000" stopOpacity="0.1" />
          <stop offset="0.62" stopColor="#fff" stopOpacity="0.02" />
          <stop offset="0.69" stopColor="#fff" stopOpacity="0.24" />
          <stop offset="0.74" stopColor="#fff" stopOpacity="0.07" />
          <stop offset="0.9" stopColor="#000" stopOpacity="0.07" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <rect x="-32" width="128" height="92" fill={`url(#${id}rf)`} />
      </g>
    </g>
  );
}

/** El canto pulido: encendido arriba a la izquierda, en sombra al otro lado y un destello abajo */
export function Bevel({ id, shape, width }: { id: string; shape: string; width: number }) {
  return (
    <>
      <linearGradient id={`${id}bv`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="64" y2="92">
        <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
        <stop offset="0.28" stopColor="#fff" stopOpacity="0.2" />
        <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.7" stopColor="#000" stopOpacity="0.28" />
        <stop offset="0.9" stopColor="#fff" stopOpacity="0.1" />
        <stop offset="1" stopColor="#fff" stopOpacity="0.75" />
      </linearGradient>
      <path d={shape} fill="none" stroke={`url(#${id}bv)`} strokeWidth={width} transform="translate(32 46) scale(0.984 0.989) translate(-32 -46)" />
    </>
  );
}

/** Lo que se inclina como mucho, en grados */
const TILT = 9;

/**
 * La carta que sigue al ratón: devuelve lo que hay que ponerle a la caja de fuera (`frame`) y a la
 * que gira (`body`). En el móvil no: ahí el dedo es para desplazar la pantalla.
 */
export function useTilt(on: boolean) {
  const body = useRef<HTMLSpanElement>(null);
  const pending = useRef(0);
  const rest = () => {
    cancelAnimationFrame(pending.current);
    const el = body.current;
    if (!el) return;
    el.style.transform = '';
    el.style.removeProperty('--shift');
    el.style.removeProperty('--glare');
  };
  useEffect(() => () => cancelAnimationFrame(pending.current), []);
  if (!on) return { body, frame: {} };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || e.buttons || quiet()) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    const y = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height));
    cancelAnimationFrame(pending.current);
    pending.current = requestAnimationFrame(() => {
      const el = body.current;
      if (!el) return;
      el.style.transform = `perspective(700px) rotateX(${((0.5 - y) * 2 * TILT).toFixed(2)}deg) rotateY(${((x - 0.5) * 2 * TILT).toFixed(2)}deg)`;
      el.style.setProperty('--shift', ((x - 0.5) * 26).toFixed(2));
      el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      el.style.setProperty('--glare', '1');
    });
  };
  return { body, frame: { onPointerMove, onPointerLeave: rest } };
}

/** El destello que sigue al puntero, recortado a la silueta */
export function Glare({ shape }: { shape: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
      style={{ clipPath: `path('${shape}')`, opacity: 'var(--glare, 0)', background: 'radial-gradient(circle at var(--mx, 50%) var(--my, 30%), rgb(255 255 255 / 0.34), rgb(255 255 255 / 0.08) 24%, transparent 48%)' }}
    />
  );
}
