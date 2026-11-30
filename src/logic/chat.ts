/* El chat de la liga: mensajes de la gente y avisos automáticos en una sola línea de tiempo. */

/** Cuándo fue (más o menos) un gol: la hora del saque más el minuto, y el descanso en la segunda parte. */
export function goalTime(kickoff: string, minute: string): number {
  const [base = 0, added = 0] = (minute.match(/\d+/g) ?? []).map(Number);
  return Date.parse(kickoff) + (base + added + (base > 45 ? 15 : 0)) * 60_000;
}

export type Entry<M, N> = { type: 'message'; at: number; message: M } | { type: 'notice'; at: number; notice: N };

/** De lo más antiguo a lo más nuevo. Los avisos de hace más de una semana ya no salen. */
export function timeline<M extends { at: string }, N extends { at: number }>(messages: M[], notices: N[], now = Date.now()): Entry<M, N>[] {
  const week = now - 7 * 86_400_000;
  return [
    ...messages.map((message): Entry<M, N> => ({ type: 'message', at: Date.parse(message.at), message })),
    ...notices.filter((n) => n.at >= week && n.at <= now).map((notice): Entry<M, N> => ({ type: 'notice', at: notice.at, notice })),
  ].sort((a, b) => a.at - b.at);
}
