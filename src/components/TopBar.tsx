/*
 * La cabecera, en una cápsula de cristal. En el móvil, lo justo: la marca, las monedas, los avisos
 * y tu perfil (se encoge al bajar). En el ordenador: el estado en vivo, el buscador, tu nivel y
 * racha, el idioma, los ajustes y la cinta de marcadores.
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
import { statusOf } from './hud/nav';
import { useTelemetry } from './hud/telemetry';
import { Ticker } from './hud/Ticker';
import { KitArt, useMyKit } from './kits';
import { ICON, Sheet } from './ui';

const round = 'press gloss relative grid size-11 shrink-0 place-items-center rounded-full border border-white/[0.1] bg-white/[0.05]';

export function TopBar({ onProfile, onSettings, onSearch, onGo, compact }: {
  onProfile: () => void;
  onGo: (route: 'liga' | 'porra') => void;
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
  const data = useTelemetry();
  const live = data.live > 0;
  const level = levelOf(earned);

  return (
    <header className="relative z-30 shrink-0 px-2 pb-1.5 pt-[calc(env(safe-area-inset-top)+0.375rem)] lg:pb-1 lg:pr-4 lg:pt-4">
      <div className="hud-glass relative rounded-[22px]">
        <div className={`flex items-center gap-1.5 px-2 transition-[padding] duration-200 lg:gap-2 ${compact ? 'py-0.5 lg:py-2' : 'py-1.5 lg:py-2'}`}>
          {/* La marca; en el ordenador ya la lleva la barra lateral */}
          <button type="button" onClick={() => onGo('liga')} aria-label="Botín de Goleo" className="press flex min-w-0 flex-1 items-center gap-2 text-left lg:hidden">
            <motion.img
              src="./icon.svg"
              alt=""
              className={`shrink-0 rounded-xl transition-[width,height] ${compact ? 'size-8' : 'size-10'}`}
              animate={{ rotate: [0, -7, 7, 0] }}
              transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 7 }}
            />
            <span aria-hidden className={`display whitespace-nowrap uppercase italic leading-[0.95] max-[374px]:hidden ${compact ? 'text-sm' : 'text-lg'}`}>Botín<br /><span className="text-volt">de Goleo</span></span>
          </button>

          {/* Lo que pasa ahora: solo dice «en juego» si de verdad hay partidos */}
          <button
            type="button"
            onClick={() => onGo(!live && data.porraLeft !== undefined ? 'porra' : 'liga')}
            className={`press hidden h-11 shrink-0 items-center gap-2.5 rounded-2xl border px-3 text-left lg:flex ${live ? 'border-crimson/45 bg-crimson/15' : 'border-white/[0.1] bg-white/[0.04]'}`}
          >
            <span aria-hidden className="relative flex size-2.5 shrink-0">
              {live && <span className="absolute inset-0 animate-ping rounded-full bg-crimson motion-reduce:hidden" />}
              <span className={`relative size-2.5 rounded-full ${live ? 'bg-crimson' : data.porraLeft !== undefined ? 'bg-gold' : 'bg-faint'}`} />
            </span>
            <span className="min-w-0 leading-none">
              <span className="display block whitespace-nowrap text-[15px] uppercase tracking-wide">{live ? t('Jornada en juego') : data.porraLeft !== undefined ? t('La Porra') : t('Directo')}</span>
              <span className={`block whitespace-nowrap text-[10px] font-bold ${live ? 'text-crimson' : 'text-muted'}`}>{statusOf(!live && data.porraLeft !== undefined ? 'porra' : 'liga', data).detail}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={onSearch}
            aria-keyshortcuts="Control+K /"
            className="press hidden h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl border border-white/[0.1] bg-black/30 px-3 text-left text-sm font-bold text-muted hover:border-white/25 lg:flex"
          >
            <Search {...ICON} size={18} className="shrink-0 text-volt" />
            <span className="min-w-0 flex-1 truncate">{t('Buscar jugador, club o juego…')}</span>
            <kbd className="hidden shrink-0 rounded-md border border-white/15 px-1.5 font-sans text-[11px] ancho:block">Ctrl K</kbd>
          </button>

          {/* Nivel y racha, con lo que llevas hacia el siguiente */}
          <button type="button" onClick={onProfile} className="press hidden h-11 w-32 shrink-0 flex-col justify-center gap-1 rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3 grande:flex">
            <span className="flex items-center justify-between gap-2">
              <span className="display whitespace-nowrap text-sm uppercase leading-none">{t('Nivel {n}', { n: level })}</span>
              <span className="display flex items-center gap-0.5 text-sm leading-none">
                <Flame size={13} className={streak ? 'text-gold' : 'text-faint'} fill="currentColor" />
                {streak}
              </span>
            </span>
            <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-gradient-to-r from-volt to-gold" style={{ width: `${earned % 100}%` }} />
            </span>
          </button>

          <button
            type="button"
            onClick={onProfile}
            aria-label={t('Tus monedas: {n}', { n: coins })}
            className="press gloss flex h-11 shrink-0 flex-col items-end justify-center rounded-2xl border border-gold/35 bg-gradient-to-b from-gold/20 to-gold/5 px-2.5"
          >
            <span className="flex items-center gap-1">
              <Coins {...ICON} size={14} className="text-gold" />
              <motion.b key={coins} initial={{ scale: 1.5 }} animate={{ scale: 1 }} transition={spring} className={`display text-gold ${club ? 'text-base' : 'text-xl'}`}>{coins}</motion.b>
            </span>
            {club && <span className={`display text-sm ${club.balance < 0 ? 'text-crimson' : 'text-volt'}`}>{money(club.balance)}</span>}
          </button>

          <button type="button" onClick={() => setLanguages(true)} aria-label={t('Cambiar idioma')} className={`${round} !hidden lg:!grid`}>
            <Flag nation={lang.flag} size={24} />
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
          {/* En el móvil los ajustes están en el botón de jugar y en Menú */}
          <button type="button" onClick={onSettings} aria-label={t('Ajustes')} className={`${round} !hidden lg:!grid`}>
            <Gear {...ICON} size={20} />
          </button>

          <button type="button" onClick={onProfile} aria-label={t('Tu perfil')} className="press flex shrink-0 items-center gap-2 text-left">
            <span className="relative grid size-11 shrink-0 place-items-center rounded-full border border-gold/50 bg-gradient-to-b from-[#1b2438] to-[#0b0f19] shadow-[0_0_16px_rgb(245_183_59/0.3)]">
              {kit.kind !== 'none' ? <KitArt kit={kit} size={34} />
                : session ? <span className="display text-2xl uppercase text-gold">{name.charAt(0)}</span> : <User {...ICON} size={22} className="text-gold" />}
              {/* El nivel, en pequeño, donde no cabe la cápsula */}
              <span aria-hidden className="display absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-gold px-1 text-[10px] leading-[13px] text-night grande:hidden">{level}</span>
            </span>
            <span className="display hidden max-w-32 truncate pr-1 text-lg ancho:block">{name}</span>
          </button>
        </div>

        <Ticker />
      </div>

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
