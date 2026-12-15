/*
 * El modo draft: jugar uno, montar tu equipo con tus cartas, comprar sobres con las monedas de los
 * juegos y tu colección con todas las cartas que hay. Todo se guarda en este dispositivo.
 */
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Clock, Coins, LayoutGrid, Lock, Package, Play, Shirt, Swords, Trophy } from 'lucide-react';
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
import { Button, EmptyState, ICON, PageHeader, Sheet, SkeletonRows } from '../components/ui';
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
          <span
            className="display flex items-center gap-1.5 rounded-2xl border-2 border-[#ffe08a] px-3 py-1 text-2xl text-[#3a2300]"
            style={{ background: 'linear-gradient(180deg, #ffe08a, #f5a623)', boxShadow: '0 4px 0 #a8650a, 0 10px 22px -10px #f5b73b' }}
            aria-label={`${t('Monedas')}: ${coins}`}
          >
            <Coins {...ICON} size={20} strokeWidth={2.6} />{coins}
          </span>
        }
      />
      {/* El menú, a lo Pacybits: cuatro botones gordos de colores */}
      <nav aria-label={t('Draft')} className="mx-auto grid max-w-3xl grid-cols-4 gap-2 pc:gap-3">
        {MENU.map((item, i) => {
          const on = item.id === tab;
          return (
            <motion.button
              key={item.id}
              type="button"
              aria-current={on ? 'page' : undefined}
              onClick={() => (item.id === 'team' ? go('draft/equipo') : setTab(item.id))}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: on ? -3 : 0, scale: on ? 1.04 : 1 }}
              whileTap={{ y: 4, scale: 0.97 }}
              transition={{ ...spring, delay: i * 0.03 }}
              className={`relative flex min-h-[4.6rem] flex-col items-center justify-center gap-1 overflow-hidden rounded-[1.2rem] border-2 px-1 pb-1.5 pt-2 text-white pc:min-h-24 ${on ? '' : 'saturate-[0.75] brightness-90'}`}
              style={{
                background: `linear-gradient(170deg, ${item.color[0]}, ${item.color[1]})`,
                borderColor: on ? '#fff' : `${item.color[0]}`,
                boxShadow: `0 5px 0 ${item.color[2]}${on ? `, 0 0 26px -4px ${item.color[0]}` : ''}`,
              }}
            >
              <span aria-hidden className="absolute inset-x-0 top-0 h-1/2 bg-white/15" />
              <item.icon {...ICON} size={26} strokeWidth={2.4} className="relative drop-shadow-[0_2px_0_rgb(0_0_0/0.35)] pc:size-8" />
              <span className="display relative text-[13px] uppercase leading-none drop-shadow-[0_2px_0_rgb(0_0_0/0.35)] pc:text-lg">{t(item.label)}</span>
            </motion.button>
          );
        })}
      </nav>
      <div className="mt-4">
        {tab === 'play' ? <PlayTab go={go} setTab={setTab} />
          : ready ? (tab === 'packs' ? <Store pool={pool} rating={rating} /> : <Album pool={pool} rating={rating} />)
          : data.error ? <EmptyState art="red" title={t('Sin jugadores')} text={t('No se pudo descargar la lista de jugadores. Revisa tu conexión.')} action={<Button onClick={data.reload}>{t('Reintentar')}</Button>} />
          : <SkeletonRows rows={4} />}
      </div>
    </>
  );
}

/** Las secciones del draft, cada una con su color: claro, oscuro y el del relieve */
const MENU: { id: Tab | 'team'; label: string; icon: typeof Play; color: [string, string, string] }[] = [
  { id: 'play', label: m('Jugar'), icon: Play, color: ['#34d058', '#13843a', '#0a4f22'] },
  { id: 'team', label: m('Mi equipo'), icon: Shirt, color: ['#3b9cff', '#1554c0', '#0b2f73'] },
  { id: 'packs', label: m('Sobres'), icon: Package, color: ['#ffb02e', '#e0590b', '#8a3205'] },
  { id: 'cards', label: m('Colección'), icon: LayoutGrid, color: ['#c06bff', '#6d28d9', '#3b1280'] },
];

