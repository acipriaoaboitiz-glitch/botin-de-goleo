/* Respuesta física y celebraciones: vibración, confeti, avisos y luces. */
import { useEffect, useSyncExternalStore } from 'react';
import { play, unlockAudio, type Sound } from './audio';
import { getSettings } from './settings';

export const canVibrate = () => typeof navigator !== 'undefined' && 'vibrate' in navigator;

export function vibrate(pattern: number | number[]) {
  if (canVibrate() && getSettings().haptics) navigator.vibrate(pattern);
}

export const quiet = () => getSettings().saver || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lluvia de confeti con la API de animaciones; se limpia sola. */
export function confetti(colors = ['#00f58c', '#f5b73b', '#f8fafc', '#38bdf8']) {
  if (quiet()) return;
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:90;overflow:hidden';
  document.body.append(layer);
  for (let i = 0; i < 70; i++) {
    const piece = document.createElement('span');
    const size = 6 + Math.random() * 6;
    piece.style.cssText = `position:absolute;left:50%;top:38%;width:${size}px;height:${size * 0.5}px;border-radius:1px;background:${colors[i % colors.length]}`;
    layer.append(piece);
    const x = (Math.random() - 0.5) * window.innerWidth;
    const y = window.innerHeight * (0.3 + Math.random() * 0.5);
    piece.animate(
      [
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${x * 0.6}px,${-120 - Math.random() * 160}px) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${x}px,${y}px) rotate(${Math.random() * 900}deg)`, opacity: 0 },
      ],
      { duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' },
    );
  }
  setTimeout(() => layer.remove(), 2200);
}

/** La pantalla del juego se sacude al fallar y da un pequeño salto al acertar. */
function bump(sound: Sound) {
  if (quiet()) return;
  const stage = document.querySelector('main > div');
  if (!stage) return;
  if (sound === 'wrong') {
    stage.animate([{ translate: '0' }, { translate: '-11px' }, { translate: '10px' }, { translate: '-6px' }, { translate: '4px' }, { translate: '0' }], { duration: 360, easing: 'ease-out' });
  } else if (sound === 'correct' || sound === 'goal' || sound === 'pick') {
    stage.animate([{ scale: '1' }, { scale: '1.018' }, { scale: '1' }], { duration: 280, easing: 'ease-out' });
  }
}

/** Un fallo: sonido, vibración y sacudida. */
export function fail() {
  play('wrong');
  vibrate([60, 40, 60]);
  bump('wrong');
}

/** Sonido, vibración y, si toca, confeti. */
export function celebrate(sound: Sound = 'correct', big = false) {
  play(sound);
  bump(sound);
  vibrate(big ? [30, 50, 30, 50, 60] : [25, 40, 25]);
  if (big) confetti();
}

/** Cada botón suena y vibra al tocarlo, sin tener que cablearlos uno a uno. Los del menú (`data-nav`), con su propio clic. */
export function useTapFeedback() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      unlockAudio();
      const button = (e.target as HTMLElement).closest?.('button, [role="switch"]');
      if (!button || (button as HTMLButtonElement).disabled) return;
      const menu = !!button.closest('[data-nav]');
      vibrate(menu ? 12 : 10);
      // El primer toque aún está despertando el audio
      requestAnimationFrame(() => play(menu ? 'nav' : 'tap'));
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);
}

/* ---------------------------------------------------------------- Avisos dentro de la app */

export interface Toast {
  id: number;
  title: string;
  text: string;
  tone: 'volt' | 'gold';
}

/** Lo que dura un aviso en pantalla: lo justo para leerlo. Los de goles y porra quedan en la campana */
export const TOAST_MS = 3000;

let toasts: Toast[] = [];
let next = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(title: string, text: string, tone: Toast['tone'] = 'volt') {
  const id = next++;
  toasts = [...toasts.slice(-2), { id, title, text, tone }];
  emit();
  setTimeout(() => dismiss(id), TOAST_MS);
}

export function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

export const useToasts = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => toasts,
  );

/* ---------------------------------------------------------------- Luces del estadio */

/** Tiñe los focos del fondo con el color del club o la liga que se está viendo. */
export function useStadiumTint(color: string | undefined) {
  useEffect(() => {
    if (!color) return;
    const root = document.documentElement.style;
    root.setProperty('--tint', color);
    return () => {
      root.removeProperty('--tint');
    };
  }, [color]);
}
