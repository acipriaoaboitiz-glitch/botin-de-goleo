/* El menú del móvil: un escudo flotante al alcance del pulgar. Al tocarlo (o tirar de él hacia
   arriba) las seis pantallas salen en abanico, con el resto de accesos por encima y el fondo
   apagado. No hay barra pegada abajo. Dentro de un juego se aparta a la
   esquina, en pequeño. */
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Flame, LayoutDashboard, Search, Settings as Gear, Shirt, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TABS } from '../../App';
import { t } from '../../i18n';
import { useInstall } from '../../lib/install';
import { ACCENTS, arc, sectionOf, type Section } from '../../logic/navigation';
import { useTelemetry } from '../hud/telemetry';
import { ICON } from '../ui';
import { Avatar, BellButton, CoinsChip, LiveDot, MuteButton, useWho } from './parts';
import { statusOf } from './status';
import { useDialog } from './useDialog';

/** Sale deprisa y se asienta con un rebote */
const pop = { type: 'spring', stiffness: 420, damping: 26, mass: 0.7 } as const;
/** La silueta del disparador */
const SHIELD = 'M34 2 L63 12 V42 C63 58 50 68 34 74 C18 68 5 58 5 42 V12 Z';
/** Del borde de abajo (sin contar la barra del iPhone) al centro del disparador */
const ANCHOR = 47;
/** Medio botón del abanico y lo que baja desde su centro hasta el final de su nombre */
const HALF = 38;
const DROP = 46;

