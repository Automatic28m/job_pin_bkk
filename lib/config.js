export const SITE = { name: 'JobPin', suffix: 'BKK', description: 'Track job applications and see where each job is in Bangkok.' };

export const MAP = {
  styles: {
    light: 'https://tiles.openfreemap.org/styles/positron',
    dark: 'https://tiles.openfreemap.org/styles/dark',
  },
  center: [100.5583, 13.7563],
  zoom: 10.6,
  minZoom: 8,
  maxZoom: 18,
  // "Reset view" shows this whole area. Change it here to use another city.
  city: { name: 'Bangkok', bounds: [[100.328, 13.494], [100.939, 13.956]] },
  tilt: { initial: 50, min: 10, max: 60 },
};

export const STATUSES = ['saved', 'applied', 'interview', 'offer', 'rejected', 'withdrawn'];
export const STATUS_LABELS = {
  saved: 'Saved', applied: 'Applied', interview: 'Interview', offer: 'Offer', rejected: 'Rejected', withdrawn: 'Withdrawn',
};

export const FITS = ['open', 'stretch', 'experienced'];
export const FIT_LABELS = { open: 'Open', stretch: 'Stretch', experienced: 'Experienced' };
export const FIT_HINTS = {
  open: 'Accepts new graduates or 0 years of experience',
  stretch: 'Asks for 1 year, or does not state the years',
  experienced: 'Asks for at least 2 years of experience',
};

// Posting age in days. Each level lasts up to its number of days; anything older is "likely_expired".
export const FRESHNESS = {
  job: [['new', 7], ['active', 30], ['aging', 60]],
  rental: [['fresh', 14], ['aging', 30]],
};
export const FRESHNESS_LABELS = {
  new: 'New', active: 'Active', fresh: 'Fresh', aging: 'Aging', likely_expired: 'Likely expired', closed: 'Closed', unknown: 'Date unknown',
};
export const FRESHNESS_HINTS = {
  new: 'Posted or updated in the last 7 days',
  active: 'Posted or updated 8–30 days ago',
  fresh: 'Posted or updated in the last 14 days',
  aging: 'An older posting. Check that it is still open',
  likely_expired: 'An old posting that has probably been filled',
  closed: 'The posting is closed, removed or past its closing date',
  unknown: 'The posting does not show a date',
};
