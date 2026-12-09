/*
 * El sobre, como los del FIFA: aluminio de su color con brillo, los dos cierres dentados, el escudo de la
 * app en el centro, el nombre impreso abajo y cuántas cartas trae. Crece con el hueco que le den.
 */
import type { CSSProperties, ReactNode } from 'react';

/** El contorno con los dientes de arriba y de abajo */
const TEETH = 14;
const DEPTH = 2.2;
const zig = (top: boolean) =>
  Array.from({ length: TEETH * 2 + 1 }, (_, i) => {
    const x = (i / (TEETH * 2)) * 100;
    const y = top ? (i % 2 ? 0 : DEPTH) : i % 2 ? 100 : 100 - DEPTH;
    return `${x.toFixed(2)}% ${y}%`;
  });
const OUTLINE = `polygon(${[...zig(true), ...zig(false).reverse()].join(', ')})`;

export function PackArt({ foil, name, count, badge, dim, shine = true, overlay }: {
  foil: [string, string];
  /** Lo que va impreso abajo */
  name?: string;
  /** Las cartas que trae */
  count?: number;
  /** Arriba a la derecha: la media mínima, «Promo»… */
  badge?: ReactNode;
  /** Apagado: agotado o aún cerrado */
  dim?: boolean;
  shine?: boolean;
  /** El dibujo de una promo por encima del metal */
  overlay?: CSSProperties;
}) {
  const [light, dark] = foil;
  return (
    <span
      className={`relative block w-full [container-type:inline-size] ${dim ? 'opacity-45 saturate-50' : ''}`}
      style={{ aspectRatio: '0.68', filter: dim ? undefined : `drop-shadow(0 10px 18px rgb(0 0 0 / 0.55)) drop-shadow(0 0 16px ${light}66)` }}
    >
      <span className="absolute inset-0 overflow-hidden" style={{ clipPath: OUTLINE, background: `linear-gradient(150deg, ${light} 0%, ${dark} 48%, ${light} 78%, ${dark} 100%)` }}>
        {/* El aluminio: vetas finas y un reflejo ancho en diagonal */}
        <span className="absolute inset-0 opacity-25" style={{ backgroundImage: 'repeating-linear-gradient(115deg, #fff 0 1px, transparent 1px 7px)' }} />
        {overlay && <span className="absolute inset-0" style={overlay} />}
        <span className="absolute inset-0" style={{ background: 'linear-gradient(120deg, transparent 30%, rgb(255 255 255 / 0.45) 42%, transparent 54%)' }} />
        {/* Los cierres de arriba y abajo, con su sello */}
        <span className="absolute inset-x-0 top-0 h-[9%] border-b border-white/40 bg-black/20" style={{ backgroundImage: 'repeating-linear-gradient(90deg, rgb(255 255 255 / 0.25) 0 2px, transparent 2px 5px)' }} />
        <span className="absolute inset-x-0 bottom-0 h-[9%] border-t border-white/40 bg-black/20" style={{ backgroundImage: 'repeating-linear-gradient(90deg, rgb(255 255 255 / 0.25) 0 2px, transparent 2px 5px)' }} />
        {/* Un marco por dentro */}
        <span className="absolute inset-x-[7%] inset-y-[13%] rounded-[6%] border border-white/35" />
        <img src="./icon.svg" alt="" className="absolute left-1/2 top-[38%] w-[48%] -translate-x-1/2 -translate-y-1/2 rounded-[18%] shadow-[0_8px_18px_rgb(0_0_0/0.55)]" />
        {name && (
          <span className="display absolute inset-x-[10%] top-[63%] line-clamp-2 text-center text-[clamp(10px,11cqw,22px)] uppercase italic leading-[0.95] text-white [text-shadow:0_2px_4px_rgb(0_0_0/0.75)]">{name}</span>
        )}
        {count !== undefined && (
          <span className="display absolute bottom-[12%] left-1/2 -translate-x-1/2 rounded-full bg-black/45 px-2 text-[clamp(9px,9cqw,16px)] leading-[1.5] text-white">×{count}</span>
        )}
        {shine && !dim && <span className="shine absolute inset-0" />}
      </span>
      {badge && <span className="display absolute right-[6%] top-[11%] rounded-md bg-black/70 px-1.5 text-[clamp(9px,9cqw,15px)] leading-[1.45] text-white ring-1 ring-white/40">{badge}</span>}
    </span>
  );
}
