/*
 * Mi equipo, a pantalla completa como un Ultimate Team: con las cartas de tu colección montas el once,
 * el banquillo y la reserva. Se toca un hueco para elegir (salen los de su posición, con filtros de
 * posición, liga y selección) y las cartas se arrastran para cambiarlas de sitio. Se guarda en este dispositivo y las cartas no se gastan.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftRight, ChartNoAxesColumn, ChevronUp, GalleryVerticalEnd, Trash2, UserMinus, Wand2, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ScreenProps } from '../App';
import { DraftBoard } from '../components/DraftBoard';
import { DraftCard } from '../components/DraftCard';
import { originOf } from '../components/origin';
import { PlayerStats } from '../components/PlayerStats';
import { BenchPanel, Depth, PICK, PitchCard, TeamScreen } from '../components/squadPieces';
import { TacticalPitch, type PitchNode } from '../components/TacticalPitch';
import { Button, Confirm, EmptyState, ICON, SkeletonRows } from '../components/ui';
import { COMPETITIONS } from '../data/competitions';
import { countryEs } from '../data/countries';
import { DRAFT_SHAPES, DRAFT_SHAPE_NAMES, shapeParts, SPOT_LABEL, type DraftShape, type Spot } from '../data/formations';
import type { GamePlayer } from '../data/pools';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { countryName } from '../i18n/countries';
import { castFrom, useGamePlayers } from '../lib/arcade';
import { play } from '../lib/audio';
import { useCollection } from '../lib/collection';
import { spring } from '../lib/core';
import { useCardDrag } from '../lib/dragCards';
import { vibrate } from '../lib/fx';
import { useIdols } from '../lib/idols';
import { useStored, writeStored } from '../lib/storage';
import { linkBetween, neighbours } from '../logic/chemistry';
import { BENCH, RESERVE } from '../logic/draft';
import { FIT_COLOR, type Fit } from '../logic/positions';
import { ratingsFor } from '../logic/ratings';
import {
  BENCH_KEYS, bestTeam, chemistryOf, fitIn, levelOfSquad, lineup, move, NO_FILTERS, passes, personOf, place, remove,
  reshape, RESERVE_KEYS, resolve, type Filters, type MyTeam as Team,
} from '../logic/squad';

const EMPTY: Team = { shape: '4-3-3', at: {} };
/** Cuántas cartas se enseñan de golpe al elegir */
const PAGE = 40;
const ORDER: Record<Fit, number> = { green: 0, orange: 1, red: 2 };

const shapeName = (shape: DraftShape) => {
  const { base, variant } = shapeParts(shape);
  return variant ? `${base} ${t(variant)}` : base;
};

const LINES = ['DEF', 'MED', 'DEL'] as const;
const nationName = (nation: string) => countryName(countryEs(nation));

const frame = () => document.getElementById('app-frame') ?? document.body;

export function MyTeam({ go }: ScreenProps) {
  const data = useGamePlayers('todo');
  const cast = useIdols(data);
  const pool = useMemo(() => castFrom(cast), [cast]);
  const ratings = useMemo(() => ratingsFor(cast.all, (team) => teamById(team).name), [cast]);
  const rating = (p: GamePlayer) => ratings.get(p.id) ?? 62;
  const back = () => go('draft');
  const shop = () => {
    writeStored('draft-pestana', 'packs');
    go('draft');
  };

  // Se espera también a los ídolos: sin ellos faltarían cartas tuyas
  if (pool.length < 60 || !cast.ready) {
    return (
      <TeamScreen onBack={back} board={<Title />}>
        <div className="relative mx-auto w-full max-w-3xl p-3">
          {data.error ? <EmptyState art="red" title={t('Sin jugadores')} text={t('No se pudo descargar la lista de jugadores. Revisa tu conexión.')} action={<Button onClick={data.reload}>{t('Reintentar')}</Button>} /> : <SkeletonRows rows={5} />}
        </div>
      </TeamScreen>
    );
  }
  return <Builder pool={pool} rating={rating} back={back} shop={shop} />;
}

const Title = () => <h1 className="display text-2xl uppercase italic">{t('Mi equipo')}</h1>;

