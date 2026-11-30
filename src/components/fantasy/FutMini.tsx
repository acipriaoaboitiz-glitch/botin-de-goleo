/* La carta pequeña del fantasy: cara, escudo, camiseta, nombre, puesto y media. */
import { average, useArt, type SquadPlayer } from '../../lib/fantasy';
import { locale, t } from '../../i18n';
import { PlayerPortrait, TeamCrest, TeamShirt } from '../club';
import { tierOf } from '../FutCard';

const METAL: Record<string, string> = {
  gold: 'linear-gradient(160deg, #ffe7a8, #f5b73b 40%, #8a5f14 75%, #f5b73b)',
  silver: 'linear-gradient(160deg, #f8fafc, #94a3b8 45%, #475569 75%, #cbd5e1)',
  bronze: 'linear-gradient(160deg, #f0b88a, #a8643a 50%, #5c3319)',
  plain: 'linear-gradient(160deg, rgb(255 255 255 / 0.5), rgb(255 255 255 / 0.1) 45%, rgb(255 255 255 / 0.25))',
};

export function FutMini({ player, captain }: { player: SquadPlayer; captain?: boolean }) {
  const art = useArt();
  const card = art(player);
  return (
    <span className="relative block w-full">
      <span className="block overflow-hidden rounded-[10px] p-px" style={{ background: METAL[tierOf(player.value)] ?? METAL.plain }}>
        <span className="block overflow-hidden rounded-[9px] bg-[#0b0f19]">
          <span className="relative flex aspect-[1/0.92] items-end justify-center">
            <span className="grid w-full place-items-center">
              <PlayerPortrait player={card} size={52} bare />
            </span>
            <b className="display absolute left-1 top-0.5 text-[15px] text-gold">{average(player).toLocaleString(locale())}</b>
            <span className="absolute left-0.5 top-5"><TeamCrest team={player.team} size={14} /></span>
            <span className="absolute -bottom-0.5 right-0"><TeamShirt team={player.team} number={player.number ?? undefined} size={20} /></span>
          </span>
          <span className="display block truncate bg-black/80 px-0.5 py-0.5 text-center text-[11px] uppercase">{player.name.split(' ').slice(-1)[0]}</span>
          <span className="block bg-black/50 text-center text-[8px] font-extrabold uppercase tracking-widest text-muted">{t(player.position)}</span>
        </span>
      </span>
      {captain && <span className="display absolute -right-1 -top-1.5 grid size-5 place-items-center rounded-full bg-gold text-[11px] text-night shadow-[0_0_12px_rgb(245_183_59/0.9)]">C</span>}
    </span>
  );
}
