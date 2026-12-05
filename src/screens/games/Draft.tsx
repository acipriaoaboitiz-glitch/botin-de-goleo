/*
 * Draft estilo FIFA: eliges una de cinco formaciones, luego a tu capitán y después tocas el hueco
 * que quieras (un titular, el banquillo o la reserva) para abrir su sobre de cinco cartas en una fila.
 * Los fichados se cambian de sitio tocándolos o arrastrándolos; con los 22, se finaliza y se juega el torneo.
 * Cada hueco tiene un solo sobre: sin tiradas de repuesto. Todo el plantel cuenta para el nivel y los
 * titulares se dan química por país y liga. Las leyendas salen con su propia puesta en escena.
 */
import { motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { DraftBoard } from '../../components/DraftBoard';
import { ChampionPack, usePrizes } from '../../components/ChampionPack';
import { DraftPack, TEAR } from '../../components/DraftPack';
import { DraftCard } from '../../components/DraftCard';
import { DraftFinish } from '../../components/DraftFinish';
import { DraftTournament, type Rival, type Starter } from '../../components/DraftTournament';
import { DraftIntro } from '../../components/DraftIntro';
import { DraftWalkout } from '../../components/DraftWalkout';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { Button, ICON } from '../../components/ui';
import { DRAFT_SHAPES, DRAFT_SHAPE_NAMES, SPOT_LABEL, type DraftShape, type Role, type Slot } from '../../data/formations';
import { groupOf, isTopCard, type GamePlayer } from '../../data/pools';
import { m, t } from '../../i18n';
import { castFrom, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { useIdols } from '../../lib/idols';
import { teamById } from '../../data/teams';
import { useStored } from '../../lib/storage';
import { shuffle, spring } from '../../lib/core';
import { celebrate, vibrate } from '../../lib/fx';
import { play } from '../../lib/audio';
import { useCardDrag } from '../../lib/dragCards';
import { chemistry, linkBetween, MAX_PLAYER, neighbours, type Mate } from '../../logic/chemistry';
import { BENCH, drawOptions, RESERVE, walkoutOf, type Want } from '../../logic/draft';
import { FIT_COLOR, fitOf, positionsOf, type Fit } from '../../logic/positions';
import { CAPTAIN_MIN, CAPTAIN_ODDS, PACK_ODDS, ratingsFor } from '../../logic/ratings';
import { squadLevel } from '../../logic/tiers';
import { CONSOLATION, ROUND_COINS, type Round } from '../../logic/tournament';

export function Draft({ go }: ScreenProps) {
  return (
    <GameShell title={t('Draft')} kicker={t('Monta tu once con sobres')} go={go} back="draft" only="todo" wide>
      {(data) => <Play data={data} go={go} />}
    </GameShell>
  );
}

const PACK = 5;
const OFFERED = 5;
/** El sobre de reserva: de todo un poco */
const MIX_ANY: Role[] = ['POR', 'DEF', 'MED', 'DEL', 'DEL'];
/** La reserva de los rivales */
const RIVAL_RESERVE: Role[] = ['DEF', 'MED', 'DEL', 'DEL'];

/** Lo que se pide en cada hueco */
const PICK: Record<Want, string> = {
  POR: m('Elige un portero'),
  DEF: m('Elige un defensa'),
  MED: m('Elige un centrocampista'),
  DEL: m('Elige un delantero'),
  DFC: m('Elige un defensa central'),
  LD: m('Elige un lateral derecho'),
  LI: m('Elige un lateral izquierdo'),
  MCD: m('Elige un mediocentro defensivo'),
  MC: m('Elige un mediocentro'),
  MCO: m('Elige un mediocentro ofensivo'),
  MD: m('Elige un medio derecho'),
  MI: m('Elige un medio izquierdo'),
  ED: m('Elige un extremo derecho'),
  EI: m('Elige un extremo izquierdo'),
  DC: m('Elige un delantero centro'),
};

const FIT_TEXT: Record<Fit, string> = { green: m('en su puesto'), orange: m('en un puesto parecido'), red: m('fuera de su puesto') };

/** Cómo le sienta un hueco a un jugador */
const fitIn = (p: GamePlayer, slot: Slot): Fit => fitOf(positionsOf(p), slot.spot!);

/** Cada hueco se llama de una forma: 'captain', el id de su puesto en el campo, 'bench-0'… o 'reserve-0'… */
const benchKey = (i: number) => `bench-${i}`;
const reserveKey = (i: number) => `reserve-${i}`;

/** Lo que cuenta de un jugador para la química: su país y su liga; las leyendas y los ídolos, con cualquiera */
const mate = (p: GamePlayer): Mate => ({ id: p.id, nation: p.nation, league: groupOf(p) === 'club' ? p.id : groupOf(p), wild: isTopCard(p) || !!p.idol });
/** El once de la química: en cada hueco, quién juega y cómo le sienta */
const lineup = (xi: Record<string, GamePlayer>, slots: Slot[]): Record<string, Mate> =>
  Object.fromEntries(slots.flatMap((s) => (xi[s.id] ? [[s.id, { ...mate(xi[s.id]), fit: fitIn(xi[s.id], s) }]] : [])));
const chemistryOf = (xi: Record<string, GamePlayer>, slots: Slot[]) => chemistry(slots, lineup(xi, slots));

/** La silueta de la carta, para el reverso */
const BACK_SHAPE = 'polygon(50% 1%, 66% 4%, 75% 3%, 83% 7%, 100% 8%, 100% 78%, 86% 88%, 66% 93%, 50% 100%, 34% 93%, 14% 88%, 0 78%, 0 8%, 17% 7%, 25% 3%, 34% 4%)';

/** El reverso de una carta sin abrir. */
function Back() {
  return (
    <div
      className="relative grid w-full place-items-center overflow-hidden"
      style={{ aspectRatio: '64 / 92', background: 'linear-gradient(160deg, #2b4274, #0b1020 55%, #26406e)', clipPath: BACK_SHAPE }}
    >
      <span aria-hidden className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #ffffff22 0 5px, transparent 5px 11px)' }} />
      <img src="./icon.svg" alt="" className="relative w-[55%] rounded-lg opacity-90" />
      <span aria-hidden className="shine absolute inset-0" />
    </div>
  );
}

/** Lo que dura la carta elegida en el centro antes de irse al campo, en milisegundos */
const PICKED_MS = 700;

/** El sobre abierto sobre el campo: cinco cartas en una fila que se destapan de una en una; la que tocas entra en el equipo. */
function PackOverlay({ kicker, title, count, total, pack, revealed, taken, torn, rating, bonus, seat, onPick, onSkip, onClose }: {
  kicker: string;
  title: string;
  count: number;
  total: number;
  pack: GamePlayer[];
  revealed: number;
  taken?: GamePlayer;
  /** El sobre ya está roto y las cartas fuera */
  torn: boolean;
  rating: (p: GamePlayer) => number;
  /** Química que ganaría el once con cada carta */
  bonus?: (p: GamePlayer) => number;
  /** El hueco del campo donde iría cada carta (en el banquillo y la reserva, ninguno) */
  seat: (p: GamePlayer) => Slot | undefined;
  onPick: (p: GamePlayer) => void;
  onSkip: () => void;
  /** Sin él, el sobre no se puede cerrar sin elegir (el del capitán) */
  onClose?: () => void;
}) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const opening = revealed < pack.length;
  /** Desde cuándo se puede elegir: así el toque que cierra la salida a escena no ficha sin querer */
  const ready = useRef(0);
  useEffect(() => {
    if (!opening) ready.current = performance.now();
  }, [opening]);

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[#04060a]/95 px-3 py-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: taken ? [1, 1, 0] : 1 }}
      transition={taken ? { duration: PICKED_MS / 1000, times: [0, 0.72, 1] } : { duration: 0.15 }}
      onClick={onClose}
    >
      {/* Un foco de luz sobre las cartas */}
      <span aria-hidden className="pointer-events-none fixed left-1/2 top-1/2 size-[70vmax] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: 'radial-gradient(circle, rgb(0 245 140 / 0.14), transparent 62%)' }} />
      {onClose && (
        <button type="button" onClick={onClose} aria-label={t('Cerrar')} className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-10 grid size-10 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
          <X {...ICON} size={20} />
        </button>
      )}
      <div className="relative m-auto w-full max-w-[48rem]" onClick={(e) => e.stopPropagation()}>
        <motion.div className="px-11 text-center" initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-gold">{kicker} · {count}/{total}</p>
          <h2 className="display mt-1 text-2xl uppercase italic leading-tight pc:text-4xl">{title}</h2>
        </motion.div>

        {/* Primero el sobre, que tiembla y revienta; luego salen las cinco en una fila */}
        {!torn && <DraftPack tone={kicker} onSkip={onSkip} />}
        {torn && <motion.span aria-hidden className="pointer-events-none fixed inset-0 z-10 bg-white" initial={{ opacity: 0.7 }} animate={{ opacity: 0 }} transition={{ duration: 0.35 }} />}
        <ul className={`mt-6 flex justify-center gap-1.5 pc:mt-8 pc:gap-4 ${torn ? '' : 'hidden'}`} onClick={onSkip}>
          {torn && pack.map((p, i) => {
            const r = rating(p);
            const on = taken?.id === p.id;
            const gain = bonus?.(p) ?? 0;
            return (
              <motion.li
                key={p.id}
                className={`relative min-w-0 flex-1 ${on ? 'z-20' : ''}`}
                initial={{ opacity: 0, y: -70, scale: 0.45, rotate: (i - 2) * 16 }}
                // La elegida vuela al centro y crece; las demás se apartan
                animate={taken
                  ? on ? { opacity: 1, x: `${(2 - i) * 108}%`, y: 22, scale: 1.5, rotate: 0 } : { opacity: 0, x: 0, y: 36, scale: 0.8, rotate: 0 }
                  : { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
                transition={taken ? { type: 'spring', stiffness: 260, damping: 24, opacity: { duration: 0.25 } } : { type: 'spring', stiffness: 300, damping: 25, delay: i * 0.05 }}
              >
                {on && <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl border-2 border-volt shadow-[0_0_30px_rgb(0_245_140/0.9)]" initial={{ scale: 1, opacity: 1 }} animate={{ scale: 1.7, opacity: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }} />}
                {revealed >= pack.length - i ? (
                  <motion.button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); if (performance.now() - ready.current > 220) onPick(p); }}
                    initial={{ rotateY: 90, scale: 0.85 }}
                    animate={{ rotateY: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 27 }}
                    whileTap={{ scale: 0.92 }}
                    disabled={opening || !!taken}
                    aria-label={`${p.name}, ${r}`}
                    className={`relative block w-full rounded-lg disabled:cursor-default ${on ? 'drop-shadow-[0_0_18px_rgb(0_245_140/0.9)]' : ''}`}
                  >
                    <DraftCard player={p} rating={r} />
                  </motion.button>
                ) : (
                  <Back />
                )}
                {revealed >= pack.length - i && !taken && (
                  <span className="mt-1.5 flex h-4 items-center justify-center gap-1">
                    {seat(p) && <span aria-hidden className="size-2 rounded-full" style={{ background: FIT_COLOR[fitIn(p, seat(p)!)] }} />}
                    {gain > 0 && <span aria-label={`${t('Química')} +${gain}`} className="display text-[13px] leading-none text-volt">+{gain}</span>}
                  </span>
                )}
              </motion.li>
            );
          })}
        </ul>

        {torn && (
          <div className="mt-4 flex h-28 items-end justify-center pc:mt-6">
            {taken ? (
              <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }} className="display pb-1 text-center text-3xl uppercase italic text-volt">{taken.name}</motion.p>
            ) : (
              <p className={`self-start pt-4 text-center text-[11px] font-extrabold uppercase tracking-widest ${opening ? 'animate-pulse text-gold motion-reduce:animate-none' : 'text-muted'}`}>
                {opening ? t('Abriendo el sobre…') : t('Toca un jugador y entra en tu equipo')}
              </p>
            )}
          </div>
        )}
      </div>
    </motion.div>,
    document.getElementById('app-frame') ?? document.body,
  );
}

