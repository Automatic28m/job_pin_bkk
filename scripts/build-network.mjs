// Writes data/transit-network.json from data/transit.json:
//   node scripts/build-network.mjs
// Station codes, links between stations and interchanges are set here by hand from the
// operators' route maps, so branches and loops do not depend on the order in transit.json.
import { readFile, writeFile } from 'node:fs/promises';

const range = (prefix, from, to, width = 2) => {
  const step = from <= to ? 1 : -1;
  const codes = [];
  for (let n = from; n !== to + step; n += step) codes.push(prefix + String(n).padStart(width, '0'));
  return codes;
};

// Codes in the same order as the stations of each line in transit.json.
const CODES = {
  'bts-sukhumvit': [...range('N', 24, 7, 1), ...range('N', 5, 1, 1), 'CEN', ...range('E', 1, 23, 1)],
  'bts-silom': ['W1', 'CEN', ...range('S', 1, 12, 1)],
  'bts-gold': ['G1', 'G2', 'G3'],
  'mrt-blue': range('BL', 1, 38),
  'mrt-purple': range('PP', 1, 16),
  'mrt-yellow': range('YL', 1, 23),
  'mrt-pink': [...range('PK', 1, 30), 'MT01', 'MT02'],
  'srt-dark-red': range('RN', 1, 10),
  // Krung Thep Aphiwat is one station for both Red lines (RN01 and RW01).
  'srt-light-red': ['RN01', 'RW02', 'RW05', 'RW06'],
  'arl': range('A', 8, 1, 1),
};

const SYSTEM = {
  'bts-sukhumvit': 'bts-green', 'bts-silom': 'bts-green', 'bts-gold': 'bts-gold',
  'mrt-blue': 'mrt-blue', 'mrt-purple': 'mrt-purple', 'mrt-yellow': 'mrt-yellow', 'mrt-pink': 'mrt-pink',
  'srt-dark-red': 'srt-red', 'srt-light-red': 'srt-red', 'arl': 'arl',
};

// Lines that are not a single straight run of stations.
const LINKS = {
  // Loop through Tha Phra (BL01): Itsaraphap (BL32) joins Tha Phra, and the line to Lak Song leaves from Tha Phra.
  'mrt-blue': [...pairs(range('BL', 1, 32)), ['BL32', 'BL01'], ['BL01', 'BL33'], ...pairs(range('BL', 33, 38))],
  // Branch to Lake Muang Thong Thani from Muang Thong Thani (PK10).
  'mrt-pink': [...pairs(range('PK', 1, 30)), ['PK10', 'MT01'], ['MT01', 'MT02']],
};

// BTS stations on the 26-station core route; the rest are BMA extensions.
const BTS_CORE = new Set([...range('N', 8, 7, 1), ...range('N', 5, 1, 1), 'CEN', ...range('E', 1, 9, 1), 'W1', ...range('S', 1, 8, 1)]);

// Names used by the fare tables where OpenStreetMap spells them differently.
const NAMES = { RN08: 'Don Mueang', RN09: 'Lak Hok', RW06: 'Taling Chan' };

// Interchanges between different stations, with walking minutes.
const TRANSFERS = [
  ['N8', 'BL13', 5], ['N9', 'BL14', 7], ['E4', 'BL22', 5], ['S2', 'BL26', 5], ['S12', 'BL34', 5],
  ['N2', 'A8', 5], ['S7', 'G1', 5], ['E15', 'YL23', 5], ['N17', 'PK16', 5],
  ['BL10', 'PP16', 3], ['BL15', 'YL01', 5], ['BL21', 'A6', 7], ['BL11', 'RN01', 6],
  ['PP11', 'PK01', 7], ['PP15', 'RW02', 6], ['YL11', 'A4', 8], ['PK14', 'RN06', 5],
];

// Minutes to change line inside one station.
const CHANGES = { CEN: 3, RN01: 5 };

function pairs(codes) {
  return codes.slice(1).map((code, i) => [codes[i], code]);
}

const lines = JSON.parse(await readFile(new URL('../data/transit.json', import.meta.url), 'utf8'));
const stations = new Map();
const out = { note: '', minutesPerStation: 2.5, defaultChangeMinutes: 5, stations: [], lines: [], transfers: [], changes: CHANGES };

for (const line of lines) {
  const codes = CODES[line.id];
  if (!codes || codes.length !== line.stations.length) throw new Error(`${line.id}: ${line.stations.length} stations, ${codes?.length} codes`);
  line.stations.forEach((station, i) => {
    const id = codes[i];
    const known = stations.get(id);
    if (known) {
      known.lines.push(line.id);
      return;
    }
    const entry = { id, name: NAMES[id] ?? station.name, lat: station.lat, lng: station.lng, lines: [line.id], system: SYSTEM[line.id] };
    if (entry.system === 'bts-green') entry.zone = BTS_CORE.has(id) ? 'core' : 'extension';
    stations.set(id, entry);
  });
  out.lines.push({ id: line.id, name: line.name, system: SYSTEM[line.id], stations: codes, links: LINKS[line.id] ?? pairs(codes) });
}

for (const [from, to, minutes] of TRANSFERS) {
  if (!stations.has(from) || !stations.has(to)) throw new Error(`Unknown transfer ${from} - ${to}`);
  out.transfers.push({ from, to, minutes });
}

out.stations = [...stations.values()];
out.note = 'Built by scripts/build-network.mjs from data/transit.json. Codes follow the operators. Travel minutes are estimates.';
await writeFile(new URL('../data/transit-network.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(`${out.stations.length} stations, ${out.lines.length} lines, ${out.transfers.length} transfers`);
