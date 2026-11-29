/* Ficha de una leyenda: su carta, sus cifras y los clubes donde jugó. */
import { primeOf } from '../data/live/portraits';
import { retroOf } from '../data/retro';
import { countryName } from '../i18n/countries';
import { legendGoals, type GamePlayer } from '../data/pools';
import { teamById } from '../data/teams';
import { locale, t } from '../i18n';
import { AuthenticKit, TeamCrest } from './club';
import { FutCard } from './FutCard';
import { Sheet } from './ui';

/** Los que son selecciones se traducen */
const COUNTRY_KITS = new Set(['Argentina', 'Países Bajos', 'España', 'Italia', 'Brasil', 'Alemania Federal']);

export function LegendSheet({ player, onClose }: { player: GamePlayer | undefined; onClose: () => void }) {
  const legend = player?.legend;
  const photo = player ? primeOf(player.id) : undefined;
  const retro = player ? retroOf(player.id) : undefined;
  return (
    <Sheet open={!!player} onClose={onClose} title={player?.name ?? ''}>
      {player && legend && (
        <>
          <div className="flex justify-center">
            <FutCard player={player} width={210} nation={player.nation} />
          </div>
          {retro && (
            <div className="mt-4 flex items-center gap-4 rounded-2xl bg-white/[0.04] p-3">
              <AuthenticKit design={retro.design} size={72} />
              <p className="min-w-0 flex-1">
                <span className="block text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Camiseta de su época (dibujo)')}</span>
                <span className="display block truncate text-xl">{COUNTRY_KITS.has(retro.team) ? countryName(retro.team) : retro.team} · {retro.year}</span>
              </p>
            </div>
          )}
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              [t('Goles'), legendGoals(legend)],
              [t('Mundiales'), legend.worldCups],
              [t('Champions'), legend.champions],
              [t('Balones de Oro'), legend.ballonDor],
              [t('Internacional'), legend.caps],
              [t('Nacimiento'), legend.born ? new Date(`${legend.born}T12:00:00`).toLocaleDateString(locale(), { year: 'numeric' }) : '—'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-white/[0.04] p-2">
                <dd className="display text-2xl text-gold">{value}</dd>
                <dt className="break-words text-[10px] font-extrabold uppercase tracking-wide text-muted">{label}</dt>
              </div>
            ))}
          </dl>
          <ul className="mt-4 flex flex-wrap justify-center gap-3">
            {(player.clubs ?? []).map((id) => (
              <li key={id} className="flex w-16 flex-col items-center gap-1 text-center">
                <TeamCrest team={id} size={36} />
                <span className="w-full truncate text-[10px] font-bold text-muted">{teamById(id).name}</span>
              </li>
            ))}
          </ul>
          <a href={legend.source} target="_blank" rel="noreferrer" className="mt-4 block text-center text-xs text-muted underline">
            {t('Datos: Wikipedia')}
          </a>
          {photo && (
            <a href={photo.page} target="_blank" rel="noreferrer" className="mt-2 block text-center text-xs text-muted underline">
              {t('Foto: {author} · {license} · Wikimedia Commons', { author: photo.author, license: photo.license })}
            </a>
          )}
        </>
      )}
    </Sheet>
  );
}
