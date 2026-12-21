// Train routes between two places: candidate routes by travel time (Yen's k shortest
// loopless paths over Dijkstra), then priced with the standard fare of each system.
import { distanceKm } from './geo';
import { routeFare } from './fares';

export const COMMUTE = { searchKm: 2, stationsPerEnd: 3, routesPerPair: 5, walkMetresPerMinute: 80, walkDetour: 1.3 };

const node = (line, station) => `${line}|${station}`;
const stationOf = (id) => id.slice(id.indexOf('|') + 1);
const lineOf = (id) => id.slice(0, id.indexOf('|'));

/** Graph of (line, station) nodes: rides between neighbouring stations, line changes inside a station, and walks between stations. */
export function buildNetwork(data) {
  const byId = new Map(data.stations.map((station) => [station.id, station]));
  const edges = new Map();
  const add = (from, to, minutes, kind) => {
    if (!edges.has(from)) edges.set(from, []);
    edges.get(from).push({ to, minutes, kind });
  };
  for (const line of data.lines) {
    for (const [a, b] of line.links) {
      add(node(line.id, a), node(line.id, b), data.minutesPerStation, 'ride');
      add(node(line.id, b), node(line.id, a), data.minutesPerStation, 'ride');
    }
  }
  for (const station of data.stations) {
    for (const a of station.lines) {
      for (const b of station.lines) {
        if (a !== b) add(node(a, station.id), node(b, station.id), data.changes[station.id] ?? data.defaultChangeMinutes, 'change');
      }
    }
  }
  for (const { from, to, minutes } of data.transfers) {
    for (const a of byId.get(from).lines) {
      for (const b of byId.get(to).lines) {
        add(node(a, from), node(b, to), minutes, 'walk');
        add(node(b, to), node(a, from), minutes, 'walk');
      }
    }
  }
  const systemOfLine = new Map(data.lines.map((line) => [line.id, line.system]));
  return { data, byId, edges, systemOfLine, stations: data.stations };
}

/** Adds a start node joined to every line at `from` and an end node joined from every line at `to`. */
function withEnds(network, from, to) {
  const start = new Map([['START', network.byId.get(from).lines.map((line) => ({ to: node(line, from), minutes: 0, kind: 'start' }))]]);
  const endLinks = new Map(network.byId.get(to).lines.map((line) => [node(line, to), { to: 'END', minutes: 0, kind: 'end' }]));
  return (id) => {
    if (start.has(id)) return start.get(id);
    const out = network.edges.get(id) ?? [];
    return endLinks.has(id) ? [...out, endLinks.get(id)] : out;
  };
}

/** Binary heap of [cost, id] pairs, smallest cost first. */
class MinHeap {
  items = [];

  get size() {
    return this.items.length;
  }

  push(cost, id) {
    const items = this.items;
    items.push([cost, id]);
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (items[parent][0] <= items[i][0]) break;
      [items[parent], items[i]] = [items[i], items[parent]];
      i = parent;
    }
  }

  pop() {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        const right = left + 1;
        let smallest = i;
        if (left < items.length && items[left][0] < items[smallest][0]) smallest = left;
        if (right < items.length && items[right][0] < items[smallest][0]) smallest = right;
        if (smallest === i) break;
        [items[smallest], items[i]] = [items[i], items[smallest]];
        i = smallest;
      }
    }
    return top;
  }
}

/** Shortest path by minutes. `blockedNodes` and `blockedEdges` ("a>b") are skipped. */
export function dijkstra(neighbours, source, target, blockedNodes = new Set(), blockedEdges = new Set()) {
  const dist = new Map([[source, 0]]);
  const prev = new Map();
  const done = new Set();
  const queue = new MinHeap();
  queue.push(0, source);
  while (queue.size) {
    const [cost, id] = queue.pop();
    if (done.has(id)) continue;
    done.add(id);
    if (id === target) break;
    for (const edge of neighbours(id)) {
      if (blockedNodes.has(edge.to) || blockedEdges.has(`${id}>${edge.to}`)) continue;
      const next = cost + edge.minutes;
      if (next < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, next);
        prev.set(edge.to, id);
        queue.push(next, edge.to);
      }
    }
  }
  if (target !== undefined) {
    if (!dist.has(target)) return null;
    const path = [target];
    while (path[0] !== source) path.unshift(prev.get(path[0]));
    return { path, minutes: dist.get(target) };
  }
  return { dist, prev };
}

function pathMinutes(neighbours, path) {
  let minutes = 0;
  for (let i = 1; i < path.length; i += 1) minutes += neighbours(path[i - 1]).find((edge) => edge.to === path[i]).minutes;
  return minutes;
}

