import { useEffect, useRef } from 'react';

/** Una ventana del menú: al abrirse coge el foco, Escape la cierra y al salir lo devuelve. */
export function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    // Si hay otra ventana encima (los avisos, el idioma), el Escape es para ella
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && document.querySelectorAll('[role="dialog"]').length < 2 && close.current();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [open]);
  return ref;
}
