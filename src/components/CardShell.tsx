/*
 * La silueta de las cartas de colección, la comparten el draft y tu carrera: el metal
 * según el nivel, los rayos de las especiales y su destello. Lo de dentro se coloca en una carta
 * de 64×92 y se escala entero, así guarda las proporciones en cualquier hueco.
 */
import { motion } from 'framer-motion';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Level } from '../logic/tiers';
import { CardFiligree, CardPlate, CardTexture } from './CardArt';
import { Bevel, Brushed, Glare, Reflection, useTilt } from './CardSheen';

export const CARD_W = 64;
export const CARD_H = 92;

/** Hombros redondeados, costados rectos y el pico de abajo */
const SHAPE = 'M32 0.8C37 3.6 43 4 48 2.6C52 6.6 57 7.6 63.2 7.4V72C63.2 77 60.5 79.5 55 81C44 83.5 37 86.5 32 91.2C27 86.5 20 83.5 9 81C3.5 79.5 0.8 77 0.8 72V7.4C7 7.6 12 6.6 16 2.6C21 4 27 3.6 32 0.8Z';

/** El interior del marco: lo que va en la carta se recorta aquí y no se sale nunca */
const INSIDE = 'M32 2.4C37 5 43 5.4 47.6 4.1C51.6 7.9 56.4 8.9 61.8 8.8V71.7C61.8 76.3 59.3 78.4 54.6 79.7C43.8 82.2 37 85.2 32 89.6C27 85.2 20.2 82.2 9.4 79.7C4.7 78.4 2.2 76.3 2.2 71.7V8.8C7.6 8.9 12.4 7.9 16.4 4.1C21 5.4 27 5 32 2.4Z';

/** Las cartas de promo llevan su propio dibujo, aquí abajo (ver también promoSkins.ts) */
export type PromoMetal = 'once' | 'xmas' | 'scorer' | 'young' | 'spooky';
/** Las demás, la trama y los filetes de CardArt */
export type PlainMetal = Level | 'idol' | 'legend' | 'plain' | 'onyx' | 'goat';
export type Metal = PlainMetal | PromoMetal;

type Motif = 'frost' | 'blades' | 'sapphire' | 'aurora' | 'haunt';

