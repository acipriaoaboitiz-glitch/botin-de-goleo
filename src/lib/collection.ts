/* La colección de cartas: está en el servidor, en la cartera de cada cuenta (ver wallet.ts). */
import { useWallet } from './wallet';

export interface Collection {
  cards: string[];
}

/** Solo lectura: las cartas entran al abrir sobres en el servidor (`openOnServer`) */
export function useCollection(): [Collection] {
  const { cards } = useWallet();
  return [{ cards }];
}
