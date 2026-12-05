/* El acceso rápido: toda la app sobre una pizarra táctica. Las seis pantallas son cartas que se
   inclinan hacia el ratón; debajo, los atajos de siempre. */
import { AnimatePresence, motion } from 'framer-motion';
import { Dices, Download, Search, Settings as Gear, Shirt, Star, X, type LucideIcon } from 'lucide-react';
import { type CSSProperties } from 'react';
import { TABS, type Route } from '../../App';
import { t } from '../../i18n';
import { today, useMode } from '../../lib/arcade';
import { spring, seeded } from '../../lib/core';
import { useInstall } from '../../lib/install';
import { ACCENTS, sectionOf, type Section } from '../../logic/navigation';
import { GAMES } from '../../screens/Games';
import { useTilt } from '../CardSheen';
import { Flag } from '../club';
import { useTelemetry } from '../hud/telemetry';
import { ICON } from '../ui';
import { LiveDot, roundButton, useLang } from './parts';
import { statusOf } from './status';
import { useDialog } from './useDialog';

/** Una carta de la pizarra: la caja de fuera escucha al ratón y la de dentro se inclina */
function Tile({ color, on, onClick, className = '', delay, children }: { color: string; on?: boolean; onClick: () => void; className?: string; delay: number; children: React.ReactNode }) {
  const { body, frame } = useTilt(true);
  return (
    <motion.li className={className} initial={{ opacity: 0, y: 28, rotateX: -22 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ ...spring, delay }}>
      <button type="button" data-nav onClick={onClick} aria-current={on ? 'page' : undefined} {...frame} className="press block h-full w-full text-left">
        <span ref={body} className={`board-card relative flex h-full flex-col justify-between gap-3 overflow-hidden rounded-3xl p-4 ${on ? 'board-card-on' : ''}`} style={{ '--tab': color } as CSSProperties}>
          {children}
        </span>
      </button>
    </motion.li>
  );
}

export function TacticalBoard({ open, route, onClose, onSelect, onSearch, onKit, onSettings, onLanguage, onInstall }: {
  open: boolean;
  route: string;
  onClose: () => void;
  onSelect: (r: Route) => void;
  onSearch: () => void;
  onKit: () => void;
  onSettings: () => void;
  onLanguage: () => void;
  onInstall: () => void;
}) {
  const data = useTelemetry();
  const [, setMode] = useMode();
  const { installed } = useInstall();
  const lang = useLang();
  const dialog = useDialog(open, onClose);
  const section = sectionOf(route);
  // El mismo juego para todo el día
  const daily = GAMES[Math.floor(seeded(today())() * GAMES.length)];

  const shortcuts: { icon: LucideIcon | null; title: string; detail: string; color: string; run: () => void }[] = [
    { icon: Dices, title: t('Minijuego del día'), detail: t(daily.title), color: ACCENTS.juegos, run: () => onSelect(daily.to) },
    { icon: Star, title: t('Leyendas'), detail: t('La historia del fútbol'), color: ACCENTS.draft, run: () => { setMode('leyendas'); onSelect('liga'); } },
    { icon: Shirt, title: t('Camisetas 2026/27'), detail: t('Las siete ligas'), color: ACCENTS.fantasy, run: onKit },
    { icon: Search, title: t('Buscar'), detail: t('Jugadores, clubes y juegos'), color: ACCENTS.porra, run: onSearch },
    { icon: Gear, title: t('Reglas y ajustes'), detail: t('Sonido, idioma y avisos'), color: ACCENTS.club, run: onSettings },
    { icon: null, title: t('Idioma'), detail: lang.label, color: ACCENTS.club, run: onLanguage },
    ...(installed ? [] : [{ icon: Download, title: t('Instalar la app'), detail: t('Tenla en tu pantalla de inicio, a pantalla completa.'), color: ACCENTS.porra, run: onInstall }]),
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div ref={dialog} key="board" role="dialog" aria-modal="true" aria-label={t('Acceso rápido')} tabIndex={-1} className="board fixed inset-0 z-[45] flex flex-col outline-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
          {/* El campo dibujado con tiza */}
          <svg aria-hidden viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 size-full" fill="none" stroke="#fff" strokeOpacity="0.09" strokeWidth="0.35">
            <path d="M4 4H156V96H4Z M80 4V96 M4 28H26V72H4 M156 28H134V72H156 M4 40H12V60H4 M156 40H148V60H156" />
            <circle cx="80" cy="50" r="13" />
            <circle cx="80" cy="50" r="0.8" fill="#fff" fillOpacity="0.2" />
            <path d="M26 41A11 11 0 0 1 26 59 M134 41A11 11 0 0 0 134 59 M34 20C52 8 66 30 78 22 M120 80c-12 10-26-12-40-2" strokeDasharray="1.6 1.6" />
          </svg>

          <div className="relative mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+0.9rem)] lg:pt-8">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.25em]" style={{ color: ACCENTS[section] }}>{t('Acceso rápido')}</p>
              <h2 className="display text-3xl uppercase italic leading-none lg:text-4xl">{t('Pizarra táctica')}</h2>
            </div>
            <button type="button" data-nav onClick={onClose} aria-label={t('Cerrar')} className={roundButton}>
              <X {...ICON} size={20} />
            </button>
          </div>

          <div className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
            <div className="mx-auto w-full max-w-5xl space-y-3 py-2">
              <ul className="grid grid-cols-2 gap-3 [perspective:1100px] lg:grid-cols-3">
                {TABS.map((tab, i) => {
                  const id = tab.id as Section;
                  const status = statusOf(id, data);
                  return (
                    <Tile key={id} color={ACCENTS[id]} on={id === section} delay={i * 0.045} onClick={() => onSelect(id)} className="min-h-32 lg:min-h-44">
                      <span className="flex items-start justify-between gap-2">
                        <tab.icon {...ICON} size={30} style={{ color: ACCENTS[id], filter: `drop-shadow(0 0 10px ${ACCENTS[id]})` }} />
                        {status.alive ? <LiveDot className="relative mt-1" /> : status.badge && <span className="display rounded-full bg-gold px-2 text-sm text-night">{status.badge}</span>}
                      </span>
                      <span className="min-w-0">
                        <span className="display block truncate pr-1 text-2xl uppercase italic leading-none lg:text-3xl">{t(tab.label)}</span>
                        <span className={`mt-1 block truncate text-[12px] font-bold ${status.alive ? 'text-crimson' : 'text-muted'}`}>{status.detail}</span>
                      </span>
                      <span aria-hidden className="display absolute -bottom-3 right-2 text-7xl italic leading-none opacity-[0.07]">{i + 1}</span>
                    </Tile>
                  );
                })}
              </ul>
              <ul className="grid grid-cols-2 gap-3 [perspective:1100px] lg:grid-cols-4">
                {shortcuts.map((s, i) => (
                  <Tile key={s.title} color={s.color} delay={0.2 + i * 0.03} onClick={s.run} className="min-h-24">
                    {s.icon ? <s.icon {...ICON} size={22} style={{ color: s.color }} /> : <Flag nation={lang.flag} size={22} />}
                    <span className="min-w-0">
                      <span className="display block truncate text-lg uppercase leading-tight">{s.title}</span>
                      <span className="block truncate text-[11px] font-bold text-muted">{s.detail}</span>
                    </span>
                  </Tile>
                ))}
              </ul>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
