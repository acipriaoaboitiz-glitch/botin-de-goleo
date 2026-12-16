/*
 * El modo draft: jugar uno, montar tu equipo con tus cartas, comprar sobres con las monedas de los
 * juegos y tu colección con todas las cartas que hay. Todo se guarda en este dispositivo.
 */
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Clock, Lock, Play } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ScreenProps } from '../App';
import { PlayerCrest, TeamCrest } from '../components/club';
import { originOf } from '../components/origin';
import { CardSpots, DraftCard } from '../components/DraftCard';
import { DraftMissions } from '../components/DraftMissions';
import { usePackCount, usePrizeOpener } from '../components/DraftRewards';
import { PICKS_KEY } from '../lib/myPacks';
import { LegendSheet } from '../components/LegendSheet';
import { PackArt } from '../components/PackArt';
import { fmtCoins } from '../logic/arcade';
import { IconCards, CoinPill, IconCoin, IconTrophy, IconVersus } from '../components/draftIcons';
import { PackOpening } from '../components/PackOpening';
import { DupesTab, SbcTab } from '../components/Sbc';
import { SBCS } from '../logic/sbc';
import { useWallet } from '../lib/wallet';
import { PROMO_SKINS } from '../components/promoSkins';
import { Button, EmptyState, ICON, PageHeader, Sheet, SkeletonRows } from '../components/ui';
import { COMPETITIONS } from '../data/competitions';
import { countryEs } from '../data/countries';
import { TINTS } from '../data/gameTints';
import { groupOf, isTopCard, type GamePlayer } from '../data/pools';
import { baseId } from '../data/promo';
import { teamById } from '../data/teams';
import { DRAFT_SHAPES } from '../data/formations';
import { m, t } from '../i18n';
import { castFrom, today, useBest, useGamePlayers, useRewards } from '../lib/arcade';
import { useIdols } from '../lib/idols';
import { useCollection } from '../lib/collection';
import { toast } from '../lib/fx';
import { openOnServer } from '../lib/wallet';
import { spring } from '../lib/core';
import { useStadiumTint } from '../lib/fx';
import { useStored } from '../lib/storage';
import { countdown, openPack, PACKS, PLAYER_PICKS, RUNNER, SEMI, spare, specials, type PackType, type PlayerPick, type Special } from '../logic/packs';
import { PROMOS } from '../logic/promo';
import { chemistryOf, resolve, type MyTeam } from '../logic/squad';
import { ratingsFor } from '../logic/ratings';

type Tab = 'play' | 'packs' | 'cards' | 'sbc' | 'dupes';

export function DraftHub({ go }: ScreenProps) {
  useStadiumTint(TINTS.draft);
  const [tab, setTab] = useStored<Tab>('draft-pestana', 'play');
  const { coins } = useRewards();
  const data = useGamePlayers('todo');
  const cast = useIdols(data);
  const pool = useMemo(() => castFrom(cast), [cast]);
  const ratings = useMemo(() => ratingsFor(cast.all, (team) => teamById(team).name), [cast]);
  const rating = (p: GamePlayer) => ratings.get(p.id) ?? 62;
  const ready = pool.length >= 60;

  return (
    <>
      <PageHeader
        title={t('Draft')}
        kicker={t('Sobres y colección')}
        right={
          <span aria-label={`${t('Monedas')}: ${coins}`}><CoinPill coins={coins} big /></span>
        }
      />
      {/* Dentro de Sobres o de Colección, un botón para volver a la portada del draft */}
      {tab !== 'play' && (
        <div className="mx-auto max-w-4xl">
          <button type="button" onClick={() => setTab('play')} className="display inline-flex min-h-10 items-center gap-1 rounded-xl border-2 border-white/15 bg-[#162036] px-3 text-base uppercase text-ink shadow-[0_4px_0_#05080f] transition-transform active:translate-y-1">
            <ChevronLeft {...ICON} size={18} />{t('Volver')}
          </button>
        </div>
      )}
      <div className="mt-4">
        {tab === 'play' ? <PlayTab go={go} setTab={setTab} pool={pool} rating={rating} />
          : ready ? (tab === 'packs' ? <Store pool={pool} rating={rating} /> : tab === 'sbc' ? <SbcTab pool={pool} rating={rating} /> : tab === 'dupes' ? <DupesTab pool={pool} rating={rating} /> : <Album pool={pool} rating={rating} />)
          : data.error ? <EmptyState art="red" title={t('Sin jugadores')} text={t('No se pudo descargar la lista de jugadores. Revisa tu conexión.')} action={<Button onClick={data.reload}>{t('Reintentar')}</Button>} />
          : <SkeletonRows rows={4} />}
      </div>
    </>
  );
}


/**
 * Una baldosa como las de la app del FUT o Pacybits: panel oscuro con un foco de su color,
 * el dibujo grande y el título abajo sobre una franja del color.
 */
function Panel({ color, onClick, delay = 0, className = '', art, title, sub, badge, top = false }: {
  color: [string, string];
  onClick: () => void;
  delay?: number;
  className?: string;
  art: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  badge?: ReactNode;
  /** El dibujo pegado arriba en vez de en medio */
  top?: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      whileTap={{ y: 4, scale: 0.98 }}
      transition={{ ...spring, delay }}
      className={`group relative flex flex-col overflow-hidden rounded-[1.4rem] border-2 text-left ${className}`}
      style={{
        borderColor: `${color[0]}aa`,
        background: `radial-gradient(110% 85% at 70% 25%, ${color[0]}66, transparent 62%), linear-gradient(180deg, #18233d, #0a0f1c 85%)`,
        boxShadow: `0 6px 0 ${color[1]}, 0 20px 36px -20px ${color[0]}`,
      }}
    >
      {/* Rayos de luz detrás del dibujo */}
      <span aria-hidden className="pointer-events-none absolute inset-0 opacity-25 mix-blend-screen" style={{ background: `repeating-conic-gradient(from 0deg at 70% 30%, ${color[0]}55 0deg 8deg, transparent 8deg 22deg)` }} />
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/[0.08] to-transparent" />
      {badge}
      {/* Con `top`, el título va arriba y el dibujo debajo */}
      <span className={`relative flex min-h-0 flex-1 justify-center p-2 transition-transform duration-300 group-hover:scale-105 ${top ? 'order-2 items-start' : 'items-center'}`}>{art}</span>
      <span className={`relative block px-3.5 pb-3 pt-2 ${top ? 'order-1 border-b-2 pt-3 pc:min-h-[6.25rem]' : 'border-t-2'}`} style={{ borderColor: color[0], background: `linear-gradient(90deg, ${color[0]}38, ${color[0]}10)` }}>
        <span className="display block text-2xl uppercase italic leading-none text-white drop-shadow-[0_2px_0_rgb(0_0_0/0.5)] pc:text-3xl">{title}</span>
        {sub && <span className="mt-1 block text-xs font-bold text-white/75">{sub}</span>}
      </span>
    </motion.button>
  );
}

