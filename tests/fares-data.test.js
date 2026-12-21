import { describe, expect, it } from 'vitest';
import fares from '../data/fares.json';

const matrices = Object.entries(fares.systems).filter(([, system]) => system.rule.type === 'matrix');

describe('fare data', () => {
  it('gives every system a source and the date it was checked', () => {
    for (const system of Object.values(fares.systems)) {
      expect(system.source.url).toMatch(/^https:\/\//);
      expect(system.rule.core?.source?.url ?? system.source.url).toMatch(/^https:\/\//);
      expect(system.source.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it.each(matrices)('%s has a square table with the same fare in both directions', (_, { rule }) => {
    const size = rule.stations.length;
    expect(new Set(rule.stations).size).toBe(size);
    expect(rule.fares).toHaveLength(size);
    rule.fares.forEach((row, from) => {
      expect(row).toHaveLength(size);
      row.forEach((fare, to) => {
        expect(Number.isInteger(fare) && fare > 0 && fare <= 45).toBe(true);
        expect(fare).toBe(rule.fares[to][from]);
      });
    });
  });

  it('matches spot checks against the published tables', () => {
    const fare = (id, from, to) => {
      const { rule } = fares.systems[id];
      return rule.fares[rule.stations.indexOf(from)][rule.stations.indexOf(to)];
    };
    expect(fare('mrt-purple', 'PP01', 'PP16')).toBe(42);
    expect(fare('mrt-purple', 'PP06', 'PP16')).toBe(41);
    expect(fare('mrt-yellow', 'YL01', 'YL09')).toBe(42);
    expect(fare('mrt-yellow', 'YL16', 'YL23')).toBe(43);
    expect(fare('mrt-pink', 'PK10', 'MT01')).toBe(21);
    expect(fare('mrt-pink', 'PK29', 'PK30')).toBe(18);
    expect(fare('srt-red', 'Bang Son', 'Rangsit')).toBe(42);
    expect(fares.systems['mrt-blue'].rule.fares.at(-1)).toBe(44);
    const extension = fares.systems['bts-green'].rule.extension.fares;
    expect([extension[0], extension[1], extension[5], extension[12], extension.at(-1)]).toEqual([17, 17, 27, 44, 45]);
    expect(fares.systems['bts-green'].rule.combinedMax).toBe(65);
    expect(fares.systems['bts-green'].rule.core.fares).toEqual([17, 25, 28, 32, 35, 40, 43, 47]);
    expect(fares.systems['bts-gold'].rule.fare).toBe(17);
    expect(fare('arl', 'Phaya Thai', 'Suvarnabhumi')).toBe(45);
    expect(fare('arl', 'Makkasan', 'Hua Mak')).toBe(20);
  });
});
