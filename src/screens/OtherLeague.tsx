/* Directo de las ligas que no son LaLiga: semanas, tabla, goleadores y equipos, todo de ESPN. */
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { KitPair, PlayerPortrait, TeamCrest, TeamShirt } from '../components/club';
import { bestMatch, Hero } from '../components/Hero';
import { MatchCard, useJustScored } from '../components/MatchCard';
import { EventIcon, MatchStats, NOTE, Nothing } from '../components/MatchSheet';
import { TacticalPitch, type PitchNode } from '../components/TacticalPitch';
import { Button, CountUp, EmptyState, ICON, Item, LiveBadge, Segmented, Sheet, SkeletonCard, SkeletonPitch, SkeletonRows, Stagger } from '../components/ui';
import type { Competition } from '../data/competitions';
import type { Fixture } from '../data/fixtures';
import type { Role } from '../data/formations';
import { layoutLineup, type Lineup } from '../data/live/espn';
import { useLeagueData, useLeagueScorers, useRoster } from '../data/live/espnLeague';
import { teamIdOf, weekOf, type LeagueMatch, type LeagueRow } from '../data/live/leagueParse';
import { useMatchSummary } from '../data/live/useLiveFootballData';
import { teamById } from '../data/teams';
import { formatDay, m, t } from '../i18n';
import { spring } from '../lib/core';
import { formatWhen } from '../lib/porra';

type Tab = 'directo' | 'tabla' | 'goles' | 'equipos';

const asFixture = (match: LeagueMatch): Fixture => ({
  id: match.id,
  round: 0,
  date: new Date(match.kickoff).toLocaleDateString('sv-SE'),
  kickoff: match.kickoff,
  tbc: match.tbc,
  home: match.home,
  away: match.away,
  score: match.completed ? match.score : undefined,
  live: match.state === 'in' && match.score ? { score: match.score, minute: match.minute } : undefined,
});

/** Terminado, aplazado o por jugar. */
const status = (match: LeagueMatch) =>
  match.completed ? t('Final') : match.state === 'post' ? t('Aplazado o suspendido') : '';

export function OtherLeague({ competition }: { competition: Competition }) {
  const { code } = competition;
  const league = useLeagueData(code);
  const [tab, setTab] = useState<Tab>('directo');
  const [open, setOpen] = useState<string>();
  const [club, setClub] = useState<string>();

  if (!league.data) {
    return league.error ? (
      <EmptyState art="red" title={t('Sin datos')} text={t('No se pudo descargar la Liga. Revisa tu conexión.')} action={<Button onClick={league.retry}>{t('Reintentar')}</Button>} />
    ) : (
      <div className="space-y-3"><SkeletonCard /><SkeletonCard /></div>
    );
  }

  const { table, teams } = league.data;
  // Sin tabla, los equipos por orden alfabético
  const order = table.length ? table.map((r) => r.team) : [...teams].sort((a, b) => a.name.localeCompare(b.name)).map((x) => x.id);

  return (
    <>
      <Segmented<Tab>
        label={t('Vista')}
        value={tab}
        onChange={setTab}
        options={[{ id: 'directo', label: t('Directo') }, { id: 'tabla', label: t('Tabla') }, { id: 'goles', label: t('Goles') }, { id: 'equipos', label: t('Equipos') }]}
      />
      <div className="mt-4">
        {tab === 'directo' ? (
          <Weeks matches={league.matches} order={order} goalAt={league.goalAt} onOpen={setOpen} />
        ) : tab === 'tabla' ? (
          table.length ? <Table rows={table} onClub={setClub} /> : <EmptyState art="red" title={t('Sin datos')} text={t('No se pudo descargar la Liga. Revisa tu conexión.')} />
        ) : tab === 'goles' ? (
          <Scorers code={code} />
        ) : (
          <Stagger className="grid grid-cols-2 gap-3 grande:grid-cols-4">
            {order.map((id) => (
              <Item key={id}>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setClub(id)}
                  className="card shine flex w-full flex-col items-center gap-2 p-4"
                  style={{ backgroundImage: `radial-gradient(90% 60% at 50% 0%, ${teamById(id).colors[0]}33, transparent)` }}
                >
                  <TeamShirt team={id} size={86} />
                  <span className="flex min-w-0 max-w-full items-center gap-2">
                    <TeamCrest team={id} size={22} />
                    <span className="truncate text-sm font-bold">{teamById(id).name}</span>
                  </span>
                </motion.button>
              </Item>
            ))}
          </Stagger>
        )}
      </div>
      {league.error && <p className="mt-3 text-center text-xs text-gold">{t('No se pudo actualizar: se muestra lo último guardado.')}</p>}
      <MatchDetail code={code} match={league.matches.find((x) => x.id === open)} goalAt={open ? league.goalAt[open] : undefined} onClose={() => setOpen(undefined)} />
      <Club code={code} team={club} matches={league.matches} onClose={() => setClub(undefined)} />
    </>
  );
}

