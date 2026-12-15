/*
 * Cuenta con correo y contraseña (Supabase Auth). Solo sirve para demostrar quién
 * eres: a cambio, el servidor del juego entrega la misma clase de llave que usa
 * todo lo demás (`botin_account`), y la sesión de correo no se guarda.
 */
import { authMessage, readReturn } from '../logic/authReturn';
import { authRequest, rpc } from './server';
import type { Session } from './session';

interface AuthUser {
  email?: string;
  user_metadata?: { name?: string };
}
interface AuthResponse extends AuthUser {
  access_token?: string;
  user?: AuthUser;
  error_code?: string;
  code?: string | number;
}

/** Si se llega desde un correo, se recoge antes de que las rutas lean la dirección. */
export const returned = typeof window === 'undefined' ? undefined : readReturn(window.location.hash);
if (returned) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/liga`);

const back = () => encodeURIComponent(`${window.location.origin}/`);

async function auth(path: string, body: unknown, options: { method?: string; token?: string } = {}): Promise<AuthResponse> {
  const { ok, data } = await authRequest<AuthResponse>(path, body, options);
  if (!ok) throw new Error(authMessage(String(data.error_code ?? data.code ?? '')));
  return data;
}

/** Cambia la sesión de correo por la llave del juego. Con `link`, la cuenta de este móvil se queda con sus ligas. */
async function enter(access: string, user: AuthUser | undefined, link?: string): Promise<Session> {
  const name = user?.user_metadata?.name ?? user?.email?.split('@')[0] ?? '';
  const session = await rpc<Session>('botin_account', { p_name: name, p_token: link ?? null }, access);
  return { ...session, email: user?.email };
}

/** Entrar: lo comprueba el servidor del juego (también las cuentas antiguas de Supabase Auth), sin correos de por medio. */
export async function signIn(email: string, password: string, _link?: string): Promise<Session> {
  return rpc<Session>('botin_login', { p_email: email.trim(), p_password: password });
}

/** Crear cuenta: al momento, sin correo de confirmación. Con `link`, la cuenta de este móvil se queda con sus ligas. */
export async function signUp(email: string, password: string, name: string, link?: string): Promise<Session | 'confirm'> {
  return rpc<Session>('botin_signup', { p_email: email.trim(), p_password: password, p_name: name.trim(), p_token: link ?? null });
}

export const askReset = (email: string) => auth(`recover?redirect_to=${back()}`, { email: email.trim() });

/** Tras volver desde el enlace de confirmación o de contraseña olvidada. */
export async function enterWith(access: string, link?: string): Promise<Session> {
  return enter(access, await auth('user', undefined, { method: 'GET', token: access }), link);
}

export async function newPassword(access: string, password: string, link?: string): Promise<Session> {
  const user = await auth('user', { password }, { method: 'PUT', token: access });
  return enter(access, user, link);
}

export const signOut = (token: string) => rpc('botin_logout', { p_token: token });
