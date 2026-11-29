/* Cabecera fija del móvil: marca a la izquierda, monedas y ajustes a la derecha. */
import { motion } from 'framer-motion';
import { Coins, Settings as Gear } from 'lucide-react';
import { t } from '../i18n';
import { useRewards } from '../lib/arcade';
import { spring } from '../lib/core';
import { ICON } from './ui';

export function TopBar({ onCoins, onHome, onSettings }: { onCoins: () => void; onHome: () => void; onSettings: () => void }) {
  const { coins } = useRewards();
  return (
    <header className="relative z-30 shrink-0 border-b border-white/[0.08] bg-night/70 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2">
        <button type="button" onClick={onHome} aria-label={t('Ir al inicio')} className="flex min-w-0 items-center gap-2.5">
          <img src="./icon.svg" alt="" className="size-10 rounded-xl border border-white/[0.12] shadow-[0_0_18px_rgb(245_183_59/0.35)]" />
          <span className="brand display truncate text-[1.35rem] uppercase">Botín de Goleo</span>
        </button>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={onCoins} aria-label={t('Tus monedas: {n}', { n: coins })} className="gloss flex h-11 items-center gap-1.5 rounded-full border border-gold/35 bg-gold/10 px-3.5">
            <Coins {...ICON} size={17} className="text-gold" />
            <motion.b key={coins} initial={{ scale: 1.5 }} animate={{ scale: 1 }} transition={spring} className="display text-xl text-gold">{coins}</motion.b>
          </button>
          <button type="button" onClick={onSettings} aria-label={t('Ajustes')} className="gloss grid size-11 place-items-center rounded-full border border-white/[0.12] bg-white/[0.06]">
            <Gear {...ICON} size={21} />
          </button>
        </div>
      </div>
    </header>
  );
}
