/*
 * La tanda de penaltis de un partido del draft, jugada por ti: lanzan tus cinco mejores rematadores
 * deslizando el dedo y paras tú con tu portero. Es el mismo campo y los mismos letreros que el juego de Penaltis.
 */
import { motion } from 'framer-motion';
import { FastForward } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Nameplate, Verdict } from './pitch3d/hud';
import { Pitch3D, type Move } from './pitch3d/Pitch3D';
import { ScoreBug } from './SetPiece';
import { t } from '../i18n';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { celebrate, confetti, vibrate } from '../lib/fx';
import type { PenaltyResult, Zone } from '../logic/arcade';
import { PENALTY_STAGE, stop, strike, verdictOf } from '../logic/penaltyPlay';
import { ROUNDS, winner } from '../logic/shootout';
import type { Swipe } from '../logic/shot3d';
import type { Starter } from './DraftTournament';
import { Button, ICON } from './ui';

const ORDER: Record<string, number> = { DEL: 0, MED: 1, DEF: 2, POR: 3 };

/** Quién tira primero: los delanteros, luego los medios, y dentro de cada línea el de más media */
export const takersOf = (xi: Starter[]) => [...xi].filter((p) => p.position !== 'POR').sort((a, b) => (ORDER[a.position] ?? 2) - (ORDER[b.position] ?? 2) || b.rating - a.rating);
export const keeperOf = (xi: Starter[]) => xi.find((p) => p.position === 'POR') ?? [...xi].sort((a, b) => a.rating - b.rating)[0];

interface Shot {
  move: Move;
  result: PenaltyResult;
  mine: boolean;
}

/** Cada equipo con su uniforme, como en un partido: solo cambian el nombre y el dorsal */
const KITS = {
  mine: { colors: ['#1d4ed8', '#ffffff'] as [string, string], keeperShirt: '#facc15' },
  theirs: { colors: ['#dc2626', '#ffffff'] as [string, string], keeperShirt: '#16a34a' },
};

const scored = (list: PenaltyResult[]) => list.filter((r) => r === 'gol').length;

/** El dorsal en la tanda: el suyo si lo tiene; si no, el de su sitio en el once (el portero, el 1) */
const dorsal = (xi: Starter[], p: Starter) => p.card.number ?? (p.position === 'POR' ? 1 : [...xi].filter((q) => q.position !== 'POR').indexOf(p) + 2);

