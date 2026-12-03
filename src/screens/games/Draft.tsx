/*
 * Draft estilo FIFA: eliges una de cinco formaciones, luego a tu capitán y después tocas el hueco
 * que quieras (un titular, el banquillo o la reserva) para abrir su sobre de cinco cartas en una fila.
 * Cada hueco tiene un solo sobre: sin tiradas de repuesto. Todo el plantel cuenta para el nivel y los
 * titulares se dan química por club, país y liga. Las leyendas salen con su propia puesta en escena.
 */
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { DraftBoard } from '../../components/DraftBoard';
import { ChampionPack, usePrizes } from '../../components/ChampionPack';
import { DraftPack } from '../../components/DraftPack';
import { DraftCard } from '../../components/DraftCard';
import { DraftTournament, type Rival, type Starter } from '../../components/DraftTournament';
import { DraftIntro } from '../../components/DraftIntro';
import { DraftWalkout } from '../../components/DraftWalkout';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { ICON } from '../../components/ui';
import { DRAFT_SHAPES, DRAFT_SHAPE_NAMES, type DraftShape, type Role } from '../../data/formations';
import { groupOf, isLegend, type GamePlayer } from '../../data/pools';
import { m, t } from '../../i18n';
import { castFrom, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { teamById } from '../../data/teams';
import { useStored } from '../../lib/storage';
import { shuffle, spring } from '../../lib/core';
import { celebrate, vibrate } from '../../lib/fx';
import { play } from '../../lib/audio';
import { chemistry, linkBetween, neighbours, type Mate } from '../../logic/chemistry';
import { CAPTAIN_ODDS, drawPack, PACK_ODDS, ratingsFor } from '../../logic/ratings';
import { squadLevel } from '../../logic/tiers';
import { CONSOLATION, ROUND_COINS, type Round } from '../../logic/tournament';

export function Draft({ go }: ScreenProps) {
  return (
    <GameShell title={t('Draft')} kicker={t('Monta tu once con sobres')} go={go} only="todo" wide>
      {(data) => <Play data={data} go={go} />}
    </GameShell>
  );
}

const PACK = 5;
/** Un suplente de cada puesto, y tres de reserva para quien quieras */
const BENCH: Role[] = ['POR', 'DEF', 'MED', 'DEL'];
const RESERVE = 3;
const OFFERED = 5;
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

/** Cada hueco se llama de una forma: 'captain', el id de su puesto en el campo, 'bench-0'… o 'reserve-0'… */
const benchKey = (i: number) => `bench-${i}`;
const reserveKey = (i: number) => `reserve-${i}`;

/** Lo que cuenta de un jugador para la química */
const mate = (p: GamePlayer): Mate => ({ id: p.id, club: p.team, nation: p.nation, league: groupOf(p), legend: isLegend(p.id) });
const chemistryOf = (xi: Record<string, GamePlayer>) => chemistry(Object.values(xi).map(mate));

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

/** El sobre abierto sobre el campo: cinco cartas en una fila que se destapan de una en una. */
function PackOverlay({ kicker, title, count, total, pack, revealed, taken, torn, rating, bonus, onPick, onSkip, onClose }: {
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
  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#04060a]/95 px-2"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={onClose}
    >
      {/* Un foco de luz sobre las cartas */}
      <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-[70vmax] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: 'radial-gradient(circle, rgb(0 245 140 / 0.14), transparent 62%)' }} />
      {onClose && (
        <button type="button" onClick={onClose} aria-label={t('Cerrar')} className="absolute right-4 top-[calc(env(safe-area-inset-top)+1rem)] grid size-11 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
          <X {...ICON} size={20} />
        </button>
      )}
      <div className="relative w-full max-w-[48rem]" onClick={(e) => e.stopPropagation()}>
        <motion.div className="text-center" initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.1 }}>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-gold">{kicker} · {count}/{total}</p>
          <h2 className="display mt-1 text-3xl uppercase italic leading-tight pc:text-5xl">{title}</h2>
        </motion.div>

        {/* Primero el sobre, que tiembla y revienta; luego salen las cinco: en el móvil, tres arriba y dos abajo */}
        {!torn && <DraftPack tone={kicker} onSkip={onSkip} />}
        {torn && <motion.span aria-hidden className="pointer-events-none fixed inset-0 z-10 bg-white" initial={{ opacity: 0.75 }} animate={{ opacity: 0 }} transition={{ duration: 0.45 }} />}
        <ul className={`mt-5 flex flex-wrap justify-center gap-x-2.5 gap-y-3 pc:mt-10 pc:flex-nowrap pc:gap-5 ${torn ? '' : 'hidden'}`} onClick={onSkip}>
          {torn && pack.map((p, i) => {
            const r = rating(p);
            const mark = taken ? (taken.id === p.id ? 'z-10 scale-125' : 'opacity-0 scale-90') : '';
            const gain = bonus?.(p) ?? 0;
            return (
              <motion.li
                key={p.id}
                className={`relative w-[31%] transition-[transform,opacity] duration-500 pc:w-auto pc:flex-1 ${mark}`}
                initial={{ opacity: 0, y: -120, scale: 0.2, rotate: (i - 2) * 40 }}
                animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 230, damping: 19, delay: i * 0.08 }}
              >
                {revealed > i ? (
                  <motion.button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onPick(p); }}
                    initial={{ rotateY: 90, scale: 0.85 }}
                    animate={{ rotateY: 0, scale: 1 }}
                    transition={spring}
                    whileHover={{ y: -6 }}
                    whileTap={{ scale: 0.94 }}
                    disabled={opening || !!taken}
                    aria-label={`${p.name}, ${r}`}
                    className="relative block w-full disabled:cursor-wait"
                  >
                    <DraftCard player={p} rating={r} />
                  </motion.button>
                ) : (
                  <Back />
                )}
                {gain > 0 && revealed > i && !taken && (
                  <motion.span initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} aria-label={`${t('Química')} +${gain}`} className="display mx-auto mt-1.5 flex w-fit items-center gap-1 rounded-full bg-volt/15 px-2 text-sm text-volt">
                    <span aria-hidden className="size-1.5 rotate-45 bg-volt" />+{gain}
                  </motion.span>
                )}
              </motion.li>
            );
          })}
        </ul>
        <p className={`mt-6 text-center text-[11px] font-extrabold uppercase tracking-widest ${opening ? 'animate-pulse text-gold motion-reduce:animate-none' : 'text-muted'}`}>
          {opening ? t('Abriendo el sobre…') : t('Toca una carta para ficharla')}
        </p>
      </div>
    </motion.div>,
    document.getElementById('app-frame') ?? document.body,
  );
}

