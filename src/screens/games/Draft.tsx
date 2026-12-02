/*
 * Draft estilo FIFA: eliges una de cinco formaciones, luego a tu capitán y después tocas el hueco
 * que quieras (un titular, el banquillo o la reserva) para abrir su sobre de cinco cartas en una fila.
 * Cada hueco tiene un solo sobre: sin tiradas de repuesto. Todo el plantel cuenta para el nivel final.
 */
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Hud } from '../../components/gamekit';
import { DraftCard } from '../../components/DraftCard';
import { DraftTournament, type Rival } from '../../components/DraftTournament';
import { DraftIntro } from '../../components/DraftIntro';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { ICON } from '../../components/ui';
import { DRAFT_SHAPES, DRAFT_SHAPE_NAMES, type DraftShape, type Role } from '../../data/formations';
import { groupOf, isLegend, type GamePlayer } from '../../data/pools';
import { m, t } from '../../i18n';
import { castFrom, useBest, useRarity, useRewards, type useGamePlayers } from '../../lib/arcade';
import { useStored } from '../../lib/storage';
import { shuffle, spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, vibrate } from '../../lib/fx';
import { play } from '../../lib/audio';
import { packFor } from '../../logic/modes';
import { ratingOf, squadLevel } from '../../logic/tiers';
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

/** El reverso de una carta sin abrir. */
function Back() {
  return (
    <div
      className="relative grid w-full place-items-center overflow-hidden rounded-[9px] border border-white/20"
      style={{ aspectRatio: '64 / 90', background: 'linear-gradient(160deg, #1b2a4a, #0b1020 55%, #1b2a4a)' }}
    >
      <span aria-hidden className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #ffffff22 0 5px, transparent 5px 11px)' }} />
      <img src="./icon.svg" alt="" className="relative w-[55%] rounded-lg opacity-90" />
      <span aria-hidden className="shine absolute inset-0" />
    </div>
  );
}

