/* Carta de jugador: marco metálico, cara, escudo, camiseta y cifra. La usan el fantasy, las leyendas y los minijuegos. */
import type { ReactNode } from 'react';
import { countryEs } from '../data/countries';
import { teamById } from '../data/teams';
import { retroOf } from '../data/retro';
import { AuthenticKit, Flag, PlayerPortrait, TeamCrest, TeamShirt, type PortraitPlayer } from './club';
import { t } from '../i18n';

const METALS = {
  plain: 'linear-gradient(160deg, rgb(255 255 255 / 0.35), rgb(255 255 255 / 0.06) 40%, rgb(255 255 255 / 0.18))',
  bronze: 'linear-gradient(160deg, #f6cfae, #c07a45 30%, #5b3217 70%, #c07a45)',
  silver: 'linear-gradient(160deg, #ffffff, #b6c2d2 30%, #56647a 70%, #cbd5e1)',
  gold: 'linear-gradient(160deg, #ffe7a8, #f5b73b 30%, #7a5310 70%, #f5b73b)',
};

export type Tier = keyof typeof METALS;

/** El metal de la carta según lo que vale el jugador. */
export const tierOf = (value: number): Tier => (value >= 15e6 ? 'gold' : value >= 5e6 ? 'silver' : value > 0 ? 'bronze' : 'plain');

export function FutCard({
  player, width = 160, value, label, nation, face, footer, highlight, name, position, tier = 'plain',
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
  /** Puesto, ya traducido */
  position?: string;
  tier?: Tier;
}) {
  const color = teamById(player.team).colors[0];
  // Las leyendas llevan carta dorada y marfil
  const legend = player.id.startsWith('leg:');
  const retro = retroOf(player.id);
  return (
    <div
      className={`relative shrink-0 rounded-[20px] ${legend ? 'p-[2px]' : 'p-px'}`}
      style={{
        width,
        background: METALS[highlight || legend ? 'gold' : tier],
        boxShadow: '0 22px 40px -22px rgb(0 0 0 / 0.95)',
      }}
    >
      <div
        className="overflow-hidden rounded-[19px] bg-surface"
        style={{
          backgroundImage: legend
            ? 'linear-gradient(165deg, rgb(255 241 204 / 0.5), rgb(245 183 59 / 0.18) 40%, transparent 70%)'
            : `linear-gradient(165deg, ${color}66, transparent 55%)`,
        }}
      >
        <div className="relative flex justify-end pr-1 pt-2" style={{ height: width * 0.9 }}>
          <span className="absolute left-2 top-2 z-10 flex flex-col items-center gap-1">
            {value !== undefined && (
              <span className="flex flex-col items-center">
                <b className="display text-gold" style={{ fontSize: width * 0.14 }}>{value}</b>
                {label && <span className="text-[8px] font-extrabold uppercase tracking-widest text-muted">{label}</span>}
              </span>
            )}
            {position && <b className="display uppercase text-ink" style={{ fontSize: width * 0.1 }}>{position}</b>}
            <TeamCrest team={player.team} size={width * 0.15} />
            {nation && <Flag nation={countryEs(nation)} size={width * 0.15} />}
          </span>
          <span className="self-end">{face ?? <PlayerPortrait player={player} size={width * 0.76} bare />}</span>
          {/* La camiseta de esta temporada no es la de una leyenda */}
          {!legend && !face && (
            <span className="absolute bottom-0.5 right-0.5">
              <TeamShirt team={player.team} number={player.no} size={width * 0.24} />
            </span>
          )}
          {/* La leyenda, con la camiseta de su época dorada */}
          {retro && !face && (
            <span className="absolute bottom-0.5 right-0.5">
              <AuthenticKit design={retro.design} size={width * 0.22} />
            </span>
          )}
          {legend && (
            <span className="absolute bottom-1 left-2 rounded-full bg-gradient-to-r from-[#fff1cc] to-[#f5b73b] px-2 text-[9px] font-extrabold uppercase tracking-widest text-night">
              {t('Leyenda')}
            </span>
          )}
        </div>
        <p className="display truncate border-t border-white/[0.12] bg-black/45 px-2 py-1.5 text-center uppercase" style={{ fontSize: Math.max(12, width * ((name ?? player.name).length > 18 ? 0.095 : 0.115)) }}>
          {name ?? player.name}
        </p>
        {footer && <div className="bg-black/45 px-2 pb-2 text-center">{footer}</div>}
      </div>
    </div>
  );
}
