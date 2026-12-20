const toRadians = (degrees) => (degrees * Math.PI) / 180;

/** Straight-line distance between two { lat, lng } points. */
export function distanceKm(a, b) {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const isMapped = (job) => job.location.precision !== 'unknown';

/** One entry per point, so jobs at the same address stay selectable. */
export function groupByLocation(jobs) {
  const groups = new Map();
  for (const job of jobs.filter(isMapped)) {
    const { lat, lng, precision } = job.location;
    const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    if (!groups.has(key)) groups.set(key, { key, lat, lng, precision, jobs: [] });
    groups.get(key).jobs.push(job);
  }
  return [...groups.values()];
}

/**
 * Merges groups whose pins would overlap on screen.
 * `project` turns { lng, lat } into pixel { x, y } at the current zoom.
 */
export function clusterGroups(groups, project, radius = 46) {
  const clusters = [];
  for (const group of groups) {
    const point = project(group);
    const near = clusters.find((cluster) => Math.hypot(cluster.point.x - point.x, cluster.point.y - point.y) < radius);
    if (near) near.groups.push(group);
    else clusters.push({ point, groups: [group] });
  }
  return clusters.map(({ groups: members }) => ({
    key: members.map((group) => group.key).join('|'),
    lat: members.reduce((sum, group) => sum + group.lat, 0) / members.length,
    lng: members.reduce((sum, group) => sum + group.lng, 0) / members.length,
    groups: members,
    jobs: members.flatMap((group) => group.jobs),
  }));
}
