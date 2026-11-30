/* La carta del fantasy: puntos y puesto, cara, escudo, camiseta, nombre y un dato al pie. */
import type { ReactNode } from 'react';
import { useArt, type FPlayer } from '../../lib/fantasy';
import { t } from '../../i18n';
import { teamById } from '../../data/teams';
import { PlayerPortrait, TeamCrest, TeamShirt } from '../club';
import { tierOf } from '../FutCard';

/** Borde metálico y fondo de la carta según el valor del jugador. */
const LOOK: Record<string, { edge: string; face: string; ink: string }> = {
  gold: { edge: 'linear-gradient(160deg, #fff1bd, #f5b73b 40%, #8a5f14 72%, #ffd87a)', face: 'linear-gradient(165deg, #5a4313, #1c160a 55%, #0b0f19)', ink: '#ffd87a' },
  silver: { edge: 'linear-gradient(160deg, #ffffff, #9fb0c6 45%, #475569 74%, #dbe4ee)', face: 'linear-gradient(165deg, #3a4659, #151b26 55%, #0b0f19)', ink: '#e2eaf4' },
  bronze: { edge: 'linear-gradient(160deg, #ffc9a0, #b06c40 50%, #5c3319)', face: 'linear-gradient(165deg, #4a2b17, #1c120c 55%, #0b0f19)', ink: '#f0b88a' },
  plain: { edge: 'linear-gradient(160deg, rgb(255 255 255 / 0.65), rgb(255 255 255 / 0.15) 45%, rgb(255 255 255 / 0.35))', face: 'linear-gradient(165deg, #263043, #10141f 55%, #0b0f19)', ink: '#e8edf5' },
};

/** Silueta de escudo: esquinas cortadas arriba y punta abajo. */
const SHAPE = 'polygon(0 7%, 11% 0, 89% 0, 100% 7%, 100% 87%, 82% 95%, 50% 100%, 18% 95%, 0 87%)';

export function FutMini({ player, captain, score, footer }: {
  player: FPlayer;
  captain?: boolean;
  /** Puntos de la esquina; sin ellos, los de toda la temporada */
  score?: ReactNode;
  footer?: ReactNode;
}) {
  const art = useArt();
  const card = art(player);
  const look = LOOK[tierOf(player.value)] ?? LOOK.plain;
  return (
    <span className="relative block w-full select-none [-webkit-touch-callout:none] [&_img]:pointer-events-none">
      <span className="block drop-shadow-[0_6px_10px_rgb(0_0_0/0.7)]">
        <span className="block p-[1.5px]" style={{ background: look.edge, clipPath: SHAPE }}>
          <span className="block pb-[9%]" style={{ background: look.face, clipPath: SHAPE }}>
            <span className="relative flex aspect-[1/0.9] items-end justify-end overflow-hidden">
              <span className="-mr-1 block">
                <PlayerPortrait player={card} size={50} bare />
              </span>
              <span className="absolute left-1 top-1 flex flex-col items-center leading-none" style={{ color: look.ink }}>
                <b className="display text-[17px] leading-none">{score ?? player.points}</b>
                <b className="text-[6.5px] font-extrabold uppercase tracking-wider opacity-80">{t('PTS')}</b>
                <b className="text-[7px] font-extrabold uppercase tracking-wider">{t(player.position)}</b>
                <span className="mt-0.5"><TeamCrest team={player.team} size={12} /></span>
              </span>
              <span className="absolute -bottom-0.5 right-0"><TeamShirt team={player.team} number={player.number ?? undefined} size={18} /></span>
            </span>
            <span className="display block truncate border-t px-0.5 pt-0.5 text-center text-[11px] uppercase leading-tight" style={{ borderColor: `${look.ink}55` }}>
              {player.name.split(' ').slice(-1)[0]}
            </span>
            <span className="flex h-[13px] items-center justify-center gap-1 text-[8px] font-extrabold uppercase tracking-wide text-muted">{footer ?? teamById(player.team).code}</span>
          </span>
        </span>
      </span>
      {captain && <span aria-label={t('Capitán')} className="display absolute -right-1 -top-1.5 z-10 grid size-5 place-items-center rounded-full border border-night bg-gold text-[11px] text-night shadow-[0_0_12px_rgb(245_183_59/0.9)]">C</span>}
      {player.suspended && <span className="display absolute inset-x-0 top-1/3 z-10 rounded bg-crimson px-0.5 text-center text-[10px] text-white">{t('Sancionado')}</span>}
    </span>
  );
}
