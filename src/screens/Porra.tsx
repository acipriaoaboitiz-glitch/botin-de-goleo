import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, CircleHelp, Flame, Target, WifiOff } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { InviteCard, LeagueBar, ProfileGate } from '../components/Account';
import { MatchSheet } from '../components/MatchSheet';
import { Podium } from '../components/Podium';
import { PlenoWall, PorraHero } from '../components/PorraExtras';
import { Duels, LiveTracker, Questions, StreakStrip } from '../components/PorraGames';
import { PredictionCard } from '../components/PredictionCard';
import { RoundSummary } from '../components/RoundSummary';
import {
  Avatar, Button, CountUp, EmptyState, ICON, Item, PageHeader, Segmented, Sheet, SkeletonCard, SkeletonRows, Stagger,
} from '../components/ui';
import { competitionByCode, LALIGA } from '../data/competitions';
import { currentRound, kickoffOf, type Fixture } from '../data/fixtures';
import { matchKey } from '../data/live/espn';
import { useLeagueData } from '../data/live/espnLeague';
import { roundShort, roundsOf, roundTitle, useServerFixtures, type Calendar } from '../lib/competition';
import { spring } from '../lib/core';
import { useStadiumTint } from '../lib/fx';
import { closed, usePorra, usePorraData, type RankingRow } from '../lib/porra';
import { useSession } from '../lib/session';
import { useMode } from '../lib/arcade';
import { useNow } from '../lib/useRemote';
import { movement, recentForm } from '../logic/play';
import { QUESTION_POINTS } from '../logic/porraExtras';
import { MatchDetail } from './OtherLeague';
import { t } from '../i18n';

type Tab = 'partidos' | 'extra' | 'duelos' | 'tabla';

export function Porra() {
  const [rules, setRules] = useState(false);
  const [mode] = useMode();
  // Con "Todas" o "Leyendas" elegido, la porra enseña LaLiga
  const competition = competitionByCode(mode);
  useStadiumTint(competition.color);
  return (
    <>
      <PageHeader
        title={t('La porra')}
        kicker={`${competition.name} 2026/27`}
        right={
          <motion.button type="button" onClick={() => setRules(true)} aria-label={t('Cómo se puntúa')} className="grid size-11 place-items-center rounded-full border border-white/[0.1] bg-white/[0.05]">
            <CircleHelp {...ICON} size={22} />
          </motion.button>
        }
      />
      <ProfileGate>
        {competition.code === LALIGA.code ? <Spain /> : <Abroad key={competition.code} code={competition.code} />}
      </ProfileGate>
      <PorraRules open={rules} onClose={() => setRules(false)} />
    </>
  );
}

function Spain() {
  const { calendar, live, fixtures } = usePorraData();
  return (
    <Play
      competition={LALIGA.code}
      calendar={{ status: calendar.status, fixtures, retry: calendar.status === 'error' ? calendar.retry : () => {} }}
      goalAt={(f) => live.goalAt[matchKey(f)]}
      sheet={(id, close) => <MatchSheet fixtureId={id} onClose={close} />}
    />
  );
}

/** El calendario es el del servidor; el marcador al momento y la ficha, de ESPN. */
function Abroad({ code }: { code: string }) {
  const calendar = useServerFixtures(code);
  const league = useLeagueData(code);
  const direct = new Map(league.matches.map((m) => [m.id, m]));
  const fixtures = calendar.fixtures.map((f): Fixture => {
    const m = direct.get(f.espn ?? '');
    if (m?.state === 'in' && m.score) return { ...f, score: undefined, live: { score: m.score, minute: m.minute } };
    if (m?.completed && m.score) return { ...f, score: m.score, live: undefined };
    return f;
  });

  return (
    <Play
      competition={code}
      calendar={{ ...calendar, fixtures }}
      goalAt={(f) => league.goalAt[f.espn ?? '']}
      hasDetail={(f) => direct.has(f.espn ?? '')}
      sheet={(id, close) => {
        const espn = fixtures.find((f) => f.id === id)?.espn ?? '';
        return <MatchDetail code={code} match={direct.get(espn)} goalAt={league.goalAt[espn]} onClose={close} />;
      }}
    />
  );
}

