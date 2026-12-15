/* Los premios que quedan sin abrir: los del torneo (campeón, subcampeón y semifinalista) y los sobres de la racha diaria. */
import { Gift, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { GamePlayer } from '../data/pools';
import { isTopCard } from '../data/pools';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { castFrom, today, useGamePlayers } from '../lib/arcade';
import { useCollection } from '../lib/collection';
import { toast } from '../lib/fx';
import { openOnServer } from '../lib/wallet';
import { useIdols } from '../lib/idols';
import { isPick, openPack, PACKS, SEMI, spare, type PackType, type PickId } from '../logic/packs';
import { PICKS_KEY } from '../lib/myPacks';
import { useStored } from '../lib/storage';
import type { Prize, Round } from '../logic/tournament';
import { ratingsFor } from '../logic/ratings';
import { ChampionPack, usePrizes, useRunnerPrizes, useSemiPrizes, type Pick4 } from './ChampionPack';
import { useStreakPacks } from './DailyStreak';
import { PackOpening } from './PackOpening';
import { Button, ICON } from './ui';
import { IconCoin } from './draftIcons';

const NO_PICKS: string[] = [];

/** Cuántos sobres tienes sin abrir (Mis sobres), para el numerito rojo como en el FIFA */
export function usePackCount() {
  const [champion] = usePrizes();
  const [runner] = useRunnerPrizes();
  const [semi] = useSemiPrizes();
  const [gifts] = useStreakPacks();
  const [picks] = useStored<string[]>(PICKS_KEY, NO_PICKS);
  const [daily] = useStored<string>('draft-sobre-diario', '');
  return champion + runner + semi + gifts.length + picks.length + (daily === today() ? 0 : 1);
}

/** Abre un premio del torneo donde haga falta: el de campeón y subcampeón con su player pick; el de semifinalista, de golpe */
export function usePrizeOpener() {
  const [champion] = usePrizes();
  const [runner] = useRunnerPrizes();
  const [semi, setSemi] = useSemiPrizes();
  const [gifts, setGifts] = useStreakPacks();
  const [picks] = useStored<string[]>(PICKS_KEY, NO_PICKS);
  const [pick, setPick] = useState<Pick4>();
  const [collection] = useCollection();
  const data = useGamePlayers('todo');
  const cast = useIdols(data);
  const pool = useMemo(() => castFrom(cast), [cast]);
  const ratings = useMemo(() => ratingsFor(cast.all, (team) => teamById(team).name), [cast]);
  const rating = (p: GamePlayer) => ratings.get(p.id) ?? 62;
  const [opened, setOpened] = useState<{ pack: PackType; cards: GamePlayer[]; repeated: Set<string> }>();

  /** Abre un sobre regalado y, si ha salido algo, lo descuenta */
  const openFree = async (pack: PackType, used: () => void, kind: 'semi' | 'gift') => {
    const owned = new Set(collection.cards);
    const cards = openPack(pack, pool, rating, owned);
    if (!cards.length) return;
    const repeated = new Set(cards.filter((p) => owned.has(p.id)).map((p) => p.id));
    const back = cards.reduce((total, p) => total + (repeated.has(p.id) ? spare(rating(p), isTopCard(p)) : 0), 0);
    // Se guarda en el servidor al abrirlo: cerrar a media apertura no pierde nada
    try {
      await openOnServer(kind, cards.map((p) => p.id), back);
    } catch (e) {
      toast(t('No se ha podido abrir'), (e as Error).message, 'gold');
      return;
    }
    used();
    setOpened({ pack, cards, repeated });
  };
  const openSemi = () => semi > 0 && openFree(SEMI, () => setSemi((n) => Math.max(0, n - 1)), 'semi');
  const openGift = (index = 0) => {
    const pack = PACKS.find((p) => p.id === gifts[index]);
    if (pack) openFree({ ...pack, price: 0 }, () => setGifts((list) => list.filter((_, i) => i !== index)), 'gift');
  };

  const ready = pool.length >= 60 && cast.ready;
  /** Abre lo que toque; de los regalados, el de esa posición en la lista */
  const open = (prize: Prize | 'gift' | PickId, index = 0) => {
    if (prize === 'champion' || prize === 'runner' || isPick(prize)) setPick(prize);
    else if (prize === 'semi') openSemi();
    else openGift(index);
  };
  const view = (
    <>
      <ChampionPack open={!!pick} kind={pick} onClose={() => setPick(undefined)} />
      {opened && <PackOpening {...opened} rating={rating} onClose={() => setOpened(undefined)} />}
    </>
  );
  return { champion, runner, semi, gifts, picks, ready, open, view };
}

export function DraftRewards({ className = '' }: { className?: string }) {
  const { champion, runner, semi, gifts, ready, open, view } = usePrizeOpener();
  return (
    <>
      {(champion > 0 || runner > 0 || semi > 0 || gifts.length > 0) && (
        <div className={`space-y-2 ${className}`}>
          {gifts.length > 0 && (
            <Button onClick={() => open('gift')} disabled={!ready} className="w-full">
              <Gift {...ICON} size={18} /> {t('Sobres de racha sin abrir: {n}', { n: gifts.length })}
            </Button>
          )}
          {champion > 0 && (
            <Button onClick={() => open('champion')} className="w-full !bg-gold !text-night">
              <Gift {...ICON} size={18} /> {t('Sobres de campeón sin abrir: {n}', { n: champion })}
            </Button>
          )}
          {runner > 0 && (
            <Button onClick={() => open('runner')} className="w-full !border-white/70 !bg-[#cbd5e1] !text-night">
              <Gift {...ICON} size={18} /> {t('Premios de subcampeón sin abrir: {n}', { n: runner })}
            </Button>
          )}
          {semi > 0 && (
            <Button onClick={() => open('semi')} disabled={!ready} variant="ghost" className="w-full">
              <Gift {...ICON} size={18} /> {t('Premios de semifinalista sin abrir: {n}', { n: semi })}
            </Button>
          )}
        </div>
      )}
      {view}
    </>
  );
}

/** Qué te llevas según dónde acabes */
export function PrizeLadder({ at }: { at?: Round }) {
  /** [dónde acabas, qué te llevas, color, la ronda en la que se decide] */
  const rows: [string, string, string, Round][] = [
    [t('Caes en cuartos'), t('Solo monedas'), '#94a3b8', 'quarter'],
    [t('Caes en semifinales'), t('Sobre de plata gratis'), '#e2e8f0', 'semi'],
    [t('Pierdes la final'), t('Eliges 1 de 3 figuras'), '#cbd5e1', 'final'],
    [t('Campeón'), t('Eliges 1 de 4 leyendas o ídolos'), '#f5b73b', 'final'],
  ];
  return (
    <div className="rounded-2xl border border-gold/30 bg-[linear-gradient(180deg,rgb(245_183_59/0.1),transparent)] p-3">
      <p className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold"><Trophy {...ICON} size={14} />{t('Premios según dónde acabes')}</p>
      <ol className="space-y-1.5">
        {rows.map(([where, prize, color, round], i) => {
          const top = i === rows.length - 1;
          const live = at === round;
          return (
            <li key={where} className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 ${top ? 'border-gold/70 bg-gold/15' : live ? 'border-white/25 bg-white/[0.07]' : 'border-white/[0.06] bg-white/[0.03]'}`}>
              <span className="grid size-7 shrink-0 place-items-center rounded-full" style={{ background: `${color}26`, color }}>{top ? <Trophy {...ICON} size={15} /> : i ? <Gift {...ICON} size={15} /> : <IconCoin className="size-[19px] shrink-0" />}</span>
              <span className="shrink-0 text-[11px] font-bold text-muted">{where}</span>
              <span className={`min-w-0 flex-1 text-right font-extrabold leading-tight ${top ? 'display text-sm uppercase pc:text-base' : 'text-xs'}`} style={{ color }}>{prize}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
