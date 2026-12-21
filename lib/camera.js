/** Degrees from north within which a turn settles on exact north. */
export const NORTH_SNAP = 7;

/** Any angle as a bearing from -180 up to, but not including, 180. */
export const normalizeBearing = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;

export function snapToNorth(degrees) {
  const bearing = normalizeBearing(degrees);
  return Math.abs(bearing) < NORTH_SNAP ? 0 : bearing;
}

/** Clockwise screen angle, in degrees, of a point around a centre. */
export const angleAround = (centre, point) => (Math.atan2(point.y - centre.y, point.x - centre.x) * 180) / Math.PI;

const POINTS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export const directionName = (bearing) => POINTS[Math.round((normalizeBearing(bearing) + 360) / 45) % 8];

const TWIST_START = 8;
/** Ignores the small twist that comes with a pinch, then turns without a jump. */
export const twistAfterSlack = (rotation) => (Math.abs(rotation) <= TWIST_START ? 0 : rotation - Math.sign(rotation) * TWIST_START);

/** Pixel position on an untilted, north-up map, so pins keep their groups while the map turns or tilts. */
export function flatPixel({ lng, lat }, zoom) {
  const size = 512 * 2 ** zoom;
  const y = Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  return { x: ((lng + 180) / 360) * size, y: ((1 - y / Math.PI) / 2) * size };
}
