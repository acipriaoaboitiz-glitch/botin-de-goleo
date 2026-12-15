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
import { DraftRewards } from '../components/DraftRewards';
import { LegendSheet } from '../components/LegendSheet';
import { PackArt } from '../components/PackArt';
import { IconBall, IconCards, CoinPill, IconCoin, IconJersey, IconPack, IconTrophy, IconVersus, MiniPitch } from '../components/draftIcons';
import { PackOpening } from '../components/PackOpening';
import { PROMO_SKINS } from '../components/promoSkins';
import { Button, EmptyState, ICON, PageHeader, Sheet, SkeletonRows } from '../components/ui';
import { COMPETITIONS } from '../data/competitions';
import { countryEs } from '../data/countries';
import { TINTS } from '../data/gameTints';
import { groupOf, isTopCard, type GamePlayer } from '../data/pools';
import { baseId } from '../data/promo';
import { teamById } from '../data/teams';
import type { Spot } from '../data/formations';
import { m, t } from '../i18n';
import { castFrom, today, useBest, useGamePlayers, useRewards } from '../lib/arcade';
import { useIdols } from '../lib/idols';
import { useCollection } from '../lib/collection';
import { toast } from '../lib/fx';
import { openOnServer } from '../lib/wallet';
import { shuffle, spring } from '../lib/core';
import { useStadiumTint } from '../lib/fx';
import { useStored } from '../lib/storage';
import { countdown, openPack, PACKS, spare, specials, type PackType, type Special } from '../logic/packs';
import { PROMOS } from '../logic/promo';
import { positionsOf } from '../logic/positions';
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
          <span aria-label={`${t('Monedas')}: ${coins}`}><CoinPill coins={coins} big /></span>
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
              animate={{ opacity: 1, y: on ? -3 : 0 }}
              whileTap={{ y: 4, scale: 0.97 }}
              transition={{ ...spring, delay: i * 0.03 }}
              className="relative flex min-h-[5.2rem] flex-col items-center justify-end gap-1 overflow-hidden rounded-[1.2rem] border-2 px-1 pb-2 pt-1 pc:min-h-28"
              style={{
                borderColor: on ? item.color[0] : 'rgb(255 255 255 / 0.1)',
                background: on ? `radial-gradient(90% 70% at 50% 30%, ${item.color[0]}77, transparent 70%), linear-gradient(180deg, #1b2742, #0b111f)` : 'linear-gradient(180deg, #151f35, #0b111f)',
                boxShadow: `0 5px 0 ${on ? item.color[1] : '#05080f'}${on ? `, 0 0 24px -6px ${item.color[0]}` : ''}`,
              }}
            >
              <item.icon className={`size-11 drop-shadow-[0_4px_4px_rgb(0_0_0/0.5)] transition-transform pc:size-14 ${on ? 'scale-110' : 'opacity-85 grayscale-[0.3]'}`} />
              <span className={`display text-[13px] uppercase leading-none pc:text-lg ${on ? 'text-white' : 'text-white/60'}`}>{t(item.label)}</span>
              {on && <span aria-hidden className="absolute inset-x-3 bottom-0 h-1 rounded-t-full" style={{ background: item.color[0] }} />}
            </motion.button>
          );
        })}
      </nav>
      <div className="mt-4">
        {tab === 'play' ? <PlayTab go={go} setTab={setTab} pool={pool} rating={rating} />
          : ready ? (tab === 'packs' ? <Store pool={pool} rating={rating} /> : <Album pool={pool} rating={rating} />)
          : data.error ? <EmptyState art="red" title={t('Sin jugadores')} text={t('No se pudo descargar la lista de jugadores. Revisa tu conexión.')} action={<Button onClick={data.reload}>{t('Reintentar')}</Button>} />
          : <SkeletonRows rows={4} />}
      </div>
    </>
  );
}

/** Las secciones del draft, cada una con su color: el de acento y el del relieve */
const MENU: { id: Tab | 'team'; label: string; icon: (p: { className?: string }) => ReactNode; color: [string, string] }[] = [
  { id: 'play', label: m('Jugar'), icon: IconBall, color: ['#34d058', '#0a4f22'] },
  { id: 'team', label: m('Mi equipo'), icon: IconJersey, color: ['#3b9cff', '#0b2f73'] },
  { id: 'packs', label: m('Sobres'), icon: IconPack, color: ['#ffb02e', '#8a3205'] },
  { id: 'cards', label: m('Colección'), icon: IconCards, color: ['#c06bff', '#3b1280'] },
];

/**
 * Una baldosa como las de la app del FUT o Pacybits: panel oscuro con un foco de su color,
 * el dibujo grande y el título abajo sobre una franja del color.
 */
