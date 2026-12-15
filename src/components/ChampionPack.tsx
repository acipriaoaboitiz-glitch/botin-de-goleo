/*
 * Los player pick del torneo del draft, a pantalla completa. El de campeón saca cuatro leyendas o
 * ídolos que aún no tienes; el de subcampeón, tres figuras. La carta que tocas se va a tu colección.
 */
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { countryEs } from '../data/countries';
import { isTopCard, type GamePlayer } from '../data/pools';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { castFrom, useGamePlayers } from '../lib/arcade';
import { play } from '../lib/audio';
import { useCollection } from '../lib/collection';
import { spring } from '../lib/core';
import { celebrate, toast, vibrate } from '../lib/fx';
import { openOnServer } from '../lib/wallet';
import { useIdols } from '../lib/idols';
import { useStored } from '../lib/storage';
import { championPick, isPick, openPack, pickFits, PICKS, PLAYER_PICKS, playerPick, RUNNER, type PickId } from '../logic/packs';
import { PICKS_KEY } from '../lib/myPacks';
import { fmtCoins } from '../logic/arcade';
import { IconCoin } from './draftIcons';
import { ratingsFor } from '../logic/ratings';
import { PlayerCrest } from './club';
import { CardBack, CardSpots, DraftCard } from './DraftCard';
import { DraftPack, TEAR } from './DraftPack';
import { DraftWalkout } from './DraftWalkout';
import { originOf } from './origin';
import { Button, ICON, SkeletonRows } from './ui';

/** Lo que tarda la elegida en irse al centro antes de salir a escena, en milisegundos */
const PICKED_MS = 1300;

/** El color de cada carta para su brillo: leyenda morada, ídolo naranja, promo azul, oro y plata */
const glowOf = (p?: GamePlayer) => (!p ? '#f5b73b' : isTopCard(p) ? '#a27bff' : p.idol ? '#ff8a2a' : p.promo ? '#7fd3f5' : '#f5c84c');

/** Sobres de campeón ganados y sin abrir */
export const usePrizes = () => useStored<number>('draft-premios', 0);
/** Los de subcampeón y los de semifinalista */
export const useRunnerPrizes = () => useStored<number>('draft-premios-final', 0);
export const useSemiPrizes = () => useStored<number>('draft-premios-semi', 0);

/** De quién es el premio, o qué player pick de la tienda es */
export type Pick4 = 'champion' | 'runner' | PickId;

const NO_PICKS: string[] = [];

/** Cuántos quedan sin abrir de cada uno; los de la tienda, en su lista */
function useLeft(kind: Pick4): [number, (f: (n: number) => number) => void] {
  const [champion, setChampion] = usePrizes();
  const [runner, setRunner] = useRunnerPrizes();
  const [list, setList] = useStored<string[]>(PICKS_KEY, NO_PICKS);
  if (kind === 'champion') return [champion, setChampion];
  if (kind === 'runner') return [runner, setRunner];
  const n = list.filter((k) => k === kind).length;
  return [n, (f) => setList((l) => [...l.filter((k) => k !== kind), ...Array<string>(Math.max(0, f(n))).fill(kind)])];
}

export function ChampionPack({ open, kind = 'champion', onClose }: { open: boolean; kind?: Pick4; onClose: () => void }) {
  if (!open) return null;
  return createPortal(<Overlay kind={kind} onClose={onClose} />, document.getElementById('app-frame') ?? document.body);
}

type Step = 'sealed' | 'tearing' | 'pick' | 'walkout' | 'won';

