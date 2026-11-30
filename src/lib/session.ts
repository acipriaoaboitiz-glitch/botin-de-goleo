/*
 * Perfil y ligas. No hay correos ni contraseñas: al elegir nombre, el servidor
 * entrega una llave que se guarda solo en este dispositivo.
 */
import { useEffect } from 'react';
import { queueIntro } from './intro';
import { rpc } from './server';
import { useStored } from './storage';
import { invalidate, useRemote } from './useRemote';

export interface Session {
  id: string;
  name: string;
  token: string;
  /** Solo en las cuentas con correo */
  email?: string;
}

export interface League {
  id: string;
  name: string;
  code: string;
  owner: boolean;
  members: number;
  /** Saldo del fantasy en esa liga, en euros */
  balance: number;
  /** Con qué jugadores se juega su fantasy: una liga o 'world' */
  competition?: string;
}

export interface Me {
  id: string;
  name: string;
  leagues: League[];
}

export function useSession() {
  const [session, setSession] = useStored<Session | null>('session', null);
  const [leagueId, setLeagueId] = useStored<string | null>('league', null);
  const me = useRemote(session ? `me:${session.id}` : undefined, () => rpc<Me>('botin_me', { p_token: session!.token }));

  // La cuenta ya no existe en el servidor: se vuelve a empezar
  useEffect(() => {
    if (me.error === 'Sesión no válida') setSession(null);
  }, [me.error, setSession]);

  const leagues = me.data?.leagues ?? [];
  const league = leagues.find((l) => l.id === leagueId);

  /** Entra con la sesión que ha dado el servidor al iniciar sesión con correo. */
  const adopt = (next: Session) => {
    setSession(next);
    setLeagueId(null);
    invalidate();
  };
  const leave = () => {
    setSession(null);
    setLeagueId(null);
    invalidate();
  };
  const register = async (name: string) => {
    setSession(await rpc<Session>('botin_register', { p_name: name }));
    setLeagueId(null);
    invalidate();
  };
  const createLeague = async (name: string, competition = 'esp.1') => {
    const created = await rpc<{ id: string }>('botin_create_league', { p_token: session!.token, p_name: name, p_competition: competition });
    queueIntro(created.id);
    setLeagueId(created.id);
    invalidate();
  };
  /** Solo quien la creó: el servidor lo comprueba. */
  const deleteLeague = async (id: string) => {
    await rpc('botin_delete_league', { p_token: session!.token, p_league: id });
    setLeagueId(null);
    invalidate();
  };
  const joinLeague = async (code: string) => {
    const joined = await rpc<{ id: string }>('botin_join_league', { p_token: session!.token, p_code: code });
    // Si ya estabas dentro, tu plantilla no es nueva
    if (!leagues.some((l) => l.id === joined.id)) queueIntro(joined.id);
    setLeagueId(joined.id);
    invalidate();
  };

  return { session, me, leagues, league, leagueId, setLeagueId, register, createLeague, joinLeague, deleteLeague, adopt, leave };
}

/** Código de invitación que viene en el enlace (#/porra?liga=ABC123). */
export const invitedCode = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('liga')?.toUpperCase();

export const inviteLink = (code: string) => `${window.location.origin}${window.location.pathname}#/porra?liga=${code}`;