/** Semana a semana: primero lo que se está jugando. */
function Weeks({ matches, order, goalAt, onOpen }: {
  matches: LeagueMatch[];
  order: string[];
  goalAt: Record<string, number>;
  onOpen: (id: string) => void;
}) {
  const [chosen, setChosen] = useState<string>();
  const weeks = [...new Set(matches.map((x) => weekOf(x.kickoff)))].sort();
  const now = weekOf(new Date().toISOString());
  const current = weeks.find((w) => w >= now) ?? weeks.at(-1);
  const week = chosen && weeks.includes(chosen) ? chosen : current;
  const index = weeks.indexOf(week ?? '');
  const rank = (x: LeagueMatch) => (x.state === 'in' ? 0 : x.state === 'post' ? 2 : 1);
  const shown = matches.filter((x) => weekOf(x.kickoff) === week).sort((a, b) => rank(a) - rank(b) || a.kickoff.localeCompare(b.kickoff));
  const featured = week === current ? bestMatch(matches.map(asFixture), order) : undefined;

  return (
    <>
      {featured && <Hero match={featured} stadium={matches.find((x) => x.id === featured.id)?.venue} onClick={() => onOpen(featured.id)} />}
      <div className="my-3 flex items-center justify-between gap-2">
        <Button variant="ghost" disabled={index <= 0} onClick={() => setChosen(weeks[index - 1])} className="!px-3">
          <ChevronLeft {...ICON} size={18} /><span className="sr-only">{t('Semana anterior')}</span>
        </Button>
        <p className="display text-center text-xl uppercase">{week && t('Semana del {date}', { date: formatDay(new Date(`${week}T12:00:00`)) })}</p>
        <Button variant="ghost" disabled={index >= weeks.length - 1} onClick={() => setChosen(weeks[index + 1])} className="!px-3">
          <ChevronRight {...ICON} size={18} /><span className="sr-only">{t('Semana siguiente')}</span>
        </Button>
      </div>
      <Stagger key={week} className="grid gap-3 grande:grid-cols-2">
        {shown.map((match) => (
          <MatchCard
            key={match.id}
            home={teamById(match.home)}
            away={teamById(match.away)}
            score={match.state === 'pre' || (match.state === 'post' && !match.completed) ? undefined : match.score}
            minute={match.state === 'in' ? match.minute : undefined}
            goalAt={goalAt[match.id]}
            meta={<span>{formatWhen(asFixture(match))}{status(match) ? ` · ${status(match)}` : ''}</span>}
            onDetail={() => onOpen(match.id)}
          />
        ))}
      </Stagger>
    </>
  );
}

function Table({ rows, onClub }: { rows: LeagueRow[]; onClub: (id: string) => void }) {
  // La leyenda sale de las propias filas: cada país reparte sus plazas a su manera
  const zones = [...new Map(rows.flatMap((r) => (r.zone ? [[r.zone.label, r.zone.color] as const] : [])))];
  return (
    <div className="card">
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="text-[10px] uppercase tracking-widest text-muted">
            <th className="w-9 py-3 font-bold">#</th>
            <th className="py-3 text-left font-bold">{t('Equipo')}</th>
            <th className="w-8 font-bold" title={t('Partidos jugados')}>{t('PJ')}</th>
            <th className="w-9 font-bold" title={t('Diferencia de goles')}>{t('DG')}</th>
            <th className="w-12 pr-2 font-bold" title={t('Puntos')}>{t('Pts')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.team} onClick={() => onClub(r.team)} className="cursor-pointer border-t border-white/[0.06] hover:bg-white/[0.04]">
              <td className="display py-2 text-center text-lg" style={{ boxShadow: `inset 3px 0 0 ${r.zone?.color ?? 'transparent'}` }}>{i + 1}</td>
              <td>
                <button type="button" onClick={() => onClub(r.team)} className="flex min-h-11 w-full min-w-0 items-center gap-2 text-left font-bold">
                  <TeamCrest team={r.team} size={24} />
                  <span className="truncate">{teamById(r.team).name}</span>
                </button>
              </td>
              <td className="text-center text-muted">{r.played}</td>
              <td className="text-center text-muted">{r.diff > 0 ? `+${r.diff}` : r.diff}</td>
              <td className="display pr-2 text-center text-2xl">{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {zones.length > 0 && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-white/[0.06] px-3 py-2 text-[10px] font-bold text-muted">
          {zones.map(([label, color]) => (
            <span key={label}><b style={{ color }}>▍</b>{t(label)}</span>
          ))}
        </p>
      )}
    </div>
  );
}

