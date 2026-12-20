'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { STATUSES, STATUS_LABELS } from '@/lib/config';
import { filterJobs, getFit } from '@/lib/jobs';
import { getStats } from '@/lib/stats';
import { FitBadge, STATUS_ICONS, Salary } from './Badges';
import { BarList, SalaryRanges } from './Charts';
import { NoResults, listedJobs } from './Filters';
import { StatusSelect } from './StatusSelect';
import { useTracking } from './TrackingProvider';

function Card({ title, className = '', children }) {
  return <section className={`card min-w-0 p-5 ${className}`}><h2 className="mb-4 font-semibold">{title}</h2>{children}</section>;
}

const formatWhen = (when) => {
  const timed = when.includes('T');
  return new Date(timed ? when : `${when}T00:00`).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(timed && { hour: '2-digit', minute: '2-digit' }) });
};

export function Dashboard() {
  const { applications } = useTracking();
  const stats = useMemo(() => getStats(listedJobs, applications), [applications]);
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('default');
  const rows = filterJobs(listedJobs, { status, query, sort, applications });
  const tiles = [['Total jobs', stats.total], ['Applied', stats.applied], ['Interviews', stats.interviews], ['Offers', stats.offers]];

  return (
    <main className="mx-auto max-w-7xl space-y-4 p-4 pb-[calc(var(--nav-height)+16px)] lg:p-6">
      <h1 className="text-xl font-semibold">Dashboard</h1>

      <dl className="card grid grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, value], index) => (
          <div key={label} className={`p-5 ${index % 2 ? 'border-l border-divider' : ''} ${index > 1 ? 'border-t border-divider lg:border-t-0' : ''} ${index === 2 ? 'lg:border-l' : ''}`}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-[28px] leading-none font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Pipeline"><BarList rows={STATUSES.map((key) => ({ key, label: STATUS_LABELS[key], icon: STATUS_ICONS[key], count: stats.byStatus[key] }))} /></Card>
        <Card title="Jobs by category"><BarList rows={stats.byCategory.map(({ category, count }) => ({ key: category, label: category, count }))} /></Card>
        <Card title="Upcoming">
          {stats.upcoming.length === 0 ? <p className="text-sm text-muted">No interviews or follow-ups scheduled. Add dates in a job&apos;s details.</p> : (
            <ul className="-mx-1 divide-y divide-divider">
              {stats.upcoming.slice(0, 6).map(({ job, type, when }) => (
                <li key={`${job.id}-${type}`}>
                  <Link href={`/?job=${job.id}`} className="flex items-center gap-3 rounded-lg px-1 py-2.5 text-sm hover:bg-hover">
                    <span className="min-w-0 flex-1"><span className="block font-medium">{type === 'interview' ? 'Interview' : 'Follow up'} · {job.company.name}</span><span className="block text-xs text-muted">{formatWhen(when)}</span></span>
                    <ChevronRight size={16} aria-hidden className="text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Monthly salary range (THB)"><SalaryRanges jobs={listedJobs} /></Card>

      <Card title="All jobs">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-1.5">
            {['all', ...STATUSES].map((key) => (
              <button key={key} type="button" aria-pressed={status === key} onClick={() => setStatus(key)} className={`min-h-11 rounded-full px-3 text-sm font-medium lg:min-h-9 ${status === key ? 'bg-primary text-on-primary' : 'bg-hover'}`}>{key === 'all' ? 'All' : STATUS_LABELS[key]}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <input type="search" aria-label="Search jobs" placeholder="Search" value={query} onChange={(event) => setQuery(event.target.value)} className="field lg:w-48" />
            <select aria-label="Sort jobs" value={sort} onChange={(event) => setSort(event.target.value)} className="field lg:w-40"><option value="default">List order</option><option value="salary">Highest salary</option><option value="title">Title A–Z</option></select>
          </div>
        </div>

        {rows.length === 0 ? <NoResults onReset={() => { setStatus('all'); setQuery(''); }} /> : (
          <table className="block w-full text-sm lg:table">
            <thead className="hidden text-left text-xs text-muted lg:table-header-group"><tr>{['Job', 'Category', 'Fit', 'Salary', 'Status'].map((name) => <th key={name} scope="col" className="border-b border-divider py-2 pr-4 font-medium">{name}</th>)}</tr></thead>
            <tbody className="block lg:table-row-group">
              {rows.map((job) => (
                <tr key={job.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-divider py-3 last:border-0 lg:table-row *:lg:border-b *:lg:border-divider *:lg:py-3 *:lg:pr-4">
                  <td className="w-full lg:w-auto"><Link href={`/?job=${job.id}`} className="font-medium underline-offset-2 hover:underline">{job.title}</Link><span className="block text-xs text-muted">{job.company.name}</span></td>
                  <td className="hidden lg:table-cell">{job.category}</td>
                  <td><FitBadge fit={getFit(job)} /></td>
                  <td><Salary salary={job.salary} /></td>
                  <td className="w-full lg:w-auto"><StatusSelect job={job} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </main>
  );
}
