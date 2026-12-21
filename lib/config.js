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
