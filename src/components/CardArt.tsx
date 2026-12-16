/*
 * El dibujo de cada carta: la trama de su metal, facetas y cintas de luz, la placa del nombre y los
 * filetes del marco. Solo diseño, sin iconos. Leyendas e ídolos tienen su propia composición. Todo
 * es vector quieto sobre la carta de 64×92: pesa poco aunque haya muchas en pantalla.
 */
import type { PlainMetal } from './CardShell';

type Style = 'bronze' | 'silver' | 'platinum' | 'gold' | 'top' | 'idol' | 'legend';

const STYLES: Record<PlainMetal, Style> = {
  bronze: 'bronze', silver: 'silver', platinum: 'platinum', gold: 'gold', top: 'top',
  idol: 'idol', legend: 'legend', plain: 'platinum', onyx: 'gold', goat: 'legend',
};

interface Look {
  rim: [string, string, string];
  fill: [string, string, string];
  shine: string;
  dark?: boolean;
}

/** La trama del metal: ancho y alto de la tesela, su dibujo y cuánto se ve */
function texture(style: Style, c: string) {
  const line = { fill: 'none', stroke: c, strokeWidth: 0.28 };
  switch (style) {
    case 'bronze':
      return { w: 64, h: 1.7, seen: 0.2, art: <path d="M0 .5H64" {...line} /> };
    case 'silver':
      return { w: 2.6, h: 2.6, seen: 0.22, turn: 45, art: <path d="M.5 0V2.6" {...line} /> };
    case 'platinum':
      return { w: 6, h: 10.4, seen: 0.22, art: <path d="M3 0L6 1.7V5.2L3 6.9L0 5.2V1.7ZM3 6.9V10.4" {...line} /> };
    case 'gold':
      return { w: 5, h: 5, seen: 0.18, art: <path d="M2.5 0L5 2.5L2.5 5L0 2.5Z" {...line} /> };
    case 'top':
      return { w: 3.4, h: 3.4, seen: 0.16, turn: -35, art: <path d="M.5 0V3.4" {...line} /> };
    case 'idol':
      return { w: 2.6, h: 2.6, seen: 0.16, turn: 30, art: <circle cx="1.3" cy="1.3" r=".5" fill={c} /> };
    case 'legend':
      return { w: 4.6, h: 7, seen: 0.17, art: <path d="M2.3 0L4.6 3.5L2.3 7L0 3.5Z" {...line} /> };
  }
}

/** Una lengua de fuego: sale de la base (x, y), ancha w, sube h y se tuerce `lean` */
const tongue = (x: number, y: number, w: number, h: number, lean: number) =>
  `M${x - w / 2} ${y}C${x - w / 2} ${y - h * 0.45} ${x + lean - w * 0.3} ${y - h * 0.6} ${x + lean} ${y - h}C${x + lean * 0.4 + w * 0.15} ${y - h * 0.62} ${x + w / 2} ${y - h * 0.4} ${x + w / 2} ${y}Z`;
/** El fuego de los ídolos: varias lenguas a cada lado, que se abren hacia fuera */
const FLAMES = [
  tongue(0, 82, 12, 58, -4), tongue(7, 84, 9, 44, 3), tongue(-2, 66, 8, 36, 3), tongue(13, 86, 8, 28, 4), tongue(3, 50, 5, 20, -1),
  tongue(64, 82, 12, 58, 4), tongue(57, 84, 9, 44, -3), tongue(66, 66, 8, 36, -3), tongue(51, 86, 8, 28, -4), tongue(61, 50, 5, 20, 1),
].join('');
/** [x, y, radio, cuánto se ve] */
const EMBERS: [number, number, number, number][] = [
  [6, 30, 0.45, 0.9], [10, 22, 0.3, 0.6], [3.5, 40, 0.35, 0.7], [58, 36, 0.45, 0.9], [61, 26, 0.3, 0.7], [55, 20, 0.25, 0.5], [13, 44, 0.25, 0.55], [52, 46, 0.3, 0.6],
];

/** El sol de las leyendas: cuñas finas desde el centro de la cara */
const SUN = Array.from({ length: 28 }, (_, i) => {
  const a = (i * 2 * Math.PI) / 28;
  const w = 0.045;
  const at = (r: number, d: number) => `${(39 + Math.cos(a + d) * r).toFixed(2)} ${(29 + Math.sin(a + d) * r).toFixed(2)}`;
  return `M${at(6, 0)}L${at(60, -w)}L${at(60, w)}Z`;
});

