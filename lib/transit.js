import { distanceKm } from './geo.js';

const SHARED_KM = 0.075; // stops this close are one station on the map
const LOGO_STEP = 34; // logo width plus a small gap, in icon pixels

const collection = (features) => ({ type: 'FeatureCollection', features });

/** Groups stops of different lines that stand at the same place. */
function groupStops(lines) {
  const groups = [];
  for (const line of lines) {
    for (const station of line.stations) {
      const group = groups.find(([first]) => distanceKm(first.station, station) < SHARED_KM);
      if (group) group.push({ line, station });
      else groups.push([{ line, station }]);
    }
  }
  return groups;
}

const groupName = (group) => [...new Set(group.map(({ station }) => station.name))].join(' / ');

export function lineFeatures(lines) {
  return collection(lines.flatMap(({ id, colour, paths }) => paths.map((coordinates) => ({
    type: 'Feature', properties: { id, colour }, geometry: { type: 'LineString', coordinates },
  }))));
}

/** One point per line and station. Lines that share a station get their logos side by side under one name. */
export function stationFeatures(lines) {
  return collection(groupStops(lines).flatMap((group) => {
    const { lng, lat } = group[0].station;
    return group.map(({ line }, index) => ({
      type: 'Feature',
      properties: { logo: line.id, colour: line.colour, label: index === 0 ? groupName(group) : '', offset: [(index - (group.length - 1) / 2) * LOGO_STEP, 0], interchange: group.length > 1 },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    }));
  }));
}

/** The closest station in a straight line, with every line that stops there. */
export function nearestStation(point, lines) {
  let best = null;
  for (const group of groupStops(lines)) {
    const km = Math.min(...group.map(({ station }) => distanceKm(point, station)));
    if (!best || km < best.km) best = { km, group };
  }
  return best && { name: groupName(best.group), km: best.km, lines: best.group.map(({ line }) => line) };
}

/** Reads the saved choice. Lines are stored when hidden, so a new line shows by default. */
export function parseTransitPrefs(text) {
  let data;
  try { data = JSON.parse(text); } catch { /* damaged data falls back to the default */ }
  const valid = typeof data?.on === 'boolean' && Array.isArray(data.hidden) && data.hidden.every((id) => typeof id === 'string');
  return valid ? { on: data.on, hidden: data.hidden } : { on: true, hidden: [] };
}

export const visibleLines = (lines, { on, hidden }) => (on ? lines.filter(({ id }) => !hidden.includes(id)) : []);
