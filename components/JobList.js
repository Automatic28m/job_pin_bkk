'use client';

import { MapPin } from 'lucide-react';
import { distanceKm, isMapped } from '@/lib/geo';
import { getFit, getStatus } from '@/lib/jobs';
import { Avatar, FitBadge, Salary, StatusChip } from './Badges';
import { useTracking } from './TrackingProvider';

export function Place({ job, home }) {
  const { label, precision } = job.location;
  return (
    <span className="flex items-start gap-1 text-xs text-muted">
      <MapPin size={13} aria-hidden className="mt-0.5 flex-none" />
      <span>
        {label}
        {precision === 'approximate' && ' · Approximate location'}
        {precision === 'unknown' && ' · Location not found'}
        {home && isMapped(job) && ` · ${distanceKm(home, job.location).toFixed(1)} km straight line`}
      </span>
    </span>
  );
}

export function JobList({ jobs, selectedId, onSelect }) {
  const { applications, home } = useTracking();
  return (
    <ul className="divide-y divide-divider">
      {jobs.map((job) => {
        const status = getStatus(job, applications);
        return (
          <li key={job.id}>
            <button type="button" onClick={() => onSelect(job.id)} aria-current={job.id === selectedId || undefined} className={`flex w-full gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-hover ${job.id === selectedId ? 'bg-hover' : ''}`}>
              <Avatar name={job.company.name} />
              <span className="min-w-0 flex-1 space-y-1">
                <span className="block text-sm leading-snug font-semibold">{job.title}</span>
                <span className="block text-xs text-muted">{job.company.name}</span>
                <Salary salary={job.salary} className="text-sm" />
                <Place job={job} home={home} />
                <span className="flex flex-wrap gap-1.5 pt-0.5">
                  <FitBadge fit={getFit(job)} />
                  {status !== 'saved' && <StatusChip status={status} />}
                  {job.postingStatus === 'closed' && <span className="rounded-full border border-divider px-2 py-0.5 text-xs">Closed</span>}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