/** Una hoja de laurel en la circunferencia de la aureola, inclinada con ella */
const laurel = (deg: number, side: 1 | -1) => {
  const a = (deg * Math.PI) / 180;
  const [x, y] = [39 + Math.cos(a) * 22.6, 29 + Math.sin(a) * 22.6];
  const turn = deg + 90 * side + 25 * side;
  return leafAt(x, y, turn);
};
const leafAt = (x: number, y: number, turn: number) => {
  const r = (turn * Math.PI) / 180;
  const [dx, dy] = [Math.cos(r) * 1.7, Math.sin(r) * 1.7];
  const [nx, ny] = [-Math.sin(r) * 0.7, Math.cos(r) * 0.7];
  const p = (u: number, v: number) => `${u.toFixed(2)} ${v.toFixed(2)}`;
  return `M${p(x - dx, y - dy)}Q${p(x + nx, y + ny)} ${p(x + dx, y + dy)}Q${p(x - nx, y - ny)} ${p(x - dx, y - dy)}Z`;
};
/** El laurel sube por los dos lados de la aureola, de abajo arriba */
const WREATH = [
  ...[150, 162, 174, 186, 198, 210, 222].map((d) => laurel(d, 1)),
  ...[30, 18, 6, -6, -18, -30, -42].map((d) => laurel(d, -1)),
].join('');

/** La silueta del pico repetida hacia dentro: líneas que acompañan el borde de abajo */
const vee = (y: number, inset: number) =>
  `M${1 + inset} ${y}C${2.5 + inset} ${y + 6} ${6 + inset} ${y + 8} ${11 + inset * 0.8} ${y + 9}C${20 + inset * 0.5} ${y + 11.4} 27 ${y + 14.6} 32 ${y + 18.4}C37 ${y + 14.6} ${44 - inset * 0.5} ${y + 11.4} ${53 - inset * 0.8} ${y + 9}C${58 - inset} ${y + 8} ${61.5 - inset} ${y + 6} ${63 - inset} ${y}`;

