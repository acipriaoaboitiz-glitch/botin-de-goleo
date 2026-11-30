/* Cinta de marcadores de las siete ligas. Al tocar un partido se abre su ficha. */
import { useState } from 'react';
import { competitionByCode } from '../../data/competitions';
import { teamById } from '../../data/teams';
import { locale, t } from '../../i18n';
import { MatchDetail } from '../../screens/OtherLeague';
import { TeamCrest } from '../club';
import { LeagueLogo } from '../LeagueCarousel';
import { MatchSheet } from '../MatchSheet';
import { useTelemetry, type TickerItem } from './telemetry';

const when = (item: TickerItem) =>
  new Date(item.at).toLocaleString(locale(), item.tbc ? { weekday: 'short', day: 'numeric' } : { weekday: 'short', hour: '2-digit', minute: '2-digit' });

export function Ticker() {
  const { ticker, live } = useTelemetry();
  const [open, setOpen] = useState<TickerItem>();
  // El partido abierto se sigue actualizando mientras se mira
  const shown = open && (ticker.find((x) => x.key === open.key) ?? open);

  return (
    <div className="hidden items-center gap-2 border-t border-white/[0.06] px-3 py-1 lg:flex">
      <span className={`display shrink-0 rounded-full px-2 text-[13px] uppercase ${live ? 'bg-crimson text-white' : 'bg-white/[0.08] text-muted'}`}>
        {live ? t('En directo') : t('Próximos')}
      </span>
      <ul aria-label={t('Marcadores')} className="no-scrollbar flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
        {ticker.map((item) => (
          <li key={item.key} className="shrink-0">
            <button
              type="button"
              onClick={() => setOpen(item)}
              aria-label={`${teamById(item.home).name} - ${teamById(item.away).name}`}
              className="flex h-11 items-center gap-1.5 rounded-xl border border-white/[0.07] bg-white/[0.03] px-2 hover:bg-white/[0.08]"
            >
              <LeagueLogo competition={competitionByCode(item.code)} size={14} />
              <TeamCrest team={item.home} size={20} />
              {item.score ? (
                <b className="display text-lg tabular-nums">{item.score[0]}-{item.score[1]}</b>
              ) : (
                <span className="whitespace-nowrap text-[11px] font-bold text-muted">{when(item)}</span>
              )}
              <TeamCrest team={item.away} size={20} />
              {item.minute !== undefined && <span className="animate-pulse text-[11px] font-extrabold tabular-nums text-crimson motion-reduce:animate-none">{t(item.minute)}</span>}
            </button>
          </li>
        ))}
        {!ticker.length && <li className="flex h-11 items-center text-xs text-muted">{t('Sin partidos a la vista')}</li>}
      </ul>

      <MatchSheet fixtureId={shown?.fixtureId} onClose={() => setOpen(undefined)} />
      {shown?.match && (
        <MatchDetail key={shown.code} code={shown.code} match={shown.match} goalAt={shown.goalAt} onClose={() => setOpen(undefined)} />
      )}
    </div>
  );
}
