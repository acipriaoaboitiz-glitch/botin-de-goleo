/*
 * Draft estilo FIFA: eliges una de cinco formaciones, luego a tu capitán y después tocas el hueco
 * que quieras (un titular, el banquillo o la reserva) para abrir su sobre de cinco cartas en una fila.
 * Los fichados se cambian de sitio tocándolos o arrastrándolos; con los 22, se finaliza y se juega el torneo.
 * Cada hueco tiene un solo sobre: sin tiradas de repuesto. Todo el plantel cuenta para el nivel y los
 * titulares se dan química por país y liga. Las leyendas salen con su propia puesta en escena.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { ChartNoAxesColumn, Check, ChevronUp, Link2, Target, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { DraftBoard } from '../../components/DraftBoard';
import { usePrizes, useRunnerPrizes, useSemiPrizes } from '../../components/ChampionPack';
import { CardBack, cardFlare, DraftCard } from '../../components/DraftCard';
import { Flag, TeamCrest } from '../../components/club';
import { countryEs } from '../../data/countries';
import { RowStats } from '../../components/RowStats';
import { PlayerStats } from '../../components/PlayerStats';
import { DraftFinish } from '../../components/DraftFinish';
import { DraftTournament, type Played, type Rival, type Starter } from '../../components/DraftTournament';
import { DraftIntro } from '../../components/DraftIntro';
import { CHAIN_KEY, DraftMissions, MISSIONS_KEY, MissionStrip, useMissions } from '../../components/DraftMissions';
import { claimChain } from '../../logic/chain';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { HelpButton } from '../../components/gamekit';
import { Button, Confirm, ICON } from '../../components/ui';
import { DRAFT_SHAPES, DRAFT_SHAPE_NAMES, shapeParts, SPOT_LABEL, type DraftShape, type Role, type Slot } from '../../data/formations';
import { BenchPanel, Depth, PICK, PitchCard, TeamScreen } from '../../components/squadPieces';
import { groupOf, isTopCard, type GamePlayer } from '../../data/pools';
import { m, t } from '../../i18n';
import { castFrom, today, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { useIdols } from '../../lib/idols';
import { teamById } from '../../data/teams';
import { giftPacks } from '../../lib/myPacks';
import { readStored, useStored, writeStored } from '../../lib/storage';
import { shuffle, spring } from '../../lib/core';
import { celebrate, toast, vibrate } from '../../lib/fx';
import { play } from '../../lib/audio';
import { useCardDrag } from '../../lib/dragCards';
import { linkBetween, MAX_CHEMISTRY, neighbours } from '../../logic/chemistry';
import { BENCH, drawOptions, RESERVE, type Want } from '../../logic/draft';
import { FIT_COLOR, type Fit } from '../../logic/positions';
import { claim, NO_MISSIONS, type MissionLog, type Side } from '../../logic/missions';
import { benchKey, chemistryOf, fitIn, levelOfSquad, lineup, reserveKey } from '../../logic/squad';
import { CAPTAIN_MIN, CAPTAIN_ODDS, PACK_ODDS, cardName, ratingsFor } from '../../logic/ratings';
import { CONSOLATION, prizeFor, ROUND_COINS, ROUNDS, type Round } from '../../logic/tournament';
import { fmtCoins, paid } from '../../logic/arcade';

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

/** Lo que dura la carta elegida en el centro antes de irse al campo, en milisegundos */
const PICKED_MS = 700;

/** El reparto, como en el FUT Draft del EA FC: cada carta llega boca abajo, una tras otra, y se da la vuelta con un brillo */
const DEAL_GAP = 0.13;
const DEAL_FLIP = 0.32;
/** Cuándo queda boca arriba la carta `i` */
const flippedAt = (i: number) => 0.15 + i * DEAL_GAP + DEAL_FLIP + 0.1;
const dealTime = (count: number) => (0.15 + (count - 1) * DEAL_GAP + DEAL_FLIP + 0.5) * 1000;

function Flip({ i, children }: { i: number; children: ReactNode }) {
  const at = 0.15 + i * DEAL_GAP + DEAL_FLIP;
  return (
    <span className="relative block [perspective:800px]">
      {/* La cara: entra de canto cuando el dorso ya se ha girado */}
      <motion.span className="block" initial={{ rotateY: -90 }} animate={{ rotateY: 0 }} transition={{ duration: 0.18, ease: 'easeOut', delay: at }}>
        {children}
      </motion.span>
      <motion.span aria-hidden className="pointer-events-none absolute inset-0 block" initial={{ rotateY: 0 }} animate={{ rotateY: 90 }} transition={{ duration: 0.16, ease: 'easeIn', delay: at - 0.16 }}>
        <CardBack />
      </motion.span>
      {/* El brillo que la cruza al darse la vuelta */}
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden [clip-path:polygon(0_6%,36%_6%,50%_0,64%_6%,100%_6%,100%_76%,50%_100%,0_76%)]">
        <motion.span className="absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-white/55 blur-md will-change-transform" initial={{ x: '-180%' }} animate={{ x: '480%' }} transition={{ duration: 0.45, ease: 'easeOut', delay: at + 0.12 }} />
      </span>
    </span>
  );
}

/** Pantalla de móvil: los sobres se abren en filas */
function useNarrow() {
  const query = '(max-width: 699.98px)';
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const on = () => setNarrow(list.matches);
    list.addEventListener('change', on);
    return () => list.removeEventListener('change', on);
  }, []);
  return narrow;
}

