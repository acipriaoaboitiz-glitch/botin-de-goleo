import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Gamepad2, House, Radio, Shirt, Trophy, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GlassDock } from './components/GlassDock';
import { spring } from './lib/core';
import { Fantasy } from './screens/Fantasy';
import { Games } from './screens/Games';
import { Home } from './screens/Home';
import { Liga } from './screens/Liga';
import { Porra } from './screens/Porra';
import { Copa } from './screens/games/Copa';
import { Naciones } from './screens/games/Naciones';
import { Siete } from './screens/games/Siete';

export type Route = 'inicio' | 'liga' | 'porra' | 'fantasy' | 'juegos' | 'juegos/siete' | 'juegos/naciones' | 'juegos/copa';

const SCREENS: Record<Route, (props: { go: (r: Route) => void }) => React.ReactNode> = {
  inicio: Home,
  liga: Liga,
  porra: Porra,
  fantasy: Fantasy,
  juegos: Games,
  'juegos/siete': Siete,
  'juegos/naciones': Naciones,
  'juegos/copa': Copa,
};

export const TABS: { id: Route; label: string; icon: LucideIcon }[] = [
  { id: 'inicio', label: 'Inicio', icon: House },
  { id: 'liga', label: 'Directo', icon: Radio },
  { id: 'porra', label: 'Porra', icon: Trophy },
  { id: 'fantasy', label: 'Fantasy', icon: Shirt },
  { id: 'juegos', label: 'Juegos', icon: Gamepad2 },
];

const fromHash = (): Route => {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return hash in SCREENS ? (hash as Route) : 'inicio';
};

export default function App() {
  const [route, setRoute] = useState<Route>(fromHash);

  // La URL manda: así funciona el botón "atrás" del móvil.
  useEffect(() => {
    const onHash = () => {
      setRoute(fromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (r: Route) => {
    window.location.hash = `/${r}`;
  };
  const Screen = SCREENS[route];

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto w-full max-w-5xl px-4 pb-32 pt-[calc(env(safe-area-inset-top)+1.25rem)]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
            transition={spring}
          >
            <Screen go={go} />
          </motion.div>
        </AnimatePresence>
      </main>
      <GlassDock active={route.split('/')[0] as Route} onSelect={go} />
    </MotionConfig>
  );
}
