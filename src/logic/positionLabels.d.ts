export const LINE: Record<string, string>;
export const BY_LINE: Record<string, string>;
export function readLabel(text: string): { spot: string; exact: boolean } | undefined;
export function readUefa(detailed: string): { spot: string; exact: boolean } | undefined;
export function splitPositions(raw: string): string[];
export function positionsFor(line: string, wiki: string[], uefa?: string): string;