/** Cartas en abanico, como en las portadas */
function Fan({ cards, rating, width = 'w-20 pc:w-24' }: { cards: GamePlayer[]; rating: (p: GamePlayer) => number; width?: string }) {
  const n = cards.length;
  const angles = cards.map((_, i) => (n === 1 ? 0 : (i - (n - 1) / 2) * (n > 3 ? 11 : 14)));
  const mid = (n - 1) / 2;
  return (
    <span className="relative flex items-end justify-center py-2">
      {cards.map((p, i) => (
        <span key={p.id} className={`${width} -mx-4 block drop-shadow-[0_10px_14px_rgb(0_0_0/0.6)]`} style={{ transform: `rotate(${angles[i]}deg) translateY(${Math.abs(i - mid) * 7 - 10}px)`, zIndex: 10 - Math.round(Math.abs(i - mid) * 2) }}>
          <DraftCard player={p} rating={rating(p)} />
        </span>
      ))}
    </span>
  );
}

const NO_TEAM = { shape: '4-3-3', at: {} as Record<string, string> };

/** El draft guardado a medias: lo justo para pintarlo en la portada */
interface SavedDraft {
  shape?: string;
  captain?: string;
  picks?: Record<string, GamePlayer>;
  ratings?: Record<string, number>;
}

/**
 * La portada del draft como su pantalla de selección: tu draft de verdad. Sin empezar, el campo
 * vacío con los huecos de cada puesto; a medias, la formación y las cartas que ya llevas.
 */
function DraftPreview({ saved, rating }: { saved: SavedDraft | null; rating: (p: GamePlayer) => number }) {
  const shape = saved?.shape && DRAFT_SHAPES[saved.shape] ? saved.shape : '4-3-3';
  const slots = DRAFT_SHAPES[shape];
  const picks = saved?.picks ?? {};
  const rate = (p: GamePlayer) => saved?.ratings?.[p.id] ?? rating(p);
  const placed = slots.flatMap((s) => (picks[s.id] ? [picks[s.id]] : []));
  const level = placed.length ? Math.round(placed.reduce((t, p) => t + rate(p), 0) / placed.length) : 0;
  /** Cada línea, a su altura: de punta a punta del campo, con el mismo hueco entre ellas */
  const ys = [...new Set(slots.map((s) => s.y))].sort((a, b) => a - b);
  const gap = 76 / Math.max(1, ys.length - 1);
  const rowsY = new Map(ys.map((y, i) => [y, 12 + i * gap]));
  /** Las cartas miden siempre lo mismo, en cualquier formación: lo que cabe con cinco líneas sin pisarse */
  const most = Math.max(...ys.map((y) => slots.filter((s) => s.y === y).length));
  const widest = most >= 5 ? 15 : 17;
  const tallest = Math.round((76 / 4) * 0.74 * 0.95 * 10) / 10;
  const chemistry = placed.length ? chemistryOf(Object.fromEntries(slots.flatMap((s) => (picks[s.id] ? [[s.id, picks[s.id]]] : []))), slots).total : 0;
  return (
    <span className="block w-full space-y-2">
      {/* El mismo campo para todas las formaciones: el draft y tu equipo se ven iguales */}
      <span className="relative block h-[24rem] w-full [container-type:size] pc:h-[36rem]">
      {/* El campo, con sus líneas */}
      <span aria-hidden className="absolute inset-[2%] overflow-hidden rounded-2xl border-2 border-white/40 shadow-[0_14px_30px_-10px_rgb(0_0_0/0.8)]" style={{ background: 'repeating-linear-gradient(180deg, #1f9a4c 0 12.5%, #188a42 12.5% 25%)' }}>
        <span className="absolute inset-x-0 top-1/2 h-0.5 bg-white/45" />
        <span className="absolute left-1/2 top-1/2 size-[18cqh] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/45" />
        <span className="absolute bottom-0 left-1/2 h-[14%] w-[40%] -translate-x-1/2 border-2 border-b-0 border-white/45" />
        <span className="absolute left-1/2 top-0 h-[14%] w-[40%] -translate-x-1/2 border-2 border-t-0 border-white/45" />
      </span>
      {/* Cada puesto donde lo pone la formación: su carta o, si aún no hay, el hueco */}
      <span className="absolute inset-x-[4%] bottom-[3%] top-[3%]">
        {slots.map((slot, i) => {
          const p = picks[slot.id];
          return (
            // Las líneas repartidas por todo el campo y las cartas lo más grandes que quepan sin pisarse
            <span key={slot.id} className="absolute block -translate-x-1/2 -translate-y-1/2" style={{ left: `${50 + (slot.x - 50) * 0.9}%`, top: `${rowsY.get(slot.y)}%`, width: `min(${widest}cqw, ${tallest}cqh)` }}>
              {p ? (
                <motion.span className="relative block drop-shadow-[0_5px_5px_rgb(0_0_0/0.6)]" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...spring, delay: 0.1 + i * 0.03 }}>
                  <DraftCard player={p} rating={rate(p)} />
                  {saved?.captain === p.id && <span className="display absolute -right-1 -top-1 grid size-[4.2cqh] place-items-center rounded-full border-2 border-[#0b1220] bg-gold text-[2.6cqh] text-night">C</span>}
                </motion.span>
              ) : (
                <span className="grid aspect-[0.74] w-full place-items-center rounded-[18%] border-2 border-dashed border-white/55 bg-black/25">
                  <span className="display text-[3.4cqh] leading-none text-white/85">{t(slot.spot ?? slot.role)}</span>
                </span>
              )}
            </span>
          );
        })}
      </span>
      </span>
      {/* Los marcadores de la pantalla del draft, debajo del campo para no tapar a nadie */}
      <span className="flex w-full justify-center gap-2">
        {[[t('Nivel'), level || '—', '#ffe08a'], [t('Química'), placed.length ? chemistry : '—', '#34d058'], [t('Formación'), shape, '#7cc9f0']].map(([label, value, color]) => (
          <span key={String(label)} className="min-w-[5.5rem] rounded-lg border-2 bg-[#0b111f]/90 px-2 py-0.5 text-center leading-none shadow-[0_3px_0_#05080f]" style={{ borderColor: String(color) }}>
            <span className="block text-[8px] font-extrabold uppercase tracking-wider text-white/70">{label}</span>
            <b className="display text-base" style={{ color: String(color) }}>{value}</b>
          </span>
        ))}
      </span>
    </span>
  );
}

