import { lineFeatures, stationFeatures } from './transit.js';

const SIZE = 64; // pixels drawn per logo, shown at half that size on sharp screens
const EMPTY = { type: 'FeatureCollection', features: [] };
// Zoomed out past STATION_ZOOM, only interchanges keep a dot; the other stations and the logos fade in between these zooms.
const STATION_ZOOM = 11;
const STATION_FULL = 11.5;
const fadeIn = ['interpolate', ['linear'], ['zoom'], STATION_ZOOM, 0, STATION_FULL, 1];

const THEMES = {
  light: { casing: '#FFFFFF', dot: '#FFFFFF', text: '#021526', halo: '#FFFFFF' },
  dark: { casing: '#C6D5E2', dot: '#0A2238', text: '#F1F6FA', halo: '#021526' },
};

async function loadLogo(id) {
  const image = new Image(SIZE, SIZE);
  image.src = `/transit/${id}.svg`;
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0, SIZE, SIZE);
  return [id, context.getImageData(0, 0, SIZE, SIZE)];
}

let logos;
/** Loads every logo once. A logo that fails to load leaves the station's coloured dot. */
export function loadLogos(ids) {
  logos ??= Promise.allSettled(ids.map(loadLogo)).then((results) => results.filter(({ status }) => status === 'fulfilled').map(({ value }) => value));
  return logos;
}

/** Draws above the roads and below the place names, so the names stay readable. */
export function firstLabelLayer(map) {
  const layers = map.getStyle().layers;
  const lastRoad = layers.findLastIndex(({ id, type }) => type === 'line' && /^(highway|railway)/.test(id));
  return layers.slice(lastRoad + 1).find(({ type }) => type === 'symbol')?.id;
}

function addLayers(map, theme, images) {
  const colours = THEMES[theme];
  const before = firstLabelLayer(map);
  for (const [id, image] of images) if (!map.hasImage(id)) map.addImage(id, image, { pixelRatio: 2 });
  map.addSource('transit-lines', { type: 'geojson', data: EMPTY });
  map.addSource('transit-stations', { type: 'geojson', data: EMPTY });

  const width = (base) => ['interpolate', ['linear'], ['zoom'], 9, base, 14, base + 2.5];
  const layout = { 'line-cap': 'round', 'line-join': 'round' };
  map.addLayer({ id: 'transit-casing', type: 'line', source: 'transit-lines', layout, paint: { 'line-color': colours.casing, 'line-width': width(3.5) } }, before);
  map.addLayer({ id: 'transit-line', type: 'line', source: 'transit-lines', layout, paint: { 'line-color': ['get', 'colour'], 'line-width': width(2) } }, before);
  // Dots mark the stations whose logos do not fit when the map is zoomed out.
  const dot = { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 1.5, 13, 4], 'circle-color': colours.dot, 'circle-stroke-color': ['get', 'colour'], 'circle-stroke-width': 1.5 };
  map.addLayer({ id: 'transit-interchange', type: 'circle', source: 'transit-stations', filter: ['==', ['get', 'interchange'], true], paint: { ...dot, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2.5, 13, 4] } }, before);
  map.addLayer({
    id: 'transit-dot', type: 'circle', source: 'transit-stations', minzoom: STATION_ZOOM, filter: ['==', ['get', 'interchange'], false],
    paint: { ...dot, 'circle-opacity': fadeIn, 'circle-stroke-opacity': fadeIn },
  }, before);
  map.addLayer({
    id: 'transit-logo', type: 'symbol', source: 'transit-stations', minzoom: STATION_ZOOM,
    layout: {
      'icon-image': ['get', 'logo'],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 0.36, 12, 0.5, 15, 0.8],
      'icon-offset': ['get', 'offset'],
      'icon-padding': 0,
      'icon-allow-overlap': ['step', ['zoom'], false, 12.5, true],
      'text-field': ['step', ['zoom'], '', 12.5, ['get', 'label']],
      'text-font': ['Noto Sans Regular'],
      'text-size': 12,
      'text-anchor': 'top',
      'text-offset': [0, 1.1],
      'text-max-width': 8,
      'text-optional': true,
    },
    paint: { 'icon-opacity': fadeIn, 'text-color': colours.text, 'text-halo-color': colours.halo, 'text-halo-width': 1.5 },
  });
}

/** Shows exactly these lines. The map's style must be loaded. */
export function drawTransit(map, lines, theme, images) {
  if (!map.getSource('transit-lines')) addLayers(map, theme, images);
  map.getSource('transit-lines').setData(lineFeatures(lines));
  map.getSource('transit-stations').setData(stationFeatures(lines));
}
