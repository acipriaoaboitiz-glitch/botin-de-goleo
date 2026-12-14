import { AnimatePresence, MotionConfig, PresenceContext, motion } from 'framer-motion';
import { GalleryVerticalEnd, Gamepad2, LayoutGrid, Radio, Shirt, Trophy, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react';
import { Alerts, Toasts } from './components/Alerts';
import { ClubProvider } from './components/ClubSheet';
import { DailyStreak } from './components/DailyStreak';
import { TelemetryProvider } from './components/hud/telemetry';
import { KitsSheet, type KitChoice } from './components/kits';
import { LeagueCarousel } from './components/LeagueCarousel';
import { Navigation } from './components/nav/Navigation';
import { useSwipe } from './components/nav/useGestures';
import { SettingsSheet } from './components/SettingsSheet';
import { Welcome } from './components/Welcome';
import { SkeletonCard } from './components/ui';
import { Threads } from './components/Threads';
import { useMode } from './lib/arcade';
import { spring } from './lib/core';
import { useTapFeedback } from './lib/fx';
import { useSettings } from './lib/settings';
import { Club } from './screens/Club';
import { Fantasy } from './screens/Fantasy';
import { Games } from './screens/Games';
import { Liga } from './screens/Liga';
import { Porra } from './screens/Porra';
import { ACCENTS, sectionOf } from './logic/navigation';
import { m, t } from './i18n';

export type Route =
  | 'liga' | 'porra' | 'fantasy' | 'juegos' | 'club' | 'draft' | 'draft/jugar' | 'draft/equipo' | 'draft/online'
  | 'juegos/misterio' | 'juegos/mayor-menor' | 'juegos/grid' | 'juegos/penaltis' | 'juegos/falta' | 'juegos/once'
  | 'juegos/siete' | 'juegos/naciones'
  | 'juegos/apellido' | 'juegos/impostor' | 'juegos/conexiones' | 'juegos/top10'
  | 'juegos/carrera' | 'juegos/trayectoria' | 'juegos/bingo'
  | 'juegos/contrarreloj' | 'juegos/quesito' | 'juegos/piramide'
  | 'juegos/tres-en-raya' | 'juegos/buscaminas' | 'juegos/menos-famoso' | 'juegos/cartas'
  | 'juegos/pistas' | 'juegos/cadena' | 'juegos/escudo' | 'juegos/crucigrama';

export interface ScreenProps {
  go: (r: Route) => void;
  openSettings?: () => void;
}

/** Cada juego se descarga al abrirlo. */
const game = <K extends string>(load: () => Promise<Record<K, ComponentType<ScreenProps>>>, name: K) =>
  lazy(async () => ({ default: (await load())[name] }));

const SCREENS: Record<Route, ComponentType<ScreenProps>> = {
  liga: Liga,
  porra: Porra,
  fantasy: Fantasy,
  club: Club,
  juegos: Games,
  'juegos/misterio': game(() => import('./screens/games/Misterio'), 'Misterio'),
  'juegos/mayor-menor': game(() => import('./screens/games/MayorMenor'), 'MayorMenor'),
  'juegos/grid': game(() => import('./screens/games/Grid'), 'Grid'),
  'juegos/penaltis': game(() => import('./screens/games/Penaltis'), 'Penaltis'),
  'juegos/falta': game(() => import('./screens/games/Falta'), 'Falta'),
  'juegos/once': game(() => import('./screens/games/Once'), 'Once'),
  'juegos/siete': game(() => import('./screens/games/Siete'), 'Siete'),
  'juegos/naciones': game(() => import('./screens/games/Naciones'), 'Naciones'),
  'juegos/apellido': game(() => import('./screens/games/Apellido'), 'Apellido'),
  'juegos/impostor': game(() => import('./screens/games/Impostor'), 'Impostor'),
  'juegos/conexiones': game(() => import('./screens/games/Conexiones'), 'Conexiones'),
  'juegos/top10': game(() => import('./screens/games/Top10'), 'Top10'),
  'juegos/carrera': game(() => import('./screens/games/Carrera'), 'Carrera'),
  'juegos/trayectoria': game(() => import('./screens/games/Trayectoria'), 'Trayectoria'),
  'juegos/bingo': game(() => import('./screens/games/Bingo'), 'Bingo'),
  'juegos/contrarreloj': game(() => import('./screens/games/Contrarreloj'), 'Contrarreloj'),
  'juegos/quesito': game(() => import('./screens/games/Quesito'), 'Quesito'),
  'juegos/piramide': game(() => import('./screens/games/Piramide'), 'Piramide'),
  'juegos/tres-en-raya': game(() => import('./screens/games/TresEnRaya'), 'TresEnRaya'),
  'juegos/buscaminas': game(() => import('./screens/games/Buscaminas'), 'Buscaminas'),
  'juegos/menos-famoso': game(() => import('./screens/games/MenosFamoso'), 'MenosFamoso'),
  'juegos/cartas': game(() => import('./screens/games/Cartas'), 'Cartas'),
  'juegos/pistas': game(() => import('./screens/games/Pistas'), 'Pistas'),
  'juegos/cadena': game(() => import('./screens/games/Cadena'), 'Cadena'),
  'juegos/escudo': game(() => import('./screens/games/Escudo'), 'Escudo'),
  draft: game(() => import('./screens/DraftHub'), 'DraftHub'),
  'draft/jugar': game(() => import('./screens/games/Draft'), 'Draft'),
  'draft/equipo': game(() => import('./screens/MyTeam'), 'MyTeam'),
  'draft/online': game(() => import('./screens/DraftOnline'), 'DraftOnline'),
  'juegos/crucigrama': game(() => import('./screens/games/Crucigrama'), 'Crucigrama'),
};

/** `short` es el nombre en la barra del móvil, donde caben pocas letras */
export const TABS: { id: Route; label: string; short?: string; icon: LucideIcon }[] = [
  { id: 'liga', label: m('Directo'), icon: Radio },
  { id: 'porra', label: m('La Porra'), short: m('Porra'), icon: Trophy },
  { id: 'draft', label: m('Draft'), icon: GalleryVerticalEnd },
  { id: 'fantasy', label: m('Fantasy'), icon: Shirt },
  { id: 'juegos', label: m('Minijuegos'), short: m('Juegos'), icon: Gamepad2 },
  { id: 'club', label: m('Menú'), icon: LayoutGrid },
];

const fromHash = (): Route => {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  // El draft estaba entre los minijuegos: los enlaces de antes siguen valiendo
  if (hash === 'juegos/draft') return 'draft';
  return hash in SCREENS ? (hash as Route) : 'liga';
};

/** El buscador y sus ficheros se descargan la primera vez que se abre. */
const Search = lazy(() => import('./components/hud/Search'));

/** Ctrl+K o «/» abren el buscador, salvo escribiendo o con otra ventana encima. */
function useSearchKeys(open: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const shortcut = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
      const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey
        && !(e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable="true"]');
      if ((!shortcut && !slash) || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      open();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
}

/** Cuánto ancho aprovecha cada pantalla en el ordenador. */
const widthOf = (route: Route) =>
  route === 'liga' || route === 'juegos' || route === 'draft' || route === 'draft/jugar' ? 'pc:max-w-[80rem]'
  : route === 'juegos/siete' || route === 'juegos/naciones' || route === 'juegos/carrera' ? 'pc:max-w-[64rem]'
  : route.startsWith('juegos/') ? 'pc:max-w-[44rem]'
  : 'pc:max-w-[64rem]';

export default function App() {
  const [route, setRoute] = useState<Route>(fromHash);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings] = useSettings();
  const scroller = useRef<HTMLElement>(null);
  const [mode, setMode] = useMode();
  const [search, setSearch] = useState({ asked: false, open: false });
  const [kit, setKit] = useState<KitChoice>();
  /** En el móvil, la cabecera se encoge al bajar */
  const [compact, setCompact] = useState(false);
  const openSearch = useCallback(() => setSearch({ asked: true, open: true }), []);
  useSearchKeys(openSearch);
  useTapFeedback();

  // Con margen entre encoger y estirar, y solo si hay recorrido: si no, parpadea
  const onScroll = () => {
    const box = scroller.current!;
    const room = box.scrollHeight - box.clientHeight;
    setCompact((on) => (on ? box.scrollTop > 16 : box.scrollTop > 64 && room > 240));
  };

  // La URL manda: así funciona el botón "atrás" del móvil.
  useEffect(() => {
    const onHash = () => {
      setRoute(fromHash());
      scroller.current?.scrollTo(0, 0);
      setCompact(false);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.documentElement.lang = settings.lang;
    document.documentElement.toggleAttribute('data-saver', settings.saver);
  }, [settings.lang, settings.saver]);

  const go = (r: Route) => {
    window.location.hash = `/${r}`;
  };
  // En el móvil, el dedo de lado pasa de pantalla
  useSwipe(scroller, route, go);
  const Screen = SCREENS[route];
  const before = useRef(route);
  const slide = useRef(0);
  if (before.current !== route) {
    const depth = (r: Route) => r.split('/').length;
    const order = (r: Route) => TABS.findIndex((x) => x.id === r.split('/')[0]);
    slide.current = Math.sign(depth(route) - depth(before.current) || order(route) - order(before.current));
    before.current = route;
  }
  const section = route.split('/')[0];

  return (
    <MotionConfig reducedMotion={settings.saver ? 'always' : 'user'}>
      {/* Armazón de app nativa: solo se desplaza el contenido */}
      <div id="app-frame" style={{ '--section': ACCENTS[sectionOf(route)] } as CSSProperties}>
        <Threads />
        {/* La luz de la pantalla en la que estás */}
        <div aria-hidden className="ambient pointer-events-none absolute inset-0 -z-10" />
        {/* Al cambiar de idioma se vuelve a montar todo con los textos nuevos */}
        <div key={settings.lang} className="contents">
          <ClubProvider>
          <TelemetryProvider>
            <Navigation route={route} go={go} compact={compact} onSearch={openSearch} onKit={() => setKit({})} onSettings={() => setSettingsOpen(true)} />
            {/* El selector de liga, fijo arriba. La porra no tiene "Todas" */}
            {(section === 'liga' || section === 'porra') && (
              <div className={`grid min-w-0 shrink-0 border-b border-white/[0.06] bg-night/50 transition-[grid-template-rows,opacity] ${compact ? 'invisible grid-rows-[0fr] opacity-0 lg:visible lg:grid-rows-[1fr] lg:opacity-100' : 'grid-rows-[1fr]'}`}>
                <div className="min-h-0 min-w-0 overflow-hidden">
                  <LeagueCarousel
                    key={section}
                    value={section === 'porra' && (mode === 'todo' || mode === 'leyendas') ? 'esp.1' : mode}
                    onChange={setMode}
                    modes={section !== 'porra'}
                    allLabel={t('Todas')}
                  />
                </div>
              </div>
            )}
            <div aria-hidden className="pointer-events-none relative z-30 h-0 lg:hidden">
              <div className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-night to-transparent" />
            </div>
            <motion.main layoutScroll ref={scroller} onScroll={onScroll} className="no-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
              <div className={`mx-auto w-full px-4 pb-[calc(env(safe-area-inset-bottom)+6.5rem)] pt-4 pc:px-8 pc:pt-7 lg:pb-8 ${widthOf(route)}`}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={route}
                    initial={{ opacity: 0, x: slide.current * 56, y: slide.current ? 0 : 12 }}
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    exit={{ opacity: 0, x: slide.current * -28, transition: { duration: 0.12 } }}
                    transition={spring}
                  >
                    {/* La pantalla con la que se abre la app no hereda el «sin animación de entrada» del cambio de pantalla:
                        si no, nada de lo que aparece después en ella (sobres, salidas a escena…) se animaría */}
                    <PresenceContext.Provider value={null}>
                      <Suspense fallback={<SkeletonCard />}>
                        <Screen go={go} openSettings={() => setSettingsOpen(true)} />
                      </Suspense>
                    </PresenceContext.Provider>
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.main>
          </TelemetryProvider>
          {search.asked && (
            <Suspense fallback={null}>
              <Search
                open={search.open}
                onClose={() => setSearch({ asked: true, open: false })}
                go={go}
              />
            </Suspense>
          )}
          <KitsSheet open={!!kit} onClose={() => setKit(undefined)} initial={kit} />
          <Alerts />
          </ClubProvider>
        </div>
        <Welcome key={`entrada-${settings.lang}`} />
        <DailyStreak key={`racha-${settings.lang}`} route={route} go={go} />
        <Toasts />
        <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </div>
    </MotionConfig>
  );
}
