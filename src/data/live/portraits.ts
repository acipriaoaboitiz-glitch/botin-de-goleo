/*
 * Retratos y camisetas. La mayoría vienen ya localizados en portraits.json
 * (`npm run retratos`); los que falten se buscan poco a poco y se guardan.
 */
import { useEffect, useSyncExternalStore } from 'react';
import eraFaces from '../era-faces.json';
import clubFaces from '../faces-club.json';
import premier from '../faces-eng.json';
import uefaFaces from '../faces-uefa.json';
import { personId } from '../../logic/promo';
import prime from '../legends-prime.json';
import bundled from '../portraits.json';
import { pickCutout, pickRetired, SPORTSDB, type SportsDbPlayer } from './sportsdb';

const index = bundled as {
  players: Record<string, string>;
  teams: Record<string, { jersey?: string; badge?: string }>;
};

export const teamArt = (team: string) => index.teams[team];

/** Retrato ya localizado de un jugador por su número de ESPN (el del fantasy y los juegos). */
export const faceOf = (espn: string): string | undefined => {
  // Primero las de esta temporada: la de la UEFA y, si no juega en Europa, la de la web de su club
  const own = current(espn);
  if (own) return own;
  const code = (premier as Record<string, number>)[espn];
  return code ? `${PREMIER}/${code}.png` : index.players[`espn:${espn}`];
};
const UEFA = 'https://img.uefa.com/imgml/TP/players/1/2027/324x324';
const uefa = uefaFaces as Record<string, number>;
const club = clubFaces as Record<string, string>;
/**
 * Fotos 2026-27 de la UEFA que solo están en la carpeta de su competición, comprobadas a mano por
 * nombre y fecha de nacimiento: Kramarić y Grifo.
 */
const ELSEWHERE: Record<string, string> = {
  '139520': 'https://img.uefa.com/imgml/TP/players/14/2027/324x324/1906416.jpg',
  '179571': 'https://img.uefa.com/imgml/TP/players/2019/2027/324x324/250066467.jpg',
};
/** La foto 2026-27, si la hay (`npm run retratos-uefa` y `retratos-clubes`). */
const current = (espn: string): string | undefined => (uefa[espn] ? `${UEFA}/${uefa[espn]}.jpg` : club[espn] ?? ELSEWHERE[espn]);
/** Las plantillas de Wikipedia no llevan número de ESPN: se reconocen por la foto que tenían. */
const renewed = new Map(Object.keys({ ...club, ...uefa }).map((espn) => [index.players[`espn:${espn}`], current(espn)!]));
renewed.delete(undefined as unknown as string);
const stored = (id: string) => renewed.get(index.players[id]) ?? index.players[id];
const PREMIER = 'https://resources.premierleague.com/premierleague25/photos/players/110x140';
export type PrimePhoto = (typeof prime)['messi'] & { head?: number };

/** Foto de su mejor época (Wikimedia Commons), para las leyendas que la tienen. */
export const primeOf = (id: string): PrimePhoto | undefined =>
  id.startsWith('leg:') ? (prime as Record<string, PrimePhoto>)[id.slice(4)] : undefined;

/*
 * La foto de cuando jugaban, elegida a mano en era-faces.json para quien en la otra sale ya retirado o de mayor:
 * un retrato oficial de la UEFA de aquellos años (src; color si su fondo no es blanco), una foto de acción
 * con la cabeza apuntada (src y at) o su foto de época de Wikimedia (prime). Mandan en cartas y retratos.
 */
interface Era { /** Sin foto buena todavía: mejor su escudo que una que no se parece */ none?: boolean; src?: string; color?: boolean; prime?: boolean; ratio?: number; at?: number[]; head?: number; box?: number[] }
const ERA = eraFaces as Record<string, Era>;
const coloured = new Set(Object.values(ERA).filter((e) => e.color).map((e) => e.src));
/** Los que no tienen todavía una foto buena: en la carta sale su escudo */
const faceless = new Set(Object.entries(ERA).filter(([, e]) => e.none).map(([id]) => id));
export const hiddenFace = (id: string) => faceless.has(personId(id));

/** Retratos que traen un fondo de color que hay que quitar. */
export const colourBackdrop = (url: string) => coloured.has(url);

/** La cabeza apuntada a mano en un retrato de época, para los que no se miden bien solos. */
const boxes = new Map(Object.values(ERA).filter((e) => e.box).map((e) => [e.src, e.box as [number, number, number, number]]));
export const eraBox = (url: string) => boxes.get(url);

/** La foto de época que se encuadra por la cabeza: la de acción elegida o la de Wikimedia. */
export const shotOf = (id: string): { src: string; ratio: number; at: number[]; head?: number; cut?: boolean; frame?: number[] } | undefined => {
  const own = ERA[id];
  if (own?.src) return own.at ? (own as { src: string; ratio: number; at: number[]; head?: number; cut?: boolean; frame?: number[] }) : undefined;
  const photo = primeOf(id);
  return photo && own?.head ? { ...photo, head: own.head } : photo;
};

