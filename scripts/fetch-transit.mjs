// Writes data/transit.json from OpenStreetMap. Run it again when a line or station opens:
//   node scripts/fetch-transit.mjs            download and write
//   node scripts/fetch-transit.mjs <file>     use a saved Overpass response instead
import { readFile, writeFile } from 'node:fs/promises';

const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

// Each route is an OpenStreetMap relation for one direction of travel.
const LINES = [
  { id: 'bts-sukhumvit', name: 'BTS Sukhumvit Line', colour: '#65B724', routes: [444651] },
  { id: 'bts-silom', name: 'BTS Silom Line', colour: '#02817D', routes: [2067854] },
  { id: 'bts-gold', name: 'BTS Gold Line', colour: '#A58704', routes: [11681439] },
  { id: 'mrt-blue', name: 'MRT Blue Line', colour: '#1E398D', routes: [444659] },
  { id: 'mrt-purple', name: 'MRT Purple Line', colour: '#893B90', routes: [6988563] },
  { id: 'mrt-yellow', name: 'MRT Yellow Line', colour: '#FFD400', routes: [15806897] },
  { id: 'mrt-pink', name: 'MRT Pink Line', colour: '#E76589', routes: [16740886, 19149752] },
  { id: 'srt-dark-red', name: 'SRT Dark Red Line', colour: '#B5191E', routes: [13058384] },
  { id: 'srt-light-red', name: 'SRT Light Red Line', colour: '#FC5353', routes: [13178788] },
  { id: 'arl', name: 'Airport Rail Link', colour: '#59191F', routes: [2148241] },
];

// Stops without a name in the source, matched to the station mapped at the same place.
const NAMES = { 12885392044: 'Ratchadamri', 12885437956: 'Sala Daeng', 12885392082: 'Chong Nonsi' };

async function download() {
  const ids = LINES.flatMap(({ routes }) => routes).join(',');
  const query = `[out:json][timeout:120];relation(id:${ids})->.r;.r out geom;node(r.r);out body;`;
  for (const server of SERVERS) {
    try {
      const response = await fetch(server, { method: 'POST', body: new URLSearchParams({ data: query }), headers: { 'User-Agent': 'transit-data-script/1.0' }, signal: AbortSignal.timeout(130_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.elements.length > 100) return data;
      throw new Error(data.remark ?? 'empty answer');
    } catch (error) { console.warn(`${server}: ${error.message}`); }
  }
  throw new Error('No map data server answered. data/transit.json was not changed. Try again later.');
}

const round = (value) => Number(value.toFixed(5));
const same = (a, b) => a[0] === b[0] && a[1] === b[1];

/** Joins the route's track segments end to end, turning segments around when needed. */
function joinTrack(ways) {
  const paths = [];
  for (const way of ways) {
    const points = way.geometry.map(({ lon, lat }) => [round(lon), round(lat)]);
    const path = paths.at(-1);
    if (!path) { paths.push(points); continue; }
    if (paths.length === 1 && path.joined === undefined && !same(path.at(-1), points[0]) && !same(path.at(-1), points.at(-1))) path.reverse();
    if (same(path.at(-1), points.at(-1))) points.reverse();
    if (same(path.at(-1), points[0])) { path.push(...points.slice(1)); path.joined = true; } else paths.push(points);
  }
  return paths.map((path) => [...path]);
}

const data = process.argv[2] ? JSON.parse(await readFile(process.argv[2], 'utf8')) : await download();
const elements = new Map(data.elements.map((element) => [`${element.type}/${element.id}`, element]));

const lines = LINES.map(({ routes, ...line }) => {
  const relations = routes.map((id) => elements.get(`relation/${id}`) ?? (() => { throw new Error(`Route ${id} (${line.name}) is missing from the source.`); })());
  const stations = new Map();
  for (const { type, ref, role } of relations.flatMap(({ members }) => members)) {
    if (type !== 'node' || !role.startsWith('stop') || role === 'stop_inactive') continue;
    const { lat, lon, tags = {} } = elements.get(`node/${ref}`);
    const name = tags['name:en'] ?? NAMES[ref];
    if (!name) throw new Error(`Stop ${ref} on ${line.name} has no English name. Add it to NAMES.`);
    if (!stations.has(name)) stations.set(name, { name, lat: round(lat), lng: round(lon) });
  }
  return { ...line, paths: relations.flatMap(({ members }) => joinTrack(members.filter(({ type }) => type === 'way'))), stations: [...stations.values()] };
});

// One line per route keeps later changes readable.
await writeFile(new URL('../data/transit.json', import.meta.url), `[\n${lines.map((line) => JSON.stringify(line)).join(',\n')}\n]\n`);
for (const { name, paths, stations } of lines) console.log(`${name}: ${stations.length} stations, ${paths.length} track(s)`);
