/*
 * Escribir con el teclado del propio móvil u ordenador, sin dibujar ninguno en el juego: un campo
 * invisible que traduce lo tecleado a letras, borrados y «enviar».
 */
import type { FormEvent, Ref } from 'react';

export function TypeInput({ label, onKey, onFocusChange, className = '', ref }: {
  label: string;
  /** Una letra sin acentos, un espacio, «Backspace» o «Enter» */
  onKey: (key: string) => void;
  onFocusChange?: (focused: boolean) => void;
  className?: string;
  ref?: Ref<HTMLInputElement>;
}) {
  const typed = (e: FormEvent<HTMLInputElement>) => {
    const event = e.nativeEvent as InputEvent;
    const field = e.currentTarget;
    if (event.inputType?.startsWith('delete')) onKey('Backspace');
    else {
      // Los teclados que van componiendo la palabra mandan todo: la nueva es la última letra
      const last = (event.data ?? field.value.slice(1)).slice(-1);
      if (last) onKey(last.normalize('NFD').replace(/[̀-ͯ]/g, ''));
    }
    // El campo vuelve a su espacio de reserva, para que siempre haya algo que borrar
    field.value = ' ';
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onKey('Enter');
      }}
      className={className}
    >
      <input
        ref={ref}
        type="text"
        defaultValue=" "
        aria-label={label}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        enterKeyHint="send"
        onInput={typed}
        onFocus={(e) => {
          e.currentTarget.setSelectionRange(1, 1);
          onFocusChange?.(true);
        }}
        onBlur={() => onFocusChange?.(false)}
        // Con letra de 16 px el móvil no amplía la página al escribir
        className="size-full cursor-pointer text-base opacity-0"
      />
    </form>
  );
}