/** Yen's algorithm: up to k loopless paths from `source` to `target`, shortest first. */
export function kShortestPaths(neighbours, source, target, k) {
  const first = dijkstra(neighbours, source, target);
  if (!first) return [];
  const found = [first];
  const candidates = [];
  const seen = new Set([first.path.join(' ')]);
  while (found.length < k) {
    const last = found.at(-1).path;
    for (let i = 0; i < last.length - 1; i += 1) {
      const root = last.slice(0, i + 1);
      const blockedEdges = new Set();
      for (const { path } of found) {
        if (path.length > i && path.slice(0, i + 1).join(' ') === root.join(' ')) blockedEdges.add(`${path[i]}>${path[i + 1]}`);
      }
      const blockedNodes = new Set(root.slice(0, -1));
      const spur = dijkstra(neighbours, root.at(-1), target, blockedNodes, blockedEdges);
      if (!spur) continue;
      const path = [...root.slice(0, -1), ...spur.path];
      const key = path.join(' ');
      if (seen.has(key)) continue;
      seen.add(key);
      candidates.push({ path, minutes: pathMinutes(neighbours, path) });
    }
    if (!candidates.length) break;
    candidates.sort((a, b) => a.minutes - b.minutes);
    found.push(candidates.shift());
  }
  return found;
}

/** Splits a node path into rides, one per fare system. A change of line inside a station stays in the same ride. */
export function toSegments(path, network) {
  const segments = [];
  const inner = path.filter((id) => id !== 'START' && id !== 'END');
  let current = null;
  for (let i = 0; i < inner.length; i += 1) {
    const id = inner[i];
    const system = network.systemOfLine.get(lineOf(id));
    const station = stationOf(id);
    const walked = i > 0 && stationOf(inner[i - 1]) !== station && lineOf(inner[i - 1]) !== lineOf(id);
    if (!current || walked || current.system !== system) {
      current = { system, stations: [station], lines: [lineOf(id)] };
      segments.push(current);
    } else if (current.stations.at(-1) !== station) {
      current.stations.push(station);
      if (current.lines.at(-1) !== lineOf(id)) current.lines.push(lineOf(id));
    } else if (current.lines.at(-1) !== lineOf(id)) {
      current.lines.push(lineOf(id));
    }
  }
  // A walk straight out of the first station, or into the last one, is not a ride.
  return segments.filter((segment) => segment.stations.length > 1);
}

/** Every priced route between two stations, at most `k` of them, cheapest first. */
export function stationRoutes(network, fares, from, to, k = COMMUTE.routesPerPair) {
  if (from === to) return [{ fare: 0, minutes: 0, legs: [] }];
  const neighbours = withEnds(network, from, to);
  const routes = [];
  const seen = new Set();
  for (const { path, minutes } of kShortestPaths(neighbours, 'START', 'END', k)) {
    const segments = toSegments(path, network);
    const key = segments.map((segment) => `${segment.system}:${segment.stations.join(',')}`).join(' ');
    if (seen.has(key)) continue;
    seen.add(key);
    routes.push({ ...routeFare(segments, network, fares), minutes });
  }
  return routes.sort((a, b) => a.fare - b.fare || a.minutes - b.minutes);
}

const walkMinutes = (km) => Math.round((km * 1000 * COMMUTE.walkDetour) / COMMUTE.walkMetresPerMinute);

/** The closest stations to a point: up to three within 2 km, or the single closest one if none is that near. */
export function nearbyStations(network, point) {
  const sorted = network.stations.map((station) => ({ station, km: distanceKm(point, station) })).sort((a, b) => a.km - b.km);
  const near = sorted.filter(({ km }) => km <= COMMUTE.searchKm).slice(0, COMMUTE.stationsPerEnd);
  return near.length ? { stations: near, far: false } : { stations: sorted.slice(0, 1), far: true };
}

/**
 * The cheapest and the fastest way between two places by train, including the walks at each end.
 * Returns a walking route with no fare when walking is no slower than any train route.
 */
export function planTrip(network, fares, origin, destination) {
  const starts = nearbyStations(network, origin);
  const ends = nearbyStations(network, destination);
  const options = [];
  for (const start of starts.stations) {
    for (const end of ends.stations) {
      const walkStart = walkMinutes(start.km);
      const walkEnd = walkMinutes(end.km);
      for (const route of stationRoutes(network, fares, start.station.id, end.station.id)) {
        if (!route.legs.length) continue;
        options.push({ ...route, from: start.station, to: end.station, walkStart, walkEnd, totalMinutes: walkStart + route.minutes + walkEnd });
      }
    }
  }
  const walkOnly = { fare: 0, legs: [], walkOnly: true, totalMinutes: walkMinutes(distanceKm(origin, destination)), walkStart: 0, walkEnd: 0 };
  const fastestTrain = Math.min(...options.map((option) => option.totalMinutes));
  if (!options.length || walkOnly.totalMinutes <= fastestTrain) {
    return { cheapest: walkOnly, fastest: walkOnly, farStart: starts.far, farEnd: ends.far };
  }
  const cheapest = [...options].sort((a, b) => a.fare - b.fare || a.totalMinutes - b.totalMinutes)[0];
  const fastest = [...options].sort((a, b) => a.totalMinutes - b.totalMinutes || a.fare - b.fare)[0];
  return { cheapest, fastest, farStart: starts.far, farEnd: ends.far };
}
