import { describe, expect, it } from 'vitest';
import { matchPrices, nameScore } from './fantasyPrices';

const team = (id: number) => ({ id, name: `Equipo ${id}` });

describe('precios de LaLiga Fantasy', () => {
  it('entiende la lista de 2026-27, que solo manda el identificador del club', () => {
    const ours = ['Pedri', 'Raphinha', 'Lamine Yamal'].map((name, i) => ({ id: String(i), team: 'bar', name }));
    const theirs = ours.map((p) => ({ nickname: p.name, teamId: '4', marketValue: '5000000', positionId: '3' }));
    expect(matchPrices(ours, theirs)).toHaveLength(3);
  });

  it('reconoce nombres cortos, largos y con tildes', () => {
    expect(nameScore('Kylian Mbappé', { nickname: 'Mbappé', name: 'Kylian Mbappé Lottin' })).toBe(2);
    expect(nameScore('Raphinha', { nickname: 'Raphinha' })).toBe(3);
    expect(nameScore('Pedri', { nickname: 'Pedri', name: 'Pedro González López' })).toBe(3);
    expect(nameScore('Jude Bellingham', { nickname: 'Bellingham' })).toBe(2);
    expect(nameScore('Nico Williams', { nickname: 'Iñaki Williams' })).toBe(1);
    expect(nameScore('Jan Oblak', { nickname: 'Koke' })).toBe(0);
    expect(nameScore('Vinícius Júnior', { nickname: 'Vini Jr.' })).toBe(2);
    expect(nameScore('Abde Ezzalzouli', { nickname: 'Ez Abde' })).toBe(2);
    expect(nameScore('Álvaro García', { nickname: 'Al Ga' })).toBe(0);
  });

  it('empareja clubes por jugadores compartidos y no se equivoca con apellidos repetidos', () => {
    const ours = [
      { id: '1', team: 'ath', name: 'Nico Williams' },
      { id: '2', team: 'ath', name: 'Iñaki Williams' },
      { id: '3', team: 'ath', name: 'Unai Simón' },
      { id: '4', team: 'ath', name: 'Oihan Sancet' },
      { id: '5', team: 'rma', name: 'Kylian Mbappé' },
      { id: '6', team: 'rma', name: 'Vinícius Júnior' },
      { id: '7', team: 'rma', name: 'Thibaut Courtois' },
    ];
    const theirs = [
      { nickname: 'Nico Williams', team: team(5), marketValue: 60_000_000, positionId: 4 },
      { nickname: 'Iñaki Williams', team: team(5), marketValue: 20_000_000, positionId: 4 },
      { nickname: 'Unai Simón', team: team(5), marketValue: 25_000_000, positionId: 1 },
      { nickname: 'Sancet', name: 'Oihan Sancet', team: team(5), marketValue: '30000000', positionId: 3 },
      { nickname: 'Mbappé', name: 'Kylian Mbappé Lottin', team: team(15), marketValue: 150_000_000, positionId: 4 },
      { nickname: 'Vini Jr.', name: 'Vinícius José Paixão de Oliveira Júnior', team: team(15), marketValue: 120_000_000, positionId: 4 },
      { nickname: 'Courtois', team: team(15), marketValue: 40_000_000, positionId: 1 },
      { nickname: 'Xabi Alonso', team: team(15), marketValue: 1, positionId: 5 },
    ];
    const prices = Object.fromEntries(matchPrices(ours, theirs).map((p) => [p.id, p.value]));
    expect(prices).toMatchObject({ '1': 60_000_000, '2': 20_000_000, '3': 25_000_000, '4': 30_000_000, '5': 150_000_000, '7': 40_000_000 });
  });
});
