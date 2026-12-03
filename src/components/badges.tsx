/* Los dos escudos propios: el de Leyenda (violeta, con estrella) y el de Ídolo (fuego, con llama). */
import { useId } from 'react';
import type { Special } from '../logic/special';

const BADGES: Record<Special, { shape: string; fill: [string, string]; rim: [string, string]; mark: string; ink: [string, string] }> = {
  legend: {
    shape: 'M12 1.2 21.8 4.4V11.6C21.8 17.4 17.8 21.2 12 23 6.2 21.2 2.2 17.4 2.2 11.6V4.4Z',
    fill: ['#6a3cf0', '#0a0530'],
    rim: ['#eaffff', '#6ef6ff'],
    mark: 'M12 5.6 13.9 9.7 18.4 10.2 15.1 13.3 16 17.7 12 15.5 8 17.7 8.9 13.3 5.6 10.2 10.1 9.7Z',
    ink: ['#ffffff', '#8ff4ff'],
  },
  idol: {
    shape: 'M12 1.2 21.4 6.6V17.4L12 22.8 2.6 17.4V6.6Z',
    fill: ['#b81d6b', '#210624'],
    rim: ['#ffe9c7', '#ff8a1f'],
    mark: 'M12.6 4.8C13.2 8 17.4 9.8 17.4 13.9 17.4 17 15 19.2 12 19.2S6.6 17 6.6 14.1C6.6 12 7.7 10.6 8.9 9.5 9 11 9.6 11.9 10.6 12.3 10.2 9.4 10.9 6.7 12.6 4.8Z',
    ink: ['#fff2b8', '#ff7a1f'],
  },
};

export function SpecialBadge({ kind, size }: { kind: Special; size: number }) {
  const look = BADGES[kind];
  const id = useId().replace(/:/g, '');
  const paint = (name: string, [from, to]: [string, string]) => (
    <linearGradient id={id + name} x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  );
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="shrink-0 drop-shadow-[0_1px_3px_rgb(0_0_0/0.6)]">
      <defs>
        {paint('f', look.fill)}
        {paint('r', look.rim)}
        {paint('i', look.ink)}
      </defs>
      <path d={look.shape} fill={`url(#${id}f)`} stroke={`url(#${id}r)`} strokeWidth="1.8" strokeLinejoin="round" />
      <path d={look.mark} fill={`url(#${id}i)`} />
    </svg>
  );
}