function Builder({ pool, rating, back, shop }: { pool: GamePlayer[]; rating: (p: GamePlayer) => number; back: () => void; shop: () => void }) {
  const [collection] = useCollection();
  const [saved, setSaved] = useStored<Team>('mi-equipo', EMPTY);
  /** El hueco que se está llenando */
  const [target, setTarget] = useState<string>();
  /** El hueco del jugador cuya ficha se está mirando */
  const [viewing, setViewing] = useState<string>();
  /** La pestaña de suplentes y reservas, abierta */
  const [dugout, setDugout] = useState(false);

  const cards = useMemo(() => {
    const mine = new Set(collection.cards);
    return new Map(pool.filter((p) => mine.has(p.id)).map((p) => [p.id, p]));
  }, [pool, collection.cards]);
  const owned = useMemo(() => [...cards.values()], [cards]);

  const shape = DRAFT_SHAPES[saved.shape] ? saved.shape : EMPTY.shape;
  const slots = DRAFT_SHAPES[shape];
  const now = resolve({ shape, at: saved.at }, cards);
  /** Lo guardado, sin las cartas que ya no están: sobre esto se hacen los cambios */
  const team: Team = { shape, at: Object.fromEntries(Object.entries(now).map(([key, p]) => [key, p.id])) };
  const xi = Object.fromEntries(slots.flatMap((s) => (now[s.id] ? [[s.id, now[s.id]]] : [])));
  const subs = [...BENCH_KEYS, ...RESERVE_KEYS].flatMap((key) => (now[key] ? [now[key]] : []));
  const links = chemistryOf(xi, slots);
  const level = levelOfSquad(xi, slots, undefined, subs, rating);
  const filled = Object.keys(now).length;
  const total = slots.length + BENCH.length + RESERVE;

  const change = (next: Team, sound = true) => {
    setSaved(next);
    if (!sound) return;
    play('card');
    vibrate(20);
  };
  const { drag, grab } = useCardDrag((from, to) => change(move(team, from, to)));
  const carried = drag ? now[drag.from] : undefined;

  if (!owned.length) {
    return (
      <TeamScreen onBack={back} board={<Title />}>
        <div className="relative m-auto w-full max-w-md p-4">
          <EmptyState art="campo" title={t('Aún no tienes cartas')} text={t('Abre sobres y monta tu equipo con las cartas que te salgan. El sobre de cada día es gratis.')} action={<Button onClick={shop}><GalleryVerticalEnd {...ICON} size={18} />{t('Abrir sobres')}</Button>} />
        </div>
      </TeamScreen>
    );
  }

  const nodes: Record<string, PitchNode> = {};
  for (const s of slots) {
    const p = xi[s.id];
    if (p) nodes[s.id] = { name: p.name, custom: <PitchCard key={p.id} player={p} rating={rating(p)} slot={s} chemistry={links.each.get(p.id) ?? 0} selected={drag?.over === s.id} lifted={drag?.from === s.id} onGrab={grab(s.id, 'y')} /> };
  }
  const placed = lineup(xi, slots);
  const pitchLinks = neighbours(slots).map(([from, to]) => {
    const a = placed[from];
    const b = placed[to];
    return { from, to, tone: a && b ? linkBetween(a, b) : ('empty' as const) };
  });

  /** Tocar a un jugador abre su ficha; tocar un hueco vacío, las cartas para llenarlo */
  const open = (key: string) => (now[key] ? setViewing(key) : setTarget(key));
  const shown = viewing ? now[viewing] : undefined;

  const row = (label: string, keys: string[], blanks: string[], strip = true) => (
    <Depth
      label={label}
      strip={strip}
      cards={keys.map((key) => now[key])}
      blanks={blanks}
      keys={keys}
      count={keys.length}
      target={target}
      onOpen={open}
      onTap={open}
      onGrab={(key) => grab(key, 'x')}
      dropEmpty
      selected={drag?.over}
      lifted={drag?.from}
      rating={rating}
    />
  );

  return (
    <TeamScreen
      onBack={back}
      board={<DraftBoard compact rating={level} chemistry={links.total} filled={filled} total={total} />}
      actions={
        <>
          <select
            value={shape}
            onChange={(e) => change(reshape(team, e.target.value, cards, rating))}
            aria-label={t('Formación')}
            className="display min-h-11 min-w-0 flex-1 rounded-2xl border border-white/20 bg-surface px-3 text-lg text-ink outline-none focus:border-volt pc:min-h-12"
          >
            {DRAFT_SHAPE_NAMES.map((name) => <option key={name} value={name}>{shapeName(name)}</option>)}
          </select>
          <Button className="shrink-0 !px-3 uppercase pc:!min-h-12 pc:!px-6 pc:!text-base" onClick={() => change(bestTeam(owned, shape, rating))}>
            <Wand2 {...ICON} size={18} />{t('Mejor once')}
          </Button>
          {filled > 0 && (
            <Confirm variant="danger" confirm={t('¿Seguro?')} onConfirm={() => change({ shape, at: {} }, false)} className="shrink-0 !px-3 pc:!min-h-12">
              <Trash2 {...ICON} size={18} /><span className="sr-only">{t('Vaciar equipo')}</span>
            </Confirm>
          )}
        </>
      }
    >
      {owned.length < slots.length && (
        <div className="relative mx-auto flex w-full max-w-3xl shrink-0 items-center gap-2 px-2 pb-1.5">
          <p className="min-w-0 flex-1 text-xs font-bold text-gold">{t('Tienes {n} cartas: abre sobres para completar el once.', { n: owned.length })}</p>
          <Button variant="ghost" className="shrink-0 !px-3" onClick={shop}>{t('Abrir sobres')}</Button>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 gap-4 px-1.5 pb-1.5 lg:px-4 lg:pb-4">
        <div className="min-h-0 min-w-0 flex-1">
          <div className="flex size-full justify-center [container-type:size]">
            <TacticalPitch tall fill links={pitchLinks} slots={slots} nodes={nodes} onSlot={(slot) => open(slot.id)} drop="all" active={drag?.over ?? target} pulse />
          </div>
        </div>
        <BenchPanel count={subs.length} total={BENCH.length + RESERVE} hint={t('Toca un hueco para elegir carta; arrástrala para cambiarla de sitio.')}>
          {row(t('Banquillo'), BENCH_KEYS, BENCH.map(() => '+'), false)}
          {row(t('Reserva'), RESERVE_KEYS, RESERVE_KEYS.map(() => '+'), false)}
        </BenchPanel>
      </div>

      <div className="relative shrink-0 border-t lg:hidden border-volt/40 bg-[#0a0f1a] pb-[env(safe-area-inset-bottom)] shadow-[0_-14px_30px_-18px_rgb(0_245_140/0.7)]">
        <button type="button" onClick={() => setDugout((v) => !v)} aria-expanded={dugout} className="flex min-h-12 w-full items-center justify-center gap-2.5 px-3">
          <ChevronUp {...ICON} size={20} className={`text-volt transition-transform ${dugout ? 'rotate-180' : ''}`} />
          <span className="display text-lg uppercase italic pc:text-xl">{t('Suplentes y reservas')}</span>
          <span className="display rounded-full bg-white/10 px-2.5 text-base leading-6 text-ink">{subs.length}/{BENCH.length + RESERVE}</span>
        </button>
        <AnimatePresence initial={false}>
          {dugout && (
            <motion.div className="overflow-hidden" initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
              <div data-row className="no-scrollbar overflow-x-auto">
                <div className="mx-auto flex w-max gap-6 px-3 pb-2">
                  {row(t('Banquillo'), BENCH_KEYS, BENCH.map(() => '+'))}
                  {row(t('Reserva'), RESERVE_KEYS, RESERVE_KEYS.map(() => '+'))}
                </div>
              </div>
              <p className="px-3 pb-2 text-center text-[11px] text-muted">{t('Toca un hueco para elegir carta; arrástrala para cambiarla de sitio.')}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* La carta que va en la mano */}
      {drag && carried && createPortal(
        <div aria-hidden className="pointer-events-none fixed z-[90]" style={{ left: drag.x - Math.max(drag.width, 68) / 2, top: drag.y - Math.max(drag.width, 68) * 0.95, width: Math.max(drag.width, 68) }}>
          <div className="rotate-3 scale-110 drop-shadow-[0_16px_18px_rgb(0_0_0/0.75)]">
            <DraftCard player={carried} rating={rating(carried)} />
          </div>
        </div>,
        document.body,
      )}

      <AnimatePresence>
        {shown && viewing && (
          <PlayerStats
            key={viewing}
            player={shown}
            rating={rating(shown)}
            onClose={() => setViewing(undefined)}
            actions={
              <>
                <Button variant="danger" onClick={() => { change(remove(team, viewing), false); setViewing(undefined); }}><UserMinus {...ICON} size={18} />{t('Quitar')}</Button>
                <Button onClick={() => { setTarget(viewing); setViewing(undefined); }}><ArrowLeftRight {...ICON} size={18} />{t('Cambiar')}</Button>
              </>
            }
          />
        )}
      </AnimatePresence>

      {target && (
        <Picker
          // Cada hueco empieza por arriba
          key={target}
          target={target}
          team={team}
          cards={cards}
          rating={rating}
          onPick={(p) => {
            change(place(team, target, p, cards));
            setTarget(undefined);
          }}
          onRemove={() => {
            change(remove(team, target), false);
            setTarget(undefined);
          }}
          onClose={() => setTarget(undefined)}
        />
      )}
    </TeamScreen>
  );
}

/** Tus cartas para un hueco, a pantalla completa: de entrada, solo las que juegan de eso, con la química que sumarían. */
function Picker({ target, team, cards, rating, onPick, onRemove, onClose }: {
  target: string;
  team: Team;
  cards: Map<string, GamePlayer>;
  rating: (p: GamePlayer) => number;
  onPick: (p: GamePlayer) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(PAGE);
  /** La ficha abierta desde aquí */
  const [info, setInfo] = useState<GamePlayer>();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !info && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, info]);

  const slots = DRAFT_SHAPES[team.shape];
  const slot = slots.find((s) => s.id === target);
  const bench = BENCH_KEYS.indexOf(target);
  // De entrada, la posición del hueco en el once; en el banquillo y la reserva, cualquiera
  const [filters, setFilters] = useState<Filters>(() => ({ ...NO_FILTERS, position: slot?.spot ?? '' }));
  const filtering = !!(filters.position || filters.league || filters.nation);
  const filter = (change: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...change }));
    setShown(PAGE);
  };
  const mine = [...cards.values()];
  const has = (league: string) => mine.some((p) => passes(p, { ...NO_FILTERS, league }));
  const leagues = [...COMPETITIONS.map((c) => ({ id: c.code, name: c.name })), { id: 'idolos', name: t('Ídolos') }, { id: 'leyendas', name: t('Leyendas') }].filter((l) => has(l.id));
  const nations = [...new Set(mine.flatMap((p) => (p.nation ? [p.nation] : [])))].sort((a, b) => nationName(a).localeCompare(nationName(b)));
  const now = resolve(team, cards);
  const current = now[target];
  const playing = new Set(Object.values(now).map(personOf));
  const chemistryWith = (list: Record<string, GamePlayer>) => chemistryOf(Object.fromEntries(slots.flatMap((s) => (list[s.id] ? [[s.id, list[s.id]]] : []))), slots).total;
  const base = slot ? chemistryWith(now) : 0;

  /** Menor, antes: cómo le sienta el hueco, si está libre y su media */
  const rank = (p: GamePlayer) => [slot ? ORDER[fitIn(p, slot)] : 0, Number(playing.has(personOf(p))), -rating(p)];
  const options = mine
    .filter((p) => p.id !== current?.id && passes(p, filters))
    .map((p) => ({ p, by: rank(p) }))
    .sort((a, b) => a.by[0] - b.by[0] || a.by[1] - b.by[1] || a.by[2] - b.by[2])
    .map((o) => o.p);
  const title = slot ? t(PICK[slot.spot!]) : bench >= 0 ? t('Elige a quien quieras para el banquillo') : t('Elige a quien quieras de reserva');

  return createPortal(
    <motion.div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[70] flex flex-col bg-[#04060a] pt-[env(safe-area-inset-top)]" initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(80% 45% at 50% 0%, rgb(0 245 140 / 0.14), transparent 70%)' }} />
      <header className="relative mx-auto flex w-full max-w-5xl shrink-0 items-center gap-3 px-3 py-2.5 pc:max-w-none pc:px-6">
        <h2 className="display min-w-0 flex-1 text-2xl uppercase italic leading-tight pc:text-4xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label={t('Cerrar')} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
          <X {...ICON} size={20} />
        </button>
      </header>
      {current && (
        <div className="relative mx-auto flex w-full max-w-5xl shrink-0 items-center gap-3 border-b border-white/10 px-3 pb-3 pc:max-w-none pc:px-6">
          <span className="w-14 shrink-0"><DraftCard player={current} rating={rating(current)} /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{current.name}</span>
            <span className="block truncate text-xs text-muted">{originOf(current)}</span>
          </span>
          <Button variant="ghost" className="shrink-0 !px-3" onClick={() => setInfo(current)} aria-label={t('Atributos')}><ChartNoAxesColumn {...ICON} size={18} /><span className="max-sm:hidden">{t('Atributos')}</span></Button>
          <Button variant="danger" className="shrink-0 !px-3" onClick={onRemove}><UserMinus {...ICON} size={18} />{t('Quitar')}</Button>
        </div>
      )}
      <div className="relative mx-auto w-full max-w-5xl shrink-0 px-3 pt-2.5 pc:max-w-none pc:px-6">
        <div className="grid grid-cols-3 gap-2 pc:max-w-4xl">
          <Choice label={t('Posición')} value={filters.position} onChange={(position) => filter({ position: position as Filters['position'] })} all={t('Todas')}>
            {LINES.map((line) => <option key={line} value={line}>{t(line)}</option>)}
            {(Object.keys(SPOT_LABEL) as Spot[]).map((spot) => <option key={spot} value={spot}>{t(SPOT_LABEL[spot])}</option>)}
          </Choice>
          <Choice label={t('Liga')} value={filters.league} onChange={(league) => filter({ league })} all={t('Todas')}>
            {leagues.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Choice>
          <Choice label={t('País')} value={filters.nation} onChange={(nation) => filter({ nation })} all={t('Todos')}>
            {nations.map((n) => <option key={n} value={n}>{nationName(n)}</option>)}
          </Choice>
        </div>
        <div className="flex min-h-9 items-center justify-between gap-2 pt-1 pc:max-w-4xl">
          <span role="status" className="text-xs font-bold text-muted">{t('{n} cartas', { n: options.length })}</span>
          {filtering && <button type="button" onClick={() => filter(NO_FILTERS)} className="flex min-h-9 items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 text-xs font-bold"><X {...ICON} size={13} />{t('Quitar filtros')}</button>}
        </div>
      </div>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-2 pc:px-6">
        <div className="mx-auto w-full max-w-5xl pc:max-w-none">
          {options.length ? (
            <ul className="grid grid-cols-4 gap-2 pc:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] pc:gap-4">
              {options.slice(0, shown).map((p) => {
                const gain = slot ? chemistryWith(resolve(place(team, slot.id, p, cards), cards)) - base : 0;
                return (
                  <li key={p.id} className="relative min-w-0">
                    <button type="button" onClick={() => setInfo(p)} aria-label={`${t('Atributos')}: ${p.name}`} className="absolute -right-1 -top-1 z-10 grid size-8 place-items-center rounded-full border border-white/20 bg-[#0a0f1a]/90 text-volt shadow pc:size-9">
                      <ChartNoAxesColumn {...ICON} size={15} />
                    </button>
                    <motion.button type="button" whileTap={{ scale: 0.93 }} onClick={() => onPick(p)} aria-label={`${p.name}, ${rating(p)}`} className="block w-full">
                      <DraftCard player={p} rating={rating(p)} />
                      <span className="mt-1 flex min-h-4 items-center justify-center gap-1">
                        {slot && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: FIT_COLOR[fitIn(p, slot)] }} />}
                        {gain !== 0 && <span aria-label={`${t('Química')} ${gain > 0 ? '+' : ''}${gain}`} className={`display text-[13px] leading-none ${gain > 0 ? 'text-volt' : 'text-crimson'}`}>{gain > 0 ? `+${gain}` : `−${-gain}`}</span>}
                        {playing.has(personOf(p)) && <span className="truncate text-[9px] font-extrabold uppercase tracking-wider text-gold">{t('En uso')}</span>}
                      </span>
                    </motion.button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted">
              <p>{filtering ? t('No tienes cartas con esos filtros.') : t('No tienes más cartas: abre sobres para conseguirlas.')}</p>
              {filtering && <Button variant="ghost" onClick={() => filter(NO_FILTERS)}>{t('Quitar filtros')}</Button>}
            </div>
          )}
          {options.length > shown && <Button variant="ghost" className="mt-3 w-full" onClick={() => setShown((n) => n + PAGE)}>{t('Ver más')}</Button>}
        </div>
      </div>
      <AnimatePresence>
        {info && <PlayerStats key={info.id} player={info} rating={rating(info)} onClose={() => setInfo(undefined)} actions={<Button onClick={() => { onPick(info); setInfo(undefined); }}>{t('Fichar')}</Button>} />}
      </AnimatePresence>
    </motion.div>,
    frame(),
  );
}

/** Un filtro: el desplegable del sistema, sin teclado. Encendido cuando está puesto */
function Choice({ label, value, onChange, all, children }: { label: string; value: string; onChange: (value: string) => void; all: string; children: ReactNode }) {
  return (
    <label className="min-w-0">
      <span className="block pb-0.5 text-[10px] font-extrabold uppercase tracking-widest text-muted">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`min-h-11 w-full min-w-0 truncate rounded-xl border px-2 text-[13px] font-bold text-ink outline-none focus:border-volt ${value ? 'border-volt bg-volt/15' : 'border-white/20 bg-surface'}`}
      >
        <option value="">{all}</option>
        {children}
      </select>
    </label>
  );
}
