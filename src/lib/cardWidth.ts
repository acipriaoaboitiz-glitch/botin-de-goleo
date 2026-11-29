import { useSyncExternalStore } from 'react';

const subscribe = (l: () => void) => {
  addEventListener('resize', l);
  return () => removeEventListener('resize', l);
};

/** Ancho de carta para que quepan `columns` iguales en el móvil (la app mide como mucho 430). */
export function useCardWidth(columns: number, max: number, gap = 12): number {
  // 32 son los márgenes de la pantalla
  return useSyncExternalStore(subscribe, () => Math.min(max, Math.floor((Math.min(innerWidth, 430) - 32 - gap * (columns - 1)) / columns)));
}
