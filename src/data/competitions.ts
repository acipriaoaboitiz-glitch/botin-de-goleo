/* Las competiciones de la app. Los nombres son propios (no se traducen); se identifican con el logo de la liga y, si no carga, con la bandera. */
export interface Competition {
  /** Código de la liga en ESPN */
  code: string;
  name: string;
  /** País, para la bandera */
  nation: string;
  /** Color de los focos del estadio */
  color: string;
  /** Número de su logo en ESPN */
  logo: number;
}

export const leagueLogo = (c: Competition) => `https://a.espncdn.com/i/leaguelogos/soccer/500-dark/${c.logo}.png`;

export const LALIGA: Competition = { code: 'esp.1', name: 'LaLiga', nation: 'España', color: '#00f58c', logo: 15 };

export const COMPETITIONS: Competition[] = [
  LALIGA,
  { code: 'eng.1', name: 'Premier League', nation: 'Inglaterra', color: '#8b5cf6', logo: 23 },
  { code: 'ita.1', name: 'Serie A', nation: 'Italia', color: '#2563eb', logo: 12 },
  { code: 'ger.1', name: 'Bundesliga', nation: 'Alemania', color: '#ef4444', logo: 10 },
  { code: 'fra.1', name: 'Ligue 1', nation: 'Francia', color: '#38bdf8', logo: 9 },
  { code: 'tur.1', name: 'Süper Lig', nation: 'Turquía', color: '#e11d48', logo: 18 },
  { code: 'ksa.1', name: 'Saudi Pro League', nation: 'Arabia Saudí', color: '#16a34a', logo: 2488 },
];

export const competitionByCode = (code: string): Competition => COMPETITIONS.find((c) => c.code === code) ?? LALIGA;
