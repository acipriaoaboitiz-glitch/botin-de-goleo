/*
 * La camiseta de la época dorada de cada leyenda: club o selección, año y
 * patrón. Son dibujos sencillos con los colores de entonces, no réplicas.
 */
import type { KitDesign } from './kits';

export interface RetroKit {
  /** Club o país tal como se enseña */
  team: string;
  year: number;
  design: KitDesign;
}

const d = (style: KitDesign['style'], a: string, b: string, collar: KitDesign['collar'] = 'crew', trim?: string): KitDesign => ({ style, a, b, collar, trim });

const WHITE = '#f8fafc';
const madrid = d('plain', WHITE, '#c9a227', 'v');
const barca = d('stripes', '#004d98', '#a50044');
const milan = d('stripes', '#c8102e', '#101014', 'v', WHITE);
const united = d('plain', '#c8102e', WHITE, 'polo');
const spain = d('plain', '#b1060f', '#ffc400', 'v');
const brazil = d('plain', '#ffdf00', '#009739', 'v');
const oranje = d('plain', '#ff6a13', WHITE);
const italy = d('plain', '#1456b8', WHITE, 'polo', '#c9a227');
const chelsea = d('plain', '#034694', WHITE, 'crew');
const arsenal = d('sleeves', '#d00027', WHITE);
const bayern = d('plain', '#c8102e', WHITE);

const k = (team: string, year: number, design: KitDesign): RetroKit => ({ team, year, design });

export const RETRO: Record<string, RetroKit> = {
  cristiano: k('Real Madrid', 2014, madrid),
  messi: k('Barcelona', 2011, barca),
  zidane: k('Real Madrid', 2002, madrid),
  ronaldinho: k('Barcelona', 2006, barca),
  maradona: k('Argentina', 1986, d('stripes', '#75aadb', WHITE, 'v')),
  cruyff: k('Países Bajos', 1974, oranje),
  henry: k('Arsenal', 2004, arsenal),
  iniesta: k('España', 2010, spain),
  ramos: k('Real Madrid', 2017, madrid),
  maldini: k('Milan', 2003, milan),
  robertocarlos: k('Real Madrid', 2002, madrid),
  beckham: k('Manchester United', 1999, united),
  kaka: k('Milan', 2007, milan),
  casillas: k('España', 2010, d('plain', '#00a86b', '#101014')),
  buffon: k('Italia', 2006, d('plain', '#c9c9ce', '#101014')),
  zlatan: k('Paris Saint-Germain', 2013, d('band', '#0a1f44', '#da291c', 'crew', WHITE)),
  drogba: k('Chelsea', 2012, chelsea),
  robben: k('Bayern', 2013, bayern),
  ozil: k('Real Madrid', 2012, madrid),
  rivaldo: k('Barcelona', 1999, d('halves', '#004d98', '#a50044', 'polo')),
  figo: k('Real Madrid', 2002, madrid),
  puyol: k('Barcelona', 2009, barca),
  pirlo: k('Italia', 2006, italy),
  totti: k('Roma', 2001, d('plain', '#8e1f2f', '#f0bc42', 'v')),
  delpiero: k('Juventus', 1996, d('stripes', '#101014', WHITE, 'polo')),
  seedorf: k('Milan', 2007, milan),
  cafu: k('Brasil', 2002, brazil),
  etoo: k('Barcelona', 2006, barca),
  rooney: k('Manchester United', 2008, united),
  gerrard: k('Liverpool', 2005, d('plain', '#c8102e', WHITE, 'v')),
  lampard: k('Chelsea', 2012, chelsea),
  vieira: k('Arsenal', 2004, arsenal),
  vanbasten: k('Países Bajos', 1988, oranje),
  gullit: k('Países Bajos', 1988, oranje),
  beckenbauer: k('Alemania Federal', 1974, d('plain', WHITE, '#101014', 'v')),
  kahn: k('Bayern', 2001, d('plain', '#8a8d91', '#101014')),
  torres: k('España', 2008, spain),
  villa: k('España', 2010, spain),
  cantona: k('Manchester United', 1996, united),
  ronaldo: k('Brasil', 2002, brazil),
  pele: k('Brasil', 1970, brazil),
  xavi: k('España', 2010, spain),
  raul: k('Real Madrid', 2002, madrid),
  distefano: k('Real Madrid', 1956, d('plain', WHITE, '#d9dde3', 'polo')),
};

export const retroOf = (id: string): RetroKit | undefined => (id.startsWith('leg:') ? RETRO[id.slice(4)] : undefined);
