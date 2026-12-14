/*
 * El modo draft: jugar uno, montar tu equipo con tus cartas, comprar sobres con las monedas de los
 * juegos y tu colección con todas las cartas que hay. Todo se guarda en este dispositivo.
 */
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Clock, Coins, Lock, Play, Swords, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ScreenProps } from '../App';
import { PlayerCrest, TeamCrest } from '../components/club';
import { originOf } from '../components/origin';
import { CardSpots, DraftCard } from '../components/DraftCard';
import { DraftMissions } from '../components/DraftMissions';
import { DraftRewards } from '../components/DraftRewards';
import { LegendSheet } from '../components/LegendSheet';
import { PackArt } from '../components/PackArt';
import { PackOpening } from '../components/PackOpening';
import { PROMO_SKINS } from '../components/promoSkins';
import { Button, EmptyState, ICON, PageHeader, Segmented, Sheet, SkeletonRows } from '../components/ui';
import { COMPETITIONS } from '../data/competitions';
import { countryEs } from '../data/countries';
import { TINTS } from '../data/gameTints';
import { groupOf, isTopCard, type GamePlayer } from '../data/pools';
import { baseId } from '../data/promo';
import { teamById } from '../data/teams';
import { m, t } from '../i18n';
import { castFrom, today, useBest, useGamePlayers, useRewards } from '../lib/arcade';
import { useIdols } from '../lib/idols';
import { useCollection } from '../lib/collection';
import { toast } from '../lib/fx';
import { openOnServer } from '../lib/wallet';
import { spring } from '../lib/core';
import { useStadiumTint } from '../lib/fx';
import { useStored } from '../lib/storage';
import { countdown, openPack, PACKS, spare, specials, type PackType, type Special } from '../logic/packs';
import { PROMOS } from '../logic/promo';
import { ratingsFor } from '../logic/ratings';

type Tab = 'play' | 'packs' | 'cards';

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
          <span className="display flex items-center gap-1.5 rounded-full border border-gold/50 bg-gold/10 px-3 py-1.5 text-xl text-gold" aria-label={`${t('Monedas')}: ${coins}`}>
            <Coins {...ICON} size={18} />{coins}
          </span>
        }
      />
      <Segmented<Tab | 'team'>
        label={t('Draft')}
        value={tab}
        // Mi equipo no es un apartado de esta página: se abre a pantalla completa
        onChange={(id) => (id === 'team' ? go('draft/equipo') : setTab(id))}
        options={[{ id: 'play', label: t('Jugar') }, { id: 'team', label: t('Mi equipo') }, { id: 'packs', label: t('Sobres') }, { id: 'cards', label: t('Colección') }]}
      />
      <div className="mt-4">
        {tab === 'play' ? <PlayTab go={go} />
          : ready ? (tab === 'packs' ? <Store pool={pool} rating={rating} /> : <Album pool={pool} rating={rating} />)
          : data.error ? <EmptyState art="red" title={t('Sin jugadores')} text={t('No se pudo descargar la lista de jugadores. Revisa tu conexión.')} action={<Button onClick={data.reload}>{t('Reintentar')}</Button>} />
          : <SkeletonRows rows={4} />}
      </div>
    </>
  );
}

