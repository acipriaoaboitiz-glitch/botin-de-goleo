/* Carta de jugador grande: la usan el mercado y los minijuegos. */
import type { ReactNode } from 'react';
import { countryEs } from '../data/countries';
import { teamById } from '../data/teams';
import { Flag, PlayerPortrait, TeamCrest, type PortraitPlayer } from './club';

export function FutCard({
  player, width = 160, value, label, nation, face, footer, highlight, name,
}: {
  player: PortraitPlayer;
  width?: number;
  /** Cifra de la esquina (valor, goles...) */
  value?: ReactNode;
  label?: string;
  nation?: string | null;
  /** Sustituye al retrato (cara tapada, pixelada...) */
  face?: ReactNode;
  /** Sustituye al nombre (cuando hay que adivinarlo) */
  name?: string;
  footer?: ReactNode;
  highlight?: boolean;
}) {
  const color = teamById(player.team).colors[0];
  return (
    <div
      className="relative shrink-0 rounded-[20px] p-px"
      style={{
        width,
        background: highlight
          ? 'linear-gradient(160deg, #ffe7a8, #f5b73b 30%, #7a5310 70%, #f5b73b)'
          : 'linear-gradient(160deg, rgb(255 255 255 / 0.35), rgb(255 255 255 / 0.06) 40%, rgb(255 255 255 / 0.18))',
        boxShadow: '0 22px 40px -22px rgb(0 0 0 / 0.95)',
      }}
    >
      <div className="overflow-hidden rounded-[19px] bg-surface" style={{ backgroundImage: `linear-gradient(165deg, ${color}66, transparent 55%)` }}>
        <div className="relative flex justify-end pr-1 pt-2" style={{ height: width * 0.82 }}>
          <span className="absolute left-2 top-2 z-10 flex flex-col items-center gap-1">
            {value !== undefined && (
              <span className="flex flex-col items-center">
                <b className="display text-gold" style={{ fontSize: width * 0.14 }}>{value}</b>
                {label && <span className="text-[8px] font-extrabold uppercase tracking-widest text-muted">{label}</span>}
              </span>
            )}
            <TeamCrest team={player.team} size={width * 0.15} />
            {nation && <Flag nation={countryEs(nation)} size={width * 0.15} />}
          </span>
          <span className="self-end">{face ?? <PlayerPortrait player={player} size={width * 0.76} bare />}</span>
        </div>
        <p className="display truncate border-t border-white/[0.12] bg-black/45 px-2 py-1.5 text-center uppercase" style={{ fontSize: Math.max(13, width * 0.115) }}>
          {name ?? player.name}
        </p>
        {footer && <div className="bg-black/45 px-2 pb-2 text-center">{footer}</div>}
      </div>
    </div>
  );
}