function Overlay({ kind, onClose }: { kind: Pick4; onClose: () => void }) {
  const champion = kind === 'champion';
  /** Un player pick de la tienda: se cobra al elegir la carta */
  const store = isPick(kind) ? PLAYER_PICKS.find((p) => p.id === kind) : undefined;
  const [prizes, setPrizes] = useLeft(kind);
  const size = store ? store.cards : champion ? PICKS : RUNNER.cards;
  const name = store ? t(store.name) : champion ? t('Sobre de campeón') : t(RUNNER.name);
  const tone = store ? 'Player pick' : champion ? t('Campeón') : t('Subcampeón');
  const foil: [string, string] = store ? store.foil : champion ? ['#f5b73b', '#7a4f0a'] : RUNNER.foil;
  const intro = store ? t(store.detail) : champion ? t('Salen cuatro leyendas o ídolos que aún no tienes. Solo puedes quedarte con uno.') : t(RUNNER.detail);
  const [collection] = useCollection();
  /** Las cartas que han salido: se guardan para que cerrar y volver no cambie el sobre */
  const [options, setOptions] = useStored<string[]>(store ? `draft-pick-${kind}-cartas` : champion ? 'draft-premio-cartas' : 'draft-premio-final-cartas', NO_PICKS);
  const data = useGamePlayers('todo');
  const cast = useIdols(data);
  const pool = useMemo(() => castFrom(cast), [cast]);
  const ratings = useMemo(() => ratingsFor(cast.all, (team) => teamById(team).name), [cast]);
  const rating = (p: GamePlayer) => ratings.get(p.id) ?? 62;
  const [step, setStep] = useState<Step>('sealed');
  /** Cuántas se han destapado ya */
  const [shown, setShown] = useState(0);
  const [marked, setMarked] = useState<GamePlayer>();

  const owned = new Set(collection.cards);
  const missing = pool.filter((p) => !owned.has(p.id) && (store ? pickFits(store.id, p, rating) : !champion || isTopCard(p) || !!p.idol));
  // Los de la tienda pueden traer alguna repetida si ya casi las tienes todas
  const cards = options.flatMap((id) => (store ? pool : missing).find((p) => p.id === id) ?? []);
  const loading = !cast.ready || !pool.length;
  const turning = shown < cards.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (step !== 'tearing') return;
    const timer = setTimeout(() => {
      setStep('pick');
      play('reveal');
      vibrate([40, 60, 90]);
    }, TEAR * 1000);
    return () => clearTimeout(timer);
  }, [step]);

  useEffect(() => {
    if (step !== 'pick' || !turning) return;
    const timer = setTimeout(() => {
      setShown((n) => n + 1);
      play('card');
      vibrate(25);
    }, shown ? 520 : 650);
    return () => clearTimeout(timer);
  }, [step, shown, turning]);

  const unseal = () => {
    if (cards.length < Math.min(size, store ? size : missing.length)) setOptions((store ? playerPick(store.id, pool, rating, owned) : champion ? championPick(pool, owned) : openPack(RUNNER, missing, rating, owned)).map((p) => p.id));
    setShown(0);
    setMarked(undefined);
    setStep('tearing');
  };
  const keep = async () => {
    if (!marked) return;
    // La carta la guarda el servidor; el de la tienda, además, se cobra ahora
    try {
      await openOnServer(kind, [marked.id]);
    } catch (e) {
      toast(t('No se ha podido guardar'), (e as Error).message, 'gold');
      setMarked(undefined);
      return;
    }
    setPrizes((n) => Math.max(0, n - 1));
    setOptions([]);
    setStep('walkout');
  };
  // Tocar es elegir: la carta se va al centro y entra en la colección
  const pick = (p: GamePlayer) => {
    if (marked) return;
    setMarked(p);
    celebrate('pick', true);
  };
  useEffect(() => {
    if (step !== 'pick' || !marked) return;
    const timer = setTimeout(() => void keep(), PICKED_MS);
    return () => clearTimeout(timer);
  }, [step, marked]);

  const done = step === 'walkout' || step === 'won';
  const empty = !done && !loading && (!prizes || (!store && !missing.length));

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-[75] flex overflow-y-auto bg-[#04060a] px-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[calc(env(safe-area-inset-top)+1rem)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <span aria-hidden className="pointer-events-none fixed left-1/2 top-1/2 size-[80vmax] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: champion ? 'radial-gradient(circle, rgb(245 183 59 / 0.22), rgb(138 92 255 / 0.1) 40%, transparent 65%)' : 'radial-gradient(circle, rgb(226 232 240 / 0.18), transparent 62%)' }} />
      <button type="button" onClick={onClose} aria-label={t('Cerrar')} className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-10 grid size-10 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
        <X {...ICON} size={20} />
      </button>

      <div className="relative m-auto w-full max-w-[56rem] text-center">
        <p className="px-11 text-[11px] font-extrabold uppercase tracking-[0.3em] text-gold">{step === 'pick' ? name : 'Player pick'}</p>
        <h2 className="display mt-1 px-11 text-3xl uppercase italic leading-tight pc:text-5xl">
          {step === 'pick' ? t('Elige 1 de {n}', { n: cards.length }) : name}
        </h2>

        {loading && !done ? (
          <div className="mx-auto mt-8 max-w-sm"><SkeletonRows rows={3} /></div>
        ) : empty ? (
          <div className="mx-auto mt-8 max-w-sm">
            <p className="text-sm text-muted">{!store && !missing.length ? t('Ya tienes todas las leyendas y los ídolos. ¡Colección completa!') : t('No te queda ninguno por abrir.')}</p>
            <Button className="mt-5 w-full" onClick={onClose}>{t('Cerrar')}</Button>
          </div>
        ) : step === 'sealed' ? (
          <div className="mx-auto mt-6 flex max-w-sm flex-col items-center pc:mt-8">
            <motion.button type="button" onClick={unseal} aria-label={t('Abrir sobre')} className="relative block h-64 w-44 overflow-hidden rounded-2xl border-2 border-white/60 pc:h-80 pc:w-56" style={{ background: `linear-gradient(145deg, ${foil[0]}, ${foil[1]} 55%, ${foil[0]})`, boxShadow: `0 0 60px -6px ${foil[0]}` }} animate={{ y: [0, -10, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} whileTap={{ scale: 0.96 }}>
              <span aria-hidden className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(60deg, #fff 0 2px, transparent 2px 14px)' }} />
              <span aria-hidden className="shine absolute inset-0" />
              <span aria-hidden className="absolute inset-x-0 top-0 h-5 border-b-2 border-dashed border-white/60 bg-white/20" />
              <span className="relative grid h-full place-content-center justify-items-center gap-3">
                <img src="./icon.svg" alt="" className="size-24 rounded-2xl shadow-2xl pc:size-28" />
                <span className="display text-2xl uppercase italic text-white [text-shadow:0_2px_6px_#000] pc:text-3xl">{tone}</span>
                <span className="display rounded-full bg-night/85 px-4 py-1 text-lg uppercase text-gold pc:text-xl">{t('Elige 1 de {n}', { n: size })}</span>
              </span>
            </motion.button>
            <p className="mt-5 text-sm text-ink pc:text-base">{intro}</p>
            {store && <p className="mt-1 flex items-center justify-center gap-1 text-xs font-bold text-gold"><IconCoin className="size-4" />{t('Se cobran {n} monedas al elegir la carta', { n: fmtCoins(store.price) })}</p>}
            <Button className="mt-4 w-full !bg-gold !text-night" onClick={unseal}>{t('Abrir sobre')}</Button>
            {prizes > 1 && <p className="mt-2 text-xs text-muted">{t('Te quedan sin abrir: {n}', { n: prizes })}</p>}
          </div>
        ) : step === 'tearing' ? (
          <DraftPack tone={tone} foil={champion ? undefined : foil} kind="captain" onSkip={() => setStep('pick')} />
        ) : step === 'pick' ? (
          <>
            {/* Las cartas en fila, en medio de la pantalla, sobre un foco con rayos que giran */}
            <div className="relative">
              <motion.span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-[42rem] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60 [mask-image:radial-gradient(circle,#000_25%,transparent_68%)]" style={{ background: `repeating-conic-gradient(from 0deg, ${glowOf(marked ?? cards[0])}40 0deg 7deg, transparent 7deg 18deg)` }} animate={{ rotate: 360 }} transition={{ duration: 40, repeat: Infinity, ease: 'linear' }} />
              <ul className={`relative -mx-1 mt-6 grid gap-1.5 [perspective:1000px] pc:mx-auto pc:mt-8 pc:gap-5 ${cards.length === 2 ? 'mx-auto max-w-[22rem] grid-cols-2 pc:max-w-[28rem]' : cards.length === 3 ? 'grid-cols-3 pc:max-w-[40rem]' : 'grid-cols-4 pc:max-w-[54rem]'}`}>
                {cards.map((p, i) => {
                  const on = marked?.id === p.id;
                  const legend = isTopCard(p);
                  const open = shown > i;
                  const glow = glowOf(p);
                  const mid = (cards.length - 1) / 2;
                  return (
                    <motion.li
                      key={p.id}
                      className={`relative min-w-0 [transform-style:preserve-3d] ${on ? 'z-20' : ''}`}
                      // Salen del sobre: desde abajo, en abanico, y se colocan en su sitio
                      initial={{ opacity: 0, y: 160, scale: 0.35, rotate: (i - mid) * 14 }}
                      // La elegida va al centro y crece; las demás se dan la vuelta y caen
                      animate={marked
                        ? on ? { opacity: 1, x: `${(mid - i) * 108}%`, y: 34, scale: 1.55, rotate: 0, rotateY: 0 } : { opacity: 0, x: `${(i - mid) * 20}%`, y: 120, scale: 0.7, rotate: (i - mid) * 18, rotateY: 180 }
                        : { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
                      transition={marked ? { type: 'spring', stiffness: 170, damping: 18 } : { ...spring, delay: i * 0.09 }}
                    >
                      {/* El destello al darse la vuelta, del color de la carta */}
                      {open && !marked && (
                        <motion.span aria-hidden className="pointer-events-none absolute left-1/2 top-[45%] size-[160%] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(circle, ${glow}cc, ${glow}33 40%, transparent 66%)` }} initial={{ scale: 0.2, opacity: 1 }} animate={{ scale: 1.5, opacity: 0 }} transition={{ duration: 0.7, ease: 'easeOut' }} />
                      )}
                      {/* La elegida, con sus rayos detrás */}
                      {on && (
                        <motion.span aria-hidden className="pointer-events-none absolute left-1/2 top-[45%] size-[230%] -translate-x-1/2 -translate-y-1/2 rounded-full [mask-image:radial-gradient(circle,#000_20%,transparent_65%)]" style={{ background: `repeating-conic-gradient(from 0deg, ${glow} 0deg 6deg, transparent 6deg 16deg)` }} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 0.85, scale: 1, rotate: 180 }} transition={{ duration: 1.4, ease: 'easeOut' }} />
                      )}
                      {open ? (
                        <motion.button
                          type="button"
                          onClick={() => pick(p)}
                          disabled={turning || !!marked}
                          aria-label={`${p.name}, ${rating(p)}`}
                          initial={{ rotateY: 180, scale: 0.9 }}
                          animate={marked ? { rotateY: 0, scale: 1 } : { rotateY: 0, scale: 1, y: [0, -5, 0] }}
                          transition={{ rotateY: { type: 'spring', stiffness: 220, damping: 20 }, scale: { type: 'spring', stiffness: 300, damping: 20 }, y: { duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: 0.6 + i * 0.35 } }}
                          whileHover={marked ? undefined : { scale: 1.05, y: -8 }}
                          whileTap={{ scale: 0.95 }}
                          className="relative block w-full rounded-lg disabled:!cursor-default"
                          style={{ filter: `drop-shadow(0 0 ${on ? 26 : 14}px ${on ? '#00f58c' : glow}${on ? 'ff' : '99'})` }}
                        >
                          <DraftCard player={p} rating={rating(p)} />
                          <span aria-hidden className="shine pointer-events-none absolute inset-0 rounded-lg" />
                        </motion.button>
                      ) : (
                        <motion.span className="block" animate={{ y: [0, -4, 0] }} transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut', delay: i * 0.15 }}>
                          <CardBack />
                        </motion.span>
                      )}
                      <span className={`display mx-auto mt-1 block w-fit rounded-full px-2 text-[11px] uppercase leading-5 pc:px-3 pc:text-[13px] ${!open || marked || (!legend && !p.idol) ? 'invisible' : legend ? 'bg-[#8a5cff]/30 text-ink' : 'bg-[#ff7a1f]/30 text-ink'}`}>
                        {legend ? t('Leyenda') : t('Ídolo')}
                      </span>
                    </motion.li>
                  );
                })}
              </ul>
            </div>
            <div className="mt-6 flex h-16 items-end justify-center pc:mt-10">
              {marked ? (
                <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="display text-3xl uppercase italic text-volt">{marked.name}</motion.p>
              ) : (
                <p className={`self-center text-[11px] font-extrabold uppercase tracking-widest ${turning ? 'animate-pulse text-gold motion-reduce:animate-none' : 'text-muted'}`}>
                  {turning ? t('Abriendo el sobre…') : t('Toca la carta que quieres')}
                </p>
              )}
            </div>
          </>
        ) : marked && step === 'walkout' ? (
          <DraftWalkout player={marked} rating={rating(marked)} onDone={() => setStep('won')} />
        ) : marked ? (
          <div className="mx-auto mt-6 flex max-w-sm flex-col items-center">
            <motion.span className="block w-52 pc:w-64" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}>
              <DraftCard player={marked} rating={rating(marked)} showcase />
            </motion.span>
            <p className="display mt-4 text-3xl uppercase leading-tight">{marked.name}</p>
            <p className="mt-0.5 flex items-center justify-center gap-1.5 text-xs text-muted">
              <PlayerCrest player={marked} size={16} />
              <span className="truncate">{originOf(marked)}{marked.nation ? ` · ${countryEs(marked.nation)}` : ''}</span>
            </p>
            <CardSpots player={marked} center />
            <p className="mt-1 text-sm font-bold text-volt">{t('Guardada en tu colección, en Draft.')}</p>
            {prizes > 0 && <Button className="mt-4 w-full !bg-gold !text-night" onClick={() => { setMarked(undefined); setStep('sealed'); }}>{t('Abrir otro sobre')}</Button>}
            <Button className="mt-2 w-full" onClick={onClose}>{t('Cerrar')}</Button>
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}
