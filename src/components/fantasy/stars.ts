import { createContext } from 'react';

/** Las estrellas de cada club: son las únicas cartas que se ven distintas. */
export const StarsContext = createContext<ReadonlySet<string>>(new Set());