function Play({ competition, calendar, goalAt, hasDetail, sheet }: {
  competition: string;
  calendar: Calendar;
  goalAt: (f: Fixture) => number | undefined;
  hasDetail?: (f: Fixture) => boolean;
  sheet: (id: string | undefined, close: () => void) => ReactNode;
}) {
  const { fixtures } = calendar;
  const { session, league, leagueId } = useSession();
  const [tab, setTab] = useState<Tab>('partidos');
  const [chosen, setRound] = useState<number>();
  const [detail, setDetail] = useState<string>();
  const [onlyMissing, setOnlyMissing] = useState(false);
  const now = useNow(15_000);

  const rounds = roundsOf(fixtures);
  const round = chosen && rounds.includes(chosen) ? chosen : (fixtures.length ? currentRound(fixtures, new Date(now)) : 0);
  const index = rounds.indexOf(round);
  const matches = fixtures
    .filter((f) => f.round === round)
    .sort((a, b) => kickoffOf(a).getTime() - kickoffOf(b).getTime());
  const { data, error } = usePorra(league ? leagueId : null, round, matches.some((f) => f.live), competition);

  const me = session!.id;
  const members = league ? (data?.ranking ?? []).filter((r) => r.id !== me) : [];
  const mine = data?.predictions.filter((p) => p.user === me) ?? [];
  const jokerMatch = matches.find((f) => mine.some((p) => p.joker && p.match === matchKey(f)));
  const done = matches.filter((f) => mine.some((p) => p.match === matchKey(f))).length;
  const missing = matches.filter((f) => !closed(f, now) && !mine.some((p) => p.match === matchKey(f)));
  const shown = onlyMissing && missing.length ? missing : matches;
  const extras = data?.extras;
  const unanswered = !!extras?.questions && !extras.questions.closed && Object.keys(extras.mine).length < Object.keys(QUESTION_POINTS).length;
  const names = new Map((data?.ranking ?? []).map((r) => [r.id, r.name]));

  return (
    <>
      <LeagueBar withGlobal />

      {/* Las pestañas se quedan arriba al bajar, como en una app */}
      <div className="sticky -top-4 z-30 -mx-4 mt-2 border-b border-white/[0.08] bg-night/90 px-4 py-2 backdrop-blur-xl pc:-top-7 pc:mx-0 pc:rounded-2xl pc:border">
        <Segmented<Tab>
          label={t('Vista')}
          value={tab}
          onChange={setTab}
          options={[
            { id: 'partidos', label: t('Partidos') },
            { id: 'extra', label: <>{t('Extra')}{unanswered && <span className="ml-1 inline-block size-2 rounded-full bg-gold" aria-label={t('Preguntas sin responder')} />}</> },
            { id: 'duelos', label: t('Duelos') },
            { id: 'tabla', label: t('Tabla') },
          ]}
        />
      </div>

      {calendar.status === 'loading' && (
        <div className="mt-4 grid grid-cols-1 gap-3 grande:grid-cols-2">{[0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)}</div>
      )}
      {calendar.status === 'error' && (
        <div className="mt-4">
          <EmptyState art="red" title={t('Sin calendario')} text={t('No se pudo descargar la jornada. Revisa tu conexión.')} action={<Button onClick={calendar.retry}>{t('Reintentar')}</Button>} />
        </div>
      )}

      {calendar.status === 'ready' && !fixtures.length && (
        <div className="mt-4">
          <EmptyState art="campo" title={t('Sin partidos todavía')} text={t('Los partidos de esta liga aparecen cuando el ordenador que lleva los resultados los envía.')} />
        </div>
      )}

      {calendar.status === 'ready' && fixtures.length > 0 && (
        <>
          <div className="mt-4 flex items-center justify-between">
            <Button variant="ghost" disabled={index <= 0} onClick={() => setRound(rounds[index - 1])} className="!px-3">
              <ChevronLeft {...ICON} size={18} /><span className="sr-only">{t('Jornada anterior')}</span>
            </Button>
            <div className="text-center">
              <p className={`display uppercase ${competition === LALIGA.code ? 'text-3xl' : 'text-xl'}`}>{roundTitle(competition, round)}</p>
              <p className="text-xs text-muted">
                {t('{done} de {total} pronosticados', { done, total: matches.length })} · {jokerMatch ? t('comodín puesto') : t('te queda el comodín')}
              </p>
            </div>
            <Button variant="ghost" disabled={index >= rounds.length - 1} onClick={() => setRound(rounds[index + 1])} className="!px-3">
              <ChevronRight {...ICON} size={18} /><span className="sr-only">{t('Jornada siguiente')}</span>
            </Button>
          </div>

          {error && (
            <p className="mt-3 flex items-center justify-center gap-2 text-xs font-bold text-gold">
              <WifiOff {...ICON} size={14} /> {t(error)}
            </p>
          )}

          {tab === 'partidos' && data && <LiveTracker matches={matches} mine={mine} ranking={data.ranking} me={me} inLeague={!!league} />}
          {tab === 'partidos' && data && <PorraHero matches={matches} mine={mine} now={now} />}
          {tab === 'partidos' && data && (
            <RoundSummary key={round} matches={matches} season={fixtures} mine={mine} token={session!.token} now={now} title={roundTitle(competition, round)} />
          )}
          {tab === 'partidos' && extras && <StreakStrip current={data!.ranking.find((r) => r.id === me)?.streak ?? 0} extras={extras} me={me} />}
          {tab === 'partidos' && data && missing.length > 0 && missing.length < matches.length && (
            <button type="button" aria-pressed={onlyMissing} onClick={() => setOnlyMissing(!onlyMissing)} className={`mx-auto mt-2 block rounded-full border px-4 text-xs font-extrabold ${onlyMissing ? 'border-gold bg-gold text-night' : 'border-gold/40 text-gold'}`}>
              {t('Solo los que faltan ({n})', { n: missing.length })}
            </button>
          )}

          {tab === 'partidos' && data && league && <PlenoWall matches={matches} data={data} names={names} />}

          {tab === 'extra' && (extras
            ? <Questions key={`${competition}-${round}`} extras={extras} fixtures={fixtures} round={round} competition={competition} token={session!.token} names={names} me={me} now={now} />
            : <div className="mt-4"><SkeletonRows rows={4} /></div>)}

          {tab === 'duelos' && (!league
            ? <div className="mt-3"><EmptyState art="campo" title={t('Duelos de liga')} text={t('Elige o crea una liga arriba para tener un rival cada jornada.')} /></div>
            : extras && matches.length
              ? <Duels extras={extras} ranking={data!.ranking} me={me} round={round} first={kickoffOf(matches[0]).toISOString()} matches={matches} now={now} invite={<InviteCard league={league} />} />
              : <div className="mt-4"><SkeletonRows rows={4} /></div>)}

          {tab === 'partidos' ? (
            !data && !error ? (
              <div className="mt-4 grid grid-cols-1 gap-3 grande:grid-cols-2">{[0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)}</div>
            ) : (
              <Stagger key={`${round}-${leagueId}`} className="mt-4 grid grid-cols-1 gap-3 grande:grid-cols-2">
                {shown.map((f) => (
                  <PredictionCard
                    key={f.id}
                    fixture={f}
                    data={data}
                    me={me}
                    members={members}
                    token={session!.token}
                    locked={closed(f, now)}
                    now={now}
                    jokerBusy={!!jokerMatch && closed(jokerMatch, now)}
                    goalAt={goalAt(f)}
                    form={[recentForm(fixtures, f.home), recentForm(fixtures, f.away)]}
                    onDetail={!hasDetail || hasDetail(f) ? () => setDetail(f.id) : undefined}
                  />
                ))}
              </Stagger>
            )
          ) : tab !== 'tabla' ? null : data ? (
            <>
              {league && <div className="mt-3"><InviteCard league={league} /></div>}
              <Ranking rows={data.ranking} me={me} round={roundShort(competition, round)} />
            </>
          ) : (
            <div className="mt-4"><SkeletonRows rows={5} /></div>
          )}
        </>
      )}

      {sheet(detail, () => setDetail(undefined))}
    </>
  );
}

