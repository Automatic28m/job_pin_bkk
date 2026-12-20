import { STATUSES } from './config.js';
import { getStatus } from './jobs.js';

const localDate = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');

export function getStats(jobs, applications = {}, now = new Date()) {
  const byStatus = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  const categories = new Map();
  const upcoming = [];
  const today = localDate(now);
  let applied = 0;

  for (const job of jobs) {
    const status = getStatus(job, applications);
    const record = applications[job.id];
    byStatus[status] += 1;
    categories.set(job.category, (categories.get(job.category) ?? 0) + 1);
    if (['applied', 'interview', 'offer', 'rejected'].includes(status) || (status === 'withdrawn' && record?.appliedOn)) applied += 1;
    for (const [type, when] of [['interview', record?.interviewAt], ['followUp', record?.followUpOn]]) {
      if (when && when.slice(0, 10) >= today) upcoming.push({ job, type, when });
    }
  }

  return {
    total: jobs.length,
    applied,
    interviews: byStatus.interview,
    offers: byStatus.offer,
    byStatus,
    byCategory: [...categories].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count || a.category.localeCompare(b.category)),
    upcoming: upcoming.sort((a, b) => a.when.localeCompare(b.when)),
  };
}