/** Cada categoría: el borde, el fondo de arriba a abajo, el brillo y la tinta */
export const LOOKS: Record<Metal, { rim: [string, string, string]; fill: [string, string, string]; shine: string; ink: string; /** Tinta oscura sobre carta clara: sombras claras y placa del nombre clara */ dark?: boolean; /** El dibujo de las cartas de promo y su color */ art?: { motif: Motif; color: string }; /** Lo que engorda el borde */ edge?: number }> = {
  bronze: { rim: ['#ffe1c2', '#b06a35', '#f3b98a'], fill: ['#9a5e32', '#552e14', '#1a0d05'], shine: '#ffb878', ink: '#fff0e0' },
  silver: { rim: ['#ffffff', '#8d9ab3', '#eef3fb'], fill: ['#9aa8bf', '#4d5a72', '#141a26'], shine: '#e8f0ff', ink: '#ffffff' },
  platinum: { rim: ['#d6ffee', '#149a72', '#a8ffdc'], fill: ['#14976f', '#0b5a45', '#052619'], shine: '#9dffd9', ink: '#eafff6' },
  gold: { rim: ['#fff7d6', '#d4a235', '#ffe9a0'], fill: ['#e9bf4f', '#8f6514', '#261904'], shine: '#ffe58a', ink: '#fffbea' },
  top: { rim: ['#ffe3e6', '#d02542', '#ffb0bb'], fill: ['#d42c4a', '#7c1128', '#2d050e'], shine: '#ffc2cb', ink: '#fff0f2' },
  idol: { rim: ['#fff1cf', '#ff6a1a', '#ffc04d'], fill: ['#a3211d', '#520a19', '#120207'], shine: '#ff6a2a', ink: '#fff3e0' },
  legend: { rim: ['#fffbe6', '#b8862a', '#f7d77a'], fill: ['#fffaf0', '#f0dfb4', '#b98f3e'], shine: '#fff1c2', ink: '#2c1f06', dark: true },
  xmas: { rim: ['#ffffff', '#7cc9f0', '#ffffff'], fill: ['#7fd3f5', '#1d5f9e', '#061a38'], shine: '#e6f8ff', ink: '#ffffff', art: { motif: 'frost', color: '#ffffff' } },
  scorer: { rim: ['#ffffff', '#ff2d8f', '#ffc4e6'], fill: ['#3b0a2a', '#16040f', '#040104'], shine: '#b3125f', ink: '#ffffff', art: { motif: 'blades', color: '#ff7cc6' } },
  once: { rim: ['#fff3b0', '#e3a30f', '#ffe27a'], fill: ['#12287a', '#060f3d', '#010312'], shine: '#3f6dff', ink: '#ffe9a0', art: { motif: 'sapphire', color: '#ffd35a' }, edge: 1.35 },
  young: { rim: ['#ff6ad5', '#ffe66b', '#4de8ff'], fill: ['#33238a', '#150f45', '#05040f'], shine: '#9fe9ff', ink: '#ffffff', art: { motif: 'aurora', color: '#ffffff' } },
  spooky: { rim: ['#ffd08a', '#ff6a00', '#b56bff'], fill: ['#3a1257', '#16061f', '#050107'], shine: '#ff8a1f', ink: '#ffe2bd', art: { motif: 'haunt', color: '#ff8a1f' } },
  onyx: { rim: ['#fff2b8', '#b8860b', '#ffe27a'], fill: ['#453a28', '#1b150b', '#050402'], shine: '#ffd766', ink: '#ffe9a8' },
  goat: { rim: ['#ffffff', '#ff7ad9', '#7af7ff'], fill: ['#d253b4', '#4d34b8', '#07152f'], shine: '#ffffff', ink: '#ffffff' },
  plain: { rim: ['#cfe0ff', '#2f4a80', '#00f58c'], fill: ['#31508f', '#18274a', '#0a1020'], shine: '#9ec2ff', ink: '#ffffff' },
};