function PlayTab({ go, setTab, pool, rating }: Pick<ScreenProps, 'go'> & { setTab: (tab: Tab) => void; pool: GamePlayer[]; rating: (p: GamePlayer) => number }) {
  const [best] = useBest('draft');
  const [cups] = useStored<number>('draft-cups', 0);
  const [saved] = useStored<SavedDraft | null>('draft-partida', null);
  const [collection] = useCollection();
  const unopened = usePackCount();
  const { dupes = {}, sbc: sbcDone = {} } = useWallet();
  const copies = Object.values(dupes).reduce((total, n) => total + Math.max(0, n), 0);
  const sbcLeft = SBCS.reduce((total, s) => total + Math.max(0, s.perDay - (sbcDone[s.id] ?? 0)), 0);
  // Las tres mejores leyendas para la portada; y tus tres mejores cartas para la colección
  const mine = useMemo(() => {
    const owned = new Set(collection.cards);
    return pool.filter((p) => owned.has(p.id)).sort((a, b) => rating(b) - rating(a)).slice(0, 3);
  }, [pool, collection.cards]);
  const order = (list: GamePlayer[]) => (list.length === 3 ? [list[1], list[0], list[2]] : list);
  const total = pool.length;
  /** Mi equipo, con las cartas que sigues teniendo */
  const [team] = useStored<{ shape: string; at: Record<string, string> }>('mi-equipo', NO_TEAM);
  const myTeam = useMemo<SavedDraft>(() => {
    const owned = new Set(collection.cards);
    const cards = new Map(pool.filter((p) => owned.has(p.id)).map((p) => [p.id, p]));
    const shape = DRAFT_SHAPES[team.shape] ? team.shape : NO_TEAM.shape;
    return { shape, picks: resolve({ shape, at: team.at } as MyTeam, cards) };
  }, [team, pool, collection.cards]);
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="grid grid-cols-2 gap-3 pb-1 pc:grid-cols-4 pc:gap-4">
        <Panel
          color={['#ffb02e', '#8a3205']}
          onClick={() => go('draft/jugar')}
          className="col-span-2 pc:row-span-2"
          top
          art={<DraftPreview saved={saved} rating={rating} />}
          title={saved ? t('Tu draft a medias') : t('Jugar draft')}
          sub={
            <span className="flex items-center justify-between gap-2">
              <span>{t('Formación, capitán, un sobre por puesto y un torneo de tres rondas.')}</span>
              <span className="display inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#ffe08a] bg-gradient-to-b from-[#ffe08a] to-[#f5a623] px-3 py-1 text-base uppercase not-italic text-[#3a2300] shadow-[0_3px_0_#a8650a]">
                <Play {...ICON} size={14} className="fill-current" />{saved ? t('Continuar') : t('Empezar')}
              </span>
            </span>
          }
        />
        {/* Tu equipo de verdad, en su campo, al lado del draft */}
        <Panel
          color={['#3b9cff', '#0b2f73']}
          onClick={() => go('draft/equipo')}
          delay={0.05}
          className="col-span-2 pc:row-span-2"
          top
          art={<DraftPreview saved={myTeam} rating={rating} />}
          title={t('Mi equipo')}
          sub={t('Abre sobres y monta tu equipo con las cartas que te salgan. El sobre de cada día es gratis.')}
        />
        <Panel
          color={['#34d058', '#0a4f22']}
          onClick={() => go('draft/online')}
          delay={0.05}
          className="col-span-2 min-h-36"
          art={<IconVersus className="size-20 text-[#34d058] pc:size-24" />}
          title={t('Partidos online')}
          sub={t('Reta a tus amigos con un código o busca un rival de tu nivel. Clasificación, monedas y penaltis que tiras tú.')}
        />
        <Panel
          color={['#ff8a1f', '#8a3205']}
          onClick={() => setTab('packs')}
          delay={0.1}
          className="min-h-48"
          badge={unopened > 0 && <span className="display absolute right-2 top-2 z-10 grid h-8 min-w-8 place-items-center rounded-full border-2 border-white bg-[#ff2e6a] px-1.5 text-lg leading-none shadow-[0_3px_0_#8a0a32]">{unopened}</span>}
          art={
            <span className="relative flex items-end justify-center">
              {([['#c9a6ff', '#15103a', -14], ['#ffe08a', '#7a4f0a', 0], ['#38bdf8', '#0c3a63', 14]] as const).map(([a, b, r], i) => (
                <span key={a} className="-mx-3 block w-14 drop-shadow-[0_8px_10px_rgb(0_0_0/0.6)] pc:w-16" style={{ transform: `rotate(${r}deg) translateY(${i === 1 ? -8 : 0}px)`, zIndex: i === 1 ? 2 : 1 }}>
                  <PackArt foil={[a, b]} shine={false} />
                </span>
              ))}
            </span>
          }
          title={t('Sobres')}
          sub={unopened ? t('Tienes {n} sin abrir', { n: unopened }) : undefined}
        />
        <Panel
          color={['#c06bff', '#3b1280']}
          onClick={() => setTab('cards')}
          delay={0.15}
          className="min-h-48"
          art={mine.length ? <Fan cards={order(mine)} rating={rating} width="w-[4.2rem] pc:w-20" /> : <IconCards className="size-20 text-[#c06bff]" />}
          title={t('Colección')}
          sub={
            <span className="block">
              <span>{collection.cards.length}/{total}</span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-black/40">
                <span className="block h-full rounded-full bg-[#c06bff]" style={{ width: `${total ? Math.min(100, (collection.cards.length / total) * 100) : 0}%` }} />
              </span>
            </span>
          }
        />
        <Panel
          color={['#14b8a6', '#0b4a44']}
          onClick={() => setTab('sbc')}
          delay={0.2}
          className="min-h-40"
          badge={sbcLeft > 0 && <span className="display absolute right-2 top-2 z-10 grid h-8 min-w-8 place-items-center rounded-full border-2 border-white bg-[#14b8a6] px-1.5 text-lg leading-none shadow-[0_3px_0_#0b4a44]">{sbcLeft}</span>}
          art={<IconSbc />}
          title={t('SBC')}
          sub={t('Entrega cartas y gana sobres')}
        />
        <Panel
          color={['#38bdf8', '#0c3a63']}
          onClick={() => setTab('dupes')}
          delay={0.25}
          className="min-h-40"
          badge={copies > 0 && <span className="display absolute right-2 top-2 z-10 grid h-8 min-w-8 place-items-center rounded-full border-2 border-white bg-[#0ea5e9] px-1.5 text-lg leading-none shadow-[0_3px_0_#0c3a63]">{copies}</span>}
          art={<IconDupes />}
          title={t('Repetidos')}
          sub={copies ? t('{n} para vender o usar en SBC', { n: copies }) : t('Las cartas que te salen otra vez')}
        />
      </div>
      <DraftMissions />
      <div className="grid grid-cols-2 gap-2 text-center">
        <span className="rounded-2xl border-2 border-white/15 bg-[#121a2b] p-3 shadow-[0_5px_0_#05080f]">
          <span className="display block text-3xl">{best || '—'}</span>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Mejor nivel')}</span>
        </span>
        <span className="rounded-2xl border-2 border-gold/40 bg-[#1f1708] p-3 shadow-[0_5px_0_#05080f]">
          <span className="display flex items-center justify-center gap-1.5 text-3xl text-gold"><IconTrophy className="size-7" />{cups}</span>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Copas ganadas')}</span>
        </span>
      </div>
    </div>
  );
}

