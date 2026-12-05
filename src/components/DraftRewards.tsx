/* Los premios que quedan sin abrir: los del torneo (campeón, subcampeón y semifinalista) y los sobres de la racha diaria. */
import { Gift } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { GamePlayer } from '../data/pools';
import { isTopCard } from '../data/pools';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { castFrom, useGamePlayers } from '../lib/arcade';
import { useCollection } from '../lib/collection';
import { useIdols } from '../lib/idols';
import { openPack, PACKS, SEMI, spare, type PackType } from '../logic/packs';
import { ratingsFor } from '../logic/ratings';
import { ChampionPack, usePrizes, useRunnerPrizes, useSemiPrizes, type Pick4 } from './ChampionPack';
import { useStreakPacks } from './DailyStreak';
import { PackOpening } from './PackOpening';
import { Button, ICON } from './ui';

export function DraftRewards({ className = '' }: { className?: string }) {
  const [champion] = usePrizes();
  const [runner] = useRunnerPrizes();
  const [semi, setSemi] = useSemiPrizes();
  const [gifts, setGifts] = useStreakPacks();
  const [pick, setPick] = useState<Pick4>();
  const [collection, setCollection] = useCollection();
  const data = useGamePlayers('todo');
  const cast = useIdols(data);
  const pool = useMemo(() => castFrom(cast), [cast]);
  const ratings = useMemo(() => ratingsFor(cast.all, (team) => teamById(team).name), [cast]);
  const rating = (p: GamePlayer) => ratings.get(p.id) ?? 62;
  const [opened, setOpened] = useState<{ pack: PackType; cards: GamePlayer[]; repeated: Set<string> }>();

  /** Abre un sobre regalado y, si ha salido algo, lo descuenta */
  const openFree = (pack: PackType, used: () => void) => {
    const owned = new Set(collection.cards);
    const cards = openPack(pack, pool, rating, owned);
    if (!cards.length) return;
    const repeated = new Set(cards.filter((p) => owned.has(p.id)).map((p) => p.id));
    const back = cards.reduce((total, p) => total + (repeated.has(p.id) ? spare(rating(p), isTopCard(p)) : 0), 0);
    // Se guarda al abrirlo: cerrar a media apertura no pierde nada
    setCollection((c) => ({ spent: c.spent - back, cards: [...new Set([...c.cards, ...cards.map((p) => p.id)])] }));
    used();
    setOpened({ pack, cards, repeated });
  };
  const openSemi = () => semi > 0 && openFree(SEMI, () => setSemi((n) => Math.max(0, n - 1)));
  const openGift = () => {
    const pack = PACKS.find((p) => p.id === gifts[0]);
    if (pack) openFree({ ...pack, price: 0 }, () => setGifts((list) => list.slice(1)));
  };

  return (
    <>
      {(champion > 0 || runner > 0 || semi > 0 || gifts.length > 0) && (
        <div className={`space-y-2 ${className}`}>
          {gifts.length > 0 && (
            <Button onClick={openGift} disabled={pool.length < 60 || !cast.ready} className="w-full">
              <Gift {...ICON} size={18} /> {t('Sobres de racha sin abrir: {n}', { n: gifts.length })}
            </Button>
          )}
          {champion > 0 && (
            <Button onClick={() => setPick('champion')} className="w-full !bg-gold !text-night">
              <Gift {...ICON} size={18} /> {t('Sobres de campeón sin abrir: {n}', { n: champion })}
            </Button>
          )}
          {runner > 0 && (
            <Button onClick={() => setPick('runner')} className="w-full !border-white/70 !bg-[#cbd5e1] !text-night">
              <Gift {...ICON} size={18} /> {t('Premios de subcampeón sin abrir: {n}', { n: runner })}
            </Button>
          )}
          {semi > 0 && (
            <Button onClick={openSemi} disabled={pool.length < 60} variant="ghost" className="w-full">
              <Gift {...ICON} size={18} /> {t('Premios de semifinalista sin abrir: {n}', { n: semi })}
            </Button>
          )}
        </div>
      )}
      <ChampionPack open={!!pick} kind={pick} onClose={() => setPick(undefined)} />
      {opened && <PackOpening {...opened} rating={rating} onClose={() => setOpened(undefined)} />}
    </>
  );
}

/** Qué te llevas según dónde acabes */
export function PrizeLadder() {
  const rows: [string, string, string][] = [
    [t('Caes en cuartos'), t('Solo monedas'), 'text-muted'],
    [t('Caes en semifinales'), t('Sobre de plata gratis'), 'text-ink'],
    [t('Pierdes la final'), t('Eliges 1 de 3 figuras'), 'text-[#cbd5e1]'],
    [t('Campeón'), t('Eliges 1 de 4 leyendas o ídolos'), 'text-gold'],
  ];
  return (
    <div className="rounded-2xl border border-white/[0.1] bg-white/[0.04] p-3">
      <p className="mb-1.5 text-center text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold">{t('Premios según dónde acabes')}</p>
      <dl className="space-y-1">
        {rows.map(([where, prize, tone]) => (
          <div key={where} className="flex items-baseline justify-between gap-3 text-xs">
            <dt className="font-bold text-muted">{where}</dt>
            <dd className={`text-right font-extrabold ${tone}`}>{prize}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