/** El gran copo de la carta de Navidad: su centro, detrás de la cara, y lo que miden sus brazos */
const FLAKE = { x: 39, y: 29, r: 27 };
const around = (x: number, y: number, length: number, degrees: number): [number, number] => [x + length * Math.cos((degrees * Math.PI) / 180), y + length * Math.sin((degrees * Math.PI) / 180)];
const stroke = (a: [number, number], b: [number, number]) => `M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
const ARMS = [-90, -30, 30, 90, 150, 210];
const SPOKES = ARMS.map((arm) => stroke([FLAKE.x, FLAKE.y], around(FLAKE.x, FLAKE.y, FLAKE.r, arm))).join('');
const BARBS = ARMS.flatMap((arm) => [[0.45, 0.22], [0.7, 0.16]].flatMap(([out, long]) => {
  const fork = around(FLAKE.x, FLAKE.y, FLAKE.r * out, arm);
  return [-55, 55].map((turn) => stroke(fork, around(fork[0], fork[1], FLAKE.r * long, arm + turn)));
})).join('');
const HEART = `M${ARMS.map((arm) => around(FLAKE.x, FLAKE.y, FLAKE.r * 0.3, arm).map((n) => n.toFixed(2)).join(' ')).join('L')}Z`;
const TIPS = ARMS.map((arm) => {
  const end = around(FLAKE.x, FLAKE.y, FLAKE.r, arm);
  const [a, b, c, d] = [around(...end, 2.2, arm), around(...end, 1.1, arm + 90), around(...end, 2.2, arm + 180), around(...end, 1.1, arm - 90)];
  return `M${[a, b, c, d].map((p) => p.map((n) => n.toFixed(2)).join(' ')).join('L')}Z`;
}).join('');
/** Nieve fina, solo en la mitad de arriba: [x, y, radio] */
const SPECKS: [number, number, number][] = [[13, 9.5, 0.5], [24, 14, 0.35], [53, 11, 0.6], [58.5, 34, 0.45], [6, 40, 0.5], [20, 7.5, 0.3], [59, 47, 0.35], [10, 46, 0.3]];

/** Los copos pequeños, que caen por delante: [x, y, radio, cuánto se ve]. Solo por arriba y los lados, sin tapar media, puestos ni nombre */
const FLAKES: [number, number, number, number][] = [
  [11, 10, 2.5, 0.95], [21.5, 9.2, 1.6, 0.75], [29.5, 7.2, 2, 0.85], [49.5, 8.4, 1.5, 0.7], [56, 10.6, 2.1, 0.95],
  [25.5, 18.5, 1.5, 0.65], [57, 24, 2.3, 0.85], [55.5, 38.5, 2.8, 0.95], [26, 41.5, 1.9, 0.8],
  [7.2, 49.8, 2.5, 0.95], [18, 49.2, 1.5, 0.7], [50.5, 47, 2, 0.85], [59.3, 50, 1.4, 0.7], [4.6, 42.5, 1.4, 0.65],
];
/** Un copo de seis brazos, cada uno con sus dos ramitas */
const flake = (x: number, y: number, r: number) => ARMS.map((arm) => {
  const fork = around(x, y, r * 0.55, arm);
  return stroke([x, y], around(x, y, r, arm)) + stroke(fork, around(...fork, r * 0.38, arm - 50)) + stroke(fork, around(...fork, r * 0.38, arm + 50));
}).join('');

function Flurry() {
  return (
    <g fill="none" stroke="#fff" strokeWidth="0.55" strokeLinecap="round">
      {FLAKES.map(([x, y, r, seen]) => <path key={`${x}-${y}`} d={flake(x, y, r)} opacity={seen} />)}
    </g>
  );
}

/** El dibujo de las cartas de promo se apaga antes del nombre: abajo, nada */
function Fade({ id }: { id: string }) {
  return (
    <>
      <linearGradient id={`${id}s`} gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="0" y2="52">
        <stop offset="0" stopColor="#fff" />
        <stop offset="1" stopColor="#000" />
      </linearGradient>
      <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width={CARD_W} height={CARD_H}>
        <rect width={CARD_W} height={CARD_H} fill={`url(#${id}s)`} />
      </mask>
    </>
  );
}

const path = (points: number[][]) => points.map((p) => p.map((n) => n.toFixed(2)).join(' ')).join('L');

/** Once del Año: zafiro tallado en facetas y, a los dos lados, líneas de oro que se abren hacia arriba */
const COLS = [-6, 9, 23, 41, 55, 70];
const ROWS = [-6, 9, 23, 38, 54];
/** Un desorden que siempre sale igual */
const noise = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const vertex = (c: number, r: number) => [
  COLS[c] + (c > 0 && c < COLS.length - 1 ? (noise(c, r) - 0.5) * 9 : 0),
  ROWS[r] + (r > 0 && r < ROWS.length - 1 ? (noise(r + 7, c + 3) - 0.5) * 9 : 0),
];
const FACETS = ROWS.slice(1).flatMap((_, r) => COLS.slice(1).flatMap((__, c) => {
  const [a, b, d, e] = [vertex(c, r), vertex(c + 1, r), vertex(c + 1, r + 1), vertex(c, r + 1)];
  const halves = (r + c) % 2 ? [[a, b, e], [b, d, e]] : [[a, b, d], [a, d, e]];
  return halves.map((corners, i) => ({ d: `M${path(corners)}Z`, light: noise(c * 3 + i, r * 5 + 1) - 0.5 }));
}));
/** Las líneas de oro de un lado (el otro es su espejo): [grosor, cuánto se ve] */
const SWEEPS: [number, number][] = [[1.5, 1], [0.35, 0.7], [0.75, 0.65]];
const sweep = (k: number) => `M32 ${58 - k * 2.6}C${17 - k * 2} ${50 - k * 4.6} ${5 - k} ${37 - k * 5.2} -3 ${18 - k * 6.2}`;