function Scorers({ code }: { code: string }) {
  const { data, loading, retry } = useLeagueScorers(code);
  if (!data && loading) return <SkeletonRows rows={8} />;
  if (!data?.length) {
    return <EmptyState art="red" title={t('Sin goleadores')} text={t('Todavía no se ha podido leer la tabla de goleadores.')} action={<Button onClick={retry}>{t('Reintentar')}</Button>} />;
  }
  const max = data[0].goals;
  return (
    <Stagger className="space-y-2">
      {data.map((scorer, i) => (
        <Item key={scorer.id} className="card flex items-center gap-3 p-3">
          <span className={`display w-6 text-center text-2xl ${i === 0 ? 'text-gold' : 'text-faint'}`}>{i + 1}</span>
          <PlayerPortrait player={{ id: '', espn: scorer.id, name: scorer.name, team: scorer.team }} size={58} />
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

type DetailTab = 'resumen' | 'onces' | 'datos';

export function MatchDetail({ code, match, goalAt, onClose }: { code: string; match?: LeagueMatch; goalAt?: number; onClose: () => void }) {
  return (
    <Sheet open={!!match} onClose={onClose} title={match ? `${teamById(match.home).name} · ${teamById(match.away).name}` : ''}>
      {match && <Detail key={match.id} code={code} match={match} goalAt={goalAt} />}
    </Sheet>
  );
}

function Detail({ code, match, goalAt }: { code: string; match: LeagueMatch; goalAt?: number }) {
  const [tab, setTab] = useState<DetailTab>('resumen');
  const [other] = useState(() => ({ code, idOf: teamIdOf(code) }));
  const summary = useMatchSummary(match, other);
  const scored = useJustScored(goalAt);
  const score = match.completed || match.state === 'in' ? match.score : undefined;
  const fixture = asFixture(match);

  return (
    <div className="space-y-4">
      <div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <span className="flex justify-center"><TeamCrest team={match.home} size={64} /></span>
          <p className="display flex items-center gap-2 text-6xl">
            {score ? (
              <><CountUp value={score[0]} /><span className="text-faint">:</span><CountUp value={score[1]} /></>
            ) : (
              <span className="text-3xl text-muted">VS</span>
            )}
          </p>
          <span className="flex justify-center"><TeamCrest team={match.away} size={64} /></span>
        </div>
        <div className="mt-2 flex items-center justify-center gap-2">
          {match.state === 'in' && <LiveBadge minute={match.minute} />}
          {scored && <span role="status" className="goal-tag display rounded-full bg-volt px-2.5 py-0.5 text-sm text-night">{t('¡GOL!')}</span>}
        </div>
        <p className="mt-1 text-center text-xs text-muted">
          {formatWhen(fixture)}
          {status(match) ? ` · ${status(match)}` : ''}
          {match.venue ? ` · ${match.venue}` : ''}
        </p>
      </div>

      <Segmented<DetailTab>
        label={t('Sección')}
        value={tab}
        onChange={setTab}
        options={[{ id: 'resumen', label: t('Resumen') }, { id: 'onces', label: t('Onces') }, { id: 'datos', label: t('Datos') }]}
      />

      {tab === 'resumen' && <Timeline match={match} />}
      {tab === 'onces' && (summary.loading ? <SkeletonPitch /> : <Lineups match={match} lineups={summary.data?.lineups ?? []} />)}
      {tab === 'datos' &&
        (summary.loading ? (
          <SkeletonRows rows={4} avatar="size-0" />
        ) : summary.data?.stats.length && match.state !== 'pre' ? (
          <MatchStats stats={summary.data.stats} />
        ) : (
          <Nothing text={t('Las estadísticas aparecen cuando empieza el partido.')} />
        ))}
      {summary.error && <p className="text-center text-xs text-gold">{t('No se pudo consultar el directo.')}</p>}
    </div>
  );
}

function Timeline({ match }: { match: LeagueMatch }) {
  if (!match.events.length) {
    return <Nothing text={match.state === 'pre' ? t('El partido no ha empezado.') : t('Sin goles ni tarjetas registrados.')} />;
  }
  return (
    <ul className="space-y-1.5">
      {match.events.map((e, i) => {
        const right = e.team === match.away;
        return (
          <li key={`${e.minute}-${e.player}-${i}`} className={`flex items-center gap-2 rounded-2xl bg-white/[0.04] p-2 text-sm ${right ? 'flex-row-reverse text-right' : ''}`}>
            <span className="display w-10 shrink-0 text-center text-lg text-volt">{e.minute || '·'}</span>
            <TeamCrest team={e.team} size={28} />
            <span className="min-w-0">
              <span className="display block truncate text-base">{e.player}</span>
              {NOTE[e.kind] && <span className="block text-[11px] text-muted">{t(NOTE[e.kind]!)}</span>}
            </span>
            <EventIcon kind={e.kind} />
          </li>
        );
      })}
    </ul>
  );
}

function Lineups({ match, lineups }: { match: LeagueMatch; lineups: Lineup[] }) {
  const [team, setTeam] = useState(match.home);
  if (!lineups.some((l) => l.players.some((p) => p.starter))) {
    return <Nothing text={t('Las alineaciones se confirman aproximadamente una hora antes del partido.')} />;
  }
  const lineup = lineups.find((l) => l.team === team);
  const placed = lineup ? layoutLineup(lineup) : [];
  const nodes: Record<string, PitchNode> = {};
  for (const [i, { player }] of placed.entries()) {
    nodes[`${team}-${i}`] = {
      name: player.name,
      player: { id: '', espn: player.id, name: player.name, team, no: player.number },
      goals: player.goals || undefined,
      card: player.red ? 'roja' : player.yellow ? 'amarilla' : undefined,
    };
  }

  return (
    <div className="space-y-3">
      <Segmented
        label={t('Equipo')}
        value={team}
        onChange={setTeam}
        options={[match.home, match.away].map((id) => ({ id, label: `${teamById(id).name} ${lineups.find((l) => l.team === id)?.formation ?? ''}` }))}
      />
      <TacticalPitch key={team} slots={placed.map((p, i) => ({ id: `${team}-${i}`, role: p.player.role, x: p.x, y: p.y }))} nodes={nodes} />
      <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Banquillo')}</h3>
      <ul className="grid grid-cols-2 gap-1.5">
        {lineup?.players.filter((p) => !p.starter).map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-2xl bg-white/[0.04] p-1.5">
            <PlayerPortrait player={{ id: '', espn: p.id, name: p.name, team, no: p.number }} size={36} />
            <span className="min-w-0">
              <span className="display block truncate text-[15px]">{p.name}</span>
              <span className="block text-[10px] text-muted">{p.subbedIn ? t('Ha entrado') : `${t('Dorsal')} ${p.number ?? '–'}`}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const GROUPS: [Role, string][] = [['POR', m('Porteros')], ['DEF', m('Defensas')], ['MED', m('Centrocampistas')], ['DEL', m('Delanteros')]];

function Club({ code, team, matches, onClose }: { code: string; team?: string; matches: LeagueMatch[]; onClose: () => void }) {
  const roster = useRoster(code, team);
  // El estadio sale de sus partidos en casa
  const stadium = matches.find((x) => x.home === team && x.venue)?.venue;
  return (
    <Sheet open={!!team} onClose={onClose} title={team ? teamById(team).name : ''}>
      {team && (
        <>
          <div className="flex flex-col items-center gap-3 rounded-2xl p-4" style={{ background: `linear-gradient(135deg, ${teamById(team).colors[0]}40, transparent 70%)` }}>
            <TeamCrest team={team} size={64} />
            <div className="w-full">
              <KitPair team={team} />
            </div>
          </div>
          {stadium && (
            <dl className="mt-3 rounded-2xl bg-white/[0.04] p-3 text-sm">
              <dt className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Estadio')}</dt>
              <dd className="font-bold">{stadium}</dd>
            </dl>
          )}
          {roster.loading && <div className="mt-4"><SkeletonRows rows={6} /></div>}
          {(roster.error || (roster.players && !roster.players.length)) && (
            <EmptyState art="red" title={t('Sin plantilla')} text={t('No se pudo descargar la plantilla.')} action={<Button onClick={roster.retry}>{t('Reintentar')}</Button>} />
          )}
          {roster.players && GROUPS.map(([role, label]) => (
            <section key={role} className="mt-4">
              <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-volt">{t(label)}</h3>
              <ul className="space-y-1.5">
                {roster.players!.filter((p) => p.role === role).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-2">
                    <span className="display w-7 text-center text-xl text-muted">{p.no ?? '–'}</span>
                    <PlayerPortrait player={{ id: '', espn: p.id, name: p.name, team, no: p.no }} size={50} />
                    <span className="display min-w-0 flex-1 truncate text-lg">{p.name}</span>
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
