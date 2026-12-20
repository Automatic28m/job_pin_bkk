import Link from 'next/link';
import { formatSalary } from '@/lib/jobs';

/** One row per item. Every value is printed, so the chart also reads as a table. */
export function BarList({ rows }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <ul className="space-y-3">
      {rows.map(({ key, label, icon: Icon, count }) => (
        <li key={key} className="grid grid-cols-[8.5rem_1fr_1.5rem] items-center gap-3 text-sm">
          <span className="flex items-center gap-2">{Icon && <Icon size={15} aria-hidden className="flex-none text-muted" />}{label}</span>
          <span aria-hidden className="h-3"><span className="block h-full rounded-r bg-primary" style={{ width: `${(count / max) * 100}%` }} /></span>
          <span className="text-right font-semibold tabular-nums">{count}</span>
        </li>
      ))}
    </ul>
  );
}

const TICKS = [20000, 40000, 60000, 80000];

export function SalaryRanges({ jobs }) {
  const rows = jobs.filter((job) => job.salary.min !== null && job.salary.max !== null).sort((a, b) => b.salary.max - a.salary.max || b.salary.min - a.salary.min);
  const low = Math.min(TICKS[0], ...rows.map((job) => job.salary.min));
  const high = Math.max(TICKS.at(-1), ...rows.map((job) => job.salary.max));
  const at = (value) => ((value - low) / (high - low)) * 100;

  return (
    <div>
      <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-2"><span aria-hidden className="h-3 w-7 rounded bg-primary" /> Posted by the employer</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden className="h-3 w-7 rounded border-[1.5px] border-dashed border-primary" /> Estimate from research</span>
      </p>
      <ul>
        {rows.map((job) => {
          const { text, label } = formatSalary(job.salary);
          return (
            <li key={job.id}>
              <Link href={`/?job=${job.id}`} className="grid grid-cols-1 items-center gap-x-4 gap-y-1 rounded-lg px-1 py-2 text-sm hover:bg-hover sm:grid-cols-[11rem_1fr_9.5rem]">
                <span className="min-w-0"><span className="block truncate font-medium">{job.title}</span><span className="block truncate text-xs text-muted">{job.company.name}</span></span>
                <span aria-hidden className="relative h-3">
                  {TICKS.map((tick) => <span key={tick} className="absolute -inset-y-2 w-px bg-divider" style={{ left: `${at(tick)}%` }} />)}
                  <span className={`absolute inset-y-0 rounded ${job.salary.origin === 'posting' ? 'bg-primary' : 'border-[1.5px] border-dashed border-primary bg-surface'}`} style={{ left: `${at(job.salary.min)}%`, width: `${Math.max(1, at(job.salary.max) - at(job.salary.min))}%` }} />
                </span>
                <span className="tabular-nums sm:text-right">{text}<span className="ml-1.5 text-xs text-muted sm:ml-0 sm:block">{label}</span></span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div aria-hidden className="mt-1 hidden gap-x-4 px-1 text-xs text-muted tabular-nums sm:grid sm:grid-cols-[11rem_1fr_9.5rem]">
        <span />
        <span className="relative h-4">{TICKS.map((tick) => <span key={tick} className="absolute -translate-x-1/2" style={{ left: `${at(tick)}%` }}>{tick / 1000}K</span>)}</span>
      </div>
    </div>
  );
}
