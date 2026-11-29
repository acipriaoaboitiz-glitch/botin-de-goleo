/* Los avisos que han saltado (goles, porra a punto de cerrar), para la campana. */
import { toast, type Toast } from './fx';
import { readStored, useStored, writeStored } from './storage';

export interface Notice {
  title: string;
  text: string;
  tone: Toast['tone'];
  at: number;
}

const NONE: Notice[] = [];

/** Enseña el aviso y lo guarda. */
export function notify(title: string, text: string, tone: Toast['tone'] = 'volt') {
  toast(title, text, tone);
  writeStored('avisos', [{ title, text, tone, at: Date.now() }, ...readStored('avisos', NONE)].slice(0, 30));
}

export function useNotices() {
  const [notices] = useStored('avisos', NONE);
  const [seen, setSeen] = useStored('avisos-vistos', 0);
  return {
    notices,
    unread: notices.filter((n) => n.at > seen).length,
    markSeen: () => setSeen(Date.now()),
  };
}
