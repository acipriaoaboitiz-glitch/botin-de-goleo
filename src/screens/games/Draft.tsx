/*
 * Draft estilo FIFA: eliges una de cinco formaciones, luego a tu capitán y después el juego te va
 * dando un sobre por puesto (once titulares, banquillo y reserva). Cada sobre son cinco cartas en una
 * sola fila, sin tiradas de repuesto: lo que sale es lo que hay.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Hud, ResultCard } from '../../components/gamekit';
import { Flag } from '../../components/club';
import { DraftIntro } from '../../components/DraftIntro';
import { FutMini, type Metal } from '../../components/fantasy/FutMini';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { Segmented } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { DRAFT_SHAPES, DRAFT_SHAPE_NAMES, type DraftShape, type Role, type Slot } from '../../data/formations';
import { isLegend, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { m, t } from '../../i18n';
import { castFrom, useBest, useRarity, useRewards, type useGamePlayers } from '../../lib/arcade';
import { shuffle, spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, confetti, vibrate } from '../../lib/fx';
import { play } from '../../lib/audio';
import { draftRating, packFor, teamStrength } from '../../logic/modes';

export function Draft({ go }: ScreenProps) {
  return (
    <GameShell title={t('Draft')} kicker={t('Monta tu once con sobres')} go={go} only="todo">
      {(data) => <Play data={data} go={go} />}
    </GameShell>
  );
}

const PACK = 5;
/** Un suplente de cada puesto, y tres de reserva para quien quieras */
const BENCH: Role[] = ['POR', 'DEF', 'MED', 'DEL'];
const RESERVE = 3;
const OFFERED = 5;
const ORDER: Role[] = ['POR', 'DEF', 'MED', 'DEL'];
/** El capitán sale de un sobre con de todo un poco, sin porteros */
const MIX_CAPTAIN: Role[] = ['DEF', 'MED', 'MED', 'DEL', 'DEL'];
const MIX_ANY: Role[] = ['POR', 'DEF', 'MED', 'DEL', 'DEL'];

/** Lo que se pide en cada puesto */
const PICK: Record<Role, string> = {
  POR: m('Elige un portero'),
  DEF: m('Elige un defensa'),
  MED: m('Elige un centrocampista'),
  DEL: m('Elige un delantero'),
};

type Step = { kind: 'captain' } | { kind: 'start'; slot: Slot } | { kind: 'bench'; role: Role } | { kind: 'reserve' };

const tierOf = (rating: number): Metal => (rating >= 90 ? 'gold' : rating >= 80 ? 'silver' : rating >= 70 ? 'bronze' : 'plain');

/** El reverso de una carta sin abrir; dorado y latiendo cuando lo que viene es una leyenda. */
function Back({ hot }: { hot?: boolean }) {
  return (
    <motion.div
      className="relative grid w-full place-items-center overflow-hidden rounded-[9px] border"
      animate={hot ? { scale: [1, 1.1, 1], boxShadow: ['0 0 0 0 rgb(245 183 59 / 0.9)', '0 0 28px 6px rgb(245 183 59 / 0.9)', '0 0 0 0 rgb(245 183 59 / 0)'] } : { scale: 1 }}
      transition={hot ? { duration: 0.7, repeat: Infinity } : undefined}
      style={{
        aspectRatio: '64 / 90',
        borderColor: hot ? '#7df3ff' : 'rgb(255 255 255 / 0.2)',
        background: hot ? 'linear-gradient(160deg, #4a2aa8, #120a33 55%, #4a2aa8)' : 'linear-gradient(160deg, #1b2a4a, #0b1020 55%, #1b2a4a)',
      }}
    >
      <span aria-hidden className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #ffffff22 0 5px, transparent 5px 11px)' }} />
      <img src="./icon.svg" alt="" className="relative w-[55%] rounded-lg opacity-90" />
      <span aria-hidden className="shine absolute inset-0" />
    </motion.div>
  );
}