/** El sobre abierto sobre el campo: cinco cartas en una fila que se destapan de una en una; la que tocas entra en el equipo. */
function PackOverlay({ kicker, title, count, total, pack, revealed, taken, torn, rating, bonus, wanted, seat, onPick, onSkip, onClose }: {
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
  /** La carta cuenta para la misión del país de hoy */
  wanted?: (p: GamePlayer) => boolean;
  /** El hueco del campo donde iría cada carta (en el banquillo y la reserva, ninguno) */
  seat: (p: GamePlayer) => Slot | undefined;
  onPick: (p: GamePlayer) => void;
  onSkip: () => void;
  /** Sin él, el sobre no se puede cerrar sin elegir (el del capitán) */
  onClose?: () => void;
}) {
  /** La ficha con todos los atributos de una carta, abierta encima */
  const [info, setInfo] = useState<GamePlayer>();
  useEffect(() => setInfo(undefined), [pack]);
  useEffect(() => {
    if (!onClose || info) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, info]);

  const opening = revealed < pack.length;
  const narrow = useNarrow();
  /** En el PC, como en el EA FC: la carta en la que estás se enciende y tiñe la luz de su color */
  const [focus, setFocus] = useState(0);
  useEffect(() => setFocus(0), [pack]);
  /** Las cartas aún se están repartiendo */
  const [dealing, setDealing] = useState(true);
  useEffect(() => {
    setDealing(true);
    const flips = pack.map((_, i) => setTimeout(() => play('card'), (0.15 + i * DEAL_GAP + DEAL_FLIP) * 1000));
    const done = setTimeout(() => setDealing(false), dealTime(pack.length));
    return () => { flips.forEach(clearTimeout); clearTimeout(done); };
  }, [pack]);
  const lit = torn && !narrow && !opening && !dealing ? pack[taken ? pack.findIndex((p) => p.id === taken.id) : focus] : undefined;
  const glow = lit ? cardFlare(lit, rating(lit)) : '#00f58c';
  useEffect(() => {
    if (!torn || narrow || opening || taken || info) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocus((f) => (f + (e.key === 'ArrowRight' ? 1 : pack.length - 1)) % pack.length);
      } else if (e.key === 'Enter' && pack[focus] && performance.now() - ready.current > 220) {
        e.preventDefault();
        onPick(pack[focus]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [torn, narrow, opening, taken, info, pack, focus, onPick]);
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
      <span aria-hidden className="pointer-events-none fixed left-1/2 top-1/2 size-[70vmax] -translate-x-1/2 -translate-y-1/2 rounded-full transition-[background] duration-300" style={{ background: lit ? `radial-gradient(circle, ${glow}80, ${glow}2e 40%, transparent 68%)` : 'radial-gradient(circle, rgb(0 245 140 / 0.14), transparent 62%)' }} />
      {onClose && (
        <button type="button" onClick={onClose} aria-label={t('Cerrar')} className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-10 grid size-10 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
          <X {...ICON} size={20} />
        </button>
      )}
      <div className="relative m-auto w-full max-w-[48rem] pc:max-w-[clamp(48rem,calc((100dvh-20rem)*3.2),66rem)]" onClick={(e) => e.stopPropagation()}>
        <motion.div className="px-11 text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-gold">{kicker} · {count}/{total}</p>
          <h2 className="display mt-1 text-2xl uppercase italic leading-tight pc:text-4xl">{title}</h2>
        </motion.div>

        {/* Primero el sobre, que tiembla y revienta; luego salen las cinco en una fila */}
        {torn && narrow ? (
          // En el móvil, como en los juegos de sobres: una fila por jugador, la carta a la izquierda y su ficha a la derecha
          <ul className="mt-3 flex flex-col gap-1.5" onClick={onSkip}>
            {pack.map((p, i) => {
              const r = rating(p);
              const on = taken?.id === p.id;
              const gain = bonus?.(p) ?? 0;
              const shown = revealed > i;
              return (
                <motion.li
                  key={p.id}
                  className={`relative flex items-stretch gap-1.5 ${on ? 'z-20' : ''}`}
                  initial={{ opacity: 0, x: 90 }}
                  animate={taken ? (on ? { opacity: 1, x: 0, scale: 1.04 } : { opacity: 0, x: 50 }) : { opacity: 1, x: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 24, opacity: { duration: 0.25 }, delay: dealing && !taken ? 0.15 + i * DEAL_GAP : 0 }}
                >
                  <motion.button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); if (shown && performance.now() - ready.current > 220) onPick(p); }}
                    whileTap={shown && !opening && !taken ? { scale: 0.97 } : undefined}
                    disabled={!shown || opening || !!taken}
                    aria-label={shown ? `${p.name}, ${r}` : undefined}
                    className={`flex min-w-0 flex-1 items-center gap-3 rounded-2xl border p-1.5 pr-3 text-left transition-colors disabled:cursor-default ${on ? 'border-volt bg-volt/15 shadow-[0_0_24px_rgb(0_245_140/0.6)]' : 'border-white/10 bg-[#0c121b]'}`}
                  >
                    <span className="w-[min(24vw,calc((100dvh-14rem)/5*0.7))] shrink-0">
                      {shown ? (
                        <Flip i={i}><DraftCard player={p} rating={r} /></Flip>
                      ) : (
                        <CardBack />
                      )}
                    </span>
                    {shown ? (
                      <motion.span className="min-w-0 flex-1" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25, delay: dealing ? flippedAt(i) : 0 }}>
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className="display min-w-0 flex-1 truncate text-lg uppercase italic leading-tight">{p.name}</span>
                          {!taken && seat(p) && (
                            <span className="display shrink-0 rounded-full border border-night px-2 text-xs leading-5 text-night" style={{ background: FIT_COLOR[fitIn(p, seat(p)!)] }}>
                              {t(SPOT_LABEL[seat(p)!.spot!])}
                            </span>
                          )}
                          {!taken && gain > 0 && (
                            <span aria-label={`${t('Química')} +${gain}`} className="display inline-flex shrink-0 items-center gap-0.5 rounded-full bg-volt/15 px-1.5 text-xs leading-5 text-volt ring-1 ring-volt/40">
                              <Link2 {...ICON} size={12} aria-hidden />+{gain}
                            </span>
                          )}
                          {!taken && wanted?.(p) && <Target {...ICON} size={16} aria-label={t('Cuenta para la misión de hoy')} className="shrink-0 text-gold" />}
                        </span>
                        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-muted">
                          <TeamCrest team={p.team} size={16} />
                          <span className="truncate">{teamById(p.team).name}</span>
                          {p.nation && <Flag nation={p.nation} size={16} />}
                          {p.nation && <span className="truncate">{countryEs(p.nation)}</span>}
                        </span>
                        <RowStats player={p} rating={r} />
                      </motion.span>
                    ) : (
                      <span aria-hidden className="h-5 flex-1 rounded-full bg-white/[0.06]" />
                    )}
                  </motion.button>
                  {shown && !taken && (
                    <motion.button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setInfo(p); }}
                      aria-label={`${t('Atributos')}: ${p.name}`}
                      className="grid w-10 shrink-0 place-items-center rounded-2xl border border-white/10 bg-[#0c121b] text-volt"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.25, delay: dealing ? flippedAt(i) : 0 }}
                    >
                      <ChartNoAxesColumn {...ICON} size={18} />
                    </motion.button>
                  )}
                </motion.li>
              );
            })}
          </ul>
        ) : (
          <ul className={`mt-6 flex justify-center gap-1.5 pc:mt-8 pc:gap-4 ${torn ? '' : 'hidden'}`} onClick={onSkip}>
            {torn && pack.map((p, i) => {
              const r = rating(p);
              const on = taken?.id === p.id;
              const gain = bonus?.(p) ?? 0;
              return (
                <motion.li
                  key={p.id}
                  className={`relative min-w-0 flex-1 ${on ? 'z-20' : ''}`}
                  initial={{ opacity: 0, y: 140, scale: 0.7 }}
                  // La elegida vuela al centro y crece; las demás se apartan
                  animate={taken
                    ? on ? { opacity: 1, x: 0, y: -14, scale: 1.08, rotate: 0 } : { opacity: 0.25, x: 0, y: 0, scale: 0.94, rotate: 0 }
                    : lit ? (lit.id === p.id ? { opacity: 1, x: 0, y: -14, scale: 1.08, rotate: 0 } : { opacity: 1, x: 0, y: 0, scale: 0.94, rotate: 0 }) : { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
                  onMouseEnter={() => setFocus(i)}
                  transition={taken ? { type: 'spring', stiffness: 260, damping: 24, opacity: { duration: 0.25 } } : dealing ? { type: 'spring', stiffness: 260, damping: 24, delay: 0.15 + i * DEAL_GAP } : { type: 'spring', stiffness: 380, damping: 28 }}
                >
                  {/* El foco que la ilumina desde el suelo, como en el EA FC */}
                  {lit?.id === p.id && !taken && <span aria-hidden className="pointer-events-none absolute bottom-4 left-1/2 h-10 w-[130%] -translate-x-1/2 rounded-[50%] blur-xl" style={{ background: glow, opacity: 0.55 }} />}
                  {revealed > i ? (
                    <motion.button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); if (performance.now() - ready.current > 220) onPick(p); }}
                      whileTap={{ scale: 0.92 }}
                      onFocus={() => setFocus(i)}
                      disabled={opening || !!taken}
                      aria-label={`${p.name}, ${r}`}
                      className={`relative block w-full rounded-lg transition-[filter] duration-200 focus-visible:outline-none disabled:cursor-default ${on ? 'drop-shadow-[0_0_18px_rgb(0_245_140/0.9)]' : ''} ${lit && lit.id !== p.id && !taken ? 'brightness-[0.55] saturate-[0.7]' : ''}`}
                      style={lit?.id === p.id && !taken ? { filter: `drop-shadow(0 0 14px ${glow}) drop-shadow(0 0 32px ${glow}99)` } : undefined}
                    >
                      <Flip i={i}><DraftCard player={p} rating={r} /></Flip>
                    </motion.button>
                  ) : (
                    <CardBack />
                  )}
                  {revealed > i && !taken && (
                    // Dónde entraría y cuánta química suma, como en el FUT Draft
                    <motion.span initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: dealing ? flippedAt(i) : 0 }} className="relative mt-2 flex min-h-5 flex-wrap items-center justify-center gap-1">
                      {seat(p) && (
                        <span className="display rounded-full border border-night px-1.5 text-[10px] leading-4 text-night pc:px-2.5 pc:text-sm pc:leading-6" style={{ background: FIT_COLOR[fitIn(p, seat(p)!)] }}>
                          {t(SPOT_LABEL[seat(p)!.spot!])}
                        </span>
                      )}
                      {gain > 0 && (
                        <span aria-label={`${t('Química')} +${gain}`} className="display inline-flex items-center gap-0.5 rounded-full bg-volt/15 px-1.5 text-[11px] leading-4 text-volt ring-1 ring-volt/40 pc:px-2.5 pc:text-base pc:leading-6">
                          <Link2 {...ICON} size={11} aria-hidden />+{gain}
                        </span>
                      )}
                      {wanted?.(p) && <Target {...ICON} size={14} aria-label={t('Cuenta para la misión de hoy')} className="shrink-0 text-gold" />}
                    </motion.span>
                  )}
                </motion.li>
              );
            })}
          </ul>
        )}

        {torn && (
          <div className="mt-3 flex h-14 items-end justify-center pc:mt-6 pc:h-28 lg:h-32">
            {taken ? (
              <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }} className="display pb-1 text-center text-3xl uppercase italic text-volt">{taken.name}</motion.p>
            ) : lit ? (
              // La ficha de la carta encendida, como el panel del EA FC
              <motion.div key={lit.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }} className="flex items-center gap-6 self-start rounded-2xl border bg-[#0c121b]/90 px-5 py-3" style={{ borderColor: `${glow}99`, boxShadow: `0 0 28px ${glow}40` }}>
                <span className="min-w-0 max-w-[24rem]">
                  <span className="flex items-center gap-2">
                    <span className="display truncate text-[1.7rem] uppercase italic leading-tight">{lit.name}</span>
                    {seat(lit) && (
                      <span className="display shrink-0 rounded-full border border-night px-2.5 text-sm leading-6 text-night" style={{ background: FIT_COLOR[fitIn(lit, seat(lit)!)] }}>
                        {t(SPOT_LABEL[seat(lit)!.spot!])}
                      </span>
                    )}
                    {(bonus?.(lit) ?? 0) > 0 && (
                      <span className="display inline-flex shrink-0 items-center gap-0.5 rounded-full bg-volt/15 px-2.5 text-base leading-6 text-volt ring-1 ring-volt/40">
                        <Link2 {...ICON} size={13} aria-hidden />+{bonus!(lit)}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 flex min-w-0 items-center gap-2 text-sm font-bold text-muted">
                    <TeamCrest team={lit.team} size={20} />
                    <span className="truncate">{teamById(lit.team).name}</span>
                    {lit.nation && <Flag nation={lit.nation} size={20} />}
                    {lit.nation && <span className="truncate">{countryEs(lit.nation)}</span>}
                  </span>
                </span>
                <RowStats player={lit} rating={rating(lit)} big />
                <button type="button" onClick={() => setInfo(lit)} aria-label={t('Atributos')} title={t('Atributos')} className="grid size-12 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/[0.06] text-volt hover:bg-white/10">
                  <ChartNoAxesColumn {...ICON} size={22} />
                </button>
                <button type="button" onClick={() => performance.now() - ready.current > 220 && onPick(lit)} className="display flex h-12 shrink-0 items-center gap-2 rounded-xl px-5 text-xl uppercase text-night" style={{ background: glow, boxShadow: `0 0 18px ${glow}80` }}>
                  {t('Fichar')}
                  <kbd aria-hidden className="rounded border border-night/40 px-1.5 font-sans text-xs font-bold">↵</kbd>
                </button>
              </motion.div>
            ) : (
              <p className={`self-start pt-4 text-center text-[11px] font-extrabold uppercase tracking-widest ${opening ? 'animate-pulse text-gold motion-reduce:animate-none' : 'text-muted'}`}>
                {opening ? t('Abriendo el sobre…') : t('Toca un jugador y entra en tu equipo')}
              </p>
            )}
          </div>
        )}
      </div>
      <AnimatePresence>
        {info && (
          <PlayerStats
            key={info.id}
            player={info}
            rating={rating(info)}
            onClose={() => setInfo(undefined)}
            actions={!taken && <Button onClick={() => { const p = info; setInfo(undefined); onPick(p); }}>{t('Fichar')}</Button>}
          />
        )}
      </AnimatePresence>
    </motion.div>,
    document.getElementById('app-frame') ?? document.body,
  );
}

