/* Nombre de un país en el idioma elegido. La app los guarda en español. */
import { currentLang, locale, t } from '.';

const ISO: Record<string, string> = {
  Albania: 'AL', Alemania: 'DE', Angola: 'AO', Argelia: 'DZ', Argentina: 'AR', Australia: 'AU', Austria: 'AT', Bélgica: 'BE',
  Bolivia: 'BO', Brasil: 'BR', Bulgaria: 'BG', 'Cabo Verde': 'CV', Camerún: 'CM', Canadá: 'CA', Chequia: 'CZ', Chile: 'CL',
  Colombia: 'CO', 'Corea del Sur': 'KR', 'Costa de Marfil': 'CI', 'Costa Rica': 'CR', Croacia: 'HR', Dinamarca: 'DK', Ecuador: 'EC',
  Egipto: 'EG', Eslovaquia: 'SK', Eslovenia: 'SI', España: 'ES', 'Estados Unidos': 'US', Finlandia: 'FI', Francia: 'FR',
  Gabón: 'GA', Georgia: 'GE', Ghana: 'GH', Grecia: 'GR', Guadalupe: 'GP', Guinea: 'GN', 'Guinea-Bisáu': 'GW', Hungría: 'HU',
  Indonesia: 'ID', Irlanda: 'IE', Islandia: 'IS', Israel: 'IL', Italia: 'IT', Japón: 'JP', Kenia: 'KE', 'Macedonia del Norte': 'MK',
  Malasia: 'MY', Mali: 'ML', Marruecos: 'MA', México: 'MX', Nigeria: 'NG', Noruega: 'NO', 'Países Bajos': 'NL', Paraguay: 'PY',
  Perú: 'PE', Polonia: 'PL', Portugal: 'PT', 'RD Congo': 'CD', 'República Checa': 'CZ', 'República Dominicana': 'DO', Rumanía: 'RO',
  Rusia: 'RU', Senegal: 'SN', Serbia: 'RS', Suecia: 'SE', Suiza: 'CH', Togo: 'TG', Turquía: 'TR', Ucrania: 'UA', Uruguay: 'UY',
  Venezuela: 'VE',
  'Arabia Saudí': 'SA', 'Kosovo': 'XK', 'Bosnia y Herzegovina': 'BA', 'Gambia': 'GM', 'Túnez': 'TN', 'Congo': 'CG', 'Surinam': 'SR', 'Burkina Faso': 'BF', 'Montenegro': 'ME', 'Jamaica': 'JM', 'Uzbekistán': 'UZ', 'Zambia': 'ZM', 'Lituania': 'LT', 'Mauritania': 'MR', 'Benín': 'BJ', 'República Centroafricana': 'CF', 'Jordania': 'JO', 'Curazao': 'CW', 'Haití': 'HT', 'Armenia': 'AM', 'Guinea Ecuatorial': 'GQ', 'Luxemburgo': 'LU', 'Tanzania': 'TZ', 'Panamá': 'PA', 'Emiratos Árabes': 'AE', 'Liberia': 'LR', 'Azerbaiyán': 'AZ', 'Nueva Zelanda': 'NZ', 'Mozambique': 'MZ', 'Níger': 'NE', 'Letonia': 'LV', 'Estonia': 'EE', 'Filipinas': 'PH', 'Tailandia': 'TH', 'Sierra Leona': 'SL', 'Burundi': 'BI', 'Martinica': 'MQ', 'Madagascar': 'MG', 'Honduras': 'HN', 'Irak': 'IQ', 'Nueva Caledonia': 'NC', 'Ruanda': 'RW', 'Guayana Francesa': 'GF',
};

export const isoOf = (spanish: string): string | undefined => ISO[spanish];

