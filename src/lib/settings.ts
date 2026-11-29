/* Ajustes del dispositivo: sonido, vibración, avisos, ahorro e idioma. */
import { useStored, readStored } from './storage';

export type Lang = 'es' | 'en' | 'eu' | 'fr' | 'de' | 'it';

export interface Settings {
  muted: boolean;
  /** De 0 a 100 */
  volume: number;
  sfx: number;
  music: number;
  haptics: boolean;
  closeAlerts: boolean;
  goalAlerts: boolean;
  saver: boolean;
  lang: Lang;
}

/** La música empieza apagada: nadie quiere que la app suene sola. */
export const DEFAULTS: Settings = {
  muted: false, volume: 80, sfx: 70, music: 0,
  haptics: true, closeAlerts: true, goalAlerts: true, saver: false, lang: 'es',
};

const KEY = 'settings';
const NONE: Partial<Settings> = {};

export const getSettings = (): Settings => ({ ...DEFAULTS, ...readStored<Partial<Settings>>(KEY, NONE) });

export function useSettings() {
  const [saved, save] = useStored<Partial<Settings>>(KEY, NONE);
  const settings: Settings = { ...DEFAULTS, ...saved };
  const set = (change: Partial<Settings>) => save((prev) => ({ ...prev, ...change }));
  return [settings, set] as const;
}
