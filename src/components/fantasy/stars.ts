import { createContext } from 'react';

/** Las estrellas de cada club: son las únicas cartas que se ven distintas. */
export const StarsContext = createContext<ReadonlySet<string>>(new Set());

/** La media de cada jugador, para el color de su carta */
export const RatingsContext = createContext<Map<string, number>>(new Map());