/** El draft a medias, guardado en este dispositivo: salir un momento no lo borra */
const SAVE = 'draft-partida';

interface Saved {
  offered: DraftShape[];
  shape: DraftShape;
  captain?: string;
  picks: Record<string, GamePlayer>;
  extras: Record<string, GamePlayer>;
  rivals: (Rival & { players: GamePlayer[] })[];
  wins: number;
  /** Los sobres ya repartidos: al volver salen las mismas cartas */
  packs: Record<string, GamePlayer[]>;
  finished: boolean;
  match?: Played;
  /** La media de cada carta, por si su jugador ya no está en la app al volver */
  ratings: Record<string, number>;
}

const savedDraft = () => {
  const saved = readStored<Saved | null>(SAVE, null);
  return saved && DRAFT_SHAPES[saved.shape] ? saved : undefined;
};

function Play({ data, go }: { data: ReturnType<typeof useGamePlayers>; go: ScreenProps['go'] }) {
  const cast = useIdols(data);
  const pool = useMemo(() => castFrom(cast), [cast]);
  const ratings = useMemo(() => ratingsFor(cast.all, (team) => teamById(team).name), [cast]);
  const [saved] = useState(savedDraft);
  const rating = (p: GamePlayer) => ratings.get(p.id) ?? saved?.ratings[p.id] ?? 62;
  const [offered, setOffered] = useState<DraftShape[]>(() => saved?.offered ?? shuffle([...DRAFT_SHAPE_NAMES]).slice(0, OFFERED));
  const [shape, setShape] = useState<DraftShape>(() => saved?.shape ?? offered[0]);
  const [started, setStarted] = useState(!!saved);
  const [captain, setCaptain] = useState(saved?.captain);
  const [picks, setPicks] = useState<Record<string, GamePlayer>>(saved?.picks ?? {});
  /** Banquillo y reserva, por hueco */
  const [extras, setExtras] = useState<Record<string, GamePlayer>>(saved?.extras ?? {});
  /** Los tres rivales del torneo, cada uno más fuerte que el anterior */
  const [rivals, setRivals] = useState<(Rival & { players: GamePlayer[] })[]>(saved?.rivals ?? []);
  const [wins, setWins] = useState(saved?.wins ?? 0);
  const [out, setOut] = useState(false);
  /** El partido del torneo que está en juego */
  const [match, setMatch] = useState(saved?.match);
  const [cups, setCups] = useStored<number>('draft-cups', 0);
  /** El hueco abierto y los sobres ya repartidos: al cerrar y volver a abrir salen las mismas cartas */
  const [target, setTarget] = useState<string>();
  const [packs, setPacks] = useState<Record<string, GamePlayer[]>>(saved?.packs ?? {});
  const [revealed, setRevealed] = useState(0);
  /** La carta recién elegida: se queda marcada un momento antes de cerrar el sobre */
  const [taken, setTaken] = useState<GamePlayer>();
  /** Falso mientras el sobre recién abierto aún no ha reventado */
  /** La leyenda que está saliendo a escena */
  /** El primer jugador tocado para hacer un cambio */
  const [swap, setSwap] = useState<string>();
  /** El jugador del que se miran las estadísticas */
  const [viewing, setViewing] = useState<GamePlayer>();
  /** Con los 22, el draft se finaliza con su puesta en escena y entonces sale el torneo */
  const [finishing, setFinishing] = useState(false);
  const [finished, setFinished] = useState(saved?.finished ?? false);
  /** Lo que pasa al soltar una carta arrastrada: se pone al día en cada pintado */
  const dropped = useRef<(from: string, to: string) => void>(undefined);
  const { drag, grab } = useCardDrag((from, to) => dropped.current?.(from, to));
  /** La pestaña de suplentes y reservas, abierta */
  const [dugout, setDugout] = useState(false);
  const [, setPrizes] = usePrizes();
  const [, setRunner] = useRunnerPrizes();
  const [, setSemi] = useSemiPrizes();
  const [, offerBest] = useBest('draft');
  const { award } = useRewards();
  const quests = useMissions();
  const close = useRef<ReturnType<typeof setTimeout>>(undefined);
  const result = useRef<HTMLDivElement>(null);

  const slots = DRAFT_SHAPES[shape];
  const total = slots.length + BENCH.length + RESERVE;
  const filled = Object.keys(picks).length + Object.keys(extras).length;
  const done = started && !!captain && filled === total;
  const pack = target ? packs[target] ?? [] : [];
  const used = new Set([...Object.values(picks), ...Object.values(extras), ...rivals.flatMap((r) => r.players), ...Object.values(packs).flat()].map((p) => p.id));

  /** El banquillo: lo único de fuera del campo que cuenta para la media (la reserva, no) */
  const subsOf = (list: Record<string, GamePlayer>) => BENCH.map((_, i) => list[benchKey(i)]).filter(Boolean);
  /** Lo que las misiones del día miran de este draft */
  const sideNow = (): Side => ({
    nations: slots.flatMap((s) => (picks[s.id] ? [picks[s.id].nation] : [])),
    chemistry: chemistryOf(picks, slots).total,
    rating: levelOfSquad(picks, slots, captain, subsOf(extras), rating),
  });

  /** La misión en cadena: si se cumple, se cobra y sale la siguiente (las del torneo, con las rondas ganadas) */
  const advanceChain = (won?: number) => {
    const level = readStored<number>(CHAIN_KEY, 0);
    const got = claimChain(level, sideNow(), won);
    if (!got.done.length) return;
    writeStored(CHAIN_KEY, got.level);
    award(got.coins);
    // Las difíciles y las épicas dan además un sobre, que va a Mis sobres
    const packs = got.done.flatMap((m) => (m.pack ? [m.pack] : []));
    giftPacks(packs);
    toast(t('¡Misión en cadena cumplida!'), packs.length ? t('+{n} monedas y un sobre en Mis sobres', { n: fmtCoins(paid(got.coins)) }) : t('+{n} monedas', { n: fmtCoins(paid(got.coins)) }), 'gold');
    celebrate('correct', got.done.some((m) => m.tier === 3));
  };

  useEffect(() => () => clearTimeout(close.current), []);
  // Con el draft finalizado se cobran las misiones que cumpla (también si luego se hacen cambios)
  useEffect(() => {
    if (!finished || !cast.ready) return;
    // Se lee y se apunta de una vez: así nunca se paga dos veces
    advanceChain();
    const got = claim(readStored<MissionLog>(MISSIONS_KEY, NO_MISSIONS), today(), sideNow());
    if (!got.coins) return;
    writeStored(MISSIONS_KEY, got.log);
    award(got.coins);
    const all = got.fresh.includes('all');
    // El pleno da además un sobre de oro
    if (all) giftPacks(['elite']);
    toast(all ? t('¡Pleno de misiones!') : t('¡Misión cumplida!'), all ? t('+{n} monedas y un sobre en Mis sobres', { n: fmtCoins(paid(got.coins)) }) : t('+{n} monedas', { n: fmtCoins(paid(got.coins)) }), 'gold');
    celebrate('correct', all);
  }, [finished, cast.ready, picks, extras, captain]);
  // Se guarda cada cambio; el torneo ya terminado (copa o eliminado) no: al volver se empieza otro
  useEffect(() => {
    const cards = [...Object.values(picks), ...Object.values(extras), ...Object.values(packs).flat()];
    writeStored<Saved | null>(SAVE, started && !out && wins < ROUNDS.length
      ? { offered, shape, captain, picks, extras, rivals, wins, packs, finished, match, ratings: Object.fromEntries(cards.map((p) => [p.id, rating(p)])) }
      : null);
  }, [started, offered, shape, captain, picks, extras, rivals, wins, out, packs, finished, match]);
  // Ya finalizado, el torneo a la vista
  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => result.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
    return () => clearTimeout(timer);
  }, [finished]);

  // El primer sobre es el del capitán: se abre solo (y al volver sin haber elegido, con las mismas cartas)
  // Se espera a que estén los ídolos y las cartas de promo: si no, el sobre saldría sin cartas especiales
  useEffect(() => {
    if (started && cast.ready && rivals.length && !captain && !target) open('captain');
  }, [started, captain, cast.ready, rivals.length]);
  // Los rivales, igual: con las cartas especiales ya cargadas
  useEffect(() => {
    if (started && cast.ready && !rivals.length) setRivals(buildRivals());
  }, [started, cast.ready, rivals.length]);

  if (pool.length < 60) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const wantsFor = (key: string): Want[] => {
    // El capitán sale de un sobre con cinco puestos de la formación, sin porteros
    if (key === 'captain') return shuffle(slots.filter((s) => s.role !== 'POR').map((s) => s.spot!)).slice(0, PACK);
    if (key.startsWith('reserve-')) return MIX_ANY;
    const want = key.startsWith('bench-') ? BENCH[Number(key.slice(6))] : slots.find((s) => s.id === key)!.spot!;
    return Array<Want>(PACK).fill(want);
  };

  /** Cinco cartas para ese hueco, mezcladas; a veces cuela una leyenda. */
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
    // En cualquier orden: la mejor no sale siempre en el mismo sitio
    return shuffle(cards);
  };

  /** Abrir el sobre de un hueco: la primera vez se reparte, y las siguientes salen las mismas cartas. */
  function open(key: string) {
    if (taken) return;
    // Un sobre del que ya se fichó (quien salió de él se ha mudado) está gastado: el hueco libre estrena otro
    const owned = new Set([...Object.values(picks), ...Object.values(extras)].map((p) => p.id));
    const dealt = packs[key]?.some((p) => owned.has(p.id)) ? undefined : packs[key];
    if (!dealt) setPacks({ ...packs, [key]: dealPack(key) });
    // Como en el FUT Draft del EA FC: sin sobre ni animaciones, las cinco a la vista desde el principio
    setRevealed(PACK);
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
        level: level(squad.xi, starSlot, squad.bench),
        chemistry: chemistryOf(squad.xi, slots).total,
        star,
        starRating: rating(star),
        xi: Object.values(squad.xi).map(starter),
        players: [...Object.values(squad.xi), ...squad.bench, ...squad.reserve],
      };
    });
  };

  const level = (xi: Record<string, GamePlayer>, lead: string | undefined, subs: GamePlayer[]) => levelOfSquad(xi, slots, lead, subs, rating);
  const begin = () => {
    setRivals(cast.ready ? buildRivals() : []);
    setMatch(undefined);
    setWins(0);
    setOut(false);
    setPicks({});
    setExtras({});
    setPacks({});
    setCaptain(undefined);
    setTarget(undefined);
    setTaken(undefined);
    setSwap(undefined);
    setFinishing(false);
    setFinished(false);
    setDugout(false);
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
    const last = Object.keys(nextPicks).length + Object.keys(nextExtras).length === total;
    close.current = setTimeout(() => {
      setTarget(undefined);
      setTaken(undefined);
      // Abiertos todos los huecos, suena el aviso
      if (last) play('sparkle');
    }, PICKED_MS);
  };

  /** Una ronda del torneo terminada: ganar da monedas y la final, la copa; perder deja fuera. */
  const onResult = (round: Round, won: boolean) => {
    setMatch(undefined);
    if (won) {
      setWins((w) => w + 1);
      advanceChain(wins + 1);
      award(ROUND_COINS[round]);
      if (round === 'final') setCups((n) => n + 1);
    } else {
      setOut(true);
      award(CONSOLATION);
    }
    // El premio en cartas, según dónde se acabe
    const prize = prizeFor(round, won);
    if (prize) ({ champion: setPrizes, runner: setRunner, semi: setSemi })[prize]((n) => n + 1);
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
    setSwap(undefined);
    setFinishing(false);
    setFinished(false);
    setDugout(false);
    setMatch(undefined);
    setWins(0);
    setOut(false);
  };
  /** Tirar el draft y empezar otro: se confirma con un segundo toque */
  const discard = (label: string, className: string) => (
    <Confirm variant="danger" confirm={t('¿Seguro?')} onConfirm={again} className={className}>
      <Trash2 {...ICON} size={18} />
      {label}
    </Confirm>
  );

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
    // Solo se cambian dos jugadores: a un hueco sin abrir no se puede mover a nadie
    if (!a || !b || from === to) return;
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
  /** Un hueco libre: se abre su sobre. Si había alguien elegido para cambiar, solo se suelta */
  const empty = (key: string) => (swap ? setSwap(undefined) : open(key));
  const carried = drag ? playerAt(drag.from) : undefined;

  const nodesOf = (lineup: Record<string, GamePlayer>) => {
    const nodes: Record<string, PitchNode> = {};
    for (const s of slots) {
      const p = lineup[s.id];
      if (p) nodes[s.id] = { name: p.name, custom: <PitchCard delay={taken && target ? (PICKED_MS * 0.7) / 1000 : 0} key={p.id} player={p} rating={rating(p)} slot={s} chemistry={links.each.get(p.id) ?? 0} selected={swap === s.id || drag?.over === s.id} lifted={drag?.from === s.id} onGrab={open4swap ? grab(s.id, 'y') : undefined} /> };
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

  const status = swap ? t('Toca otro jugador para cambiarlos.') : t('Toca o arrastra jugadores para cambiarlos.');
  const subs = Object.keys(extras).length;
  /** Con el once completo y huecos fuera, la pestaña llama la atención */
  const wanted = !done && Object.keys(picks).length === slots.length;

  const pitch = (fill: boolean) => (
    <TacticalPitch
      tall
      fill={fill}
      links={pitchLinks}
      slots={slots}
      nodes={nodesOf(picks)}
      onSlot={open4swap ? (slot) => (picks[slot.id] ? tap(slot.id) : empty(slot.id)) : (slot) => picks[slot.id] && setViewing(picks[slot.id])}
      drop={open4swap}
      active={drag?.over ?? slotOpen?.id}
      pulse={!!captain && !target && !done}
    />
  );

  const row = (label: string, count: number, key: (i: number) => string, blanks: string[], strip: boolean) => (
    <Depth
      label={label}
      strip={strip}
      cards={Array.from({ length: count }, (_, i) => extras[key(i)])}
      blanks={blanks}
      target={target}
      keys={Array.from({ length: count }, (_, i) => key(i))}
      onOpen={open4swap ? empty : undefined}
      onTap={open4swap ? tap : (key) => playerAt(key) && setViewing(playerAt(key))}
      onGrab={open4swap ? (at) => grab(at, 'x') : undefined}
      selected={drag?.over ?? swap}
      lifted={drag?.from}
      rating={rating}
      count={count}
    />
  );
  const benchRow = (strip: boolean) => row(t('Banquillo'), BENCH.length, benchKey, BENCH.map((role) => t(role)), strip);
  const reserveRow = (strip: boolean) => row(t('Reserva'), RESERVE, reserveKey, Array.from({ length: RESERVE }, () => '+'), strip);

  const chosen = swap ? playerAt(swap) : undefined;
  /** Lo que va por encima de todo, sea cual sea la vista */
  const overlays = (
    <>
      {/* Con un jugador tocado: verle las estadísticas o, tocando a otro, cambiarlos */}
      {createPortal(
        <AnimatePresence>
          {chosen && !drag && !target && !viewing && (
            <motion.div key="chosen" className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4rem)] z-[80] flex justify-center px-3 lg:bottom-6" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }} transition={spring}>
              <div className="flex max-w-full items-center gap-2 rounded-2xl border-2 border-volt/60 bg-[#0a0f1a]/95 p-1.5 pl-3 shadow-[0_12px_30px_-8px_rgb(0_0_0/0.9)]">
                <span className="min-w-0 truncate text-sm font-extrabold">{cardName(chosen.name)} <span className="text-volt">{rating(chosen)}</span></span>
                <Button className="!min-h-10 shrink-0 !px-3 !text-sm" onClick={() => setViewing(chosen)}>{t('Ver estadísticas')}</Button>
                <button type="button" aria-label={t('Cerrar')} onClick={() => setSwap(undefined)} className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-lg font-extrabold">×</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
      <AnimatePresence>
        {viewing && (
          <PlayerStats
            key={viewing.id}
            player={viewing}
            rating={rating(viewing)}
            onClose={() => setViewing(undefined)}
            actions={open4swap && chosen?.id === viewing.id && <Button onClick={() => setViewing(undefined)}>{t('Cambiar de sitio')}</Button>}
          />
        )}
      </AnimatePresence>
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
          torn
          rating={rating}
          bonus={slots.some((s) => s.id === target) && !picks[target] ? (p) => chemistryOf({ ...picks, [target]: p }, slots).total - links.total : undefined}
          // Solo en los huecos del once, mientras la misión del país siga sin cobrar
          wanted={(target === 'captain' || slots.some((s) => s.id === target)) && !quests.done.includes('nation') ? (p) => p.nation === quests.missions[0].nation : undefined}
          onPick={choose}
          // Al saltar la apertura no se salta a las leyendas
          onSkip={() => {}}
          onClose={target === 'captain' ? undefined : () => { if (!taken) setTarget(undefined); }}
        />
      )}


      {finishing && (
        <DraftFinish
          rating={mine}
          chemistry={links.total}
          stars={[...Object.values(picks), ...Object.values(extras)].sort((a, b) => rating(b) - rating(a)).slice(0, 5).map((p) => ({ player: p, rating: rating(p) }))}
          onDone={() => { setFinishing(false); setFinished(true); }}
        />
      )}
    </>
  );

  // Montando el equipo: el once a pantalla completa y, bajo el portero, la pestaña de suplentes y reservas
  if (!finished) {
    return (
      <TeamScreen
        onBack={() => go('draft')}
        board={<DraftBoard compact rating={mine} chemistry={links.total} filled={filled} total={total} />}
        help={<HelpButton />}
        // A la izquierda se elimina y a la derecha se finaliza
        actions={
          <>
            {discard(t('Eliminar'), 'w-32 shrink-0 !min-h-11 !px-2 uppercase pc:w-44 pc:!min-h-12 pc:!text-base')}
            <Button disabled={!done} className={`min-w-0 flex-1 !min-h-11 !px-2 !text-base uppercase pc:!min-h-12 pc:!text-lg ${done ? 'animate-pulse shadow-[0_0_26px_rgb(0_245_140/0.9)] motion-reduce:animate-none' : ''}`} onClick={() => { setSwap(undefined); setFinishing(true); }}>
              <Check {...ICON} size={20} />
              {t('Finalizar draft')}
            </Button>
          </>
        }
      >
        {/* Con todo abierto se avisa, señalando el botón de la derecha */}
        {done && (
          <motion.div role="alert" className="relative mx-auto w-full max-w-3xl shrink-0 px-2 pb-1.5 pt-1 lg:mr-0 lg:max-w-[35rem] lg:px-4" initial={{ opacity: 0, y: -14, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring}>
            <p className="relative rounded-2xl bg-gold px-3 py-2 text-center text-[13px] font-extrabold leading-snug text-night pc:text-base">
              {t('¡Todas las casillas abiertas! Pulsa «Finalizar draft», el botón de la derecha.')}
              <span aria-hidden className="absolute -top-1 right-[22%] size-3 rotate-45 bg-gold" />
            </p>
          </motion.div>
        )}

        <MissionStrip side={sideNow()} />

        <div className="relative flex min-h-0 flex-1 gap-4 px-1.5 pb-1.5 lg:px-4 lg:pb-4">
          <SquadPanel shape={shape} slots={slots} picks={picks} captain={captain} rating={rating} chemistry={links.total} />
          <div className="min-h-0 min-w-0 flex-1">
            <div className="flex size-full justify-center [container-type:size]">{pitch(true)}</div>
          </div>
          {/* En el ordenador, el banquillo siempre a la vista, al lado del campo */}
          <BenchPanel count={subs} total={BENCH.length + RESERVE} hot={wanted} hint={filled > 1 ? t('Mantén un jugador y arrástralo para cambiarlo de sitio.') : undefined}>
            {benchRow(false)}
            {reserveRow(false)}
          </BenchPanel>
        </div>

        <div className="relative shrink-0 border-t lg:hidden border-volt/40 bg-[#0a0f1a] pb-[env(safe-area-inset-bottom)] shadow-[0_-14px_30px_-18px_rgb(0_245_140/0.7)]">
          <button type="button" onClick={() => setDugout((v) => !v)} aria-expanded={dugout} className="flex min-h-12 w-full items-center justify-center gap-2.5 px-3">
            <ChevronUp {...ICON} size={20} className={`text-volt transition-transform ${dugout ? 'rotate-180' : wanted ? 'animate-bounce motion-reduce:animate-none' : ''}`} />
            <span className="display text-lg uppercase italic pc:text-xl">{t('Suplentes y reservas')}</span>
            <span className={`display rounded-full px-2.5 text-base leading-6 ${wanted ? 'bg-volt text-night' : 'bg-white/10 text-ink'}`}>{subs}/{BENCH.length + RESERVE}</span>
          </button>
          <AnimatePresence initial={false}>
            {dugout && (
              <motion.div className="overflow-hidden" initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
                {/* Una sola tira que se desliza: así el campo sigue grande por encima */}
                <div data-row className="no-scrollbar overflow-x-auto">
                  <div className="mx-auto flex w-max gap-6 px-3 pb-2">
                    {benchRow(true)}
                    {reserveRow(true)}
                  </div>
                </div>
                {filled > 1 && <p className="px-3 pb-2 text-center text-[11px] text-muted">{t('Mantén un jugador y arrástralo para cambiarlo de sitio.')}</p>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {overlays}
      </TeamScreen>
    );
  }

  return (
    // Con el draft finalizado: en el ordenador, el campo tan grande como deje el alto de la ventana y al lado el torneo
    <div className="space-y-3 pc:grid pc:grid-cols-[minmax(0,min(32rem,calc((100dvh-9rem)*0.64)))_minmax(22rem,1fr)] pc:grid-rows-[auto_auto_auto_auto_1fr] pc:items-start pc:gap-x-6 pc:gap-y-5 pc:space-y-0 grande:gap-x-10">
      <div className="pc:col-start-2 pc:row-start-1">
        <DraftBoard rating={mine} chemistry={links.total} filled={filled} total={total} />
        {open4swap && <p role="status" className="mt-3 text-center text-sm font-bold text-volt pc:text-left pc:text-base">{status}</p>}
        {open4swap && <div className="mt-3 flex justify-center pc:justify-start">{discard(t('Eliminar draft'), '!min-h-11')}</div>}
      </div>

      <div className="space-y-3 pc:sticky pc:top-2 pc:col-start-1 pc:row-span-5 pc:row-start-1">{pitch(false)}</div>

      <div className="pc:col-start-2">{benchRow(false)}</div>
      <div className="pc:col-start-2">{reserveRow(false)}</div>

      <div ref={result} className="pc:col-start-2">
        <DraftTournament mine={mine} chemistry={links.total} shape={shape} lead={captain ? picks[captain]?.id : undefined} squad={slots.flatMap((s) => (picks[s.id] ? [starter(picks[s.id])] : []))} rivals={rivals} wins={wins} out={out} cups={cups} pending={match} onKickOff={setMatch} onResult={onResult} onAgain={again} />
      </div>

      <DraftMissions side={sideNow()} className="pc:col-start-2" />

      {overlays}
    </div>
  );
}

const LINES: { label: string; roles: Role[] }[] = [
  { label: m('Ataque'), roles: ['DEL'] },
  { label: m('Medio'), roles: ['MED'] },
  { label: m('Defensa'), roles: ['DEF', 'POR'] },
];

/** En pantallas muy anchas, como en el FIFA: el resumen de la plantilla a la izquierda del campo */
function SquadPanel({ shape, slots, picks, captain, rating, chemistry }: { shape: DraftShape; slots: Slot[]; picks: Record<string, GamePlayer>; captain?: string; rating: (p: GamePlayer) => number; chemistry: number }) {
  const { base, variant } = shapeParts(shape);
  const lead = captain ? picks[captain] : undefined;
  const lines = LINES.map((line) => {
    const got = slots.filter((s) => line.roles.includes(s.role) && picks[s.id]).map((s) => rating(picks[s.id]));
    return { ...line, value: got.length ? Math.round(got.reduce((a, b) => a + b, 0) / got.length) : 0 };
  });
  return (
    <aside className="hidden w-[17rem] shrink-0 flex-col gap-4 overflow-hidden rounded-3xl border border-white/[0.1] bg-[linear-gradient(165deg,rgb(245_183_59/0.08),rgb(10_15_26/0.92)_40%)] p-4 shadow-[0_20px_50px_-24px_rgb(0_0_0/0.9)] ancho:flex">
      <div>
        <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Formación')}</p>
        <p className="display text-4xl italic leading-none">{base}</p>
        {variant && <p className="display text-lg uppercase italic text-volt">{t(variant)}</p>}
      </div>
      <div className="space-y-3">
        {lines.map((line) => (
          <div key={line.label}>
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-muted">{t(line.label)}</span>
              <span className="display text-2xl italic tabular-nums text-gold">{line.value || '–'}</span>
            </div>
            <span className="mt-1 block h-2 overflow-hidden rounded-full bg-white/10">
              <motion.span className="block h-full -skew-x-12 rounded-full bg-[linear-gradient(90deg,#f5b73b,#ffe08a)]" initial={false} animate={{ width: `${Math.max(0, Math.min(100, ((line.value - 50) / 49) * 100))}%` }} transition={spring} />
            </span>
          </div>
        ))}
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Química')}</span>
          <span className="display text-2xl italic tabular-nums text-volt">{chemistry}<span className="text-sm not-italic text-faint">/{MAX_CHEMISTRY}</span></span>
        </div>
        <span className="mt-1 block h-2 overflow-hidden rounded-full bg-white/10">
          <motion.span className="block h-full -skew-x-12 rounded-full bg-volt shadow-[0_0_10px_rgb(0_245_140/0.8)]" initial={false} animate={{ width: `${(chemistry / MAX_CHEMISTRY) * 100}%` }} transition={spring} />
        </span>
      </div>
      {lead && (
        <div className="mt-2 border-t border-white/[0.08] pt-4">
          <p className="mb-2 text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Capitán')}</p>
          <div className="mx-auto w-32"><DraftCard player={lead} rating={rating(lead)} /></div>
        </div>
      )}
    </aside>
  );
}
