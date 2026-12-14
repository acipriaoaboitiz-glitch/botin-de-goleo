/*
 * El sobre, como los del EA FC: una pieza de metal de su color con las esquinas cortadas en bisel, un
 * marco doble que brilla, la silueta de una carta en el centro entre rayos con el escudo de la app,
 * y abajo una banda oscura con el nombre y cuántas cartas trae. Crece con el hueco que le den.
 */
import type { CSSProperties, ReactNode } from 'react';

/** Las esquinas cortadas en bisel, en % del ancho y del alto */
const CUT = 7;
const bevel = (inset = 0) => {
  const a = inset;
  const c = CUT + inset * 0.4;
  const h = c * 0.68;
  return `polygon(${c}% ${a}%, ${100 - c}% ${a}%, ${100 - a}% ${h}%, ${100 - a}% ${100 - h}%, ${100 - c}% ${100 - a}%, ${c}% ${100 - a}%, ${a}% ${100 - h}%, ${a}% ${h}%)`;
};
const OUTLINE = bevel();
/** La silueta de una carta, como las del draft */
const SHIELD = 'polygon(50% 0%, 64% 5%, 100% 5%, 100% 76%, 88% 88%, 50% 100%, 12% 88%, 0% 76%, 0% 5%, 36% 5%)';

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
      style={{ aspectRatio: '0.66', filter: dim ? undefined : `drop-shadow(0 12px 18px rgb(0 0 0 / 0.6)) drop-shadow(0 0 18px ${light}70)` }}
    >
      {/* El canto de metal claro */}
      <span className="absolute inset-0" style={{ clipPath: OUTLINE, background: `linear-gradient(160deg, #fff 0%, ${light} 22%, ${dark} 55%, ${light} 85%, #fff 100%)` }} />
      <span className="absolute inset-[2.2%] overflow-hidden" style={{ clipPath: OUTLINE, background: `radial-gradient(120% 75% at 50% 36%, ${light} 0%, ${dark} 58%, #05070b 100%)` }}>
        {/* Las vetas del metal y un reflejo ancho en diagonal */}
        <span className="absolute inset-0 opacity-[0.18]" style={{ backgroundImage: 'repeating-linear-gradient(115deg, #fff 0 1px, transparent 1px 6px)' }} />
        {overlay && <span className="absolute inset-0" style={overlay} />}
        {/* Rayos detrás de la carta */}
        <span
          className="absolute left-1/2 top-[38%] size-[170%] -translate-x-1/2 -translate-y-1/2 opacity-60"
          style={{ background: `repeating-conic-gradient(from 0deg, ${light}55 0deg 6deg, transparent 6deg 18deg)`, maskImage: 'radial-gradient(circle, #000 0%, transparent 46%)' }}
        />
        <span className="absolute inset-0" style={{ background: 'linear-gradient(125deg, transparent 28%, rgb(255 255 255 / 0.42) 40%, transparent 52%)' }} />

        {/* Arriba, la marca */}
        <span className="display absolute inset-x-0 top-[5.5%] text-center text-[clamp(7px,7.5cqw,13px)] uppercase italic tracking-[0.12em] text-white/85 [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">Botín de Goleo</span>

        {/* La carta en el centro, con su borde de metal y el escudo de la app */}
        <span className="absolute left-1/2 top-[15%] w-[56%] -translate-x-1/2" style={{ aspectRatio: '0.74', filter: `drop-shadow(0 0 10px ${light}) drop-shadow(0 6px 8px rgb(0 0 0 / 0.6))` }}>
          <span className="absolute inset-0" style={{ clipPath: SHIELD, background: `linear-gradient(160deg, #fff, ${light} 35%, ${dark} 70%, ${light})` }} />
          <span className="absolute inset-[5%] grid place-items-center" style={{ clipPath: SHIELD, background: `linear-gradient(170deg, ${light}, ${dark} 70%)` }}>
            <span className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(115deg, #fff 0 1px, transparent 1px 5px)' }} />
            <img src="./icon.svg" alt="" className="relative w-[64%] rounded-[18%] shadow-[0_6px_14px_rgb(0_0_0/0.55)]" />
          </span>
        </span>

        {/* Abajo, la banda oscura con el nombre y las cartas */}
        <span className="absolute inset-x-0 bottom-0 flex h-[30%] flex-col items-center justify-center gap-[3cqw] border-t px-[8%]" style={{ borderColor: `${light}aa`, background: `linear-gradient(to bottom, rgb(5 7 11 / 0.55), rgb(5 7 11 / 0.92))`, boxShadow: `inset 0 1px 0 ${light}55` }}>
          {name && (
            <span className="display line-clamp-2 text-center text-[clamp(9px,10cqw,20px)] uppercase italic leading-[0.92] [overflow-wrap:anywhere] text-white [text-shadow:0_2px_6px_rgb(0_0_0/0.8)]">{name}</span>
          )}
          {(count !== undefined || badge) && (
            <span className="flex items-center gap-[2.5cqw]">
              {count !== undefined && (
                <span className="display flex items-center gap-[2cqw] rounded-full px-[5cqw] text-[clamp(8px,8.5cqw,15px)] leading-[1.5] text-night" style={{ background: light }}>
                  <span aria-hidden className="inline-block h-[1.05em] w-[0.75em] rounded-[2px] border-[1.5px] border-night/70" />
                  ×{count}
                </span>
              )}
              {badge && <span className="display rounded-full bg-black/70 px-[4cqw] text-[clamp(8px,8.5cqw,15px)] leading-[1.5] text-white ring-1 ring-white/40">{badge}</span>}
            </span>
          )}
        </span>

        {/* El marco de dentro, que brilla del color del sobre */}
        <span className="pointer-events-none absolute inset-[3.5%]" style={{ clipPath: bevel(0), boxShadow: `inset 0 0 0 1.5px ${light}cc, inset 0 0 14px ${light}66` }} />
        {shine && !dim && <span className="shine absolute inset-0" />}
      </span>
    </span>
  );
}
