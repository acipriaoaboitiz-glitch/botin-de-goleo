/* Que no salgan siempre los mismos: se recuerda lo último que se ha enseñado. */

export const MEMORY = 500;

/** Mete lo nuevo al final de la memoria, sin repetidos y sin pasar del tope. */
export const remember = (seen: string[], ids: string[], size = MEMORY) => [...seen.filter((id) => !ids.includes(id)), ...ids].slice(-size);

/**
 * Los que no han salido hace poco. Si quedan menos de `need`, se completa con
 * los que hace más que salieron.
 */
export function pickFresh<T>(items: T[], id: (item: T) => string, seen: string[], need: number): T[] {
  const age = new Map(seen.map((x, i) => [x, i]));
  const unseen = items.filter((item) => !age.has(id(item)));
  if (unseen.length >= need) return unseen;
  const oldest = items.filter((item) => age.has(id(item))).sort((a, b) => age.get(id(a))! - age.get(id(b))!);
  return [...unseen, ...oldest.slice(0, need - unseen.length)];
}
