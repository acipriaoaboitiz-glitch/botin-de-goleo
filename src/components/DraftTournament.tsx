/*
 * El torneo del draft: con el plantel montado, tres rondas seguidas (cuartos, semifinal y final).
 * Cada partido se simula con el nivel de los dos onces y se ve correr el reloj; si ganas la final, te llevas la copa.
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { GamePlayer } from '../data/pools';
import { m, t } from '../i18n';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { celebrate } from '../lib/fx';
import { chemistryBoost } from '../logic/chemistry';
import { goalMinutes, playMatch, ROUNDS, ROUND_COINS, CONSOLATION, type Round, type Score } from '../logic/tournament';
import { DraftCard } from './DraftCard';
import { ResultCard } from './gamekit';
import { Button } from './ui';

export interface Rival {
  name: string;
  level: number;
  chemistry: number;
  /** Su mejor jugador y su nivel, para ponerle cara */
  star: GamePlayer;
  starRating: number;
}

const ROUND_NAME: Record<Round, string> = {
  quarter: m('Cuartos de final'),
  semi: m('Semifinal'),
  final: m('La gran final'),
};

interface Played {
  round: Round;
  rival: Rival;
  score: Score;
  mineAt: number[];
  theirsAt: number[];
}

export function DraftTournament({ mine, chemistry, shape, rivals, wins, out, cups, onResult, onAgain }: {
  mine: number;
  chemistry: number;
  shape: string;
  rivals: Rival[];
  /** Rondas ganadas hasta ahora */
  wins: number;
  /** Ya has caído */
  out: boolean;
  /** Copas que llevas ganadas */
  cups: number;
  onResult: (round: Round, won: boolean) => void;
  onAgain: () => void;
}) {
  const still = useReducedMotion();
  const [match, setMatch] = useState<Played>();
  const [minute, setMinute] = useState(0);
  /** 'ready' antes de jugar; 'playing' con el reloj corriendo; 'played' con el marcador final */
  const [phase, setPhase] = useState<'ready' | 'playing' | 'played'>('ready');
  const reported = useRef(false);

  const round = ROUNDS[Math.min(wins, ROUNDS.length - 1)];
  const rival = rivals[Math.min(wins, rivals.length - 1)];

  // En el campo, la química se nota como nivel de más
  const strength = mine + chemistryBoost(chemistry);
  const theirs = rival ? rival.level + chemistryBoost(rival.chemistry) : 0;

  const kickOff = () => {
    if (!rival || phase === 'playing') return;
    const score = playMatch(strength, theirs);
    setMatch({ round, rival, score, mineAt: goalMinutes(score.mine), theirsAt: goalMinutes(score.theirs) });
    setMinute(0);
    reported.current = false;
    setPhase('playing');
    play('whistle');
  };

  // El reloj corre de tres en tres minutos
  useEffect(() => {
    if (phase !== 'playing') return;
    if (still) {
      setMinute(90);
      return;
    }
    const timer = setInterval(() => setMinute((n) => Math.min(90, n + 3)), 110);
    return () => clearInterval(timer);
  }, [phase, still]);

  const shown = match ? { mine: match.mineAt.filter((x) => x <= minute).length, theirs: match.theirsAt.filter((x) => x <= minute).length } : { mine: 0, theirs: 0 };

  // Cada gol que cae suena un poco
  const before = useRef(shown);
  useEffect(() => {
    if (shown.mine > before.current.mine) play('goal');
    else if (shown.theirs > before.current.theirs) play('card');
    before.current = shown;
  }, [shown.mine, shown.theirs]);

  // Al llegar al 90 se cuenta el resultado, una sola vez
  useEffect(() => {
    if (phase !== 'playing' || minute < 90 || !match || reported.current) return;
    reported.current = true;
    const timer = setTimeout(() => {
      setPhase('played');
      play('whistle');
      onResult(match.round, match.score.won);
      if (match.score.won) celebrate('goal', match.round === 'final');
    }, 600);
    return () => clearTimeout(timer);
  }, [phase, minute, match]);

  const live = phase !== 'ready' && match;
  const champion = phase === 'played' && !!match?.score.won && match.round === 'final';
  const fell = phase === 'played' && !!match && !match.score.won;

  return (
    <section className="card relative overflow-hidden p-4">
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

      {!out && wins < ROUNDS.length && phase !== 'played' && rival && (
        <>
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div className="text-center">
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Tu once')} {shape}</p>
              <p className="display text-5xl leading-none text-volt">{strength}</p>
              <p className="mt-1 text-[10px] font-bold text-muted">{t('Media {rating} · Química {chem}', { rating: mine, chem: chemistry })}</p>
            </div>
            <div className="text-center">
              {live ? (
                <>
                  <p className="display text-5xl leading-none tabular-nums">{shown.mine}<span className="text-faint"> - </span>{shown.theirs}</p>
                  <p className="display mt-1 text-lg tabular-nums text-gold">{minute}&apos;</p>
                </>
              ) : (
                <p className="display text-3xl text-faint">VS</p>
              )}
            </div>
            <div className="text-center">
              <p className="truncate text-[10px] font-extrabold uppercase tracking-widest text-muted">{rival.name}</p>
              <p className="display text-5xl leading-none text-crimson">{theirs}</p>
              <p className="mt-1 text-[10px] font-bold text-muted">{t('Media {rating} · Química {chem}', { rating: rival.level, chem: rival.chemistry })}</p>
              <div className="mx-auto mt-2 w-[4.5rem]">
                <DraftCard player={rival.star} rating={rival.starRating} />
              </div>
            </div>
          </div>

          {live ? (
            <ul className="mt-3 min-h-10 space-y-1 text-center text-xs font-bold">
              <AnimatePresence initial={false}>
                {[...match.mineAt.filter((x) => x <= minute).map((x) => ({ at: x, mine: true })), ...match.theirsAt.filter((x) => x <= minute).map((x) => ({ at: x, mine: false }))]
                  .sort((a, b) => a.at - b.at)
                  .map((g, i) => (
                    <motion.li key={`${g.at}-${g.mine}-${i}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={g.mine ? 'text-volt' : 'text-crimson'}>
                      ⚽ {g.at}&apos; {g.mine ? t('Tu once') : rival.name}
                    </motion.li>
                  ))}
              </AnimatePresence>
            </ul>
          ) : (
            <>
              <p className="mt-3 text-center text-xs text-muted">{t('Cuartos, semifinal y final. Si ganas la final, te llevas la copa.')}</p>
              <Button onClick={kickOff} className="mt-3 w-full">{t('Jugar partido')}</Button>
            </>
          )}
        </>
      )}

      {phase === 'played' && match && (
        <div className="mt-4 text-center">
          <p className="display text-6xl tabular-nums">{match.score.mine}<span className="text-faint"> - </span>{match.score.theirs}</p>
          {match.score.penalties && <p className="mt-1 text-xs font-extrabold uppercase tracking-widest text-gold">{match.score.won ? t('Ganas en los penaltis') : t('Pierdes en los penaltis')}</p>}
          <p className="mt-1 text-sm text-muted">{t('Tu nivel {mine} · rival {theirs}', { mine: strength, theirs: match.rival.level + chemistryBoost(match.rival.chemistry) })}</p>
          {match.score.won && match.round !== 'final' && (
            <>
              <p className="mt-2 text-sm font-bold text-gold">+{ROUND_COINS[match.round]} {t('monedas')}</p>
              <Button onClick={() => { setPhase('ready'); setMatch(undefined); }} className="mt-3 w-full">{t('Siguiente ronda')}</Button>
            </>
          )}
        </div>
      )}

      {(champion || fell) && match && (
        <div className="mt-4">
          {champion && (
            <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="mb-3 flex justify-center text-gold">
              <Trophy size={72} strokeWidth={1.5} aria-hidden />
            </motion.div>
          )}
          <ResultCard
            title={champion ? t('¡Campeón del torneo!') : t('Eliminado en {round}', { round: t(ROUND_NAME[match.round]) })}
            good={champion}
            stars={champion ? 3 : ROUNDS.indexOf(match.round)}
            coins={champion ? ROUND_COINS.final : CONSOLATION}
            share={`${t('Draft')} ${shape}: ${champion ? t('¡Campeón del torneo!') : t('Eliminado en {round}', { round: t(ROUND_NAME[match.round]) })}`}
            again={onAgain}
            againLabel={t('Nuevo draft')}
          />
        </div>
      )}
    </section>
  );
}
