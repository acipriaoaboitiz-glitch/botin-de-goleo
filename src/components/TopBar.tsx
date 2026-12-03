/*
 * Cabecera: tu perfil, monedas y presupuesto, avisos y ajustes. En el ordenador
 * suma el buscador, el idioma y la cinta de marcadores; en el móvil se encoge al bajar.
 */
import { motion } from 'framer-motion';
import { Bell, Coins, Flame, Search, Settings as Gear, User } from 'lucide-react';
import { useState } from 'react';
import { LANGS, locale, t } from '../i18n';
import { useRewards } from '../lib/arcade';
import { spring } from '../lib/core';
import { money } from '../lib/fantasy';
import { useNotices } from '../lib/notices';
import { useSession } from '../lib/session';
import { useSettings } from '../lib/settings';
import { InstallButton } from './InstallCard';
import { levelOf } from '../logic/arcade';
import { Flag } from './club';
import { Ticker } from './hud/Ticker';
import { KitArt, useMyKit } from './kits';
import { ICON, Sheet } from './ui';

const round = 'gloss relative grid size-11 shrink-0 place-items-center rounded-full border border-white/[0.12] bg-white/[0.06]';

export function TopBar({ onProfile, onSettings, onSearch, compact }: {
  onProfile: () => void;
  onSettings: () => void;
  onSearch: () => void;
  /** En el móvil, al bajar por la pantalla */
  compact: boolean;
}) {
  const [settings, set] = useSettings();
  const [languages, setLanguages] = useState(false);
  const lang = LANGS.find((l) => l.id === settings.lang) ?? LANGS[0];
  const { coins, earned, streak } = useRewards();
  const { session, league, leagues } = useSession();
  const club = session ? (league ?? leagues[0]) : undefined;
  const { notices, unread, markSeen } = useNotices();
  const [open, setOpen] = useState(false);
  const [kit] = useMyKit();
  const name = session?.name ?? t('Invitado');

  return (
    <header className="relative z-30 shrink-0 border-b border-white/[0.08] bg-[#090d16]/80 pt-[env(safe-area-inset-top)] backdrop-blur-2xl">
      <div className={`flex items-center gap-2 px-3 transition-[padding] duration-200 ${compact ? 'py-0.5 lg:py-2' : 'py-2'}`}>
        <motion.img
          src="./icon.svg"
          alt=""
          className={`shrink-0 rounded-xl transition-[width,height] max-[400px]:hidden lg:hidden ${compact ? 'size-7' : 'size-9'}`}
          animate={{ rotate: [0, -7, 7, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 7 }}
        />
        <button type="button" onClick={onProfile} aria-label={t('Tu perfil')} className="flex min-w-0 flex-1 items-center gap-2 text-left lg:w-56 lg:flex-none">
          <span className={`relative grid shrink-0 place-items-center rounded-full border border-gold/50 bg-gradient-to-b from-[#1b2438] to-[#0b0f19] shadow-[0_0_16px_rgb(245_183_59/0.3)] transition-[width,height] lg:size-11 ${compact ? 'size-9' : 'size-11'}`}>
            {kit.kind !== 'none' ? <KitArt kit={kit} size={34} />
              : session ? <span className="display text-2xl uppercase text-gold">{name.charAt(0)}</span> : <User {...ICON} size={22} className="text-gold" />}
          </span>
          <span className="min-w-0">
            <span className="display block truncate text-lg">{name}</span>
            <span className={`items-center gap-1 whitespace-nowrap text-[10px] font-bold text-muted lg:flex ${compact ? 'hidden' : 'flex'}`}>
              {t('Nivel {n}', { n: levelOf(earned) })}
              <Flame size={11} className={streak ? 'text-gold' : 'text-faint'} fill="currentColor" />
              {streak}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={onSearch}
          aria-keyshortcuts="Control+K /"
          className="hidden h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl border border-white/[0.1] bg-black/30 px-3 text-left text-sm font-bold text-muted hover:border-white/25 lg:flex"
        >
          <Search {...ICON} size={18} className="shrink-0 text-volt" />
          <span className="min-w-0 flex-1 truncate">{t('Buscar jugador, club o juego…')}</span>
          <kbd className="shrink-0 rounded-md border border-white/15 px-1.5 font-sans text-[11px]">Ctrl K</kbd>
        </button>
        <button type="button" onClick={() => setLanguages(true)} aria-label={t('Cambiar idioma')} className={`${round} !hidden lg:!grid`}>
          <Flag nation={lang.flag} size={24} />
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

        <InstallButton />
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

      <Ticker />

      <Sheet open={languages} onClose={() => setLanguages(false)} title={t('Idioma')}>
        <div className="grid grid-cols-3 gap-2">
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              lang={l.id}
              aria-pressed={l.id === lang.id}
              onClick={() => {
                setLanguages(false);
                set({ lang: l.id });
              }}
              className={`gloss flex flex-col items-center gap-1 rounded-2xl border py-3 ${l.id === lang.id ? 'border-volt bg-volt/10' : 'border-white/[0.1] bg-white/[0.04]'}`}
            >
              <Flag nation={l.flag} size={30} />
              <span className="text-xs font-bold">{l.label}</span>
            </button>
          ))}
        </div>
      </Sheet>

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
