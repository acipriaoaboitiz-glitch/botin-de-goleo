import { describe, expect, it } from 'vitest';
import { redirectTarget } from './redirect';

const old = { hostname: 'botin-de-goleo.vercel.app', pathname: '/', search: '', hash: '#/porra?liga=ABC123' };

describe('redirectTarget', () => {
  it('manda a la dirección nueva conservando la invitación', () => {
    expect(redirectTarget(old, null)).toBe('https://botindegoleo.vercel.app/#/porra?liga=ABC123');
    expect(redirectTarget(old, 'null')).toBe('https://botindegoleo.vercel.app/#/porra?liga=ABC123');
  });

  it('no mueve a quien ya tiene cuenta en la antigua', () => {
    expect(redirectTarget(old, '{"id":"1"}')).toBeNull();
  });

  it('no hace nada en la nueva ni en local', () => {
    expect(redirectTarget({ ...old, hostname: 'botindegoleo.vercel.app' }, null)).toBeNull();
    expect(redirectTarget({ ...old, hostname: 'localhost' }, null)).toBeNull();
  });
});