function Sapphire({ color, id }: { color: string; id: string }) {
  return (
    <g>
      <Fade id={id} />
      <linearGradient id={`${id}o`} gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="22" y2="0">
        <stop offset="0" stopColor="#b9790a" />
        <stop offset="0.55" stopColor="#fff4b8" />
        <stop offset="1" stopColor="#d99a12" />
      </linearGradient>
      <radialGradient id={`${id}t`} gradientUnits="userSpaceOnUse" cx="32" cy="-2" r="30">
        <stop offset="0" stopColor={color} stopOpacity="0.38" />
        <stop offset="1" stopColor={color} stopOpacity="0" />
      </radialGradient>
      <g mask={`url(#${id}m)`}>
        {FACETS.map(({ d, light }) => <path key={d} d={d} fill={light > 0 ? '#6f95ff' : '#000'} fillOpacity={Math.abs(light) * (light > 0 ? 0.4 : 0.75)} stroke="#a9c4ff" strokeWidth="0.18" strokeOpacity="0.3" />)}
        <rect width={CARD_W} height="34" fill={`url(#${id}t)`} />
        {['', 'matrix(-1 0 0 1 64 0)'].map((mirror) => (
          <g key={mirror} transform={`${mirror} translate(0 3)`} fill="none" strokeLinecap="round">
            {SWEEPS.map(([width, seen], k) => <path key={k} d={sweep(k)} stroke={`url(#${id}o)`} strokeWidth={width} opacity={seen} />)}
          </g>
        ))}
      </g>
    </g>
  );
}

/** Goleadores: cuchillas de luz en diagonal que suben hacia la derecha */
const SLANT = 0.62;
const RISE = 62;
/** [dónde arranca abajo, ancho, color, cuánto se ve] */
const BLADES: [number, number, string, number][] = [
  [-33, 11, '#ff2d8f', 0.85], [-18, 1.6, '#ff9ad2', 0.9], [-8, 16, '#ff1480', 1], [10.5, 1.1, '#ffd9ee', 1],
  [17, 4, '#ff4fa8', 0.8], [29, 13, '#ff2d8f', 1], [44.5, 0.8, '#ffffff', 0.9], [49, 5, '#ff8cc8', 0.85],
];

function Blades({ id }: { id: string }) {
  return (
    <g>
      <Fade id={id} />
      <g mask={`url(#${id}m)`}>
        {BLADES.map(([x, wide, color, seen], i) => {
          // El color va de nada, en un filo, a pleno en el otro
          const across = wide / (1 + SLANT * SLANT);
          return (
            <g key={x} opacity={seen}>
              <linearGradient id={`${id}k${i}`} gradientUnits="userSpaceOnUse" x1={x} y1="56" x2={x + across} y2={56 + across * SLANT}>
                <stop offset="0" stopColor={color} stopOpacity="0" />
                <stop offset="1" stopColor={color} />
              </linearGradient>
              <path d={`M${path([[x, 56], [x + wide, 56], [x + wide + RISE * SLANT, 56 - RISE], [x + RISE * SLANT, 56 - RISE]])}Z`} fill={`url(#${id}k${i})`} />
              <path d={`M${path([[x + wide, 56], [x + wide + RISE * SLANT, 56 - RISE]])}`} stroke="#fff" strokeWidth="0.35" opacity="0.7" />
            </g>
          );
        })}
      </g>
    </g>
  );
}