function Panel({ color, onClick, delay = 0, className = '', art, title, sub, badge }: {
  color: [string, string];
  onClick: () => void;
  delay?: number;
  className?: string;
  art: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  badge?: ReactNode;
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
      <span className="relative flex min-h-0 flex-1 items-center justify-center p-2 transition-transform duration-300 group-hover:scale-105">{art}</span>
      <span className="relative block border-t-2 px-3.5 pb-3 pt-2" style={{ borderColor: color[0], background: `linear-gradient(90deg, ${color[0]}38, ${color[0]}10)` }}>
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

/** La portada del draft como su pantalla de selección: un campo en perspectiva con el once de leyendas en cartas */
function DraftPreview({ pool, rating }: { pool: GamePlayer[]; rating: (p: GamePlayer) => number }) {
  const xi = useMemo(() => {
    // De todo un poco, como un draft de verdad: leyendas, ídolos, Halloween, Navidad, otras promos y oros, distinto cada vez
    const kindOf = (p: GamePlayer) => (isTopCard(p) ? 'legend' : p.idol ? 'idol' : p.promo === 'halloween' || p.promo === 'xmas' ? p.promo : p.promo ? 'promo' : 'gold');
    // Los oros, solo estrellas del momento (85 o más); lo especial, de 86 para arriba
    const good = pool.filter((p) => rating(p) >= (kindOf(p) === 'gold' ? 85 : 86));
    const used = new Set<string>();
    const kinds = shuffle(['legend', 'legend', 'idol', 'idol', 'halloween', 'xmas', 'promo', 'gold', 'gold', 'gold', 'xmas']);
    let k = 0;
    // Cada uno en su sitio: laterales fuera, centrales dentro, extremos a los lados y el nueve en medio
    const pick = (spots: Spot[]) =>
      spots.flatMap((spot) => {
        const want = kinds[k++ % kinds.length];
        const fits = good.filter((p) => positionsOf(p).main === spot && !used.has(baseId(p.id)));
        const list = fits.filter((p) => kindOf(p) === want);
        const [p] = shuffle(list.length ? list : fits);
        if (!p) return [];
        used.add(baseId(p.id));
        return [p];
      });
    return { DEL: pick(['EI', 'DC', 'ED']), MED: pick(['MC', 'MCO', 'MC']), DEF: pick(['LI', 'DFC', 'DFC', 'LD']), POR: pick(['POR']) };
  }, [pool]);
  const all = [...xi.DEL, ...xi.MED, ...xi.DEF, ...xi.POR];
  if (all.length < 11) return <IconTrophy className="size-32" />;
  const avg = Math.round(all.reduce((t, p) => t + rating(p), 0) / all.length);
  // Cuatro filas iguales, de delante a atrás; cada carta cabe entera en su fila, sin montarse
  const rows = [xi.DEL, xi.MED, xi.DEF, xi.POR];
  return (
    <span className="relative block h-[19rem] w-full [container-type:size] pc:h-[25rem]">
      {/* El campo, con sus líneas */}
      <span aria-hidden className="absolute inset-[2%] overflow-hidden rounded-2xl border-2 border-white/40 shadow-[0_14px_30px_-10px_rgb(0_0_0/0.8)]" style={{ background: 'repeating-linear-gradient(180deg, #1f9a4c 0 12.5%, #188a42 12.5% 25%)' }}>
        <span className="absolute inset-x-0 top-1/2 h-0.5 bg-white/45" />
        <span className="absolute left-1/2 top-1/2 size-[18cqh] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/45" />
        <span className="absolute bottom-0 left-1/2 h-[14%] w-[40%] -translate-x-1/2 border-2 border-b-0 border-white/45" />
        <span className="absolute left-1/2 top-0 h-[14%] w-[40%] -translate-x-1/2 border-2 border-t-0 border-white/45" />
      </span>
      <span className="absolute inset-[4%] grid grid-rows-4 gap-[2%]">
        {rows.map((line, r) => (
          <span key={r} className="flex items-center justify-center gap-[2.5cqw]">
            {line.map((p, i) => (
              <motion.span
                key={p.id}
                // El ancho que deja entrar la carta entera en su fila (la carta es algo más alta que ancha)
                className="block w-[min(16cqw,15.5cqh)] drop-shadow-[0_5px_5px_rgb(0_0_0/0.6)]"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ ...spring, delay: 0.15 + (r * 3 + i) * 0.04 }}
              >
                <DraftCard player={p} rating={rating(p)} />
              </motion.span>
            ))}
          </span>
        ))}
      </span>
      {/* Los marcadores de arriba de la pantalla del draft */}
      <span className="absolute left-1 top-1 z-10 flex flex-col gap-1.5">
        {[[t('Nivel'), avg, '#ffe08a'], [t('Química'), 100, '#34d058']].map(([label, value, color]) => (
          <span key={String(label)} className="rounded-lg border-2 bg-[#0b111f]/90 px-2 py-0.5 text-center leading-none shadow-[0_3px_0_#05080f]" style={{ borderColor: String(color) }}>
            <span className="block text-[8px] font-extrabold uppercase tracking-wider text-white/70">{label}</span>
            <b className="display text-lg" style={{ color: String(color) }}>{value}</b>
          </span>
        ))}
      </span>
    </span>
  );
}

