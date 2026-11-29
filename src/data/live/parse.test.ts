import { describe, expect, it } from 'vitest';
import { parseClub, parseMatches, parseResults, parseScorers, parseSquad } from './parse';

// Fragmentos con el mismo formato que las páginas reales (29-11-2026)

describe('lector de Wikipedia', () => {
  it('lee la matriz de resultados e ignora derbis sin jugar', () => {
    const { results, updated } = parseResults(`
|update=28 November 2026
| match_ALA_ATH = [[Basque football derbies|a]]
| match_ALA_ATM = 1–2
| match_ALA_BAR =
| match_BAR_RMA = [[El Clásico|1–2]]
`);
    expect(results).toEqual({ 'ala-atm': [1, 2], 'bar-rma': [1, 2] });
    expect(updated).toBe('28 November 2026');
  });

  it('lee la plantilla actual sin cedidos', () => {
    const squad = parseSquad(`
===Current squad===
{{Fs start}}
{{Fs player|no=1|pos=GK|nat=BEL|name=[[Thibaut Courtois]]}}
{{Fs player|no=2|pos=DF|nat=ESP|name=[[Raúl Asencio (footballer, born 2003)|Raúl Asencio]]}}
{{Fs player|no=7|pos=FW|nat=BRA|name=[[Vinícius Júnior]]|other=[[Captain|vice-captain]]}}
{{Fs player|no=30|pos=FW|nat=ARG|name=[[Franco Mastantuono]]|other=at [[ACF Fiorentina|Fiorentina]] until 30 June 2027}}
{{Fs end}}
===Retired numbers===
{{Fs player|no=99|pos=FW|nat=ESP|name=[[Otro]]}}
`);
    expect(squad.map((p) => [p.no, p.name, p.role, p.nat])).toEqual([
      [1, 'Thibaut Courtois', 'POR', 'BEL'],
      [2, 'Raúl Asencio', 'DEF', 'ESP'],
      [7, 'Vinícius Júnior', 'DEL', 'BRA'],
    ]);
    expect(squad[1].title).toBe('Raúl Asencio (footballer, born 2003)');
  });

  it('lee escudo, estadio, entrenador y camiseta', () => {
    const info = parseClub(`
| image = Real Madrid CF.svg
| stadium = [[Bernabéu Stadium|Santiago Bernabéu]]
| manager = [[José Mourinho]]
| current = 2026–27 Real Madrid CF season
| pattern_la1 = _realmadrid2627h
| pattern_b1 = _realmadrid2627h
| pattern_ra1 = _realmadrid2627h
| leftarm1 = FFFFFF
| body1 = FFFFFF
| rightarm1 = FFFFFF
`);
    expect(info).toMatchObject({
      crestFile: 'Real Madrid CF.svg',
      stadium: 'Santiago Bernabéu',
      coach: 'José Mourinho',
      season: '2026–27 Real Madrid CF season',
      home: { b: '_realmadrid2627h', body: '#FFFFFF' },
    });
    expect(info.away).toBeUndefined();
  });

  it('lee goles, penaltis, tarjetas y autogoles solo de la sección La Liga', () => {
    const matches = parseMatches(`
===Copa del Rey===
{{football box collapsible|team1=Elche|team2=Barcelona|score=9–9}}
===La Liga===
====Matches====
{{football box collapsible
|round      = 2
|date       = 23 August 2026
|time       = 21:30 [[Central European Summer Time|CEST]] ([[UTC+02:00|UTC+2]])
|team1      = [[Elche CF|Elche]]
|score      = 1–5
|team2      = Barcelona
|goals1     =
*[[Ali Houary|Houary]] {{yel|33}}
*[[Pau Cubarsí|Cubarsí]] {{goal|50|o.g.}}
|goals2     =
*[[Raphinha]] {{goal|14|pen.|67}}
*[[Karim Adeyemi|Adeyemi]] {{goal|45+3}}
*[[Fermín López|Fermín]] {{goal|71||79}} {{sent off|0|88}}
}}
{{footballbox collapsible
|date = 6 December 2026
|time = --:-- [[Central European Time|CET]] ([[UTC+01:00|UTC+1]])
|round = 15
|team1 = Osasuna
|score =
|team2 = [[Elche CF]]
}}
===Copa del Rey===
{{football box collapsible|team1=Elche|team2=Getafe|score=1–0}}
`);
    expect(matches).toHaveLength(2);
    const [first, second] = matches;
    expect(first).toMatchObject({ home: 'elc', away: 'bar', round: 2, date: '2026-08-23', score: [1, 5] });
    expect(first.kickoff).toBe('2026-08-23T19:30:00.000Z');
    const find = (label: string) => first.events.find((e) => e.label === label)!;
    expect(find('Houary')).toMatchObject({ team: 'elc', yellow: 1, goals: 0 });
    expect(find('Cubarsí')).toMatchObject({ team: 'bar', ownGoals: 1, goals: 0 });
    expect(find('Raphinha')).toMatchObject({ team: 'bar', goals: 2 });
    expect(find('Adeyemi').goals).toBe(1);
    expect(find('Fermín')).toMatchObject({ goals: 2, red: 1 });
    expect(second.kickoff).toBeUndefined();
    expect(second).toMatchObject({ home: 'osa', away: 'elc', score: undefined, events: [] });
  });

  it('lee la tabla de goleadores con celdas compartidas', () => {
    const scorers = parseScorers(`
===Top goalscorers===
{| class="wikitable"
!Rank
!Player
!Club
!Goals<ref>x</ref>
|-
|1
|align="left"|{{#invoke:flag|icon|BRA}} [[Raphinha]]
|align="left"|Barcelona
|15
|-
|rowspan="2"|7
|align="left"|{{#invoke:flag|icon|ESP}} [[Sergio Camello]]
|align="left"|Rayo Vallecano
|rowspan="2"|7
|-
|align="left"|{{#invoke:flag|icon|ESP}} [[Álex Baena]]
|align="left"|{{nobreak|Atlético Madrid}}
|}
`);
    expect(scorers.map((s) => [s.name, s.team, s.goals])).toEqual([
      ['Raphinha', 'bar', 15],
      ['Sergio Camello', 'ray', 7],
      ['Álex Baena', 'atm', 7],
    ]);
  });
});
