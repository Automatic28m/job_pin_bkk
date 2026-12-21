import { getFreshness } from './freshness.js';
import { distanceKm, isMapped } from './geo.js';

const baht = new Intl.NumberFormat('en-US');
const money = (value) => `฿${baht.format(value)}`;

export function getFit({ experience }) {
  if (experience.newGraduate === true || experience.minYears === 0) return 'open';
  if (experience.minYears >= 2) return 'experienced';
  return 'stretch';
}

export function formatSalary({ min = null, max = null, origin }) {
  if (min === null && max === null) return { text: 'Not stated', label: null };
  const label = origin === 'posting' ? 'Posted' : 'Estimate';
  if (max === null) return { text: `From ${money(min)}`, label };
  if (min === null) return { text: `Up to ${money(max)}`, label };
  return { text: min === max ? money(min) : `${money(min)}–${baht.format(max)}`, label };
}

export function formatExperience({ minYears = null, maxYears = null, newGraduate = null }) {
  if (minYears !== null && maxYears !== null) return `${minYears}–${maxYears} years`;
  if (newGraduate) return 'New graduates';
  if (minYears !== null) return `${minYears}+ years`;
  return 'Years not stated';
}

export const getStatus = (job, applications = {}) => applications[job.id]?.status ?? 'saved';

const searchText = (job) => [
  job.title, job.company.name, job.category, job.location.label, job.summary,
  ...job.qualifications, ...job.location.stations.map((station) => station.name),
].join(' ').toLowerCase();

const EXPIRED = ['likely_expired', 'closed'];

/** "current" hides likely expired and closed postings; a level keeps only that level. Needs today's date. */
function matchesFreshness(job, freshness, today) {
  if (freshness === 'all' || !today) return true;
  const { level } = getFreshness(job, { today });
  return freshness === 'current' ? !EXPIRED.includes(level) : level === freshness;
}

export function filterJobs(jobs, { query = '', fit = 'all', category = 'all', status = 'all', freshness = 'all', today = null, sort = 'default', home = null, applications = {} } = {}) {
  const needle = query.trim().toLowerCase();
  const result = jobs.filter((job) => (
    (fit === 'all' || getFit(job) === fit)
    && (category === 'all' || job.category === category)
    && (status === 'all' || getStatus(job, applications) === status)
    && matchesFreshness(job, freshness, today)
    && (needle === '' || searchText(job).includes(needle))
  ));

  if (sort === 'salary') return result.sort((a, b) => (b.salary.max ?? b.salary.min ?? -1) - (a.salary.max ?? a.salary.min ?? -1));
  if (sort === 'newest' && today) {
    const age = (job) => getFreshness(job, { today }).days ?? Infinity;
    return result.sort((a, b) => age(a) - age(b));
  }
  if (sort === 'title') return result.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === 'distance' && home) {
    const distance = (job) => (isMapped(job) ? distanceKm(home, job.location) : Infinity);
    return result.sort((a, b) => distance(a) - distance(b));
  }
  return result;
}

export const initials = (name) => name.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
