/*
 * La mira del penalti, dentro del dibujo: un anillo que se cierra sobre el punto elegido y vuelve a
 * abrirse. Cuando pasa por la franja dorada se pone verde; el círculo de puntos enseña cuánto se
 * puede desviar el balón si se chuta en ese instante.
 */
import { useAnimationFrame } from 'framer-motion';
import { useRef, type MutableRefObject } from 'react';
import { ringPower, scatter, SWEET, type Spot } from '../logic/penalty';

const radius = (power: number) => 15 - 12.5 * (power / 100);

export function AimRing({ at, rating, power }: { at: Spot; rating: number; power: MutableRefObject<number> }) {
  const ring = useRef<SVGCircleElement>(null);
  const spread = useRef<SVGCircleElement>(null);
  const start = useRef<number>(undefined);
  useAnimationFrame((now) => {
    start.current ??= now;
    const value = ringPower(now - start.current);
    power.current = value;
    const colour = value > 88 ? '#ff2e4c' : value >= SWEET.from && value <= SWEET.to ? '#00f58c' : '#ffffff';
    ring.current?.setAttribute('r', String(radius(value)));
    ring.current?.setAttribute('stroke', colour);
    spread.current?.setAttribute('r', String(Math.max(1.4, scatter(rating, value))));
  });
  return (
    <g transform={`translate(${at.x} ${at.y})`} fill="none" pointerEvents="none">
      <circle r={(radius(SWEET.from) + radius(SWEET.to)) / 2} stroke="#f5b73b" strokeOpacity="0.45" strokeWidth={radius(SWEET.from) - radius(SWEET.to)} />
      <circle ref={spread} r="3" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.35" strokeDasharray="1 1" />
      <circle ref={ring} r={radius(0)} stroke="#fff" strokeWidth="1" />
      <circle r="0.9" fill="#00f58c" />
      <path d="M-4 0h2.4M1.6 0H4M0 -4v2.4M0 1.6V4" stroke="#00f58c" strokeWidth="0.6" />
    </g>
  );
}