/** Rayos dorados que giran detrás de una leyenda recién destapada. */
function Burst() {
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-0 size-[260%] -translate-x-1/2 -translate-y-1/2">
      <motion.span
        className="absolute inset-0 rounded-full"
        style={{ background: 'conic-gradient(from 0deg, transparent 0 8deg, rgb(245 183 59 / 0.55) 12deg, transparent 20deg 40deg, rgb(255 241 204 / 0.5) 44deg, transparent 52deg 80deg, rgb(245 183 59 / 0.55) 84deg, transparent 92deg 120deg, rgb(255 241 204 / 0.5) 124deg, transparent 132deg 160deg, rgb(245 183 59 / 0.55) 164deg, transparent 172deg 200deg, rgb(255 241 204 / 0.5) 204deg, transparent 212deg 240deg, rgb(245 183 59 / 0.55) 244deg, transparent 252deg 280deg, rgb(255 241 204 / 0.5) 284deg, transparent 292deg 320deg, rgb(245 183 59 / 0.55) 324deg, transparent 332deg 360deg)', maskImage: 'radial-gradient(circle, black 15%, transparent 62%)' }}
        initial={{ opacity: 0, scale: 0.3, rotate: 0 }}
        animate={{ opacity: [0, 1, 0.7], scale: 1, rotate: 180 }}
        transition={{ duration: 6, ease: 'easeOut' }}
      />
      <motion.span className="absolute inset-[34%] rounded-full bg-gold blur-2xl" initial={{ opacity: 0.9, scale: 0.4 }} animate={{ opacity: 0.18, scale: 1.2 }} transition={{ duration: 1.6 }} />
    </span>
  );
}

