/* Cómo le va a un club, a partir de sus partidos. Sin pantalla, para poder probarlo. */

export interface Result {
  id: string;
  home: string;
  away: string;
  /** Hora del saque, en ms */
  at: number;
  /** Con marcador solo si ya ha empezado */
  score?: readonly [number, number];
  live?: boolean;
  /** Terminado de verdad: no vale uno aplazado ni uno en juego */
  done: boolean;
}

export interface Record5 {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  gc: number;
  /** De los más antiguos a los últimos, como mucho cinco */
  form: ('G' | 'E' | 'P')[];
  /** Últimos terminados, el más reciente primero */
  last: Result[];
  /** En juego y próximos, por orden de fecha */
  next: Result[];
}

export function recordOf(team: string, matches: Result[], now = Date.now()): Record5 {
  const mine = matches.filter((m) => m.home === team || m.away === team);
  const finished = mine.filter((m) => m.done && m.score).sort((a, b) => a.at - b.at);
  const out: Record5 = { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, gc: 0, form: [], last: [], next: [] };
  for (const m of finished) {
    const [a, b] = m.score!;
    const [gf, gc] = m.home === team ? [a, b] : [b, a];
    out.played++;
    out.gf += gf;
    out.gc += gc;
    if (gf > gc) out.won++;
    else if (gf < gc) out.lost++;
    else out.drawn++;
  }
  out.form = finished.slice(-5).map((m) => {
    const [a, b] = m.score!;
    const [gf, gc] = m.home === team ? [a, b] : [b, a];
    return gf > gc ? 'G' : gf < gc ? 'P' : 'E';
  });
  out.last = finished.slice(-3).reverse();
  out.next = mine.filter((m) => !m.done && (m.live || m.at >= now - 3 * 3_600_000)).sort((a, b) => a.at - b.at).slice(0, 3);
  return out;
}
