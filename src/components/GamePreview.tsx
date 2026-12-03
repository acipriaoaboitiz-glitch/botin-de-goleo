/* El dibujo de cada ficha del menú: enseña de un vistazo cómo se juega. */
import type { ReactNode } from 'react';

export type PreviewKind =
  | 'misterio' | 'apellido' | 'once' | 'impostor' | 'grid' | 'conexiones' | 'top10' | 'mayor'
  | 'penaltis' | 'falta' | 'siete' | 'naciones' | 'carrera' | 'bingo' | 'trayectoria' | 'contrarreloj' | 'quesito' | 'piramide'
  | 'tres' | 'buscaminas' | 'raro' | 'cartas' | 'pistas' | 'cadena' | 'escudo' | 'draft' | 'crucigrama';

const DIM = 'rgb(255 255 255 / 0.14)';

const Box = ({ x, y, w, h, fill = DIM, r = 3 }: { x: number; y: number; w: number; h: number; fill?: string; r?: number }) => (
  <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} />
);

const Head = ({ x, y, fill = DIM }: { x: number; y: number; fill?: string }) => (
  <g fill={fill}>
    <circle cx={x} cy={y} r="6" />
    <path d={`M${x - 10} ${y + 19}a10 11 0 0 1 20 0Z`} />
  </g>
);

const Word = ({ children, x, y, size = 14, fill = '#f8fafc' }: { children: ReactNode; x: number; y: number; size?: number; fill?: string }) => (
  <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight="800" fontFamily="'Barlow Condensed', sans-serif" fill={fill}>{children}</text>
);

const goalFrame = <path d="M18 62V14H102V62" fill="none" stroke="#f8fafc" strokeWidth="3" />;
const ball = (x: number, y: number) => <circle cx={x} cy={y} r="6" fill="#f8fafc" />;

