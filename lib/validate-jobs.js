const POSTING = ['open', 'closed', 'removed'];
const ORIGIN = ['posting', 'research'];
const CONFIDENCE = ['high', 'medium', 'low', null];
const PRECISION = ['exact', 'approximate', 'unknown'];
const AREA = { lat: [13.4, 14.1], lng: [100.2, 101.0] };

const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && !Number.isNaN(Date.parse(value));
const isLink = (value) => /^https?:\/\/\S+$/.test(value ?? '');
const within = (value, [min, max]) => Number.isFinite(value) && value >= min && value <= max;
const countOrNull = (value) => value === null || (Number.isInteger(value) && value >= 0);

/** Returns a list of readable problems. An empty list means the data is valid. */
export function validateJobs(jobs) {
  if (!Array.isArray(jobs)) return ['jobs must be a list'];
  const errors = [];
  const seen = new Set();

  jobs.forEach((job, index) => {
    const check = (ok, message) => { if (!ok) errors.push(`${job?.id ?? `item ${index}`}: ${message}`); };
    const { company, salary, experience, location, originalText } = job ?? {};

    check(/^[a-z]+-\d+$/.test(job?.id ?? ''), 'id must look like "jobthai-123"');
    check(!seen.has(job?.id), 'id is duplicated');
    seen.add(job?.id);

    for (const key of ['title', 'category', 'summary']) check(isText(job?.[key]), `${key} is missing`);
    check(isLink(job?.sourceUrl), 'sourceUrl must be a web link');
    check(POSTING.includes(job?.postingStatus), 'postingStatus is not valid');
    check(isDate(job?.postedUpdatedAt) && isDate(job?.checkedAt), 'dates must be YYYY-MM-DD');
    check(['postedAt', 'closingAt'].every((key) => job?.[key] === undefined || job[key] === null || isDate(job[key])), 'postedAt and closingAt must be YYYY-MM-DD or null');
    check(Array.isArray(job?.qualifications) && job.qualifications.every(isText), 'qualifications must be a list of text');
    check(Array.isArray(job?.tags), 'tags must be a list');

    check(isText(company?.name) && isText(company?.description), 'company name or description is missing');
    check(company?.website === null || isLink(company?.website), 'company website must be a web link or null');
    check(ORIGIN.includes(company?.size?.origin) && CONFIDENCE.includes(company?.size?.confidence), 'company size source is not valid');

    const { min = null, max = null } = salary ?? {};
    check(countOrNull(min) && countOrNull(max) && (min === null || max === null || min <= max), 'salary range is not valid');
    check(ORIGIN.includes(salary?.origin) && CONFIDENCE.includes(salary?.confidence), 'salary source is not valid');
    for (const url of [salary?.sourceUrl, company?.size?.sourceUrl]) check(url === null || isLink(url), 'source link is not valid');

    const { minYears = null, maxYears = null } = experience ?? {};
    check(countOrNull(minYears) && countOrNull(maxYears) && (minYears === null || maxYears === null || minYears <= maxYears), 'experience range is not valid');
    check(['th', 'en'].includes(originalText?.language) && isText(originalText?.description), 'original text is missing');

    check(PRECISION.includes(location?.precision), 'location precision is not valid');
    check(isText(location?.label), 'location label is missing');
    check(Array.isArray(location?.stations), 'stations must be a list');
    if (location?.precision === 'unknown') check(location.lat === null && location.lng === null, 'unknown location must not have coordinates');
    else check(within(location?.lat, AREA.lat) && within(location?.lng, AREA.lng), 'coordinates are missing or outside greater Bangkok');
    if (location?.precision === 'approximate') check(isText(location.note), 'approximate location needs a note');
  });

  return errors;
}
