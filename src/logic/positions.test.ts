import { describe, expect, it } from 'vitest';
import legends from '../data/legends.json';
import { fitOf, parsePositions, positionsOf, sameFlank, sideSpots, upFront } from './positions';
import { positionsFor, readLabel, splitPositions } from './positionLabels.js';

const read = (line: string, wiki: string, uefa?: string) => positionsFor(line, splitPositions(wiki), uefa);

describe('de la ficha al puesto', () => {
  it('entiende los lados y los tipos de centrocampista', () => {
    expect(readLabel('Right-back')?.spot).toBe('LD');
    expect(readLabel('left winger')?.spot).toBe('EI');
    expect(readLabel('Defensive midfielder')?.spot).toBe('MCD');
    expect(readLabel('Centre-back')?.spot).toBe('DFC');
    expect(readLabel('Striker')?.spot).toBe('DC');
    expect(readLabel('Forward')?.exact).toBe(false);
  });

  it('quita enlaces y referencias del campo', () => {
    expect(splitPositions('[[Fullback (association football)|Right-back]], [[midfielder]]<ref>{{cite web|a=b}}</ref>')).toEqual(['Right-back', 'midfielder']);
  });

  it('manda lo concreto de su línea y la UEFA concreta lo vago', () => {
    expect(read('DEF', 'Right-back, midfielder', 'FULL_BACK').split(',')[0]).toBe('LD');
    expect(read('DEL', 'Forward', 'STRIKER')).toBe('DC');
    expect(read('DEL', 'Forward, left winger')).toBe('EI');
    expect(read('MED', 'Defensive midfielder')).toBe('MCD');
    expect(read('MED', 'Midfielder', 'CENTRAL_MIDFIELDER')).toBe('MC');
    expect(read('MED', 'right-back, central midfielder')).toBe('MC,LD');
  });

  it('un portero solo es portero', () => {
    expect(read('POR', 'Goalkeeper')).toBe('POR');
    expect(read('POR', 'Midfielder')).toBe('POR');
    expect(read('DEF', 'Goalkeeper')).toBe('DFC');
  });
});

describe('la carta y la línea', () => {
  it('un delantero no sale en la carta de centrocampista ni de lateral', () => {
    expect(upFront(parsePositions('MCO'), 'DEL')).toEqual({ main: 'DC', natural: ['DC'], other: ['MCO'] });
    expect(upFront(parsePositions('MC,ED'), 'DEL')).toEqual({ main: 'ED', natural: ['ED'], other: ['MC'] });
    expect(upFront(parsePositions('LD'), 'MED').main).toBe('LD');
  });
  it('Luis Díaz es extremo izquierdo', () => {
    expect(fitOf(positionsOf({ id: '257390', position: 'DEL' }), 'EI')).toBe('green');
  });
});

describe('verde, naranja y rojo', () => {
  const striker = parsePositions('DC');

  it('el delantero centro va en verde de DC, en naranja de extremo y en rojo fuera de su línea', () => {
    expect(fitOf(striker, 'DC')).toBe('green');
    expect(fitOf(striker, 'ED')).toBe('orange');
    expect(fitOf(striker, 'EI')).toBe('orange');
    for (const spot of ['MC', 'MCO', 'DFC', 'LD', 'POR'] as const) expect(fitOf(striker, spot)).toBe('red');
  });

  it('un centrocampista se mueve en naranja por el medio', () => {
    const pivot = parsePositions('MCD');
    for (const spot of ['MC', 'MCO', 'MD', 'MI'] as const) expect(fitOf(pivot, spot)).toBe('orange');
    expect(fitOf(pivot, 'DFC')).toBe('orange');
    expect(fitOf(pivot, 'LD')).toBe('red');
  });

  it('cualquiera de los puestos que juega va en verde; la banda con su extremo, en naranja', () => {
    expect(fitOf(parsePositions('MC,LD'), 'LD')).toBe('green');
    expect(fitOf(parsePositions('ED'), 'MD')).toBe('orange');
    expect(fitOf(parsePositions('ED'), 'MI')).toBe('red');
  });

  it('sin lado conocido vale por los dos, y la carta lleva al costado los demás puestos, hasta tres', () => {
    const winger = parsePositions('ED/EI,MCO');
    expect(fitOf(winger, 'EI')).toBe('green');
    expect(sideSpots(winger)).toEqual(['EI', 'MCO']);
    expect(sideSpots(parsePositions('DC'))).toEqual([]);
    expect(sideSpots(parsePositions('MC,LD,LI,MCD,MCO'))).toHaveLength(3);
  });

  it('nadie de campo se pone los guantes y el portero no sale de la portería', () => {
    expect(fitOf(parsePositions('POR'), 'DFC')).toBe('red');
    expect(fitOf(parsePositions('DFC'), 'POR')).toBe('red');
  });

  it('todas las leyendas tienen su puesto, de la línea que dice el juego o de una que jugaron', () => {
    for (const legend of legends.players) {
      const found = positionsOf({ id: `leg:${legend.id}`, position: legend.position as 'DEL' });
      expect(found.main).toBeDefined();
      expect(legend.position === 'POR').toBe(found.main === 'POR');
    }
    expect(positionsOf({ id: 'leg:maldini', position: 'DEF' }).other).toContain('LI');
  });

  it('un extremo que figura como centrocampista va de medio por su banda', () => {
    expect(read('MED', 'Right winger')).toBe('MD');
    expect(read('MED', '', 'WINGER')).toBe('MD/MI');
    expect(read('DEL', 'Right winger')).toBe('ED');
  });

  it('sin datos, el puesto sale de la línea', () => {
    expect(positionsOf({ id: 'no-existe', position: 'DEF' }).main).toBe('DFC');
  });
});

describe('las bandas', () => {
  it('un EI juega también de MI, un MD de ED, y al revés', () => {
    expect(sameFlank(parsePositions('EI')).other).toEqual(['MI']);
    expect(sameFlank(parsePositions('MD,MC')).other).toEqual(['MC', 'ED']);
    expect(sameFlank(parsePositions('DC,EI')).other).toEqual(['EI', 'MI']);
    expect(sameFlank(parsePositions('EI,MI,DC')).other).toEqual(['MI', 'DC']);
    expect(sameFlank(parsePositions('DFC')).other).toEqual([]);
  });

  it('un MCD juega también de MC', () => {
    expect(sameFlank(parsePositions('MCD')).other).toEqual(['MC']);
    expect(sameFlank(parsePositions('MCD,MC')).other).toEqual(['MC']);
    expect(fitOf(sameFlank(parsePositions('MCD')), 'MC')).toBe('green');
    const rice = positionsOf({ id: '238262', position: 'MED' as never });
    expect(rice.main).toBe('MCD');
    expect(rice.other).toContain('MC');
  });
});

describe('central de mediocentro', () => {
  it('un DFC de MCD sale en naranja', () => {
    expect(fitOf(parsePositions('DFC'), 'MCD')).toBe('orange');
    expect(fitOf(parsePositions('LD'), 'MCD')).toBe('red');
    expect(fitOf(parsePositions('DFC'), 'MCO')).toBe('red');
  });
  it('un MCD de DFC sale en naranja', () => {
    expect(fitOf(parsePositions('MCD'), 'DFC')).toBe('orange');
    expect(fitOf(parsePositions('MC'), 'DFC')).toBe('red');
  });
});