function Play({ data, go }: { data: ReturnType<typeof useGamePlayers>; go: ScreenProps['go'] }) {
  const pool = useMemo(() => castFrom(data), [data.all, data.faces]);
  const ratings = useMemo(() => ratingsFor(data.all, (team) => teamById(team).name), [data.all]);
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
  /** El primer jugador tocado para hacer un cambio, y si el último intento no valía */
  const [swap, setSwap] = useState<string>();
  const [denied, setDenied] = useState(false);
  const [prizes, setPrizes] = usePrizes();
  const [prizeOpen, setPrizeOpen] = useState(false);
  const [, offerBest] = useBest('draft');
  const { award } = useRewards();
  const close = useRef<ReturnType<typeof setTimeout>>(undefined);
  const result = useRef<HTMLDivElement>(null);

  const slots = DRAFT_SHAPES[shape];
  const total = slots.length + BENCH.length + RESERVE;
  const filled = Object.keys(picks).length + Object.keys(extras).length;
  const done = started && !!captain && filled === total;
  const pack = target ? packs[target] ?? [] : [];
  const used = new Set([...Object.values(picks), ...Object.values(extras), ...rivals.flatMap((r) => r.players), ...Object.values(packs).flat()].map((p) => p.id));

  useEffect(() => () => clearTimeout(close.current), []);
  // Al ficharse el último, el marcador se asoma solo: en el móvil queda debajo del campo
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => result.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 900);
    return () => clearTimeout(timer);
  }, [done]);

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
    }, 950);
    return () => clearTimeout(timer);
  }, [torn, target]);

  /** Salen a escena las leyendas y, si cierra el sobre, una gran figura */
  const showpiece = (p: GamePlayer, i: number) => isLegend(p.id) || (i === pack.length - 1 && rating(p) >= 89);

  // Las cartas se dan la vuelta de una en una; las grandes salen antes a escena
  useEffect(() => {
    if (!torn || !pack.length || revealed >= pack.length || walkout) return;
    const card = pack[revealed];
    const timer = setTimeout(() => {
      if (showpiece(card, revealed)) return setWalkout(card);
      setRevealed((n) => n + 1);
      // Las cartas de nivel top suenan un poco más
      const big = rating(card) >= 90;
      play(big ? 'goal' : 'card');
      if (big) vibrate([30, 40, 60]);
    }, showpiece(card, revealed) ? 900 : revealed === 0 ? 550 : 330);
    return () => clearTimeout(timer);
  }, [target, pack, revealed, walkout, torn]);

  if (pool.length < 60) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const rolesFor = (key: string): Role[] => {
    if (key === 'captain') return MIX_CAPTAIN;
    if (key.startsWith('reserve-')) return MIX_ANY;
    const role = key.startsWith('bench-') ? BENCH[Number(key.slice(6))] : slots.find((s) => s.id === key)!.role;
    return Array<Role>(PACK).fill(role);
  };

  /** Cinco cartas para ese hueco, de peor a mejor para que lo mejor salga al final; a veces cuela una leyenda. */
  const dealPack = (key: string) => {
    const roles = rolesFor(key);
    const cards = drawPack(pool, rating, roles, used, key === 'captain' ? CAPTAIN_ODDS : PACK_ODDS, 0.22);
    // Casi siempre asoma alguien que enlaza con lo que ya tienes
    const mates = Object.values(picks);
    const spare = cards.flatMap((c, i) => (isLegend(c.id) ? [] : [i]));
    if (spare.length && mates.length && slots.some((s) => s.id === key) && Math.random() < 0.55) {
      const linked = pool.filter((p) => mates.some((x) => x.team === p.team || (!!p.nation && x.nation === p.nation) || groupOf(x) === groupOf(p)));
      const friend = drawPack(linked, rating, [roles[0]], new Set([...used, ...cards.map((c) => c.id)]))[0];
      if (friend) cards[spare[Math.floor(Math.random() * spare.length)]] = friend;
    }
    // La leyenda se deja siempre para el final: es el golpe de efecto
    return shuffle(cards).sort((a, b) => Number(isLegend(a.id)) - Number(isLegend(b.id)) || rating(a) - rating(b));
  };

  /** Abrir el sobre de un hueco: la primera vez se reparte, y las siguientes salen las mismas cartas. */
  function open(key: string) {
    if (taken) return;
    const dealt = packs[key];
    if (!dealt) setPacks({ ...packs, [key]: dealPack(key) });
    setRevealed(dealt ? dealt.length : 0);
    setTorn(!!dealt);
    setTarget(key);
  }

  /** Un rival: el mejor de un sobre de `pick` cartas para cada puesto, y su banquillo y su reserva. */
  const rivalSquad = (pick: number, skip: Set<string>) => {
    const best = (role: string) => {
      const options = drawPack(pool, rating, Array<string>(pick).fill(role), skip, PACK_ODDS, pick > 2 ? 0.35 : 0);
      const top = options.sort((a, b) => rating(b) - rating(a))[0];
      if (top) skip.add(top.id);
      return top;
    };
    const xi: Record<string, GamePlayer> = {};
    for (const slot of slots) {
      const p = best(slot.role);
      if (p) xi[slot.id] = p;
    }
    return {
      xi,
      bench: BENCH.map(best).filter(Boolean),
      reserve: MIX_ANY.slice(1, 1 + RESERVE).map(best).filter(Boolean),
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
        chemistry: chemistryOf(squad.xi).total,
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
    setStarted(true);
  };

  /** El hueco del capitán: el más céntrico de su puesto */
  const seatOf = (p: GamePlayer) => [...slots].filter((s) => s.role === p.position).sort((a, b) => Math.abs(a.x - 50) - Math.abs(b.x - 50) || a.y - b.y)[0]?.id;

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
    celebrate(big ? 'goal' : 'correct', big);

    if (Object.keys(nextPicks).length + Object.keys(nextExtras).length === total) {
      offerBest(level(nextPicks, lead, subsOf(nextExtras)));
    }
    // Un momento para ver a quién has fichado y se cierra el sobre
    close.current = setTimeout(() => {
      setTarget(undefined);
      setTaken(undefined);
    }, 700);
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
    setWins(0);
    setOut(false);
  };

  const mine = level(picks, captain, subsOf(extras));
  const links = chemistryOf(picks);
  /** Mientras quede torneo por jugar se pueden hacer cambios */
  const open4swap = !!captain && !out && wins < 3;

  const playerAt = (key: string) => picks[key] ?? extras[key];
  /** Qué puesto pide un hueco; la reserva admite a cualquiera */
  const roleAt = (key: string) => slots.find((s) => s.id === key)?.role ?? (key.startsWith('bench-') ? BENCH[Number(key.slice(6))] : undefined);
  const fits = (key: string, p: GamePlayer) => !roleAt(key) || roleAt(key) === p.position;

  /** Dos toques, un cambio: titular por suplente, o entre titulares del mismo puesto. */
  const tap = (key: string) => {
    setDenied(false);
    if (!swap || swap === key) return setSwap(swap ? undefined : key);
    const a = playerAt(swap);
    const b = playerAt(key);
    if (!a || !b || !fits(swap, b) || !fits(key, a)) {
      setDenied(true);
      vibrate(60);
      return setSwap(key);
    }
    const nextPicks = { ...picks };
    const nextExtras = { ...extras };
    const put = (at: string, p: GamePlayer) => {
      if (slots.some((s) => s.id === at)) nextPicks[at] = p;
      else nextExtras[at] = p;
    };
    put(swap, b);
    put(key, a);
    // El brazalete se va con el capitán si cambia de sitio dentro del once
    const lead = captain === swap && picks[key] ? key : captain === key && picks[swap] ? swap : captain;
    setPicks(nextPicks);
    setExtras(nextExtras);
    setCaptain(lead);
    setSwap(undefined);
    play('card');
    vibrate(20);
    if (done) offerBest(level(nextPicks, lead, subsOf(nextExtras)));
  };

  const nodesOf = (lineup: Record<string, GamePlayer>, lead?: string) => {
    const nodes: Record<string, PitchNode> = {};
    for (const s of slots) {
      const p = lineup[s.id];
      if (p) nodes[s.id] = { name: p.name, custom: <PitchCard key={p.id} player={p} rating={rating(p)} captain={s.id === lead} chemistry={links.each.get(p.id) ?? 0} selected={swap === s.id} /> };
    }
    return nodes;
  };

  /** Las líneas del campo: entre vecinos, según lo que compartan */
  const pitchLinks = neighbours(slots).map(([from, to]) => {
    const a = picks[from];
    const b = picks[to];
    return { from, to, tone: a && b ? linkBetween(mate(a), mate(b)) : ('empty' as const) };
  });

  if (!started) {
    return <DraftIntro value={shape} options={offered} onChange={setShape} onConfirm={begin} onExit={() => go('juegos')} />;
  }

  const slotOpen = target ? slots.find((s) => s.id === target) : undefined;
  const title = !target ? '' : target === 'captain' ? t('Elige a tu capitán')
    : target.startsWith('reserve-') ? t('Elige a quien quieras de reserva')
    : t(PICK[slotOpen ? slotOpen.role : BENCH[Number(target.slice(6))]]);
  const kicker = !target ? '' : target === 'captain' ? t('Capitán') : target.startsWith('bench-') ? t('Banquillo') : target.startsWith('reserve-') ? t('Reserva') : t('Titulares');

  return (
    <div className="space-y-3 pc:grid pc:grid-cols-[22rem_minmax(0,1fr)] pc:items-start pc:gap-x-8 pc:gap-y-3 pc:space-y-0">
      <div className="pc:col-start-2 pc:row-start-1">
        <DraftBoard rating={mine} chemistry={links.total} filled={filled} total={total} />
        {!!captain && (
          <p role="status" className={`mt-3 text-center text-sm font-bold pc:text-left ${denied ? 'text-crimson' : 'text-volt'}`}>
            {denied ? t('Ese cambio no vale: no juegan en el mismo puesto.') : swap ? t('Toca otro jugador para cambiarlos.') : done ? t('Toca dos jugadores para cambiarlos.') : t('Toca un hueco para abrir su sobre.')}
          </p>
        )}
      </div>

      <div className="space-y-3 pc:col-start-1 pc:row-span-5 pc:row-start-1">
        <TacticalPitch
          tall
          links={pitchLinks}
          slots={slots}
          nodes={nodesOf(picks, captain)}
          onSlot={open4swap ? (slot) => { if (picks[slot.id]) return tap(slot.id); setSwap(undefined); open(slot.id); } : undefined}
          active={slotOpen?.id}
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
          onOpen={open4swap ? (key) => { setSwap(undefined); open(key); } : undefined}
          onTap={open4swap ? tap : undefined}
          selected={swap}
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
          onOpen={open4swap ? (key) => { setSwap(undefined); open(key); } : undefined}
          onTap={open4swap ? tap : undefined}
          selected={swap}
          rating={rating}
          count={RESERVE}
        />
      </div>

      {done && (
        <div ref={result} className="pc:col-start-2">
          <DraftTournament mine={mine} chemistry={links.total} shape={shape} squad={slots.flatMap((s) => (picks[s.id] ? [starter(picks[s.id])] : []))} rivals={rivals} wins={wins} out={out} cups={cups} prizes={prizes} onPrize={() => setPrizeOpen(true)} onResult={onResult} onAgain={again} />
          <ChampionPack open={prizeOpen} onClose={() => setPrizeOpen(false)} />
        </div>
      )}

      {target && pack.length > 0 && (
        <PackOverlay
          kicker={kicker}
          title={title}
          count={Math.min(filled + (taken ? 0 : 1), total)}
          total={total}
          pack={pack}
          revealed={revealed}
          taken={taken}
          torn={torn}
          rating={rating}
          bonus={slots.some((s) => s.id === target) && !picks[target] ? (p) => chemistryOf({ ...picks, [target]: p }).total - links.total : undefined}
          onPick={choose}
          // Al saltar la apertura no se salta a las leyendas
          onSkip={() => {
            if (!torn) return setTorn(true);
            if (revealed >= pack.length) return;
            const icon = pack.findIndex((p, i) => i >= revealed && showpiece(p, i));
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

/** La carta completa sobre el césped, con su química debajo. */
function PitchCard({ player, rating, captain, chemistry: points, selected }: { player: GamePlayer; rating: number; captain: boolean; chemistry: number; selected: boolean }) {
  return (
    <motion.span
      initial={{ y: -60, scale: 1.7, opacity: 0 }}
      animate={{ y: 0, scale: selected ? 1.14 : 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      className={`relative block w-full rounded-lg drop-shadow-[0_8px_8px_rgb(0_0_0/0.65)] ${selected ? 'ring-2 ring-volt shadow-[0_0_24px_rgb(0_245_140/0.8)]' : ''}`}
    >
      <DraftCard player={player} rating={rating} />
      {captain && <span aria-label={t('Capitán')} className="display absolute -top-2 left-1/2 z-10 grid size-5 -translate-x-1/2 place-items-center rounded-full border border-night bg-gold text-[12px] text-night shadow-[0_0_14px_rgb(245_183_59/0.9)]">C</span>}
      <span aria-label={`${t('Química')} ${points}/3`} className="mx-auto -mt-1 flex w-fit items-center gap-1.5 rounded-full border border-white/10 bg-night/90 px-2 py-1">
        {[0, 1, 2].map((i) => <span key={i} aria-hidden className={`size-[7px] rotate-45 transition-colors duration-500 ${i < points ? 'bg-volt shadow-[0_0_7px_rgb(0_245_140)]' : 'bg-white/20'}`} />)}
      </span>
    </motion.span>
  );
}

/** Una fila de suplentes: cada hueco vacío se toca para abrir su sobre y el abierto se marca. */
function Depth({ label, cards, blanks, keys, target, onOpen, onTap, selected, rating, count }: {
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
  rating: (p: GamePlayer) => number;
  count: number;
}) {
  return (
    <div>
      <p className="px-1 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-muted">{label}</p>
      {/* Del mismo tamaño que las cartas del campo: así no hay que bajar tanto */}
      <ul className="flex flex-wrap gap-2">
        {Array.from({ length: count }, (_, i) => cards[i]).map((p, i) => (
          <li key={keys[i]} className="w-16 pc:w-24">
            {p ? (
              <motion.button
                key={p.id}
                type="button"
                onClick={() => onTap?.(keys[i])}
                disabled={!onTap}
                aria-label={`${label}: ${p.name}`}
                aria-pressed={selected === keys[i]}
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: selected === keys[i] ? 1.06 : 1, opacity: 1 }}
                transition={spring}
                className={`block w-full rounded-lg disabled:!cursor-default ${selected === keys[i] ? 'ring-2 ring-volt shadow-[0_0_18px_rgb(0_245_140/0.6)]' : ''}`}
              >
                <DraftCard player={p} rating={rating(p)} />
              </motion.button>
            ) : (
              <button
                type="button"
                onClick={() => onOpen?.(keys[i])}
                disabled={!onOpen}
                aria-label={`${label}: ${blanks[i]}`}
                className={`display grid w-full place-items-center rounded-lg border border-dashed text-sm ${target === keys[i] ? 'border-volt bg-volt/15 text-volt' : onOpen ? 'animate-pulse border-volt/60 bg-volt/10 text-volt motion-reduce:animate-none' : 'border-white/20 bg-black/20 text-white/40'}`}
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
