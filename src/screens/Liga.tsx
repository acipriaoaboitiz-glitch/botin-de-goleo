import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Info, Shirt, Trophy } from 'lucide-react';
import { useState } from 'react';
import type { ScreenProps } from '../App';
import { PlayerPortrait, TeamCrest, TeamShirt } from '../components/club';
import { MatchCard } from '../components/MatchCard';
import { MatchSheet } from '../components/MatchSheet';
import { Button, CountUp, EmptyState, ICON, Item, PageHeader, PressCard, Segmented, Sheet, SkeletonCard, SkeletonRows, Stagger } from '../components/ui';
import { currentRound, kickoffOf, type Fixture } from '../data/fixtures';
import { matchKey } from '../data/live/espn';
import type { Role } from '../data/formations';
import { resolvePlayer, type Player, type Row, type Scorer } from '../data/live/league';
import { useClubs } from '../data/live/store';
import { useOfficial, usePlayers } from '../data/live/useLeague';
import { teamById } from '../data/teams';
import { spring } from '../lib/core';
import { money, useFantasy } from '../lib/fantasy';
import { formatWhen, shares, usePorra } from '../lib/porra';
import { useSession } from '../lib/session';
import { m, rich, t } from '../i18n';

type Tab = 'directo' | 'tabla' | 'goles' | 'equipos';

/** Jornada a jornada: primero lo que se está jugando. */
function Results() {
  const { calendar, live, fixtures, table } = useOfficial();
  const [open, setOpen] = useState<string>();
  const [chosen, setRound] = useState<number>();
  const current = fixtures.length ? currentRound(fixtures, new Date()) : 0;
  const round = chosen ?? current;
  const porra = usePorra(null, round, fixtures.some((f) => f.live));

  if (calendar.status === 'loading') return <div className="space-y-3"><SkeletonCard /><SkeletonCard /></div>;
  if (calendar.status === 'error') {
    return <EmptyState art="red" title={t('Sin datos')} text={t('No se pudo descargar la jornada. Revisa tu conexión.')} action={<Button onClick={calendar.retry}>{t('Reintentar')}</Button>} />;
  }

  const last = fixtures.reduce((a, f) => Math.max(a, f.round), 1);
  const order = (f: Fixture) => (f.live ? 0 : f.score ? 2 : 1);
  const matches = fixtures
    .filter((f) => f.round === round)
    .sort((a, b) => order(a) - order(b) || kickoffOf(a).getTime() - kickoffOf(b).getTime());
  const featured = round === current ? bestMatch(fixtures, table.map((r) => r.id)) : undefined;

  return (
    <>
      {featured && <Hero match={featured} onClick={() => setOpen(featured.id)} />}
      <div className="my-3 flex items-center justify-between">
        <Button variant="ghost" disabled={round <= 1} onClick={() => setRound(round - 1)} className="!px-3">
          <ChevronLeft {...ICON} size={18} /><span className="sr-only">{t('Jornada anterior')}</span>
        </Button>
        <p className="display text-center text-3xl uppercase">{t('Jornada {n}', { n: round })}</p>
        <Button variant="ghost" disabled={round >= last} onClick={() => setRound(round + 1)} className="!px-3">
          <ChevronRight {...ICON} size={18} /><span className="sr-only">{t('Jornada siguiente')}</span>
        </Button>
      </div>
      <Stagger key={round} className="grid gap-3 md:grid-cols-2">
        {matches.map((f) => (
          <MatchCard
            key={f.id}
            home={teamById(f.home)}
            away={teamById(f.away)}
            score={f.score ?? f.live?.score}
            minute={f.live?.minute}
            goalAt={live.goalAt[matchKey(f)]}
            meta={<span>{formatWhen(f)}{f.score ? ` · ${t('Final')}` : ''}</span>}
            onDetail={() => setOpen(f.id)}
            split={shares(porra.data?.community[matchKey(f)]) ?? [0, 0, 0]}
            splitLabel={t('Pronósticos de la porra')}
          />
        ))}
      </Stagger>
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
              <span className="display truncate text-xl uppercase">{team.name}</span>
            </span>
          </span>
        ))}
        <span className="display order-2 text-3xl text-muted">VS</span>
      </span>
      <span className="relative mt-2 block text-center text-sm font-bold">{formatWhen(match)}</span>
      <span className="relative block text-center text-xs text-muted">{clubs.data?.[match.home]?.stadium}</span>
    </PressCard>
  );
}

