import { describe, expect, it } from 'vitest';
import jobs from '../data/jobs.json';
import { filterJobs, formatExperience, formatSalary, getFit } from '../lib/jobs.js';
import { clusterGroups, distanceKm, groupByLocation } from '../lib/geo.js';
import { getStats } from '../lib/stats.js';

const ids = (list) => list.map((job) => job.id);
const exp = (minYears, newGraduate = null) => ({ experience: { minYears, newGraduate } });

describe('getFit', () => {
  it('sorts the current jobs into 6 open, 4 stretch and 4 experienced', () => {
    const count = (fit) => jobs.filter((job) => getFit(job) === fit).length;
    expect([count('open'), count('stretch'), count('experienced')]).toEqual([6, 4, 4]);
  });
  it('follows the rule order', () => {
    expect(getFit(exp(3, true))).toBe('open');
    expect(getFit(exp(0))).toBe('open');
    expect(getFit(exp(1))).toBe('stretch');
    expect(getFit(exp(null))).toBe('stretch');
    expect(getFit(exp(2))).toBe('experienced');
  });
});

describe('formatting', () => {
  it('labels salaries by origin', () => {
    expect(formatSalary({ min: 35000, max: 55000, origin: 'posting' })).toEqual({ text: '฿35,000–55,000', label: 'Posted' });
    expect(formatSalary({ min: 30000, max: 50000, origin: 'research' })).toEqual({ text: '฿30,000–50,000', label: 'Estimate' });
    expect(formatSalary({ min: 40000, max: null, origin: 'posting' })).toEqual({ text: 'From ฿40,000', label: 'Posted' });
    expect(formatSalary({ min: null, max: null, origin: 'posting' })).toEqual({ text: 'Not stated', label: null });
  });
  it('describes experience', () => {
    expect(formatExperience({ minYears: 0, maxYears: 3 })).toBe('0–3 years');
    expect(formatExperience({ minYears: 3, maxYears: null })).toBe('3+ years');
    expect(formatExperience({ minYears: 0, maxYears: null, newGraduate: true })).toBe('New graduates');
    expect(formatExperience({ minYears: null, maxYears: null })).toBe('Years not stated');
  });
});

describe('filterJobs', () => {
  it('returns everything by default', () => expect(filterJobs(jobs, {})).toHaveLength(14));
  it('searches title, company, area and skills without case', () => {
    expect(filterJobs(jobs, { query: ' ricoh ' })).toHaveLength(1);
    expect(filterJobs(jobs, { query: 'chit lom' })).toHaveLength(2);
    expect(filterJobs(jobs, { query: 'ansible' })).toHaveLength(1);
    expect(filterJobs(jobs, { query: 'zzz' })).toEqual([]);
  });
  it('combines fit, category and status, with Saved as the default status', () => {
    const applications = { 'jobthai-1974759': { status: 'applied' } };
    expect(ids(filterJobs(jobs, { fit: 'open', category: 'AI Engineer', status: 'applied', applications }))).toEqual(['jobthai-1974759']);
    expect(filterJobs(jobs, { status: 'saved', applications })).toHaveLength(13);
  });
  it('sorts by salary and by distance from home', () => {
    expect(filterJobs(jobs, { sort: 'salary' })[0].salary.max).toBe(80000);
    const home = { lat: 13.7728578, lng: 100.54178187 };
    expect(filterJobs(jobs, { sort: 'distance', home })[0].id).toBe('jobthai-1808494');
    expect(ids(filterJobs(jobs, { sort: 'distance', home: null }))).toEqual(ids(filterJobs(jobs, {})));
  });
});

