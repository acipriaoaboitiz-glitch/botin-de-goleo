/* La estrella de un club es su jugador de más precio (a igualdad, el de más puntos). */
interface Candidate {
  id: string;
  team: string;
  value: number;
  points: number;
  active: boolean;
}

export function clubStars(players: Candidate[]): Set<string> {
  const best = new Map<string, Candidate>();
  for (const p of players) {
    if (!p.active || p.value <= 0) continue;
    const now = best.get(p.team);
    if (!now || p.value > now.value || (p.value === now.value && p.points > now.points)) best.set(p.team, p);
  }
  return new Set([...best.values()].map((p) => p.id));
}
