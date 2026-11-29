/*
 * Idiomas. La clave de cada texto es el propio texto en español: si falta una
 * traducción se ve en español, nunca una clave rara. Al cambiar de idioma la app
 * se vuelve a montar entera (ver App), así que `t` es una función corriente.
 */
import { createElement, Fragment, type ReactNode } from 'react';
import { getSettings, type Lang } from '../lib/settings';
import { WORDS } from './words';

export const LANGS: { id: Lang; label: string; flag: string; locale: string }[] = [
  { id: 'es', label: 'Español', flag: 'España', locale: 'es-ES' },
  { id: 'en', label: 'English', flag: 'Inglaterra', locale: 'en-GB' },
  { id: 'eu', label: 'Euskara', flag: 'País Vasco', locale: 'eu-ES' },
  { id: 'fr', label: 'Français', flag: 'Francia', locale: 'fr-FR' },
  { id: 'de', label: 'Deutsch', flag: 'Alemania', locale: 'de-DE' },
  { id: 'it', label: 'Italiano', flag: 'Italia', locale: 'it-IT' },
];

/** Orden de las traducciones en `words.ts`. */
const COLUMN: Record<Exclude<Lang, 'es'>, number> = { en: 0, eu: 1, fr: 2, de: 3, it: 4 };

export const currentLang = (): Lang => getSettings().lang;
/** Formato de números y horas. Algunos navegadores no traen el euskera: entonces, como en España. */
export const locale = () => {
  const wanted = LANGS.find((l) => l.id === currentLang())!.locale;
  return Intl.DateTimeFormat.supportedLocalesOf(wanted).length ? wanted : 'es-ES';
};

const EU_DAYS = ['ig.', 'al.', 'ar.', 'az.', 'og.', 'or.', 'lr.'];
const EU_MONTHS = ['urt.', 'ots.', 'mar.', 'api.', 'mai.', 'eka.', 'uzt.', 'abu.', 'ira.', 'urr.', 'aza.', 'abe.'];

/** Día y mes en el idioma elegido; con `weekday`, también el día de la semana. */
export function formatDay(date: Date, weekday = false): string {
  if (currentLang() === 'eu' && !Intl.DateTimeFormat.supportedLocalesOf('eu-ES').length) {
    return `${weekday ? `${EU_DAYS[date.getDay()]} ` : ''}${EU_MONTHS[date.getMonth()]} ${date.getDate()}`;
  }
  return date.toLocaleDateString(locale(), { weekday: weekday ? 'short' : undefined, day: 'numeric', month: weekday ? 'short' : 'long' });
}

export function translate(lang: Lang, text: string, vars?: Record<string, string | number>): string {
  const found = lang === 'es' ? undefined : WORDS[text]?.[COLUMN[lang]];
  const out = found || text;
  return vars ? out.replace(/\{(\w+)\}/g, (all, name) => String(vars[name] ?? all)) : out;
}

export const t = (text: string, vars?: Record<string, string | number>) => translate(currentLang(), text, vars);

/** Frase con huecos que se rellenan con elementos: rich('Cierra en {time}', { time: <b/> }). */
export function rich(text: string, parts: Record<string, ReactNode>): ReactNode {
  return t(text)
    .split(/\{(\w+)\}/g)
    .map((piece, i) => createElement(Fragment, { key: i }, i % 2 ? parts[piece] : piece));
}

/** Marca un texto guardado en una constante: se traduce con `t` al pintarlo. */
export const m = <T extends string>(text: T): T => text;