/** Jóvenes Promesas: una aurora de colores, en ondas que cruzan la carta, con hilos de luz */
const ALONG = Array.from({ length: 37 }, (_, i) => -4 + i * 2);
const crest = (base: number, phase: number) => ALONG.map((x) => [x, base - x * 0.42 + 5 * Math.sin(x / 10.5 + phase)]);
/** [color, altura, grosor, desfase] */
const AURORA: [string, number, number, number][] = [['#ffe34d', 19, 5, 5], ['#ff4fd8', 33, 11, 0.4], ['#4de8ff', 51, 10, 2], ['#8a5bff', 66, 13, 3.6]];
const RIBBON = AURORA.map(([color, base, thick, phase]) => {
  const top = crest(base, phase);
  const bottom = top.map(([x, y]) => [x, y + thick + 3 * Math.sin(x / 8 + phase * 1.7)]).reverse();
  return { color, d: `M${path([...top, ...bottom])}Z`, edge: `M${path(top)}` };
});
const THREADS = Array.from({ length: 25 }, (_, i) => `M${path(crest(2 + i * 2.7, i * 0.23))}`).join('');

function Aurora({ id }: { id: string }) {
  return (
    <g>
      <Fade id={id} />
      <linearGradient id={`${id}h`} gradientUnits="userSpaceOnUse" x1="0" y1="48" x2="64" y2="4">
        <stop offset="0" stopColor="#ff6ad5" />
        <stop offset="0.35" stopColor="#ffe66b" />
        <stop offset="0.65" stopColor="#4de8ff" />
        <stop offset="1" stopColor="#b38bff" />
      </linearGradient>
      <g mask={`url(#${id}m)`}>
        {RIBBON.map(({ color, d, edge }) => (
          <g key={color}>
            <path d={d} fill={color} opacity="0.5" />
            <path d={edge} fill="none" stroke={color} strokeWidth="0.7" />
          </g>
        ))}
        <path d={THREADS} fill="none" stroke={`url(#${id}h)`} strokeWidth="0.25" opacity="0.65" />
      </g>
    </g>
  );
}

/** Halloween: una luna naranja detrás de la cara, murciélagos que cruzan y una telaraña en la esquina */
const BAT = 'M0 0.7C-0.5 -0.5 -1.5 -0.9 -2.3 -0.5C-2.7 -1.5 -3.7 -1.9 -4.6 -1.3C-4.2 -0.5 -4.3 0.3 -4.9 0.9C-3.9 0.6 -3 0.9 -2.5 1.5C-1.8 0.8 -0.8 0.9 0 1.7C0.8 0.9 1.8 0.8 2.5 1.5C3 0.9 3.9 0.6 4.9 0.9C4.3 0.3 4.2 -0.5 4.6 -1.3C3.7 -1.9 2.7 -1.5 2.3 -0.5C1.5 -0.9 0.5 -0.5 0 0.7ZM-0.5 -0.4L-0.7 -1.3L-0.2 -0.6ZM0.5 -0.4L0.7 -1.3L0.2 -0.6Z';
/** [x, y, tamaño, giro]: por arriba y los lados, sin tapar media, puestos ni nombre */
const BATS: [number, number, number, number][] = [[52, 11, 1.05, -12], [57.5, 19, 0.7, 8], [24, 9, 0.6, -6], [56, 44, 0.85, 14], [8, 49, 0.75, -10]];
const WEB_R = [6, 11, 16, 21];
const WEB_A = [0, 22, 45, 68, 90];
const WEB = [
  ...WEB_A.map((a) => stroke([0, 0], around(0, 0, 24, a))),
  ...WEB_R.map((r) => `M${WEB_A.map((a, i) => {
    const [x, y] = around(0, 0, r, a);
    return `${i ? 'Q' + around(0, 0, r * 0.86, a - 11).map((n) => n.toFixed(2)).join(' ') + ' ' : ''}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join('')}`),
].join('');

function Haunt({ color, id }: { color: string; id: string }) {
  return (
    <g>
      <Fade id={id} />
      <radialGradient id={`${id}l`} gradientUnits="userSpaceOnUse" cx="39" cy="26" r="21">
        <stop offset="0" stopColor="#ffd08a" stopOpacity="0.85" />
        <stop offset="0.62" stopColor={color} stopOpacity="0.55" />
        <stop offset="0.8" stopColor={color} stopOpacity="0.18" />
        <stop offset="1" stopColor={color} stopOpacity="0" />
      </radialGradient>
      <g mask={`url(#${id}m)`}>
        <circle cx="39" cy="26" r="21" fill={`url(#${id}l)`} />
        {/* Los cráteres, apenas */}
        <circle cx="33" cy="20" r="2.6" fill="#7a2a00" opacity="0.18" />
        <circle cx="46" cy="31" r="3.4" fill="#7a2a00" opacity="0.15" />
        <circle cx="43" cy="16" r="1.5" fill="#7a2a00" opacity="0.18" />
        <path d={WEB} fill="none" stroke="#e9d5ff" strokeWidth="0.3" opacity="0.5" />
        <path d="M0 46C10 41 16 44 24 39C30 36 34 40 40 37C48 33 56 38 64 35V56H0Z" fill="#05010a" opacity="0.55" />
      </g>
      {BATS.map(([x, y, size, turn]) => <path key={`${x}-${y}`} d={BAT} fill="#0a0210" stroke="#ff8a1f" strokeWidth="0.12" transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} />)}
    </g>
  );
}

