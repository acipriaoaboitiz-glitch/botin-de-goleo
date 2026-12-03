import type { PreviewKind } from '../components/GamePreview';

/* El color de cada juego: tiñe las luces del estadio mientras se juega y la ficha del menú. */
export const TINTS: Record<string, string> = {
  contrarreloj: '#ff2e4c', quesito: '#f5b73b', piramide: '#c084fc',
  carrera: '#f5b73b', bingo: '#38bdf8', trayectoria: '#00f58c',
  misterio: '#a78bfa', apellido: '#00f58c', impostor: '#ff5c74', once: '#60a5fa',
  conexiones: '#c084fc', top10: '#f5b73b', grid: '#00f58c', 'mayor-menor': '#38bdf8',
  penaltis: '#ff2e4c', falta: '#f5b73b', siete: '#f5b73b', naciones: '#38bdf8',
  'tres-en-raya': '#00f58c', buscaminas: '#ff5c74', 'menos-famoso': '#c084fc', cartas: '#f5b73b',
  pistas: '#38bdf8', cadena: '#00f58c', escudo: '#60a5fa', draft: '#f5b73b', crucigrama: '#00e5ff',
};

/** El dibujo de cada juego, el mismo del menú, para su cabecera */
export const ART: Record<string, PreviewKind> = {
  contrarreloj: 'contrarreloj', quesito: 'quesito', piramide: 'piramide', carrera: 'carrera', bingo: 'bingo',
  trayectoria: 'trayectoria', misterio: 'misterio', apellido: 'apellido', impostor: 'impostor', once: 'once',
  conexiones: 'conexiones', top10: 'top10', grid: 'grid', 'mayor-menor': 'mayor', penaltis: 'penaltis',
  falta: 'falta', siete: 'siete', naciones: 'naciones', 'tres-en-raya': 'tres', buscaminas: 'buscaminas',
  'menos-famoso': 'raro', cartas: 'cartas', pistas: 'pistas', cadena: 'cadena', escudo: 'escudo',
  draft: 'draft', crucigrama: 'crucigrama',
};

/** Qué juego es, según la dirección: «#/juegos/grid» es «grid». */
export const currentGame = () => {
  const [, section, game] = window.location.hash.split('?')[0].split('/');
  return section === 'draft' ? 'draft' : game ?? '';
};
