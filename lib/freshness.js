import { FRESHNESS } from './config.js';

const DAY_MS = 86_400_000;
const CLOSED = ['closed', 'removed'];
const dayOf = (value) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);
const toUtc = (day) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));

/** Today's date (YYYY-MM-DD) in Bangkok, where the jobs are. */
export function bangkokToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Whole calendar days from one date to another. Times of day are ignored. */
export const daysBetween = (from, to) => Math.round((toUtc(dayOf(to)) - toUtc(dayOf(from))) / DAY_MS);

/** The date the age is counted from: the newer of the posted and updated dates, else the date it was added. */
function ageBasis(item, addedAt) {
  const posted = dayOf(item.postedAt);
  const updated = dayOf(item.sourceUpdatedAt ?? item.postedUpdatedAt);
  if (updated && (!posted || updated > posted)) return { date: updated, basis: 'updated' };
  if (posted) return { date: posted, basis: 'posted' };
  const added = dayOf(addedAt);
  return added ? { date: added, basis: 'added' } : { date: null, basis: null };
}

/**
 * How current a job or rental posting is, following the rules in docs/DESIGN-PHASE-2.md section 7.
 * `today` is a YYYY-MM-DD date in Bangkok and `kind` is "job" or "rental".
 */
export function getFreshness(item, { today, kind = 'job', addedAt = null }) {
  const { date, basis } = ageBasis(item, addedAt);
  const days = date === null ? null : Math.max(0, daysBetween(date, today));
  const closingAt = dayOf(item.closingAt);
  const closed = CLOSED.includes(item.postingStatus) || CLOSED.includes(item.linkStatus) || (closingAt !== null && closingAt < today);

  let level = 'unknown';
  if (closed) level = 'closed';
  else if (days !== null) level = FRESHNESS[kind].find(([, maxDays]) => days <= maxDays)?.[0] ?? 'likely_expired';
  return { level, days, date, basis };
}

const formatDay = (day) => new Date(toUtc(day)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const BASIS_WORDS = { posted: 'Posted', updated: 'Updated', added: 'Added' };

/** "Posted 12 Dec 2026 (9 days ago)" */
export function describeAge({ date, days, basis }) {
  if (date === null) return 'Posted date unknown';
  const ago = days === 0 ? 'today' : `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return `${BASIS_WORDS[basis]} ${formatDay(date)} (${ago})`;
}
