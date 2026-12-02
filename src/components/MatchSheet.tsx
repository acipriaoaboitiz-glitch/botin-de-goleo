/* Ficha de un partido: marcador, goles, alineaciones, estadísticas y pronósticos. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import { kickoffOf, type Fixture } from '../data/fixtures';
import { layoutLineup, matchKey, type EventKind, type Lineup, type LineupPlayer, type TeamStat } from '../data/live/espn';
import { resolvePlayer, type Player } from '../data/live/league';
import { useClubs } from '../data/live/store';
import { useOfficial, usePlayers } from '../data/live/useLeague';
import { useMatchSummary } from '../data/live/useLiveFootballData';
import { teamById } from '../data/teams';
import { spring } from '../lib/core';
import { usePlayerList } from '../lib/fantasy';
import { closed, formatWhen, myPick, usePorra, usePorraData } from '../lib/porra';
import { useSession } from '../lib/session';
import { useNow } from '../lib/useRemote';
import { readSummary, type Position } from '../logic/stats';
import { PlayerPortrait, TeamCrest } from './club';
import { useClub } from './ClubSheet';
import { useJustScored } from './MatchCard';
import { PointsBadge, Rivals } from './PredictionCard';
import { TacticalPitch, type PitchNode } from './TacticalPitch';
import { Avatar, Ball, Button, CountUp, LiveBadge, Segmented, Sheet, SkeletonPitch, SkeletonRows } from './ui';
import { m, t } from '../i18n';

type Tab = 'resumen' | 'onces' | 'datos' | 'porra';

export function MatchSheet({ fixtureId, onClose }: { fixtureId?: string; onClose: () => void }) {
  const { fixtures } = usePorraData();
  const fixture = fixtures.find((f) => f.id === fixtureId);
  return (
    <Sheet open={!!fixture} onClose={onClose} title={fixture ? `${teamById(fixture.home).name} · ${teamById(fixture.away).name}` : ''}>
      {fixture && <Match key={fixture.id} fixture={fixture} />}
    </Sheet>
  );
}

function Match({ fixture }: { fixture: Fixture }) {
  // El día del partido se abre directamente en los onces
  const [tab, setTab] = useState<Tab>(() => (fixture.live || fixture.score || kickoffOf(fixture).toDateString() === new Date().toDateString() ? 'onces' : 'resumen'));
  const openClub = useClub();
  const { live } = useOfficial();
  const match = live.matches[matchKey(fixture)];
  const summary = useMatchSummary(match);
  const stadium = useClubs().data?.[fixture.home]?.stadium;
  const scored = useJustScored(live.goalAt[matchKey(fixture)]);
  const score = fixture.score ?? fixture.live?.score;

  return (
    <div className="space-y-4">
      <div className="relative">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <button type="button" onClick={() => openClub(fixture.home)} aria-label={t('Ficha de {name}', { name: teamById(fixture.home).name })} className="flex flex-col items-center justify-center"><TeamCrest team={fixture.home} size={64} /></button>
          <p className="display flex items-center gap-2 text-6xl">
            {score ? (
              <><CountUp value={score[0]} /><span className="text-faint">:</span><CountUp value={score[1]} /></>
            ) : (
              <span className="text-3xl text-muted">VS</span>
            )}
          </p>
          <button type="button" onClick={() => openClub(fixture.away)} aria-label={t('Ficha de {name}', { name: teamById(fixture.away).name })} className="flex flex-col items-center justify-center"><TeamCrest team={fixture.away} size={64} /></button>
        </div>
        <div className="mt-2 flex items-center justify-center gap-2">
          {fixture.live && <LiveBadge minute={fixture.live.minute} />}
          {scored && <span role="status" className="goal-tag display rounded-full bg-volt px-2.5 py-0.5 text-sm text-night">{t('¡GOL!')}</span>}
        </div>
        <p className="mt-1 text-center text-xs text-muted">
          {formatWhen(fixture)}
          {fixture.score ? ` · ${t('Final')}` : ''}
          {stadium ? ` · ${stadium}` : ''}
        </p>
      </div>

      <Segmented<Tab>
        label={t('Sección')}
        value={tab}
        onChange={setTab}
        options={[{ id: 'resumen', label: t('Resumen') }, { id: 'onces', label: t('Onces') }, { id: 'datos', label: t('Datos') }, { id: 'porra', label: t('Porra') }]}
      />

      {tab === 'resumen' && <Timeline fixture={fixture} />}
      {tab === 'onces' &&
        (summary.loading ? <SkeletonPitch /> : <Lineups fixture={fixture} lineups={summary.data?.lineups ?? []} raw={summary.data?.raw} />)}
      {tab === 'datos' &&
        (summary.loading ? (
          <SkeletonRows rows={4} avatar="size-0" />
        ) : summary.data?.stats.length && match?.state !== 'pre' ? (
          <MatchStats stats={summary.data.stats} />
        ) : (
          <Nothing text={t('Las estadísticas aparecen cuando empieza el partido.')} />
        ))}
      {tab === 'porra' && <Predictions fixture={fixture} />}
      {summary.error && <p className="text-center text-xs text-gold">{t('No se pudo consultar el directo.')}</p>}
    </div>
  );
}

export function MatchStats({ stats }: { stats: TeamStat[] }) {
  return (
    <ul className="space-y-3">
      {stats.map((s) => {
        const total = s.home + s.away;
        const share = total ? (s.home / total) * 100 : 50;
        return (
          <li key={s.label}>
            <p className="flex justify-between text-sm">
              <b className="display text-xl">{s.home}{s.suffix}</b>
              <span className="text-xs font-bold uppercase tracking-widest text-muted">{t(s.label)}</span>
              <b className="display text-xl">{s.away}{s.suffix}</b>
            </p>
            <span className="mt-1 flex h-1.5 gap-1 overflow-hidden rounded-full">
              <motion.span className="bg-volt" initial={{ width: '50%' }} animate={{ width: `${share}%` }} transition={spring} />
              <span className="flex-1 bg-gold" />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export const Nothing = ({ text }: { text: string }) => <p className="rounded-2xl bg-white/[0.04] p-4 text-center text-sm text-muted">{text}</p>;

export function EventIcon({ kind }: { kind: EventKind }) {
  if (kind === 'amarilla' || kind === 'roja') {
    return <span aria-label={kind === 'roja' ? t('Tarjeta roja') : t('Tarjeta amarilla')} className={`h-4 w-3 shrink-0 rounded-[2px] ${kind === 'roja' ? 'bg-crimson' : 'bg-gold'}`} />;
  }
  return <Ball />;
}

export const NOTE: Partial<Record<EventKind, string>> = { penalti: m('penalti'), propia: m('en propia') };

/** Goles y tarjetas. Con minuto desde el directo; si no lo hay, los de Wikipedia. */
function Timeline({ fixture }: { fixture: Fixture }) {
  const { live, matches } = useOfficial();
  const { players } = usePlayers();
  const direct = live.matches[matchKey(fixture)]?.events ?? [];
  const find = (name: string, team: string) =>
    resolvePlayer({ label: name, team, goals: 0, ownGoals: 0, yellow: 0, red: 0 }, players.filter((p) => p.team === team));
  const other = (team: string) => (team === fixture.home ? fixture.away : fixture.home);

  const rows: { kind: EventKind; side: string; name: string; minute: string; player?: Player }[] = direct.length
    ? direct.map((e) => ({
        kind: e.kind,
        side: e.team,
        minute: e.minute,
        name: e.player,
        player: find(e.player, e.kind === 'propia' ? other(e.team) : e.team),
      }))
    : (matches[matchKey(fixture)]?.events ?? []).flatMap((e) => {
        const player = resolvePlayer(e, players.filter((p) => p.team === e.team));
        const row = { minute: '', name: player?.name ?? e.label, player };
        return [
          ...Array.from({ length: e.goals }, () => ({ ...row, kind: 'gol' as const, side: e.team })),
          ...Array.from({ length: e.ownGoals }, () => ({ ...row, kind: 'propia' as const, side: other(e.team) })),
          ...(e.yellow ? [{ ...row, kind: 'amarilla' as const, side: e.team }] : []),
          ...(e.red ? [{ ...row, kind: 'roja' as const, side: e.team }] : []),
        ];
      });

  if (!rows.length) {
    return <Nothing text={fixture.score || fixture.live ? t('Sin goles ni tarjetas registrados.') : t('El partido no ha empezado.')} />;
  }

  return (
    <ul className="space-y-1.5">
      {rows.map((r, i) => {
        const right = r.side === fixture.away;
        return (
          <motion.li
            key={`${r.minute}-${r.name}-${i}`}
            initial={{ opacity: 0, x: right ? 16 : -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={spring}
            className={`flex items-center gap-2 rounded-2xl bg-white/[0.04] p-2 text-sm ${right ? 'flex-row-reverse text-right' : ''}`}
          >
            <span className="display w-10 shrink-0 text-center text-lg text-volt">{r.minute || '·'}</span>
            <PlayerPortrait player={r.player ?? { id: '', name: r.name, team: r.side }} size={34} />
            <span className="min-w-0">
              <span className="display block truncate text-base">{r.name}</span>
              {NOTE[r.kind] && <span className="block text-[11px] text-muted">{t(NOTE[r.kind]!)}</span>}
            </span>
            <EventIcon kind={r.kind} />
          </motion.li>
        );
      })}
    </ul>
  );
}

function Lineups({ fixture, lineups, raw }: { fixture: Fixture; lineups: Lineup[]; raw?: unknown }) {
  const { players } = usePlayers();
  // Mismos puntos que en el fantasy: el puesto es el del servidor y, si no está, el que ocupa
  const list = usePlayerList().data;
  const positions = new Map(list?.map((p) => [p.id, p.position]));
  const guess = (onPitch: string): Position =>
    onPitch === 'G' ? 'POR' : /B|^CD|^SW/.test(onPitch) ? 'DEF' : /M/.test(onPitch) ? 'MED' : 'DEL';
  const points = new Map(
    fixture.score || fixture.live
      ? readSummary(raw, (id, onPitch) => positions.get(id) ?? guess(onPitch)).rows.map((r) => [r.id, r.points])
      : [],
  );

  if (!lineups.some((l) => l.players.some((p) => p.starter))) {
    return <Nothing text={t('Las alineaciones se confirman aproximadamente una hora antes del partido.')} />;
  }

  /** Un equipo: su once sobre el campo y su banquillo. */
  const side = (team: string) => {
    const lineup = lineups.find((l) => l.team === team);
    const squad = players.filter((p) => p.team === team);
    const match = (p: LineupPlayer) =>
      resolvePlayer({ label: p.name, team, goals: 0, ownGoals: 0, yellow: 0, red: 0 }, squad);
    const placed = lineup ? layoutLineup(lineup) : [];
    const nodes: Record<string, PitchNode> = {};
    for (const [i, { player }] of placed.entries()) {
      const own = match(player);
      nodes[`${team}-${i}`] = {
        name: own?.name ?? player.name,
        player: { id: own?.id ?? '', espn: player.id, name: own?.name ?? player.name, team, no: player.number },
        score: points.get(player.id),
        scoreKind: 'points',
        goals: player.goals || undefined,
        card: player.red ? 'roja' : player.yellow ? 'amarilla' : undefined,
      };
    }
    const bench = lineup?.players.filter((p) => !p.starter) ?? [];
    return (
      <section key={team} className="space-y-3">
        <h3 className="flex items-center gap-2">
          <TeamCrest team={team} size={30} />
          <span className="display min-w-0 flex-1 truncate text-xl uppercase">{teamById(team).name}</span>
          <span className="display text-lg text-volt">{lineup?.formation}</span>
        </h3>
        <TacticalPitch slots={placed.map((p, i) => ({ id: `${team}-${i}`, role: p.player.role, x: p.x, y: p.y }))} nodes={nodes} />
        {bench.length > 0 && (
          <>
            <h4 className="text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Banquillo')}</h4>
            <ul className="grid grid-cols-2 gap-1.5">
              {bench.map((p) => {
                const own = match(p);
                return (
                  <li key={p.name} className="flex items-center gap-2 rounded-2xl bg-white/[0.04] p-1.5">
                    <PlayerPortrait player={{ id: own?.id ?? '', name: p.name, team, no: p.number }} size={36} />
                    <span className="min-w-0">
                      <span className="display block truncate text-[15px]">{own?.name ?? p.name}</span>
                      <span className="block text-[10px] text-muted">{p.subbedIn ? t('Ha entrado') : `${t('Dorsal')} ${p.number ?? '–'}`}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {[fixture.home, fixture.away].map(side)}
      {points.size > 0 && <p className="text-center text-[11px] text-muted">{t('El número de color son puntos fantasy aproximados: sin regates, pases clave, recuperaciones, despejes ni pérdidas, que sí cuentan en tu fantasy.')}</p>}
    </div>
  );
}

function Predictions({ fixture }: { fixture: Fixture }) {
  const { session, league, leagueId } = useSession();
  const { data, error, loading } = usePorra(league ? leagueId : null, fixture.round, !!fixture.live);
  const now = useNow();
  const locked = closed(fixture, now);
  const toPorra = (
    <Button variant="ghost" className="w-full" onClick={() => { window.location.hash = '/porra'; }}>
      {session ? t('Ir a la porra') : t('Entrar en la porra')}
    </Button>
  );

  if (!session) return <div className="space-y-3"><Nothing text={t('Elige tu nombre en La porra para pronosticar.')} />{toPorra}</div>;
  if (loading) return <SkeletonRows rows={2} />;

  const mine = myPick(data, session.id, fixture);
  const members = league ? (data?.ranking ?? []).filter((r) => r.id !== session.id) : [];

  return (
    <div className="space-y-3">
      {error && <Nothing text={t(error)} />}
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] p-3">
        <Avatar name={session.name} size={32} />
        <span className="flex-1 truncate font-bold">{t('Tú')}</span>
        {mine ? <span className="display text-3xl">{mine.home}-{mine.away}</span> : <span className="text-xs text-faint">{t('Sin pronóstico')}</span>}
        <PointsBadge pick={mine} fixture={fixture} />
      </div>
      {members.length > 0 && <Rivals fixture={fixture} data={data} members={members} locked={locked} />}
      {!locked && toPorra}
    </div>
  );
}