export function Shootout({ mine: own, theirs: rival, rivalName, onDone, onSkip }: {
  mine: Starter[];
  theirs: Starter[];
  rivalName: string;
  /** Acabada la tanda: si has ganado y cómo ha quedado [tú, rival] */
  onDone: (won: boolean, score: [number, number]) => void;
  /** Para quien no quiere tirarlos: se decide sola */
  onSkip: () => void;
}) {
  const [shot, setShot] = useState<Shot>();
  const [landed, setLanded] = useState(false);
  const [mine, setMine] = useState<PenaltyResult[]>([]);
  const [theirs, setTheirs] = useState<PenaltyResult[]>([]);
  const [history, setHistory] = useState<Zone[]>([]);
  const takers = takersOf(own);
  const shooters = takersOf(rival);
  const keeper = keeperOf(own);
  const goalie = keeperOf(rival);

  const champion = winner(mine, theirs);
  useEffect(() => play('whistle'), []);
  // El siguiente llega solo; al decidirse, un momento para verlo y se cuenta
  useEffect(() => {
    if (!landed) return;
    const timer = setTimeout(() => {
      if (champion) return onDone(champion === 'tu', [scored(mine), scored(theirs)]);
      setShot(undefined);
      setLanded(false);
    }, champion ? 1800 : 1100);
    return () => clearTimeout(timer);
  }, [landed, champion]);

  const kicking = shot ? shot.mine : mine.length === theirs.length;
  const taker = kicking ? takers[mine.length % takers.length] : shooters[theirs.length % shooters.length];
  const stopper = kicking ? goalie : keeper;

  const kick = (swipe: Swipe, width: number) => {
    if (shot || champion) return;
    const mineShot = strike({ swipe, width, rating: taker.rating, keeperRating: goalie.rating, history });
    setHistory((list) => [...list, mineShot.zone].slice(-10));
    setShot({ result: mineShot.result, mine: true, move: mineShot.move });
    play('kick');
    vibrate(25);
  };
  const dive = (point: { x: number; y: number }) => {
    if (shot || champion) return;
    setShot({ ...stop(point), mine: false });
    play('kick');
  };
  const land = () => {
    if (!shot || landed) return;
    setLanded(true);
    const { result } = shot;
    const nextMine = shot.mine ? [...mine, result] : mine;
    const nextTheirs = shot.mine ? theirs : [...theirs, result];
    setMine(nextMine);
    setTheirs(nextTheirs);
    if (shot.mine) {
      if (result === 'gol') celebrate('goal', true);
      else play(result === 'parada' ? 'denied' : 'miss');
    } else if (result === 'gol') play('miss');
    else celebrate('save');
    if (winner(nextMine, nextTheirs) === 'tu') confetti();
  };

  const dots = (list: PenaltyResult[]) => {
    const from = Math.max(0, list.length - ROUNDS);
    return (
      <span className="flex gap-[3px]">
        {Array.from({ length: ROUNDS }, (_, i) => {
          const r = list[from + i];
          return <motion.span key={`${i}-${r ?? ''}`} initial={r ? { scale: 2.4 } : false} animate={{ scale: 1 }} transition={spring} className={`size-2 rounded-full ${r === 'gol' ? 'bg-volt shadow-[0_0_6px_rgb(0_245_140/0.9)]' : r ? 'bg-crimson' : 'bg-white/25'}`} />;
        })}
      </span>
    );
  };

  const good = !!shot && (shot.result === 'gol') === shot.mine;
  const number = Math.max(1, kicking ? mine.length + (landed ? 0 : 1) : theirs.length + (landed ? 0 : 1));
  const verdict = shot ? t(verdictOf(shot.move.flight, shot.result)) : '';

  return (
    <div className="mt-3">
      <p className="display mb-2 text-center text-2xl uppercase italic leading-none text-gold">{t('¡Tanda de penaltis!')}</p>
      <Pitch3D
        stage={PENALTY_STAGE}
        move={shot?.move}
        taker={{ team: taker.card.team, ...KITS[kicking ? 'mine' : 'theirs'], player: { name: taker.card.name, number: dorsal(kicking ? own : rival, taker) } }}
        goalie={{ team: stopper.card.team, ...KITS[kicking ? 'theirs' : 'mine'], player: { name: stopper.card.name, number: 1 } }}
        onSwipe={kicking && !shot && !champion ? kick : undefined}
        onTap={!kicking && !shot && !champion ? dive : undefined}
        onDone={land}
        label={kicking ? t('Dónde chutas') : t('Dónde te tiras')}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 p-2">
          <ScoreBug
            left={<><span>{t('Tú')}</span>{dots(mine)}</>}
            middle={<>{scored(mine)}<span className="px-1 opacity-40">-</span>{scored(theirs)}</>}
            right={<>{dots(theirs)}<span className="max-w-[6rem] truncate">{rivalName}</span></>}
            below={<span className="rounded bg-gold px-1.5 py-px text-[9px] font-black uppercase tracking-widest text-night">{number > ROUNDS ? t('Muerte súbita') : t('Penalti {n}', { n: number })}</span>}
          />
        </div>
        {landed && shot && <Verdict text={verdict} tone={good ? 'good' : 'bad'} />}
        {!shot && !champion && <Nameplate player={kicking ? taker.card : keeper.card} rating={kicking ? taker.rating : keeper.rating} tag={kicking ? t('Lanzas tú') : t('Paras tú')} />}
      </Pitch3D>
      <p className={`mt-2 text-center text-sm font-bold ${kicking ? '' : 'text-gold'}`}>
        {champion ? (champion === 'tu' ? t('¡Has ganado la tanda!') : t('Gana el rival')) : kicking ? t('Desliza desde el balón y suelta donde quieras meterla.') : t('Toca adónde te tiras')}
      </p>
      {!champion && <Button variant="ghost" onClick={onSkip} className="mt-2 w-full"><FastForward {...ICON} size={16} /> {t('Simular la tanda')}</Button>}
    </div>
  );
}
