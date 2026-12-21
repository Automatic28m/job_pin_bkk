import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import lines from '../data/transit.json';
import { distanceKm } from '../lib/geo.js';
import { lineFeatures, nearestStation, parseTransitPrefs, stationFeatures, visibleLines } from '../lib/transit.js';

const station = (name, lat, lng) => ({ name, lat, lng });
const line = (id, stations) => ({ id, name: id.toUpperCase(), colour: '#112233', paths: [[[100.5, 13.7], [100.6, 13.8]]], stations });

describe('transit data', () => {
  it('has the 10 lines with every open station once', () => {
    expect(Object.fromEntries(lines.map(({ id, stations }) => [id, stations.length]))).toEqual({
      'bts-sukhumvit': 47, 'bts-silom': 14, 'bts-gold': 3,
      'mrt-blue': 38, 'mrt-purple': 16, 'mrt-yellow': 23, 'mrt-pink': 32,
      'srt-dark-red': 10, 'srt-light-red': 4, arl: 8,
    });
  });
  it('names every station, skips the station that never opened and fills names missing from the source', () => {
    const names = lines.flatMap(({ stations }) => stations.map(({ name }) => name));
    expect(names.every((name) => typeof name === 'string' && name.length > 1)).toBe(true);
    expect(names).not.toContain('Sena Ruam');
    expect(lines.find(({ id }) => id === 'bts-silom').stations.map(({ name }) => name).slice(0, 6))
      .toEqual(['National Stadium', 'Siam', 'Ratchadamri', 'Sala Daeng', 'Chong Nonsi', 'Saint Louis']);
  });
  it('keeps each station beside its own track, with no gap in the track', () => {
    for (const { id, paths, stations } of lines) {
      for (const path of paths) {
        for (let i = 1; i < path.length; i += 1) expect(distanceKm({ lng: path[i - 1][0], lat: path[i - 1][1] }, { lng: path[i][0], lat: path[i][1] }), id).toBeLessThan(5);
      }
      for (const stop of stations) {
        const closest = Math.min(...paths.flat().map(([lng, lat]) => distanceKm(stop, { lng, lat })));
        expect(closest, `${id} ${stop.name}`).toBeLessThan(0.5);
      }
    }
  });
  it('has a colour and a logo file for every line', () => {
    for (const { id, colour } of lines) {
      expect(colour).toMatch(/^#[0-9A-F]{6}$/);
      expect(existsSync(new URL(`../public/transit/${id}.svg`, import.meta.url)), id).toBe(true);
    }
  });
});

describe('stationFeatures', () => {
  it('gives each station the logo of its line', () => {
    const { features } = stationFeatures([line('a', [station('One', 13.7, 100.5), station('Two', 13.8, 100.5)])]);
    expect(features.map(({ properties }) => properties)).toEqual([
      { logo: 'a', colour: '#112233', label: 'One', offset: [0, 0], interchange: false },
      { logo: 'a', colour: '#112233', label: 'Two', offset: [0, 0], interchange: false },
    ]);
    expect(features[0].geometry).toEqual({ type: 'Point', coordinates: [100.5, 13.7] });
  });
  it('places logos side by side and writes the name once where lines share a station', () => {
    const { features } = stationFeatures([line('a', [station('Siam', 13.7456, 100.5341)]), line('b', [station('Siam', 13.7457, 100.5342)])]);
    expect(features.map(({ properties }) => [properties.logo, properties.label, properties.offset[0]])).toEqual([['a', 'Siam', -17], ['b', '', 17]]);
    expect(features[1].geometry).toEqual(features[0].geometry);
  });
  it('marks stations shared by lines as interchanges, so they stay on the zoomed-out map', () => {
    const { features } = stationFeatures([line('a', [station('Siam', 13.7456, 100.5341), station('Chit Lom', 13.744, 100.543)]), line('b', [station('Siam', 13.7457, 100.5342)])]);
    expect(features.map(({ properties }) => [properties.logo, properties.interchange])).toEqual([['a', true], ['b', true], ['a', false]]);
  });
  it('joins both names when a shared station is named differently', () => {
    const { features } = stationFeatures([line('a', [station('Asok', 13.7456, 100.5341)]), line('b', [station('Sukhumvit', 13.7457, 100.5342)])]);
    expect(features.map(({ properties }) => properties.label)).toEqual(['Asok / Sukhumvit', '']);
  });
});

describe('lineFeatures', () => {
  it('draws each path in the line colour', () => {
    expect(lineFeatures([line('a', [])]).features).toEqual([
      { type: 'Feature', properties: { id: 'a', colour: '#112233' }, geometry: { type: 'LineString', coordinates: [[100.5, 13.7], [100.6, 13.8]] } },
    ]);
  });
});

describe('nearestStation', () => {
  it('finds the closest station in the real data', () => {
    const result = nearestStation({ lat: 13.7442, lng: 100.5432 }, lines);
    expect(result.name).toBe('Chit Lom');
    expect(result.lines.map(({ id }) => id)).toEqual(['bts-sukhumvit']);
    expect(result.km).toBeLessThan(0.2);
  });
  it('lists every line that stops there', () => {
    expect(nearestStation({ lat: 13.7456, lng: 100.534 }, lines).lines.map(({ id }) => id)).toEqual(['bts-sukhumvit', 'bts-silom']);
  });
  it('treats the two Red Line platforms at Krung Thep Aphiwat as one station', () => {
    const { lat, lng } = lines.find(({ id }) => id === 'srt-light-red').stations[0];
    expect(nearestStation({ lat, lng }, lines)).toMatchObject({ name: 'Krung Thep Aphiwat', km: 0 });
    expect(nearestStation({ lat, lng }, lines).lines.map(({ id }) => id)).toEqual(['srt-dark-red', 'srt-light-red']);
  });
  it('returns null without stations', () => expect(nearestStation({ lat: 13.7, lng: 100.5 }, [])).toBeNull());
});

describe('transit preferences', () => {
  it('shows every line by default and after damaged data', () => {
    for (const text of [null, '', '{oops', '[]', 'null', '{"on":"yes","hidden":4}']) expect(parseTransitPrefs(text)).toEqual({ on: true, hidden: [] });
  });
  it('keeps saved choices', () => {
    expect(parseTransitPrefs('{"on":false,"hidden":["arl"]}')).toEqual({ on: false, hidden: ['arl'] });
  });
  it('hides one line, or all of them', () => {
    const all = [line('a', []), line('b', [])];
    expect(visibleLines(all, { on: true, hidden: ['a'] }).map(({ id }) => id)).toEqual(['b']);
    expect(visibleLines(all, { on: false, hidden: [] })).toEqual([]);
  });
});