/** El hielo de la carta de Navidad: facetas en las esquinas de arriba y un copo que se apaga antes del nombre. Abajo, nada */
function Frost({ color, id }: { color: string; id: string }) {
  return (
    <g>
      <Fade id={id} />
      <path d="M0 0H27L0 30Z" fill="#fff" opacity="0.07" />
      <path d="M0 0H12L0 47Z" fill="#fff" opacity="0.07" />
      <path d="M64 0H45L64 22Z" fill="#fff" opacity="0.08" />
      <path d="M64 0H55L64 40Z" fill="#fff" opacity="0.06" />
      <g mask={`url(#${id}m)`} stroke={color} strokeLinecap="round" fill="none">
        <path d={SPOKES} strokeWidth="0.9" opacity="0.5" />
        <path d={BARBS} strokeWidth="0.6" opacity="0.45" />
        <path d={HEART} strokeWidth="0.45" opacity="0.4" strokeLinejoin="round" />
        <path d={TIPS} fill={color} stroke="none" opacity="0.6" />
      </g>
      {SPECKS.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#fff" opacity="0.7" />)}
    </g>
  );
}

/** Rayos finos desde el centro de la cara */
const BEAMS = Array.from({ length: 24 }, (_, i) => {
  const a = (i * 2 * Math.PI) / 24;
  const at = (r: number, d: number) => `${(39 + Math.cos(a + d) * r).toFixed(2)} ${(29 + Math.sin(a + d) * r).toFixed(2)}`;
  return `M${at(8, 0)}L${at(58, -0.05)}L${at(58, 0.05)}Z`;
}).join('');

/** Lo que hace brillar a las promos: luz tras la cara, rayos, una aureola doble y las esquinas en sombra */
function Spotlight({ color, rim, id }: { color: string; rim: string; id: string }) {
  return (
    <g>
      <radialGradient id={`${id}sl`} gradientUnits="userSpaceOnUse" cx="39" cy="28" r="26">
        <stop offset="0" stopColor={color} stopOpacity="0.5" />
        <stop offset="0.55" stopColor={color} stopOpacity="0.14" />
        <stop offset="1" stopColor={color} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}vg`} gradientUnits="userSpaceOnUse" cx="34" cy="40" r="52">
        <stop offset="0.55" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.55" />
      </radialGradient>
      <rect width={CARD_W} height={CARD_H} fill={`url(#${id}vg)`} />
      <g mask={`url(#${id}m)`}>
        <path d={BEAMS} fill={color} opacity="0.16" />
        <circle cx="39" cy="28" r="26" fill={`url(#${id}sl)`} />
        <circle cx="39" cy="29" r="19.5" fill="none" stroke={rim} strokeWidth="0.8" opacity="0.75" />
        <circle cx="39" cy="29" r="22" fill="none" stroke={color} strokeWidth="0.3" strokeDasharray="0.7 1.2" opacity="0.8" />
      </g>
    </g>
  );
}

/** El dibujo de cada promo, detrás de la cara */
function Back({ motif, color, id }: { motif: Motif; color: string; id: string }) {
  if (motif === 'blades') return <Blades id={id} />;
  if (motif === 'sapphire') return <Sapphire color={color} id={id} />;
  if (motif === 'aurora') return <Aurora id={id} />;
  if (motif === 'haunt') return <Haunt color={color} id={id} />;
  return <Frost color={color} id={id} />;
}

/** Un destello de cuatro puntas */
const spark = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y}Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r}Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y}Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z`;
/** Dónde titilan, lejos de la media, el nombre y las estadísticas: [x, y, tamaño, retraso] */
const SPARKS: [number, number, number, number][] = [[56, 12, 2.4, 0], [24, 8, 1.6, 1.3], [58.5, 44, 1.8, 2.1], [6, 46, 1.6, 0.7], [47, 5.5, 1.3, 2.8]];

/** Cuánto hay que agrandar lo dibujado para llenar su hueco. */
export function useScale() {
  const ref = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current!;
    const update = () => el.offsetWidth && setScale(el.offsetWidth / CARD_W);
    update();
    const watch = new ResizeObserver(update);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, scale] as const;
}

export function CardShell({ metal, special, showcase, children }: {
  metal: Metal;
  /** Con rayos detrás y un destello de vez en cuando */
  special?: boolean;
  /** Se enseña en grande y sola: la luz se mece y, con ratón, se inclina */
  showcase?: boolean;
  children: ReactNode;
}) {
  const look = LOOKS[metal];
  const [ref, scale] = useScale();
  const id = useId().replace(/:/g, '');
  const tilt = useTilt(!!showcase);
  /** Cepillado, solo el metal liso: leyendas, ídolos y promos tienen su dibujo */
  const brushed = !look.art && metal !== 'legend' && metal !== 'idol' && metal !== 'goat';
  const holo = metal === 'legend' || metal === 'idol' || !!look.art;
  return (
    <span ref={ref} {...tilt.frame} className="relative block w-full select-none [-webkit-touch-callout:none] [&_img]:pointer-events-none" style={{ aspectRatio: `${CARD_W} / ${CARD_H}` }}>
      <span ref={tilt.body} className="absolute inset-0 block transition-transform duration-200 ease-out">
        <span className="absolute left-0 top-0 block origin-top-left" style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})` }}>
          <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} className="absolute inset-0 size-full" aria-hidden>
            <defs>
              <linearGradient id={`${id}f`} x1="0.1" y1="0" x2="0.4" y2="1">
                {look.fill.map((c, i) => <stop key={i} offset={i / 2} stopColor={c} />)}
              </linearGradient>
              <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1">
                {look.rim.map((c, i) => <stop key={i} offset={i / 2} stopColor={c} />)}
              </linearGradient>
              <radialGradient id={`${id}g`} cx="0.66" cy="0.3" r="0.55">
                {/* En bronce, plata y oro, más suave: que mande el color del metal */}
                <stop offset="0" stopColor={look.shine} stopOpacity={brushed ? 0.45 : metal === 'once' ? 0.5 : look.dark ? 0.3 : 0.75} />
                <stop offset="1" stopColor={look.shine} stopOpacity="0" />
              </radialGradient>
              <clipPath id={`${id}c`}><path d={SHAPE} /></clipPath>
            </defs>
            <path d={SHAPE} fill={`url(#${id}f)`} />
            <g clipPath={`url(#${id}c)`}>
              <rect width={CARD_W} height={CARD_H} fill={`url(#${id}g)`} />
              {special && !look.art && Array.from({ length: 14 }, (_, i) => (
                <path key={i} d="M42 27L39 -50h6Z" fill={look.shine} opacity="0.13" transform={`rotate(${(i * 360) / 14} 42 27)`} />
              ))}
              {look.art?.motif === 'frost' && (
                <>
                  <path d="M-4 60L44 -4h11L7 60Z" fill="#fff" opacity="0.07" />
                  <path d="M14 66L66 -2h4L19 66Z" fill="#fff" opacity="0.06" />
                </>
              )}
              {look.art ? (
                <>
                  <Back motif={look.art.motif} color={look.art.color} id={id} />
                  <Spotlight color={look.art.color} rim={look.rim[1]} id={id} />
                </>
              ) : <CardTexture metal={metal as PlainMetal} look={look} id={id} />}
              {brushed && <Brushed id={id} />}
              <CardPlate look={look} id={id} dark={look.dark ? 0.5 : metal === 'idol' || look.art ? 0.52 : 0.4} thin={metal === 'bronze'} />
              <Reflection id={id} sway={showcase} />
            </g>
            <path d={SHAPE} fill="none" stroke={`url(#${id}r)`} strokeWidth={Math.max(2, 1.5 * (look.edge ?? 1))} />
            <path d={SHAPE} fill="none" stroke={`url(#${id}r)`} strokeWidth={0.5 * (look.edge ?? 1)} opacity="0.7" transform="translate(32 46) scale(0.925 0.945) translate(-32 -46)" />
            <CardFiligree look={look} id={id} thin={metal === 'bronze'} />
            <Bevel id={id} shape={SHAPE} width={0.75 * (look.edge ?? 1)} />
          </svg>
          {metal === 'goat' && (
            <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden opacity-60 mix-blend-overlay" style={{ clipPath: `path('${SHAPE}')` }}>
              {/* El arcoíris se desliza moviéndose entero (sin redibujar el fondo en cada fotograma) */}
              <motion.span
                className="absolute -inset-[100%] block will-change-transform"
                style={{ backgroundImage: 'linear-gradient(115deg, #ff2d8f, #ffe03d, #2dffa8, #2dd4ff, #9d4dff, #ff2d8f)' }}
                animate={{ x: ['-25%', '25%'], y: ['-25%', '25%'] }}
                transition={{ duration: 3, repeat: Infinity, repeatType: 'mirror', ease: 'linear' }}
              />
            </span>
          )}
          <span className="absolute inset-0 block" style={{ clipPath: `path('${INSIDE}')` }}>{children}</span>
          {/* Los copos de Navidad caen por delante; las otras promos no llevan nada encima */}
          {look.art?.motif === 'frost' && (
            <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} className="pointer-events-none absolute inset-0 size-full" aria-hidden>
              <Flurry />
            </svg>
          )}
          {special && (
            <span aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden" style={{ clipPath: `path('${SHAPE}')` }}>
              <motion.span
                className="absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent will-change-transform"
                initial={{ x: '-140%' }}
                animate={{ x: '300%' }}
                transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 2.8, ease: 'easeInOut' }}
              />
            </span>
          )}
          {/* Leyendas, ídolos y promos: brillo holográfico que se desliza y destellos que titilan */}
          {holo && (
            <span aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden mix-blend-overlay" style={{ clipPath: `path('${SHAPE}')` }}>
              <span className="card-foil absolute -inset-[60%] block" style={{ backgroundImage: `repeating-linear-gradient(115deg, transparent 0 14%, ${look.rim[0]}99 18%, ${look.shine}66 21%, transparent 26%, transparent 34%, ${look.rim[2]}77 38%, transparent 43%)` }} />
            </span>
          )}
          {holo && (
            <svg viewBox={`0 0 ${CARD_W} ${CARD_H}`} className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible" aria-hidden>
              {SPARKS.map(([x, y, r, delay]) => (
                <path key={`${x}-${y}`} className="card-spark" style={{ animationDelay: `${delay}s`, transformOrigin: `${x}px ${y}px` }} d={spark(x, y, r)} fill={look.rim[0]} />
              ))}
            </svg>
          )}
          {showcase && <Glare shape={SHAPE} />}
        </span>
      </span>
    </span>
  );
}
