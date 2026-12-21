import { describe, expect, it } from 'vitest';
import data from '../data/transit-network.json';
import fares from '../data/fares.json';
import { buildNetwork, dijkstra, kShortestPaths, planTrip, stationRoutes } from '../lib/commute';
import { commuteCosts, countZones, routeFare } from '../lib/fares';

const network = buildNetwork(data);
const cheapest = (from, to) => stationRoutes(network, fares, from, to)[0];

describe('station network', () => {
  it('gives every station a fare system that has fares', () => {
    for (const station of data.stations) expect(fares.systems[station.system], station.id).toBeDefined();
  });

  it('has 26 BTS core stations', () => {
    expect(data.stations.filter((station) => station.zone === 'core')).toHaveLength(26);
  });

  it('closes the Blue Line loop at Tha Phra', () => {
    const route = cheapest('BL32', 'BL33');
    expect(route.legs).toHaveLength(1);
    expect(route.legs[0].stations).toEqual(['BL32', 'BL01', 'BL33']);
  });

  it('reaches the Pink Line branch through Muang Thong Thani', () => {
    expect(cheapest('PK11', 'MT01').legs[0].stations).toEqual(['PK11', 'PK10', 'MT01']);
  });

  it('can reach every station from every other station with a fare', () => {
    const ids = data.stations.map((station) => station.id);
    for (const from of ids) {
      for (const to of ids) {
        const route = stationRoutes(network, fares, from, to, 1)[0];
        expect(route, `${from} to ${to}`).toBeDefined();
        expect(Number.isInteger(route.fare) && route.fare >= 0, `${from} to ${to}`).toBe(true);
      }
    }
  });
});

describe('fares for a route', () => {
  it('prices BTS core trips by the number of stations', () => {
    expect(cheapest('CEN', 'E1').fare).toBe(17);
    expect(cheapest('N8', 'CEN').fare).toBe(43);
    expect(cheapest('CEN', 'W1').fare).toBe(17);
    expect(cheapest('S6', 'S8').fare).toBe(25);
  });

  it('keeps one BTS fare when changing line at Siam', () => {
    const route = stationRoutes(network, fares, 'S2', 'E4').find((option) => option.legs[0].system === 'bts-green');
    expect(route.legs).toHaveLength(1);
    expect(route.legs[0].lines).toEqual(['bts-silom', 'bts-sukhumvit']);
    expect(route.fare).toBe(40);
  });

  it('finds a cheaper MRT route when there is one', () => {
    expect(cheapest('S2', 'E4').fare).toBe(25);
  });

  it('adds the BMA extension fare and caps the total at 65 baht', () => {
    expect(cheapest('E10', 'E13').fare).toBe(22);
    expect(countZones(['N9', 'N8', 'N7'], network)).toEqual({ core: 1, extension: 1 });
    expect(cheapest('N24', 'CEN').fare).toBe(65);
  });

  it('keeps one Red Line fare when changing at Krung Thep Aphiwat', () => {
    const route = cheapest('RN10', 'RW02');
    expect(route.legs).toHaveLength(1);
    expect(route.fare).toBe(42);
  });

  it('takes off the MRT discount when changing between Purple and Blue at Tao Poon', () => {
    const segments = [
      { system: 'mrt-purple', stations: ['PP15', 'PP16'] },
      { system: 'mrt-blue', stations: ['BL10', 'BL11', 'BL12'] },
    ];
    const purple = fares.systems['mrt-purple'].rule;
    const purpleFare = purple.fares[purple.stations.indexOf('PP15')][purple.stations.indexOf('PP16')];
    const { fare, legs } = routeFare(segments, network, fares);
    expect(legs[1].discount).toBe(14);
    expect(fare).toBe(purpleFare + 20 - 14);
  });

  it('charges a new fare when walking to another operator', () => {
    const route = cheapest('E3', 'BL21');
    expect(route.legs.map((leg) => leg.system)).toEqual(['bts-green', 'mrt-blue']);
    expect(route.fare).toBe(17 + 17);
  });

  it('marks fares from sources the operator has not confirmed', () => {
    expect(cheapest('CEN', 'E1').legs[0].unverified).toBe(true);
    expect(cheapest('E10', 'E13').legs[0].unverified).toBe(false);
    expect(cheapest('BL01', 'BL05').legs[0].unverified).toBe(false);
  });
});

describe('route search', () => {
  const line = new Map([
    ['A', [{ to: 'B', minutes: 1 }, { to: 'C', minutes: 5 }]],
    ['B', [{ to: 'C', minutes: 1 }, { to: 'D', minutes: 4 }]],
    ['C', [{ to: 'D', minutes: 1 }]],
  ]);
  const neighbours = (id) => line.get(id) ?? [];

  it('finds the quickest path', () => {
    expect(dijkstra(neighbours, 'A', 'D')).toEqual({ path: ['A', 'B', 'C', 'D'], minutes: 3 });
  });

  it('lists the next quickest loopless paths in order', () => {
    const paths = kShortestPaths(neighbours, 'A', 'D', 5).map(({ path, minutes }) => `${path.join('')} ${minutes}`);
    expect(paths).toEqual(['ABCD 3', 'ABD 5', 'ACD 6']);
  });
});

describe('trip between two places', () => {
  const asok = data.stations.find((station) => station.id === 'E4');
  const moChit = data.stations.find((station) => station.id === 'N8');

  it('walks when both places are next to each other', () => {
    const trip = planTrip(network, fares, asok, { lat: asok.lat + 0.001, lng: asok.lng });
    expect(trip.cheapest.walkOnly).toBe(true);
    expect(trip.cheapest.fare).toBe(0);
  });

  it('returns a cheapest route that is never dearer than the fastest one', () => {
    const trip = planTrip(network, fares, asok, moChit);
    expect(trip.cheapest.fare).toBeLessThanOrEqual(trip.fastest.fare);
    expect(trip.fastest.totalMinutes).toBeLessThanOrEqual(trip.cheapest.totalMinutes);
    expect(trip.cheapest.fare).toBeGreaterThan(0);
  });

  it('warns when a place is far from every station', () => {
    const trip = planTrip(network, fares, { lat: 13.95, lng: 100.9 }, asok);
    expect(trip.farStart).toBe(true);
  });
});

describe('commute costs', () => {
  it('turns a one-way fare into day, week, month and year totals', () => {
    expect(commuteCosts(43, 5)).toEqual({ oneWay: 43, day: 86, week: 430, month: 1863, year: 22360 });
  });
});