function Play({ data, go }: { data: ReturnType<typeof useGamePlayers>; go: ScreenProps['go'] }) {
  const pool = useMemo(() => castFrom(data), [data.all, data.faces]);
  const rarity = useRarity(data.all);
  // Las leyendas son iconos: siempre por encima de 92
  const rating = (p: GamePlayer) => (isLegend(p.id) ? 92 + Math.round(7 * (1 - (rarity.get(p.id) ?? 0.5))) : draftRating(rarity.get(p.id) ?? 0.5));
  const [spotlight, setSpotlight] = useState<string>();
  const [offered, setOffered] = useState<DraftShape[]>(() => shuffle([...DRAFT_SHAPE_NAMES]).slice(0, OFFERED));
  const [shape, setShape] = useState<DraftShape>(() => offered[0]);
  const [started, setStarted] = useState(false);
  const [captain, setCaptain] = useState<string>();
  const [picks, setPicks] = useState<Record<string, GamePlayer>>({});
  const [extras, setExtras] = useState<GamePlayer[]>([]);
  const [rival, setRival] = useState<Record<string, GamePlayer>>({});
  const [step, setStep] = useState(0);
  const [pack, setPack] = useState<GamePlayer[]>([]);
  const [revealed, setRevealed] = useState(0);
  /** La carta recién elegida: se queda marcada un momento antes del siguiente sobre */
  const [taken, setTaken] = useState<GamePlayer>();
  const [view, setView] = useState<'mine' | 'rival'>('mine');
  const [, offerBest] = useBest('draft');
  const { award } = useRewards();
  const art = useArt();
  const advance = useRef<ReturnType<typeof setTimeout>>(undefined);

  const slots = DRAFT_SHAPES[shape];
  const total = slots.length + BENCH.length + RESERVE;
  // El capitán ocupa un hueco de su puesto y ya no hace falta darle sobre; con él elegido salen los demás
  const steps: Step[] = [{ kind: 'captain' }];
  if (captain) {
    for (const slot of slots.filter((s) => s.id !== captain).sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || a.x - b.x)) steps.push({ kind: 'start', slot });
    for (const role of BENCH) steps.push({ kind: 'bench', role });
    for (let i = 0; i < RESERVE; i++) steps.push({ kind: 'reserve' });
  }
  const current = steps[step] as Step | undefined;
  const done = started && !!captain && step >= total;
  const bench = extras.slice(0, BENCH.length);
  const reserve = extras.slice(BENCH.length);
  const used = new Set([...Object.values(picks), ...extras, ...Object.values(rival)].map((p) => p.id));

  const result = useRef<HTMLDivElement>(null);

  useEffect(() => () => clearTimeout(advance.current), []);
  // Al fichar al último, el marcador se asoma solo: en el móvil queda debajo del campo
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => result.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 900);
    return () => clearTimeout(timer);
  }, [done]);

  /** Cinco cartas para este paso, de peor a mejor para que lo mejor salga al final; a veces cuela una leyenda. */
  const dealPack = (s: Step) => {
    const roles = s.kind === 'captain' ? MIX_CAPTAIN : s.kind === 'reserve' ? MIX_ANY : Array<Role>(PACK).fill(s.kind === 'start' ? s.slot.role : s.role);
    const skip = new Set(used);
    const cards: GamePlayer[] = [];
    for (const role of new Set(roles)) {
      const got = packFor(pool, role, skip, roles.filter((r) => r === role).length);
      got.forEach((c) => skip.add(c.id));
      cards.push(...got);
    }
    if (cards.length && Math.random() < 0.25) {
      const icon = packFor(pool.filter((p) => isLegend(p.id)), roles[Math.floor(Math.random() * roles.length)], skip, 1)[0];
      if (icon) cards[Math.floor(Math.random() * cards.length)] = icon;
    }
    // La leyenda se deja siempre para el final: es el golpe de efecto
    return shuffle(cards).sort((a, b) => Number(isLegend(a.id)) - Number(isLegend(b.id)) || rating(a) - rating(b));
  };

  // Al llegar a cada paso se reparte su sobre, una sola vez
  useEffect(() => {
    if (!started || !current) return;
    setPack(dealPack(current));
    setRevealed(0);
    setSpotlight(undefined);
    setTaken(undefined);
  }, [started, step, captain]);

  // Las cartas se dan la vuelta de una en una
  useEffect(() => {
    if (!pack.length || revealed >= pack.length) return;
    const card = pack[revealed];
    // Antes de destapar una leyenda se hace un silencio
    const timer = setTimeout(() => {
      setRevealed((n) => n + 1);
      if (isLegend(card.id)) {
        // Una leyenda: estallido dorado, confeti, sonido y vibración
        setSpotlight(card.id);
        play('goal');
        vibrate([60, 50, 60, 50, 140]);
        confetti(['#f5b73b', '#fff1cc', '#ffffff']);
        setTimeout(() => setSpotlight((id) => (id === card.id ? undefined : id)), 3200);
      } else {
        play(rating(card) >= 90 ? 'goal' : 'card');
        if (rating(card) >= 90) vibrate([30, 40, 60]);
      }
    }, isLegend(card.id) ? 1500 : revealed === 0 ? 350 : 300);
    return () => clearTimeout(timer);
  }, [pack, revealed]);

  if (pool.length < 60) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  /** El once del rival: el mejor de un sobre de tres para cada puesto. */
  const rivalXI = (lineup: Slot[]) => {
    const skip = new Set<string>();
    const xi: Record<string, GamePlayer> = {};
    for (const slot of lineup) {
      const best = [...packFor(pool, slot.role, skip, 3)].sort((a, b) => rating(b) - rating(a))[0];
      if (best) {
        skip.add(best.id);
        xi[slot.id] = best;
      }
    }
    return xi;
  };

  /** Nivel de un once; el capitán cuenta el doble. */
  const strength = (lineup: Record<string, GamePlayer>, lead?: string) => {
    const ratings = slots.filter((s) => lineup[s.id]).map((s) => rating(lineup[s.id]));
    if (lead && lineup[lead]) ratings.push(rating(lineup[lead]));
    return teamStrength(ratings);
  };
  /** El capitán del rival: su mejor jugador */
  const rivalLead = slots.filter((s) => rival[s.id]).sort((a, b) => rating(rival[b.id]) - rating(rival[a.id]))[0]?.id;

  const begin = () => {
    setRival(rivalXI(slots));
    setPicks({});
    setExtras([]);
    setCaptain(undefined);
    setStep(0);
    setPack([]);
    setView('mine');
    setStarted(true);
  };

  /** El hueco del capitán: el más céntrico de su puesto */
  const seatOf = (p: GamePlayer) => [...slots].filter((s) => s.role === p.position).sort((a, b) => Math.abs(a.x - 50) - Math.abs(b.x - 50) || a.y - b.y)[0]?.id;

  const choose = (p: GamePlayer) => {
    if (!current || taken || revealed < pack.length) return;
    let nextPicks = picks;
    let lead = captain;
    if (current.kind === 'captain') {
      lead = seatOf(p);
      if (!lead) return;
      nextPicks = { ...picks, [lead]: p };
    } else if (current.kind === 'start') {
      nextPicks = { ...picks, [current.slot.id]: p };
    }
    setTaken(p);
    if (current.kind === 'bench' || current.kind === 'reserve') setExtras([...extras, p]);
    else setPicks(nextPicks);
    const big = rating(p) >= 90;
    celebrate(big ? 'goal' : 'correct', big);

    if (step === total - 1) {
      const mine = strength(nextPicks, lead);
      const theirs = strength(rival, rivalLead);
      offerBest(mine);
      award(mine > theirs ? 40 + (mine - theirs) * 10 : 10);
      if (mine > theirs) setTimeout(() => celebrate('goal', true), 900);
    }
    // Un momento para ver a quién has fichado y sale el siguiente sobre
    advance.current = setTimeout(() => {
      if (current.kind === 'captain') setCaptain(lead);
      setStep(step + 1);
    }, isLegend(p.id) ? 1100 : 700);
  };

  /** Abrir de golpe las cartas que faltan, salvo que venga una leyenda: esa se merece su momento */
  const skip = () => {
    if (revealed < pack.length && !pack.slice(revealed).some((c) => isLegend(c.id))) setRevealed(pack.length);
  };

  const again = () => {
    clearTimeout(advance.current);
    const next = shuffle([...DRAFT_SHAPE_NAMES]).slice(0, OFFERED);
    setOffered(next);
    setShape(next[0]);
    setStarted(false);
    setPicks({});
    setExtras([]);
    setCaptain(undefined);
    setStep(0);
    setPack([]);
    setTaken(undefined);
  };

  const mine = strength(picks, captain);
  const theirs = strength(rival, rivalLead);
  const won = done && mine > theirs;

  const nodesOf = (lineup: Record<string, GamePlayer>, lead?: string) => {
    const nodes: Record<string, PitchNode> = {};
    for (const s of slots) {
      const p = lineup[s.id];
      if (p) nodes[s.id] = { name: p.name, player: art(p), score: rating(p), scoreKind: 'rating', captain: s.id === lead };
    }
    return nodes;
  };

  if (!started) {
    return <DraftIntro value={shape} options={offered} onChange={setShape} onConfirm={begin} onExit={() => go('juegos')} />;
  }

  const title = !current ? '' : current.kind === 'captain' ? t('Elige a tu capitán')
    : current.kind === 'reserve' ? t('Elige a quien quieras de reserva')
    : t(PICK[current.kind === 'start' ? current.slot.role : current.role]);
  const group = !current ? '' : current.kind === 'captain' ? t('Capitán') : current.kind === 'start' ? t('Titulares') : current.kind === 'bench' ? t('Banquillo') : t('Reserva');

  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Tu nivel'), value: mine, tone: 'volt' }, { label: t('Fichajes'), value: Math.min(step, total), of: total, tone: 'muted' }, { label: t('Rival'), value: done ? theirs : '?', tone: 'crimson' }]} />

      {!done && current && (
        <section className="card relative overflow-hidden px-2 pb-3 pt-2.5">
          <div className="flex items-end justify-between gap-2 px-1">
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.25em] text-gold">{group}</p>
              <h2 className="display pr-1 text-xl uppercase italic leading-tight">{title}</h2>
            </div>
            <p className="display shrink-0 text-xl leading-none">{Math.min(step + 1, total)}<span className="text-base text-faint">/{total}</span></p>
          </div>
          <div className="mx-1 mt-2 h-1 overflow-hidden rounded-full bg-white/10">
            <motion.div className="h-full rounded-full bg-volt" animate={{ width: `${(step / total) * 100}%` }} transition={spring} />
          </div>

          <div className="relative mt-3">
            <AnimatePresence>
              {revealed < pack.length && (
                <motion.p exit={{ opacity: 0 }} className="mb-1.5 animate-pulse text-center text-[11px] font-extrabold uppercase tracking-widest text-gold motion-reduce:animate-none">{t('Abriendo el sobre…')}</motion.p>
              )}
            </AnimatePresence>
            {/* Cartel de leyenda sobre el sobre */}
            <AnimatePresence>
              {spotlight && (
                <motion.p
                  key="leyenda"
                  initial={{ opacity: 0, y: -18, scale: 0.6 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={spring}
                  className="display pointer-events-none absolute inset-x-0 -top-2 z-20 text-center text-4xl uppercase text-gold drop-shadow-[0_0_24px_rgb(245_183_59/0.9)]"
                >
                  ★ {t('¡Leyenda!')} ★
                </motion.p>
              )}
            </AnimatePresence>
            {/* Las cinco cartas en una sola fila */}
            <ul className="grid grid-cols-5 gap-1.5 pc:gap-3" onClick={skip}>
              {pack.map((p, i) => {
                const r = rating(p);
                const open = revealed > i;
                const icon = isLegend(p.id);
                const mark = taken ? (taken.id === p.id ? 'z-10 scale-110' : 'opacity-35 saturate-50') : '';
                return (
                  <li key={p.id} className={`relative transition-[transform,opacity] duration-300 ${mark}`}>
                    {open && icon && <Burst />}
                    {open && !icon && r >= 90 && (
                      <motion.span aria-hidden className="pointer-events-none absolute -inset-1 rounded-xl bg-gold blur-lg" initial={{ opacity: 0.9 }} animate={{ opacity: 0.12 }} transition={{ duration: 1.4 }} />
                    )}
                    {open ? (
                      <motion.button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); choose(p); }}
                        initial={icon ? { rotateY: 540, scale: 0.4, y: 30 } : { rotateY: 90, scale: 0.85 }}
                        animate={icon ? { rotateY: 0, scale: [0.4, 1.28, 1], y: 0 } : { rotateY: 0, scale: 1 }}
                        transition={icon ? { duration: 1.1, ease: 'easeOut' } : spring}
                        whileTap={{ scale: 0.94 }}
                        disabled={revealed < pack.length || !!taken}
                        aria-label={`${p.name}, ${r}`}
                        className="relative block w-full disabled:cursor-wait"
                      >
                        <FutMini
                          player={p}
                          score={r}
                          label={t('Nivel')}
                          metal={icon ? 'legend' : tierOf(r)}
                          legend={icon}
                          side={{ value: p.nation ? <Flag nation={countryEs(p.nation)} size={12} /> : null, label: teamById(p.team).code }}
                        />
                      </motion.button>
                    ) : (
                      <Back hot={i === revealed && icon} />
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {done && (
        <Segmented<'mine' | 'rival'> label={t('Once')} value={view} onChange={setView} options={[{ id: 'mine', label: t('Tu once') }, { id: 'rival', label: t('Once del rival') }]} />
      )}
      <div className="mx-auto w-[min(100%,24rem)]">
        <TacticalPitch
          key={view}
          slots={slots}
          nodes={nodesOf(view === 'mine' ? picks : rival, view === 'mine' ? captain : rivalLead)}
          active={current?.kind === 'start' ? current.slot.id : undefined}
        />
      </div>

      {(view === 'mine' || !done) && (
        <div className="mx-auto max-w-sm space-y-2.5">
          <Depth label={t('Banquillo')} cards={BENCH.map((_, i) => bench[i])} blanks={BENCH.map((role) => t(role))} next={current?.kind === 'bench' ? bench.length : undefined} rating={rating} />
          <Depth label={t('Reserva')} cards={Array.from({ length: RESERVE }, (_, i) => reserve[i])} blanks={Array.from({ length: RESERVE }, () => '+')} next={current?.kind === 'reserve' ? reserve.length : undefined} rating={rating} />
        </div>
      )}

      {done && (
        <div ref={result}>
        <ResultCard
          title={won ? t('¡Tu once gana!') : mine === theirs ? t('Tablas') : t('Gana el rival')}
          good={won}
          stars={won ? (mine - theirs >= 3 ? 3 : 2) : mine === theirs ? 1 : 0}
          coins={won ? 40 + (mine - theirs) * 10 : 10}
          share={`${t('Draft')} ${shape}: ${mine} - ${theirs}`}
          again={again}
          againLabel={t('Nuevo draft')}
        >
          <p className="mt-1 text-sm text-muted">{t('Tu nivel {mine} · rival {theirs}', { mine, theirs })}</p>
        </ResultCard>
        </div>
      )}
    </div>
  );
}

/** Una fila de suplentes: cada hueco espera su carta y el que toca se marca. */
function Depth({ label, cards, blanks, next, rating }: {
  label: string;
  cards: (GamePlayer | undefined)[];
  blanks: string[];
  /** Posición del hueco que se está rellenando */
  next?: number;
  rating: (p: GamePlayer) => number;
}) {
  return (
    <div>
      <p className="px-1 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-muted">{label}</p>
      <ul className="grid grid-cols-4 gap-1.5">
        {cards.map((p, i) => (
          <li key={i}>
            {p ? (
              <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}>
                <FutMini
                  player={p}
                  score={rating(p)}
                  label={t('Nivel')}
                  metal={isLegend(p.id) ? 'legend' : tierOf(rating(p))}
                  legend={isLegend(p.id)}
                  side={{ value: p.nation ? <Flag nation={countryEs(p.nation)} size={12} /> : null, label: teamById(p.team).code }}
                />
              </motion.div>
            ) : (
              <span
                className={`display grid place-items-center rounded-lg border border-dashed text-sm ${next === i ? 'animate-pulse border-volt bg-volt/10 text-volt motion-reduce:animate-none' : 'border-white/20 bg-black/20 text-white/40'}`}
                style={{ aspectRatio: '64 / 90' }}
              >
                {blanks[i]}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