/** Tus puntos de la porra y del fantasy, a un toque. */
function Season({ go }: ScreenProps) {
  const { fixtures } = useOfficial();
  const { session, league, leagues } = useSession();
  const round = fixtures.length ? currentRound(fixtures, new Date()) : 0;
  const playing = fixtures.some((f) => f.live);
  const porra = usePorra(null, round, playing);
  const club = league ?? leagues[0];
  const fantasy = useFantasy(club?.id, round, playing);
  if (!session) return null;
  const mine = (rows?: { id: string; total: number }[]) => rows?.find((r) => r.id === session.id)?.total ?? 0;
  const tiles = [
    { to: 'porra' as const, icon: Trophy, title: t('Puntos porra'), value: mine(porra.data?.ranking), color: 'text-gold' },
    { to: 'fantasy' as const, icon: Shirt, title: club ? `Fantasy · ${money(club.balance)}` : t('Puntos fantasy'), value: mine(fantasy.data?.standings), color: 'text-volt' },
  ];
  return (
    <Stagger className="mb-3 grid grid-cols-2 gap-3">
      {tiles.map((tile) => (
        <PressCard key={tile.to} onClick={() => go(tile.to)} className="flex items-center gap-3 p-3">
          <tile.icon {...ICON} className={`shrink-0 ${tile.color}`} />
          <span className="min-w-0">
            <span className="display block text-3xl"><CountUp value={tile.value} /></span>
            <span className={`block truncate text-[11px] ${tile.to === 'fantasy' && (club?.balance ?? 0) < 0 ? 'font-bold text-crimson' : 'text-muted'}`}>{tile.title}</span>
          </span>
        </PressCard>
      ))}
    </Stagger>
  );
}

const FORM = { G: 'bg-volt text-night', E: 'bg-white/15 text-ink', P: 'bg-crimson text-white' };

export function Liga({ go }: ScreenProps) {
  const [tab, setTab] = useState<Tab>('directo');
  const [club, setClub] = useState<string>();
  const [credits, setCredits] = useState(false);
  const { calendar, season, table } = useOfficial();
  const loading = calendar.status === 'loading' || (!season.data && season.loading);

  return (
    <>
      <PageHeader title={t('Directo')} kicker="La Liga 2026/27" />
      <Season go={go} />
      <Segmented<Tab>
        label={t('Vista')}
        value={tab}
        onChange={setTab}
        options={[{ id: 'directo', label: t('Directo') }, { id: 'tabla', label: t('Tabla') }, { id: 'goles', label: t('Goles') }, { id: 'equipos', label: t('Equipos') }]}
      />

      <div className="mt-4">
        {tab === 'directo' ? (
          <Results />
        ) : tab !== 'equipos' && loading ? (
          <SkeletonRows rows={8} avatar="size-7" />
        ) : tab === 'tabla' ? (
          calendar.status === 'error' ? (
            <EmptyState art="red" title={t('Sin datos')} text={t('No se pudo descargar la Liga. Revisa tu conexión.')} action={<Button onClick={calendar.retry}>{t('Reintentar')}</Button>} />
          ) : (
            <LeagueTable rows={table} onClub={setClub} />
          )
        ) : tab === 'goles' ? (
          <Scorers />
        ) : (
          <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {table.map((r) => (
              <Item key={r.id}>
                <ClubTile team={r.id} onClick={() => setClub(r.id)} />
              </Item>
            ))}
          </Stagger>
        )}
      </div>

      {season.data?.updated && <p className="mt-4 text-center text-xs text-muted">{t('Wikipedia actualizó los resultados el {date}.', { date: season.data.updated })}</p>}
      {season.error && <p className="mt-2 text-center text-xs text-gold">{t('No se pudo actualizar: se muestra lo último guardado.')}</p>}
      <Button variant="ghost" onClick={() => setCredits(true)} className="mx-auto mt-4">
        <Info {...ICON} size={16} /> {t('De dónde salen los datos')}
      </Button>

      <ClubSheet team={club} onClose={() => setClub(undefined)} />
      <Credits open={credits} onClose={() => setCredits(false)} />
    </>
  );
}

