/* Las piezas que comparten la cabecera, el abanico y la consola: cómo suena el menú, tu cara, tus
   monedas, los avisos, el silencio y el idioma. Todo lo que lleva `data-nav` suena con el clic del
   menú y no con el de los demás botones. */
import { motion } from 'framer-motion';
import { Bell, User, Volume2, VolumeX } from 'lucide-react';
import { LANGS, locale, t } from '../../i18n';
import { useRewards } from '../../lib/arcade';
import { play, unlockAudio } from '../../lib/audio';
import { spring } from '../../lib/core';
import { money } from '../../lib/fantasy';
import { vibrate } from '../../lib/fx';
import { useNotices } from '../../lib/notices';
import { useSession } from '../../lib/session';
import { useSettings } from '../../lib/settings';
import { fmtCoins, levelOf } from '../../logic/arcade';
import { Flag } from '../club';
import { KitArt, useMyKit } from '../kits';
import { ICON, Sheet } from '../ui';
import { IconCoin } from '../draftIcons';

/** El clic del menú: grave, seco, y un toque en la mano donde el móvil sabe vibrar */
export function navFeedback() {
  unlockAudio();
  vibrate(12);
  // El primer toque aún está despertando el audio
  requestAnimationFrame(() => play('nav'));
}

export const LiveDot = ({ className = '' }: { className?: string }) => (
  <span className={`flex size-2 ${className}`} role="img" aria-label={t('Hay partidos en directo')}>
    <span className="absolute inline-flex size-2 animate-ping rounded-full bg-crimson motion-reduce:hidden" />
    <span className="relative size-2 rounded-full bg-crimson" />
  </span>
);

/** Quién eres: tu camiseta, tu inicial o un monigote */
export function useWho() {
  const { session, league, leagues } = useSession();
  const { coins, earned, streak } = useRewards();
  const [kit] = useMyKit();
  const club = session ? (league ?? leagues[0]) : undefined;
  return { session, club, coins, earned, streak, kit, level: levelOf(earned), name: session?.name ?? t('Invitado') };
}

export function Avatar({ size = 44 }: { size?: number }) {
  const { session, kit, name } = useWho();
  return (
    <span className="relative grid shrink-0 place-items-center rounded-full border border-gold/50 bg-gradient-to-b from-[#1b2438] to-[#0b0f19] shadow-[0_0_16px_rgb(245_183_59/0.3)]" style={{ width: size, height: size }}>
      {kit.kind !== 'none' ? <KitArt kit={kit} size={Math.round(size * 0.77)} />
        : session ? <span className="display text-2xl uppercase text-gold">{name.charAt(0)}</span> : <User {...ICON} size={size / 2} className="text-gold" />}
    </span>
  );
}

export const roundButton = 'press edge relative grid size-11 shrink-0 place-items-center rounded-full';

export function CoinsChip({ onClick }: { onClick: () => void }) {
  const { coins, club } = useWho();
  return (
    <button type="button" data-nav onClick={onClick} aria-label={t('Tus monedas: {n}', { n: coins })} className="press flex h-11 shrink-0 flex-col items-end justify-center rounded-2xl border-2 border-[#ffc93c]/70 bg-gradient-to-b from-[#2a1d06] to-[#120c02] px-2.5 shadow-[0_3px_0_#6b3f04,inset_0_2px_0_rgb(255_225_122/0.2)]">
      <motion.span key={coins} initial={{ scale: 1.25 }} animate={{ scale: 1 }} transition={spring} className="flex items-center gap-1">
        <IconCoin className={`${club ? 'size-5' : 'size-7'} shrink-0 drop-shadow-[0_2px_2px_rgb(0_0_0/0.5)]`} />
        <b className={`display bg-gradient-to-b from-[#fff3b0] via-[#ffc93c] to-[#e08a0a] bg-clip-text leading-none text-transparent tabular-nums ${club ? 'text-base' : 'text-xl'}`}>{fmtCoins(coins)}</b>
      </motion.span>
      {club && <span className={`display text-sm ${club.balance < 0 ? 'text-crimson' : 'text-volt'}`}>{money(club.balance)}</span>}
    </button>
  );
}

export function BellButton({ onClick }: { onClick: () => void }) {
  const { unread, markSeen } = useNotices();
  return (
    <button
      type="button"
      data-nav
      onClick={() => {
        onClick();
        markSeen();
      }}
      aria-label={t('Avisos')}
      className={roundButton}
    >
      <Bell {...ICON} size={20} />
      {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-crimson px-1 text-[10px] font-extrabold text-white">{unread}</span>}
    </button>
  );
}

/** Silencia toda la app, el mismo interruptor que el de los ajustes */
export function MuteButton() {
  const [settings, set] = useSettings();
  return (
    <button type="button" data-nav onClick={() => set({ muted: !settings.muted })} aria-pressed={settings.muted} aria-label={settings.muted ? t('Activar el sonido') : t('Silenciar todo')} className={`${roundButton} ${settings.muted ? 'text-crimson' : 'text-muted'}`}>
      {settings.muted ? <VolumeX {...ICON} size={19} /> : <Volume2 {...ICON} size={19} />}
    </button>
  );
}

export function NoticesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { notices } = useNotices();
  return (
    <Sheet open={open} onClose={onClose} title={t('Avisos')}>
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
  );
}

export const useLang = () => {
  const [settings] = useSettings();
  return LANGS.find((l) => l.id === settings.lang) ?? LANGS[0];
};

export function LanguageSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [, set] = useSettings();
  const lang = useLang();
  return (
    <Sheet open={open} onClose={onClose} title={t('Idioma')}>
      <div className="grid grid-cols-3 gap-2">
        {LANGS.map((l) => (
          <button
            key={l.id}
            type="button"
            lang={l.id}
            aria-pressed={l.id === lang.id}
            onClick={() => {
              onClose();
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
  );
}
