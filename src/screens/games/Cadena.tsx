/* La cadena: enlaza jugadores que comparten club o país antes de que se acabe el tiempo. */
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { Flag, PlayerCrest, PlayerPortrait, TeamCrest } from '../../components/club';
import { Hud, ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { teamById } from '../../data/teams';
import type { GamePlayer } from '../../data/pools';
import { t } from '../../i18n';
import { castFrom, fresh, markSeen, useBest, useRarity, useRewards, type useGamePlayers } from '../../lib/arcade';
import { spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { linkOf, linkPoints } from '../../logic/modes';
import { specialOf } from '../../logic/special';

/** El club que une dos eslabones; si hay una leyenda o un ídolo de por medio, por sus siglas. */
function Link({ from, to }: { from: GamePlayer; to: GamePlayer }) {
  const club = from.team === to.team ? to.team : (to.clubs ?? [to.team]).find((c) => (from.clubs ?? [from.team]).includes(c)) ?? to.team;
  return specialOf(from) || specialOf(to) ? <b className="text-[9px] uppercase">{teamById(club).code}</b> : <TeamCrest team={club} size={24} />;
}

export function Cadena({ go }: ScreenProps) {
  return (
    <GameShell title={t('La cadena')} kicker={t('Mismo club o mismo país')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const SECONDS = 90;

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const pool = castFrom(data).filter((p) => p.nation);
  const rarity = useRarity(data.all);
  const start = () => {
    // Se empieza por alguien con muchos compañeros de país: con un griego solo habría un enlace
    const nations = new Map<string, number>();
    for (const p of pool) nations.set(p.nation!, (nations.get(p.nation!) ?? 0) + 1);
    const known = pool.filter((p) => (rarity.get(p.id) ?? 1) < 0.3 && (nations.get(p.nation!) ?? 0) >= 40);
    const p = fresh(known.length >= 10 ? known : pool, 12)[0];
    if (p) markSeen([p.id]);
    return p ? [p] : [];
  };
  const [chain, setChain] = useState<GamePlayer[]>(start);
  const [kinds, setKinds] = useState<('club' | 'nation')[]>([]);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const [, offerBest] = useBest('cadena');
  const { award } = useRewards();
  const art = useArt();
  const strip = useRef<HTMLUListElement>(null);
  const over = running && left <= 0;

  useEffect(() => {
    if (!running || left <= 0) return;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [running, left]);

  useEffect(() => {
    if (!over) return;
    offerBest(chain.length - 1);
    award(Math.round(score / 3));
  }, [over]);

  useEffect(() => {
    strip.current?.scrollTo({ left: strip.current.scrollWidth, behavior: 'smooth' });
  }, [chain.length]);

  if (!chain.length) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const last = chain.at(-1)!;
  const pick = (p: GamePlayer) => {
    if (over) return;
    if (chain.some((c) => c.id === p.id)) return setMessage(t('{name} ya está en la cadena.', { name: p.name }));
    const kind = linkOf(last, p);
    if (!kind) {
      fail();
      setLeft((s) => Math.max(0, s - 5));
      return setMessage(t('{name} no comparte club ni país con {other}. −5 s', { name: p.name, other: last.name }));
    }
    setMessage('');
    setChain([...chain, p]);
    setKinds([...kinds, kind]);
    setScore(score + linkPoints(kind, chain.length));
    celebrate(kind === 'club' ? 'goal' : 'correct');
  };
  const again = () => {
    setChain(start());
    setKinds([]);
    setScore(0);
    setLeft(SECONDS);
    setRunning(false);
    setMessage('');
  };
  const links = chain.length - 1;

  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Tiempo'), value: left, tone: left <= 15 ? 'crimson' : 'muted' }, { label: t('Eslabones'), value: links, tone: 'volt' }, { label: t('Puntos'), value: score, tone: 'gold' }]} />
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <motion.div className="h-full rounded-full bg-gradient-to-r from-volt to-gold" animate={{ width: `${(left / SECONDS) * 100}%` }} transition={{ duration: 0.9, ease: 'linear' }} />
      </div>

      {/* El último eslabón, en grande: con él hay que enlazar */}
      {!over && (
        <motion.div
          key={last.id}
          initial={{ scale: 0.6, opacity: 0, rotateY: 90 }}
          animate={{ scale: 1, opacity: 1, rotateY: 0 }}
          transition={spring}
          className="card relative flex items-center gap-3 !p-3"
          style={{ backgroundImage: `linear-gradient(110deg, ${teamById(last.team).colors[0]}88, #0b0f19 70%)` }}
        >
          <PlayerPortrait player={art(last)} size={104} bare />
          <span className="min-w-0 flex-1">
            <span className="display block text-balance text-3xl uppercase italic leading-none [overflow-wrap:anywhere]">{last.name}</span>
            <span className="mt-2 flex items-center gap-2">
              <PlayerCrest player={last} size={34} />
              {last.nation && <Flag nation={countryEs(last.nation)} size={34} />}
            </span>
            <span className="mt-1 block text-[11px] font-bold text-muted">{teamById(last.team).name}</span>
          </span>
        </motion.div>
      )}

      <ul ref={strip} className={`no-scrollbar -mx-1 items-center gap-1 overflow-x-auto px-1 py-2 ${chain.length > 1 ? 'flex' : 'hidden'}`}>
        {chain.map((p, i) => (
          <li key={p.id} className="flex shrink-0 items-center gap-1">
            {i > 0 && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} className="grid size-9 place-items-center rounded-full border border-white/15 bg-surface">
                {kinds[i - 1] === 'club' ? <Link from={chain[i - 1]} to={p} /> : <Flag nation={countryEs(p.nation ?? '')} size={22} />}
              </motion.span>
            )}
            <motion.span initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className={`card flex w-20 flex-col items-center p-1.5 ${i === chain.length - 1 ? '!border-volt' : ''}`}>
              <PlayerPortrait player={art(p)} size={46} bare />
              <span className="display w-full truncate text-center text-[11px] uppercase">{p.name.split(' ').slice(-1)[0]}</span>
            </motion.span>
          </li>
        ))}
      </ul>

      {!running ? (
        <Button className="w-full !py-3" onClick={() => setRunning(true)}>{t('Empezar: {n} segundos', { n: SECONDS })}</Button>
      ) : over ? (
        <ResultCard
          title={t('{n} eslabones', { n: links })}
          good={links >= 6}
          stars={links >= 12 ? 3 : links >= 7 ? 2 : links >= 3 ? 1 : 0}
          coins={Math.round(score / 3)}
          share={`${t('La cadena')}: ${links} ${t('eslabones')} · ${score} ${t('puntos')}`}
          again={again}
        />
      ) : (
        <>
          <p className="text-sm">{t('Un jugador que comparta club o país con {name}:', { name: last.name })}</p>
          <PlayerSearch players={pool} onPick={pick} hideClub />
          {message && <p role="status" className="text-sm font-bold text-crimson">{message}</p>}
        </>
      )}
    </div>
  );
}
