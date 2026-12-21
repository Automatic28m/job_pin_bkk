import { Award, Ban, Bookmark, CalendarClock, CalendarCheck, CalendarX, CircleCheck, CircleHelp, CircleX, GraduationCap, Hourglass, Send, Sparkles, TrendingUp, Undo2 } from 'lucide-react';
import { FIT_HINTS, FIT_LABELS, FRESHNESS_HINTS, FRESHNESS_LABELS, STATUS_LABELS } from '@/lib/config';
import { formatSalary, initials } from '@/lib/jobs';

const FIT_ICONS = { open: GraduationCap, stretch: TrendingUp, experienced: Award };
export const STATUS_ICONS = { saved: Bookmark, applied: Send, interview: CalendarClock, offer: CircleCheck, rejected: CircleX, withdrawn: Undo2 };

export function FitBadge({ fit }) {
  const Icon = FIT_ICONS[fit];
  return (
    <span title={FIT_HINTS[fit]} className="inline-flex items-center gap-1 rounded-full border border-divider px-2 py-0.5 text-xs font-medium whitespace-nowrap">
      <Icon size={13} aria-hidden /> {FIT_LABELS[fit]}
    </span>
  );
}

export function StatusChip({ status }) {
  const Icon = STATUS_ICONS[status];
  return (
    <span className="status-chip" style={{ '--chip': `var(--status-${status})` }}>
      <Icon size={13} aria-hidden /> {STATUS_LABELS[status]}
    </span>
  );
}

const FRESHNESS_STYLE = {
  new: [Sparkles, 'var(--status-offer)'],
  fresh: [Sparkles, 'var(--status-offer)'],
  active: [CalendarCheck, 'var(--status-saved)'],
  aging: [Hourglass, 'var(--status-interview)'],
  likely_expired: [CalendarX, 'var(--status-rejected)'],
  closed: [Ban, 'var(--status-saved)'],
  unknown: [CircleHelp, 'var(--status-saved)'],
};

/** Posting age label. Cards pass `quiet` to leave out the ordinary "Active" state. */
export function FreshnessBadge({ level, quiet = false }) {
  if (!level || (quiet && level === 'active')) return null;
  const [Icon, colour] = FRESHNESS_STYLE[level];
  return (
    <span title={FRESHNESS_HINTS[level]} className="status-chip" style={{ '--chip': colour }}>
      <Icon size={13} aria-hidden /> {FRESHNESS_LABELS[level]}
    </span>
  );
}

export function Salary({ salary, className = '' }) {
  const { text, label } = formatSalary(salary);
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-1.5 ${className}`}>
      <span className="font-semibold tabular-nums">{text}</span>
      {label && <span className="text-xs text-muted">{label}</span>}
    </span>
  );
}

export function Avatar({ name, size = 40 }) {
  return (
    <span aria-hidden className="inline-flex flex-none items-center justify-center rounded-full bg-primary font-semibold text-on-primary" style={{ width: size, height: size, fontSize: size * 0.34 }}>
      {initials(name)}
    </span>
  );
}
