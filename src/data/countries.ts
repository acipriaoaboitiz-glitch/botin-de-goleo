/** Los países llegan en inglés desde ESPN: aquí su nombre en español. */
const ES: Record<string, string> = {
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
};

export const countryEs = (nation: string): string => ES[nation] ?? nation;