function Play({ data, go }: { data: ReturnType<typeof useGamePlayers>; go: ScreenProps['go'] }) {
  const cast = useIdols(data);
  const pool = useMemo(() => castFrom(cast), [cast]);
  const ratings = useMemo(() => ratingsFor(cast.all, (team) => teamById(team).name), [cast]);
  const rating = (p: GamePlayer) => ratings.get(p.id) ?? 62;
  const [offered, setOffered] = useState<DraftShape[]>(() => shuffle([...DRAFT_SHAPE_NAMES]).slice(0, OFFERED));
  const [shape, setShape] = useState<DraftShape>(() => offered[0]);
  const [started, setStarted] = useState(false);
  const [captain, setCaptain] = useState<string>();
  const [picks, setPicks] = useState<Record<string, GamePlayer>>({});
  /** Banquillo y reserva, por hueco */
  const [extras, setExtras] = useState<Record<string, GamePlayer>>({});
  /** Los tres rivales del torneo, cada uno más fuerte que el anterior */
  const [rivals, setRivals] = useState<(Rival & { players: GamePlayer[] })[]>([]);
  const [wins, setWins] = useState(0);
  const [out, setOut] = useState(false);
  const [cups, setCups] = useStored<number>('draft-cups', 0);
  /** El hueco abierto y los sobres ya repartidos: al cerrar y volver a abrir salen las mismas cartas */
  const [target, setTarget] = useState<string>();
  const [packs, setPacks] = useState<Record<string, GamePlayer[]>>({});
  const [revealed, setRevealed] = useState(0);
  /** La carta recién elegida: se queda marcada un momento antes de cerrar el sobre */
  const [taken, setTaken] = useState<GamePlayer>();
  /** Falso mientras el sobre recién abierto aún no ha reventado */
  const [torn, setTorn] = useState(true);
  /** La leyenda que está saliendo a escena */
  const [walkout, setWalkout] = useState<GamePlayer>();
  /** El primer jugador tocado para hacer un cambio */
  const [swap, setSwap] = useState<string>();
  /** Con los 22, el draft se finaliza con su puesta en escena y entonces sale el torneo */
  const [finishing, setFinishing] = useState(false);
  const [finished, setFinished] = useState(false);
  /** Lo que pasa al soltar una carta arrastrada: se pone al día en cada pintado */
  const dropped = useRef<(from: string, to: string) => void>(undefined);
  const { drag, grab } = useCardDrag((from, to) => dropped.current?.(from, to));
  const [prizes, setPrizes] = usePrizes();
  const [prizeOpen, setPrizeOpen] = useState(false);
  const [, offerBest] = useBest('draft');
  const { award } = useRewards();
  const close = useRef<ReturnType<typeof setTimeout>>(undefined);
  const result = useRef<HTMLDivElement>(null);
  const finish = useRef<HTMLDivElement>(null);

  const slots = DRAFT_SHAPES[shape];
  const total = slots.length + BENCH.length + RESERVE;
  const filled = Object.keys(picks).length + Object.keys(extras).length;
  const done = started && !!captain && filled === total;
  const pack = target ? packs[target] ?? [] : [];
  const used = new Set([...Object.values(picks), ...Object.values(extras), ...rivals.flatMap((r) => r.players), ...Object.values(packs).flat()].map((p) => p.id));

  useEffect(() => () => clearTimeout(close.current), []);
  // Al ficharse el último asoma el botón de finalizar; ya finalizado, el torneo
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => (finished ? result : finish).current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), finished ? 150 : 900);
    return () => clearTimeout(timer);
  }, [done, finished]);

  // El primer sobre es el del capitán: se abre solo
  useEffect(() => {
    if (started && !captain && !packs.captain) open('captain');
  }, [started, captain]);

  // El sobre tiembla un momento antes de reventar
  useEffect(() => {
    if (torn || !target) return;
    const timer = setTimeout(() => {
      setTorn(true);
      play('reveal');
      vibrate(60);
    }, TEAR * 1000);
    return () => clearTimeout(timer);
  }, [torn, target]);

  /** Salen a escena las leyendas y, si es la mejor del sobre, una gran figura */
  const showpiece = (p: GamePlayer, i: number) => isTopCard(p) || (i === 0 && !!walkoutOf(rating(p), false));
  /** Se destapan de derecha a izquierda, para que la mejor salga la última: el hueco de la que toca en el turno `n` */
  const turn = (n: number) => pack.length - 1 - n;

  // Las cartas se dan la vuelta de una en una; las grandes salen antes a escena
  useEffect(() => {
    if (!torn || !pack.length || revealed >= pack.length || walkout) return;
    const card = pack[turn(revealed)];
    const big = showpiece(card, turn(revealed));
    const timer = setTimeout(() => {
      if (big) return setWalkout(card);
      setRevealed((n) => n + 1);
      // Las cartas de nivel top suenan un poco más
      const top = rating(card) >= 90;
      play(top ? 'goal' : 'card');
      if (top) vibrate([30, 40, 60]);
    }, big ? (walkoutOf(rating(card), isTopCard(card)) === 'flash' ? 280 : 500) : revealed === 0 ? 280 : 160);
    return () => clearTimeout(timer);
  }, [target, pack, revealed, walkout, torn]);

  if (pool.length < 60) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const wantsFor = (key: string): Want[] => {
    // El capitán sale de un sobre con cinco puestos de la formación, sin porteros
    if (key === 'captain') return shuffle(slots.filter((s) => s.role !== 'POR').map((s) => s.spot!)).slice(0, PACK);
    if (key.startsWith('reserve-')) return MIX_ANY;
    const want = key.startsWith('bench-') ? BENCH[Number(key.slice(6))] : slots.find((s) => s.id === key)!.spot!;
    return Array<Want>(PACK).fill(want);
  };

  /** Cinco cartas para ese hueco, de mayor a menor media; a veces cuela una leyenda. */
  const dealPack = (key: string) => {
    const wants = wantsFor(key);
    // El capitán siempre es bueno: en los puestos con pocas figuras, salen las del puesto más parecido
    const from = key === 'captain' ? pool.filter((p) => rating(p) >= CAPTAIN_MIN) : pool;
    const captains = key === 'captain';
    const cards = drawOptions(from, rating, wants, used, captains ? CAPTAIN_ODDS : PACK_ODDS, 0.22, Math.random, captains ? 0.3 : 0.18, captains ? 0.5 : 0.35);
    // Casi siempre asoma alguien que enlaza con lo que ya tienes
    const mates = Object.values(picks);
    const spare = cards.flatMap((c, i) => (isTopCard(c) || c.idol || c.promo ? [] : [i]));
    if (spare.length && mates.length && slots.some((s) => s.id === key) && Math.random() < 0.55) {
      const linked = pool.filter((p) => mates.some((x) => (!!p.nation && x.nation === p.nation) || groupOf(x) === groupOf(p)));
      const friend = drawOptions(linked, rating, [wants[0]], new Set([...used, ...cards.map((c) => c.id)]))[0];
      if (friend) cards[spare[Math.floor(Math.random() * spare.length)]] = friend;
    }
    // A igual media, la leyenda delante
    return shuffle(cards).sort((a, b) => rating(b) - rating(a) || Number(isTopCard(b)) - Number(isTopCard(a)));
  };

  /** Abrir el sobre de un hueco: la primera vez se reparte, y las siguientes salen las mismas cartas. */
  function open(key: string) {
    if (taken) return;
    // Un sobre del que ya se fichó (quien salió de él se ha mudado) está gastado: el hueco libre estrena otro
    const owned = new Set([...Object.values(picks), ...Object.values(extras)].map((p) => p.id));
    const dealt = packs[key]?.some((p) => owned.has(p.id)) ? undefined : packs[key];
    if (!dealt) setPacks({ ...packs, [key]: dealPack(key) });
    setRevealed(dealt ? dealt.length : 0);
    setTorn(!!dealt);
    setTarget(key);
  }

  /** Un rival: el mejor de un sobre de `pick` cartas para cada puesto, y su banquillo y su reserva. */
  const rivalSquad = (pick: number, skip: Set<string>) => {
    const best = (want: Want) => {
      const options = drawOptions(pool, rating, Array<Want>(pick).fill(want), skip, PACK_ODDS, pick > 2 ? 0.35 : 0, Math.random, pick > 2 ? 0.2 : 0, pick > 2 ? 0.25 : 0);
      const top = options.sort((a, b) => rating(b) - rating(a))[0];
      if (top) skip.add(top.id);
      return top;
    };
    const xi: Record<string, GamePlayer> = {};
    for (const slot of slots) {
      const p = best(slot.spot!);
      if (p) xi[slot.id] = p;
    }
    return {
      xi,
      bench: BENCH.map(best).filter(Boolean),
      reserve: RIVAL_RESERVE.map(best).filter(Boolean),
    };
  };

  const starter = (p: GamePlayer): Starter => ({ id: p.id, position: p.position, rating: rating(p), card: p });

  /** Los tres rivales del torneo: de cada vez, un sobre más grande para escoger. */
  const buildRivals = () => {
    const skip = new Set<string>();
    return [1, 2, 3].map((pick): Rival & { players: GamePlayer[] } => {
      const squad = rivalSquad(pick, skip);
      const starSlot = slots.filter((s) => squad.xi[s.id]).sort((a, b) => rating(squad.xi[b.id]) - rating(squad.xi[a.id]))[0]?.id;
      const star = squad.xi[starSlot!];
      return {
        name: t('XI de {name}', { name: star.name.split(' ').slice(-1)[0] }),
        level: level(squad.xi, starSlot, [...squad.bench, ...squad.reserve]),
        chemistry: chemistryOf(squad.xi, slots).total,
        star,
        starRating: rating(star),
        xi: Object.values(squad.xi).map(starter),
        players: [...Object.values(squad.xi), ...squad.bench, ...squad.reserve],
      };
    });
  };

  /** Nivel de una plantilla: los titulares cuentan entero (el capitán doble) y el banquillo y la reserva, a medias. */
  const level = (xi: Record<string, GamePlayer>, lead: string | undefined, subs: GamePlayer[]) =>
    squadLevel([
      ...slots.filter((s) => xi[s.id]).map((s) => ({ rating: rating(xi[s.id]), weight: s.id === lead ? 2 : 1 })),
      ...subs.map((p) => ({ rating: rating(p), weight: 0.5 })),
    ]);
  const subsOf = (list: Record<string, GamePlayer>) => [...BENCH.map((_, i) => list[benchKey(i)]), ...Array.from({ length: RESERVE }, (_, i) => list[reserveKey(i)])].filter(Boolean);
  const begin = () => {
    setRivals(buildRivals());
    setWins(0);
    setOut(false);
    setPicks({});
    setExtras({});
    setPacks({});
    setCaptain(undefined);
    setTarget(undefined);
    setTaken(undefined);
    setWalkout(undefined);
    setSwap(undefined);
    setFinishing(false);
    setFinished(false);
    setStarted(true);
  };

  /** El hueco del capitán: el de su puesto (o el más parecido), y de esos el más céntrico */
  const seatOf = (p: GamePlayer) => {
    const order: Record<Fit, number> = { green: 0, orange: 1, red: 2 };
    return slots.filter((s) => s.role !== 'POR').sort((a, b) => order[fitIn(p, a)] - order[fitIn(p, b)] || Math.abs(a.x - 50) - Math.abs(b.x - 50) || a.y - b.y)[0]?.id;
  };

  const choose = (p: GamePlayer) => {
    if (!target || taken || revealed < pack.length) return;
    let nextPicks = picks;
    let nextExtras = extras;
    let lead = captain;
    if (target === 'captain') {
      lead = seatOf(p);
      if (!lead) return;
      nextPicks = { ...picks, [lead]: p };
    } else if (slots.some((s) => s.id === target)) {
      nextPicks = { ...picks, [target]: p };
    } else {
      nextExtras = { ...extras, [target]: p };
    }
    setTaken(p);
    setSwap(undefined);
    setPicks(nextPicks);
    setExtras(nextExtras);
    if (target === 'captain') setCaptain(lead);
    const big = rating(p) >= 90;
    celebrate(big ? 'goal' : 'pick', big);

    if (Object.keys(nextPicks).length + Object.keys(nextExtras).length === total) {
      offerBest(level(nextPicks, lead, subsOf(nextExtras)));
    }
    // Un instante para ver quién entra y se cierra el sobre
    close.current = setTimeout(() => {
      setTarget(undefined);
      setTaken(undefined);
    }, PICKED_MS);
  };

  /** Una ronda del torneo terminada: ganar da monedas y la final, la copa; perder deja fuera. */
  const onResult = (round: Round, won: boolean) => {
    if (won) {
      setWins((w) => w + 1);
      award(ROUND_COINS[round]);
      if (round === 'final') {
        setCups((n) => n + 1);
        setPrizes((n) => n + 1);
      }
    } else {
      setOut(true);
      award(CONSOLATION);
    }
  };

  const again = () => {
    clearTimeout(close.current);
    const next = shuffle([...DRAFT_SHAPE_NAMES]).slice(0, OFFERED);
    setOffered(next);
    setShape(next[0]);
    setStarted(false);
    setPicks({});
    setExtras({});
    setPacks({});
    setCaptain(undefined);
    setTarget(undefined);
    setTaken(undefined);
    setWalkout(undefined);
    setSwap(undefined);
    setFinishing(false);
    setFinished(false);
    setWins(0);
    setOut(false);
  };

  const mine = level(picks, captain, subsOf(extras));
  const links = chemistryOf(picks, slots);
  /** Mientras quede torneo por jugar se pueden hacer cambios */
  const open4swap = !!captain && !out && wins < 3;

  const playerAt = (key: string) => picks[key] ?? extras[key];
  const onPitch = (key: string) => slots.some((s) => s.id === key);
  /** Lo que hay en `from` pasa a `to`: si los dos están ocupados se cambian y, si no, se muda. El color dice cómo queda en su sitio. */
  const move = (from: string, to: string) => {
    const a = playerAt(from);
    const b = playerAt(to);
    setSwap(undefined);
    if (!a || from === to) return;
    const nextPicks = { ...picks };
    const nextExtras = { ...extras };
    const put = (at: string, p?: GamePlayer) => {
      const list = onPitch(at) ? nextPicks : nextExtras;
      if (p) list[at] = p;
      else delete list[at];
    };
    put(to, a);
    put(from, b);
    // El brazalete se va con el capitán si cambia de sitio dentro del once
    const lead = captain === from && onPitch(to) ? to : captain === to && b && onPitch(from) ? from : captain;
    setPicks(nextPicks);
    setExtras(nextExtras);
    setCaptain(lead);
    play('card');
    vibrate(20);
    if (done) offerBest(level(nextPicks, lead, subsOf(nextExtras)));
  };
  dropped.current = move;
  /** Dos toques, un cambio: primero quién y luego dónde */
  const tap = (key: string) => {
    if (!swap || swap === key) return setSwap(swap ? undefined : key);
    move(swap, key);
  };
  /** Un hueco libre: con alguien elegido, se muda ahí; si no, se abre su sobre */
  const empty = (key: string) => (swap ? move(swap, key) : open(key));
  const carried = drag ? playerAt(drag.from) : undefined;

  const nodesOf = (lineup: Record<string, GamePlayer>, lead?: string) => {
    const nodes: Record<string, PitchNode> = {};
    for (const s of slots) {
      const p = lineup[s.id];
      if (p) nodes[s.id] = { name: p.name, custom: <PitchCard landing={!!taken && !!target} key={p.id} player={p} rating={rating(p)} slot={s} captain={s.id === lead} chemistry={links.each.get(p.id) ?? 0} selected={swap === s.id || drag?.over === s.id} lifted={drag?.from === s.id} onGrab={open4swap ? grab(s.id, 'y') : undefined} /> };
    }
    return nodes;
  };

  /** Las líneas del campo: entre vecinos, según lo que compartan */
  const placed = lineup(picks, slots);
  const pitchLinks = neighbours(slots).map(([from, to]) => {
    const a = placed[from];
    const b = placed[to];
    return { from, to, tone: a && b ? linkBetween(a, b) : ('empty' as const) };
  });

  if (!started) {
    return <DraftIntro value={shape} options={offered} onChange={setShape} onConfirm={begin} onExit={() => go('draft')} />;
  }

  const slotOpen = target ? slots.find((s) => s.id === target) : undefined;
  const title = !target ? '' : target === 'captain' ? t('Elige a tu capitán')
    : target.startsWith('reserve-') ? t('Elige a quien quieras de reserva')
    : t(PICK[slotOpen ? slotOpen.spot! : BENCH[Number(target.slice(6))]]);
  const kicker = !target ? '' : target === 'captain' ? t('Capitán') : target.startsWith('bench-') ? t('Banquillo') : target.startsWith('reserve-') ? t('Reserva') : t('Titulares');

  return (
    // En el ordenador, el campo tan grande como deje el alto de la ventana y al lado todo lo demás, con aire
    <div className="space-y-3 pc:grid pc:grid-cols-[minmax(0,min(32rem,calc((100dvh-9rem)*0.64)))_minmax(22rem,1fr)] pc:grid-rows-[auto_auto_auto_auto_1fr] pc:items-start pc:gap-x-6 pc:gap-y-5 pc:space-y-0 grande:gap-x-10">
      <div className="pc:col-start-2 pc:row-start-1">
        <DraftBoard rating={mine} chemistry={links.total} filled={filled} total={total} />
        {!!captain && (
          <p role="status" className="mt-3 text-center text-sm font-bold text-volt pc:text-left pc:text-base">
            {swap ? t('Toca otro jugador o un hueco para ponerlo ahí.') : done ? t('Toca o arrastra jugadores para cambiarlos.') : t('Toca un hueco para abrir su sobre.')}
            {!swap && !done && filled > 1 && <span className="mt-0.5 block text-[11px] text-muted">{t('Mantén un jugador y arrástralo para cambiarlo de sitio.')}</span>}
          </p>
        )}
        {done && !finished && (
          <div ref={finish} className="mt-3">
            <Button className="w-full !min-h-14 !text-lg uppercase" onClick={() => { setSwap(undefined); setFinishing(true); }}>
              <Check {...ICON} size={22} />
              {t('Finalizar draft')}
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-3 pc:sticky pc:top-2 pc:col-start-1 pc:row-span-5 pc:row-start-1">
        <TacticalPitch
          tall
          links={pitchLinks}
          slots={slots}
          nodes={nodesOf(picks, captain)}
          onSlot={open4swap ? (slot) => (picks[slot.id] ? tap(slot.id) : empty(slot.id)) : undefined}
          drop={open4swap}
          active={drag?.over ?? slotOpen?.id}
          pulse={!!captain && !target && !done}
        />
      </div>

      <div className="pc:col-start-2">
        <Depth
          label={t('Banquillo')}
          cards={BENCH.map((_, i) => extras[benchKey(i)])}
          blanks={BENCH.map((role) => t(role))}
          target={target}
          keys={BENCH.map((_, i) => benchKey(i))}
          onOpen={open4swap ? empty : undefined}
          onTap={open4swap ? tap : undefined}
          onGrab={open4swap ? (key) => grab(key, 'x') : undefined}
          selected={drag?.over ?? swap}
          lifted={drag?.from}
          rating={rating}
          count={BENCH.length}
        />
      </div>
      <div className="pc:col-start-2">
        <Depth
          label={t('Reserva')}
          cards={Array.from({ length: RESERVE }, (_, i) => extras[reserveKey(i)])}
          blanks={Array.from({ length: RESERVE }, () => '+')}
          target={target}
          keys={Array.from({ length: RESERVE }, (_, i) => reserveKey(i))}
          onOpen={open4swap ? empty : undefined}
          onTap={open4swap ? tap : undefined}
          onGrab={open4swap ? (key) => grab(key, 'x') : undefined}
          selected={drag?.over ?? swap}
          lifted={drag?.from}
          rating={rating}
          count={RESERVE}
        />
      </div>

      {done && finished && (
        <div ref={result} className="pc:col-start-2">
          <DraftTournament mine={mine} chemistry={links.total} shape={shape} squad={slots.flatMap((s) => (picks[s.id] ? [starter(picks[s.id])] : []))} rivals={rivals} wins={wins} out={out} cups={cups} prizes={prizes} onPrize={() => setPrizeOpen(true)} onResult={onResult} onAgain={again} />
          <ChampionPack open={prizeOpen} onClose={() => setPrizeOpen(false)} />
        </div>
      )}

      {finishing && (
        <DraftFinish
          rating={mine}
          chemistry={links.total}
          stars={[...Object.values(picks), ...Object.values(extras)].sort((a, b) => rating(b) - rating(a)).slice(0, 5).map((p) => ({ player: p, rating: rating(p) }))}
          onDone={() => { setFinishing(false); setFinished(true); }}
        />
      )}

      {/* La carta que va en la mano */}
      {drag && carried && createPortal(
        <div aria-hidden className="pointer-events-none fixed z-[90]" style={{ left: drag.x - Math.max(drag.width, 68) / 2, top: drag.y - Math.max(drag.width, 68) * 0.95, width: Math.max(drag.width, 68) }}>
          <div className="rotate-3 scale-110 drop-shadow-[0_16px_18px_rgb(0_0_0/0.75)]">
            <DraftCard player={carried} rating={rating(carried)} />
          </div>
        </div>,
        document.body,
      )}

      {target && pack.length > 0 && (
        <PackOverlay
          kicker={kicker}
          title={title}
          count={Math.min(filled + (taken ? 0 : 1), total)}
          total={total}
          pack={pack}
          // Cada sobre empieza sin ninguna carta mirada
          key={target}
          seat={(p) => (target === 'captain' ? slots.find((x) => x.id === seatOf(p)) : slots.find((x) => x.id === target))}
          revealed={revealed}
          taken={taken}
          torn={torn}
          rating={rating}
          bonus={slots.some((s) => s.id === target) && !picks[target] ? (p) => chemistryOf({ ...picks, [target]: p }, slots).total - links.total : undefined}
          onPick={choose}
          // Al saltar la apertura no se salta a las leyendas
          onSkip={() => {
            if (!torn) return setTorn(true);
            if (revealed >= pack.length) return;
            const icon = pack.findIndex((_, n) => n >= revealed && showpiece(pack[turn(n)], turn(n)));
            setRevealed(icon < 0 ? pack.length : icon);
          }}
          onClose={target === 'captain' ? undefined : () => { if (taken) return; setWalkout(undefined); setTarget(undefined); }}
        />
      )}

      {walkout && target && (
        <DraftWalkout
          key={walkout.id}
          player={walkout}
          rating={rating(walkout)}
          onDone={() => { setWalkout(undefined); setRevealed((n) => n + 1); }}
        />
      )}
    </div>
  );
}

/** La carta completa sobre el césped, con su puesto debajo en verde, naranja o rojo. La química se ve en las líneas. */
function PitchCard({ player, rating, slot, captain, chemistry: points, selected, landing, lifted, onGrab }: { player: GamePlayer; rating: number; slot: Slot; captain: boolean; chemistry: number; selected: boolean; /** Recién elegida, con el sobre aún delante */ landing: boolean; /** Va en la mano */ lifted: boolean; onGrab?: (e: ReactPointerEvent<HTMLElement>) => void }) {
  const fit = fitIn(player, slot);
  return (
    <motion.span
      initial={{ y: -60, scale: 1.7, opacity: 0 }}
      animate={{ y: 0, scale: selected ? 1.14 : 1, opacity: lifted ? 0.3 : 1 }}
      transition={{ type: 'spring', stiffness: 310, damping: 23, delay: landing ? (PICKED_MS * 0.7) / 1000 : 0 }}
      onPointerDown={onGrab}
      className={`relative block w-full rounded-lg drop-shadow-[0_8px_8px_rgb(0_0_0/0.65)] ${onGrab ? 'cursor-grab touch-pan-y' : ''} ${selected ? 'ring-2 ring-volt shadow-[0_0_24px_rgb(0_245_140/0.8)]' : ''}`}
    >
      <DraftCard player={player} rating={rating} />
      {captain && <span aria-label={t('Capitán')} className="display absolute -top-2 left-1/2 z-10 grid size-5 -translate-x-1/2 place-items-center rounded-full border border-night bg-gold text-[12px] text-night shadow-[0_0_14px_rgb(245_183_59/0.9)]">C</span>}
      <b aria-label={`${t(SPOT_LABEL[slot.spot!])}: ${t(FIT_TEXT[fit])}. ${t('Química')} ${points}/${MAX_PLAYER}`} className="display mx-auto -mt-1 block w-fit rounded-full border border-night px-1.5 text-[10px] leading-[14px] text-night transition-colors duration-500" style={{ background: FIT_COLOR[fit] }}>{t(SPOT_LABEL[slot.spot!])}</b>
    </motion.span>
  );
}

/** Una fila de suplentes: cada hueco vacío se toca para abrir su sobre y el abierto se marca. */
function Depth({ label, cards, blanks, keys, target, onOpen, onTap, onGrab, selected, lifted, rating, count }: {
  label: string;
  cards: (GamePlayer | undefined)[];
  blanks: string[];
  keys: string[];
  target?: string;
  /** Sin él, los huecos no se pueden tocar */
  onOpen?: (key: string) => void;
  /** Tocar un fichado, para cambiarlo */
  onTap?: (key: string) => void;
  selected?: string;
  /** El hueco cuya carta va en la mano */
  lifted?: string;
  /** Coger un fichado para arrastrarlo */
  onGrab?: (key: string) => (e: ReactPointerEvent<HTMLElement>) => void;
  rating: (p: GamePlayer) => number;
  count: number;
}) {
  return (
    <div>
      <p className="px-1 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-muted pc:text-xs">{label}</p>
      {/* Del mismo tamaño que las cartas del campo: así no hay que bajar tanto */}
      <ul data-row className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1.5 pc:grid pc:grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] pc:gap-3 pc:overflow-visible grande:grid-cols-7">
        {Array.from({ length: count }, (_, i) => cards[i]).map((p, i) => (
          <li key={keys[i]} data-drop={onOpen ? keys[i] : undefined} className="w-16 shrink-0 pc:w-auto pc:max-w-28">
            {p ? (
              <motion.button
                key={p.id}
                type="button"
                onClick={() => onTap?.(keys[i])}
                onPointerDown={onGrab?.(keys[i])}
                disabled={!onTap}
                aria-label={`${label}: ${p.name}`}
                aria-pressed={selected === keys[i]}
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: selected === keys[i] ? 1.06 : 1, opacity: lifted === keys[i] ? 0.3 : 1 }}
                transition={spring}
                className={`block w-full rounded-lg disabled:!cursor-default ${onGrab ? 'touch-pan-x' : ''} ${selected === keys[i] ? 'ring-2 ring-volt shadow-[0_0_18px_rgb(0_245_140/0.6)]' : ''}`}
              >
                <DraftCard player={p} rating={rating(p)} />
              </motion.button>
            ) : (
              <button
                type="button"
                onClick={() => onOpen?.(keys[i])}
                disabled={!onOpen}
                aria-label={`${label}: ${blanks[i]}`}
                className={`display grid w-full place-items-center rounded-lg border border-dashed text-sm ${target === keys[i] || selected === keys[i] ? 'border-volt bg-volt/25 text-volt' : onOpen ? 'animate-pulse border-volt/60 bg-volt/10 text-volt motion-reduce:animate-none' : 'border-white/20 bg-black/20 text-white/40'}`}
                style={{ aspectRatio: '64 / 92' }}
              >
                {blanks[i]}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