function PlayTab({ go }: Pick<ScreenProps, 'go'>) {
  const [best] = useBest('draft');
  const [cups] = useStored<number>('draft-cups', 0);
  const [saved] = useStored<object | null>('draft-partida', null);
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <motion.button
        type="button"
        onClick={() => go('draft/jugar')}
        whileTap={{ scale: 0.97 }}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={spring}
        className="relative block w-full overflow-hidden rounded-3xl border border-gold/50 p-5 text-left shadow-[0_20px_50px_-24px_#f5b73b]"
        style={{ background: 'linear-gradient(150deg, #7a5410, #2a1d06 55%, #0b0f19)' }}
      >
        <span aria-hidden className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'repeating-linear-gradient(115deg, #fff 0 22px, transparent 22px 44px)' }} />
        <span aria-hidden className="shine absolute inset-0" />
        <span className="relative block text-[11px] font-extrabold uppercase tracking-[0.24em] text-gold">{t('Monta tu once con sobres')}</span>
        <span className="display relative mt-1 block text-4xl uppercase italic leading-none">{saved ? t('Tu draft a medias') : t('Jugar draft')}</span>
        <span className="relative mt-2 block text-sm text-muted">{t('Formación, capitán, un sobre por puesto y un torneo de tres rondas.')}</span>
        <span className="display relative mt-4 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-volt px-5 text-xl uppercase text-night"><Play {...ICON} size={18} />{saved ? t('Continuar') : t('Empezar')}</span>
      </motion.button>
      {/* Con tu equipo de sobres: contra tus amigos y contra los equipos de los demás */}
      <motion.button
        type="button"
        onClick={() => go('draft/online')}
        whileTap={{ scale: 0.97 }}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...spring, delay: 0.06 }}
        className="relative block w-full overflow-hidden rounded-3xl border border-volt/50 p-5 text-left shadow-[0_20px_50px_-24px_rgb(0_245_140/0.8)]"
        style={{ background: 'linear-gradient(150deg, #0d5a3c, #062419 55%, #0b0f19)' }}
      >
        <span aria-hidden className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'repeating-linear-gradient(115deg, #fff 0 22px, transparent 22px 44px)' }} />
        <span className="relative block text-[11px] font-extrabold uppercase tracking-[0.24em] text-volt">{t('Con Mi equipo')}</span>
        <span className="display relative mt-1 flex items-center gap-2 text-4xl uppercase italic leading-none"><Swords {...ICON} size={30} />{t('Partidos online')}</span>
        <span className="relative mt-2 block text-sm text-muted">{t('Reta a tus amigos con un código o busca un rival de tu nivel. Clasificación, monedas y penaltis que tiras tú.')}</span>
      </motion.button>
      <DraftMissions />
      <div className="grid grid-cols-2 gap-2 text-center">
        <span className="card !p-3">
          <span className="display block text-3xl">{best || '—'}</span>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Mejor nivel')}</span>
        </span>
        <span className="card !p-3">
          <span className="display flex items-center justify-center gap-1.5 text-3xl text-gold"><Trophy {...ICON} size={22} />{cups}</span>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Copas ganadas')}</span>
        </span>
      </div>
      <DraftRewards />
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
  const [aisle, setAisle] = useStored<Shelf>('draft-tienda', 'featured');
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
          const hot = shelf.id === 'featured' && (!claimed || limited.some((s) => s.open && leftOf(s) > 0));
          return (
            <button key={shelf.id} type="button" role="tab" aria-selected={on} onClick={() => setAisle(shelf.id)} className={`display relative flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm uppercase tracking-wide transition-colors ${on ? 'border-gold bg-gold text-night shadow-[0_0_18px_-6px_#f5b73b]' : 'border-white/10 bg-white/[0.04] text-muted hover:text-ink'}`}>
              {t(shelf.name)}
              {hot && !on && <span aria-hidden className="size-1.5 rounded-full bg-volt shadow-[0_0_6px_#00f58c]" />}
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
              label={!s.open ? <><Lock {...ICON} size={15} />{t('Pronto')}</> : !left ? t('Agotado') : <><Coins {...ICON} size={16} />{s.price}</>}
            />
          );
        })}
        {PACKS.filter((pack) => shelfOf(pack) === aisle).map((pack) => {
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
              label={free ? (claimed ? t('Mañana otro') : t('Gratis')) : complete ? t('Completas') : <><Coins {...ICON} size={16} />{pack.price}</>}
            />
          );
        })}
      </ul>
      {opened && <PackOpening {...opened} rating={rating} onClose={() => setOpened(undefined)} />}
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
      <button type="button" onClick={() => setOpen(true)} className="mb-4 flex w-full items-center gap-3 overflow-hidden rounded-3xl border border-[#7cc9f0]/60 p-3 text-left shadow-[0_0_26px_-12px_#7fd3f5]" style={{ backgroundImage: 'linear-gradient(135deg, #1d5f9e, #0d3566 55%, #061a38)' }}>
        <span className="flex shrink-0 -space-x-5">
          {promo.slice(0, 3).map((p) => (
            <span key={p.id} className="block w-12"><DraftCard player={p} rating={rating(p)} /></span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="display block text-lg uppercase leading-tight text-white">{t('Promo de Navidad')}</span>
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
        whileTap={{ scale: 0.96 }}
        onClick={onBuy}
        disabled={off}
        className={`group relative flex h-full w-full flex-col items-center gap-2 overflow-hidden rounded-2xl border p-2.5 text-center transition-colors disabled:!cursor-default hover:enabled:border-white/25 pc:p-4 ${special ? 'border-gold/60 shadow-[0_0_26px_-12px_#f5b73b]' : 'border-white/[0.1]'}`}
        style={{ backgroundImage: `radial-gradient(80% 55% at 50% 38%, ${pack.foil[0]}${special ? '55' : '33'}, transparent 70%), linear-gradient(180deg, ${pack.foil[1]}66, #0b0f19 70%)` }}
      >
        {top && <span className="flex w-full flex-col items-center gap-0.5">{top}</span>}
        {/* El sobre en grande, sobre un foco de su color, como en la tienda del EA FC */}
        <span className="relative block w-[80%] max-w-[13rem] pb-1 pt-1">
          {!dim && <span aria-hidden className="pointer-events-none absolute -bottom-1 left-1/2 h-6 w-[110%] -translate-x-1/2 rounded-[50%] blur-lg" style={{ background: pack.foil[0], opacity: 0.45 }} />}
          <span className="relative block transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:[transform:perspective(600px)_rotateY(-8deg)]">
            <PackArt foil={pack.foil} name={t(pack.name)} count={pack.cards} badge={badge} dim={dim} shine={!dim} overlay={art ? PROMO_SKINS[art].pack : undefined} />
          </span>
        </span>
        <span className="line-clamp-2 block min-h-[2.6em] w-full flex-1 text-[11px] leading-snug text-muted pc:text-xs">{t(pack.detail)}</span>
        <span className={`display flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl text-lg uppercase ${off ? 'bg-white/[0.07] text-muted' : free ? 'bg-volt text-night' : 'bg-gold text-night'}`}>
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

type Shelf = 'featured' | 'promos' | 'classic' | 'spots' | 'special';
/** Las pestañas de la tienda, como en el Ultimate Team */
const SHELVES: { id: Shelf; name: string }[] = [
  { id: 'featured', name: m('Destacados') },
  { id: 'promos', name: m('Promos') },
  { id: 'classic', name: m('Clásicos') },
  { id: 'spots', name: m('Por puesto') },
  { id: 'special', name: m('Especiales') },
];
/** En qué pestaña va cada sobre de siempre: el del día, con los destacados */
const shelfOf = (pack: PackType): Shelf =>
  pack.id === 'daily' ? 'featured' : pack.only ? 'promos' : pack.positions ? 'spots' : pack.sureIdol || pack.legend === 1 ? 'special' : 'classic';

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
      <div className="card p-4">
        <span className="display block text-4xl">{mine.length}<span className="text-muted">/{pool.length}</span></span>
        <span className="text-xs font-bold uppercase tracking-widest text-muted">{t('Cartas conseguidas')}</span>
        <span className="mt-2 block h-2 overflow-hidden rounded-full bg-white/10">
          <span className="block h-full rounded-full bg-gold" style={{ width: `${(mine.length / pool.length) * 100}%`, minWidth: mine.length ? 8 : 0 }} />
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
