/* Llamadas al servidor del juego. Todo pasa por funciones: no hay acceso directo a tablas. */

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const hasServer = !!URL && !!KEY;

/** Llamada a las cuentas de correo (Supabase Auth). */
export async function authRequest<T>(path: string, body: unknown, { method = 'POST', token }: { method?: string; token?: string } = {}) {
  let response: Response;
  try {
    response = await fetch(`${URL}/auth/v1/${path}`, {
      method,
      headers: { apikey: KEY!, authorization: `Bearer ${token ?? KEY}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Sin conexión con el servidor');
  }
  const data = (await response.json().catch(() => ({}))) as T;
  return { ok: response.ok, data };
}

/** `token`: la sesión de correo, solo para las funciones que la piden. */
export async function rpc<T = void>(name: string, args: Record<string, unknown> = {}, token?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: KEY!, authorization: `Bearer ${token ?? KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify(args),
    });
  } catch {
    throw new Error('Sin conexión con el servidor');
  }
  const text = await response.text();
  if (!response.ok) {
    let message = 'El servidor no ha podido hacerlo';
    try {
      const body = JSON.parse(text) as { code?: string; message?: string };
      // P0001: mensaje escrito por nosotros para enseñarlo tal cual
      if (body.code === 'P0001' && body.message) message = body.message;
    } catch {
      /* respuesta sin formato */
    }
    throw new Error(message);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}