function LeagueTable({ rows, onClub }: { rows: Row[]; onClub: (id: string) => void }) {
  const zone = (i: number) => (i < 4 ? '#00F58C' : i < 6 ? '#7DD3FC' : i >= rows.length - 3 ? '#FF2E4C' : 'transparent');
  return (
    <div className="card">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="text-[10px] uppercase tracking-widest text-muted">
            <th className="w-9 py-3 font-bold">#</th>
            <th className="py-3 text-left font-bold">{t('Equipo')}</th>
            <th className="w-8 font-bold" title={t('Partidos jugados')}>{t('PJ')}</th>
            <th className="w-9 font-bold" title={t('Diferencia de goles')}>{t('DG')}</th>
            <th className="hidden w-28 font-bold sm:table-cell">{t('Racha')}</th>
            <th className="w-12 pr-2 font-bold" title={t('Puntos')}>{t('Pts')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <motion.tr
              key={r.id}
              layout
              transition={spring}
              onClick={() => onClub(r.id)}
              className="cursor-pointer border-t border-white/[0.06] hover:bg-white/[0.04]"
            >
              <td className="display py-2 text-center text-lg" style={{ boxShadow: `inset 3px 0 0 ${zone(i)}` }}>{i + 1}</td>
              <td>
                <button type="button" onClick={() => onClub(r.id)} className="flex w-full min-w-0 items-center gap-2 text-left font-bold">
                  <TeamCrest team={r.id} size={24} />
                  <span className="truncate">{teamById(r.id).name}</span>
                </button>
              </td>
              <td className="text-center text-muted">{r.played}</td>
              <td className="text-center text-muted">{r.gf - r.gc > 0 ? `+${r.gf - r.gc}` : r.gf - r.gc}</td>
              <td className="hidden sm:table-cell">
                <span className="flex justify-center gap-1">
                  {r.form.map((f, n) => (
                    <span key={n} className={`grid size-4 place-items-center rounded text-[9px] font-extrabold ${FORM[f]}`}>{t(f)}</span>
                  ))}
                </span>
              </td>
              <td className="display pr-2 text-center text-2xl">{r.points}</td>
            </motion.tr>
          ))}
        </tbody>
      </table>
      <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-white/[0.06] px-3 py-2 text-[10px] font-bold text-muted">
        <span><b className="text-volt">▍</b>Champions</span>
        <span><b className="text-[#7DD3FC]">▍</b>{t('Europa')}</span>
        <span><b className="text-crimson">▍</b>{t('Descenso')}</span>
        <span>{t('Orientativo')}</span>
      </p>
    </div>
  );
}

/** Los goleadores de la tabla de Wikipedia, emparejados con su ficha. */
function useScorers(): { scorer: Scorer; player?: Player }[] {
  const { season } = useOfficial();
  const { players } = usePlayers();
  return (season.data?.scorers ?? []).map((scorer) => ({
    scorer,
    player: resolvePlayer(
      { title: scorer.title, label: scorer.name, team: scorer.team, goals: 0, ownGoals: 0, yellow: 0, red: 0 },
      players.filter((p) => p.team === scorer.team),
    ),
  }));
}

export function Scorers({ limit }: { limit?: number }) {
  const rows = useScorers().slice(0, limit);
  const { season } = useOfficial();
  if (!rows.length && season.loading) return <SkeletonRows rows={limit ?? 6} />;
  if (!rows.length) return <EmptyState art="red" title={t('Sin goleadores')} text={t('Todavía no se ha podido leer la tabla de goleadores.')} />;
  const max = rows[0].scorer.goals;
  return (
    <Stagger className="space-y-2">
      {rows.map(({ scorer, player }, i) => (
        <Item key={scorer.title} className="card flex items-center gap-3 p-3">
          <span className={`display w-6 text-center text-2xl ${i === 0 ? 'text-gold' : 'text-faint'}`}>{i + 1}</span>
          <PlayerPortrait player={player ?? { id: scorer.title, name: scorer.name, team: scorer.team }} size={58} />
          <div className="min-w-0 flex-1">
            <p className="display truncate text-xl">{scorer.name}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <TeamCrest team={scorer.team} size={14} /> {teamById(scorer.team).name}
            </p>
            <span className="mt-1.5 block h-1 rounded-full bg-white/[0.06]">
              <motion.span
                className={`block h-full rounded-full ${i === 0 ? 'bg-gold' : 'bg-volt'}`}
                initial={{ width: 0 }}
                animate={{ width: `${(scorer.goals / max) * 100}%` }}
                transition={spring}
              />
            </span>
          </div>
          <p className={`display text-4xl ${i === 0 ? 'text-gold' : ''}`}>{scorer.goals}</p>
        </Item>
      ))}
    </Stagger>
  );
}

