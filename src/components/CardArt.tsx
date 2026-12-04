/*
 * El dibujo de cada carta: la trama de su metal, facetas y cintas de luz, la placa del nombre y los
 * filetes del marco. Solo diseño, sin iconos. Leyendas e ídolos tienen su propia composición. Todo
 * es vector quieto sobre la carta de 64×92: pesa poco aunque haya muchas en pantalla.
 */
import type { Metal } from './CardShell';

type Style = 'bronze' | 'silver' | 'platinum' | 'gold' | 'top' | 'idol' | 'legend' | 'xmas';

const STYLES: Record<Metal, Style> = {
  bronze: 'bronze', silver: 'silver', platinum: 'platinum', gold: 'gold', top: 'top',
  idol: 'idol', legend: 'legend', xmas: 'xmas', plain: 'platinum', onyx: 'gold', goat: 'legend',
};

interface Look {
  rim: [string, string, string];
  fill: [string, string, string];
  shine: string;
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
      return { w: 2.6, h: 2.6, seen: 0.34, turn: 30, art: <circle cx="1.3" cy="1.3" r=".5" fill={c} /> };
    case 'xmas':
      // Copos pequeños repartidos
      return { w: 7, h: 7, seen: 0.32, art: <path d="M2 1.2V2.8M1.2 2H2.8M5.2 4.6V5.8M4.6 5.2H5.8" {...line} strokeLinecap="round" /> };
    case 'legend':
      return { w: 4.6, h: 7, seen: 0.17, art: <path d="M2.3 0L4.6 3.5L2.3 7L0 3.5Z" {...line} /> };
  }
}

/** Anillos de radios alrededor de la cara */
const rays = (n: number, from: number, to: number) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    const at = (r: number) => `${(39 + Math.cos(a) * r).toFixed(2)} ${(29 + Math.sin(a) * r).toFixed(2)}`;
    return `M${at(from)}L${at(i % 2 ? to : to + 5)}`;
  }).join('');

const LEGEND_RAYS = rays(40, 24.5, 28);

/** La silueta del pico repetida hacia dentro: líneas que acompañan el borde de abajo */
const vee = (y: number, inset: number) =>
  `M${1 + inset} ${y}C${2.5 + inset} ${y + 6} ${6 + inset} ${y + 8} ${11 + inset * 0.8} ${y + 9}C${20 + inset * 0.5} ${y + 11.4} 27 ${y + 14.6} 32 ${y + 18.4}C37 ${y + 14.6} ${44 - inset * 0.5} ${y + 11.4} ${53 - inset * 0.8} ${y + 9}C${58 - inset} ${y + 8} ${61.5 - inset} ${y + 6} ${63 - inset} ${y}`;

/** El abeto de la carta de Navidad: cuatro pisos de ramas y el tronco */
const XMAS_TREE =
  'M39.5 6L48 19H44.5L53 30H48.5L57.5 41H52.5L62 52H43V57H36V52H17L26.5 41H21.5L30.5 30H26L34.5 19H31Z';
/** Las luces del abeto: posición y color */
const XMAS_LIGHTS: [number, number, string][] = [
  [33, 21.2, '#ff4d5e'], [39.5, 22.6, '#ffd84a'], [46, 20.8, '#4dd2ff'],
  [29, 31.6, '#ffd84a'], [36, 33.4, '#4dd2ff'], [43, 33.4, '#ff4d5e'], [50, 31, '#7dff9a'],
  [25, 41.8, '#4dd2ff'], [32, 43.8, '#ff4d5e'], [47, 43.8, '#ffd84a'], [54, 41, '#ff4d5e'],
  [21, 51.6, '#ff4d5e'], [58, 51, '#4dd2ff'],
];
/** Copos que caen: posición y tamaño */
const XMAS_SNOW: [number, number, number][] = [
  [5, 12, 0.6], [11, 18, 0.45], [4, 30, 0.5], [12, 36, 0.4], [6, 56, 0.55], [14, 63, 0.4], [3, 66, 0.45],
  [60, 25, 0.5], [55, 33, 0.4], [61, 40, 0.55], [52, 62, 0.45], [60, 66, 0.5], [25, 10, 0.4], [50, 12, 0.45],
  [20, 26, 0.35], [57, 59, 0.35], [9, 70, 0.4], [28, 4, 0.5], [47, 4, 0.4],
];

