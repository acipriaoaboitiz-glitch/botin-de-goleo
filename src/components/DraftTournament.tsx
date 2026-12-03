/*
 * El torneo del draft: con el plantel montado, tres rondas seguidas (cuartos, semifinal y final).
 * Cada partido se cuenta jugada a jugada: el balón por el campo, los goles con su autor, las paradas y las
 * tarjetas; al acabar, las estadísticas y la figura. Ganar la final da la copa y un sobre de premio.
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FastForward, Gift, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { GamePlayer } from '../data/pools';
import { m, t } from '../i18n';
import { play, stadium } from '../lib/audio';
import { spring } from '../lib/core';
import { celebrate, vibrate } from '../lib/fx';
import { chemistryBoost } from '../logic/chemistry';
import { cardName } from '../logic/ratings';
import {
  CONSOLATION, matchStory, playMatch, ROUND_COINS, ROUNDS,
  type EventKind, type Footballer, type MatchEvent, type Round, type Score, type Story,
} from '../logic/tournament';
import { DraftCard } from './DraftCard';
import { shapeName } from './DraftIntro';
import { ResultCard } from './gamekit';
import { Button, ICON } from './ui';

/** Un titular, con su carta */
export type Starter = Footballer & { card: GamePlayer };

export interface Rival {
  name: string;
  level: number;
  chemistry: number;
  /** Su mejor jugador y su nivel, para ponerle cara */
  star: GamePlayer;
  starRating: number;
  xi: Starter[];
}

const ROUND_NAME: Record<Round, string> = {
  quarter: m('Cuartos de final'),
  semi: m('Semifinal'),
  final: m('La gran final'),
};

const MARK: Record<EventKind, string> = { goal: '⚽', save: '🧤', post: '🥅', miss: '💨', yellow: '🟨' };

const who = (p: Starter) => cardName(p.card.name);

function describe(e: MatchEvent<Starter>): string {
  const player = who(e.player);
  if (e.kind === 'goal') return e.assist ? t('¡Gol de {player}! Pase de {assist}', { player, assist: who(e.assist) }) : t('¡Gol de {player}!', { player });
  if (e.kind === 'save') return t('Paradón de {keeper} a {player}', { keeper: who(e.keeper!), player });
  if (e.kind === 'post') return t('{player} estrella el balón en el palo', { player });
  if (e.kind === 'miss') return t('{player} la manda fuera', { player });
  return t('Amarilla para {player}', { player });
}

interface Played {
  round: Round;
  rival: Rival;
  score: Score;
  story: Story<Starter>;
}

