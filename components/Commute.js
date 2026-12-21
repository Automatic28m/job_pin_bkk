'use client';

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { Footprints, House, TriangleAlert } from 'lucide-react';
import lines from '@/data/transit.json';
import networkData from '@/data/transit-network.json';
import fares from '@/data/fares.json';
import { buildNetwork, planTrip } from '@/lib/commute';
import { commuteCosts } from '@/lib/fares';
import { isMapped } from '@/lib/geo';
import { TransitLogo } from './Transit';
import { useTracking } from './TrackingProvider';

const network = buildNetwork(networkData);
const lineById = new Map(lines.map((line) => [line.id, line]));
const stationName = (id) => network.byId.get(id).name;
const baht = (value) => `฿${value.toLocaleString('en-US')}`;
const KEY = 'jobpin:work-days';

/** Work days per week, remembered in this browser. */
function useWorkDays() {
  const [days, setDays] = useState(() => {
    try { return Number(window.localStorage.getItem(KEY)) || 5; } catch { return 5; }
  });
  useEffect(() => {
    try { window.localStorage.setItem(KEY, String(days)); } catch { /* lasts until the page closes */ }
  }, [days]);
  return [days, setDays];
}

function Leg({ leg }) {
  return (
    <li className="flex gap-2">
      <span className="flex flex-none gap-0.5 pt-0.5">{leg.lines.map((id) => <TransitLogo key={id} line={lineById.get(id)} size={18} />)}</span>
      <span className="min-w-0 flex-1">
        {stationName(leg.stations[0])} → {stationName(leg.stations.at(-1))}
        <span className="block text-xs text-muted">
          {leg.stations.length - 1} {leg.stations.length === 2 ? 'stop' : 'stops'}
          {leg.discount > 0 && ` · ${baht(leg.discount)} off for changing lines`}
          {leg.unverified && ' · Fare not confirmed by the operator'}
        </span>
      </span>
      <span className="flex-none tabular-nums">{baht(leg.fare - leg.discount)}</span>
    </li>
  );
}

function Route({ title, route }) {
  if (route.walkOnly) {
    return <p className="flex items-center gap-2"><Footprints size={16} aria-hidden /> Walk about {route.totalMinutes} min. No train needed.</p>;
  }
  return (
    <div>
      <p className="flex justify-between gap-3 font-medium">
        <span>{title}</span>
        <span className="tabular-nums">{baht(route.fare)} · about {Math.round(route.totalMinutes)} min</span>
      </p>
      <ol className="mt-2 space-y-2">
        <li className="flex items-center gap-2 text-xs text-muted"><Footprints size={14} aria-hidden /> Walk {route.walkStart} min to {route.from.name}</li>
        {route.legs.map((leg, index) => <Leg key={index} leg={leg} />)}
        <li className="flex items-center gap-2 text-xs text-muted"><Footprints size={14} aria-hidden /> Walk {route.walkEnd} min from {route.to.name}</li>
      </ol>
    </div>
  );
}

export function Commute({ job }) {
  const { home } = useTracking();
  const [days, setDays] = useWorkDays();
  const daysId = useId();
  const trip = useMemo(() => (home && isMapped(job) ? planTrip(network, fares, home, job.location) : null), [home, job]);
  const change = useCallback((event) => setDays(Number(event.target.value)), [setDays]);

  if (!isMapped(job)) return null;

  return (
    <section aria-label="Commute by train" className="border-t border-divider py-4">
      <h3 className="text-sm font-semibold">Commute by train</h3>
      <p className="mt-0.5 text-xs text-muted">Standard adult fares from home, both ways. Buses, boats and taxis are not included.</p>
      {!trip ? (
        <div className="mt-3 space-y-2 text-sm">
          <p>Set your home to see the train fare to this job.</p>
          <Link href="/?pick=home" className="btn"><House size={16} aria-hidden /> Set home on map</Link>
        </div>
      ) : (
        <CommuteResult trip={trip} days={days} daysId={daysId} onDays={change} approximate={job.location.precision === 'approximate'} />
      )}
    </section>
  );
}

function CommuteResult({ trip, days, daysId, onDays, approximate }) {
  const { cheapest, fastest } = trip;
  const costs = commuteCosts(cheapest.fare, days);
  const unverified = [cheapest, fastest].some((route) => route.legs.some((leg) => leg.unverified));
  const checked = fares.systems['mrt-blue'].source.checked;
  const rows = [['Round trip per day', costs.day], ['Per week', costs.week], ['Per month', costs.month], ['Per year', costs.year]];

  return (
    <div className="mt-3 space-y-4 text-sm leading-relaxed">
      <Route title="Cheapest route" route={cheapest} />
      {fastest !== cheapest && fastest.totalMinutes < cheapest.totalMinutes && <Route title="Fastest route" route={fastest} />}

      {cheapest.fare > 0 && (
        <div>
          <label htmlFor={daysId} className="block text-xs font-medium text-muted">Work days per week</label>
          <select id={daysId} value={days} onChange={onDays} className="field mt-1 w-auto">
            {[1, 2, 3, 4, 5, 6, 7].map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <dl className="mt-3 grid grid-cols-2 gap-2">
            {rows.map(([label, value]) => (
              <div key={label} className="rounded-lg bg-hover px-3 py-2">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="font-semibold tabular-nums">{baht(value)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 text-xs text-muted">Based on the cheapest route. A month is 52 weeks ÷ 12.</p>
        </div>
      )}

      {(trip.farStart || trip.farEnd || approximate || unverified) && (
        <ul className="space-y-1 text-xs text-muted">
          {trip.farStart && <li className="flex gap-1.5"><TriangleAlert size={14} aria-hidden className="mt-0.5 flex-none" /> Your home is more than 2 km from a station. You may need a bus or taxi as well.</li>}
          {trip.farEnd && <li className="flex gap-1.5"><TriangleAlert size={14} aria-hidden className="mt-0.5 flex-none" /> This workplace is more than 2 km from a station. You may need a bus or taxi as well.</li>}
          {approximate && <li className="flex gap-1.5"><TriangleAlert size={14} aria-hidden className="mt-0.5 flex-none" /> The workplace location is approximate.</li>}
          {unverified && <li className="flex gap-1.5"><TriangleAlert size={14} aria-hidden className="mt-0.5 flex-none" /> Some fares come from published tables that the operator has not confirmed.</li>}
        </ul>
      )}
      <p className="text-xs text-muted">Times are estimates. Fare tables checked {new Date(`${checked}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.</p>
    </div>
  );
}
