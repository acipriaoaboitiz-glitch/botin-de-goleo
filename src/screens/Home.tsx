import { Gamepad2, Shirt, Trophy } from 'lucide-react';
import { useState } from 'react';
import type { Route } from '../App';
import { TeamCrest, TeamShirt } from '../components/club';
import { MatchCard } from '../components/MatchCard';
import { MatchSheet } from '../components/MatchSheet';
import { Button, CountUp, ICON, Item, PageHeader, PressCard, SkeletonCard, Stagger } from '../components/ui';
import { currentRound, kickoffOf, type Fixture } from '../data/fixtures';
import { matchKey } from '../data/live/espn';
import { useClubs } from '../data/live/store';
import { teamById } from '../data/teams';
import { money, useFantasy } from '../lib/fantasy';
import { useSession } from '../lib/session';
import { Scorers } from './Liga';
import { formatWhen, shares, usePorra, usePorraData } from '../lib/porra';

export function Home({ go }: { go: (r: Route) => void }) {
  const { calendar, live, fixtures, table } = usePorraData();
  const [open, setOpen] = useState<string>();
  const { session, league, leagues } = useSession();

  const round = fixtures.length ? currentRound(fixtures, new Date()) : 1;
  const matches = fixtures
    .filter((f) => f.round === round)
    .sort((a, b) => kickoffOf(a).getTime() - kickoffOf(b).getTime());
  const playing = fixtures.filter((f) => f.live);
  const porra = usePorra(null, fixtures.length ? round : 0, playing.length > 0);
  const club = league ?? leagues[0];
  const fantasy = useFantasy(club?.id, fixtures.length ? round : 0, playing.length > 0);
  const me = (rows?: { id: string; total: number }[]) => rows?.find((r) => r.id === session?.id)?.total ?? 0;
  // Primero lo que está por jugarse; después, lo más reciente
  const next = [...matches.filter((f) => !f.score), ...matches.filter((f) => f.score).reverse()];

  const card = (f: Fixture) => (
    <MatchCard
      key={f.id}
      home={teamById(f.home)}
      away={teamById(f.away)}
      score={f.score ?? f.live?.score}
      minute={f.live?.minute}
      goalAt={live.goalAt[matchKey(f)]}
      meta={<span>{formatWhen(f)}{f.score ? ' · Final' : ''}</span>}
      onDetail={() => setOpen(f.id)}
      split={shares(porra.data?.community[matchKey(f)]) ?? [0, 0, 0]}
      splitLabel="Pronósticos de todos"
    />
  );
  const featured = bestMatch(fixtures, table.map((r) => r.id));
  const tiles = [
    { to: 'porra' as const, icon: Trophy, title: 'Porra · puntos', value: me(porra.data?.ranking), color: 'text-gold' },
    { to: 'fantasy' as const, icon: Shirt, title: club ? `Fantasy · ${money(club.balance)}` : 'Fantasy · puntos', value: me(fantasy.data?.standings), color: 'text-volt' },
  ];
  const heading = 'mb-2 text-xs font-extrabold uppercase tracking-widest text-muted';

  return (
    <>
      <PageHeader
        title="Botín de Goleo"
        kicker={session ? `Hola, ${session.name}` : 'La Liga 2026/27'}
        right={<img src="./icon.svg" alt="" className="size-14 rounded-2xl border border-white/10" />}
      />

      <div className="grid gap-4 md:grid-cols-[1.25fr_1fr]">
        <div className="space-y-4">
          {calendar.status === 'loading' && <><SkeletonCard /><SkeletonCard /></>}
          {calendar.status === 'error' && (
            <div className="card p-5 text-sm text-muted">
              No se pudo cargar el calendario.
              <Button variant="ghost" onClick={calendar.retry} className="mt-3">Reintentar</Button>
            </div>
          )}
          {playing.length > 0 && (
            <section>
              <h2 className={`${heading} !text-crimson`}>En directo</h2>
              <Stagger className="space-y-3">{playing.map(card)}</Stagger>
            </section>
          )}
          {calendar.status === 'ready' && featured && <Hero match={featured} onClick={() => setOpen(featured.id)} />}

          {calendar.status === 'ready' && (
            <section>
              <h2 className={heading}>Jornada {round}</h2>
              <Stagger className="space-y-3">
                {next.filter((f) => f.id !== featured?.id && !f.live).slice(0, 3).map(card)}
                <Button variant="ghost" className="w-full" onClick={() => go('porra')}>Ver los {matches.length} partidos</Button>
              </Stagger>
            </section>
          )}
        </div>

        <div className="space-y-4">
          <section>
            <h2 className={heading}>Tu temporada</h2>
            <Stagger className="grid grid-cols-2 gap-3">
              {tiles.map((t) => (
                <PressCard key={t.to} onClick={() => go(t.to)} className="p-4">
                  <t.icon {...ICON} className={t.color} />
                  <p className="display mt-4 text-5xl"><CountUp value={t.value} /></p>
                  <p className={`text-xs ${t.to === 'fantasy' && (club?.balance ?? 0) < 0 ? 'font-bold text-crimson' : 'text-muted'}`}>{t.title}</p>
                </PressCard>
              ))}
              <PressCard onClick={() => go('juegos')} className="col-span-2 flex items-center gap-4 p-4">
                <span className="grid size-12 place-items-center rounded-2xl bg-volt text-night"><Gamepad2 {...ICON} /></span>
                <span>
                  <span className="display block text-2xl uppercase">Minijuegos</span>
                  <span className="text-xs text-muted">Siete de Siete, Once Naciones y Camino a la Copa</span>
                </span>
              </PressCard>
            </Stagger>
          </section>

          {calendar.status === 'ready' && (
            <section>
              <h2 className={heading}>Arriba en la tabla</h2>
              <Stagger className="card">
                {table.slice(0, 5).map((r, i) => (
                  <Item key={r.id} className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-2 last:border-0">
                    <span className={`display w-4 text-lg ${i === 0 ? 'text-gold' : 'text-faint'}`}>{i + 1}</span>
                    <TeamCrest team={r.id} size={24} />
                    <span className="min-w-0 flex-1 truncate text-sm font-bold">{teamById(r.id).name}</span>
                    <span className="display text-2xl">{r.points}</span>
                  </Item>
                ))}
              </Stagger>
              <Button variant="ghost" className="mt-2 w-full" onClick={() => go('liga')}>Clasificación completa</Button>
            </section>
          )}

          <section>
            <h2 className={heading}>Bota de oro</h2>
            <Scorers limit={3} />
          </section>
        </div>
      </div>
      <MatchSheet fixtureId={open} onClose={() => setOpen(undefined)} />
    </>
  );
}