export function DraftTournament({ mine, chemistry, shape, squad, rivals, wins, out, cups, prizes, onPrize, onResult, onAgain }: {
  mine: number;
  chemistry: number;
  shape: string;
  /** Tu once titular */
  squad: Starter[];
  rivals: Rival[];
  /** Rondas ganadas hasta ahora */
  wins: number;
  /** Ya has caído */
  out: boolean;
  /** Copas que llevas ganadas */
  cups: number;
  /** Sobres de campeón sin abrir */
  prizes: number;
  onPrize: () => void;
  onResult: (round: Round, won: boolean) => void;
  onAgain: () => void;
}) {
  const still = useReducedMotion();
  const [match, setMatch] = useState<Played>();
  const [minute, setMinute] = useState(0);
  /** 'ready' antes de jugar; 'playing' con el reloj corriendo; 'played' con el marcador final */
  const [phase, setPhase] = useState<'ready' | 'playing' | 'played'>('ready');
  /** Al saltar el partido ya no se paran los goles ni suenan uno detrás de otro */
  const [skipped, setSkipped] = useState(false);
  const reported = useRef(false);
  const top = useRef<HTMLElement>(null);

  // Desde el saque inicial se oye la grada
  const quiet = phase === 'ready';
  useEffect(() => (quiet ? undefined : stadium()), [quiet]);

  const round = ROUNDS[Math.min(wins, ROUNDS.length - 1)];
  const rival = rivals[Math.min(wins, rivals.length - 1)];

  // En el campo, la química se nota como nivel de más
  const strength = mine + chemistryBoost(chemistry);
  const theirs = rival ? rival.level + chemistryBoost(rival.chemistry) : 0;

  const kickOff = () => {
    if (!rival || phase === 'playing' || !squad.length) return;
    const score = playMatch(strength, theirs);
    setMatch({ round, rival, score, story: matchStory(score, squad, rival.xi, [strength, theirs]) });
    setMinute(0);
    setSkipped(false);
    reported.current = false;
    setPhase('playing');
    play('whistle');
  };

  // Al sacar de centro, el partido se pone a la vista
  useEffect(() => {
    if (phase === 'playing') top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [phase]);

  const happened = match ? match.story.events.filter((e) => e.minute <= minute) : [];
  const goals = (side: boolean) => happened.filter((e) => e.kind === 'goal' && e.mine === side).length;
  const goalNow = phase === 'playing' && !skipped ? match?.story.events.find((e) => e.kind === 'goal' && e.minute === minute) : undefined;

  // El reloj corre minuto a minuto y se para un momento en cada gol
  useEffect(() => {
    if (phase !== 'playing' || minute >= 90) return;
    if (still) {
      setSkipped(true);
      setMinute(90);
      return;
    }
    const timer = setTimeout(() => setMinute((n) => Math.min(90, n + 1)), goalNow ? 1700 : 105);
    return () => clearTimeout(timer);
  }, [phase, minute, still]);

  // Cada jugada del minuto suena como en la grada
  useEffect(() => {
    if (phase !== 'playing' || skipped || !match) return;
    const now = match.story.events.filter((e) => e.minute === minute);
    const goal = now.find((e) => e.kind === 'goal');
    if (goal) {
      play(goal.mine ? 'goal' : 'miss');
      vibrate(goal.mine ? [60, 40, 120] : 40);
    } else if (now.some((e) => e.kind === 'save')) play(now.some((e) => e.kind === 'save' && e.mine) ? 'denied' : 'save');
    else if (now.some((e) => e.kind === 'post' || e.kind === 'miss')) {
      play('kick');
      // Si el que falla eres tú, la grada se queja
      if (now.some((e) => (e.kind === 'post' || e.kind === 'miss') && e.mine)) play('miss');
    }
  }, [minute]);

  // Al llegar al 90 se cuenta el resultado, una sola vez
  useEffect(() => {
    if (phase !== 'playing' || minute < 90 || !match || reported.current) return;
    reported.current = true;
    const timer = setTimeout(() => {
      setPhase('played');
      play('whistle');
      onResult(match.round, match.score.won);
      if (match.score.won) celebrate('goal', match.round === 'final');
    }, goalNow ? 1700 : 600);
    return () => clearTimeout(timer);
  }, [phase, minute, match]);

  const live = phase !== 'ready' && match;
  const champion = phase === 'played' && !!match?.score.won && match.round === 'final';
  const fell = phase === 'played' && !!match && !match.score.won;
  const last = [...happened].reverse().find((e) => e.kind !== 'yellow');

  return (
    <section ref={top} className="card relative scroll-mt-4 overflow-hidden p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-gold">{t('Ronda')} {Math.min((match && phase !== 'ready' ? ROUNDS.indexOf(match.round) : wins) + 1, ROUNDS.length)}/{ROUNDS.length}</p>
        {cups > 0 && <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Copas ganadas: {n}', { n: cups })}</p>}
      </div>
      <h2 className="display mt-1 text-3xl uppercase italic leading-tight">{t(ROUND_NAME[live ? match.round : round])}</h2>

      {/* Los tres pasos del torneo */}
      <ol className="mt-3 flex gap-1.5" aria-hidden>
        {ROUNDS.map((r, i) => (
          <li key={r} className={`h-1.5 flex-1 rounded-full ${i < wins ? 'bg-volt' : i === wins && !out ? 'bg-gold' : 'bg-white/15'}`} />
        ))}
      </ol>

      {/* Antes del partido: los dos onces cara a cara */}
      {!out && wins < ROUNDS.length && phase === 'ready' && rival && (
        <>
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div className="text-center">
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Tu once')} {shapeName(shape)}</p>
              <p className="display text-5xl leading-none text-volt">{strength}</p>
              <p className="mt-1 text-[10px] font-bold text-muted">{t('Valoración {rating} · Química {chem}', { rating: mine, chem: chemistry })}</p>
            </div>
            <p className="display text-3xl text-faint">VS</p>
            <div className="text-center">
              <p className="truncate text-[10px] font-extrabold uppercase tracking-widest text-muted">{rival.name}</p>
              <p className="display text-5xl leading-none text-crimson">{theirs}</p>
              <p className="mt-1 text-[10px] font-bold text-muted">{t('Valoración {rating} · Química {chem}', { rating: rival.level, chem: rival.chemistry })}</p>
              <div className="mx-auto mt-2 w-[4.5rem]">
                <DraftCard player={rival.star} rating={rival.starRating} />
              </div>
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-muted">{t('Cuartos, semifinal y final. Si ganas la final, te llevas la copa y un sobre de campeón.')}</p>
          <Button onClick={kickOff} className="mt-3 w-full">{t('Jugar partido')}</Button>
        </>
      )}

      {live && (
        <>
          {/* El marcador de la tele */}
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl bg-black/50 px-3 py-2">
            <p className="truncate text-right text-sm font-extrabold uppercase text-volt">{t('Tu once')}</p>
            <div className="text-center">
              <motion.p key={`${goals(true)}-${goals(false)}`} initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={spring} className="display text-5xl leading-none tabular-nums">{goals(true)}<span className="text-faint">-</span>{goals(false)}</motion.p>
              <p className="display text-base tabular-nums text-gold">{phase === 'played' ? t('Final') : `${minute}'`}</p>
            </div>
            <p className="truncate text-sm font-extrabold uppercase text-crimson">{match.rival.name}</p>
          </div>
          {phase === 'played' && match.story.shootout && (
            <p className="mt-1.5 text-center text-xs font-extrabold uppercase tracking-widest text-gold">{match.score.won ? t('Ganas en los penaltis') : t('Pierdes en los penaltis')} ({match.story.shootout.join('-')})</p>
          )}
        </>
      )}

      {phase === 'playing' && match && (
        <>
          {/* El anuncio del gol tapa el campo: así nada de debajo se mueve */}
          <div className="relative mt-3">
          <Pitch event={last} minute={minute} />
          <AnimatePresence>
            {goalNow && (
              <motion.div key={`${goalNow.minute}-${goalNow.player.id}`} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={spring} className={`absolute inset-0 flex items-center gap-3 rounded-2xl border-2 bg-[#0b111c]/95 p-2 pl-4 ${goalNow.mine ? 'border-volt' : 'border-crimson'}`}>
                <div className="w-14 shrink-0"><DraftCard player={goalNow.player.card} rating={goalNow.player.rating} /></div>
                <div className="min-w-0">
                  <p className={`display text-3xl uppercase italic leading-none ${goalNow.mine ? 'text-volt' : 'text-crimson'}`}>{t('¡Gol!')}</p>
                  <p className="display truncate text-xl uppercase">{who(goalNow.player)}</p>
                  {goalNow.assist && <p className="truncate text-[11px] text-muted">{t('Asistencia de {assist}', { assist: who(goalNow.assist) })}</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
          <Feed events={happened.slice(-4)} />
          <Button variant="ghost" onClick={() => { setSkipped(true); setMinute(90); }} className="mt-2 w-full"><FastForward {...ICON} size={16} /> {t('Saltar al final')}</Button>
        </>
      )}

      {phase === 'played' && match && (
        <>
          <Summary story={match.story} />
          {match.score.won && match.round !== 'final' && (
            <>
              <p className="mt-3 text-center text-sm font-bold text-gold">+{ROUND_COINS[match.round]} {t('monedas')}</p>
              <Button onClick={() => { setPhase('ready'); setMatch(undefined); }} className="mt-2 w-full">{t('Siguiente ronda')}</Button>
            </>
          )}
        </>
      )}

      {(champion || fell) && match && (
        <div className="mt-4">
          {champion && (
            <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="mb-3 flex justify-center text-gold">
              <Trophy size={72} strokeWidth={1.5} aria-hidden />
            </motion.div>
          )}
          {champion && prizes > 0 && (
            <Button onClick={onPrize} className="mb-3 w-full !bg-gold !text-night"><Gift {...ICON} size={18} /> {t('Abrir el sobre de campeón')}</Button>
          )}
          <ResultCard
            title={champion ? t('¡Campeón del torneo!') : t('Eliminado en {round}', { round: t(ROUND_NAME[match.round]) })}
            good={champion}
            stars={champion ? 3 : ROUNDS.indexOf(match.round)}
            coins={champion ? ROUND_COINS.final : CONSOLATION}
            share={`${t('Draft')} ${shapeName(shape)}: ${champion ? t('¡Campeón del torneo!') : t('Eliminado en {round}', { round: t(ROUND_NAME[match.round]) })}`}
            again={onAgain}
            againLabel={t('Nuevo draft')}
          />
        </div>
      )}
    </section>
  );
}

/** Un campo visto desde arriba: el balón va a donde pasa la jugada (tú atacas hacia la derecha). */
function Pitch({ event, minute }: { event: MatchEvent<Starter> | undefined; minute: number }) {
  const fresh = !!event && minute - event.minute < 5;
  const side = event?.mine ? 1 : -1;
  const reach: Record<EventKind, [number, number]> = { goal: [48, 0], save: [43, 4], post: [46, -17], miss: [49, -34], yellow: [0, 0] };
  const drift = Math.sin(minute / 3.1) * 22;
  const x = fresh ? 50 + reach[event.kind][0] * side : 50 + drift;
  const y = fresh ? 50 + reach[event.kind][1] : 50 + Math.cos(minute / 2.3) * 26;
  return (
    <div aria-hidden className="relative h-28 overflow-hidden rounded-2xl border border-white/10" style={{ background: 'repeating-linear-gradient(90deg, #0d3b22 0 10%, #0f4427 10% 20%)' }}>
      <span className="absolute inset-y-0 left-1/2 w-px bg-white/30" />
      <span className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30" />
      {[0, 1].map((i) => (
        <span key={i} className={`absolute top-1/2 h-16 w-[12%] -translate-y-1/2 border-y border-white/30 ${i ? 'right-0 border-l' : 'left-0 border-r'}`} />
      ))}
      {/* La portería que recibe el gol se enciende */}
      {fresh && event.kind === 'goal' && (
        <motion.span key={event.minute} className={`absolute inset-y-6 w-3 ${side > 0 ? 'right-0 bg-volt' : 'left-0 bg-crimson'}`} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.3, 1, 0] }} transition={{ duration: 1.4 }} />
      )}
      <motion.span className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_10px_#fff]" animate={{ left: `${x}%`, top: `${y}%` }} transition={{ duration: fresh ? 0.25 : 0.5, ease: 'easeOut' }} />
    </div>
  );
}

function Feed({ events }: { events: MatchEvent<Starter>[] }) {
  return (
    <ul aria-live="polite" className="mt-2 min-h-[8.5rem] space-y-1">
      <AnimatePresence initial={false}>
        {[...events].reverse().map((e) => <Line key={`${e.minute}-${e.mine}-${e.kind}-${e.player.id}`} event={e} />)}
      </AnimatePresence>
    </ul>
  );
}

function Line({ event: e }: { event: MatchEvent<Starter> }) {
  return (
    <motion.li layout initial={{ opacity: 0, x: e.mine ? -20 : 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className={`flex items-center gap-2 rounded-xl border-l-4 px-2 py-1.5 text-xs ${e.mine ? 'border-volt' : 'border-crimson'} ${e.kind === 'goal' ? 'bg-white/[0.1] font-extrabold' : 'bg-white/[0.04]'}`}>
      <b className="display w-7 shrink-0 text-sm tabular-nums text-gold">{e.minute}&apos;</b>
      <span aria-hidden className="shrink-0">{MARK[e.kind]}</span>
      <span className="min-w-0">{describe(e)}</span>
    </motion.li>
  );
}

/** Al acabar: la figura, las cifras y las jugadas que importaron. */
function Summary({ story }: { story: Story<Starter> }) {
  const [all, setAll] = useState(false);
  const rows: [string, [number, number]][] = [
    [t('Posesión'), story.stats.possession],
    [t('Tiros'), story.stats.shots],
    [t('A puerta'), story.stats.onTarget],
    [t('Paradas'), story.stats.saves],
  ];
  const key = story.events.filter((e) => e.kind === 'goal' || e.kind === 'post');
  const shown = all ? story.events : key;
  return (
    <div className="mt-3 space-y-3">
      <div className="flex items-center gap-3 rounded-2xl bg-gold/10 p-3">
        <div className="w-16 shrink-0"><DraftCard player={story.mvp.player.card} rating={story.mvp.player.rating} /></div>
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-gold">{t('Figura del partido')}</p>
          <p className="display truncate text-2xl uppercase italic">{who(story.mvp.player)}</p>
          <p className={`text-xs font-bold ${story.mvp.mine ? 'text-volt' : 'text-crimson'}`}>{story.mvp.mine ? t('Tu once') : t('Rival')}</p>
        </div>
      </div>
      <dl className="space-y-2">
        {rows.map(([label, [a, b]]) => (
          <div key={label}>
            <div className="flex items-baseline justify-between text-xs">
              <dd className="display text-lg text-volt">{a}{label === t('Posesión') && '%'}</dd>
              <dt className="font-bold text-muted">{label}</dt>
              <dd className="display text-lg text-crimson">{b}{label === t('Posesión') && '%'}</dd>
            </div>
            <div aria-hidden className="flex h-1.5 gap-1">
              <span className="flex flex-1 justify-end overflow-hidden rounded-full bg-white/10"><motion.span className="block h-full bg-volt" initial={{ width: 0 }} animate={{ width: `${(a / Math.max(1, a + b)) * 100}%` }} /></span>
              <span className="flex flex-1 overflow-hidden rounded-full bg-white/10"><motion.span className="block h-full bg-crimson" initial={{ width: 0 }} animate={{ width: `${(b / Math.max(1, a + b)) * 100}%` }} /></span>
            </div>
          </div>
        ))}
      </dl>
      {shown.length > 0 && (
        <ul className="space-y-1">
          {shown.map((e) => <Line key={`${e.minute}-${e.mine}-${e.kind}-${e.player.id}`} event={e} />)}
        </ul>
      )}
      <button type="button" onClick={() => setAll(!all)} className="mx-auto block min-h-11 px-4 text-xs font-extrabold uppercase tracking-widest text-volt">{all ? t('Solo lo importante') : t('Ver todas las jugadas')}</button>
    </div>
  );
}
