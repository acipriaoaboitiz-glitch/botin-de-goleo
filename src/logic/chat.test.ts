import { describe, expect, it } from 'vitest';
import { goalTime, timeline } from './chat';

describe('chat de la liga', () => {
  it('sitúa cada gol en su momento, contando el descanso', () => {
    const start = '2026-11-30T20:00:00Z';
    const after = (minute: string) => (goalTime(start, minute) - Date.parse(start)) / 60_000;
    expect([after("23'"), after("45'+2'"), after("46'"), after("90'+4'")]).toEqual([23, 47, 61, 109]);
  });

  it('mezcla mensajes y avisos por orden, sin avisos viejos ni del futuro', () => {
    const now = Date.parse('2026-11-30T22:00:00Z');
    const messages = [{ at: '2026-11-30T20:10:00Z' }, { at: '2026-11-01T10:00:00Z' }];
    const notices = [{ at: Date.parse('2026-11-30T20:05:00Z') }, { at: Date.parse('2026-11-20T00:00:00Z') }, { at: now + 60_000 }];
    const list = timeline(messages, notices, now);
    expect(list.map((e) => e.type)).toEqual(['message', 'notice', 'message']);
  });
});
