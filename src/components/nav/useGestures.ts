/* Los dos atajos para cambiar de pantalla sin tocar el menú: el dedo de lado en el móvil y las
   teclas Q y E en el ordenador. */
import { useEffect, useRef, type RefObject } from 'react';
import { bumper, neighbour, swipeStep, type Section } from '../../logic/navigation';
import { navFeedback } from './parts';

const TYPING = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
const dialogOpen = () => !!document.querySelector('[role="dialog"]');

/** Lo que ya usa el dedo de lado: lo que se desplaza en horizontal, lo que se arrastra y lo que se escribe */
function taken(from: Element | null, limit: Element): boolean {
  if (from?.closest(`${TYPING}, canvas, input[type="range"], [data-no-swipe]`)) return true;
  for (let el = from; el && el !== limit; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (style.touchAction === 'none' || style.touchAction.startsWith('pan-')) return true;
    if (el.scrollWidth > el.clientWidth + 4 && (style.overflowX === 'auto' || style.overflowX === 'scroll')) return true;
  }
  return false;
}

export function useSwipe(ref: RefObject<HTMLElement | null>, route: string, go: (r: Section) => void) {
  const now = useRef({ route, go });
  now.current = { route, go };
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    let start: { x: number; y: number; at: number } | undefined;
    const onStart = (e: TouchEvent) => {
      const finger = e.touches[0];
      start = e.touches.length === 1 && !dialogOpen() && !taken(e.target as Element, box)
        ? { x: finger.clientX, y: finger.clientY, at: e.timeStamp }
        : undefined;
    };
    const onEnd = (e: TouchEvent) => {
      const from = start;
      start = undefined;
      // Si mientras tanto se ha abierto algo (una carta cogida, una ficha), el gesto era para eso
      if (!from || dialogOpen()) return;
      const finger = e.changedTouches[0];
      const step = swipeStep({ dx: finger.clientX - from.x, dy: finger.clientY - from.y, ms: e.timeStamp - from.at, startX: from.x, width: window.innerWidth });
      const next = step && neighbour(now.current.route, step);
      if (!next) return;
      navFeedback();
      now.current.go(next);
    };
    const cancel = () => (start = undefined);
    box.addEventListener('touchstart', onStart, { passive: true });
    box.addEventListener('touchend', onEnd, { passive: true });
    box.addEventListener('touchcancel', cancel, { passive: true });
    return () => {
      box.removeEventListener('touchstart', onStart);
      box.removeEventListener('touchend', onEnd);
      box.removeEventListener('touchcancel', cancel);
    };
  }, [ref]);
}

export function useBumpers(step: (dir: -1 | 1) => boolean) {
  const run = useRef(step);
  run.current = step;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = bumper(e);
      if (!dir || e.defaultPrevented || (e.target as Element).closest?.(TYPING) || dialogOpen()) return;
      if (run.current(dir)) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
