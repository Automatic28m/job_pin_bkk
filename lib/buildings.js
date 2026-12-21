import { firstLabelLayer } from './transit-map.js';

const ID = 'buildings-3d';
const COLOURS = { light: '#D5DEE6', dark: '#1D3D5A' };
const opacity = (tilted) => (tilted ? 0.85 : 0);

/** Adds building shapes below the transit lines and place names. They fade in when the map tilts. */
export function addBuildings(map, theme, tilted) {
  if (map.getLayer(ID) || !map.getSource('openmaptiles')) return;
  map.addLayer({
    id: ID, type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 13,
    filter: ['!=', ['get', 'hide_3d'], true],
    paint: {
      'fill-extrusion-color': COLOURS[theme],
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, ['coalesce', ['get', 'render_height'], 5]],
      'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, ['coalesce', ['get', 'render_min_height'], 0]],
      'fill-extrusion-opacity': opacity(tilted),
      'fill-extrusion-opacity-transition': { duration: 400 },
    },
  }, firstLabelLayer(map));
}

export function showBuildings(map, tilted) {
  if (map.getLayer(ID)) map.setPaintProperty(ID, 'fill-extrusion-opacity', opacity(tilted));
}
