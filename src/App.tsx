import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Gamepad2, LayoutGrid, Radio, Shirt, Trophy, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { Alerts, Toasts } from './components/Alerts';
import { GlassDock } from './components/GlassDock';
import { LeagueCarousel } from './components/LeagueCarousel';
import { SettingsSheet } from './components/SettingsSheet';
import { TopBar } from './components/TopBar';
import { SkeletonCard } from './components/ui';
import { useMode } from './lib/arcade';
import { spring } from './lib/core';
import { useTapFeedback } from './lib/fx';
import { useSettings } from './lib/settings';
import { Club } from './screens/Club';
import { Fantasy } from './screens/Fantasy';
import { Games } from './screens/Games';
import { Liga } from './screens/Liga';
import { Porra } from './screens/Porra';
import { m, t } from './i18n';

export type Route =
  | 'liga' | 'porra' | 'fantasy' | 'juegos' | 'club'
  | 'juegos/misterio' | 'juegos/mayor-menor' | 'juegos/grid' | 'juegos/penaltis' | 'juegos/falta' | 'juegos/once'
  | 'juegos/siete' | 'juegos/naciones'
  | 'juegos/apellido' | 'juegos/impostor' | 'juegos/conexiones' | 'juegos/top10'
  | 'juegos/carrera' | 'juegos/trayectoria' | 'juegos/bingo'
  | 'juegos/contrarreloj' | 'juegos/quesito' | 'juegos/piramide';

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
};

export const TABS: { id: Route; label: string; icon: LucideIcon }[] = [
  { id: 'liga', label: m('Directo'), icon: Radio },
  { id: 'porra', label: m('La Porra'), icon: Trophy },
  { id: 'fantasy', label: m('Fantasy'), icon: Shirt },
  { id: 'juegos', label: m('Minijuegos'), icon: Gamepad2 },
  { id: 'club', label: m('Menú'), icon: LayoutGrid },
];

const fromHash = (): Route => {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return hash in SCREENS ? (hash as Route) : 'liga';
};

/** Cuánto ancho aprovecha cada pantalla en el ordenador. */
const widthOf = (route: Route) =>
  route === 'liga' || route === 'juegos' ? 'pc:max-w-[80rem]'
  : route === 'juegos/siete' || route === 'juegos/naciones' || route === 'juegos/carrera' ? 'pc:max-w-[64rem]'
  : route.startsWith('juegos/') ? 'pc:max-w-[44rem]'
  : 'pc:max-w-[64rem]';

export default function App() {
  const [route, setRoute] = useState<Route>(fromHash);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings] = useSettings();
  const scroller = useRef<HTMLElement>(null);
  const [mode, setMode] = useMode();
  useTapFeedback();

  // La URL manda: así funciona el botón "atrás" del móvil.
  useEffect(() => {
    const onHash = () => {
      setRoute(fromHash());
      scroller.current?.scrollTo(0, 0);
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
  const Screen = SCREENS[route];
  const section = route.split('/')[0];

  return (
    <MotionConfig reducedMotion={settings.saver ? 'always' : 'user'}>
      {/* Armazón de app nativa: solo se desplaza el contenido */}
      <div id="app-frame">
        {/* Al cambiar de idioma se vuelve a montar todo con los textos nuevos */}
        <div key={settings.lang} className="app-shell contents pc:grid">
          <TopBar onProfile={() => go('club')} onSettings={() => setSettingsOpen(true)} />
          {/* El selector de liga, fijo bajo la cabecera. La porra no tiene "Todas" ni "Leyendas" */}
          {(section === 'liga' || section === 'porra') && (
            <div className="app-leagues min-w-0 shrink-0 border-b border-white/[0.06] bg-night/50">
              <LeagueCarousel
                key={section}
                value={section === 'porra' && (mode === 'todo' || mode === 'leyendas') ? 'esp.1' : mode}
                onChange={setMode}
                modes={section !== 'porra'}
                allLabel={t('Todas')}
              />
            </div>
          )}
          <motion.main layoutScroll ref={scroller} className="no-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
            <div className={`mx-auto w-full px-4 pb-8 pt-4 pc:px-8 pc:pt-7 ${widthOf(route)}`}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={route}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
                  transition={spring}
                >
                  <Suspense fallback={<SkeletonCard />}>
                    <Screen go={go} openSettings={() => setSettingsOpen(true)} />
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.main>
          <GlassDock active={route.split('/')[0] as Route} onSelect={go} />
          <Alerts />
        </div>
        <Toasts />
        <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </div>
    </MotionConfig>
  );
}
