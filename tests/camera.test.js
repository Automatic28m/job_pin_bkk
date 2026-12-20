import { describe, expect, test } from 'vitest';
import { angleAround, directionName, flatPixel, normalizeBearing, snapToNorth, twistAfterSlack } from '../lib/camera.js';
import { MAP } from '../lib/config.js';
import jobs from '../data/jobs.json';
import { isMapped } from '../lib/geo.js';

describe('camera', () => {
  test('keeps bearings within one turn', () => {
    expect([0, 190, -190, 360, 540, 725].map(normalizeBearing)).toEqual([0, -170, 170, 0, -180, 5]);
  });

  test('settles on north only when close to it', () => {
    expect([6.9, -6.9, 354, 7, -8, 180].map(snapToNorth)).toEqual([0, 0, 0, 7, -8, -180]);
  });

  test('measures clockwise angles on the screen', () => {
    const centre = { x: 10, y: 10 };
    expect(angleAround(centre, { x: 20, y: 10 })).toBe(0);
    expect(angleAround(centre, { x: 10, y: 20 })).toBe(90);
  });

  test('names the direction the map faces', () => {
    expect([0, 44, 90, -90, 180, -22, -23].map(directionName)).toEqual(['north', 'northeast', 'east', 'west', 'south', 'north', 'northwest']);
  });

  test('ignores a slight twist and then continues smoothly', () => {
    expect([0, 8, -8, 9, -20].map(twistAfterSlack)).toEqual([0, 0, 0, 1, -12]);
  });

  test('places points like the map does', () => {
    expect(flatPixel({ lng: 0, lat: 0 }, 0)).toEqual({ x: 256, y: 256 });
    const [south, north] = [flatPixel({ lng: 100, lat: 13 }, 10), flatPixel({ lng: 100, lat: 14 }, 10)];
    expect(north.y).toBeLessThan(south.y);
  });

  test('the city view contains every mapped job', () => {
    const [[west, south], [east, north]] = MAP.city.bounds;
    const outside = jobs.filter(isMapped).filter(({ location: { lat, lng } }) => lng < west || lng > east || lat < south || lat > north);
    expect(outside).toEqual([]);
  });
});
