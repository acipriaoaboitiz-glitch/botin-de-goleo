import { beforeAll, describe, expect, it, vi } from 'vitest';

// Un servidor de mentira con la misma regla que el de verdad: por clave, gana el más reciente
const server: Record<string, { v: unknown; t: number }> = {};
vi.mock('./server', () => ({
  hasServer: true,
  rpc: vi.fn(async (name: string, args: { p_data?: typeof server }) => {
    if (name === 'botin_save_get') return structuredClone(server);
    for (const [k, e] of Object.entries(args.p_data ?? {})) if (e.t >= (server[k]?.t ?? 0)) server[k] = e;
  }),
}));

const mem = new Map<string, string>();
beforeAll(() => {
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => mem.set(k, v),
    removeItem: (k: string) => mem.delete(k),
    key: (i: number) => [...mem.keys()][i] ?? null,
    get length() {
      return mem.size;
    },
  });
  vi.stubGlobal('document', { addEventListener: () => {}, visibilityState: 'visible' });
  vi.stubGlobal('window', { addEventListener: () => {} });
});

describe('el progreso en la cuenta', () => {
  it('baja lo de la cuenta, sube lo que falta y lo nuevo, y no sube lo del dispositivo', async () => {
    vi.useFakeTimers();
    server['mi-equipo'] = { v: { shape: '4-4-2', at: {} }, t: 100 };
    mem.set('botin:v1:session', JSON.stringify({ id: 'u1', name: 'yo', token: 'x' }));
    mem.set('botin:v1:mi-equipo', JSON.stringify({ shape: '4-3-3', at: {} }));
    mem.set('botin:v1:draft-cups', '3');
    mem.set('botin:v1:draft-pestana', '"store"');
    mem.set('botin:v1:calendar-v2', JSON.stringify({ at: 1, data: [] }));
    const { startCloud, pull } = await import('./cloud');
    const storage = await import('./storage');
    startCloud();
    await pull();
    expect(storage.readStored('mi-equipo', null)).toEqual({ shape: '4-4-2', at: {} });
    await vi.advanceTimersByTimeAsync(2000);
    expect(server['draft-cups']?.v).toBe(3);
    expect(server['draft-pestana']).toBeUndefined();
    expect(server['calendar-v2']).toBeUndefined();
    // Un cambio después se sube con su hora
    storage.writeStored('draft-cups', 4);
    await vi.advanceTimersByTimeAsync(2000);
    expect(server['draft-cups'].v).toBe(4);
    expect(server['draft-cups'].t).toBeGreaterThan(100);
    vi.useRealTimers();
  });
});
