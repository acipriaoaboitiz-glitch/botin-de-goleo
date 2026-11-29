/*
 * Cómo es la camiseta de casa de cada club: patrón y colores de siempre. Sirve
 * para dibujarla cuando no hay foto de la equipación; no reproduce el diseño
 * exacto de la temporada. Los clubes que no están aquí usan los colores de ESPN.
 */
export type KitStyle = 'plain' | 'stripes' | 'halves' | 'sleeves' | 'band' | 'chest' | 'diagonal';

export interface KitDesign {
  style: KitStyle;
  /** Color principal */
  a: string;
  /** Segundo color: rayas, mangas, franja */
  b: string;
  /** Cuello y puños; si falta, el segundo color */
  trim?: string;
  collar?: 'crew' | 'v' | 'polo';
}

const k = (style: KitStyle, a: string, b: string, collar: KitDesign['collar'] = 'crew', trim?: string): KitDesign => ({
  style, a, b, collar, trim,
});

const WHITE = '#f8fafc';
const BLACK = '#111318';

export const KITS: Record<string, KitDesign> = {
  /* Inglaterra */
  'eng.1:359': k('sleeves', '#e20520', WHITE),
  'eng.1:331': k('stripes', '#0054a6', WHITE),
  'eng.1:382': k('plain', '#98c5e9', WHITE),
  'eng.1:364': k('plain', '#c8102e', WHITE, 'v'),
  'eng.1:349': k('stripes', '#da291c', BLACK, 'v'),
  'eng.1:337': k('stripes', '#e30613', WHITE, 'crew', BLACK),
  'eng.1:357': k('plain', WHITE, '#1d428a', 'crew', '#ffcd00'),
  'eng.1:367': k('plain', WHITE, '#132257'),
  'eng.1:306': k('stripes', '#f28800', BLACK),
  'eng.1:368': k('plain', '#003399', WHITE, 'v'),
  'eng.1:363': k('plain', '#034694', WHITE, 'polo'),
  'eng.1:361': k('stripes', BLACK, WHITE),
  'eng.1:362': k('sleeves', '#670e36', '#95bfe5', 'v'),
  'eng.1:393': k('plain', '#c8102e', WHITE, 'polo'),
  'eng.1:373': k('sleeves', '#0044a9', WHITE),
  'eng.1:388': k('plain', '#87cced', WHITE),
  'eng.1:370': k('plain', WHITE, BLACK, 'v'),
  'eng.1:366': k('stripes', '#eb172b', WHITE, 'crew', BLACK),
  'eng.1:360': k('plain', '#da020e', WHITE, 'v', BLACK),
  'eng.1:384': k('stripes', '#1b458f', '#c4122e'),

  /* Italia */
  'ita.1:112': k('plain', '#87d8f7', WHITE, 'v'),
  'ita.1:110': k('stripes', '#0a4ea2', BLACK),
  'ita.1:104': k('plain', '#8e1f2f', '#f0bc42', 'v'),
  'ita.1:103': k('stripes', '#d0021b', BLACK),
  'ita.1:2572': k('plain', '#1d4ed8', WHITE),
  'ita.1:4057': k('plain', '#facf08', '#12408c'),
  'ita.1:111': k('stripes', BLACK, WHITE),
  'ita.1:114': k('plain', '#12a0d7', WHITE),
  'ita.1:107': k('stripes', '#a21c26', '#04043d'),
  'ita.1:2925': k('halves', '#a3112c', '#14284b'),
  'ita.1:3263': k('halves', '#a3112c', '#08305d', 'polo'),
  'ita.1:105': k('stripes', '#1157bf', BLACK),
  'ita.1:239': k('plain', '#8a1e03', WHITE, 'v'),
  'ita.1:4007': k('band', '#c8142f', WHITE),
  'ita.1:113': k('stripes', '#fced0b', '#c8102e'),
  'ita.1:109': k('plain', '#4c1d84', WHITE, 'v'),
  'ita.1:118': k('stripes', BLACK, WHITE),
  'ita.1:3997': k('stripes', '#00a752', BLACK),
  'ita.1:115': k('plain', WHITE, '#ffdd30', 'v', BLACK),
  'ita.1:17530': k('plain', BLACK, '#f26522', 'crew', '#0a7d55'),

  /* Alemania */
  'ger.1:124': k('plain', '#fde100', BLACK),
  'ger.1:132': k('plain', '#dc052d', WHITE, 'v'),
  'ger.1:126': k('plain', '#da0308', WHITE),
  'ger.1:11420': k('plain', WHITE, '#dd013f'),
  'ger.1:131': k('plain', '#e32221', BLACK),
  'ger.1:137': k('plain', '#1d9053', WHITE),
  'ger.1:125': k('plain', WHITE, BLACK, 'v'),
  'ger.1:134': k('chest', WHITE, '#e32219'),
  'ger.1:122': k('plain', WHITE, '#ed1c24', 'v'),
  'ger.1:3307': k('plain', '#005ca9', BLACK),
  'ger.1:2950': k('plain', '#c3141e', WHITE),
  'ger.1:127': k('plain', WHITE, '#0a3f86', 'v'),
  'ger.1:3841': k('plain', WHITE, '#ba3733', 'crew', '#46714d'),
  'ger.1:7911': k('plain', '#1961b5', WHITE),
  'ger.1:133': k('plain', '#004d9d', WHITE, 'v'),
  'ger.1:598': k('plain', '#d20a11', WHITE),
  'ger.1:268': k('plain', WHITE, '#12905e', 'crew', BLACK),

  /* Francia */
  'fra.1:160': k('band', '#012355', '#da291c', 'crew', WHITE),
  'fra.1:6851': k('plain', '#13213f', '#9cc7ea'),
  'fra.1:176': k('plain', WHITE, '#2faee0', 'v'),
  'fra.1:6997': k('plain', '#e2001a', WHITE),
  'fra.1:166': k('plain', '#c8102e', '#1b2340', 'v'),
  'fra.1:167': k('band', WHITE, '#14387f', 'crew', '#da291c'),
  'fra.1:2502': k('stripes', '#c8102e', BLACK),
  'fra.1:175': k('stripes', '#ec1c24', '#fff200', 'crew', BLACK),
  'fra.1:174': k('diagonal', '#e41e2b', WHITE),
  'fra.1:169': k('plain', '#da291c', BLACK, 'v'),
  'fra.1:273': k('plain', '#f46100', BLACK),
  'fra.1:179': k('plain', '#560080', WHITE),
  'fra.1:180': k('plain', '#009de0', WHITE),
  'fra.1:170': k('plain', '#00529b', WHITE),
  'fra.1:172': k('plain', WHITE, '#1456a0', 'v'),
  'fra.1:7868': k('stripes', BLACK, WHITE),
  'fra.1:3236': k('halves', '#75b5e4', '#0d2240'),

  /* Turquía */
  'tur.1:432': k('halves', '#fdb912', '#a90432', 'v'),
  'tur.1:436': k('stripes', '#ffed00', '#002d72'),
  'tur.1:1895': k('stripes', WHITE, BLACK),
  'tur.1:997': k('stripes', '#8e1f3b', '#5ea9dd'),
  'tur.1:11429': k('stripes', '#e30613', WHITE),
  'tur.1:789': k('stripes', '#ffd700', '#d2001a'),
  'tur.1:7648': k('stripes', '#007a3d', WHITE),
  'tur.1:995': k('stripes', '#00843d', BLACK),
  'tur.1:7656': k('stripes', '#00854a', '#0a5ca8'),
  'tur.1:996': k('plain', '#c8102e', BLACK),
  'tur.1:9078': k('plain', '#f58220', '#008a4b'),
  'tur.1:7914': k('plain', '#f26522', '#12264f'),
  'tur.1:6870': k('plain', '#0b2d6b', WHITE),
  'tur.1:20070': k('stripes', '#d2001a', BLACK),

  /* Arabia Saudí */
  'ksa.1:929': k('plain', '#1c3fc4', WHITE),
  'ksa.1:817': k('sleeves', '#f7e316', '#1c3a94', 'v'),
  'ksa.1:2276': k('stripes', '#ffd100', BLACK),
  'ksa.1:8346': k('plain', WHITE, '#078543', 'v'),
  'ksa.1:22022': k('plain', '#ffd700', '#c60000'),
  'ksa.1:8363': k('plain', '#007a33', '#e40010'),
  'ksa.1:18459': k('plain', '#eef209', '#111318'),
};
