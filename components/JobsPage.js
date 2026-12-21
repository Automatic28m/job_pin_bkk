'use client';

import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { getFreshness } from '@/lib/freshness';
import { formatExperience, getFit } from '@/lib/jobs';
import { Avatar, FitBadge, FreshnessBadge, Salary } from './Badges';
import { Filters, NoResults, useJobFilters } from './Filters';
import { Place } from './JobList';
import { StatusSelect } from './StatusSelect';
import { useTracking } from './TrackingProvider';
import { useToday } from './useToday';

export function JobsPage() {
  const controls = useJobFilters();
  const { home } = useTracking();
  const today = useToday();
  return (
    <main className="mx-auto max-w-7xl p-4 pb-[calc(var(--nav-height)+16px)] lg:p-6">
      <h1 className="mb-4 text-xl font-semibold">Jobs</h1>
      <div className="max-w-xl"><Filters controls={controls} /></div>
      <p aria-live="polite" className="py-3 text-sm text-muted">{controls.visible.length} {controls.visible.length === 1 ? 'job' : 'jobs'}</p>
      {controls.visible.length === 0 ? <NoResults onReset={controls.reset} /> : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {controls.visible.map((job) => (
            <li key={job.id} className="card flex flex-col gap-3 p-5">
              <div className="flex gap-3">
                <Avatar name={job.company.name} />
                <div className="min-w-0"><h2 className="leading-snug font-semibold">{job.title}</h2><p className="text-sm text-muted">{job.company.name}</p></div>
              </div>
              <p className="text-sm leading-relaxed">{job.summary}</p>
              <Salary salary={job.salary} />
              <Place job={job} home={home} />
              <p className="text-xs text-muted">Experience: {formatExperience(job.experience)}</p>
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                <FitBadge fit={getFit(job)} />
                {today && <FreshnessBadge level={getFreshness(job, { today }).level} quiet />}
                <StatusSelect job={job} />
                <Link href={`/?job=${job.id}`} className="btn"><MapPin size={16} aria-hidden /> View details</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