/** Lo que va dentro de la silueta, detrás de todo */
export function CardTexture({ metal, look, id }: { metal: Metal; look: Look; id: string }) {
  const style = STYLES[metal];
  const hero = style === 'idol' || style === 'legend' || style === 'xmas';
  const tile = texture(style, look.shine);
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
      <rect y="44" width="64" height="48" fill={`url(#${id}d)`} opacity={hero ? 0.9 : 0.5} />

      {style === 'legend' && (
        <>
          {/* Cristal tallado: facetas grandes que cruzan la carta */}
          <path d="M-2 44L30 -2H40L-2 60Z" fill={light} opacity="0.09" />
          <path d="M-2 66L52 -2H55L-2 71Z" fill={accent} opacity="0.22" />
          <path d="M66 30L30 94H44L66 54Z" fill={light} opacity="0.07" />
          <path d="M66 24L26 94H28L66 29Z" fill={accent} opacity="0.2" />
          {/* La aureola tras la cara */}
          <g fill="none" stroke={look.shine}>
            <circle cx="39" cy="29" r="18" strokeWidth="0.55" opacity="0.8" />
            <circle cx="39" cy="29" r="20.2" strokeWidth="1.5" strokeDasharray="0.35 1.77" opacity="0.7" />
            <circle cx="39" cy="29" r="22.8" strokeWidth="0.3" strokeDasharray="14 5" opacity="0.75" />
            <path d={LEGEND_RAYS} strokeWidth="0.3" opacity="0.4" />
          </g>
          {/* Abanicos de líneas en los costados */}
          <g fill="none" stroke={`url(#${id}s)`} strokeWidth="0.8">
            {[0, 1, 2, 3].map((i) => (
              <g key={i} opacity={1 - i * 0.18}>
                <path d={`M-2 ${88 - i * 3.4}C${14 - i * 2} ${76 - i * 4} ${12 - i * 2} ${54 - i * 4} -2 ${38 - i * 5}`} />
                <path d={`M66 ${88 - i * 3.4}C${50 + i * 2} ${76 - i * 4} ${52 + i * 2} ${54 - i * 4} 66 ${38 - i * 5}`} />
              </g>
            ))}
          </g>
        </>
      )}

      {style === 'xmas' && (
        <>
          {/* Un abeto enorme detrás del jugador, con su estrella, luces de colores y bolas */}
          <circle cx="39.5" cy="32" r="26" fill="#ffd84a" opacity="0.08" />
          <path d={XMAS_TREE} fill="#0d4f2c" opacity="0.82" />
          <path d={XMAS_TREE} fill="none" stroke="#3fbf73" strokeWidth="0.4" opacity="0.7" />
          <g fill="none" stroke="#f7d774" strokeWidth="0.35" opacity="0.9">
            <path d="M31 20C36 23 43 23 48 19" />
            <path d="M27 30C34 34 45 34 52 29" />
            <path d="M23 40C32 45 47 45 56 39" />
            <path d="M19 50C30 56 49 56 60 49" />
          </g>
          {/* Las luces parpadean a destiempo, como las de verdad */}
          {XMAS_LIGHTS.map(([x, y, c], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r="1.9" fill={c} opacity="0.35">
                <animate attributeName="opacity" values="0.45;0.08;0.45" dur={`${1.6 + (i % 4) * 0.35}s`} begin={`${(i * 0.37) % 1.5}s`} repeatCount="indefinite" />
              </circle>
              <circle cx={x} cy={y} r="0.8" fill={c} />
              <circle cx={x - 0.25} cy={y - 0.25} r="0.25" fill="#fff" opacity="0.9" />
            </g>
          ))}
          <path d="M39.5 1.6L40.6 4.4L43.6 4.5L41.3 6.3L42.1 9.2L39.5 7.5L36.9 9.2L37.7 6.3L35.4 4.5L38.4 4.4Z" fill="#ffd84a" stroke="#fff6c4" strokeWidth="0.3" />
          <circle cx="39.5" cy="5.6" r="5" fill="#ffd84a" opacity="0.25">
            <animate attributeName="r" values="4;6;4" dur="2.4s" repeatCount="indefinite" />
          </circle>
          {/* Nieve que cae */}
          <g fill="#fff">
            {XMAS_SNOW.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} opacity={0.55 + (i % 3) * 0.15} />)}
          </g>
          <g stroke="#fff" strokeWidth="0.4" strokeLinecap="round" opacity="0.85">
            {[[9, 46, 2.4], [58, 52, 2], [14, 7, 1.8]].map(([x, y, r], i) => (
              <path key={i} d={`M${x} ${y - r}V${y + r}M${x - r * 0.87} ${y - r / 2}L${x + r * 0.87} ${y + r / 2}M${x - r * 0.87} ${y + r / 2}L${x + r * 0.87} ${y - r / 2}`} />
            ))}
          </g>
          {/* Bolas que cuelgan del hombro derecho */}
          <g>
            <path d="M57 3V15M61 3V10" stroke="#f7d774" strokeWidth="0.25" />
            <circle cx="57" cy="17" r="2.4" fill="#d7263d" stroke="#ffd2d7" strokeWidth="0.3" />
            <path d="M55.2 16.3C56 15.3 57.4 15 58.4 15.6" fill="none" stroke="#fff" strokeWidth="0.35" opacity="0.8" />
            <rect x="56.3" y="14.1" width="1.4" height="0.9" fill="#f7d774" />
            <circle cx="61" cy="11.6" r="1.8" fill="#f7d774" stroke="#fff6c4" strokeWidth="0.3" />
            <rect x="60.4" y="9.4" width="1.2" height="0.8" fill="#d9b44a" />
          </g>
          {/* Nieve sobre los hombros de la carta */}
          <path d="M-2 0H66V6C61 8.4 58 5.4 54 7.4C50 9.4 47 6 43 7.2C39 8.4 36 5.2 32 6.4C28 7.6 25 5 21 7C17 9 14 5.8 10 7.6C6 9.4 3 6.8 -2 8.2Z" fill="#fff" />
          <path d="M-2 8.2C3 6.8 6 9.4 10 7.6C14 5.8 17 9 21 7C25 5 28 7.6 32 6.4C36 5.2 39 8.4 43 7.2C47 6 50 9.4 54 7.4C58 5.4 61 8.4 66 6" fill="none" stroke="#b9d8f5" strokeWidth="0.6" />
          {/* Acebo a los dos lados del pico */}
          {[[9, 75, 20], [55, 75, -20]].map(([x, y, turn], i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${turn}) scale(0.75)`}>
              <path d="M0 0C2 -2.4 5 -2.8 7.6 -1.4C6.4 -0.6 6.6 0.6 7.6 1.4C5 2.8 2 2.4 0 0Z" fill="#1f7a43" stroke="#0b3b20" strokeWidth="0.25" />
              <path d="M0 0C-2 -2.4 -5 -2.8 -7.6 -1.4C-6.4 -0.6 -6.6 0.6 -7.6 1.4C-5 2.8 -2 2.4 0 0Z" fill="#26904f" stroke="#0b3b20" strokeWidth="0.25" />
              <circle cx="0" cy="-1.3" r="1.25" fill="#e01b2f" />
              <circle cx="1.3" cy="0.6" r="1.15" fill="#c8102e" />
              <circle cx="-1.2" cy="0.7" r="1.1" fill="#ff3a4c" />
            </g>
          ))}
        </>
      )}

      {style === 'idol' && (
        <>
          {/* Focos desde arriba y dos aros partidos tras la cara */}
          <path d="M-3 -2L33 40L12 52ZM67 -2L45 40L67 52Z" fill={look.shine} opacity="0.14" />
          <g fill="none">
            <circle cx="39" cy="29" r="19" stroke={light} strokeWidth="1.3" strokeDasharray="22 6 8 6" opacity="0.6" />
            <circle cx="39" cy="29" r="22.5" stroke={accent} strokeWidth="0.6" strokeDasharray="40 12" strokeDashoffset="16" opacity="0.85" />
            <circle cx="39" cy="29" r="26" stroke={light} strokeWidth="0.3" strokeDasharray="3 2.4" opacity="0.55" />
          </g>
          {/* Cintas que barren la carta de lado a lado */}
          <path d="M-3 63C14 49 30 76 67 39V47C34 81 15 58 -3 74Z" fill={`url(#${id}s)`} opacity="0.62" />
          <path d="M-3 78C18 61 38 91 67 56V61C40 95 20 69 -3 84Z" fill={`url(#${id}s)`} opacity="0.45" />
          <g fill="none" stroke={`url(#${id}s)`}>
            <path d="M-3 58C14 44 30 71 67 34" strokeWidth="0.6" />
            <path d="M-3 78C16 63 32 88 67 52" strokeWidth="0.35" />
            <path d="M-3 87C20 73 40 97 67 67" strokeWidth="0.7" />
            <path d="M-3 44C8 36 12 40 22 31" strokeWidth="0.45" />
          </g>
          {/* Astillas de color en las esquinas */}
          <path d="M-2 18L9 33L-2 40ZM66 46L55 56L66 66Z" fill={accent} opacity="0.42" />
          <path d="M-2 30L5 40L-2 46ZM66 38L58 47L66 52Z" fill={light} opacity="0.3" />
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

      {/* El pico: una cuña encendida y las líneas que lo acompañan */}
      {hero && (
        <>
          <path d={`${vee(73.6, 2)}V96H3Z`} fill={`url(#${id}r)`} opacity="0.34" />
          <path d="M32 92L21 80.5M32 92L43 80.5M32 92V82.5M32 92L26.5 82M32 92L37.5 82" fill="none" stroke={light} strokeWidth="0.22" opacity="0.55" />
        </>
      )}
      <g fill="none" stroke={`url(#${id}r)`}>
        <path d={vee(70.5, 0)} strokeWidth={hero ? 0.7 : 0.45} opacity="0.85" />
        {style !== 'bronze' && <path d={vee(73.6, 2)} strokeWidth="0.3" opacity="0.6" />}
        {hero && <path d={vee(67.4, 0)} strokeWidth="0.25" opacity="0.55" />}
      </g>

      {/* La placa del nombre: oscura, con filo y un reflejo arriba; en Navidad, una cinta de terciopelo */}
      {style === 'xmas' && (
        <defs>
          <linearGradient id={`${id}v`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#b0162c" />
            <stop offset="0.5" stopColor="#7d0b1d" />
            <stop offset="1" stopColor="#4a0611" />
          </linearGradient>
        </defs>
      )}
      <path d="M6 53.4H58L62.5 61.2L58 69.4H6L1.5 61.2Z" fill={style === 'xmas' ? `url(#${id}v)` : '#05030a'} opacity={style === 'xmas' ? 0.96 : hero ? 0.52 : 0.22} />
      <path d="M6 53.4H58M6 69.4H58" fill="none" stroke={`url(#${id}s)`} strokeWidth={hero ? 0.8 : 0.35} />
      {hero && (
        <>
          <path d="M6 53.4L1.5 61.2L6 69.4M58 53.4L62.5 61.2L58 69.4" fill="none" stroke={light} strokeWidth="0.6" />
          <path d="M8 55.3H56L59.4 61.2L56 67.5H8L4.6 61.2Z" fill="none" stroke={accent} strokeWidth="0.2" opacity="0.6" />
          <path d="M10 54H30L27 68.8H7Z" fill="#fff" opacity="0.07" />
        </>
      )}
      {style === 'xmas' && (
        <>
          {/* El lazo dorado del regalo, en la punta izquierda de la cinta */}
          <g transform="translate(5.2 61.2)">
            <path d="M0 0C-2.6 -3.6 -5.4 -2.6 -4.6 0C-5.4 2.6 -2.6 3.6 0 0Z" fill="#f2c94c" stroke="#8a6410" strokeWidth="0.25" />
            <path d="M0 0C2.6 -3.6 5.4 -2.6 4.6 0C5.4 2.6 2.6 3.6 0 0Z" fill="#ffd96b" stroke="#8a6410" strokeWidth="0.25" />
            <circle r="1.1" fill="#e8b833" stroke="#8a6410" strokeWidth="0.25" />
          </g>
        </>
      )}
    </>
  );
}

/** El remate del marco, por encima del borde: filetes en los hombros y los costados */
export function CardFiligree({ metal, look, id }: { metal: Metal; look: Look; id: string }) {
  const style = STYLES[metal];
  const hero = style === 'idol' || style === 'legend' || style === 'xmas';
  return (
    <g fill="none" stroke={`url(#${id}r)`} strokeLinecap="round">
      <path d="M3 14V9.6C8.5 9.6 14 8.6 18.5 5M61 14V9.6C55.5 9.6 50 8.6 45.5 5" strokeWidth="0.5" />
      {style !== 'bronze' && <path d="M4.8 13V11.8C10 11.7 15.5 10.4 20.5 7M59.2 13V11.8C54 11.7 48.5 10.4 43.5 7" strokeWidth="0.35" opacity="0.7" />}
      {hero && (
        <>
          <path d="M21 5.6C25 7 29 6.8 32 5.2C35 6.8 39 7 43 5.6" strokeWidth="0.4" />
          <path d="M2.9 20V46M61.1 20V46" strokeWidth="0.9" strokeDasharray="12 2.5 1.2 2.5" />
          <path d="M4.7 24V42M59.3 24V42" strokeWidth="0.25" opacity="0.8" />
          {/* Reflejos sobre el filo */}
          <path d="M9 4.9L17 3.2M55 81L47 83" stroke="#fff" strokeWidth="0.6" opacity="0.9" />
          <path d="M3.4 62V72" stroke={look.rim[0]} strokeWidth="0.7" />
          <path d="M60.6 18V28" stroke={look.rim[0]} strokeWidth="0.7" />
        </>
      )}
    </g>
  );
}