function ClubTile({ team, onClick }: { team: string; onClick: () => void }) {
  const info = teamById(team);
  return (
    <motion.button
      type="button"
      transition={spring}
      onClick={onClick}
      className="card shine flex w-full flex-col items-center gap-2 p-4"
      style={{ backgroundImage: `radial-gradient(90% 60% at 50% 0%, ${info.colors[0]}33, transparent)` }}
    >
      <TeamShirt team={team} size={86} />
      <span className="flex min-w-0 max-w-full items-center gap-2">
        <TeamCrest team={team} size={22} />
        <span className="truncate text-sm font-bold">{info.name}</span>
      </span>
    </motion.button>
  );
}

const GROUPS: [Role, string][] = [['POR', m('Porteros')], ['DEF', m('Defensas')], ['MED', m('Centrocampistas')], ['DEL', m('Delanteros')]];

function ClubSheet({ team, onClose }: { team?: string; onClose: () => void }) {
  const clubs = useClubs();
  const { goals } = usePlayers();
  const club = team ? clubs.data?.[team] : undefined;

  return (
    <Sheet open={!!team} onClose={onClose} title={team ? teamById(team).name : ''}>
      {team && !club && (
        clubs.loading ? <SkeletonRows rows={6} />
          : <EmptyState art="red" title={t('Sin plantilla')} text={t('No se pudo descargar la plantilla.')} action={<Button onClick={clubs.retry}>{t('Reintentar')}</Button>} />
      )}
      {team && club && (
        <>
          <div className="flex items-center justify-around rounded-2xl p-4" style={{ background: `linear-gradient(135deg, ${teamById(team).colors[0]}40, transparent 70%)` }}>
            <TeamCrest team={team} size={72} />
            <TeamShirt team={team} size={120} />
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
            {[[t('Estadio'), club.stadium], [t('Entrenador'), club.coach]].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-white/[0.04] p-3">
                <dt className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{label}</dt>
                <dd className="font-bold">{value ?? '—'}</dd>
              </div>
            ))}
          </dl>
          {GROUPS.map(([role, label]) => (
            <section key={role} className="mt-4">
              <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-volt">{t(label)}</h3>
              <ul className="space-y-1.5">
                {club.squad.filter((p) => p.role === role).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-2">
                    <span className="display w-7 text-center text-xl text-muted">{p.no ?? '–'}</span>
                    <PlayerPortrait player={p} size={50} />
                    <span className="display min-w-0 flex-1 truncate text-lg">{p.name}</span>
                    {!!goals.get(p.id) && (
                      <span className="text-xs font-bold text-gold">{goals.get(p.id)} {goals.get(p.id) === 1 ? t('gol') : t('goles')}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </Sheet>
  );
}

function Credits({ open, onClose }: { open: boolean; onClose: () => void }) {
  const link = (href: string, text: string) => (
    <a className="font-bold text-volt underline underline-offset-2" href={href} target="_blank" rel="noreferrer">{text}</a>
  );
  return (
    <Sheet open={open} onClose={onClose} title={t('Créditos')}>
      <div className="space-y-3 text-sm text-muted">
        <p>{rich('Directo (marcador, minuto, goles, tarjetas, alineaciones y estadísticas): marcador público de {source}.', { source: link('https://www.espn.com/soccer/', 'ESPN') })}</p>
        <p>{rich('Plantillas, resultados, goleadores y dibujos de camisetas: {source}, licencia {license}.', { source: link('https://en.wikipedia.org/wiki/2026%E2%80%9327_La_Liga', t('Wikipedia en inglés')), license: link('https://creativecommons.org/licenses/by-sa/4.0/deed.es', 'CC BY-SA 4.0') })}</p>
        <p>{rich('Retratos y fotos de camisetas: {source}.', { source: link('https://www.thesportsdb.com/', 'TheSportsDB') })}</p>
        <p>{rich('Calendario: {source} (dominio público). Banderas: Wikimedia Commons.', { source: link('https://github.com/openfootball/football.json', 'openfootball') })}</p>
        <p>{t('Los escudos, camisetas y retratos pertenecen a sus dueños. La app solo enlaza a ellos: no es oficial ni tiene relación con La Liga ni con sus clubes.')}</p>
      </div>
    </Sheet>
  );
}
