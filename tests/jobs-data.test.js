import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import jobs from '../data/jobs.json';
import { validateJobs } from '../lib/validate-jobs.js';

const byId = (id) => jobs.find((job) => job.id === id);

describe('job data', () => {
  it('holds 14 valid jobs with unique ids', () => {
    expect(jobs).toHaveLength(14);
    expect(validateJobs(jobs)).toEqual([]);
  });

  it('places the CPF job in Nong Chok, not at the Silom head office', () => {
    const { location } = byId('jobthai-1974184');
    expect(location.lng).toBeGreaterThan(100.8);
    expect(location.precision).toBe('approximate');
    expect(location.stations).toEqual([]);
  });

  it('contains no email address or phone number', () => {
    const raw = readFileSync('data/jobs.json', 'utf8');
    expect(raw).not.toMatch(/[\w.]+@[\w-]+\.\w+/);
    expect(raw).not.toMatch(/\b0\d{1,2}-\d{3}-\d{3,4}\b/);
  });
});

describe('validateJobs', () => {
  const valid = structuredClone(jobs[1]);
  const errorsFor = (change) => {
    const job = structuredClone(valid);
    change(job);
    return validateJobs([job]);
  };

  it.each([
    ['duplicate id', () => validateJobs([valid, valid])],
    ['missing title', () => errorsFor((j) => { j.title = ''; })],
    ['bad precision', () => errorsFor((j) => { j.location.precision = 'maybe'; })],
    ['mapped job without coordinates', () => errorsFor((j) => { j.location.lat = null; })],
    ['coordinates outside greater Bangkok', () => errorsFor((j) => { j.location.lat = 18.7; })],
    ['salary range reversed', () => errorsFor((j) => { j.salary.min = 90000; })],
    ['unsafe link', () => errorsFor((j) => { j.sourceUrl = 'javascript:alert(1)'; })],
    ['approximate location without a note', () => errorsFor((j) => { j.location.precision = 'approximate'; })],
  ])('rejects %s', (_, run) => {
    expect(run().length).toBeGreaterThan(0);
  });

  it('accepts a job with unknown location and no salary', () => {
    expect(errorsFor((j) => {
      j.location = { label: 'Bangkok', lat: null, lng: null, precision: 'unknown', note: null, stations: [] };
      j.salary = { min: null, max: null, postedText: null, origin: 'posting', confidence: null, sourceUrl: null };
    })).toEqual([]);
  });
});
