/*
 * Arrastrar cartas para cambiarlas de sitio, además de tocarlas. Con ratón basta con moverlo; con el
 * dedo se arranca moviendo hacia donde la lista no se desplaza (de lado en el campo, arriba o abajo en
 * el banquillo) o dejándolo quieto un momento. Los destinos se marcan con `data-drop`.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { vibrate } from './fx';

export interface Drag {
  from: string;
  /** Dónde está el dedo y lo ancha que era la carta */
  x: number;
  y: number;
  width: number;
  /** El hueco sobre el que está ahora */
  over?: string;
}

/** Lo que se aguanta el dedo quieto para arrancar, y cuánto puede temblar */
const HOLD_MS = 170;
const SLACK = 7;
/** A esta distancia del borde, la lista se desplaza sola */
const EDGE = 90;

/** El destino bajo el dedo: el que lo contiene o, entre varios, el de centro más cercano */
export function dropAt(x: number, y: number, from: string): string | undefined {
  let best: { key: string; gap: number } | undefined;
  for (const el of document.querySelectorAll<HTMLElement>('[data-drop]')) {
    const r = el.getBoundingClientRect();
    if (el.dataset.drop === from || x < r.left - 4 || x > r.right + 4 || y < r.top - 4 || y > r.bottom + 4) continue;
    const gap = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2);
    if (!best || gap < best.gap) best = { key: el.dataset.drop!, gap };
  }
  return best?.key;
}

const scroller = (el: Element | null, axis: 'x' | 'y'): HTMLElement | undefined => {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    const flow = axis === 'y' ? style.overflowY : style.overflowX;
    const room = axis === 'y' ? node.scrollHeight > node.clientHeight : node.scrollWidth > node.clientWidth;
    if (room && /auto|scroll/.test(flow)) return node;
  }
  return undefined;
};

export function useCardDrag(onDrop: (from: string, to: string) => void) {
  const [drag, setDrag] = useState<Drag>();
  const drop = useRef(onDrop);
  drop.current = onDrop;
  const active = useRef(false);
  const stop = useRef<() => void>(undefined);

  useEffect(() => {
    // Con la carta en la mano, el dedo no desplaza la página. Se escucha desde el principio: iOS no admite hacerlo a medio gesto
    const hold = (e: TouchEvent) => {
      if (active.current && e.cancelable) e.preventDefault();
    };
    window.addEventListener('touchmove', hold, { passive: false });
    return () => {
      window.removeEventListener('touchmove', hold);
      stop.current?.();
    };
  }, []);

  /** `scroll`: hacia dónde se desplaza lo que hay debajo de la carta */
  const grab = (from: string, scroll: 'x' | 'y') => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !e.isPrimary) return;
    stop.current?.();
    const el = e.currentTarget;
    const id = e.pointerId;
    const touch = e.pointerType === 'touch';
    const start = { x: e.clientX, y: e.clientY };
    const width = el.getBoundingClientRect().width;
    const list = scroller(el, 'y');
    let at = start;
    let moved = false;
    let frame = 0;

    const show = () => setDrag({ from, x: at.x, y: at.y, width, over: dropAt(at.x, at.y, from) });

    /** Cerca de un borde, se desplaza la página o la fila que haya debajo */
    const roll = () => {
      let rolled = false;
      if (list) {
        const r = list.getBoundingClientRect();
        const step = at.y > r.bottom - EDGE ? 9 : at.y < r.top + EDGE ? -9 : 0;
        const before = list.scrollTop;
        if (step && moved) list.scrollTop += step;
        rolled = before !== list.scrollTop;
      }
      for (const row of document.querySelectorAll<HTMLElement>('[data-row]')) {
        const r = row.getBoundingClientRect();
        if (at.y < r.top || at.y > r.bottom || !moved) continue;
        const step = at.x > r.right - 36 ? 7 : at.x < r.left + 36 ? -7 : 0;
        const before = row.scrollLeft;
        if (step) row.scrollLeft += step;
        rolled ||= before !== row.scrollLeft;
      }
      if (rolled) show();
      frame = requestAnimationFrame(roll);
    };

    const lift = () => {
      if (active.current) return;
      active.current = true;
      vibrate(15);
      show();
      frame = requestAnimationFrame(roll);
    };
    const timer = touch ? setTimeout(lift, HOLD_MS) : undefined;

    const end = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      active.current = false;
      stop.current = undefined;
      setDrag(undefined);
    };

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      at = { x: ev.clientX, y: ev.clientY };
      const dx = Math.abs(at.x - start.x);
      const dy = Math.abs(at.y - start.y);
      if (Math.hypot(dx, dy) > SLACK) moved = true;
      if (!active.current) {
        if (!moved) return;
        // El dedo que se va por donde se desplaza la lista está desplazando, no arrastrando
        if (touch && (scroll === 'y' ? dy >= dx : dx >= dy)) return end();
        lift();
      } else show();
    };

    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      const carried = active.current && moved;
      const to = carried ? dropAt(ev.clientX, ev.clientY, from) : undefined;
      end();
      if (!carried) return;
      // Soltar una carta no es tocarla
      const swallow = (click: Event) => {
        click.stopPropagation();
        click.preventDefault();
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 60);
      if (to) drop.current(from, to);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    stop.current = end;
  };

  return { drag, grab };
}
