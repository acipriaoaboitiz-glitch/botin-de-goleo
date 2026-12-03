/* Lo que hace la porra distinta: el directo, las preguntas de la jornada, las rachas y los duelos. */
import { motion } from 'framer-motion';
import { Check, Flame, ListChecks, Swords, Trophy, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { Fixture } from '../data/fixtures';
import { matchKey } from '../data/live/espn';
import { teamById } from '../data/teams';
import { spring } from '../lib/core';
import { closed, scoreOf, timeLeft, type Prediction, type RankingRow } from '../lib/porra';
import { rpc } from '../lib/server';
import { invalidate } from '../lib/useRemote';
import { pointsFor } from '../logic/game';
import { movement } from '../logic/play';
import {
  duelRecords, isRight, nextGoal, pairings, playingIn, QUESTION_POINTS, QUESTIONS_TOTAL,
  type PorraExtrasData, type QuestionId,
} from '../logic/porraExtras';
import { locale, t } from '../i18n';
import { ErrorNote, useAction } from './Account';
import { TeamCrest } from './club';
import { Avatar, CountUp, EmptyState, ICON, LiveBadge } from './ui';

const heading = 'text-[11px] font-extrabold uppercase tracking-widest';

/* ---------------------------------------------------------------- Directo */

/** Con balón rodando: lo que llevas en cada partido, qué te da el siguiente gol y cómo quedaría la liga. */
export function LiveTracker({ matches, mine, ranking, me, inLeague }: {
  matches: Fixture[];
  mine: Prediction[];
  ranking: RankingRow[];
  me: string;
  inLeague: boolean;
}) {
  const playing = matches.filter((f) => !!f.live);
  if (!playing.length) return null;
  const rows = playing.map((f) => ({ f, pick: mine.find((p) => p.match === matchKey(f)) }));
  const total = rows.reduce((a, { f, pick }) => a + (pick ? pointsFor(scoreOf(pick), f.live!.score, pick.joker) : 0), 0);
  const place = ranking.findIndex((r) => r.id === me) + 1;
  const moved = movement(ranking.map((r) => ({ id: r.id, total: r.total, round_points: r.live_points }))).get(me) ?? 0;

  return (
    <section className="card mt-3 overflow-hidden !border-crimson/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <LiveBadge minute="" />
        <p className="display text-3xl text-volt">+<CountUp value={total} /> <span className="text-sm text-muted">{t('PTS')}</span></p>
      </div>
      <ul className="mt-2 space-y-1.5">
        {rows.map(({ f, pick }) => {
          const home = teamById(f.home);
          const away = teamById(f.away);
          const score = f.live!.score;
          const points = pick ? pointsFor(scoreOf(pick), score, pick.joker) : 0;
          const [ifHome, ifAway] = pick ? nextGoal(scoreOf(pick), score, pick.joker) : [0, 0];
          return (
            <li key={f.id} className="rounded-xl bg-white/[0.04] px-2.5 py-2">
              <div className="flex items-center gap-2">
                <TeamCrest team={f.home} size={22} />
                <span className="display text-lg">{home.code}</span>
                <motion.b key={score.join('-')} initial={{ scale: 1.5, color: '#00f58c' }} animate={{ scale: 1, color: '#ffffff' }} transition={spring} className="display text-2xl tabular-nums">{score[0]}-{score[1]}</motion.b>
                <span className="display text-lg">{away.code}</span>
                <TeamCrest team={f.away} size={22} />
                <span className="text-[11px] font-bold text-crimson">{f.live!.minute}</span>
                <span className="ml-auto text-right leading-tight">
                  {pick ? (
                    <>
                      <span className={`display block text-xl ${points ? 'text-volt' : 'text-faint'}`}>+{points}</span>
                      <span className="block text-[10px] text-muted">{pick.home}-{pick.away}{pick.joker && ' ★'}</span>
                    </>
                  ) : <span className="text-[10px] text-faint">{t('No pronosticaste')}</span>}
                </span>
              </div>
              {pick && (
                <p className="mt-1 flex justify-between gap-2 text-[10px] text-muted">
                  <span>{t('Si marca {team}: +{points}', { team: home.code, points: ifHome })}</span>
                  <span>{t('Si marca {team}: +{points}', { team: away.code, points: ifAway })}</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {inLeague && place > 0 && ranking.length > 1 && (
        <p className="mt-2 flex items-center gap-2 rounded-xl bg-gold/10 px-3 py-2 text-sm font-bold">
          <Trophy {...ICON} size={16} className="text-gold" /> {t('Si acabara ahora, serías {place}º', { place })}
          {moved !== 0 && <span className={`ml-auto text-xs font-extrabold ${moved > 0 ? 'text-volt' : 'text-crimson'}`}>{moved > 0 ? '▲' : '▼'}{Math.abs(moved)}</span>}
        </p>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- Rachas */

export function StreakStrip({ current, extras, me }: { current: number; extras: PorraExtrasData; me: string }) {
  const mine = extras.streaks.find((s) => s.user === me);
  const tiles: [string, number, boolean][] = [
    [t('Racha actual'), current, current >= 3],
    [t('Tu mejor racha'), mine?.best ?? 0, false],
    [t('Jornadas completas seguidas'), mine?.full ?? 0, false],
  ];
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {tiles.map(([label, value, hot]) => (
        <div key={label} className={`card flex flex-col items-center px-1 py-2 text-center ${hot ? '!border-gold/60 shadow-[0_0_24px_-10px_#f5b73b]' : ''}`}>
          <p className={`display flex items-center gap-1 text-2xl ${hot ? 'text-gold' : ''}`}>{hot && <Flame {...ICON} size={18} />}{value}</p>
          <p className="text-[10px] font-bold leading-tight text-muted">{label}</p>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Preguntas de la jornada */

export function Questions({ extras, fixtures, round, competition, token, names, me, now }: {
  extras: PorraExtrasData;
  fixtures: Fixture[];
  round: number;
  competition: string;
  token: string;
  names: Map<string, string>;
  me: string;
  now: number;
}) {
  const { error, run } = useAction();
  const [draft, setDraft] = useState<Partial<Record<QuestionId, string>>>({});
  const q = extras.questions;
  if (!q) return <div className="mt-3"><EmptyState art="campo" title={t('Jornada sin preguntas')} text={t('Salen en las jornadas con al menos cinco partidos.')} /></div>;

  const locked = q.closed || new Date(q.closes).getTime() <= now;
  const chosen = { ...extras.mine, ...draft };
  const matches = q.matches.map((key) => fixtures.find((f) => matchKey(f) === key)).filter((f): f is Fixture => !!f);
  const won = (Object.keys(QUESTION_POINTS) as QuestionId[]).reduce((a, id) => a + (isRight(id, chosen[id], extras.results) ? QUESTION_POINTS[id] : 0), 0);
  const answer = (id: QuestionId, value: string) => {
    setDraft((d) => ({ ...d, [id]: value }));
    void run(async () => {
      try {
        await rpc('botin_porra_answer', { p_token: token, p_competition: competition, p_round: round, p_question: id, p_answer: value });
      } catch (e) {
        setDraft((d) => ({ ...d, [id]: undefined }));
        throw e;
      }
      invalidate();
    });
  };

  const option = (id: QuestionId, value: string, label: ReactNode) => {
    const picked = chosen[id] === value;
    const right = !!extras.results && isRight(id, value, extras.results);
    const others = extras.others.filter((o) => o.question === id && o.answer === value && o.user !== me);
    const tone = right ? 'border-gold bg-gold/15' : picked && extras.results ? 'border-crimson/70 bg-crimson/10' : picked ? 'border-volt bg-volt/15' : 'border-white/[0.1] bg-white/[0.04]';
    return (
      <motion.button key={value} type="button" aria-pressed={picked} disabled={locked} whileTap={{ scale: 0.96 }} onClick={() => answer(id, value)} className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-1.5 py-1.5 text-sm font-bold disabled:cursor-default ${tone}`}>
        <span className="flex max-w-full items-center gap-1.5">
          {label}
          {picked && !extras.results && <Check {...ICON} size={15} className="shrink-0 text-volt" />}
          {picked && extras.results && (right ? <Check {...ICON} size={15} className="shrink-0 text-gold" /> : <X {...ICON} size={15} className="shrink-0 text-crimson" />)}
        </span>
        {others.length > 0 && <span className="max-w-full truncate text-[10px] font-semibold text-muted">{others.map((o) => names.get(o.user) ?? '?').join(', ')}</span>}
      </motion.button>
    );
  };
  const card = (id: QuestionId, title: string, columns: string, options: ReactNode) => (
    <section className="card p-3">
      <div className="mb-2 flex items-start justify-between gap-2">
        <h3 className="display text-lg uppercase leading-tight">{title}</h3>
        <span className="shrink-0 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-extrabold text-gold">+{QUESTION_POINTS[id]}</span>
      </div>
      <div className={`grid gap-2 ${columns}`}>{options}</div>
    </section>
  );

  return (
    <div className="mx-auto mt-3 max-w-3xl space-y-3">
      <div className="card flex items-center gap-3 p-3" style={{ backgroundImage: 'linear-gradient(135deg, rgb(245 183 59 / 0.18), transparent 60%)' }}>
        <ListChecks {...ICON} size={26} className="shrink-0 text-gold" />
        <div className="min-w-0 flex-1">
          <p className={`${heading} text-muted`}>{t('Preguntas de la jornada')}</p>
          <p className="text-sm font-bold">{extras.results ? t('Has sumado {n} puntos', { n: won }) : locked ? t('Cerradas: se resuelven al acabar la jornada') : t('Cierra en {time}', { time: timeLeft(new Date(q.closes).getTime() - now) })}</p>
        </div>
        <p className="display shrink-0 text-right text-3xl text-gold">{QUESTIONS_TOTAL}<span className="block text-[10px] text-muted">{t('PTS')}</span></p>
      </div>
      <ErrorNote>{error}</ErrorNote>
      {card('goles', t('¿Cuántos goles habrá en la jornada?'), 'grid-cols-2', <>
        {option('goles', 'mas', t('Más de {n}', { n: q.line.toLocaleString(locale()) }))}
        {option('goles', 'menos', t('Menos de {n}', { n: q.line.toLocaleString(locale()) }))}
      </>)}
      {card('partido', t('¿Qué partido tendrá más goles?'), 'grid-cols-2 pc:grid-cols-3', matches.map((f) => option('partido', matchKey(f), (
        <span className="flex items-center gap-1">
          <TeamCrest team={f.home} size={18} />
          <span className="display text-base">{teamById(f.home).code}-{teamById(f.away).code}</span>
          <TeamCrest team={f.away} size={18} />
        </span>
      ))))}
      {card('cero', t('¿Habrá algún 0-0?'), 'grid-cols-2', <>
        {option('cero', 'si', t('Sí'))}
        {option('cero', 'no', t('No'))}
      </>)}
      {card('casa', t('¿Cuántos partidos ganará el de casa?'), 'grid-cols-3', <>
        {option('casa', 'pocas', t('{n} o menos', { n: q.low }))}
        {option('casa', 'medias', q.high - q.low > 2 ? `${q.low + 1}–${q.high - 1}` : String(q.low + 1))}
        {option('casa', 'muchas', t('{n} o más', { n: q.high }))}
      </>)}
    </div>
  );
}

/* ---------------------------------------------------------------- Duelos */

export function Duels({ extras, ranking, me, round, first, matches, now, invite }: {
  extras: PorraExtrasData;
  ranking: RankingRow[];
  me: string;
  round: number;
  /** Cuándo empieza la jornada que se está viendo */
  first: string;
  matches: Fixture[];
  now: number;
  invite: ReactNode;
}) {
  const row = new Map(ranking.map((r) => [r.id, r]));
  if (extras.members.length < 2) {
    return (
      <div className="mx-auto mt-3 max-w-3xl space-y-3">
        <EmptyState art="campo" title={t('Falta un rival')} text={t('Los duelos son entre la gente de tu liga. Invita a alguien y cada jornada os mediréis.')} />
        {invite}
      </div>
    );
  }
  const started = matches.some((f) => closed(f, now));
  const finished = matches.length > 0 && matches.every((f) => !!f.score);
  const pairs = pairings(playingIn(extras.members, first), round);
  const mine = pairs.find((p) => p.includes(me));
  const rival = mine ? (mine[0] === me ? mine[1] : mine[0]) : undefined;
  const records = duelRecords(extras.history, extras.members);
  const points = (id: string) => row.get(id)?.round_points ?? 0;
  const name = (id: string) => row.get(id)?.name ?? '?';
  const gap = rival ? points(me) - points(rival) : 0;
  const status = !started ? t('Aún no ha empezado')
    : gap === 0 ? (finished ? t('Empate') : t('Vais empatados'))
    : gap > 0 ? (finished ? t('¡Has ganado el duelo!') : t('Vas ganando por {n}', { n: gap }))
    : finished ? t('Has perdido el duelo') : t('Vas perdiendo por {n}', { n: -gap });

  const side = (id: string, color: string, winning: boolean) => (
    <div className="flex min-w-0 flex-col items-center gap-1">
      <Avatar name={name(id)} size={56} color={color} />
      <p className="display w-full truncate text-lg uppercase">{id === me ? t('Tú') : name(id)}</p>
      <p className={`display text-5xl ${winning ? 'text-gold' : ''}`}><CountUp value={points(id)} /></p>
    </div>
  );

  return (
    <div className="mx-auto mt-3 max-w-3xl space-y-3">
      <section className="card p-4 text-center" style={{ backgroundImage: 'linear-gradient(105deg, rgb(0 245 140 / 0.2), transparent 45%, transparent 55%, rgb(255 46 76 / 0.2))' }}>
        <p className={`${heading} flex items-center justify-center gap-1.5 text-muted`}><Swords {...ICON} size={14} /> {t('Tu duelo de la jornada')}</p>
        {rival ? (
          <>
            <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              {side(me, '#00F58C', started && gap > 0)}
              <motion.span initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="display text-3xl italic text-faint">VS</motion.span>
              {side(rival, '#FF2E4C', started && gap < 0)}
            </div>
            <p className="mt-2 text-sm font-extrabold">{status}</p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">{mine ? t('Esta jornada descansas: sois impares.') : t('Entraste en la liga con la jornada empezada: tu primer duelo es la siguiente.')}</p>
        )}
      </section>

      {pairs.some((p) => !p.includes(me) && p[1]) && (
        <section className="card p-3">
          <h3 className={`${heading} mb-1 text-muted`}>{t('Los otros duelos')}</h3>
          {pairs.filter((p) => !p.includes(me) && p[1]).map(([a, b]) => (
            <p key={a} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-t border-white/[0.06] py-1.5 text-sm font-bold first-of-type:border-0">
              <span className="truncate text-right">{name(a)}</span>
              <span className="display text-xl tabular-nums">{points(a)} - {points(b!)}</span>
              <span className="truncate">{name(b!)}</span>
            </p>
          ))}
        </section>
      )}

      <section className="card p-3">
        <h3 className={`${heading} mb-1 text-muted`}>{t('Balance de duelos')}</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[10px] uppercase tracking-widest text-faint">
              <th className="text-left font-bold">{t('Jugador')}</th>
              <th className="w-10 font-bold">{t('G')}</th><th className="w-10 font-bold">{t('E')}</th><th className="w-10 font-bold">{t('P')}</th>
            </tr>
          </thead>
          <tbody>
            {[...records].sort(([, a], [, b]) => b.won - a.won || b.drawn - a.drawn || a.lost - b.lost).map(([id, r]) => (
              <tr key={id} className={`border-t border-white/[0.06] ${id === me ? 'text-volt' : ''}`}>
                <td className="max-w-0 truncate py-1.5 font-bold">{name(id)}</td>
                <td className="display text-center text-lg">{r.won}</td>
                <td className="display text-center text-lg">{r.drawn}</td>
                <td className="display text-center text-lg">{r.lost}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1.5 text-[11px] text-faint">{t('Cuentan las jornadas terminadas en las que jugó alguno de los dos.')}</p>
      </section>
    </div>
  );
}
