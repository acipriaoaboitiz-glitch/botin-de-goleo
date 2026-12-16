/*
 * La ficha de un jugador como en el FIFA: la carta en grande y, al lado, sus seis estadísticas
 * desglosadas en todos los atributos, con barras de color, el pie bueno, las filigranas y la pierna mala.
 */
import { motion } from 'framer-motion';
import { Star, X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { countryEs } from '../data/countries';
import type { GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { spring } from '../lib/core';
import { detailOf } from '../logic/cardStats';
import { positionsOf } from '../logic/positions';
import { Flag, PlayerCrest } from './club';
import { cardFlare, DraftCard } from './DraftCard';
import { originOf } from './origin';
import { ICON } from './ui';

const tone = (v: number) => (v >= 90 ? '#00f58c' : v >= 80 ? '#a3e635' : v >= 70 ? '#f2b630' : v >= 55 ? '#fb923c' : '#ff2e4c');

const frame = () => document.getElementById('app-frame') ?? document.body;

function Bar({ value, delay, thick }: { value: number; delay: number; thick?: boolean }) {
  return (
    <span className={`relative block overflow-hidden rounded-full bg-white/10 ${thick ? 'h-1.5' : 'h-1'}`}>
      <motion.span
        className="absolute inset-0 origin-left rounded-full will-change-transform"
        style={{ background: tone(value) }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: value / 99 }}
        transition={{ duration: 0.6, delay, ease: [0.2, 0.8, 0.2, 1] }}
      />
    </span>
  );
}

const Stars = ({ n }: { n: number }) => (
  <span className="flex gap-0.5" aria-label={`${n}/5`}>
    {[0, 1, 2, 3, 4].map((i) => <Star key={i} size={13} strokeWidth={2.5} className={i < n ? 'fill-gold text-gold' : 'text-white/20'} />)}
  </span>
);

/** La ficha a pantalla completa. `actions`, los botones de abajo (cambiar, quitar, fichar…) */
export function PlayerStats({ player, rating, onClose, actions }: { player: GamePlayer; rating: number; onClose: () => void; actions?: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const positions = positionsOf(player);
  const { groups, foot, skills, weak } = detailOf(player, positions.main, rating);
  const glow = cardFlare(player, rating);
  const spots = [positions.main, ...positions.natural, ...positions.other].filter((s, i, all) => all.indexOf(s) === i);

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${player.name} · ${t('Atributos')}`}
      className="fixed inset-0 z-[80] flex flex-col bg-[#04060a]/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => {
        // Que el toque no llegue a lo que hay debajo (el sobre del draft se cerraría)
        e.stopPropagation();
        onClose();
      }}
    >
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(70% 50% at 30% 20%, ${glow}55, transparent 70%)` }} />
      <header className="relative flex shrink-0 items-center gap-3 px-3 py-2.5 pc:px-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="display min-w-0 flex-1 text-2xl uppercase italic leading-tight pc:text-4xl">{t('Atributos')}</h2>
        <button type="button" onClick={onClose} aria-label={t('Cerrar')} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
          <X {...ICON} size={20} />
        </button>
      </header>

      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] pc:px-6" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 pc:flex-row pc:items-start pc:gap-8">
          {/* La carta y sus datos */}
          <div className="flex shrink-0 items-center gap-4 pc:w-72 pc:flex-col pc:items-stretch">
            <motion.div
              className="w-32 shrink-0 pc:mx-auto pc:w-64"
              style={{ filter: `drop-shadow(0 0 22px ${glow}88)` }}
              initial={{ opacity: 0, scale: 0.8, rotateY: -25 }}
              animate={{ opacity: 1, scale: 1, rotateY: 0 }}
              transition={spring}
            >
              <DraftCard player={player} rating={rating} showcase />
            </motion.div>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="display line-clamp-2 text-2xl uppercase italic leading-none [overflow-wrap:anywhere] pc:text-3xl">{player.name}</p>
              <p className="flex min-w-0 items-center gap-1.5 text-sm text-muted">
                <PlayerCrest player={player} size={18} />
                <span className="truncate">{originOf(player)}</span>
              </p>
              {player.nation && (
                <p className="flex min-w-0 items-center gap-1.5 text-sm text-muted">
                  <Flag nation={player.nation} size={18} />
                  <span className="truncate">{countryEs(player.nation)}</span>
                </p>
              )}
              <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 rounded-xl bg-white/[0.05] p-2.5 text-xs">
                <span className="font-bold text-muted">{t('Posiciones')}</span>
                <span className="flex flex-wrap gap-1">
                  {spots.map((s, i) => <span key={s} className={`display rounded px-1.5 text-sm leading-5 ${i ? 'bg-white/10 text-ink' : 'bg-volt text-night'}`}>{t(s)}</span>)}
                </span>
                <span className="font-bold text-muted">{t('Pie bueno')}</span>
                <span className="font-bold">{foot === 'L' ? t('Izquierdo') : t('Derecho')}</span>
                <span className="font-bold text-muted">{t('Filigranas')}</span>
                <Stars n={skills} />
                <span className="font-bold text-muted">{t('Pierna mala')}</span>
                <Stars n={weak} />
              </div>
            </div>
          </div>

          {/* Las seis estadísticas, desglosadas */}
          <div className="grid min-w-0 flex-1 grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 pc:grid-cols-3 pc:gap-3">
            {groups.map((g, gi) => (
              <motion.section
                key={g.name}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-3"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.05 + gi * 0.05 }}
              >
                <header className="mb-2 flex items-center gap-2">
                  <b className="display w-10 text-3xl leading-none" style={{ color: tone(g.value) }}>{g.value}</b>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold uppercase tracking-wide">{t(g.name)}</span>
                    <Bar value={g.value} delay={0.1 + gi * 0.05} thick />
                  </span>
                </header>
                {g.parts.length > 1 && (
                  <ul className="space-y-1.5">
                    {g.parts.map((part, k) => (
                      <li key={part.name} className="grid grid-cols-[1fr_auto] items-center gap-x-2 text-[13px]">
                        <span className="truncate text-muted">{t(part.name)}</span>
                        <b className="display text-base leading-none" style={{ color: tone(part.value) }}>{part.value}</b>
                        <span className="col-span-2"><Bar value={part.value} delay={0.18 + gi * 0.05 + k * 0.03} /></span>
                      </li>
                    ))}
                  </ul>
                )}
              </motion.section>
            ))}
          </div>
        </div>
        {actions && <div className="sticky bottom-0 mx-auto mt-4 flex w-full max-w-5xl gap-2 bg-gradient-to-t from-[#04060a] from-60% to-transparent pt-3 [&>*]:flex-1 pc:static pc:justify-end pc:bg-none pc:[&>*]:flex-none">{actions}</div>}
      </div>
    </motion.div>,
    frame(),
  );
}
