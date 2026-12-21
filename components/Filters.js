'use client';

import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import jobs from '@/data/jobs.json';
import { FITS, FIT_LABELS, FRESHNESS, FRESHNESS_LABELS, STATUSES, STATUS_LABELS } from '@/lib/config';
import { filterJobs, getFit } from '@/lib/jobs';
import { useTracking } from './TrackingProvider';
import { useToday } from './useToday';
import { Tooltip } from './Tooltip';

export const listedJobs = jobs.filter((job) => job.postingStatus !== 'removed');
const categories = [...new Set(listedJobs.map((job) => job.category))].sort();
const DEFAULTS = { query: '', fit: 'all', category: 'all', status: 'all', freshness: 'all', sort: 'default' };
const FRESHNESS_OPTIONS = [
  ['all', 'Any age'], ['current', 'Hide expired'],
  ...[...FRESHNESS.job.map(([level]) => level), 'likely_expired', 'closed'].map((level) => [level, FRESHNESS_LABELS[level]]),
];

export function useJobFilters() {
  const { applications, home } = useTracking();
  const today = useToday();
  const [filters, setFilters] = useState(DEFAULTS);
  const visible = useMemo(() => filterJobs(listedJobs, { ...filters, applications, home, today }), [filters, applications, home, today]);
  return {
    filters,
    visible,
    hasHome: Boolean(home),
    set: (patch) => setFilters((current) => ({ ...current, ...patch })),
    reset: () => setFilters(DEFAULTS),
  };
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="block text-xs font-medium text-muted">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className="field mt-1">
        {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  );
}

export function Filters({ controls }) {
  const { filters, set, reset, hasHome } = controls;
  const [open, setOpen] = useState(false);
  const extra = ['category', 'status', 'freshness', 'sort'].filter((key) => filters[key] !== DEFAULTS[key]).length;

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={18} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input
            type="search"
            aria-label="Search jobs"
            placeholder="Search jobs, skills or areas"
            value={filters.query}
            onChange={(event) => set({ query: event.target.value })}
            className="field pl-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {filters.query && (
            <Tooltip label="Clear search"><button type="button" aria-label="Clear search" onClick={() => set({ query: '' })} className="absolute top-0 right-0 grid size-11 place-items-center text-muted"><X size={16} aria-hidden /></button></Tooltip>
          )}
        </div>
        <Tooltip label={extra ? `More filters (${extra} active)` : 'More filters'}>
          <button type="button" aria-expanded={open} aria-label={extra ? `More filters, ${extra} active` : 'More filters'} onClick={() => setOpen(!open)} className={`btn btn-icon relative ${open ? 'bg-hover' : ''}`}>
            <SlidersHorizontal size={18} aria-hidden />
            {extra > 0 && <span className="absolute top-1 right-1 grid size-4 place-items-center rounded-full bg-primary text-[10px] text-on-primary">{extra}</span>}
          </button>
        </Tooltip>
      </div>

      <div role="group" aria-label="Experience fit" className="flex flex-wrap gap-1">
        {['all', ...FITS].map((fit) => {
          const active = filters.fit === fit;
          const count = fit === 'all' ? listedJobs.length : listedJobs.filter((job) => getFit(job) === fit).length;
          return (
            <button key={fit} type="button" aria-pressed={active} onClick={() => set({ fit })} className={`min-h-11 rounded-full px-2.5 text-[13px] font-medium transition-colors lg:min-h-9 ${active ? 'bg-primary text-on-primary' : 'bg-hover'}`}>
              {fit === 'all' ? 'All' : FIT_LABELS[fit]} <span className="tabular-nums opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      {open && (
        <div className="grid grid-cols-2 gap-3">
          <Select label="Category" value={filters.category} onChange={(category) => set({ category })} options={[['all', 'All categories'], ...categories.map((name) => [name, name])]} />
          <Select label="Status" value={filters.status} onChange={(status) => set({ status })} options={[['all', 'All statuses'], ...STATUSES.map((key) => [key, STATUS_LABELS[key]])]} />
          <Select label="Posting age" value={filters.freshness} onChange={(freshness) => set({ freshness })} options={FRESHNESS_OPTIONS} />
          <Select label="Sort by" value={filters.sort} onChange={(sort) => set({ sort })} options={[['default', 'List order'], ['newest', 'Newest posting'], ['salary', 'Highest salary'], ['title', 'Title A–Z'], ...(hasHome ? [['distance', 'Nearest home']] : [])]} />
          <button type="button" onClick={reset} className="btn self-end">Clear all</button>
        </div>
      )}
    </div>
  );
}

export function NoResults({ onReset }) {
  return (
    <div className="px-2 py-10 text-center">
      <p className="text-sm text-muted">No jobs match these filters.</p>
      <button type="button" onClick={onReset} className="btn mt-4">Clear filters</button>
    </div>
  );
}
