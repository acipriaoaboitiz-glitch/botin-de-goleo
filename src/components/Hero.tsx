/* El partido destacado de la jornada, con las dos camisetas. */
import { kickoffOf, type Fixture } from '../data/fixtures';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { formatWhen } from '../lib/porra';
import { TeamCrest, TeamShirt } from './club';
import { PressCard } from './ui';

/** El próximo partido (en los 8 días siguientes) entre los equipos mejor clasificados. */
export function bestMatch(fixtures: Fixture[], order: string[]): Fixture | undefined {
  const now = Date.now();
  const upcoming = fixtures
    .filter((f) => !f.score && !f.live && kickoffOf(f).getTime() > now)
    .sort((a, b) => kickoffOf(a).getTime() - kickoffOf(b).getTime());
  const limit = upcoming[0] ? kickoffOf(upcoming[0]).getTime() + 8 * 86_400_000 : 0;
  const rank = (f: Fixture) => order.indexOf(f.home) + order.indexOf(f.away);
  return upcoming.filter((f) => kickoffOf(f).getTime() <= limit).sort((a, b) => rank(a) - rank(b))[0];
}

export function Hero({ match, stadium, onClick }: { match: Fixture; stadium?: string; onClick: () => void }) {
  const home = teamById(match.home);
  const away = teamById(match.away);
  return (
    <PressCard onClick={onClick} className="p-4" label={`${t('{home} contra {away}', { home: home.name, away: away.name })}, ${formatWhen(match)}`}>
      <span
        aria-hidden
        className="absolute inset-0"
        style={{ background: `linear-gradient(110deg, ${home.colors[0]}59, transparent 45%, transparent 55%, ${away.colors[0]}59)` }}
      />
      <span className="relative block text-center text-[11px] font-extrabold uppercase tracking-[0.18em] text-volt">{t('Partidazo')}</span>
      <span className="relative mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {[home, away].map((team, i) => (
          <span key={team.id} className={`flex min-w-0 flex-col items-center gap-2 ${i ? 'order-3' : ''}`}>
            <TeamShirt team={team.id} size={86} />
            <span className="flex min-w-0 max-w-full items-center gap-1.5">
              <TeamCrest team={team.id} size={22} />
              {/* Los nombres largos van en letra más pequeña para que se lean enteros */}
              <span className={`display truncate uppercase ${team.name.length > 11 ? 'text-[15px]' : 'text-xl'}`}>{team.name}</span>
            </span>
          </span>
        ))}
        <span className="display order-2 text-3xl text-muted">VS</span>
      </span>
      <span className="relative mt-2 block text-center text-sm font-bold">{formatWhen(match)}</span>
      <span className="relative block text-center text-xs text-muted">{stadium}</span>
    </PressCard>
  );
}