/** El retrato recortado de una leyenda, si lo hay: de frente y sin fondo. */
export const cutoutOf = (id: string): string | undefined => {
  const own = ERA[id];
  if (own?.prime) return undefined;
  return own?.src ?? (id.startsWith('leg:') ? index.players[id] : undefined);
};

/** La foto de Wikimedia solo se acredita si es la que se está enseñando. */
export const creditOf = (id: string): PrimePhoto | undefined => (ERA[id]?.src ? undefined : primeOf(id));

/** Igual, también para las leyendas (su identificador empieza por "leg:"). Quien solo tiene la de su época, con esa. */
export const photoOf = (id: string): string | undefined =>
  (id.startsWith('leg:') ? primeOf(id)?.src ?? index.players[id] : id.startsWith('ido:') ? index.players[id] : faceOf(personId(id))) ?? ERA[personId(id)]?.src
  // Leyendas e ídolos cuya foto se ha encontrado en este móvil
  ?? ((id.startsWith('leg:') || id.startsWith('ido:')) && found[id]?.url ? found[id].url : undefined);

const STORAGE = 'botin:v1:portraits';
const RETRY_AFTER = 7 * 86_400_000;
/** url = '' significa "buscado y no encontrado" */
type Found = Record<string, { url: string; at: number }>;

let found: Found = {};
try {
  found = JSON.parse(localStorage.getItem(STORAGE) ?? '{}');
} catch {
  /* sin copia válida */
}

interface Wanted {
  id: string;
  name: string;
  team: string;
  /** Las leyendas y los ídolos se reconocen por la fecha de nacimiento */
  legend?: { born?: string };
}

/** Leyenda o ídolo retirado sin foto guardada: se busca por nombre y fecha de nacimiento. */
const retired = (p: Wanted) => (p.id.startsWith('leg:') || p.id.startsWith('ido:')) && !!p.legend?.born;

const queue = new Map<string, Wanted>();
const listeners = new Set<() => void>();
let working = false;

async function work() {
  if (working) return;
  working = true;
  while (queue.size) {
    const [id, player] = queue.entries().next().value!;
    try {
      const response = await fetch(`${SPORTSDB}/searchplayers.php?p=${encodeURIComponent(player.name)}`);
      if (!response.ok) throw new Error(String(response.status));
      const data = (await response.json()) as { player?: SportsDbPlayer[] };
      const list = data.player ?? [];
      const url = retired(player) ? pickRetired(list, player.name, player.legend!.born!) : pickCutout(list, player);
      found = { ...found, [id]: { url: url ?? '', at: Date.now() } };
      queue.delete(id);
      try {
        localStorage.setItem(STORAGE, JSON.stringify(found));
      } catch {
        /* sin espacio */
      }
      listeners.forEach((l) => l());
      await new Promise((r) => setTimeout(r, 2200));
    } catch {
      // Límite de consultas: la fuente pide unos 90 segundos
      await new Promise((r) => setTimeout(r, 95_000));
    }
  }
  working = false;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

let version = 0;
listeners.add(() => version++);

/** Cambia cada vez que llega un retrato nuevo: para volver a mirar quién tiene cara. */
export const usePortraitVersion = () => useSyncExternalStore(subscribe, () => version);

/**
 * Busca, poco a poco y una sola vez, la foto de las leyendas y los ídolos que aún no la tienen
 * guardada; según llegan, entran en los juegos que solo usan jugadores con cara.
 */
export function useRetiredFaces(players: { id: string; name: string; team: string; legend?: { born?: string } }[]) {
  useEffect(() => {
    let added = false;
    for (const p of players) {
      if (!retired(p) || photoOf(p.id)) continue;
      const saved = found[p.id];
      if (saved && Date.now() - saved.at < RETRY_AFTER) continue;
      queue.set(p.id, p);
      added = true;
    }
    if (added) void work();
  }, [players]);
}

/** Dirección del retrato recortado, o undefined si no hay. */
export function useCutout(player: (Wanted & { espn?: string }) | undefined): string | undefined {
  const id = player?.id ?? '';
  // La foto de época de una leyenda manda sobre la que tenga la otra fuente (a veces ya de mayor)
  const known = ERA[id]?.src ?? (player?.espn ? ERA[player.espn]?.src : undefined) ?? primeOf(id)?.src ?? (player?.espn ? faceOf(player.espn) : undefined) ?? stored(id);
  const saved = useSyncExternalStore(subscribe, () => found[id]);

  useEffect(() => {
    // De otras ligas no se busca sobre la marcha: sin su club no hay certeza de que sea él.
    // Las leyendas y los ídolos sí, con su fecha de nacimiento
    if (!player?.id || known) return;
    if (!retired(player) && (player.team.includes(':') || player.id.startsWith('leg:') || player.id.startsWith('ido:'))) return;
    if (saved && (saved.url || Date.now() - saved.at < RETRY_AFTER)) return;
    queue.set(player.id, player);
    void work();
    return () => {
      // Lo que ya no está en pantalla no gasta consultas
      queue.delete(player.id);
    };
  }, [id, known, saved]);

  return known ?? (saved?.url || undefined);
}
