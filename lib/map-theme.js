// Recolours the neutral dark base map to match the brand's navy palette and to lift road contrast.
const LABEL = { 'text-color': '#A3B8CA', 'text-halo-color': '#021526' };
const fill = (color) => ({ 'fill-color': color });
const line = (color) => ({ 'line-color': color });

const DARK = {
  background: { 'background-color': '#0A1A29' },
  water: fill('#03294F'),
  waterway: line('#03294F'),
  landuse_residential: fill('#0C1F31'),
  landcover_wood: fill('#0C2A33'),
  landuse_park: fill('#0C2A33'),
  building: { 'fill-color': '#10263A', 'fill-outline-color': '#17324A' },
  highway_path: line('#17304A'),
  highway_minor: line('#1C374F'),
  highway_major_casing: line('#10263A'),
  highway_major_inner: line('#294C69'),
  highway_major_subtle: line('#213F59'),
  highway_motorway_casing: line('#10263A'),
  highway_motorway_inner: line('#39617F'),
  highway_motorway_subtle: line('#294C69'),
  railway: line('#1F3A52'),
  railway_transit: line('#1F3A52'),
  railway_minor: line('#1F3A52'),
  highway_name_other: { 'text-color': '#8AA2B7', 'text-halo-color': '#0A1A29' },
  highway_name_motorway: { 'text-color': '#8AA2B7' },
  place_other: LABEL, place_suburb: LABEL, place_village: LABEL, place_town: LABEL, place_city: LABEL, place_city_large: LABEL,
};

/** Skips layers that the map provider renames or removes. */
export function applyDarkMap(map) {
  for (const [layer, paint] of Object.entries(DARK)) {
    if (!map.getLayer(layer)) continue;
    for (const [property, value] of Object.entries(paint)) map.setPaintProperty(layer, property, value);
  }
}