function Shield({ color, id }: { color: string; id: string }) {
  return (
    <svg viewBox="0 0 68 76" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="0.35" stopColor={color} />
          <stop offset="0.7" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <path d={SHIELD} fill="#0b101c" />
      <path d={SHIELD} fill={color} opacity="0.22" />
      <path d={SHIELD} fill="none" stroke={`url(#${id})`} strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

export function ThumbArc({ route, open, onOpen, onClose, onSelect, onProfile, onAlerts, onBoard, onSearch, onKit, onSettings, onInstall }: {
  route: string;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSelect: (r: Section) => void;
  onProfile: () => void;
  onAlerts: () => void;
  onBoard: () => void;
  onSearch: () => void;
  onKit: () => void;
  onSettings: () => void;
  onInstall: () => void;
}) {
  const data = useTelemetry();
  const { level, streak, name } = useWho();
  const { installed } = useInstall();
  const section = sectionOf(route);
  const here = TABS.find((x) => x.id === section)!;
  const status = statusOf(section, data);
  const dialog = useDialog(open, onClose);
  // El radio se ajusta al ancho: en un móvil estrecho el arco se cierra un poco
  const [radius, setRadius] = useState(150);
  useEffect(() => {
    if (open) setRadius(Math.min(150, window.innerWidth / 2 - HALF - 2));
  }, [open]);
  const spots = arc(TABS.length, radius).map((p) => ({ x: p.x, y: p.y * (150 / radius) }));
  /** Dentro de un juego: el centro es para jugar */
  const tucked = route.includes('/');
  /** Algo en juego en otra pantalla: que se vea sin abrir */
  const elsewhere = data.live > 0 && section !== 'liga';

  const extras: { icon: LucideIcon; label: string; run: () => void }[] = [
    { icon: LayoutDashboard, label: t('Pizarra'), run: onBoard },
    { icon: Search, label: t('Buscar'), run: onSearch },
    { icon: Shirt, label: t('Camiseta'), run: onKit },
    { icon: Gear, label: t('Ajustes'), run: onSettings },
    ...(installed ? [] : [{ icon: Download, label: t('Instalar'), run: onInstall }]),
  ];

  return (
    <div className="lg:hidden">
      {!open && (
        <motion.button
          type="button"
          data-nav
          onClick={onOpen}
          onPanEnd={(_, info) => info.offset.y < -30 && onOpen()}
          aria-label={`${t('Abrir el menú')}. ${t(here.label)}`}
          aria-haspopup="dialog"
          initial={{ scale: 0.6 }}
          animate={{ scale: 1 }}
          whileTap={{ scale: 0.9 }}
          transition={pop}
          className={`shield fixed z-40 touch-none ${tucked ? 'bottom-[calc(env(safe-area-inset-bottom)+0.35rem)] left-1 h-[45px] w-[40px] opacity-90' : 'bottom-[calc(env(safe-area-inset-bottom)+0.6rem)] left-1/2 -ml-[34px] h-[74px] w-[68px]'}`}
        >
          <Shield color={ACCENTS[section]} id="shield-closed" />
          <span className="relative flex h-full flex-col items-center justify-center gap-0.5 pb-1.5">
            <here.icon {...ICON} size={tucked ? 20 : 25} style={{ color: ACCENTS[section] }} />
            {!tucked && <span aria-hidden className="display text-[11px] uppercase italic leading-none tracking-wider">{t('Menú')}</span>}
          </span>
          {(elsewhere || status.alive) && <LiveDot className="absolute right-1 top-1" />}
        </motion.button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div ref={dialog} key="fan" role="dialog" aria-modal="true" aria-label={t('Menú')} tabIndex={-1} className="fixed inset-0 z-[45] outline-none" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.16 } }}>
            <motion.button type="button" data-nav tabIndex={-1} aria-hidden onClick={onClose} className="fan-veil absolute inset-0 size-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} />

            <div className="pointer-events-none absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+244px)] flex flex-col items-center gap-3 px-3 bajo:gap-2">
              {/* Tu marcador */}
              <motion.div initial={{ y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...pop, delay: 0.08 }} className="edge pointer-events-auto flex w-full max-w-sm items-center gap-1.5 rounded-[22px] p-2">
                <button type="button" data-nav onClick={onProfile} aria-label={t('Tu perfil')} className="press flex min-w-0 flex-1 items-center gap-2 text-left">
                  <Avatar />
                  <span className="min-w-0">
                    <span className="display block truncate text-lg uppercase leading-tight">{name}</span>
                    <span className="display flex items-center gap-2 whitespace-nowrap text-[13px] uppercase leading-tight text-muted">
                      {t('Nivel {n}', { n: level })}
                      <span className="flex items-center gap-0.5 text-ink"><Flame size={12} className={streak ? 'text-gold' : 'text-faint'} fill="currentColor" />{streak}</span>
                    </span>
                  </span>
                </button>
                <CoinsChip onClick={onProfile} />
                <BellButton onClick={onAlerts} />
                <MuteButton />
              </motion.div>
              <ul className="flex flex-wrap justify-center gap-2">
                {extras.map((x, i) => (
                  <motion.li key={x.label} initial={{ y: 26, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ ...pop, delay: 0.1 + i * 0.025 }}>
                    <button type="button" data-nav onClick={x.run} className="press edge pointer-events-auto flex h-11 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold">
                      <x.icon {...ICON} size={17} style={{ color: ACCENTS[section] }} />
                      {x.label}
                    </button>
                  </motion.li>
                ))}
              </ul>
              <p className="text-center text-[11px] font-bold text-muted bajo:hidden">{t('Desliza a los lados para cambiar de pantalla')}</p>
            </div>

            <nav aria-label={t('Principal')}>
              {TABS.map((tab, i) => {
                const id = tab.id as Section;
                const on = id === section;
                const s = statusOf(id, data);
                return (
                  <motion.button
                    key={id}
                    type="button"
                    data-nav
                    onClick={() => onSelect(id)}
                    aria-current={on ? 'page' : undefined}
                    aria-label={`${t(tab.label)}. ${s.detail}`}
                    initial={{ x: 0, y: 0, scale: 0.3, opacity: 0 }}
                    animate={{ x: spots[i].x, y: spots[i].y, scale: 1, opacity: 1 }}
                    exit={{ x: 0, y: 0, scale: 0.3, opacity: 0, transition: { duration: 0.14 } }}
                    transition={{ ...pop, delay: i * 0.028 }}
                    whileTap={{ scale: 0.9 }}
                    className="absolute left-1/2 flex flex-col items-center gap-1"
                    style={{ width: HALF * 2, marginLeft: -HALF, bottom: `calc(env(safe-area-inset-bottom) + ${ANCHOR - DROP}px)` }}
                  >
                    <span className={`bubble relative grid size-[58px] place-items-center rounded-full ${on ? 'bubble-on' : ''}`} style={{ '--tab': ACCENTS[id] } as React.CSSProperties}>
                      <tab.icon {...ICON} size={25} style={{ color: on ? '#07090e' : ACCENTS[id] }} />
                      {s.alive && <LiveDot className="absolute right-0.5 top-0.5" />}
                      {s.badge && !s.alive && <span className="display absolute -right-1 -top-1 rounded-full bg-gold px-1 text-[11px] leading-[14px] text-night">{s.badge}</span>}
                    </span>
                    <span className={`display max-w-full truncate px-1 text-[13px] uppercase italic leading-none tracking-wide [text-shadow:0_1px_4px_#000] ${on ? 'text-ink' : 'text-ink/80'}`}>{t(tab.short ?? tab.label)}</span>
                  </motion.button>
                );
              })}
            </nav>

            {/* El mismo escudo, ahora para cerrar */}
            <motion.button type="button" data-nav onClick={onClose} aria-label={t('Cerrar el menú')} initial={{ rotate: -90 }} animate={{ rotate: 0 }} transition={pop} className="shield absolute bottom-[calc(env(safe-area-inset-bottom)+0.6rem)] left-1/2 -ml-[34px] h-[74px] w-[68px]">
              <Shield color={ACCENTS[section]} id="shield-open" />
              <span className="relative grid h-full place-items-center pb-1.5"><X {...ICON} size={28} /></span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
