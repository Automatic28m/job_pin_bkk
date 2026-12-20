'use client';

import { ChevronDown } from 'lucide-react';
import { STATUSES, STATUS_LABELS } from '@/lib/config';
import { getStatus } from '@/lib/jobs';
import { STATUS_ICONS } from './Badges';
import { useTracking } from './TrackingProvider';

export const localToday = () => new Date().toLocaleDateString('sv-SE');

export function StatusSelect({ job }) {
  const { applications, save, ready } = useTracking();
  const status = getStatus(job, applications);
  const Icon = STATUS_ICONS[status];

  const change = (event) => {
    const next = event.target.value;
    const patch = { status: next };
    if (next === 'applied' && !applications[job.id]?.appliedOn) patch.appliedOn = localToday();
    save(job.id, patch);
  };

  return (
    <span className="relative inline-flex items-center" style={{ '--chip': `var(--status-${status})`, color: 'var(--chip)' }}>
      <Icon size={16} aria-hidden className="pointer-events-none absolute left-3" />
      <select
        aria-label={`Status for ${job.title} at ${job.company.name}`}
        value={status}
        onChange={change}
        disabled={!ready}
        className="min-h-11 appearance-none rounded-full border border-current py-0 pr-9 pl-9 text-sm font-medium"
        style={{ background: 'color-mix(in srgb, var(--chip) var(--chip-mix), var(--surface))' }}
      >
        {STATUSES.map((value) => <option key={value} value={value} className="bg-surface text-text">{STATUS_LABELS[value]}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden className="pointer-events-none absolute right-3" />
    </span>
  );
}