function Ranking({ rows, me, round }: { rows: RankingRow[]; me: string; round: string }) {
  const [by, setBy] = useState<'total' | 'round'>('total');
  const value = (r: RankingRow) => (by === 'total' ? r.total : r.round_points);
  const sorted = by === 'total' ? rows : [...rows].sort((a, b) => b.round_points - a.round_points);
  const best = sorted[0] ? value(sorted[0]) : 0;
  const moves = movement(rows);
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mt-3">
        <Segmented<'total' | 'round'> label={t('Clasificación')} value={by} onChange={setBy} options={[{ id: 'total', label: t('General') }, { id: 'round', label: round }]} />
      </div>
      {best > 0 && <Podium me={me} entries={sorted.map((r) => ({ id: r.id, name: r.name, points: value(r) }))} />}
    <Stagger className="mt-4 space-y-2">
      {sorted.map((r, i) => {
        const leader = i === 0 && value(r) > 0;
        const gap = best - value(r);
        return (
          <Item key={r.id}>
            <motion.div layout transition={spring} className={`card flex items-center gap-3 p-3 ${r.id === me ? '!border-volt/40' : ''}`}>
              <span className="flex w-7 flex-col items-center">
                <span className={`display text-2xl ${leader ? 'text-gold' : 'text-faint'}`}>{i + 1}</span>
                {by === 'total' && !!moves.get(r.id) && (
                  <span className={`text-[10px] font-extrabold ${moves.get(r.id)! > 0 ? 'text-volt' : 'text-crimson'}`}>
                    {moves.get(r.id)! > 0 ? '▲' : '▼'}{Math.abs(moves.get(r.id)!)}
                  </span>
                )}
              </span>
              <Avatar name={r.name} color={leader ? '#F5B73B' : '#00F58C'} />
              <div className="min-w-0 flex-1">
                <p className="display truncate text-xl">{r.name}{r.id === me && <span className="text-sm text-muted"> · {t('tú')}</span>}</p>
                <p className="flex flex-wrap items-center gap-x-2.5 text-[11px] text-muted">
                  <span>{round}: <b className="text-ink">{r.round_points}</b></span>
                  <span className="flex items-center gap-0.5" title={t('Plenos acertados')}><Target {...ICON} size={12} /> {r.exact} {r.exact === 1 ? t('pleno') : t('plenos')}</span>
                  <span className="flex items-center gap-0.5" title={t('Aciertos seguidos')}><Flame {...ICON} size={12} className={r.streak > 1 ? 'text-gold' : ''} /> {t('racha {n}', { n: r.streak })}</span>
                </p>
              </div>
              <div className="text-right">
                <p className="display text-3xl"><CountUp value={value(r)} /></p>
                {gap > 0 && <p className="text-[10px] font-bold text-crimson">−{gap}</p>}
                {r.live_points > 0
                  ? <p className="display whitespace-nowrap rounded-full bg-volt px-2 text-[13px] text-night">+{r.live_points} {t('en vivo')}</p>
                  : <p className="text-[10px] text-muted">{t('puntos')}</p>}
              </div>
            </motion.div>
          </Item>
        );
      })}
    </Stagger>
    </div>
  );
}