function PlayTab({ go, setTab, pool, rating }: Pick<ScreenProps, 'go'> & { setTab: (tab: Tab) => void; pool: GamePlayer[]; rating: (p: GamePlayer) => number }) {
  const [best] = useBest('draft');
  const [cups] = useStored<number>('draft-cups', 0);
  const [saved] = useStored<object | null>('draft-partida', null);
  const [daily] = useStored<string>('draft-sobre-diario', '');
  const [collection] = useCollection();
  const free = daily !== today();
  // Las tres mejores leyendas para la portada; y tus tres mejores cartas para la colección
  const mine = useMemo(() => {
    const owned = new Set(collection.cards);
    return pool.filter((p) => owned.has(p.id)).sort((a, b) => rating(b) - rating(a)).slice(0, 3);
  }, [pool, collection.cards]);
  const order = (list: GamePlayer[]) => (list.length === 3 ? [list[1], list[0], list[2]] : list);
  const total = pool.length;
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="grid grid-cols-2 gap-3 pb-1 pc:grid-cols-4 pc:gap-4">
        <Panel
          color={['#ffb02e', '#8a3205']}
          onClick={() => go('draft/jugar')}
          className="col-span-2 min-h-[22rem] pc:row-span-2 pc:min-h-[28rem]"
          art={<DraftPreview pool={pool} rating={rating} />}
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
        <Panel
          color={['#34d058', '#0a4f22']}
          onClick={() => go('draft/online')}
          delay={0.05}
          className="col-span-2 min-h-36"
          art={<IconVersus className="h-24 w-32 drop-shadow-[0_6px_8px_rgb(0_0_0/0.5)] pc:h-28 pc:w-40" />}
          title={t('Partidos online')}
          sub={t('Reta a tus amigos con un código o busca un rival de tu nivel. Clasificación, monedas y penaltis que tiras tú.')}
        />
        <Panel
          color={['#ff8a1f', '#8a3205']}
          onClick={() => setTab('packs')}
          delay={0.1}
          className="min-h-48"
          badge={free && <span className="display absolute right-2 top-2 z-10 rotate-6 rounded-lg border-2 border-white bg-[#ff2e6a] px-2 text-sm uppercase leading-6 shadow-[0_3px_0_#8a0a32]">{t('Gratis')}</span>}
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
          sub={free ? t('Gratis') : undefined}
        />
        <Panel
          color={['#c06bff', '#3b1280']}
          onClick={() => setTab('cards')}
          delay={0.15}
          className="min-h-48"
          art={mine.length ? <Fan cards={order(mine)} rating={rating} width="w-[4.2rem] pc:w-20" /> : <IconCards className="size-24" />}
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
          color={['#3b9cff', '#0b2f73']}
          onClick={() => go('draft/equipo')}
          delay={0.2}
          className="col-span-2 min-h-40 pc:col-span-4"
          art={
            <span className="flex items-center gap-3">
              <MiniPitch className="h-28 w-28 -rotate-6 drop-shadow-[0_8px_10px_rgb(0_0_0/0.55)]" />
              <IconJersey className="size-20 rotate-6 drop-shadow-[0_8px_10px_rgb(0_0_0/0.55)]" />
            </span>
          }
          title={t('Mi equipo')}
          sub={t('Abre sobres y monta tu equipo con las cartas que te salgan. El sobre de cada día es gratis.')}
        />
      </div>
      <DraftMissions />
      <div className="grid grid-cols-2 gap-2 text-center">
        <span className="rounded-2xl border-2 border-white/15 bg-[#121a2b] p-3 shadow-[0_5px_0_#05080f]">
          <span className="display block text-3xl">{best || '—'}</span>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Mejor nivel')}</span>
        </span>
        <span className="rounded-2xl border-2 border-gold/40 bg-[#1f1708] p-3 shadow-[0_5px_0_#05080f]">
          <span className="display flex items-center justify-center gap-1.5 text-3xl text-gold"><IconTrophy className="size-8" />{cups}</span>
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
              label={!s.open ? <><Lock {...ICON} size={15} />{t('Pronto')}</> : !left ? t('Agotado') : <><IconCoin className="size-[20px] shrink-0" />{s.price}</>}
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
              label={free ? (claimed ? t('Mañana otro') : t('Gratis')) : complete ? t('Completas') : <><IconCoin className="size-[20px] shrink-0" />{pack.price}</>}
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
          <IconCards className="size-12 shrink-0" />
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