describe('geo', () => {
  it('measures straight-line distance', () => {
    expect(distanceKm({ lat: 13.7, lng: 100.5 }, { lat: 13.7, lng: 100.5 })).toBe(0);
    expect(distanceKm({ lat: 13.72764586, lng: 100.53248806 }, { lat: 13.8563097, lng: 100.8630753 })).toBeCloseTo(38.5, 0);
  });
  it('groups jobs that share a point and skips unmapped jobs', () => {
    const groups = groupByLocation([...jobs, { id: 'x', location: { lat: null, lng: null, precision: 'unknown' } }]);
    expect(groups).toHaveLength(13);
    expect(ids(groups.find((group) => group.jobs.length === 2).jobs).sort()).toEqual(['jobthai-1974717', 'jobthai-1974720']);
  });
});

describe('clusterGroups', () => {
  const groups = groupByLocation(jobs);
  it('merges overlapping pins when zoomed out and separates them when zoomed in', () => {
    const project = (scale) => ({ lng, lat }) => ({ x: lng * scale, y: -lat * scale });
    expect(clusterGroups(groups, project(1))).toHaveLength(1);
    expect(clusterGroups(groups, project(1e6))).toHaveLength(13);
    for (const scale of [1, 500, 3000, 1e6]) {
      const total = clusterGroups(groups, project(scale)).reduce((sum, cluster) => sum + cluster.jobs.length, 0);
      expect(total).toBe(14);
    }
  });
});

describe('getStats', () => {
  it('counts jobs that were ever applied to', () => {
    const applications = {
      'jobthai-1993007': { status: 'applied' },
      'jobthai-1974759': { status: 'interview', interviewAt: '2027-01-12T10:00' },
      'jobthai-1974720': { status: 'offer' },
      'jobthai-1974184': { status: 'rejected' },
      'jobthai-1849827': { status: 'withdrawn' },
      'jobthai-1990645': { status: 'withdrawn', appliedOn: '2027-01-02' },
      'not-in-list': { status: 'applied' },
    };
    const stats = getStats(jobs, applications, new Date('2027-01-05T12:00'));
    expect(stats).toMatchObject({ total: 14, applied: 5, interviews: 1, offers: 1 });
    expect(stats.byStatus.saved).toBe(8);
    expect(Object.values(stats.byStatus).reduce((a, b) => a + b)).toBe(14);
    expect(stats.byCategory.reduce((sum, row) => sum + row.count, 0)).toBe(14);
    expect(stats.byCategory[0]).toEqual({ category: 'AI Engineer', count: 5 });
  });
  it('lists upcoming dates in order, keeps today and drops past dates', () => {
    const applications = {
      'jobthai-1993007': { status: 'interview', interviewAt: '2027-01-12T10:00', followUpOn: '2027-01-05' },
      'jobthai-1974759': { status: 'applied', followUpOn: '2027-01-04' },
    };
    const { upcoming } = getStats(jobs, applications, new Date('2027-01-05T18:00'));
    expect(upcoming.map(({ type, when }) => [type, when])).toEqual([['followUp', '2027-01-05'], ['interview', '2027-01-12T10:00']]);
  });
});

describe('filterJobs by posting age', () => {
  const sample = [
    { id: 'a', postingStatus: 'open', postedUpdatedAt: '2026-12-29' },
    { id: 'b', postingStatus: 'open', postedUpdatedAt: '2026-09-01' },
    { id: 'c', postingStatus: 'closed', postedUpdatedAt: '2026-12-30' },
    { id: 'd', postingStatus: 'open', postedUpdatedAt: '2026-11-20' },
  ].map((job) => ({ ...job, title: job.id, company: { name: '' }, category: '', location: { label: '', stations: [] }, summary: '', qualifications: [], experience: {} }));
  const today = '2026-12-31';

  it('hides likely expired and closed postings', () => expect(ids(filterJobs(sample, { freshness: 'current', today }))).toEqual(['a', 'd']));
  it('keeps one level', () => expect(ids(filterJobs(sample, { freshness: 'aging', today }))).toEqual(['d']));
  it('ignores the age filter until today is known', () => expect(filterJobs(sample, { freshness: 'current' })).toHaveLength(4));
  it('sorts the newest posting first', () => expect(ids(filterJobs(sample, { sort: 'newest', today }))).toEqual(['c', 'a', 'd', 'b']));
});
