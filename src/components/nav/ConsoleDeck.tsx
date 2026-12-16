/* La consola del ordenador: pestañas anchas arriba, flanqueadas por las teclas Q y E, y a la
   derecha tu marcador con el acceso rápido. En Directo y en el Menú va a lo grande (con lo que está
   pasando bajo cada nombre); donde se juega se queda en una tira fina. */
import { motion } from 'framer-motion';
import { Flame, LayoutDashboard } from 'lucide-react';
import { TABS } from '../../App';
import { t } from '../../i18n';
import { ACCENTS, neighbour, sectionOf, type Section } from '../../logic/navigation';
import { Ticker } from '../hud/Ticker';
import { useTelemetry } from '../hud/telemetry';
import { ICON } from '../ui';
import { Avatar, BellButton, CoinsChip, LiveDot, MuteButton, roundButton, useWho } from './parts';
import { statusOf } from './status';

/** El muelle de la luz que corre de pestaña en pestaña */
const run = { type: 'spring', stiffness: 380, damping: 34, mass: 0.8 } as const;

function Trigger({ letter, label, off, onClick }: { letter: 'Q' | 'E'; label: string; off: boolean; onClick: () => void }) {
  return (
    <button type="button" data-nav onClick={onClick} disabled={off} aria-label={label} aria-keyshortcuts={letter} title={label} className="press group grid w-7 shrink-0 place-items-center self-stretch disabled:opacity-30">
      <kbd className="grid size-7 place-items-center rounded-lg border border-white/25 border-b-[3px] bg-black/50 font-sans text-sm font-extrabold leading-none text-ink group-hover:border-[color:var(--section)]">{letter}</kbd>
    </button>
  );
}

export function ConsoleDeck({ route, onSelect, onStep, onProfile, onAlerts, onBoard }: {
  route: string;
  onSelect: (r: Section) => void;
  onStep: (step: -1 | 1) => void;
  onProfile: () => void;
  onAlerts: () => void;
  onBoard: () => void;
}) {
  const data = useTelemetry();
  const { level, streak, earned, name } = useWho();
  const section = sectionOf(route);
  const big = section === 'liga' || section === 'club';

  return (
    <header className="relative z-30 hidden shrink-0 px-4 pt-3 lg:block">
      <div className="edge edge-lit relative rounded-[22px]">
        <div className="flex items-stretch gap-1.5 p-1.5 grande:gap-2 grande:p-2">
          <button type="button" data-nav onClick={() => onSelect('liga')} aria-label="Botín de Goleo" className="press grid shrink-0 place-items-center">
            <img src="./icon.svg" alt="" className={`rounded-xl ${big ? 'size-12' : 'size-10'}`} />
          </button>
          <Trigger letter="Q" label={t('Pantalla anterior (tecla Q)')} off={!neighbour(route, -1)} onClick={() => onStep(-1)} />

          <nav aria-label={t('Principal')} className="grid min-w-0 flex-1 grid-cols-6 gap-1 grande:gap-1.5">
            {TABS.map(({ id, label, short, icon: Icon }) => {
              const tab = id as Section;
              const on = tab === section;
              const status = statusOf(id, data);
              return (
                <button
                  key={id}
                  type="button"
                  data-nav
                  onClick={() => onSelect(tab)}
                  aria-current={on ? 'page' : undefined}
                  aria-label={`${t(label)}. ${status.detail}`}
                  style={{ '--tab': ACCENTS[tab] } as React.CSSProperties}
                  className={`press deck-tab relative flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-2xl px-0.5 ${big ? 'h-[66px] gap-0.5' : 'h-11 gap-px ancho:flex-row ancho:gap-1.5'} ${on ? 'text-ink' : 'text-muted hover:text-ink'}`}
                >
                  {on && <motion.span aria-hidden layoutId="deck-light" transition={run} className="deck-light absolute inset-0 rounded-2xl" />}
                  <Icon {...ICON} size={big ? 22 : 17} className="relative shrink-0" style={on ? { color: ACCENTS[tab], filter: `drop-shadow(0 0 8px ${ACCENTS[tab]})` } : undefined} />
                  <span className="relative min-w-0 max-w-full">
                    <span className={`display block truncate px-1 text-center uppercase italic leading-none ${big ? 'text-[13px] ancho:text-[15px]' : 'text-[11.5px] tracking-normal ancho:text-[12.5px]'}`}>
                      {/* Donde falta sitio, el nombre corto */}
                      <span className="ancho:hidden">{t(short ?? label)}</span>
                      <span className="hidden ancho:inline">{t(label)}</span>
                    </span>
                    {big && <span className={`mt-0.5 hidden truncate px-1 text-center text-[11px] font-bold leading-tight grande:block ${status.alive ? 'text-crimson' : 'text-muted'}`}>{status.detail}</span>}
                  </span>
                  {status.alive && <LiveDot className="absolute right-2 top-2" />}
                  {!status.alive && status.badge && <span className="display absolute right-1 top-1 rounded-full bg-gold px-1 text-[11px] leading-[14px] text-night">{status.badge}</span>}
                </button>
              );
            })}
          </nav>

          <Trigger letter="E" label={t('Pantalla siguiente (tecla E)')} off={!neighbour(route, 1)} onClick={() => onStep(1)} />

          {/* Tu marcador */}
          <div className="flex shrink-0 items-center gap-1.5 border-l border-white/[0.1] pl-1.5 grande:gap-2 grande:pl-2">
            <button type="button" data-nav onClick={onProfile} aria-label={t('Tu perfil')} className="press flex items-center gap-2 text-left">
              <Avatar />
              <span className="hidden w-[76px] min-w-0 grande:block ancho:w-28">
                <span className="display hidden truncate text-base uppercase leading-tight ancho:block">{name}</span>
                <span className="display flex items-center justify-between text-[13px] uppercase leading-tight text-muted">
                  {t('Nivel {n}', { n: level })}
                  <span className="flex items-center gap-0.5 text-ink"><Flame size={12} className={streak ? 'text-gold' : 'text-faint'} fill="currentColor" />{streak}</span>
                </span>
                <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-gradient-to-r from-volt to-gold" style={{ width: `${earned % 100}%` }} /></span>
              </span>
            </button>
            <CoinsChip onClick={onProfile} />
            <BellButton onClick={onAlerts} />
            <MuteButton />
            <button type="button" data-nav onClick={onBoard} aria-label={t('Acceso rápido')} aria-haspopup="dialog" title={t('Acceso rápido')} className={`${roundButton} deck-quick !w-auto min-w-11 px-3`}>
              <span className="flex items-center gap-2">
                <LayoutDashboard {...ICON} size={19} />
                <span className="display hidden whitespace-nowrap text-base uppercase italic ancho:block">{t('Acceso rápido')}</span>
              </span>
            </button>
          </div>
        </div>
        {section === 'liga' && <Ticker />}
      </div>
    </header>
  );
}