/** El sobre abierto sobre el campo: cinco cartas en una fila que se destapan de una en una. */
function PackOverlay({ kicker, title, count, total, pack, revealed, taken, rating, onPick, onSkip, onClose }: {
  kicker: string;
  title: string;
  count: number;
  total: number;
  pack: GamePlayer[];
  revealed: number;
  taken?: GamePlayer;
  rating: (p: GamePlayer) => number;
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

        {/* Las cinco cartas en una sola fila: entran de una en una desde el centro y se dan la vuelta */}
        <ul className="mt-6 grid grid-cols-5 gap-1 pc:mt-10 pc:gap-5" onClick={onSkip}>
          {pack.map((p, i) => {
            const r = rating(p);
            const mark = taken ? (taken.id === p.id ? 'z-10 scale-125' : 'opacity-0 scale-90') : '';
            return (
              <motion.li
                key={p.id}
                className={`relative transition-[transform,opacity] duration-500 ${mark}`}
                initial={{ opacity: 0, y: 50, scale: 0.6 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ ...spring, delay: 0.12 + i * 0.07 }}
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
  const rarity = useRarity(data.all);
  const rating = (p: GamePlayer) => ratingOf(rarity.get(p.id) ?? 0.5, groupOf(p), isLegend(p.id));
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
  const [, offerBest] = useBest('draft');
  const { award } = useRewards();
  const art = useArt();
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

  // Las cartas se dan la vuelta de una en una
  useEffect(() => {
    if (!pack.length || revealed >= pack.length) return;
    const card = pack[revealed];
    const timer = setTimeout(() => {
      setRevealed((n) => n + 1);
      // Las cartas de nivel top y las leyendas suenan un poco más
      const big = isLegend(card.id) || rating(card) >= 90;
      play(big ? 'goal' : 'card');
      if (big) vibrate([30, 40, 60]);
    }, revealed === 0 ? 350 : 300);
    return () => clearTimeout(timer);
  }, [target, pack, revealed]);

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
    return shuffle(cards).sort((a, b) => rating(a) - rating(b));
  };

  /** Abrir el sobre de un hueco: la primera vez se reparte, y las siguientes salen las mismas cartas. */
  function open(key: string) {
    if (taken) return;
    const dealt = packs[key];
    if (!dealt) setPacks({ ...packs, [key]: dealPack(key) });
    setRevealed(dealt ? dealt.length : 0);
    setTarget(key);
  }

  /** Un rival: el mejor de un sobre de `pick` cartas para cada puesto, y su banquillo y su reserva. */
  const rivalSquad = (pick: number, skip: Set<string>) => {
    const best = (role: string) => {
      const top = [...packFor(pool, role, skip, pick)].sort((a, b) => rating(b) - rating(a))[0];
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

  /** Los tres rivales del torneo: de cada vez, un sobre más grande para escoger. */
  const buildRivals = () => {
    const skip = new Set<string>();
    return [2, 3, 5].map((pick): Rival & { players: GamePlayer[] } => {
      const squad = rivalSquad(pick, skip);
      const starSlot = slots.filter((s) => squad.xi[s.id]).sort((a, b) => rating(squad.xi[b.id]) - rating(squad.xi[a.id]))[0]?.id;
      const star = squad.xi[starSlot!];
      return {
        name: t('XI de {name}', { name: star.name.split(' ').slice(-1)[0] }),
        level: level(squad.xi, starSlot, [...squad.bench, ...squad.reserve]),
        star,
        starRating: rating(star),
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
      if (round === 'final') setCups((n) => n + 1);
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
    setWins(0);
    setOut(false);
  };

  const mine = level(picks, captain, subsOf(extras));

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

  const slotOpen = target ? slots.find((s) => s.id === target) : undefined;
  const title = !target ? '' : target === 'captain' ? t('Elige a tu capitán')
    : target.startsWith('reserve-') ? t('Elige a quien quieras de reserva')
    : t(PICK[slotOpen ? slotOpen.role : BENCH[Number(target.slice(6))]]);
  const kicker = !target ? '' : target === 'captain' ? t('Capitán') : target.startsWith('bench-') ? t('Banquillo') : target.startsWith('reserve-') ? t('Reserva') : t('Titulares');

  return (
    <div className="space-y-3 pc:grid pc:grid-cols-[22rem_minmax(0,1fr)] pc:items-start pc:gap-x-8 pc:gap-y-3 pc:space-y-0">
      <div className="pc:col-start-2 pc:row-start-1">
        <Hud items={[{ label: t('Tu nivel'), value: mine, tone: 'volt' }, { label: t('Fichajes'), value: filled, of: total, tone: 'muted' }, { label: t('Ronda'), value: done ? Math.min(wins + (out ? 0 : 1), 3) : '–', of: done ? 3 : undefined, tone: 'crimson' }]} />
        {!done && !!captain && <p className="mt-3 text-center text-sm font-bold text-volt pc:text-left">{t('Toca un hueco para abrir su sobre.')}</p>}
      </div>

      <div className="space-y-3 pc:col-start-1 pc:row-span-5 pc:row-start-1">
        <TacticalPitch
          slots={slots}
          nodes={nodesOf(picks, captain)}
          onSlot={captain && !done ? (slot) => !picks[slot.id] && open(slot.id) : undefined}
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
          onOpen={captain && !done ? open : undefined}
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
          onOpen={captain && !done ? open : undefined}
          rating={rating}
          count={RESERVE}
        />
      </div>

      {done && (
        <div ref={result} className="pc:col-start-2">
          <DraftTournament mine={mine} shape={shape} rivals={rivals} wins={wins} out={out} cups={cups} onResult={onResult} onAgain={again} />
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
          rating={rating}
          onPick={choose}
          onSkip={() => revealed < pack.length && setRevealed(pack.length)}
          onClose={target === 'captain' ? undefined : () => !taken && setTarget(undefined)}
        />
      )}
    </div>
  );
}

/** Una fila de suplentes: cada hueco vacío se toca para abrir su sobre y el abierto se marca. */
function Depth({ label, cards, blanks, keys, target, onOpen, rating, count }: {
  label: string;
  cards: (GamePlayer | undefined)[];
  blanks: string[];
  keys: string[];
  target?: string;
  /** Sin él, los huecos no se pueden tocar */
  onOpen?: (key: string) => void;
  rating: (p: GamePlayer) => number;
  count: number;
}) {
  return (
    <div>
      <p className="px-1 pb-1 text-[10px] font-extrabold uppercase tracking-widest text-muted">{label}</p>
      <ul className="grid grid-cols-4 gap-1.5">
        {Array.from({ length: count }, (_, i) => cards[i]).map((p, i) => (
          <li key={keys[i]}>
            {p ? (
              <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}>
                <DraftCard player={p} rating={rating(p)} />
              </motion.div>
            ) : (
              <button
                type="button"
                onClick={() => onOpen?.(keys[i])}
                disabled={!onOpen}
                aria-label={`${label}: ${blanks[i]}`}
                className={`display grid w-full place-items-center rounded-lg border border-dashed text-sm ${target === keys[i] ? 'border-volt bg-volt/15 text-volt' : onOpen ? 'animate-pulse border-volt/60 bg-volt/10 text-volt motion-reduce:animate-none' : 'border-white/20 bg-black/20 text-white/40'}`}
                style={{ aspectRatio: '64 / 90' }}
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
