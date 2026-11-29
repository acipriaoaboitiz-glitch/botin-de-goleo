/* La colección de leyendas: los sobres se abren con las monedas de los juegos. Todo en el móvil. */
import { useStored } from './storage';

export interface Collection {
  /** Monedas gastadas en sobres */
  spent: number;
  cards: string[];
}

const EMPTY: Collection = { spent: 0, cards: [] };

export const useCollection = () => useStored('coleccion', EMPTY);
