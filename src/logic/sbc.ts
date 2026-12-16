/*
 * Los SBC (retos de plantilla): entregas cartas que cumplen unos requisitos y ganas un sobre.
 * Las cartas se gastan: primero las repetidas. El servidor (botin_sbc) apunta cuántas veces se hace cada uno al día.
 */
import { m } from '../i18n';

export interface SbcCard {
  id: string;
  rating: number;
  /** La liga (o 'leyendas') y el país, para los requisitos de «misma liga» y «mismo país» */
  league: string;
  nation?: string;
  /** Leyenda o ídolo */
  special: boolean;
}

export interface Sbc {
  id: string;
  name: string;
  /** Cuántas cartas se entregan */
  size: number;
  /** La media mínima de la plantilla */
  avg?: number;
  /** Al menos tantas cartas de una misma liga o de un mismo país */
  sameLeague?: number;
  sameNation?: number;
  /** Al menos tantas leyendas o ídolos */
  specials?: number;
  /** El sobre que se gana (va a Mis sobres) */
  reward: 'silver' | 'gold' | 'elite' | 'stars';
  /** Las veces que se puede hacer al día (lo mismo que dice el servidor) */
  perDay: number;
  color: string;
}

export const SBCS: Sbc[] = [
  { id: 'intercambio', name: m('Intercambio rápido'), size: 5, reward: 'silver', perDay: 3, color: '#cbd5e1' },
  { id: 'plata', name: m('Mejora de plata'), size: 11, avg: 74, reward: 'gold', perDay: 2, color: '#f2b630' },
  { id: 'liga', name: m('Liga unida'), size: 11, avg: 77, sameLeague: 6, reward: 'gold', perDay: 1, color: '#34d058' },
  { id: 'nacion', name: m('Orgullo nacional'), size: 11, avg: 79, sameNation: 5, reward: 'elite', perDay: 1, color: '#3b9cff' },
  { id: 'oro', name: m('Desafío de oro'), size: 11, avg: 82, reward: 'elite', perDay: 1, color: '#ffb02e' },
  { id: 'estrellas', name: m('Noche de estrellas'), size: 11, avg: 85, specials: 1, reward: 'stars', perDay: 1, color: '#c06bff' },
];

/** La media de la plantilla, como en el FUT: redondeada hacia abajo */
export const squadAvg = (cards: SbcCard[]) => (cards.length ? Math.floor(cards.reduce((t, c) => t + c.rating, 0) / cards.length) : 0);

const most = (values: (string | undefined)[]) => {
  const count = new Map<string, number>();
  for (const v of values) if (v) count.set(v, (count.get(v) ?? 0) + 1);
  return Math.max(0, ...count.values());
};

/** Cada requisito y si se cumple */
export function checks(sbc: Sbc, cards: SbcCard[]): { label: string; value: string; ok: boolean }[] {
  const list: { label: string; value: string; ok: boolean }[] = [{ label: m('Cartas'), value: `${cards.length}/${sbc.size}`, ok: cards.length === sbc.size }];
  if (sbc.avg) list.push({ label: m('Media mínima'), value: `${squadAvg(cards)}/${sbc.avg}`, ok: cards.length === sbc.size && squadAvg(cards) >= sbc.avg });
  if (sbc.sameLeague) list.push({ label: m('Misma liga'), value: `${most(cards.map((c) => (c.special ? undefined : c.league)))}/${sbc.sameLeague}`, ok: most(cards.map((c) => (c.special ? undefined : c.league))) >= sbc.sameLeague });
  if (sbc.sameNation) list.push({ label: m('Mismo país'), value: `${most(cards.map((c) => c.nation))}/${sbc.sameNation}`, ok: most(cards.map((c) => c.nation)) >= sbc.sameNation });
  if (sbc.specials) list.push({ label: m('Leyendas o ídolos'), value: `${cards.filter((c) => c.special).length}/${sbc.specials}`, ok: cards.filter((c) => c.special).length >= sbc.specials });
  return list;
}

export const completes = (sbc: Sbc, cards: SbcCard[]) => checks(sbc, cards).every((c) => c.ok);

/** Lo que «cuesta» gastar una carta: las repetidas casi nada; las de la colección, su media y algo más */
const cost = (c: SbcCard, spare: Set<string>) => c.rating + (spare.has(c.id) ? 0 : 6) + (c.special ? 40 : 0);

/** Las más baratas que llegan a la media: la ventana de cartas seguidas (por media) más baja que la alcanza */
function cheapest(pool: SbcCard[], fixed: SbcCard[], size: number, avg: number, spare: Set<string>): SbcCard[] | undefined {
  const need = size - fixed.length;
  if (need < 0) return undefined;
  const sorted = [...pool].sort((a, b) => a.rating - b.rating || cost(a, spare) - cost(b, spare));
  for (let i = 0; i + need <= sorted.length; i++) {
    const pick = [...fixed, ...sorted.slice(i, i + need)];
    if (squadAvg(pick) >= avg) return pick;
  }
  return undefined;
}

/**
 * Rellena la plantilla con lo que menos duela: repetidas primero y las de menos media que cumplan.
 * `spare` son las repetidas; `keep`, las que no se tocan (tu equipo) salvo que estén repetidas.
 */
export function autofill(sbc: Sbc, cards: SbcCard[], spare: Set<string>, keep: Set<string> = new Set()): SbcCard[] | undefined {
  const pool = cards.filter((c) => spare.has(c.id) || !keep.has(c.id));
  const avg = sbc.avg ?? 0;
  const tries: SbcCard[][] = [];
  const special = sbc.specials ? pool.filter((c) => c.special).sort((a, b) => cost(a, spare) - cost(b, spare)).slice(0, sbc.specials) : [];
  if (sbc.specials && special.length < sbc.specials) return undefined;
  const rest = pool.filter((c) => !special.includes(c));
  // Si hace falta un grupo (liga o país), se prueba con cada uno: sus más baratas y el resto, lo que falte
  const key = sbc.sameLeague ? (c: SbcCard) => (c.special ? undefined : c.league) : sbc.sameNation ? (c: SbcCard) => c.nation : undefined;
  const need = sbc.sameLeague ?? sbc.sameNation ?? 0;
  if (key) {
    const groups = new Map<string, SbcCard[]>();
    for (const c of rest) {
      const k = key(c);
      if (k) groups.set(k, [...(groups.get(k) ?? []), c]);
    }
    for (const group of groups.values()) {
      if (group.length < need) continue;
      const base = [...group].sort((a, b) => cost(a, spare) - cost(b, spare)).slice(0, need);
      const pick = cheapest(rest.filter((c) => !base.includes(c)), [...special, ...base], sbc.size, avg, spare);
      if (pick) tries.push(pick);
    }
  } else {
    const pick = cheapest(rest, special, sbc.size, avg, spare);
    if (pick) tries.push(pick);
  }
  const valid = tries.filter((p) => completes(sbc, p));
  if (!valid.length) return undefined;
  const total = (p: SbcCard[]) => p.reduce((t, c) => t + cost(c, spare), 0);
  return valid.sort((a, b) => total(a) - total(b))[0];
}
