import { describe, expect, it } from 'vitest';
import { authMessage, readReturn, validEmail } from './authReturn';

describe('cuenta con correo', () => {
  it('reconoce la vuelta desde un correo y no confunde las rutas de la app', () => {
    expect(readReturn('#access_token=abc&refresh_token=x&type=signup')).toEqual({ kind: 'in', token: 'abc' });
    expect(readReturn('#access_token=abc&type=recovery')).toEqual({ kind: 'recovery', token: 'abc' });
    expect(readReturn('#error=access_denied&error_code=otp_expired&error_description=x')).toEqual({ kind: 'error', message: 'El enlace ha caducado: pide otro' });
    expect(readReturn('#/porra')).toBeUndefined();
    expect(readReturn('')).toBeUndefined();
  });

  it('traduce los motivos y valida el correo', () => {
    expect(authMessage('invalid_credentials')).toBe('Correo o contraseña incorrectos');
    expect(authMessage('algo_nuevo')).toBe('No se ha podido: inténtalo otra vez');
    expect([validEmail('a@b.es'), validEmail('a@b'), validEmail('sin arroba')]).toEqual([true, false, false]);
  });
});
