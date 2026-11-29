export interface Team {
  id: string;
  /** Nombre tal como aparece en openfootball */
  source: string;
  /** Título del artículo del club en Wikipedia en inglés */
  wiki: string;
  name: string;
  code: string;
  colors: [string, string];
  /** Otras formas de escribir el nombre */
  aliases: string[];
  /** Escudo publicado por la fuente (equipos de otras ligas) */
  logo?: string;
}

const t = (
  id: string, source: string, wiki: string, name: string, code: string,
  a: string, b: string, aliases: string[] = [],
): Team => ({ id, source, wiki, name, code, colors: [a, b], aliases });

/** Los colores se usan en fondos y como respaldo si no carga el escudo. */
export const TEAMS: Team[] = [
  t('ala', 'Deportivo Alavés', 'Deportivo Alavés', 'Alavés', 'ALA', '#1d4ed8', '#f8fafc'),
  t('ath', 'Athletic Club', 'Athletic Bilbao', 'Athletic', 'ATH', '#dc2626', '#f8fafc'),
  t('atm', 'Club Atlético de Madrid', 'Atlético Madrid', 'Atlético', 'ATM', '#dc2626', '#1e3a8a', ['Atletico Madrid', 'Atlético de Madrid']),
  t('bar', 'FC Barcelona', 'FC Barcelona', 'Barcelona', 'BAR', '#1e3a8a', '#9f1239'),
  t('bet', 'Real Betis Balompié', 'Real Betis', 'Betis', 'BET', '#15803d', '#f8fafc'),
  t('cel', 'RC Celta de Vigo', 'RC Celta de Vigo', 'Celta', 'CEL', '#38bdf8', '#f8fafc', ['Celta Vigo', 'Celta de Vigo']),
  t('dep', 'RC Deportivo La Coruña', 'Deportivo de A Coruña', 'Deportivo', 'DEP', '#2563eb', '#f8fafc', ['Deportivo La Coruña', 'Deportivo A Coruña', 'Deportivo de La Coruña', 'RC Deportivo']),
  t('elc', 'Elche CF', 'Elche CF', 'Elche', 'ELC', '#16a34a', '#f8fafc'),
  t('esp', 'RCD Espanyol de Barcelona', 'RCD Espanyol', 'Espanyol', 'ESP', '#0284c7', '#f8fafc'),
  t('get', 'Getafe CF', 'Getafe CF', 'Getafe', 'GET', '#2563eb', '#93c5fd'),
  t('lev', 'Levante UD', 'Levante UD', 'Levante', 'LEV', '#1e3a8a', '#be123c'),
  t('mal', 'Málaga CF', 'Málaga CF', 'Málaga', 'MAL', '#0ea5e9', '#f8fafc'),
  t('osa', 'CA Osasuna', 'CA Osasuna', 'Osasuna', 'OSA', '#dc2626', '#172554'),
  t('rac', 'Real Racing Club de Santander', 'Racing de Santander', 'Racing', 'RAC', '#16a34a', '#f8fafc', ['Racing Santander', 'Real Racing Club']),
  t('ray', 'Rayo Vallecano de Madrid', 'Rayo Vallecano', 'Rayo', 'RAY', '#f8fafc', '#dc2626'),
  t('rma', 'Real Madrid CF', 'Real Madrid CF', 'Real Madrid', 'RMA', '#f8fafc', '#a78bfa'),
  t('rso', 'Real Sociedad de Fútbol', 'Real Sociedad', 'Real Sociedad', 'RSO', '#1d4ed8', '#f8fafc'),
  t('sev', 'Sevilla FC', 'Sevilla FC', 'Sevilla', 'SEV', '#dc2626', '#f8fafc'),
  t('val', 'Valencia CF', 'Valencia CF', 'Valencia', 'VAL', '#f97316', '#f8fafc'),
  t('vil', 'Villarreal CF', 'Villarreal CF', 'Villarreal', 'VIL', '#facc15', '#ca8a04'),
];

/* Equipos de otras ligas, según se van descargando. Van aparte: TEAMS es solo LaLiga. */
const EXTRA = new Map<string, Team>();
export const registerTeams = (teams: Team[]) => teams.forEach((team) => EXTRA.set(team.id, team));

export const teamById = (id: string): Team =>
  TEAMS.find((x) => x.id === id) ?? EXTRA.get(id) ?? t(id, id, id, id, id.slice(0, 3).toUpperCase(), '#334155', '#64748b');

export const teamBySource = (source: string): Team | undefined => TEAMS.find((x) => x.source === source);

const key = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\b(cf|fc|ud|ca|rc|rcd|cd|sd)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const BY_NAME = new Map(
  TEAMS.flatMap((team) => [team.wiki, team.name, team.source, ...team.aliases].map((n) => [key(n), team.id] as const)),
);

/** Id del club a partir de cualquiera de sus nombres; undefined si no juega en esta liga. */
export const teamIdByName = (name: string): string | undefined => BY_NAME.get(key(name));
