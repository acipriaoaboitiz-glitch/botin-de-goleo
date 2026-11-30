/* Lo que trae la dirección al volver desde un correo de la cuenta, y los motivos de error en español. */

export type AuthReturn =
  | { kind: 'in'; token: string }
  | { kind: 'recovery'; token: string }
  | { kind: 'error'; message: string };

/** Los enlaces de correo vuelven con `#access_token=…&type=…` (o `#error=…`). Las rutas de la app son `#/algo`. */
export function readReturn(hash: string): AuthReturn | undefined {
  if (!/^#(access_token|error)=|^#.*&(access_token|error_description)=/.test(hash)) return undefined;
  const data = new URLSearchParams(hash.slice(1));
  const token = data.get('access_token');
  if (token) return { kind: data.get('type') === 'recovery' ? 'recovery' : 'in', token };
  return { kind: 'error', message: authMessage(data.get('error_code') ?? '') };
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos',
  user_already_exists: 'Ya hay una cuenta con ese correo',
  email_exists: 'Ya hay una cuenta con ese correo',
  email_not_confirmed: 'Confirma tu correo antes de entrar',
  weak_password: 'La contraseña es demasiado débil',
  same_password: 'La contraseña nueva tiene que ser distinta',
  email_address_invalid: 'Ese correo no vale',
  validation_failed: 'Ese correo no vale',
  over_email_send_rate_limit: 'Se han enviado demasiados correos: prueba más tarde',
  over_request_rate_limit: 'Demasiados intentos: prueba más tarde',
  signup_disabled: 'Ahora mismo no se admiten cuentas nuevas',
  otp_expired: 'El enlace ha caducado: pide otro',
};

export const authMessage = (code: string): string => MESSAGES[code] ?? 'No se ha podido: inténtalo otra vez';

export const AUTH_MESSAGES = [...new Set([...Object.values(MESSAGES), authMessage('')])];

export const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
export const MIN_PASSWORD = 8;
