/* Cambios en el once al arrastrar una carta. El servidor vuelve a comprobar los puestos. */
import { FORMATIONS, type FormationName, type Role } from '../data/formations';

/** Dónde se suelta la carta: un hueco del campo, el banquillo o encima de un suplente. */
export type DropTarget = { slot: string } | { bench: true } | { player: string };

/** Los titulares en el orden de los huecos: así cada uno vuelve a salir donde estaba. */
export const inSlotOrder = (formation: FormationName, placed: Record<string, string>): string[] =>
  FORMATIONS[formation].flatMap((slot) => placed[slot.id] ?? []);

/** "slot:DEF-1", "bench" o "player:123", tal y como va escrito en el campo. */
export function parseTarget(raw: string | undefined): DropTarget | undefined {
  if (!raw) return undefined;
  if (raw === 'bench') return { bench: true };
  const cut = raw.indexOf(':');
  const rest = raw.slice(cut + 1);
  return raw.slice(0, cut) === 'slot' ? { slot: rest } : { player: rest };
}

/**
 * El once que queda al soltar a `id`. Devuelve 'role' si los puestos no encajan
 * y null si no cambia nada.
 */
export function moveLineup(
  formation: FormationName,
  placed: Record<string, string>,
  positionOf: (id: string) => Role | undefined,
  id: string,
  target: DropTarget,
): string[] | 'role' | null {
  const slots = FORMATIONS[formation];
  const from = slots.find((s) => placed[s.id] === id)?.id;
  const role = positionOf(id);
  const next = { ...placed };

  if ('slot' in target) {
    const slot = slots.find((s) => s.id === target.slot);
    if (!slot || slot.id === from) return null;
    if (slot.role !== role) return 'role';
    const other = placed[slot.id];
    // Entre titulares se cambian el sitio; desde el banquillo, el que estaba sale
    if (from) {
      if (other) next[from] = other;
      else delete next[from];
    }
    next[slot.id] = id;
  } else if (!from) {
    return null; // de banquillo a banquillo
  } else if ('bench' in target) {
    delete next[from];
  } else {
    if (Object.values(placed).includes(target.player)) return null;
    if (positionOf(target.player) !== role) return 'role';
    next[from] = target.player;
  }

  const result = inSlotOrder(formation, next);
  // Con huecos libres, dos órdenes iguales se pintan igual: no hay nada que guardar
  return result.join() === inSlotOrder(formation, placed).join() ? null : result;
}
