/* El sobre de campeón del draft: tres leyendas que aún no tienes y te quedas una para tu colección. */
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { loadLegends, type GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { play } from '../lib/audio';
import { useCardWidth } from '../lib/cardWidth';
import { useCollection } from '../lib/collection';
import { shuffle } from '../lib/core';
import { confetti, vibrate } from '../lib/fx';
import { useStored } from '../lib/storage';
import { DraftPack, TEAR } from './DraftPack';
import { FutCard } from './FutCard';
import { Button, Sheet, SkeletonRows } from './ui';

/** Sobres de campeón ganados y sin abrir */
export const usePrizes = () => useStored<number>('draft-premios', 0);

export function ChampionPack({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('Sobre de campeón')}>
      <Contents onClose={onClose} />
    </Sheet>
  );
}

function Contents({ onClose }: { onClose: () => void }) {
  const [prizes, setPrizes] = usePrizes();
  const [collection, setCollection] = useCollection();
  /** Las tres que han salido: se guardan para que cerrar y volver no cambie el sobre */
  const [options, setOptions] = useStored<string[]>('draft-premio-cartas', []);
  const [legends, setLegends] = useState<GamePlayer[]>();
  const [step, setStep] = useState<'sealed' | 'tearing' | 'open'>('sealed');
  const [won, setWon] = useState<GamePlayer>();
  const width = useCardWidth(3, 150, 12);

  useEffect(() => {
    let alive = true;
    void loadLegends().then((r) => alive && setLegends(r.players));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (step !== 'tearing') return;
    const timer = setTimeout(() => {
      setStep('open');
      play('reveal');
      vibrate([40, 60, 90]);
    }, TEAR * 1000);
    return () => clearTimeout(timer);
  }, [step]);

  if (!legends) return <SkeletonRows rows={3} />;
  if (won) {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <motion.div initial={{ rotateY: 180, scale: 0.7 }} animate={{ rotateY: 0, scale: 1 }} transition={{ duration: 0.6 }}>
          <FutCard player={won} width={200} nation={won.nation} />
        </motion.div>
        <p className="text-sm font-bold text-volt">{t('Guardada en tu colección, en Draft.')}</p>
        <Button className="w-full" onClick={onClose}>{t('Cerrar')}</Button>
      </div>
    );
  }
  const left = legends.filter((p) => !collection.cards.includes(p.id));
  if (!prizes || !left.length) {
    return <p className="py-6 text-center text-sm text-muted">{!left.length ? t('Ya tienes todas las leyendas. ¡Colección completa!') : t('No te queda ningún sobre de campeón.')}</p>;
  }

  const unseal = () => {
    if (!options.some((id) => left.some((p) => p.id === id))) setOptions(shuffle(left).slice(0, 3).map((p) => p.id));
    setStep('tearing');
  };
  const keep = (p: GamePlayer) => {
    setCollection((c) => ({ ...c, cards: [...c.cards, p.id] }));
    setPrizes((n) => Math.max(0, n - 1));
    setOptions([]);
    setWon(p);
    play('goal');
    vibrate([60, 50, 160]);
    confetti(['#f5b73b', '#fff1cc', '#8a5cff', '#00e5ff']);
  };

  if (step === 'sealed') {
    return (
      <div className="space-y-3 py-2 text-center">
        <p className="text-sm text-muted">{t('Dentro hay tres leyendas que todavía no tienes. Te quedas una.')}</p>
        <Button className="w-full !bg-gold !text-night" onClick={unseal}>{t('Abrir sobre')}</Button>
      </div>
    );
  }
  if (step === 'tearing') return <DraftPack tone={t('Campeón')} kind="captain" onSkip={() => setStep('open')} />;
  return (
    <div className="py-2 text-center">
      <p className="mb-3 text-[11px] font-extrabold uppercase tracking-widest text-gold">{t('Elige la tuya')}</p>
      <div className="flex justify-center gap-2">
        {options.map((id, i) => {
          const p = left.find((x) => x.id === id);
          return p ? (
            <motion.button key={id} type="button" aria-label={p.name} onClick={() => keep(p)} initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ delay: i * 0.25, duration: 0.4 }} whileHover={{ y: -6 }} whileTap={{ scale: 0.95 }}>
              <FutCard player={p} width={width} nation={p.nation} />
            </motion.button>
          ) : null;
        })}
      </div>
    </div>
  );
}