function art(kind: PreviewKind, tint: string): ReactNode {
  switch (kind) {
    case 'carrera':
      return (
        <>
          <path d="M14 62L38 50 58 54 80 30 106 12" fill="none" stroke={tint} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          {[[14, 62], [38, 50], [58, 54], [80, 30]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill="#f8fafc" />)}
          <path d="M106 3l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill={tint} />
        </>
      );
    case 'bingo':
      return (
        <>
          {[0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((r) => <circle key={`${c}${r}`} cx={36 + c * 16} cy={13 + r * 16} r="6.5" fill={c === r || (r === 1 && c === 3) ? tint : DIM} />))}
        </>
      );
    case 'trayectoria':
      return (
        <>
          <path d="M22 54C40 10 52 62 66 40S92 22 100 20" fill="none" stroke={DIM} strokeWidth="3" strokeDasharray="5 4" />
          {[[22, 54], [46, 34], [70, 36]].map(([x, y]) => <path key={x} d={`M${x - 9} ${y - 10}h18v10q-2 8-9 11-7-3-9-11z`} fill={tint} />)}
          <Word x={100} y={30} size={26}>?</Word>
        </>
      );
    case 'contrarreloj':
      return (
        <>
          <circle cx="60" cy="40" r="26" fill="none" stroke={DIM} strokeWidth="6" />
          <path d="M60 14a26 26 0 1 1-24 36" fill="none" stroke={tint} strokeWidth="6" strokeLinecap="round" />
          <path d="M65 24 50 43h10l-5 15 16-21H61z" fill="#f8fafc" />
        </>
      );
    case 'quesito':
      return (
        <>
          <circle cx="60" cy="37" r="28" fill={DIM} />
          <path d="M60 37V9a28 28 0 0 1 26 39z" fill={tint} />
          <path d="M60 37l26 11a28 28 0 0 1-39 14z" fill="#38bdf8" />
          <circle cx="60" cy="37" r="12" fill="#0c111b" />
          <Word x={60} y={42}>?</Word>
        </>
      );
    case 'piramide':
      return (
        <>
          {[1, 2, 3, 4].flatMap((n, row) => Array.from({ length: n }, (_, i) => <Box key={`${row}-${i}`} x={60 - n * 10 + i * 20 + 1} y={8 + row * 15} w={18} h={13} fill={row === 0 ? tint : row === 1 ? '#f8fafc' : DIM} />))}
        </>
      );
    case 'misterio':
      return (
        <>
          {[0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((r) => <Box key={`${c}${r}`} x={38 + c * 11} y={10 + r * 13} w={10} h={12} r={1} fill={(c + r * 3) % 4 === 0 ? tint : DIM} />))}
          <Word x={60} y={47} size={34}>?</Word>
        </>
      );
    case 'apellido':
      return (
        <>
          {['KANE', 'MANE'].flatMap((word, row) => [...word].map((letter, i) => (
            <g key={`${row}${i}`}>
              <Box x={24 + i * 19} y={16 + row * 23} w={17} h={20} fill={row === 1 || i > 0 ? tint : DIM} />
              <Word x={32.5 + i * 19} y={31 + row * 23} fill="#05070b">{letter}</Word>
            </g>
          )))}
        </>
      );
    case 'once':
      return (
        <>
          <rect x="24" y="6" width="72" height="62" rx="4" fill="none" stroke={DIM} strokeWidth="2" />
          <path d="M24 37H96" stroke={DIM} strokeWidth="2" />
          <circle cx="60" cy="37" r="9" fill="none" stroke={DIM} strokeWidth="2" />
          {[[60, 61], [36, 49], [52, 51], [68, 51], [84, 49], [44, 36], [60, 39], [76, 36], [40, 19], [60, 14], [80, 19]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill={i % 3 ? tint : '#f8fafc'} />)}
        </>
      );
    case 'impostor':
      return (
        <>
          {[28, 60, 92].map((x) => <Head key={x} x={x} y={14} />)}
          <Head x={28} y={45} />
          <Head x={60} y={45} fill={tint} />
          <Head x={92} y={45} />
          <Word x={60} y={58} fill="#05070b">?</Word>
        </>
      );
    case 'grid':
      return (
        <>
          {[0, 1, 2].flatMap((c) => [0, 1, 2].map((r) => <Box key={`${c}${r}`} x={31 + c * 20} y={8 + r * 20} w={18} h={18} fill={[0, 4, 5].includes(c * 3 + r) ? tint : DIM} />))}
        </>
      );
    case 'conexiones':
      return (
        <>
          {['#f5b73b', '#00f58c', '#38bdf8', '#c084fc'].flatMap((color, r) => [0, 1, 2, 3].map((c) => <Box key={`${r}${c}`} x={24 + c * 18.5} y={9 + r * 15} w={17} h={13} fill={r < 2 ? color : DIM} />))}
        </>
      );
    case 'top10':
      return (
        <>
          {[1, 2, 3, 4].map((n, i) => (
            <g key={n}>
              <Word x={27} y={19 + i * 15} size={12}>{n}</Word>
              <Box x={36} y={9 + i * 15} w={62 - i * 9} h={12} fill={i % 2 ? DIM : tint} />
            </g>
          ))}
        </>
      );
    case 'mayor':
      return (
        <>
          <Box x={22} y={10} w={32} h={54} r={6} />
          <Box x={66} y={10} w={32} h={54} r={6} />
          <path d="M38 48V28M30 36 38 27 46 36M82 28V48M74 40 82 49 90 40" fill="none" stroke={tint} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 'penaltis':
      return (
        <>
          {goalFrame}
          <circle cx="60" cy="38" r="6" fill={tint} />
          <path d="M44 42 60 46 76 42M60 46V60" fill="none" stroke={tint} strokeWidth="5" strokeLinecap="round" />
          {ball(34, 24)}
        </>
      );
    case 'falta':
      return (
        <>
          {goalFrame}
          {[34, 46, 58].map((x) => <Box key={x} x={x} y={38} w={9} h={24} />)}
          <path d="M40 70Q112 56 90 24" fill="none" stroke={tint} strokeWidth="3" strokeDasharray="5 4" />
          {ball(90, 23)}
        </>
      );
    case 'siete':
      return (
        <>
          <Box x={36} y={13} w={48} h={48} r={10} fill={tint} />
          <Word x={60} y={50} size={38} fill="#05070b">7</Word>
        </>
      );
    case 'tres':
      return (
        <>
          <path d="M47 8V66M73 8V66M26 27H94M26 47H94" stroke={DIM} strokeWidth="3" strokeLinecap="round" />
          <path d="M31 12l11 11M42 12 31 23M78 32l11 11M89 32 78 43" stroke={tint} strokeWidth="4" strokeLinecap="round" />
          <circle cx="60" cy="38" r="6" fill="none" stroke="#f8fafc" strokeWidth="3.5" />
          <circle cx="36" cy="57" r="6" fill="none" stroke="#f8fafc" strokeWidth="3.5" />
          <path d="M31 62 41 52" stroke="#f8fafc" strokeWidth="0" />
        </>
      );
    case 'buscaminas':
      return (
        <>
          {[0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].map((r) => <Box key={`${c}${r}`} x={32 + c * 15} y={5 + r * 17} w={13} h={15} r={3} fill={(c * 4 + r) % 5 === 0 ? tint : DIM} />))}
          <circle cx="86" cy="23" r="6" fill="#05070b" />
          <path d="M86 15v-3M92 17l2-2M80 17l-2-2" stroke="#ff2e4c" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'raro':
      return (
        <>
          {[0, 1, 2, 3].map((i) => <Box key={i} x={20 + i * 22} y={62 - (4 - i) * 12} w={18} h={(4 - i) * 12} fill={i === 3 ? tint : DIM} />)}
          <path d="M101 15l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z" fill="#f8fafc" />
        </>
      );
    case 'cartas':
      return (
        <>
          <g transform="rotate(-12 44 40)"><Box x={26} y={10} w={36} h={52} r={5} fill={DIM} /></g>
          <g transform="rotate(10 78 40)"><Box x={60} y={10} w={36} h={52} r={5} fill={tint} /></g>
          <circle cx="78" cy="30" r="7" fill="#05070b80" />
          <Box x={68} y={44} w={22} h={4} r={2} fill="#05070b" />
          <Box x={68} y={51} w={16} h={4} r={2} fill="#05070b" />
        </>
      );
    case 'pistas':
      return (
        <>
          {[0, 1].flatMap((row) => [0, 1, 2, 3, 4, 5].map((c) => <Box key={`${row}${c}`} x={14 + c * 16} y={12 + row * 22} w={14} h={18} r={3} fill={row === 1 && c < 3 ? tint : row === 1 && c === 4 ? '#f5b73b' : DIM} />))}
          <path d="M94 52v-8M90 48l4-5 4 5" fill="none" stroke="#05070b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 'cadena':
      return (
        <>
          <path d="M34 37H86" stroke={DIM} strokeWidth="3" strokeDasharray="4 3" />
          {[26, 60, 94].map((x, i) => <Head key={x} x={x} y={28} fill={i === 1 ? tint : '#f8fafc'} />)}
          <circle cx="43" cy="37" r="5" fill={tint} />
          <circle cx="77" cy="37" r="5" fill="#38bdf8" />
        </>
      );
    case 'escudo':
      return (
        <>
          <defs><filter id="blur-escudo"><feGaussianBlur stdDeviation="2.4" /></filter></defs>
          <path d="M60 6 92 17v22c0 17-12 27-32 33C40 66 28 56 28 39V17z" fill={tint} filter="url(#blur-escudo)" />
          <Word x={60} y={46} size={34} fill="#05070b">?</Word>
        </>
      );
    case 'draft':
      return (
        <>
          {[0, 1, 2].map((i) => <Box key={i} x={12 + i * 38} y={14} w={32} h={46} r={5} fill={i === 1 ? tint : DIM} />)}
          {[0, 1, 2].map((i) => <circle key={`c${i}`} cx={28 + i * 38} cy="30" r="8" fill={i === 1 ? '#05070b' : '#f8fafc'} opacity="0.55" />)}
          {[0, 1, 2].map((i) => <Box key={`b${i}`} x={18 + i * 38} y={46} w={20} h={4} r={2} fill="#05070b80" />)}
        </>
      );
    case 'crucigrama':
      return (
        <>
          {[0, 1, 2, 3, 4].map((i) => <Box key={`h${i}`} x={22 + i * 15} y={30} w={13} h={13} r={3} fill={tint} />)}
          {[0, 1, 3].map((i) => <Box key={`a${i}`} x={37} y={15 + i * 15} w={13} h={13} r={3} fill={i === 1 ? tint : '#e9eef8'} />)}
          {[1, 2, 3].map((i) => <Box key={`b${i}`} x={82} y={30 + (i - 1) * 15} w={13} h={13} r={3} fill={i === 1 ? tint : '#e9eef8'} />)}
          <Word x={28.5} y={41} size={12} fill="#05070b">G</Word>
          <Word x={43.5} y={41} size={12} fill="#05070b">O</Word>
          <Word x={58.5} y={41} size={12} fill="#05070b">L</Word>
        </>
      );
    case 'naciones':
      return (
        <>
          <circle cx="60" cy="37" r="28" fill="none" stroke={tint} strokeWidth="3" />
          <ellipse cx="60" cy="37" rx="12" ry="28" fill="none" stroke={tint} strokeWidth="2" />
          <path d="M32 37H88M37 21H83M37 53H83" stroke={tint} strokeWidth="2" />
        </>
      );
  }
}

export function GamePreview({ kind, tint }: { kind: PreviewKind; tint: string }) {
  return (
    <svg viewBox="0 0 120 74" aria-hidden className="block aspect-[120/74] w-full">
      {art(kind, tint)}
    </svg>
  );
}
