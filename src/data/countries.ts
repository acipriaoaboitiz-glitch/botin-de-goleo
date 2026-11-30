/** Los países llegan en inglés desde ESPN: aquí su nombre en español. */
const ES: Record<string, string> = {
  'West Germany': 'Alemania Federal', 'Soviet Union': 'URSS', Czechoslovakia: 'Checoslovaquia', 'Czech Republic': 'Chequia',
  Spain: 'España', Argentina: 'Argentina', France: 'Francia', Morocco: 'Marruecos', Brazil: 'Brasil', Uruguay: 'Uruguay',
  Portugal: 'Portugal', Netherlands: 'Países Bajos', Senegal: 'Senegal', Canada: 'Canadá', Sweden: 'Suecia', Georgia: 'Georgia',
  Belgium: 'Bélgica', England: 'Inglaterra', Ukraine: 'Ucrania', Nigeria: 'Nigeria', Italy: 'Italia', Germany: 'Alemania',
  Croatia: 'Croacia', Venezuela: 'Venezuela', Colombia: 'Colombia', 'Türkiye': 'Turquía', Cameroon: 'Camerún', Mexico: 'México',
  Guinea: 'Guinea', USA: 'Estados Unidos', Denmark: 'Dinamarca', Serbia: 'Serbia', 'Ivory Coast': 'Costa de Marfil', Ghana: 'Ghana',
  Israel: 'Israel', 'Dominican Republic': 'República Dominicana', Albania: 'Albania', Slovenia: 'Eslovenia', Algeria: 'Argelia',
  Chile: 'Chile', Japan: 'Japón', Switzerland: 'Suiza', Romania: 'Rumanía', Bolivia: 'Bolivia', Hungary: 'Hungría', Russia: 'Rusia',
  Norway: 'Noruega', Scotland: 'Escocia', Iceland: 'Islandia', Czechia: 'Chequia', Paraguay: 'Paraguay', Gabon: 'Gabón',
  Kenya: 'Kenia', Austria: 'Austria', Australia: 'Australia', 'Guinea-Bissau': 'Guinea-Bisáu', Malaysia: 'Malasia', Togo: 'Togo',
  Angola: 'Angola', Indonesia: 'Indonesia', Slovakia: 'Eslovaquia', 'Cape Verde Islands': 'Cabo Verde', Mali: 'Mali',
  'North Macedonia': 'Macedonia del Norte', 'Republic of Ireland': 'Irlanda', Egypt: 'Egipto', Greece: 'Grecia',
  Finland: 'Finlandia', 'South Korea': 'Corea del Sur', Guadeloupe: 'Guadalupe', Poland: 'Polonia', 'Congo DR': 'RD Congo',
  'Saudi Arabia': 'Arabia Saudí', 'Kosovo': 'Kosovo', 'Wales': 'Gales', 'Bosnia and Herzegovina': 'Bosnia y Herzegovina', 'Gambia': 'Gambia', 'Ecuador': 'Ecuador', 'Tunisia': 'Túnez', 'Northern Ireland': 'Irlanda del Norte', 'Bulgaria': 'Bulgaria', 'Congo': 'Congo', 'Suriname': 'Surinam', 'Burkina Faso': 'Burkina Faso', 'Montenegro': 'Montenegro', 'Jamaica': 'Jamaica', 'Uzbekistan': 'Uzbekistán', 'Zambia': 'Zambia', 'Lithuania': 'Lituania', 'Mauritania': 'Mauritania', 'Benin': 'Benín', 'Central African Republic': 'República Centroafricana', 'Jordan': 'Jordania', 'Curaçao': 'Curazao', 'Haiti': 'Haití', 'Armenia': 'Armenia', 'Equatorial Guinea': 'Guinea Ecuatorial', 'Luxembourg': 'Luxemburgo', 'Tanzania': 'Tanzania', 'Panama': 'Panamá', 'United Arab Emirates': 'Emiratos Árabes', 'Liberia': 'Liberia', 'Azerbaijan': 'Azerbaiyán', 'New Zealand': 'Nueva Zelanda', 'Mozambique': 'Mozambique', 'Niger': 'Níger', 'Latvia': 'Letonia', 'Estonia': 'Estonia', 'Philippines': 'Filipinas', 'Peru': 'Perú', 'Thailand': 'Tailandia', 'Sierra Leone': 'Sierra Leona', 'Burundi': 'Burundi', 'Martinique': 'Martinica', 'Costa Rica': 'Costa Rica', 'Madagascar': 'Madagascar', 'Honduras': 'Honduras', 'Iraq': 'Irak', 'New Caledonia': 'Nueva Caledonia', 'Rwanda': 'Ruanda', 'French Guiana': 'Guayana Francesa',
};

export const countryEs = (nation: string): string => ES[nation] ?? nation;