/** El próximo partido (en los 8 días siguientes) entre los equipos mejor clasificados. */
function bestMatch(fixtures: Fixture[], order: string[]): Fixture | undefined {
  const now = Date.now();
  const upcoming = fixtures
    .filter((f) => !f.score && !f.live && kickoffOf(f).getTime() > now)
    .sort((a, b) => kickoffOf(a).getTime() - kickoffOf(b).getTime());
  const limit = upcoming[0] ? kickoffOf(upcoming[0]).getTime() + 8 * 86_400_000 : 0;
  const rank = (f: Fixture) => order.indexOf(f.home) + order.indexOf(f.away);
  return upcoming.filter((f) => kickoffOf(f).getTime() <= limit).sort((a, b) => rank(a) - rank(b))[0];
}

function Hero({ match, onClick }: { match: Fixture; onClick: () => void }) {
  const clubs = useClubs();
  const home = teamById(match.home);
  const away = teamById(match.away);
  return (
    <PressCard onClick={onClick} className="p-5" label={`${home.name} contra ${away.name}, ${formatWhen(match)}`}>
      <span
        aria-hidden
        className="absolute inset-0"
        style={{ background: `linear-gradient(110deg, ${home.colors[0]}59, transparent 45%, transparent 55%, ${away.colors[0]}59)` }}
      />
      <span className="relative block text-center text-[11px] font-extrabold uppercase tracking-[0.18em] text-volt">Partidazo</span>
      <span className="relative mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {[home, away].map((team, i) => (
          <span key={team.id} className={`flex min-w-0 flex-col items-center gap-2 ${i ? 'order-3' : ''}`}>
            <TeamShirt team={team.id} size={104} />
            <span className="flex min-w-0 max-w-full items-center gap-1.5">
              <TeamCrest team={team.id} size={22} />
              <span className="display truncate text-xl uppercase">{team.name}</span>
            </span>
          </span>
        ))}
        <span className="display order-2 text-3xl text-muted">VS</span>
      </span>
      <span className="relative mt-3 block text-center text-sm font-bold">{formatWhen(match)}</span>
      <span className="relative block text-center text-xs text-muted">{clubs.data?.[match.home]?.stadium}</span>
    </PressCard>
  );
}
