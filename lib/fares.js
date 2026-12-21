// Standard adult fares for a route, from data/fares.json.

/** Fare for one ride inside a single fare system. `stations` are the station ids passed through, in order. */
export function segmentFare(segment, network, fares) {
  const system = fares.systems[segment.system];
  if (!system) throw new Error(`No fares for ${segment.system}`);
  const { rule } = system;
  const hops = segment.stations.length - 1;
  const first = network.byId.get(segment.stations[0]);
  const last = network.byId.get(segment.stations.at(-1));

  if (rule.type === 'flat') return rule.fare;
  if (rule.type === 'stations') return rule.fares[Math.min(Math.max(hops, 1), rule.fares.length) - 1];
  if (rule.type === 'matrix') {
    const index = (station) => {
      const at = rule.stations.indexOf(station.id);
      return at >= 0 ? at : rule.stations.indexOf(station.name);
    };
    const from = index(first);
    const to = index(last);
    if (from < 0 || to < 0) throw new Error(`${segment.system}: no fare for ${first.id} to ${last.id}`);
    return rule.fares[from][to];
  }
  if (rule.type === 'bts-green') {
    const { core, extension } = countZones(segment.stations, network);
    const coreFare = core ? rule.core.fares[Math.min(core, rule.core.fares.length) - 1] : 0;
    const extensionFare = extension || !core ? rule.extension.fares[Math.min(extension, rule.extension.fares.length - 1)] : 0;
    return Math.min(coreFare + extensionFare, rule.combinedMax);
  }
  throw new Error(`Unknown fare rule ${rule.type}`);
}

/** Stations travelled on the BTS core route and on the BMA extensions. A hop is core only if both ends are core stations. */
export function countZones(stations, network) {
  let core = 0;
  let extension = 0;
  for (let i = 1; i < stations.length; i += 1) {
    const both = network.byId.get(stations[i - 1]).zone === 'core' && network.byId.get(stations[i]).zone === 'core';
    if (both) core += 1;
    else extension += 1;
  }
  return { core, extension };
}

/** Is any number used for this segment from a source the operator has not confirmed? */
export function isUnverified(segment, network, fares) {
  const system = fares.systems[segment.system];
  if (system.source.verified === false) return true;
  if (segment.system !== 'bts-green') return false;
  return system.rule.core.source?.verified === false && countZones(segment.stations, network).core > 0;
}

/** Fares for consecutive segments, with the operators' discounts for changing between their lines. */
export function routeFare(segments, network, fares) {
  const legs = segments.map((segment) => ({ ...segment, fare: segmentFare(segment, network, fares), discount: 0, unverified: isUnverified(segment, network, fares) }));
  for (let i = 1; i < legs.length; i += 1) {
    const before = legs[i - 1];
    const after = legs[i];
    const names = new Set([network.byId.get(before.stations.at(-1)).name, network.byId.get(after.stations[0]).name]);
    const rule = fares.transfers.find((transfer) => transfer.from === before.system && transfer.to === after.system && names.has(transfer.at));
    if (rule) after.discount = Math.min(rule.discount, after.fare);
  }
  return { fare: legs.reduce((sum, leg) => sum + leg.fare - leg.discount, 0), legs };
}

/** Round trips per day, week, month (52 weeks over 12 months) and year for a one-way fare. */
export function commuteCosts(oneWay, daysPerWeek) {
  const day = oneWay * 2;
  const week = day * daysPerWeek;
  return { oneWay, day, week, month: Math.round((week * 52) / 12), year: week * 52 };
}
