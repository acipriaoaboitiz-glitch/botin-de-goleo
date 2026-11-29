import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Gamepad2, Radio, Shirt, Trophy, type LucideIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react';
import { Alerts, Toasts } from './components/Alerts';
import { GlassDock } from './components/GlassDock';
import { SettingsSheet } from './components/SettingsSheet';
import { TopBar } from './components/TopBar';
import { SkeletonCard } from './components/ui';
import { spring } from './lib/core';
import { useTapFeedback } from './lib/fx';
import { useSettings } from './lib/settings';
import { Fantasy } from './screens/Fantasy';
import { Games } from './screens/Games';
import { Liga } from './screens/Liga';
import { Porra } from './screens/Porra';
import { m } from './i18n';

export type Route =
  | 'liga' | 'porra' | 'fantasy' | 'juegos'
  | 'juegos/misterio' | 'juegos/mayor-menor' | 'juegos/grid' | 'juegos/penaltis' | 'juegos/falta' | 'juegos/once'
  | 'juegos/siete' | 'juegos/naciones';

export interface ScreenProps {
  go: (r: Route) => void;
}

/** Cada juego se descarga al abrirlo. */
const game = <K extends string>(load: () => Promise<Record<K, ComponentType<ScreenProps>>>, name: K) =>
  lazy(async () => ({ default: (await load())[name] }));

const SCREENS: Record<Route, ComponentType<ScreenProps>> = {
  liga: Liga,
  porra: Porra,
  fantasy: Fantasy,
  juegos: Games,
  'juegos/misterio': game(() => import('./screens/games/Misterio'), 'Misterio'),
  'juegos/mayor-menor': game(() => import('./screens/games/MayorMenor'), 'MayorMenor'),
  'juegos/grid': game(() => import('./screens/games/Grid'), 'Grid'),
  'juegos/penaltis': game(() => import('./screens/games/Penaltis'), 'Penaltis'),
  'juegos/falta': game(() => import('./screens/games/Falta'), 'Falta'),
  'juegos/once': game(() => import('./screens/games/Once'), 'Once'),
  'juegos/siete': game(() => import('./screens/games/Siete'), 'Siete'),
  'juegos/naciones': game(() => import('./screens/games/Naciones'), 'Naciones'),
};

export const TABS: { id: Route; label: string; icon: LucideIcon }[] = [
  { id: 'liga', label: m('Directo'), icon: Radio },
  { id: 'porra', label: m('La Porra'), icon: Trophy },
  { id: 'fantasy', label: m('Fantasy'), icon: Shirt },
  { id: 'juegos', label: m('Minijuegos'), icon: Gamepad2 },
];

const fromHash = (): Route => {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return hash in SCREENS ? (hash as Route) : 'liga';
};

export default function App() {
  const [route, setRoute] = useState<Route>(fromHash);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings] = useSettings();
  const scroller = useRef<HTMLElement>(null);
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

  return (
    <MotionConfig reducedMotion={settings.saver ? 'always' : 'user'}>
      {/* Armazón de app nativa: solo se desplaza el contenido */}
      <div className="flex h-dvh w-full flex-col overflow-hidden">
        {/* Al cambiar de idioma se vuelve a montar todo con los textos nuevos */}
        <div key={settings.lang} className="contents">
          <TopBar onHome={() => go('liga')} onCoins={() => go('juegos')} onSettings={() => setSettingsOpen(true)} />
          <motion.main layoutScroll ref={scroller} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
            <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-4">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={route}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
                  transition={spring}
                >
                  <Suspense fallback={<SkeletonCard />}>
                    <Screen go={go} />
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.main>
          <GlassDock active={route.split('/')[0] as Route} onSelect={go} />
          <Alerts />
        </div>
      </div>
      <Toasts />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </MotionConfig>
  );
}
