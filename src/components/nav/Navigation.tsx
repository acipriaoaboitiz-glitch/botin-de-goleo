/* Toda la forma de moverse por la app. En el ordenador, la consola de arriba (con Q y E); en el
   móvil, el escudo flotante con su abanico, y la cabecera solo en Directo y en el Menú. Encima de
   todo, la pizarra de acceso rápido. */
import { useEffect, useState } from 'react';
import type { Route } from '../../App';
import { neighbour, sectionOf, type Section } from '../../logic/navigation';
import { InstallSheet } from '../InstallCard';
import { ConsoleDeck } from './ConsoleDeck';
import { MobileHeader } from './MobileHeader';
import { LanguageSheet, navFeedback, NoticesSheet } from './parts';
import { TacticalBoard } from './TacticalBoard';
import { ThumbArc } from './ThumbArc';
import { useBumpers } from './useGestures';

type Panel = 'fan' | 'board' | 'notices' | 'language' | 'install';

export function Navigation({ route, go, compact, onSearch, onKit, onSettings }: {
  route: Route;
  go: (r: Route) => void;
  compact: boolean;
  onSearch: () => void;
  onKit: () => void;
  onSettings: () => void;
}) {
  const [panel, setPanel] = useState<Panel>();
  const section = sectionOf(route);
  const headed = section === 'liga' || section === 'club';
  const close = () => setPanel(undefined);
  // Al cambiar de pantalla (también con el botón «atrás») no se queda nada abierto
  useEffect(close, [route]);

  const select = (r: Route) => {
    close();
    go(r);
  };
  /** Cierra lo del menú antes de abrir una ventana de fuera */
  const leaving = (action: () => void) => () => {
    close();
    action();
  };
  const step = (dir: -1 | 1) => {
    const next: Section | undefined = neighbour(route, dir);
    if (next) select(next);
    return !!next;
  };
  useBumpers((dir) => {
    if (!neighbour(route, dir)) return false;
    navFeedback();
    return step(dir);
  });

  const open = (p: Panel) => () => setPanel(p);

  return (
    <>
      <ConsoleDeck route={route} onSelect={select} onStep={step} onProfile={() => select('club')} onAlerts={open('notices')} onBoard={open('board')} />
      {headed ? (
        <MobileHeader compact={compact} onHome={() => select('liga')} onProfile={() => select('club')} onAlerts={open('notices')} />
      ) : (
        // Donde se juega no hay cabecera: solo queda el hueco de la muesca
        <div aria-hidden className="h-[env(safe-area-inset-top)] shrink-0 bg-night lg:hidden" />
      )}
      <ThumbArc
        route={route}
        open={panel === 'fan'}
        onOpen={open('fan')}
        onClose={close}
        onSelect={select}
        onProfile={() => select('club')}
        onAlerts={open('notices')}
        onBoard={open('board')}
        onSearch={leaving(onSearch)}
        onKit={leaving(onKit)}
        onSettings={leaving(onSettings)}
        onInstall={open('install')}
      />
      <TacticalBoard
        open={panel === 'board'}
        route={route}
        onClose={close}
        onSelect={select}
        onSearch={leaving(onSearch)}
        onKit={leaving(onKit)}
        onSettings={leaving(onSettings)}
        onLanguage={open('language')}
        onInstall={open('install')}
      />
      <NoticesSheet open={panel === 'notices'} onClose={close} />
      <LanguageSheet open={panel === 'language'} onClose={close} />
      <InstallSheet open={panel === 'install'} onClose={close} />
    </>
  );
}