/** Lo que va dentro de la silueta, detrás de todo */
export function CardTexture({ metal, look, id }: { metal: PlainMetal; look: Look; id: string }) {
  const style = STYLES[metal];
  /** Las de metal oscurecen un poco menos el pie: su color es el que manda */
  const hero = style === 'idol' || style === 'legend';
  const tile = texture(style, look.dark ? look.rim[1] : look.shine);
  const [light, , accent] = look.rim;
  return (
    <>
      <defs>
        <pattern id={`${id}p`} width={tile.w} height={tile.h} patternUnits="userSpaceOnUse" patternTransform={tile.turn ? `rotate(${tile.turn})` : undefined}>
          {tile.art}
        </pattern>
        {/* Una cinta de luz: se enciende por el centro y se apaga en las puntas */}
        <linearGradient id={`${id}s`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={accent} stopOpacity="0" />
          <stop offset="0.45" stopColor={accent} stopOpacity="0.95" />
          <stop offset="0.75" stopColor={light} stopOpacity="0.8" />
          <stop offset="1" stopColor={light} stopOpacity="0" />
        </linearGradient>
        {/* El pie de la carta, hundido en el color de abajo */}
        <linearGradient id={`${id}d`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={look.fill[2]} stopOpacity="0" />
          <stop offset="1" stopColor={look.fill[2]} stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <rect width="64" height="92" fill={`url(#${id}p)`} opacity={tile.seen} />
      <rect y="44" width="64" height="48" fill={`url(#${id}d)`} opacity={hero ? 0.9 : 0.75} />

      {style === 'legend' && (
        <>
          {/* Icono: marfil y oro. Un sol de rayos dorados tras la cara */}
          <g>
            {SUN.map((d, i) => <path key={i} d={d} fill={i % 2 ? accent : look.rim[1]} opacity={i % 2 ? 0.35 : 0.22} />)}
          </g>
          {/* Aureola de oro, doble, con su corona de laurel a los lados */}
          <g fill="none">
            <circle cx="39" cy="29" r="19.5" stroke={look.rim[1]} strokeWidth="0.9" opacity="0.8" />
            <circle cx="39" cy="29" r="21.3" stroke={look.rim[1]} strokeWidth="0.35" strokeDasharray="0.6 1.1" />
            <circle cx="39" cy="29" r="25" stroke={look.rim[1]} strokeWidth="0.35" opacity="0.6" />
          </g>
          <path d={WREATH} fill={look.rim[1]} opacity="0.85" />
          {/* Facetas de oro en las esquinas y filos que bajan por los costados */}
          <path d="M-2 -2H22L-2 26Z" fill={accent} opacity="0.22" />
          <path d="M66 -2H48L66 20Z" fill={accent} opacity="0.18" />
          <path d="M-2 30L10 44L-2 52Z" fill={look.fill[2]} opacity="0.35" />
          <path d="M66 34L56 46L66 56Z" fill={look.fill[2]} opacity="0.3" />
          <g fill="none" stroke={`url(#${id}r)`} strokeWidth="0.45">
            <path d="M-2 40L6 34V24L2 20" />
            <path d="M66 40L58 34V24L62 20" />
            <path d="M-2 47L9 38" opacity="0.6" />
            <path d="M66 47L55 38" opacity="0.6" />
          </g>
        </>
      )}

      {style === 'idol' && (
        <>
          <defs>
            {/* El fuego: amarillo en la raíz, rojo y nada en la punta */}
            <linearGradient id={`${id}fl`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ffe07a" stopOpacity="1" />
              <stop offset="0.4" stopColor="#ff7a1a" stopOpacity="0.85" />
              <stop offset="1" stopColor="#c4161c" stopOpacity="0" />
            </linearGradient>
            <radialGradient id={`${id}em`} cx="39" cy="29" r="24" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#ffb347" stopOpacity="0.55" />
              <stop offset="1" stopColor="#ff4d1a" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* La brasa tras la cara y dos aros partidos */}
          <circle cx="39" cy="29" r="24" fill={`url(#${id}em)`} />
          <g fill="none">
            <circle cx="39" cy="29" r="19" stroke={light} strokeWidth="1.2" strokeDasharray="22 6 8 6" opacity="0.55" />
            <circle cx="39" cy="29" r="22.5" stroke={accent} strokeWidth="0.6" strokeDasharray="40 12" strokeDashoffset="16" opacity="0.85" />
          </g>
          {/* Lenguas de fuego que suben por los dos costados */}
          <path d={FLAMES} fill={`url(#${id}fl)`} />
          <path d={FLAMES} fill="none" stroke="#ffd25a" strokeWidth="0.25" opacity="0.6" />
          {/* Brasas que saltan */}
          {EMBERS.map(([x, y, r, o]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={o > 0.6 ? '#fff1b8' : '#ffb347'} opacity={o} />)}
        </>
      )}

      {style === 'top' && (
        <>
          <path d="M-2 30L13 51L-2 64ZM66 30L51 51L66 64Z" fill={look.shine} opacity="0.16" />
          <path d="M-2 40L7 52L-2 59ZM66 40L57 52L66 59Z" fill={light} opacity="0.2" />
          <path d="M-2 55L40 -2H46L-2 63Z" fill={look.shine} opacity="0.1" />
          <path d="M66 42L30 94H38L66 54Z" fill={look.shine} opacity="0.12" />
        </>
      )}

      {style === 'gold' && (
        <>
          <path d="M-2 52L36 -2H44L-2 63Z" fill="#fff" opacity="0.1" />
          <path d="M66 36L28 94H37L66 50Z" fill={look.shine} opacity="0.14" />
          <g fill="none" stroke={light}>
            <path d="M10 50A30 30 0 0 1 58 12" strokeWidth="0.45" opacity="0.6" />
            <path d="M6 55A36 36 0 0 1 66 10" strokeWidth="0.25" opacity="0.5" />
            <path d="M15 47A24 24 0 0 1 52 15" strokeWidth="0.25" strokeDasharray="2.5 1.8" opacity="0.6" />
          </g>
        </>
      )}

      {style === 'platinum' && (
        <g fill="none" stroke={light} strokeWidth="0.4" opacity="0.55">
          <path d="M-2 38H6L12 44V51M66 26H59L54 31V40L58 44H66M-2 74L8 68H15M66 70L57 64H50" />
          <path d="M-2 56L30 8M66 46L40 86" opacity="0.5" />
        </g>
      )}

      {style === 'silver' && (
        <>
          <path d="M-2 48L34 -2H40L-2 57Z" fill="#fff" opacity="0.12" />
          <path d="M66 40L32 94H38L66 49Z" fill="#fff" opacity="0.1" />
          <path d="M-2 60C18 50 40 62 66 34" fill="none" stroke={`url(#${id}s)`} strokeWidth="0.6" />
        </>
      )}

      {style === 'bronze' && <path d="M-2 54L38 -2H46L-2 66Z" fill={look.shine} opacity="0.1" />}

    </>
  );
}

/**
 * Lo que comparten todas las cartas, también las de promo, por encima de su fondo: el pico encendido
 * y la placa del nombre, oscura y con filos.
 */
export function CardPlate({ look, id, dark = 0.4, thin }: { look: Look; id: string; /** Cuánto se oscurece la placa */ dark?: number; /** Con una sola línea en el pico */ thin?: boolean }) {
  const [light, , accent] = look.rim;
  return (
    <>
      <defs>
        <linearGradient id={`${id}n`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={accent} stopOpacity="0" />
          <stop offset="0.45" stopColor={accent} stopOpacity="0.95" />
          <stop offset="0.75" stopColor={light} stopOpacity="0.8" />
          <stop offset="1" stopColor={light} stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* El pico: una cuña encendida y las líneas que lo acompañan */}
      <path d={`${vee(73.6, 2)}V96H3Z`} fill={`url(#${id}r)`} opacity="0.34" />
      <path d="M32 92L21 80.5M32 92L43 80.5M32 92V82.5M32 92L26.5 82M32 92L37.5 82" fill="none" stroke={light} strokeWidth="0.22" opacity="0.55" />
      <g fill="none" stroke={`url(#${id}r)`}>
        <path d={vee(70.5, 0)} strokeWidth={0.7} opacity="0.85" />
        {!thin && <path d={vee(73.6, 2)} strokeWidth="0.3" opacity="0.6" />}
      </g>

      {/* La placa del nombre: oscura, con filo y un reflejo arriba */}
      <path d="M6 51.6H58L62.5 58.8L58 66H6L1.5 58.8Z" fill={look.dark ? '#fffdf6' : '#05030a'} opacity={dark} />
      <path d="M6 51.6H58M6 66H58" fill="none" stroke={`url(#${id}n)`} strokeWidth={0.8} />
      <path d="M6 51.6L1.5 58.8L6 66M58 51.6L62.5 58.8L58 66" fill="none" stroke={light} strokeWidth="0.6" />
      <path d="M8 53.3H56L59.4 58.8L56 64.3H8L4.6 58.8Z" fill="none" stroke={accent} strokeWidth="0.2" opacity="0.6" />
      <path d="M10 52.2H30L27 65.4H7Z" fill="#fff" opacity="0.07" />
    </>
  );
}

/** El remate del marco, por encima del borde: filetes en los hombros y los costados */
export function CardFiligree({ look, id, thin }: { look: Look; id: string; /** El bronce, con un filete menos */ thin?: boolean }) {
  return (
    <g fill="none" stroke={`url(#${id}r)`} strokeLinecap="round">
      <path d="M3 14V9.6C8.5 9.6 14 8.6 18.5 5M61 14V9.6C55.5 9.6 50 8.6 45.5 5" strokeWidth="0.5" />
      {!thin && <path d="M4.8 13V11.8C10 11.7 15.5 10.4 20.5 7M59.2 13V11.8C54 11.7 48.5 10.4 43.5 7" strokeWidth="0.35" opacity="0.7" />}
      <path d="M21 5.6C25 7 29 6.8 32 5.2C35 6.8 39 7 43 5.6" strokeWidth="0.4" />
      <path d="M2.9 20V46M61.1 20V46" strokeWidth="0.9" strokeDasharray="12 2.5 1.2 2.5" />
      <path d="M4.7 24V42M59.3 24V42" strokeWidth="0.25" opacity="0.8" />
      {/* Reflejos sobre el filo */}
      <path d="M9 4.9L17 3.2M55 81L47 83" stroke="#fff" strokeWidth="0.6" opacity="0.9" />
      <path d="M3.4 62V72" stroke={look.rim[0]} strokeWidth="0.7" />
      <path d="M60.6 18V28" stroke={look.rim[0]} strokeWidth="0.7" />
    </g>
  );
}