/** El euskera no viene en todos los navegadores: nombres escritos a mano. */
const EU: Record<string, string> = {
  Albania: 'Albania', Alemania: 'Alemania', 'Alemania Federal': 'Alemaniako Errepublika Federala', Angola: 'Angola', Argelia: 'Aljeria',
  Argentina: 'Argentina', Australia: 'Australia', Austria: 'Austria', Bélgica: 'Belgika', Bolivia: 'Bolivia', Brasil: 'Brasil',
  Bulgaria: 'Bulgaria', 'Cabo Verde': 'Cabo Verde', Camerún: 'Kamerun', Canadá: 'Kanada', Chequia: 'Txekia', Chile: 'Txile',
  Colombia: 'Kolonbia', 'Corea del Sur': 'Hego Korea', 'Costa de Marfil': 'Boli Kosta', 'Costa Rica': 'Costa Rica', Croacia: 'Kroazia',
  Dinamarca: 'Danimarka', Ecuador: 'Ekuador', Egipto: 'Egipto', Escocia: 'Eskozia', Eslovaquia: 'Eslovakia', Eslovenia: 'Eslovenia',
  España: 'Espainia', 'Estados Unidos': 'Estatu Batuak', Finlandia: 'Finlandia', Francia: 'Frantzia', Gabón: 'Gabon', Gales: 'Gales',
  Georgia: 'Georgia', Ghana: 'Ghana', Grecia: 'Grezia', Guadalupe: 'Guadalupe', Guinea: 'Ginea', 'Guinea-Bisáu': 'Ginea Bissau',
  Hungría: 'Hungaria', Indonesia: 'Indonesia', Inglaterra: 'Ingalaterra', Irlanda: 'Irlanda', Islandia: 'Islandia', Israel: 'Israel',
  Italia: 'Italia', Japón: 'Japonia', Kenia: 'Kenya', 'Macedonia del Norte': 'Ipar Mazedonia', Malasia: 'Malaysia', Mali: 'Mali',
  Marruecos: 'Maroko', México: 'Mexiko', Nigeria: 'Nigeria', Noruega: 'Norvegia', 'Países Bajos': 'Herbehereak', Paraguay: 'Paraguai',
  Perú: 'Peru', Polonia: 'Polonia', Portugal: 'Portugal', 'RD Congo': 'Kongoko Errepublika Demokratikoa', 'República Checa': 'Txekia',
  'República Dominicana': 'Dominikar Errepublika', Rumanía: 'Errumania', Rusia: 'Errusia', Senegal: 'Senegal', Serbia: 'Serbia',
  Suecia: 'Suedia', Suiza: 'Suitza', Togo: 'Togo', Turquía: 'Turkia', Ucrania: 'Ukraina', URSS: 'SESB', 'Unión Soviética': 'Sobietar Batasuna',
  Uruguay: 'Uruguai', Venezuela: 'Venezuela',
  'Arabia Saudí': 'Saudi Arabia', 'Kosovo': 'Kosovo', 'Bosnia y Herzegovina': 'Bosnia-Herzegovina', 'Gambia': 'Gambia', 'Túnez': 'Tunisia', 'Congo': 'Kongo', 'Surinam': 'Surinam', 'Burkina Faso': 'Burkina Faso', 'Montenegro': 'Montenegro', 'Jamaica': 'Jamaika', 'Uzbekistán': 'Uzbekistan', 'Zambia': 'Zambia', 'Lituania': 'Lituania', 'Mauritania': 'Mauritania', 'Benín': 'Benin', 'República Centroafricana': 'Afrika Erdiko Errepublika', 'Jordania': 'Jordania', 'Curazao': 'Curaçao', 'Haití': 'Haiti', 'Armenia': 'Armenia', 'Guinea Ecuatorial': 'Ekuatore Ginea', 'Luxemburgo': 'Luxenburgo', 'Tanzania': 'Tanzania', 'Panamá': 'Panama', 'Emiratos Árabes': 'Arabiar Emirerri Batuak', 'Liberia': 'Liberia', 'Azerbaiyán': 'Azerbaijan', 'Nueva Zelanda': 'Zeelanda Berria', 'Mozambique': 'Mozambike', 'Níger': 'Niger', 'Letonia': 'Letonia', 'Estonia': 'Estonia', 'Filipinas': 'Filipinak', 'Tailandia': 'Thailandia', 'Sierra Leona': 'Sierra Leona', 'Burundi': 'Burundi', 'Martinica': 'Martinika', 'Madagascar': 'Madagaskar', 'Honduras': 'Honduras', 'Irak': 'Irak', 'Nueva Caledonia': 'Kaledonia Berria', 'Ruanda': 'Ruanda', 'Guayana Francesa': 'Guyana Frantsesa', 'Irlanda del Norte': 'Ipar Irlanda',
};

export function countryName(spanish: string): string {
  if (currentLang() === 'es') return spanish;
  if (currentLang() === 'eu') return EU[spanish] ?? spanish;
  const code = ISO[spanish];
  if (!code) return t(spanish);
  return new Intl.DisplayNames([locale(), 'en'], { type: 'region' }).of(code) ?? spanish;
}