export function PorraRules({ open, onClose }: { open: boolean; onClose: () => void }) {
  const rows: [string, string, number][] = [
    [t('Pleno exacto'), t('Pones 2-1 y queda 2-1'), 10],
    [t('Ganador y misma diferencia de goles'), t('Pones 3-1 y queda 2-0'), 7],
    [t('Ganador y fallas por un solo gol'), t('Pones 2-1 y queda 2-0 o 3-1'), 5],
    [t('Solo el ganador (o el empate)'), t('Pones 1-0 y queda 4-1'), 3],
    [t('Fallas el ganador, pero clavas los goles de un equipo'), t('Pones 2-1 y queda 2-2'), 1],
    [t('Fallo total'), t('Pones 2-0 y queda 1-3'), 0],
  ];
  return (
    <Sheet open={open} onClose={onClose} title={t('Cómo se puntúa')}>
      <ul className="space-y-2">
        <li className="flex justify-between px-3 text-[11px] font-extrabold uppercase tracking-widest text-muted"><span>{t('Acierto')}</span><span>{t('Normal · con comodín')}</span></li>
        {rows.map(([label, example, points]) => (
          <li key={label} className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] p-3">
            <span>
              <span className="block text-sm font-bold">{label}</span>
              <span className="block text-xs text-muted">{example}</span>
            </span>
            <span className="display whitespace-nowrap text-2xl">{points} <span className="text-gold">· {points * 2}</span></span>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-2 text-sm text-muted">
        <p><b className="text-ink">{t('Cierre:')}</b> {t('cada partido se cierra una hora antes de empezar.')}</p>
        <p><b className="text-ink">{t('Comodín dorado:')}</b> {t('uno por liga y jornada. Duplica los puntos del partido que elijas. Se puede mover mientras ni ese partido ni el nuevo estén cerrados.')}</p>
        <p><b className="text-ink">{t('Sin copias:')}</b> {t('los pronósticos de los demás salen con candado hasta que el partido se cierra.')}</p>
        <p><b className="text-ink">{t('Racha:')}</b> {t('partidos seguidos acertando el ganador o el empate.')}</p>
        <p><b className="text-ink">{t('Preguntas extra:')}</b> {t('cuatro por jornada: más o menos goles (5), el partido con más goles (10), si habrá un 0-0 (4) y victorias en casa (6). Cierran una hora antes del primer partido y suman en la clasificación al acabar la jornada. Los aplazados a otra semana no cuentan.')}</p>
        <p><b className="text-ink">{t('Duelos:')}</b> {t('cada jornada te toca por turnos un rival de tu liga. Gana quien sume más puntos esa jornada.')}</p>
        <p>{t('Cada liga tiene su propia porra y su clasificación. Fuera de LaLiga la jornada es la semana, de lunes a domingo.')}</p>
        <p>{t('Los puntos en vivo son provisionales hasta el pitido final. Sin dinero de por medio.')}</p>
      </div>
    </Sheet>
  );
}
