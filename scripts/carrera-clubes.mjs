/*
 * Genera src/data/career-clubs.json: los clubes del simulador de carrera, según
 * ESPN (solo nombres, color y número de escudo). Uso: npm run carrera-clubes
 */
import { writeFile } from 'node:fs/promises';

/** código de ESPN: [país ISO, categoría, nivel medio, nombre] */
const LEAGUES = {
  'eng.1': ['GB-ENG', 1, 78, 'Premier League'], 'eng.2': ['GB-ENG', 2, 69, 'Championship'], 'eng.3': ['GB-ENG', 3, 62, 'League One'],
  'esp.1': ['ES', 1, 75, 'LaLiga'], 'esp.2': ['ES', 2, 66, 'LaLiga 2'],
  'ita.1': ['IT', 1, 74, 'Serie A'], 'ita.2': ['IT', 2, 65, 'Serie B'],
  'ger.1': ['DE', 1, 74, 'Bundesliga'], 'ger.2': ['DE', 2, 66, '2. Bundesliga'],
  'fra.1': ['FR', 1, 72, 'Ligue 1'], 'fra.2': ['FR', 2, 64, 'Ligue 2'],
  'por.1': ['PT', 1, 69, 'Primeira Liga'], 'ned.1': ['NL', 1, 69, 'Eredivisie'], 'bel.1': ['BE', 1, 67, 'Pro League'],
  'tur.1': ['TR', 1, 68, 'Süper Lig'], 'sco.1': ['GB-SCT', 1, 63, 'Premiership'], 'rus.1': ['RU', 1, 67, 'Premier Liga'],
  'aut.1': ['AT', 1, 64, 'Bundesliga AT'], 'den.1': ['DK', 1, 63, 'Superliga'], 'gre.1': ['GR', 1, 64, 'Super League'],
  'swe.1': ['SE', 1, 62, 'Allsvenskan'], 'nor.1': ['NO', 1, 62, 'Eliteserien'], 'sui.1': ['CH', 1, 64, 'Super League CH'],
  'arg.1': ['AR', 1, 68, 'Liga Profesional'], 'arg.2': ['AR', 2, 61, 'Primera Nacional'], 'arg.3': ['AR', 3, 57, 'Primera B'],
  'bra.1': ['BR', 1, 71, 'Brasileirão'], 'bra.2': ['BR', 2, 63, 'Série B'],
  'uru.1': ['UY', 1, 63, 'Primera Uruguay'], 'chi.1': ['CL', 1, 63, 'Primera Chile'], 'col.1': ['CO', 1, 64, 'Primera A'],
  'per.1': ['PE', 1, 61, 'Liga 1'], 'ecu.1': ['EC', 1, 63, 'LigaPro'], 'par.1': ['PY', 1, 62, 'Primera Paraguay'],
  'bol.1': ['BO', 1, 58, 'División Profesional'], 'ven.1': ['VE', 1, 58, 'Primera Venezuela'],
  'mex.1': ['MX', 1, 68, 'Liga MX'], 'usa.1': ['US', 1, 67, 'MLS'], 'crc.1': ['CR', 1, 58, 'Primera Costa Rica'],
  'gua.1': ['GT', 1, 55, 'Liga Guatemala'], 'hon.1': ['HN', 1, 55, 'Liga Honduras'],
  'ksa.1': ['SA', 1, 68, 'Saudi Pro League'], 'jpn.1': ['JP', 1, 64, 'J1 League'], 'chn.1': ['CN', 1, 60, 'Super League China'], 'aus.1': ['AU', 1, 60, 'A-League'],
};

const out = [];
for (const [code, [country, tier, level, name]] of Object.entries(LEAGUES)) {
  const response = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/teams`);
  if (!response.ok) throw new Error(`${code}: ${response.status}`);
  const teams = (await response.json()).sports?.[0]?.leagues?.[0]?.teams ?? [];
  if (!teams.length) throw new Error(`${code}: sin equipos`);
  out.push({ code, country, tier, level, name, teams: teams.map(({ team }) => [team.id, team.shortDisplayName || team.displayName, `#${team.color || '334155'}`]) });
  console.log(code, teams.length);
}
await writeFile('src/data/career-clubs.json', `${JSON.stringify(out)}\n`);
console.log(`Ligas: ${out.length} · clubes: ${out.reduce((a, l) => a + l.teams.length, 0)}`);
