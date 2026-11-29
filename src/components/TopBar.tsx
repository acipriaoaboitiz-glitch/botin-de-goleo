/* Cabecera de la app: tu perfil a la izquierda; monedas, presupuesto, avisos y ajustes a la derecha. */
import { motion } from 'framer-motion';
import { Bell, Coins, Flame, Settings as Gear } from 'lucide-react';
import { useState } from 'react';
import { locale, t } from '../i18n';
import { useRewards } from '../lib/arcade';
import { spring } from '../lib/core';
import { money } from '../lib/fantasy';
import { useNotices } from '../lib/notices';
import { useSession } from '../lib/session';
import { levelOf } from '../logic/arcade';
import { KitArt, type MyKit } from './kits';
import { ICON, Sheet } from './ui';
import { useStored } from '../lib/storage';

const round = 'gloss relative grid size-11 shrink-0 place-items-center rounded-full border border-white/[0.12] bg-white/[0.06]';

export function TopBar({ onProfile, onSettings }: { onProfile: () => void; onSettings: () => void }) {
  const { coins, earned, streak } = useRewards();
  const { session, league, leagues } = useSession();
  const club = session ? (league ?? leagues[0]) : undefined;
  const { notices, unread, markSeen } = useNotices();
  const [open, setOpen] = useState(false);
  const [kit] = useStored<MyKit>('camiseta', { kind: 'none' });
  const name = session?.name ?? t('Invitado');

  return (
    <header className="relative z-30 shrink-0 border-b border-white/[0.08] bg-[#090d16]/80 pt-[env(safe-area-inset-top)] backdrop-blur-2xl">
      <div className="flex items-center gap-2 px-3 py-2">
        <button type="button" onClick={onProfile} aria-label={t('Tu perfil')} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className="relative grid size-11 shrink-0 place-items-center rounded-full border border-gold/50 bg-gradient-to-b from-[#1b2438] to-[#0b0f19] shadow-[0_0_16px_rgb(245_183_59/0.3)]">
            {kit.kind !== 'none' ? <KitArt kit={kit} size={kit.kind === 'unicaja' ? 32 : 34} />
              : session ? <span className="display text-2xl uppercase text-gold">{name.charAt(0)}</span> : <img src="./icon.svg" alt="" className="size-9 rounded-full" />}
          </span>
          <span className="min-w-0">
            <span className="display block truncate text-lg">{name}</span>
            <span className="flex items-center gap-1 text-[10px] font-bold text-muted">
              {t('Nivel {n}', { n: levelOf(earned) })}
              <Flame size={11} className={streak ? 'text-gold' : 'text-faint'} fill="currentColor" />
              {streak}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={onProfile}
          aria-label={t('Tus monedas: {n}', { n: coins })}
          className="gloss flex h-11 shrink-0 flex-col items-end justify-center rounded-2xl border border-gold/35 bg-gold/10 px-2.5"
        >
          <span className="flex items-center gap-1">
            <Coins {...ICON} size={13} className="text-gold" />
            <motion.b key={coins} initial={{ scale: 1.5 }} animate={{ scale: 1 }} transition={spring} className={`display text-gold ${club ? 'text-base' : 'text-xl'}`}>{coins}</motion.b>
          </span>
          {club && <span className={`display text-sm ${club.balance < 0 ? 'text-crimson' : 'text-volt'}`}>{money(club.balance)}</span>}
        </button>

        <button
          type="button"
          onClick={() => {
            setOpen(true);
            markSeen();
          }}
          aria-label={t('Avisos')}
          className={round}
        >
          <Bell {...ICON} size={20} />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-crimson px-1 text-[10px] font-extrabold text-white">{unread}</span>
          )}
        </button>
        <button type="button" onClick={onSettings} aria-label={t('Ajustes')} className={round}>
          <Gear {...ICON} size={20} />
        </button>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title={t('Avisos')}>
        {notices.length ? (
          <ul className="space-y-2">
            {notices.map((n) => (
              <li key={n.at + n.text} className="rounded-2xl bg-white/[0.04] p-3">
                <span className={`display block text-lg uppercase ${n.tone === 'gold' ? 'text-gold' : 'text-volt'}`}>{n.title}</span>
                <span className="block text-sm font-bold">{n.text}</span>
                <span className="block text-[11px] text-muted">{new Date(n.at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-sm text-muted">{t('Sin avisos. Aquí verás los goles y el cierre de la porra mientras la app esté abierta.')}</p>
        )}
      </Sheet>
    </header>
  );
}
