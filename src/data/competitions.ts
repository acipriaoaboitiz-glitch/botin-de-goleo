/* Las competiciones de la app. Los nombres son propios (no se traducen) y se identifican con la bandera del país. */
export interface Competition {
  /** Código de la liga en ESPN */
  code: string;
  name: string;
  /** País, para la bandera */
  nation: string;
  /** Color de los focos del estadio */
  color: string;
}

export const LALIGA: Competition = { code: 'esp.1', name: 'LaLiga', nation: 'España', color: '#00f58c' };

export const COMPETITIONS: Competition[] = [
  LALIGA,
  { code: 'eng.1', name: 'Premier League', nation: 'Inglaterra', color: '#8b5cf6' },
  { code: 'ita.1', name: 'Serie A', nation: 'Italia', color: '#2563eb' },
  { code: 'ger.1', name: 'Bundesliga', nation: 'Alemania', color: '#ef4444' },
  { code: 'fra.1', name: 'Ligue 1', nation: 'Francia', color: '#38bdf8' },
  { code: 'tur.1', name: 'Süper Lig', nation: 'Turquía', color: '#e11d48' },
  { code: 'ksa.1', name: 'Saudi Pro League', nation: 'Arabia Saudí', color: '#16a34a' },
];

export const competitionByCode = (code: string): Competition => COMPETITIONS.find((c) => c.code === code) ?? LALIGA;
