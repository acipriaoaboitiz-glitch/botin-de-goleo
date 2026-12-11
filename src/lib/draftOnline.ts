/* Los partidos online del draft: tu equipo se publica en el servidor y otros juegan contra él. */
import type { GamePlayer } from '../data/pools';
import { rpc } from './server';

/** Un titular tal como se publica: la carta entera y su media, para verlo igual en otro móvil */
export interface PublishedCard {
  slot: string;
  rating: number;
  card: GamePlayer;
}

export interface PublishedTeam {
  shape: string;
  xi: PublishedCard[];
}

export interface Opponent {
  code: string;
  name: string;
  team: PublishedTeam;
  rating: number;
  chemistry: number;
  points: number;
}

export interface OnlineRecord {
  code: string;
  points: number;
  wins: number;
  losses: number;
}

export interface Board {
  top: { name: string; points: number; wins: number; losses: number; rating: number; me: boolean }[];
  rank: number;
  /** Los últimos que han jugado contra tu equipo */
  against: { name: string; mine: number; theirs: number; won: boolean; shootout: string | null; played_at: string }[];
}

export const publishTeam = (token: string, team: PublishedTeam, rating: number, chemistry: number) =>
  rpc<OnlineRecord>('botin_draft_publish', { p_token: token, p_team: team, p_rating: rating, p_chemistry: chemistry });

export const teamByCode = (token: string, code: string) => rpc<Opponent | null>('botin_draft_team', { p_token: token, p_code: code });

export const randomOpponent = (token: string) => rpc<Opponent | null>('botin_draft_opponent', { p_token: token });

export const reportGame = (token: string, code: string, mine: number, theirs: number, won: boolean, shootout?: [number, number]) =>
  rpc<OnlineRecord & { counted: boolean }>('botin_draft_report', { p_token: token, p_code: code, p_mine: mine, p_theirs: theirs, p_won: won, p_shootout: shootout ? shootout.join('-') : null });

export const boardOf = (token: string) => rpc<Board>('botin_draft_board', { p_token: token });

/** El enlace para retar a un amigo: abre la app directamente contra tu equipo */
export const challengeLink = (code: string) => `${window.location.origin}${window.location.pathname}#/draft/online?reto=${code}`;

/** El código que llega en el enlace, si lo hay */
export const challengeInLink = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('reto')?.toUpperCase() ?? undefined;
