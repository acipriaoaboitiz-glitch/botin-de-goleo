/*
 * El torneo del draft: con el plantel montado, tres rondas seguidas (cuartos, semifinal y final).
 * Cada partido se cuenta jugada a jugada: el balón por el campo, los goles con su autor, las paradas y las
 * tarjetas; al acabar, las estadísticas y la figura. Ganar la final da la copa y un sobre de premio.
 */
import { animate, AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, FastForward, Link2, Lock, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { GamePlayer } from '../data/pools';
import { m, t } from '../i18n';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { celebrate, vibrate } from '../lib/fx';
import { chemistryBoost, MAX_CHEMISTRY } from '../logic/chemistry';
import { cardName } from '../logic/ratings';
import {
  CONSOLATION, matchStory, playMatch, prizeFor, ROUND_COINS, ROUNDS, type Prize,
  type EventKind, type Footballer, type MatchEvent, type Round, type Score, type Story,
} from '../logic/tournament';
import { RUNNER, SEMI } from '../logic/packs';
import { DraftCard } from './DraftCard';
import { PackArt } from './PackArt';
import { DraftRewards, PrizeLadder, usePrizeOpener } from './DraftRewards';
import { Shootout } from './Shootout';
import { shapeName } from './DraftIntro';
import { ResultCard } from './gamekit';
import { Button, ICON } from './ui';
import { IconCoin } from './draftIcons';
import { fmtCoins, paid } from '../logic/arcade';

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
/** Las tres letras del rival en el marcador */
const code = (name: string) => name.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'RIV';

function describe(e: MatchEvent<Starter>): string {
  const player = who(e.player);
  if (e.kind === 'goal') return e.assist ? t('¡Gol de {player}! Pase de {assist}', { player, assist: who(e.assist) }) : t('¡Gol de {player}!', { player });
  if (e.kind === 'save') return t('Paradón de {keeper} a {player}', { keeper: who(e.keeper!), player });
  if (e.kind === 'post') return t('{player} estrella el balón en el palo', { player });
  if (e.kind === 'miss') return t('{player} la manda fuera', { player });
  return t('Amarilla para {player}', { player });
}

/** Un partido ya sacado de centro, con su resultado decidido */
export interface Played {
  round: Round;
  rival: Rival;
  score: Score;
  story: Story<Starter>;
  /** La tanda de penaltis ya se ha tirado */
  kicked?: boolean;
}

/** Un partido suelto (el online): sin cuadro ni premios en cartas, con sus monedas */
export interface Friendly {
  title: string;
  coins: (won: boolean) => number;
  againLabel: string;
}

export function DraftTournament({ mine, chemistry, shape, squad, lead, rivals, wins, out, cups, pending, friendly, onKickOff, onResult, onAgain }: {
  mine: number;
  chemistry: number;
  shape: string;
  /** Tu once titular */
  squad: Starter[];
  /** El capitán (su id de carta), que sale de cara en el cara a cara */
  lead?: string;
  rivals: Rival[];
  /** Rondas ganadas hasta ahora */
  wins: number;
  /** Ya has caído */
  out: boolean;
  /** Copas que llevas ganadas */
  cups: number;
  /** El partido que se dejó a medias: se vuelve a ver, con el mismo resultado */
  pending?: Played;
  /** Un solo partido, fuera del torneo */
  friendly?: Friendly;
  onKickOff: (match: Played) => void;
  onResult: (round: Round, won: boolean) => void;
  onAgain: () => void;
}) {
  const still = useReducedMotion();
  const [match, setMatch] = useState(pending);
  const [minute, setMinute] = useState(0);
  /** 'ready' antes de jugar; 'playing' con el reloj corriendo; 'played' con el marcador final */
  const [phase, setPhase] = useState<'ready' | 'playing' | 'shootout' | 'played'>(pending ? 'playing' : 'ready');
  /** Al saltar el partido ya no se paran los goles ni suenan uno detrás de otro */
  const [skipped, setSkipped] = useState(false);
  const reported = useRef(false);
  const top = useRef<HTMLElement>(null);


  const round = ROUNDS[Math.min(wins, ROUNDS.length - 1)];
  // Tu estrella: el capitán, o si no, el mejor del once
  const best = squad.find((p) => p.id === lead) ?? [...squad].sort((a, b) => b.rating - a.rating)[0];
  const ace = best && { card: best.card, rating: best.rating };
  const rival = rivals[Math.min(wins, rivals.length - 1)];

  // En el campo, la química se nota como nivel de más
  const strength = mine + chemistryBoost(chemistry);
  const theirs = rival ? rival.level + chemistryBoost(rival.chemistry) : 0;

  const kickOff = () => {
    if (!rival || phase === 'playing' || !squad.length) return;
    const score = playMatch(strength, theirs);
    const next: Played = { round, rival, score, story: matchStory(score, squad, rival.xi, [strength, theirs]) };
    setMatch(next);
    onKickOff(next);
    setMinute(0);
    setSkipped(false);
    reported.current = false;
    setPhase('playing');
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
    // Al 45 se para un momento: el descanso
    const timer = setTimeout(() => setMinute((n) => Math.min(90, n + 1)), goalNow ? 1700 : minute === 45 && !skipped ? 1600 : 150);
    return () => clearTimeout(timer);
  }, [phase, minute, still]);

  // Cada jugada del minuto suena como en la grada
  useEffect(() => {
    if (phase !== 'playing' || skipped || !match) return;
    const now = match.story.events.filter((e) => e.minute === minute);
    const goal = now.find((e) => e.kind === 'goal');
    // En el draft no hay estadio: los goles se avisan con un toque, como un botón
    if (goal) {
      play(goal.mine ? 'sparkle' : 'wrong');
      vibrate(goal.mine ? [60, 40, 120] : 40);
    }
  }, [minute]);

  /** El resultado, contado una sola vez */
  const finish = (done: Played) => {
    setPhase('played');
    onResult(done.round, done.score.won);
    if (done.score.won) celebrate('flare', done.round === 'final' || !!friendly);
  };

  // Al llegar al 90 se cuenta el resultado; con empate, antes se tiran los penaltis
  useEffect(() => {
    if (phase !== 'playing' || minute < 90 || !match || reported.current) return;
    reported.current = true;
    const timer = setTimeout(() => {
      if (match.score.penalties && !match.kicked) setPhase('shootout');
      else finish(match);
    }, goalNow ? 1700 : 600);
    return () => clearTimeout(timer);
  }, [phase, minute, match]);

  /** La tanda acabada (o simulada): manda lo que haya salido */
  const settle = (won: boolean, shootout: [number, number]) => {
    if (!match) return;
    const done: Played = { ...match, kicked: true, score: { ...match.score, won }, story: { ...match.story, shootout } };
    setMatch(done);
    onKickOff(done);
    finish(done);
  };

  const live = phase !== 'ready' && match;
  const champion = phase === 'played' && !!match?.score.won && (match.round === 'final' || !!friendly);
  const fell = phase === 'played' && !!match && !match.score.won;
  const coinsFor = (round: Round, won: boolean) => (friendly ? friendly.coins(won) : won ? ROUND_COINS[round] : CONSOLATION);
  const last = [...happened].reverse().find((e) => e.kind !== 'yellow');

  return (
    <section ref={top} className="card relative scroll-mt-4 overflow-hidden p-4">
      {friendly ? (
        <h2 className="display text-3xl uppercase italic leading-tight">{friendly.title}</h2>
      ) : (<>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-gold">{t('Ronda')} {Math.min((match && phase !== 'ready' ? ROUNDS.indexOf(match.round) : wins) + 1, ROUNDS.length)}/{ROUNDS.length}</p>
        {cups > 0 && <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Copas ganadas: {n}', { n: cups })}</p>}
      </div>
      <h2 className="display mt-1 text-3xl uppercase italic leading-tight">{t(ROUND_NAME[live ? match.round : round])}</h2>

      {/* El cuadro del torneo: cuartos, semifinal y final, con la copa al fondo */}
      <Bracket wins={wins} out={out} />
      </>)}

      {/* Antes del partido: los dos onces cara a cara */}
      {!out && wins < ROUNDS.length && phase === 'ready' && rival && (
        <>
          <Matchup
            mine={{ label: `${t('Tu once')} ${shapeName(shape)}`, power: strength, rating: mine, chemistry, star: ace }}
            theirs={{ label: rival.name, power: theirs, rating: rival.level, chemistry: rival.chemistry, star: { card: rival.star, rating: rival.starRating } }}
          />
          {!friendly && <div className="mt-3"><PrizeLadder at={round} /></div>}
          {/* Lo que te llevas si ganas este partido, bien a la vista */}
          <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-gold/60 bg-[linear-gradient(110deg,rgb(245_183_59/0.22),transparent_70%)] px-4 py-2.5">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-gold">{t('Si ganas')}</span>
            <span className="display flex items-center gap-1.5 text-3xl leading-none text-gold"><IconCoin className="size-[28px] shrink-0" />+{fmtCoins(paid(coinsFor(round, true)))}</span>
          </div>
          <Button onClick={kickOff} className="mt-3 w-full">{t('Jugar partido')}</Button>
        </>
      )}

      {live && (
        <>
          {/* El marcador de la tele, como en el FIFA: siglas, resultado y reloj */}
          <div className="mt-4 flex items-stretch justify-center overflow-hidden rounded-xl shadow-[0_10px_30px_-12px_rgb(0_0_0/0.9)]">
            <span className="flex min-w-0 flex-1 items-center justify-end gap-2 bg-[linear-gradient(90deg,transparent,#0b3d2a)] px-3 py-1.5">
              <span className="truncate text-xs font-extrabold uppercase tracking-wider text-white/80 hidden pc:inline">{t('Tu once')}</span>
              <span className="display rounded bg-volt px-1.5 text-lg leading-6 text-night">{t('TU')}</span>
            </span>
            <motion.span key={`${goals(true)}-${goals(false)}`} initial={{ scale: 1.35 }} animate={{ scale: 1 }} transition={spring} className="display grid min-w-[5.5rem] place-items-center bg-white px-3 text-[2rem] leading-none tabular-nums text-night">
              {goals(true)} - {goals(false)}
            </motion.span>
            <span className="flex min-w-0 flex-1 items-center gap-2 bg-[linear-gradient(270deg,transparent,#3d0b16)] px-3 py-1.5">
              <span className="display rounded bg-crimson px-1.5 text-lg leading-6 text-white">{code(match.rival.name)}</span>
              <span className="truncate text-xs font-extrabold uppercase tracking-wider text-white/80 hidden pc:inline">{match.rival.name}</span>
            </span>
          </div>
          <p className="mx-auto -mt-px w-fit rounded-b-lg bg-[#0b111c] px-3 py-0.5 text-center">
            <span className="display text-base tabular-nums text-gold">{phase === 'played' ? t('Final') : `${minute}'`}</span>
            {phase === 'playing' && <span className="ml-2 inline-block size-2 animate-pulse rounded-full bg-crimson align-middle" aria-hidden />}
          </p>
          {phase === 'playing' && <LiveStats story={match.story} happened={happened} minute={minute} />}
          {phase === 'played' && match.score.penalties && match.story.shootout && (
            <p className="mt-1.5 text-center text-xs font-extrabold uppercase tracking-widest text-gold">{match.score.won ? t('Ganas en los penaltis') : t('Pierdes en los penaltis')} ({match.story.shootout.join('-')})</p>
          )}
        </>
      )}

      {phase === 'playing' && match && (
        <>
          {/* El anuncio del gol tapa el campo: así nada de debajo se mueve */}
          <div className="relative mt-3">
          <Pitch event={last} minute={minute} />
          {last && minute - last.minute < 6 && minute !== 45 && <Ticker event={last} />}
          <AnimatePresence>
            {minute === 45 && !skipped && (
              <motion.div key="descanso" initial={{ opacity: 0, scaleX: 0.4 }} animate={{ opacity: 1, scaleX: 1 }} exit={{ opacity: 0 }} transition={spring} className="absolute inset-x-[18%] top-1/2 -translate-y-1/2 rounded-xl border border-gold/50 bg-[#0b111c]/90 py-2 text-center shadow-[0_12px_30px_-8px_rgb(0_0_0/0.9)] backdrop-blur">
                <p className="display text-2xl uppercase italic leading-none text-gold pc:text-3xl">{t('Descanso')}</p>
                <p className="display mt-0.5 text-lg tabular-nums">{goals(true)} - {goals(false)}</p>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {goalNow && (
              <motion.div key={`${goalNow.minute}-${goalNow.player.id}`} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={spring} className={`absolute inset-x-2 bottom-2 flex items-center gap-3 rounded-xl border-2 bg-[#0b111c]/92 p-2 pl-3 shadow-[0_12px_30px_-8px_rgb(0_0_0/0.9)] backdrop-blur ${goalNow.mine ? 'border-volt' : 'border-crimson'}`}>
                <div className="w-12 shrink-0 pc:w-14"><DraftCard player={goalNow.player.card} rating={goalNow.player.rating} /></div>
                <div className="min-w-0">
                  <p className={`display text-3xl uppercase italic leading-none ${goalNow.mine ? 'text-volt' : 'text-crimson'}`}>{t('¡Gol!')}</p>
                  <p className="display truncate text-xl uppercase">{who(goalNow.player)}</p>
                  {goalNow.assist && <p className="truncate text-[11px] text-muted">{t('Asistencia de {assist}', { assist: who(goalNow.assist) })}</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
          <Momentum events={match.story.events} minute={minute} lean={match.story.stats.possession[0]} />
          <Feed events={happened.slice(-4)} />
          <Button variant="ghost" onClick={() => { setSkipped(true); setMinute(90); }} className="mt-2 w-full"><FastForward {...ICON} size={16} /> {t('Saltar al final')}</Button>
        </>
      )}

      {phase === 'shootout' && match && (
        <Shootout mine={squad} theirs={match.rival.xi} rivalName={match.rival.name} onDone={settle} onSkip={() => settle(match.score.won, match.story.shootout ?? (match.score.won ? [4, 3] : [3, 4]))} />
      )}

      {phase === 'played' && match && (
        <>
          <RewardBurst coins={coinsFor(match.round, match.score.won)} prize={friendly ? undefined : prizeFor(match.round, match.score.won)} />
          <Summary story={match.story} />
          {!friendly && match.score.won && match.round !== 'final' && (
            <>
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
          {!friendly && <DraftRewards className="mb-3" />}
          <ResultCard
            title={friendly ? (champion ? t('¡Victoria!') : t('Derrota')) : champion ? t('¡Campeón del torneo!') : t('Eliminado en {round}', { round: t(ROUND_NAME[match.round]) })}
            good={champion}
            stars={friendly ? (champion ? 3 : 0) : champion ? 3 : ROUNDS.indexOf(match.round)}
            coins={coinsFor(match.round, match.score.won)}
            share={friendly ? `${friendly.title}: ${match.score.mine}-${match.score.theirs}${match.score.penalties && match.story.shootout ? ` (${match.story.shootout.join('-')})` : ''}` : `${t('Draft')} ${shapeName(shape)}: ${champion ? t('¡Campeón del torneo!') : t('Eliminado en {round}', { round: t(ROUND_NAME[match.round]) })}`}
            again={onAgain}
            againLabel={friendly?.againLabel ?? t('Nuevo draft')}
          />
        </div>
      )}
    </section>
  );
}

const STEP: Record<Round, string> = { quarter: m('Cuartos'), semi: m('Semifinal'), final: m('Gran final') };

/** El camino a la copa: cada ronda es una casilla, la que toca brilla y las ganadas llevan su check */
function Bracket({ wins, out }: { wins: number; out: boolean }) {
  return (
    <ol className="mt-3 flex items-center" aria-label={t('Ronda')}>
      {ROUNDS.map((r, i) => {
        const won = i < wins;
        const now = i === wins && !out;
        const lost = i === wins && out;
        return (
          <li key={r} className={`flex min-w-0 items-center ${now ? 'flex-[2_1_0%]' : 'flex-1'}`}>
            <span className={`relative flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border px-2 py-1.5 ${won ? 'border-volt/60 bg-volt/15' : now ? 'border-gold bg-gold/15 shadow-[0_0_18px_-6px_#f5b73b]' : lost ? 'border-crimson/60 bg-crimson/15' : 'border-white/10 bg-white/[0.03]'}`}>
              <span className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-black ${won ? 'bg-volt text-night' : now ? 'bg-gold text-night' : lost ? 'bg-crimson text-white' : 'bg-white/10 text-faint'}`}>
                {won ? <Check size={12} strokeWidth={3.5} /> : !now && !lost ? <Lock size={10} strokeWidth={3} /> : i + 1}
              </span>
              <span className={`truncate text-[10px] font-extrabold uppercase tracking-wider pc:inline pc:text-[11px] ${now ? '' : 'hidden'} ${won ? 'text-volt' : now ? 'text-gold' : lost ? 'text-crimson' : 'text-faint'}`}>{t(STEP[r])}</span>
              {now && <motion.span aria-hidden className="absolute inset-0 rounded-xl border border-gold" animate={{ opacity: [0.9, 0, 0.9] }} transition={{ duration: 2, repeat: Infinity }} />}
            </span>
            <span aria-hidden className={`h-0.5 w-2 shrink-0 pc:w-3 ${won ? 'bg-volt' : 'bg-white/15'}`} />
          </li>
        );
      })}
      <li aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full border ${wins >= ROUNDS.length ? 'border-gold bg-gold text-night shadow-[0_0_20px_-4px_#f5b73b]' : 'border-gold/40 bg-gold/10 text-gold'}`}>
        <Trophy size={18} strokeWidth={2} />
      </li>
    </ol>
  );
}

interface Corner {
  label: string;
  /** Lo que pesa en el campo: valoración más el plus de química */
  power: number;
  rating: number;
  chemistry: number;
  star?: { card: GamePlayer; rating: number };
}

/** El cara a cara antes del partido, como en la pantalla de carga del FUT: las dos estrellas, su fuerza y su química */
function Matchup({ mine, theirs }: { mine: Corner; theirs: Corner }) {
  const fav = mine.power === theirs.power ? undefined : mine.power > theirs.power;
  const side = (c: Corner, me: boolean) => (
    <div className={`relative flex min-w-0 flex-1 flex-col items-center ${me ? '' : ''}`}>
      <p className={`w-full truncate text-center text-[10px] font-extrabold uppercase tracking-widest ${me ? 'text-volt' : 'text-crimson'}`}>{c.label}</p>
      {c.star && (
        <motion.div initial={{ x: me ? -40 : 40, opacity: 0, rotate: me ? -8 : 8 }} animate={{ x: 0, opacity: 1, rotate: me ? -3 : 3 }} transition={{ ...spring, delay: me ? 0.05 : 0.15 }} className="mt-2 w-[5.5rem] drop-shadow-[0_10px_18px_rgb(0_0_0/0.7)] pc:w-28">
          <DraftCard player={c.star.card} rating={c.star.rating} />
        </motion.div>
      )}
      <p className={`display mt-2 text-5xl leading-none tabular-nums pc:text-6xl ${me ? 'text-volt' : 'text-crimson'}`}>{c.power}</p>
      {fav !== undefined && <span className={`mt-1 rounded-full ${fav === me ? '' : 'invisible'}`}><span className="block rounded-full bg-gold px-2 text-[9px] font-black uppercase leading-4 tracking-widest text-night">{t('Favorito')}</span></span>}
      <div className="mt-2 w-full max-w-[9rem] space-y-1">
        <p className="flex items-center justify-between text-[10px] font-bold text-muted"><span>{t('Valoración')}</span><b className="display text-sm text-ink">{c.rating}</b></p>
        <p className="flex items-center justify-between text-[10px] font-bold text-muted"><span className="flex items-center gap-1"><Link2 size={11} />{t('Química')}</span><b className="display text-sm text-ink">{c.chemistry}</b></p>
        <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-white/10">
          <motion.span className={`block h-full ${me ? 'bg-volt' : 'bg-crimson'}`} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (c.chemistry / MAX_CHEMISTRY) * 100)}%` }} transition={{ duration: 0.8, delay: 0.3 }} />
        </span>
      </div>
    </div>
  );
  return (
    <div className="relative mt-4 overflow-hidden rounded-3xl border border-white/10 bg-[linear-gradient(115deg,rgb(0_230_118/0.16),#0b111c_46%,#0b111c_54%,rgb(255_59_92/0.16))] px-3 pb-4 pt-3">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 rotate-[12deg] bg-gradient-to-b from-transparent via-white/25 to-transparent" />
      <div className="relative flex items-start gap-2">
        {side(mine, true)}
        <motion.p initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: 0.3 }} className="display mt-16 shrink-0 text-3xl italic text-white/80 [text-shadow:0_0_20px_rgb(255_255_255/0.35)] pc:mt-20 pc:text-4xl">VS</motion.p>
        {side(theirs, false)}
      </div>
    </div>
  );
}

const PRIZE_PACK: Record<Prize, { name: string; foil: [string, string]; count: number }> = {
  champion: { name: m('Sobre de campeón'), foil: ['#f5b73b', '#7a4f0a'], count: 4 },
  runner: { name: RUNNER.name, foil: RUNNER.foil, count: RUNNER.cards },
  semi: { name: SEMI.name, foil: SEMI.foil, count: SEMI.cards },
};

/** Lo ganado en el partido, en grande: las monedas suben de cero y, si hay sobre de premio, se ve el sobre */
function RewardBurst({ coins, prize }: { coins: number; prize?: Prize }) {
  const opener = usePrizeOpener();
  /** El premio ya abierto desde aquí: el sobre se queda, pero ya no invita a tocarlo */
  const [used, setUsed] = useState(false);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const run = animate(0, paid(coins), { duration: 1.1, ease: 'easeOut', onUpdate: (v) => setShown(Math.round(v)) });
    play('sparkle');
    return () => run.stop();
  }, [coins]);
  const pack = prize && PRIZE_PACK[prize];
  return (
    <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="relative mt-3 overflow-hidden rounded-3xl border-2 border-gold bg-[radial-gradient(70%_90%_at_50%_0%,rgb(245_183_59/0.35),#0b0f19_75%)] p-4 text-center shadow-[0_0_40px_-12px_#f5b73b]">
      <motion.span aria-hidden className="pointer-events-none absolute left-1/2 top-[-60%] size-[220%] -translate-x-1/2 bg-[repeating-conic-gradient(from_0deg,rgb(245_183_59/0.14)_0_8deg,transparent_8deg_20deg)]" animate={{ rotate: 360 }} transition={{ duration: 30, repeat: Infinity, ease: 'linear' }} />
      <p className="relative text-[11px] font-extrabold uppercase tracking-[0.3em] text-gold">{t('Recompensa')}</p>
      <p className="display relative mt-2 flex items-center justify-center gap-2 text-5xl leading-none text-gold tabular-nums pc:text-6xl"><IconCoin className="size-[44px] shrink-0" />+{fmtCoins(shown)}</p>
      <p className="relative mt-1 text-sm font-bold">{t('monedas')}</p>
      {pack && (
        <>
          {/* El sobre del premio, en grande: se toca y se abre ahí mismo */}
          <motion.button
            type="button"
            disabled={!opener.ready || used}
            onClick={() => { setUsed(true); opener.open(prize!); }}
            aria-label={t('Abrir sobre')}
            initial={{ rotate: -14, y: 40, opacity: 0, scale: 0.6 }}
            animate={used ? { rotate: 0, y: 0, opacity: 0.45, scale: 0.9 } : { rotate: [-4, 4, -4], y: [0, -8, 0], opacity: 1, scale: 1 }}
            transition={used ? spring : { rotate: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }, y: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }, default: { ...spring, delay: 0.5 } }}
            whileTap={{ scale: 0.92 }}
            className="relative mx-auto mt-4 block w-36 drop-shadow-[0_0_28px_rgb(245_183_59/0.7)] disabled:cursor-default pc:w-44"
          >
            <PackArt foil={pack.foil} name={t(pack.name)} count={pack.count} />
          </motion.button>
          <p className="relative mt-3 text-sm font-bold text-gold">{t(pack.name)}</p>
          {!used && <p className="display relative mt-1 animate-pulse text-xl uppercase italic text-white motion-reduce:animate-none">{opener.ready ? t('¡Toca el sobre para abrirlo!') : t('Preparando el sobre…')}</p>}
        </>
      )}
      {opener.view}
    </motion.div>
  );
}

/** Dónde forma cada uno de los once, en tanto por ciento: x hacia la portería rival, y de banda a banda */
const SHAPE_XY: [number, number][] = [[5, 50], [22, 15], [19, 38], [19, 62], [22, 85], [36, 30], [33, 50], [36, 70], [52, 18], [55, 50], [52, 82]];

/**
 * El partido como en la tele: el campo en perspectiva, los dos equipos moviéndose como un bloque detrás
 * del balón y la jugada que se enciende en el área. Tú atacas hacia la derecha.
 */
function Pitch({ event, minute }: { event: MatchEvent<Starter> | undefined; minute: number }) {
  const fresh = !!event && minute - event.minute < 5;
  const side = event?.mine ? 1 : -1;
  const reach: Record<EventKind, [number, number]> = { goal: [47, 0], save: [43, 4], post: [46, -17], miss: [48, -30], yellow: [0, 0] };
  const drift = Math.sin(minute / 3.1) * 24;
  const bx = fresh ? 50 + reach[event.kind][0] * side : 50 + drift;
  const by = fresh ? 50 + reach[event.kind][1] : 50 + Math.cos(minute / 2.3) * 28;
  // Los equipos siguen al balón: suben y bajan juntos, y se cierran hacia su lado
  const shift = (bx - 50) * 0.55;
  const lean = (by - 50) * 0.22;
  const team = (mine: boolean) =>
    SHAPE_XY.map(([x, y], i) => {
      const sway = Math.sin(minute / 2 + i * 1.7) * 1.6;
      const px = mine ? x + shift + 4 : 100 - x + shift - 4;
      return { i, x: Math.max(2, Math.min(98, px + sway)), y: Math.max(6, Math.min(94, y + lean + Math.cos(minute / 2.4 + i) * 2)) };
    });
  return (
    <div aria-hidden className="relative overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(90%_60%_at_50%_0%,#1d4a35,#05080d_75%)]" style={{ aspectRatio: '16 / 8' }}>
      {/* La grada a oscuras y los focos */}
      <span className="absolute inset-x-0 top-0 h-[22%] bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.05)_0_2px,transparent_2px_7px)] opacity-70" />
      <span className="absolute inset-x-0 top-0 h-1/2 bg-[radial-gradient(30%_70%_at_20%_0%,rgb(220_240_255/0.2),transparent),radial-gradient(30%_70%_at_80%_0%,rgb(220_240_255/0.2),transparent)]" />
      <div className="absolute inset-x-[9%] bottom-[4%] top-[4%] origin-bottom [transform:perspective(900px)_rotateX(26deg)]">
        <div className="absolute inset-0 overflow-hidden rounded-md shadow-[0_0_40px_rgb(0_0_0/0.8)]" style={{ background: 'radial-gradient(120% 90% at 50% 50%, transparent 55%, rgb(0 0 0 / 0.35)), repeating-linear-gradient(0deg, rgb(255 255 255 / 0.035) 0 12.5%, transparent 12.5% 25%), repeating-linear-gradient(90deg, #17703f 0 8.33%, #1c8049 8.33% 16.66%)' }}>
          <span className="absolute inset-[3%] border-2 border-white/60" />
          <span className="absolute inset-y-[3%] left-1/2 w-0.5 -translate-x-1/2 bg-white/60" />
          <span className="absolute left-1/2 top-1/2 aspect-square h-[30%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/60" />
          {[0, 1].map((i) => (
            <span key={i} className={`absolute top-1/2 h-[56%] w-[14%] -translate-y-1/2 border-2 border-white/60 ${i ? 'right-[3%] border-r-0' : 'left-[3%] border-l-0'}`} />
          ))}
          {/* Las porterías, con su red */}
          {[0, 1].map((i) => (
            <span key={`net-${i}`} className={`absolute inset-y-[42%] w-[2.6%] border-2 border-white/80 bg-[repeating-linear-gradient(0deg,rgb(255_255_255/0.35)_0_1px,transparent_1px_4px),repeating-linear-gradient(90deg,rgb(255_255_255/0.35)_0_1px,transparent_1px_4px)] ${i ? 'right-[0.4%] border-l-0' : 'left-[0.4%] border-r-0'}`} />
          ))}
          {/* La portería que recibe el gol se enciende */}
          {fresh && event.kind === 'goal' && (
            <motion.span key={event.minute} className={`absolute inset-y-[38%] w-[3%] ${side > 0 ? 'right-0 bg-volt' : 'left-0 bg-crimson'}`} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.3, 1, 0] }} transition={{ duration: 1.4 }} />
          )}
          {([true, false] as const).map((mine) =>
            team(mine).map((p) => (
              <motion.span
                key={`${mine}-${p.i}`}
                className={`absolute w-[2.4%] min-w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] shadow-[0_3px_3px_rgb(0_0_0/0.55)] ${mine ? 'border-white/90' : 'border-black/50'} ${p.i === 0 ? 'bg-gold' : mine ? 'bg-volt' : 'bg-crimson'}`}
                style={{ aspectRatio: '1' }}
                animate={{ left: `${p.x}%`, top: `${p.y}%` }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            )),
          )}
          {/* Quién la lleva, rotulado sobre el balón */}
          {fresh && event.kind !== 'yellow' && (
            <motion.span key={`tag-${event.minute}-${event.player.id}`} className={`display absolute z-10 -translate-x-1/2 -translate-y-[170%] whitespace-nowrap rounded px-1 text-[9px] uppercase leading-[13px] shadow pc:text-[11px] pc:leading-4 ${event.mine ? 'bg-volt text-night' : 'bg-crimson text-white'}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, left: `${Math.max(9, Math.min(91, bx))}%`, top: `${Math.max(14, by)}%` }} transition={{ duration: 0.25 }}>
              {who(event.player)}
            </motion.span>
          )}
          <motion.span className="absolute w-[1.5%] min-w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_10px_#fff]" style={{ aspectRatio: '1' }} animate={{ left: `${bx}%`, top: `${by}%` }} transition={{ duration: fresh ? 0.25 : 0.55, ease: 'easeOut' }} />
        </div>
      </div>
    </div>
  );
}

/** Las cifras del partido mientras se juega: posesión, tiros y a puerta, a cada lado */
function LiveStats({ story, happened, minute }: { story: Story<Starter>; happened: MatchEvent<Starter>[]; minute: number }) {
  const count = (mine: boolean, ...kinds: EventKind[]) => happened.filter((e) => e.mine === mine && kinds.includes(e.kind)).length;
  // La posesión baila al principio y se asienta en la del final
  const settle = Math.round(story.stats.possession[0] + Math.sin(minute / 4) * 7 * (1 - minute / 90));
  const own = Math.max(25, Math.min(75, settle));
  const rows: [string, number, number, string][] = [
    [t('Posesión'), own, 100 - own, '%'],
    [t('Tiros'), count(true, 'goal', 'save', 'post', 'miss'), count(false, 'goal', 'save', 'post', 'miss'), ''],
    [t('A puerta'), count(true, 'goal', 'save'), count(false, 'goal', 'save'), ''],
  ];
  return (
    <dl className="mt-2 grid grid-cols-3 gap-1.5">
      {rows.map(([label, a, b, unit]) => (
        <div key={label} className="rounded-lg bg-white/[0.04] px-2 py-1">
          <dt className="text-center text-[9px] font-extrabold uppercase tracking-wider text-muted pc:text-[10px]">{label}</dt>
          <div className="flex items-baseline justify-between gap-1">
            <dd className="display text-sm tabular-nums text-volt pc:text-base">{a}{unit}</dd>
            <dd className="display text-sm tabular-nums text-crimson pc:text-base">{b}{unit}</dd>
          </div>
          <div aria-hidden className="mt-0.5 flex h-1 overflow-hidden rounded-full bg-crimson/80">
            <motion.span className="block h-full bg-volt" animate={{ width: `${(a / Math.max(1, a + b)) * 100}%` }} transition={{ duration: 0.4 }} />
          </div>
        </div>
      ))}
    </dl>
  );
}

const PUSH: Record<EventKind, number> = { goal: 3.2, post: 2.2, save: 2, miss: 1.4, yellow: 0 };
/** Tramos de cinco minutos */
const STRETCHES = 18;

/**
 * El dominio del partido, como en el EA FC: cada tramo de cinco minutos sube en verde si apretaste tú
 * y baja en rojo si apretó el rival. Las ocasiones mandan; la posesión da el fondo.
 */
function Momentum({ events, minute, lean }: { events: MatchEvent<Starter>[]; minute: number; lean: number }) {
  const bars = Array.from({ length: STRETCHES }, (_, i) => {
    const from = i * 5;
    if (from >= minute) return undefined;
    let push = ((lean - 50) / 50) * 1.2;
    for (const e of events) if (e.minute > from && e.minute <= from + 5) push += (e.mine ? 1 : -1) * PUSH[e.kind];
    // Un vaivén fijo para cada tramo, para que no salga plano
    const wave = Math.sin(i * 12.9898 + events.length * 78.233) * 43758.5453;
    push += (wave - Math.floor(wave) - 0.5) * 1.8;
    return Math.max(-1, Math.min(1, push / 4)) * Math.min(1, (minute - from) / 5);
  });
  return (
    <div aria-hidden className="mt-2 rounded-xl bg-white/[0.04] px-2 pb-1.5 pt-1">
      <p className="flex justify-between text-[9px] font-extrabold uppercase tracking-widest text-muted">
        <span>{t('Dominio')}</span>
        <span className="tabular-nums">{minute}&apos;</span>
      </p>
      <div className="relative mt-1 flex h-12 gap-[2px]">
        <span className="absolute inset-x-0 top-1/2 h-px bg-white/20" />
        <span className="absolute inset-y-0 left-1/2 w-px bg-white/15" />
        {bars.map((v, i) => (
          <span key={i} className="relative flex-1">
            {v !== undefined && (
              <motion.span
                className={`absolute inset-x-0 rounded-[2px] ${v >= 0 ? 'bottom-1/2 bg-gradient-to-t from-volt/50 to-volt' : 'top-1/2 bg-gradient-to-b from-crimson/50 to-crimson'}`}
                animate={{ height: `${Math.max(4, Math.abs(v) * 50)}%` }}
                transition={{ duration: 0.3 }}
              />
            )}
          </span>
        ))}
      </div>
    </div>
  );
}

/** La jugada del momento, rotulada sobre el campo como en la tele */
function Ticker({ event: e }: { event: MatchEvent<Starter> }) {
  return (
    <motion.div key={`${e.minute}-${e.kind}-${e.player.id}`} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={spring} className={`absolute bottom-2 left-2 flex max-w-[85%] items-center gap-2 rounded-lg border-l-4 bg-[#05080d]/85 py-1 pl-2 pr-3 backdrop-blur ${e.mine ? 'border-volt' : 'border-crimson'}`}>
      <span aria-hidden>{MARK[e.kind]}</span>
      <span className="min-w-0 truncate text-xs font-bold">{describe(e)}</span>
    </motion.div>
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
