'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TrainFront } from 'lucide-react';
import lines from '@/data/transit.json';
import { isMapped } from '@/lib/geo';
import { nearestStation, parseTransitPrefs, visibleLines } from '@/lib/transit';
import { Tooltip } from './Tooltip';

const KEY = 'jobpin:transit';
export const transitIds = lines.map(({ id }) => id);

/** Which lines to show, remembered in this browser. */
export function useTransit() {
  const [prefs, setPrefs] = useState(() => {
    try { return parseTransitPrefs(window.localStorage.getItem(KEY)); } catch { return parseTransitPrefs(null); }
  });
  const change = useCallback((patch) => setPrefs((current) => ({ ...current, ...patch })), []);
  useEffect(() => {
    try { window.localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* the choice lasts until the page closes */ }
  }, [prefs]);
  const visible = useMemo(() => visibleLines(lines, prefs), [prefs]);
  return { prefs, change, visible };
}

export function TransitLogo({ line, size = 20, decorative }) {
  // eslint-disable-next-line @next/next/no-img-element -- small static SVG
  return <img src={`/transit/${line.id}.svg`} alt={decorative ? '' : line.name} width={size} height={size} className="inline-block flex-none" />;
}

export function TransitControl({ prefs, change }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => { if (!root.current.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === 'Escape') { setOpen(false); button.current.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);

  const toggle = (id) => change({ hidden: prefs.hidden.includes(id) ? prefs.hidden.filter((other) => other !== id) : [...prefs.hidden, id] });

  return (
    <div ref={root} className="relative">
      <Tooltip label="Transit lines" side="left"><button ref={button} type="button" aria-label="Transit lines" aria-expanded={open} onClick={() => setOpen(!open)} className={`btn btn-icon ${prefs.on ? '' : '!text-muted'} ${open ? 'bg-hover' : ''}`}><TrainFront size={18} aria-hidden /></button></Tooltip>
      {open && (
        <div role="group" aria-label="Transit lines" className="panel panel-read absolute top-0 right-full mr-3 w-64 text-sm text-text lg:top-auto lg:bottom-0">
          <div className="max-h-[calc(100dvh-var(--nav-height)-96px)] overflow-y-auto p-2 lg:max-h-[calc(100dvh-196px)]">
          <button type="button" role="switch" aria-checked={prefs.on} onClick={() => change({ on: !prefs.on })} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 font-semibold hover:bg-hover">
            Show transit lines
            <span aria-hidden className={`flex h-6 w-10 flex-none items-center rounded-full border p-0.5 transition-colors ${prefs.on ? 'justify-end border-primary bg-primary' : 'border-control'}`}><span className={`size-4 rounded-full ${prefs.on ? 'bg-on-primary' : 'bg-control'}`} /></span>
          </button>
          <div className="border-t border-divider pt-1">
            {lines.map((line) => (
              <label key={line.id} className={`flex min-h-11 items-center gap-3 rounded-lg px-2 ${prefs.on ? 'cursor-pointer hover:bg-hover' : 'opacity-50'}`}>
                <TransitLogo line={line} size={24} decorative />
                <span className="flex-1">{line.name}</span>
                <input type="checkbox" checked={!prefs.hidden.includes(line.id)} disabled={!prefs.on} onChange={() => toggle(line.id)} className="size-4 accent-[var(--primary)]" />
              </label>
            ))}
          </div>
          <p className="border-t border-divider px-2 pt-2 pb-1 text-xs text-muted">Logos belong to the rail operators. <a href="/transit/CREDITS.txt" target="_blank" rel="noreferrer" className="underline underline-offset-2">Credits</a></p>
          </div>
        </div>
      )}
    </div>
  );
}

export function NearestStation({ job }) {
  const nearest = useMemo(() => (isMapped(job) ? nearestStation(job.location, lines) : null), [job]);
  if (!nearest) return null;
  const distance = nearest.km < 1 ? `${Math.round(nearest.km * 100) * 10} m` : `${nearest.km.toFixed(1)} km`;
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted">
      <span className="flex flex-none gap-0.5">{nearest.lines.map((line) => <TransitLogo key={line.id} line={line} />)}</span>
      <span>Nearest station: <span className="font-medium text-text">{nearest.name}</span> · {job.location.precision === 'approximate' && 'about '}{distance} straight line</span>
    </p>
  );
}
