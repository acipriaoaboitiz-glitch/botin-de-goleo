/* El mundo del simulador de carrera: clubes de 45 ligas y todos los países. */
import type { Club } from '../logic/career';
import data from './career-clubs.json';

export interface WorldClub extends Club {
  name: string;
  color: string;
  logo: string;
  leagueName: string;
}

/** Los grandes de cada sitio suben de nivel. */
const BIG: [RegExp, number][] = [
  [/^(real madrid|barcelona|man city|liverpool|arsenal|bayern munich|psg|internazionale)$/i, 14],
  [/^(atl[eé]tico|atlético madrid|chelsea|man united|juventus|ac milan|milan|napoli|dortmund|leverkusen|tottenham|spurs)$/i, 10],
  [/^(athletic|betis|villarreal|newcastle|aston villa|roma|as roma|lazio|atalanta|rb leipzig|marseille|monaco|as monaco|lille|lyon|benfica|porto|sporting|sporting cp|ajax|psv|feyenoord|river plate|boca|boca juniors|flamengo|palmeiras|galatasaray|fenerbah[cç]e|celtic|rangers|al hilal|al nassr)$/i, 8],
];

export const CLUBS: WorldClub[] = data.flatMap((league) => {
  const [code, country, tier, level] = [league.code, league.country as string, league.tier as number, league.level as number];
  return (league.teams as string[][]).map(([id, name, color]) => {
    const big = BIG.find(([re]) => re.test(name))?.[1] ?? 0;
    // Una pequeña diferencia fija entre los demás
    const spread = ([...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 11) - 7;
    return {
      id: `${code}:${id}`, name, color, country, tier, league: code, leagueName: league.name as string,
      level: Math.min(92, level + (tier === 1 && big ? big : spread)),
      logo: `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png`,
    };
  });
});

const BY_ID = new Map(CLUBS.map((c) => [c.id, c]));
export const clubById = (id: string): WorldClub | undefined => BY_ID.get(id);

/* ---------------------------------------------------------------- Países */

/** Los que salen primero. */
const MAIN = 'AR BR ES GB-ENG FR DE IT PT NL BE HR UY CO MX CL PE EC PY BO VE US CA TR RU';
const REST = 'AF AL AD AO AG SA DZ AM AU AT AZ BS BD BB BH BZ BJ BY BA BW BN BG BF BI BT CV KH CM QA TD CN CY KM CG CD KP KR CI CR CU CW DK DM DO EG SV AE ER SK SI EE SZ ET PH FI FJ GA GM GE GH GD GR GP GT GN GQ GW GY HT HN HU IN ID IQ IR IE IS IL JM JP JO KZ KE KG KI XK KW LA LS LV LB LR LY LI LT LU MK MG MY MW MV ML MT MA MQ MU MR MD MC MN ME MZ MM NA NP NI NE NG NO NZ OM PK PA PG PL PR CZ CF RO RW KN SM VC LC ST SN RS SC SL SG SY SO LK ZA SD SS SE CH SR TH TZ TJ TL TG TO TT TN TM UA UG UZ VU VN YE DJ ZM ZW GB-SCT GB-WLS GB-NIR';

export const COUNTRY_CODES = [...MAIN.split(' '), ...REST.split(' ')];
export const MAIN_COUNT = MAIN.split(' ').length;

const HOME: Record<string, [string, string, string, string, string]> = {
  'GB-ENG': ['Inglaterra', 'England', 'Ingalaterra', 'Angleterre', 'England'],
  'GB-SCT': ['Escocia', 'Scotland', 'Eskozia', 'Écosse', 'Schottland'],
  'GB-WLS': ['Gales', 'Wales', 'Gales', 'Pays de Galles', 'Wales'],
  'GB-NIR': ['Irlanda del Norte', 'Northern Ireland', 'Ipar Irlanda', 'Irlande du Nord', 'Nordirland'],
};

export function countryLabel(code: string, lang: string): string {
  const home = HOME[code];
  if (home) return lang === 'it' && code === 'GB-ENG' ? 'Inghilterra' : home[['es', 'en', 'eu', 'fr', 'de'].indexOf(lang)] ?? home[1];
  try {
    return new Intl.DisplayNames([lang, 'es'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

export const flagOf = (code: string) => `https://flagcdn.com/w80/${code.toLowerCase()}.png`;

export type Region = 'uefa' | 'conmebol' | 'concacaf' | 'afc' | 'caf' | 'ofc';
const REGIONS: Record<Region, string> = {
  conmebol: 'AR BR UY CO CL PE EC PY BO VE',
  concacaf: 'MX US CA CR GT HN SV NI PA CU CW DM DO GD HT JM KN LC VC TT AG BS BB BZ PR SR GY GP MQ',
  afc: 'SA AF AM AU BD BH BN BT KH CN KP KR AE PH IN ID IQ IR JP JO KG KW LA LB MY MV MN MM NP OM PK QA SG SY LK TH TJ TL TM UZ VN YE',
  caf: 'DZ AO BJ BW BF BI CV CM TD KM CG CD CI EG ER SZ ET GA GM GH GN GQ GW KE LS LR LY MG MW ML MA MU MR MZ NA NE NG RW ST SN SC SL SO ZA SD SS TZ TG TN UG DJ ZM ZW CF',
  ofc: 'FJ KI PG TO VU NZ',
  uefa: '',
};

export const regionOf = (code: string): Region =>
  (Object.keys(REGIONS) as Region[]).find((r) => REGIONS[r].split(' ').includes(code)) ?? 'uefa';
