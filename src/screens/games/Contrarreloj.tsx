/* Contrarreloj: un minuto para responder todo lo que puedas; encadenar multiplica. */
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import { Flame, Timer, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Flag, PlayerPortrait, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Button, CountUp, ICON } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { famous, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { shuffle, spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, confetti, vibrate } from '../../lib/fx';
import { multiplier, question, RUSH_SECONDS, type Question } from '../../logic/arena';
import { countryName } from '../../i18n/countries';
import { t } from '../../i18n';

export function Contrarreloj({ go }: ScreenProps) {
  return (
    <GameShell title={t('Contrarreloj')} kicker={t('Un minuto a tope')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [deck, setDeck] = useState<Question[]>([]);
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'play' | 'over'>('ready');
  const [left, setLeft] = useState(RUSH_SECONDS);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [hits, setHits] = useState(0);
  const [picked, setPicked] = useState<string>();
  const [best, offerBest] = useBest('contrarreloj');
  const record = useRef(best);
  const { award } = useRewards();
  const art = useArt();
  const shake = useAnimationControls();
  const current = deck[at];

  const start = () => {
    const pool = famous(data.faces, 500).filter((p) => p.nation);
    const questions = shuffle(fresh(pool, 150)).flatMap((p) => question(p, pool, Math.random) ?? []);
    record.current = best;
    setDeck(questions);
    setAt(0);
    setScore(0);
    setStreak(0);
    setHits(0);
    setPicked(undefined);
    setLeft(RUSH_SECONDS);
    setPhase('play');
    play('whistle');
  };

  useEffect(() => {
    if (phase !== 'play') return;
    const timer = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'play' || (left > 0 && at < deck.length)) return;
    setPhase('over');
    offerBest(score);
    award(Math.min(150, hits * 5));
    if (score > record.current) confetti();
    play('whistle');
  }, [left, at, phase]);

  useEffect(() => {
    if (current) markSeen([current.player.id]);
  }, [current]);

  const answer = (option: string) => {
    if (picked || phase !== 'play' || !current) return;
    setPicked(option);
    const good = option === current.answer;
    if (good) {
      const gain = 100 * multiplier(streak);
      setScore((n) => n + gain);
      setStreak(streak + 1);
      setHits(hits + 1);
      // Cada cinco seguidas, tres segundos de regalo
      if ((streak + 1) % 5 === 0) {
        setLeft((n) => n + 3);
        celebrate('goal');
      } else play('correct');
    } else {
      setStreak(0);
      setLeft((n) => Math.max(0, n - 4));
      play('wrong');
      vibrate([60, 40, 60]);
      void shake.start({ x: [0, -12, 12, -8, 8, 0], transition: { duration: 0.35 } });
    }
    setTimeout(() => {
      setPicked(undefined);
      setAt((n) => n + 1);
    }, good ? 280 : 750);
  };

  if (data.faces.length < 40) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  if (phase === 'ready') {
    return (
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="card p-6 text-center">
        <motion.span animate={{ rotate: [0, -12, 12, 0] }} transition={{ repeat: Infinity, duration: 1.6 }} className="mx-auto block w-fit text-gold">
          <Zap size={64} className="fill-current" />
        </motion.span>
        <p className="mt-3 text-sm text-muted">{t('Club o país: responde todo lo que puedas en 60 segundos. Encadenar multiplica los puntos y fallar quita tiempo.')}</p>
        {best > 0 && <p className="mt-2 font-extrabold text-gold">{t('Récord')}: {best}</p>}
        <Button className="mt-4 w-full" onClick={start}>{t('¡Empezar!')}</Button>
      </motion.div>
    );
  }

  if (phase === 'over') {
    return (
      <ResultCard
        title={score > record.current ? t('¡Nuevo récord!') : t('Tiempo')}
        good={hits >= 10}
        stars={hits >= 25 ? 3 : hits >= 15 ? 2 : hits >= 6 ? 1 : 0}
        coins={Math.min(150, hits * 5)}
        share={`${t('Contrarreloj')}: ${score} ⚡ (${hits})`}
        again={start}
      >
        <p className="display text-7xl text-gold"><CountUp value={score} /></p>
        <p className="text-sm text-muted">{t('{n} aciertos', { n: hits })}</p>
      </ResultCard>
    );
  }

  if (!current) return null;
  const mult = multiplier(streak);
  const label = (value: string) => (current.kind === 'nation' ? countryName(countryEs(value)) : teamById(value).name);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className={`display flex items-center gap-1.5 text-4xl ${left <= 10 ? 'text-crimson' : 'text-volt'}`}>
          <Timer {...ICON} size={24} />
          <motion.span key={left} initial={left <= 10 ? { scale: 1.5 } : false} animate={{ scale: 1 }}>{left}</motion.span>
        </span>
        <motion.span key={mult} initial={{ scale: 1.8 }} animate={{ scale: 1 }} transition={spring} className={`display flex items-center gap-1 rounded-full px-3 py-1 text-xl ${mult > 1 ? 'bg-gold text-night' : 'bg-white/[0.06] text-muted'}`}>
          <Flame size={18} className={mult > 1 ? 'fill-current' : ''} /> ×{mult}
        </motion.span>
        <span className="display text-4xl text-gold"><CountUp value={score} /></span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <motion.div className={`h-full ${left <= 10 ? 'bg-crimson' : 'bg-volt'}`} animate={{ width: `${Math.min(100, (left / RUSH_SECONDS) * 100)}%` }} transition={{ ease: 'linear', duration: 0.9 }} />
      </div>
      <motion.div animate={shake}>
        <AnimatePresence mode="popLayout">
          <motion.div key={current.player.id} initial={{ x: 60, opacity: 0, rotate: 3 }} animate={{ x: 0, opacity: 1, rotate: 0 }} exit={{ x: -60, opacity: 0, rotate: -3 }} transition={spring} className="card flex flex-col items-center gap-1 p-4">
            {/* En la pregunta de club la foto delataría la camiseta */}
            {current.kind === 'nation' ? (
              <PlayerPortrait player={art(current.player as GamePlayer)} size={130} bare faceOnly />
            ) : (
              <span className="display grid size-[130px] place-items-center rounded-full bg-white/[0.06] text-6xl text-muted">?</span>
            )}
            <p className="display text-center text-3xl uppercase">{(current.player as GamePlayer).name}</p>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-volt">{current.kind === 'nation' ? t('¿De qué país es?') : t('¿Dónde juega?')}</p>
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <div className="grid grid-cols-2 gap-2">
        {current.options.map((option) => {
          const tone = !picked ? 'border-white/10 bg-white/[0.05]' : option === current.answer ? 'border-volt bg-volt/25' : option === picked ? 'border-crimson bg-crimson/25' : 'border-white/10 opacity-40';
          return (
            <motion.button key={`${at}-${option}`} type="button" whileTap={{ scale: 0.94 }} animate={picked && option === current.answer ? { scale: [1, 1.07, 1] } : { scale: 1 }} onClick={() => answer(option)} className={`flex min-h-16 min-w-0 items-center gap-2 rounded-2xl border p-2 text-left ${tone}`}>
              {current.kind === 'nation' ? <Flag nation={countryEs(option)} size={34} /> : <TeamCrest team={option} size={34} />}
              <span className="min-w-0 flex-1 text-sm font-extrabold leading-tight [overflow-wrap:anywhere]">{label(option)}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