/** La tienda: el sobre gratis de cada día y los de pago, con monedas de los juegos. */
function Store({ pool, rating }: { pool: GamePlayer[]; rating: (p: GamePlayer) => number }) {
  const { coins, signedIn } = useRewards();
  const [collection] = useCollection();
  const [daily, setDaily] = useStored<string>('draft-sobre-diario', '');
  const [opened, setOpened] = useState<{ pack: PackType; cards: GamePlayer[]; repeated: Set<string> }>();
  const claimed = daily === today();
  const legends = pool.filter((p) => isTopCard(p));
  const allLegends = legends.every((p) => collection.cards.includes(p.id));

  /** Compras de los sobres de tiempo limitado, por periodo */
  const [bought, setBought] = useStored<Record<string, number>>('draft-especiales', NONE);
  // El reloj de las cuentas atrás
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const limited = specials(now);
  const [aisle, setAisle] = useStored<Shelf>('draft-tienda', 'mine');
  const opener = usePrizeOpener();
  const unopened = usePackCount();
  const [pendingPicks, setPendingPicks] = useStored<string[]>(PICKS_KEY, NO_LIST);
  /** Un player pick: se aparta en Mis sobres y se cobra al elegir la carta */
  const buyPick = (pick: PlayerPick) => {
    if (!signedIn) return toast(t('Inicia sesión primero'), t('Las monedas y las cartas se guardan en tu cuenta.'), 'gold');
    if (coins < pick.price || !opener.ready) return;
    if (!pendingPicks.includes(pick.id)) setPendingPicks((l) => [...l, pick.id]);
    opener.open(pick.id);
  };
  const leftOf = (s: Special) => Math.max(0, s.limit - (bought[s.period] ?? 0));

  const [busy, setBusy] = useState(false);
  const buy = async (pack: PackType, special?: Special) => {
    if (busy) return;
    if (!signedIn) return toast(t('Inicia sesión primero'), t('Las monedas y las cartas se guardan en tu cuenta.'), 'gold');
    if (coins < pack.price || (pack.id === 'daily' && claimed)) return;
    if (special && (!special.open || !leftOf(special) || Date.now() >= special.until)) return;
    const owned = new Set(collection.cards);
    const cards = openPack(pack, pool, rating, owned);
    if (!cards.length) return;
    const repeated = new Set(cards.filter((p) => owned.has(p.id)).map((p) => p.id));
    const back = cards.reduce((total, p) => total + (repeated.has(p.id) ? spare(rating(p), isTopCard(p)) : 0), 0);
    // Se cobra y se guarda en el servidor al comprarlo: cerrar a media apertura no pierde nada
    setBusy(true);
    try {
      await openOnServer(pack.id, cards.map((p) => p.id), back);
    } catch (e) {
      if (pack.id === 'daily') setDaily(today());
      toast(t('No se ha podido abrir'), (e as Error).message, 'gold');
      return;
    } finally {
      setBusy(false);
    }
    if (pack.id === 'daily') setDaily(today());
    // Solo se guardan las cuentas de los periodos de ahora
    if (special) setBought((b) => ({ ...Object.fromEntries(limited.flatMap((s) => (b[s.period] ? [[s.period, b[s.period]]] : []))), [special.period]: (b[special.period] ?? 0) + 1 }));
    setOpened({ pack, cards, repeated });
  };

  return (
    <>
      <p className="mb-3 text-center text-xs text-muted">{t('Las monedas se ganan jugando: minijuegos, torneos y misiones del draft. No se compran con dinero.')}</p>
      {/* Como la tienda del Ultimate Team: una pestaña por tipo de sobre y solo los de esa, sin bajar y bajar */}
      <div role="tablist" aria-label={t('Sobres')} className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pc:mx-0 pc:justify-center pc:px-0">
        {SHELVES.map((shelf) => {
          const on = shelf.id === aisle;
          const hot = shelf.id === 'featured' && limited.some((s) => s.open && leftOf(s) > 0);
          const count = shelf.id === 'mine' ? unopened : 0;
          return (
            <button key={shelf.id} type="button" role="tab" aria-selected={on} onClick={() => setAisle(shelf.id)} className={`display relative mb-1.5 flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border-2 px-4 text-base uppercase tracking-wide transition-transform active:translate-y-1 ${on ? 'border-[#ffe08a] bg-gradient-to-b from-[#ffe08a] to-[#f5a623] text-[#3a2300] shadow-[0_4px_0_#a8650a]' : 'border-white/15 bg-[#162036] text-ink/80 shadow-[0_4px_0_#05080f] hover:text-ink'}`}>
              {t(shelf.name)}
              {hot && !on && <span aria-hidden className="size-1.5 rounded-full bg-volt shadow-[0_0_6px_#00f58c]" />}
              {count > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full border-2 border-white bg-[#ff2e6a] px-1 text-sm leading-none text-white shadow-[0_2px_0_#8a0a32]">{count}</span>}
            </button>
          );
        })}
      </div>
      {aisle === 'featured' && <PromoShowcase pool={pool} rating={rating} />}
      {/* En el móvil, en fila y deslizando; en el ordenador, todos a la vista */}
      <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-2 pc:mx-0 pc:grid pc:grid-cols-5 pc:overflow-visible pc:px-0 [&>li]:w-[58%] [&>li]:shrink-0 [&>li]:snap-start pc:[&>li]:w-auto">
        {aisle === 'featured' && limited.map((s) => {
          const left = leftOf(s);
          const off = !s.open || !left || coins < s.price;
          return (
            <PackTile
              key={s.id}
              pack={s}
              special
              off={off}
              dim={!s.open || !left}
              onBuy={() => buy(s, s)}
              top={
                <>
                  <span className="flex w-full items-center justify-between gap-1.5">
                    <span className="display truncate rounded-full bg-gold px-2 text-[11px] uppercase leading-5 text-night">{t(s.tag)}</span>
                    <span className="shrink-0 text-[10px] font-extrabold tabular-nums text-muted">{left}/{s.limit}</span>
                  </span>
                  <span className="display flex items-center gap-1 text-[13px] leading-tight tabular-nums text-ink pc:text-[15px]"><Clock {...ICON} size={13} className="text-gold" />{s.open ? countdown(s.until - now.getTime()) : t('Empieza en {time}', { time: countdown(s.until - now.getTime()) })}</span>
                </>
              }
              label={!s.open ? <><Lock {...ICON} size={15} />{t('Pronto')}</> : !left ? t('Agotado') : <><IconCoin className="size-[20px] shrink-0" />{fmtCoins(s.price)}</>}
            />
          );
        })}
        {aisle === 'mine' && <MyPacks opener={opener} pending={pendingPicks} />}
        {aisle === 'mine' && unopened === 0 && (
          <li className="!w-full rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-center text-sm text-muted pc:col-span-4">{t('No tienes sobres sin abrir. Gánalos en el draft, en las misiones y en la racha diaria.')}</li>
        )}
        {aisle === 'picks' && PLAYER_PICKS.map((pick) => {
          const off = coins < pick.price || !opener.ready;
          return (
            <PackTile
              key={pick.id}
              pack={pickPack(pick)}
              off={off}
              dim={coins < pick.price}
              onBuy={() => buyPick(pick)}
              label={<><IconCoin className="size-[20px] shrink-0" />{fmtCoins(pick.price)}</>}
            />
          );
        })}
        {PACKS.filter((pack) => shelfOf(pack) === aisle && !(pack.id === 'daily' && claimed)).map((pack) => {
          const free = pack.id === 'daily';
          const complete = pack.id === 'legend' && allLegends;
          const off = free ? claimed : coins < pack.price || complete;
          return (
            <PackTile
              key={pack.id}
              pack={pack}
              off={off}
              dim={off}
              free={free && !claimed}
              onBuy={() => buy(pack)}
              label={free ? (claimed ? t('Mañana otro') : t('Gratis')) : complete ? t('Completas') : <><IconCoin className="size-[20px] shrink-0" />{fmtCoins(pack.price)}</>}
            />
          );
        })}
      </ul>
      {opened && <PackOpening {...opened} rating={rating} onClose={() => setOpened(undefined)} />}
      {opener.view}
    </>
  );
}

const NO_LIST: string[] = [];

/** Un player pick con la forma de un sobre, para pintarlo en el escaparate */
const pickPack = (pick: PlayerPick): PackType => ({ id: pick.id, name: pick.name, detail: pick.detail, price: pick.price, cards: pick.cards, odds: [[0, 1]], legend: 0, idol: 0, foil: pick.foil });
/** El sobre de campeón, para el escaparate de Mis sobres */
const CHAMPION: PackType = { ...RUNNER, name: m('Sobre de campeón'), detail: m('Eliges 1 de 4 leyendas o ídolos'), cards: 4, foil: ['#f5b73b', '#7a4f0a'] };

/** Mis sobres: los ganados sin abrir (racha, misiones y torneo) y los player pick por elegir */
function MyPacks({ opener, pending }: { opener: ReturnType<typeof usePrizeOpener>; pending: string[] }) {
  const tiles: { key: string; pack: PackType; open: () => void; label: ReactNode }[] = [];
  const open = t('Abrir');
  for (let i = 0; i < opener.champion; i++) tiles.push({ key: `c${i}`, pack: CHAMPION, open: () => opener.open('champion'), label: open });
  for (let i = 0; i < opener.runner; i++) tiles.push({ key: `r${i}`, pack: RUNNER, open: () => opener.open('runner'), label: open });
  for (let i = 0; i < opener.semi; i++) tiles.push({ key: `s${i}`, pack: SEMI, open: () => opener.open('semi'), label: open });
  opener.gifts.forEach((id, i) => {
    const pack = PACKS.find((p) => p.id === id);
    if (pack) tiles.push({ key: `g${i}`, pack, open: () => opener.open('gift', i), label: open });
  });
  pending.forEach((id, i) => {
    const pick = PLAYER_PICKS.find((p) => p.id === id);
    if (pick) tiles.push({ key: `p${i}`, pack: pickPack(pick), open: () => opener.open(pick.id), label: <>{t('Elegir')} · <IconCoin className="size-[18px] shrink-0" />{fmtCoins(pick.price)}</> });
  });
  return (
    <>
      {tiles.map((tile) => (
        <PackTile key={tile.key} pack={tile.pack} off={!opener.ready} dim={false} free onBuy={tile.open} label={tile.label} />
      ))}
    </>
  );
}

/** Todas las cartas de la promo de Navidad, a la vista: con su cara, la media de siempre y la de Navidad */
function PromoShowcase({ pool, rating }: { pool: GamePlayer[]; rating: (p: GamePlayer) => number }) {
  const [open, setOpen] = useState(false);
  const promo = useMemo(() => pool.filter((p) => p.promo === 'xmas').sort((a, b) => rating(b) - rating(a)), [pool, rating]);
  const byId = useMemo(() => new Map(pool.map((p) => [p.id, p])), [pool]);
  if (!promo.length) return null;
  const before = (p: GamePlayer) => {
    const base = byId.get(baseId(p.id));
    return base ? rating(base) : undefined;
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="relative mb-5 flex w-full items-center gap-3 overflow-hidden rounded-[1.4rem] border-2 border-[#9fdcff] p-3 text-left shadow-[0_6px_0_#0a2a55,0_0_26px_-12px_#7fd3f5] transition-transform active:translate-y-1" style={{ backgroundImage: 'linear-gradient(160deg, #3d9be0, #1d5f9e 45%, #0d3566)' }}>
        <span className="flex shrink-0 -space-x-5">
          {promo.slice(0, 3).map((p) => (
            <span key={p.id} className="block w-12"><DraftCard player={p} rating={rating(p)} /></span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="display block text-2xl uppercase italic leading-tight text-white drop-shadow-[0_3px_0_rgb(0_0_0/0.35)]">{t('Promo de Navidad')}</span>
          <span className="block text-[11px] leading-snug text-white/75">{t('Ver las {n} cartas de la promo', { n: promo.length })}</span>
        </span>
        <ChevronRight {...ICON} size={18} className="text-white/80" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('Promo de Navidad')}>
        <ul className="grid grid-cols-3 gap-x-2 gap-y-3 pc:grid-cols-6">
          {promo.map((p) => {
            const was = before(p);
            return (
              <li key={p.id} className="flex flex-col items-center">
                <DraftCard player={p} rating={rating(p)} />
                {was !== undefined && (
                  <span className="mt-1 text-[11px] font-bold tabular-nums text-muted">{was} → <span className="text-gold">{rating(p)}</span> <span className="text-volt">+{rating(p) - was}</span></span>
                )}
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}

/** Un sobre en el escaparate */
function PackTile({ pack, special, off, dim, free, top, label, onBuy }: {
  pack: PackType;
  /** De tiempo limitado: con marco dorado */
  special?: boolean;
  /** No se puede comprar ahora */
  off: boolean;
  /** Además, el sobre se ve apagado */
  dim: boolean;
  free?: boolean;
  /** Etiqueta, reloj y lo que queda */
  top?: ReactNode;
  label: ReactNode;
  onBuy: () => void;
}) {
  // Los sobres de promo llevan su dibujo; el de Navidad del mes, el de la suya
  const art = pack.only ?? (pack.surePromo ? 'xmas' : undefined);
  const badge = pack.sure ? `${pack.sure}+` : pack.legend === 1 ? '★' : undefined;
  return (
    <li>
      <motion.button
        type="button"
        whileTap={off ? undefined : { y: 5, scale: 0.98 }}
        whileHover={off ? undefined : { y: -3 }}
        onClick={onBuy}
        disabled={off}
        // Gordo y con relieve, como las tiendas de los juegos de sobres
        className="group relative flex h-full w-full flex-col items-center gap-2 overflow-hidden rounded-[1.4rem] border-2 p-2.5 text-center disabled:!cursor-default pc:p-4"
        style={{
          borderColor: special ? '#f5b73b' : `${pack.foil[0]}${dim ? '40' : 'aa'}`,
          boxShadow: `0 6px 0 ${dim ? '#05080f' : `${pack.foil[1]}`}${special ? ', 0 0 26px -10px #f5b73b' : ''}`,
          backgroundImage: `radial-gradient(80% 55% at 50% 38%, ${pack.foil[0]}${special ? '66' : '44'}, transparent 70%), linear-gradient(180deg, ${pack.foil[1]}aa, #0b0f19 75%)`,
        }}
      >
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[38%] rounded-b-[50%] bg-white/[0.07]" />
        {top && <span className="flex w-full flex-col items-center gap-0.5">{top}</span>}
        {/* El sobre en grande, sobre un foco de su color, como en la tienda del EA FC */}
        <span className="relative block w-[80%] max-w-[13rem] pb-1 pt-1">
          {!dim && <span aria-hidden className="pointer-events-none absolute -bottom-1 left-1/2 h-6 w-[110%] -translate-x-1/2 rounded-[50%] blur-lg" style={{ background: pack.foil[0], opacity: 0.45 }} />}
          <span className="relative block transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:[transform:perspective(600px)_rotateY(-8deg)]">
            <PackArt foil={pack.foil} name={t(pack.name)} count={pack.cards} badge={badge} dim={dim} shine={!dim} overlay={art ? PROMO_SKINS[art].pack : undefined} />
          </span>
        </span>
        <span className="line-clamp-2 block min-h-[2.6em] w-full flex-1 text-[11px] leading-snug text-muted pc:text-xs">{t(pack.detail)}</span>
        <span className={`display flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border-2 text-xl uppercase ${off ? 'border-white/10 bg-white/[0.07] text-muted' : free ? 'border-[#9dffd0] bg-volt text-night shadow-[0_4px_0_#0a6b3e]' : 'border-[#ffe08a] bg-gradient-to-b from-[#ffe08a] to-[#f5a623] text-[#3a2300] shadow-[0_4px_0_#a8650a]'}`}>
          {label}
        </span>
      </motion.button>
    </li>
  );
}

const NONE: Record<string, number> = {};

/**
 * Una fila que no cabe: con flechas a los lados para pasar (con ratón no se puede deslizar) y la
 * elegida siempre a la vista. Las flechas solo salen si queda algo por ese lado.
 */
function ScrollRow({ watch, children }: { watch: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const measure = () => {
    const el = row.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };
  useEffect(() => {
    const el = row.current!;
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);
  // La elegida, a la vista
  useEffect(() => {
    row.current?.querySelector<HTMLElement>('[data-on]')?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
  }, [watch]);
  const go = (way: number) => row.current?.scrollBy({ left: way * row.current.clientWidth * 0.7, behavior: 'smooth' });
  const arrow = (way: number, show: boolean) => (
    <button
      type="button"
      onClick={() => go(way)}
      aria-label={way < 0 ? t('Anterior') : t('Siguiente')}
      tabIndex={show ? 0 : -1}
      className={`absolute bottom-2 top-0 z-10 flex items-center transition-opacity ${way < 0 ? 'left-0 bg-gradient-to-r pr-6' : 'right-0 justify-end bg-gradient-to-l pl-6'} from-night via-night/90 to-transparent ${show ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      <span className="grid size-9 place-items-center rounded-full border border-white/15 bg-surface text-ink shadow-[0_4px_12px_rgb(0_0_0/0.6)] hover:border-volt hover:text-volt">
        {way < 0 ? <ChevronLeft {...ICON} size={18} /> : <ChevronRight {...ICON} size={18} />}
      </span>
    </button>
  );
  return (
    <div className="relative">
      {arrow(-1, edges.left)}
      <div ref={row} onScroll={measure} className="no-scrollbar flex gap-1.5 overflow-x-auto pb-2">{children}</div>
      {arrow(1, edges.right)}
    </div>
  );
}

type Shelf = 'mine' | 'featured' | 'picks' | 'promos' | 'classic' | 'spots' | 'special';
/** Las pestañas de la tienda, como en el Ultimate Team */
const SHELVES: { id: Shelf; name: string }[] = [
  { id: 'mine', name: m('Mis sobres') },
  { id: 'featured', name: m('Destacados') },
  { id: 'picks', name: m('Player picks') },
  { id: 'promos', name: m('Promos') },
  { id: 'classic', name: m('Clásicos') },
  { id: 'spots', name: m('Por puesto') },
  { id: 'special', name: m('Especiales') },
];
/** En qué pestaña va cada sobre de siempre: el del día, con los destacados */
const shelfOf = (pack: PackType): Shelf =>
  pack.id === 'daily' ? 'mine' : pack.only ? 'promos' : pack.positions ? 'spots' : pack.sureIdol || pack.legend === 1 ? 'special' : 'classic';

const LEGENDS = 'leyendas';
const IDOLS = 'idolos';
/** En el álbum los ídolos y las promos van aparte, no con su club */
const albumOf = (p: GamePlayer) => p.promo ?? (p.idol ? IDOLS : groupOf(p));

/** Tu colección: por ligas y por clubes, con lo que tienes en color y lo que falta apagado. */
function Album({ pool, rating }: { pool: GamePlayer[]; rating: (p: GamePlayer) => number }) {
  const [collection] = useCollection();
  const owned = useMemo(() => new Set(collection.cards), [collection.cards]);
  const [stored, setLeague] = useStored<string>('draft-album-liga', 'esp.1');
  const [club, setClub] = useState<string>();
  const [seen, setSeen] = useState<GamePlayer>();
  const mine = pool.filter((p) => owned.has(p.id));
  const best = [...mine].sort((a, b) => rating(b) - rating(a)).slice(0, 12);
  const groups: { id: string; name: string }[] = [...PROMOS.map((id) => ({ id, name: t(PROMO_SKINS[id].album) })), ...COMPETITIONS.map((c) => ({ id: c.code, name: c.name })), { id: IDOLS, name: t('Ídolos') }, { id: LEGENDS, name: t('Leyendas') }]
    // Sin cartas no se enseña: un grupo vacío no lleva a nada
    .filter((g) => pool.some((p) => albumOf(p) === g.id));
  const league = groups.some((g) => g.id === stored) ? stored : groups.find((g) => !PROMOS.includes(g.id as never))?.id ?? groups[0]?.id ?? stored;
  const inLeague = pool.filter((p) => albumOf(p) === league);
  const clubs = [...new Set(inLeague.map((p) => p.team))]
    .map((id) => {
      const squad = inLeague.filter((p) => p.team === id);
      return { id, name: teamById(id).name, total: squad.length, have: squad.filter((p) => owned.has(p.id)).length };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  const cards = (list: GamePlayer[]) => [...list].sort((a, b) => rating(b) - rating(a));
  const grid = (list: GamePlayer[]) => (
    <ul className="grid grid-cols-4 gap-2 pc:grid-cols-8">
      {cards(list).map((p) => {
        const has = owned.has(p.id);
        return (
          <li key={p.id} className="relative">
            <button type="button" onClick={() => has && setSeen(p)} disabled={!has} aria-label={has ? `${p.name}, ${rating(p)}` : `${p.name}: ${t('te falta')}`} className="block w-full disabled:!cursor-default">
              <span className={`block ${has ? '' : 'opacity-30 grayscale'}`}><DraftCard player={p} rating={rating(p)} /></span>
            </button>
            {!has && <span aria-hidden className="pointer-events-none absolute right-0 top-0 grid size-5 place-items-center rounded-full bg-night/90 text-muted"><Lock {...ICON} size={11} /></span>}
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* Tus mejores cartas, fuera y en abanico, encima del recuento */}
      <div
        className="relative overflow-hidden rounded-[1.4rem] border-2 border-[#c06bff]/70 p-4 shadow-[0_6px_0_#3b1280,0_20px_36px_-20px_#c06bff]"
        style={{ background: 'radial-gradient(90% 80% at 50% 20%, #c06bff55, transparent 65%), linear-gradient(180deg, #18233d, #0a0f1c 85%)' }}
      >
        <span aria-hidden className="pointer-events-none absolute inset-0 opacity-25 mix-blend-screen" style={{ background: 'repeating-conic-gradient(from 0deg at 50% 30%, #c06bff55 0deg 8deg, transparent 8deg 22deg)' }} />
        {best.length > 0 && (
          <>
            <span className="relative block text-center text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#e9d5ff]">{t('Tus mejores cartas')}</span>
            <Fan cards={best.length >= 3 ? [best[3], best[1], best[0], best[2], best[4]].filter(Boolean) : best.slice(0, 2)} rating={rating} width="w-[4.6rem] pc:w-28" />
          </>
        )}
        <span className="relative mt-1 flex items-end justify-between gap-3">
          <span>
            <span className="display block text-4xl leading-none">{mine.length}<span className="text-white/50">/{pool.length}</span></span>
            <span className="text-xs font-bold uppercase tracking-widest text-white/70">{t('Cartas conseguidas')}</span>
          </span>
          <IconCards className="size-10 shrink-0 text-[#c06bff]" />
        </span>
        <span className="relative mt-2 block h-2.5 overflow-hidden rounded-full bg-black/40">
          <span className="block h-full rounded-full bg-gradient-to-r from-[#c06bff] to-[#ffe08a]" style={{ width: `${(mine.length / pool.length) * 100}%`, minWidth: mine.length ? 8 : 0 }} />
        </span>
      </div>

      {!!best.length && (
        <>
          <h2 className="mb-2 mt-5 text-[11px] font-extrabold uppercase tracking-widest text-volt">{t('Tus mejores cartas')}</h2>
          <ScrollRow watch="">
            {best.map((p) => (
              <span key={p.id} className="block w-20 shrink-0 pc:w-24">
                <button type="button" onClick={() => setSeen(p)} aria-label={`${p.name}, ${rating(p)}`} className="block w-full"><DraftCard player={p} rating={rating(p)} /></button>
              </span>
            ))}
          </ScrollRow>
        </>
      )}

      <h2 className="mb-2 mt-5 text-[11px] font-extrabold uppercase tracking-widest text-volt">{t('Todas las cartas')}</h2>
      <ScrollRow watch={league}>
        {groups.map((g) => {
          const all = pool.filter((p) => albumOf(p) === g.id);
          return (
            <button key={g.id} type="button" aria-pressed={league === g.id} data-on={league === g.id || undefined} onClick={() => setLeague(g.id)} className={`min-h-11 shrink-0 rounded-full border px-4 text-[13px] font-bold ${league === g.id ? 'border-volt bg-volt text-night' : 'border-white/[0.1] bg-white/[0.05] text-ink'}`}>
              {g.name} <span className="opacity-70">{all.filter((p) => owned.has(p.id)).length}/{all.length}</span>
            </button>
          );
        })}
      </ScrollRow>

      {league === LEGENDS || league === IDOLS || (PROMOS as string[]).includes(league) ? grid(inLeague) : (
        <ul className="grid gap-2 pc:grid-cols-2">
          {clubs.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => setClub(c.id)} className="card flex min-h-14 w-full items-center gap-3 !px-4 !py-2 text-left">
                <TeamCrest team={c.id} size={30} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{c.name}</span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/10">
                    <span className="block h-full rounded-full bg-gold" style={{ width: `${(c.have / c.total) * 100}%` }} />
                  </span>
                </span>
                <span className="display text-lg text-muted">{c.have}/{c.total}</span>
                <ChevronRight {...ICON} size={16} className="text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={!!club} onClose={() => setClub(undefined)} title={club ? teamById(club).name : ''}>
        {club && grid(inLeague.filter((p) => p.team === club))}
      </Sheet>
      {seen && isTopCard(seen) ? <LegendSheet player={seen} onClose={() => setSeen(undefined)} /> : (
        <Sheet open={!!seen} onClose={() => setSeen(undefined)} title={seen?.name ?? ''}>
          {seen && (
            <div className="flex flex-col items-center py-2 text-center">
              <span className="w-48"><DraftCard player={seen} rating={rating(seen)} showcase /></span>
              <span className="mt-3 flex items-center gap-1.5 text-sm text-muted">
                <PlayerCrest player={seen} size={18} />{originOf(seen)}{seen.nation ? ` · ${countryEs(seen.nation)}` : ''}
              </span>
              <CardSpots player={seen} center />
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}

/** Dos plantillas que encajan: el dibujo de los SBC */
function IconSbc() {
  return (
    <svg viewBox="0 0 64 64" className="size-20 pc:size-24" aria-hidden>
      <defs><linearGradient id="sbc-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5eead4" /><stop offset="1" stopColor="#0d9488" /></linearGradient></defs>
      <path d="M10 14h18v8a5 5 0 1 0 0 10v8H10z" fill="url(#sbc-g)" stroke="#ccfbf1" strokeWidth="2" strokeLinejoin="round" />
      <path d="M36 14h18v26H36v-8a5 5 0 1 1 0-10z" fill="#134e4a" stroke="#5eead4" strokeWidth="2" strokeLinejoin="round" />
      <path d="M18 48l6 6 12-12" fill="none" stroke="#ccfbf1" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Dos cartas iguales, una encima de otra: el dibujo de los repetidos */
function IconDupes() {
  return (
    <svg viewBox="0 0 64 64" className="size-20 pc:size-24" aria-hidden>
      <rect x="22" y="8" width="28" height="38" rx="5" fill="#0c3a63" stroke="#7dd3fc" strokeWidth="2" transform="rotate(10 36 27)" />
      <rect x="14" y="14" width="28" height="38" rx="5" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="2" />
      <text x="28" y="40" textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff" fontFamily="Kanit, sans-serif">×2</text>
    </svg>
  );
}