/** Una baldosa gorda y con relieve, como los menús de los juegos de sobres */
function Chunky({ color, onClick, delay = 0, className = '', children }: { color: [string, string, string]; onClick: () => void; delay?: number; className?: string; children: ReactNode }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3 }}
      whileTap={{ y: 5, scale: 0.98 }}
      transition={{ ...spring, delay }}
      className={`relative block overflow-hidden rounded-[1.6rem] border-2 p-4 text-left text-white ${className}`}
      style={{ background: `linear-gradient(165deg, ${color[0]}, ${color[1]} 75%)`, borderColor: color[0], boxShadow: `0 7px 0 ${color[2]}, 0 18px 34px -16px ${color[0]}` }}
    >
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[45%] rounded-b-[50%] bg-white/[0.13]" />
      <span aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.09]" style={{ backgroundImage: 'repeating-linear-gradient(115deg, #fff 0 16px, transparent 16px 32px)' }} />
      {children}
    </motion.button>
  );
}

const pop = 'drop-shadow-[0_3px_0_rgb(0_0_0/0.35)]';

function PlayTab({ go, setTab }: Pick<ScreenProps, 'go'> & { setTab: (tab: Tab) => void }) {
  const [best] = useBest('draft');
  const [cups] = useStored<number>('draft-cups', 0);
  const [saved] = useStored<object | null>('draft-partida', null);
  const [daily] = useStored<string>('draft-sobre-diario', '');
  const [collection] = useCollection();
  const free = daily !== today();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="grid grid-cols-2 gap-3 pb-1 pc:grid-cols-4 pc:gap-4">
        <Chunky color={['#ffc53d', '#e8650f', '#8f3606']} onClick={() => go('draft/jugar')} className="col-span-2 min-h-44 pc:row-span-2 pc:min-h-0">
          {/* Un sobre asomando por la esquina, como en la portada de los juegos de sobres */}
          <span aria-hidden className="pointer-events-none absolute -bottom-12 -right-5 w-24 rotate-[16deg] opacity-90 pc:-bottom-8 pc:w-36">
            <PackArt foil={['#fff1b8', '#b8620a']} shine={false} />
          </span>
          <span className={`relative block text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#fff3c4]`}>{t('Monta tu once con sobres')}</span>
          <span className={`display relative mt-1 block text-[2.6rem] uppercase italic leading-[0.95] pc:text-6xl ${pop}`}>{saved ? t('Tu draft a medias') : t('Jugar draft')}</span>
          <span className="relative mt-2 block max-w-[70%] text-sm font-semibold text-white/85 pc:max-w-[22rem]">{t('Formación, capitán, un sobre por puesto y un torneo de tres rondas.')}</span>
          <span className="display relative mt-4 inline-flex min-h-12 items-center gap-2 rounded-2xl border-2 border-white bg-white px-5 text-xl uppercase text-[#b34706] shadow-[0_4px_0_#8f3606]">
            <Play {...ICON} size={18} className="fill-current" />{saved ? t('Continuar') : t('Empezar')}
          </span>
        </Chunky>
        <Chunky color={['#34d058', '#13843a', '#0a4f22']} onClick={() => go('draft/online')} delay={0.05} className="col-span-2 pc:col-span-2">
          <span className={`relative block text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#d6ffe0]`}>{t('Con Mi equipo')}</span>
          <span className={`display relative mt-1 flex items-center gap-2 text-3xl uppercase italic leading-none pc:text-4xl ${pop}`}><Swords {...ICON} size={28} />{t('Partidos online')}</span>
          <span className="relative mt-1.5 block text-[13px] font-semibold text-white/85">{t('Reta a tus amigos con un código o busca un rival de tu nivel. Clasificación, monedas y penaltis que tiras tú.')}</span>
        </Chunky>
        <Chunky color={['#ffb02e', '#e0590b', '#8a3205']} onClick={() => setTab('packs')} delay={0.1} className="min-h-36">
          {free && <span className="display absolute right-2 top-2 z-10 rotate-6 rounded-lg border-2 border-white bg-[#ff2e6a] px-2 text-sm uppercase leading-6 shadow-[0_3px_0_#8a0a32]">{t('Gratis')}</span>}
          <span aria-hidden className="relative mx-auto block w-16 -rotate-6 pc:w-20"><PackArt foil={['#38bdf8', '#0c3a63']} shine={false} /></span>
          <span className={`display relative mt-2 block text-center text-2xl uppercase italic leading-none ${pop}`}>{t('Sobres')}</span>
        </Chunky>
        <Chunky color={['#c06bff', '#6d28d9', '#3b1280']} onClick={() => setTab('cards')} delay={0.15} className="min-h-36">
          <span aria-hidden className="relative mx-auto grid h-[5.4rem] w-16 place-items-center pc:w-20">
            {[-12, 0, 12].map((r, k) => (
              <span key={r} className="absolute h-[5rem] w-[3.6rem] rounded-lg border-2 border-white/70" style={{ transform: `rotate(${r}deg) translateX(${(k - 1) * 6}px)`, background: k === 1 ? 'linear-gradient(160deg, #fff3c4, #f2b630)' : 'linear-gradient(160deg, #e9d5ff, #8b5cf6)', boxShadow: '0 3px 0 rgb(0 0 0 / 0.3)' }} />
            ))}
            <LayoutGrid {...ICON} size={22} className="relative text-[#5b21b6]" />
          </span>
          <span className={`display relative mt-2 block text-center text-2xl uppercase italic leading-none ${pop}`}>{t('Colección')}</span>
          <span className="relative block text-center text-xs font-extrabold text-white/80">{t('{n} cartas', { n: collection.cards.length })}</span>
        </Chunky>
        <Chunky color={['#3b9cff', '#1554c0', '#0b2f73']} onClick={() => go('draft/equipo')} delay={0.2} className="col-span-2 flex items-center gap-3 pc:col-span-4">
          <span className="relative flex items-center gap-3">
            <Shirt {...ICON} size={40} strokeWidth={2.2} className={pop} />
            <span>
              <span className={`display block text-3xl uppercase italic leading-none ${pop}`}>{t('Mi equipo')}</span>
              <span className="block text-[13px] font-semibold text-white/85">{t('Abre sobres y monta tu equipo con las cartas que te salgan. El sobre de cada día es gratis.')}</span>
            </span>
          </span>
        </Chunky>
      </div>
      <DraftMissions />
      <div className="grid grid-cols-2 gap-2 text-center">
        <span className="rounded-2xl border-2 border-white/15 bg-[#121a2b] p-3 shadow-[0_5px_0_#05080f]">
          <span className="display block text-3xl">{best || '—'}</span>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Mejor nivel')}</span>
        </span>
        <span className="rounded-2xl border-2 border-gold/40 bg-[#1f1708] p-3 shadow-[0_5px_0_#05080f]">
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
            <button key={shelf.id} type="button" role="tab" aria-selected={on} onClick={() => setAisle(shelf.id)} className={`display relative mb-1.5 flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border-2 px-4 text-base uppercase tracking-wide transition-transform active:translate-y-1 ${on ? 'border-[#ffe08a] bg-gradient-to-b from-[#ffe08a] to-[#f5a623] text-[#3a2300] shadow-[0_4px_0_#a8650a]' : 'border-white/15 bg-[#162036] text-ink/80 shadow-[0_4px_0_#05080f] hover:text-ink'}`}>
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
