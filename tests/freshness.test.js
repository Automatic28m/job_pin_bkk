import { describe, expect, test } from 'vitest';
import { bangkokToday, daysBetween, describeAge, getFreshness } from '../lib/freshness.js';

const job = (fields) => ({ postingStatus: 'open', postedUpdatedAt: null, ...fields });
const level = (fields, today = '2026-12-31', kind = 'job') => getFreshness(job(fields), { today, kind }).level;

describe('posting freshness', () => {
  test('uses the Bangkok calendar day', () => {
    expect(bangkokToday(new Date('2026-12-20T16:59:00Z'))).toBe('2026-12-20');
    expect(bangkokToday(new Date('2026-12-20T17:00:00Z'))).toBe('2026-12-21');
  });

  test('counts whole days between dates', () => {
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(30);
    expect(daysBetween('2026-02-28', '2026-03-01')).toBe(1);
    expect(daysBetween('2026-12-31T23:00', '2027-01-01')).toBe(1);
  });

  test('grades job postings at each boundary', () => {
    const at = (days) => level({ postedUpdatedAt: '2026-12-31' }, new Date(Date.UTC(2026, 11, 31 + days)).toISOString().slice(0, 10));
    expect([0, 7, 8, 30, 31, 60, 61].map(at)).toEqual(['new', 'new', 'active', 'active', 'aging', 'aging', 'likely_expired']);
  });

  test('grades rental listings on a shorter scale', () => {
    const at = (date) => level({ postedUpdatedAt: date }, '2026-12-31', 'rental');
    expect(['2026-12-17', '2026-12-16', '2026-12-01', '2026-11-30'].map(at)).toEqual(['fresh', 'aging', 'aging', 'likely_expired']);
  });

  test('marks closed and removed postings as closed whatever their age', () => {
    expect(level({ postingStatus: 'closed', postedUpdatedAt: '2026-12-30' })).toBe('closed');
    expect(level({ postingStatus: 'removed', postedUpdatedAt: '2026-12-30' })).toBe('closed');
    expect(level({ linkStatus: 'removed', postedUpdatedAt: '2026-12-30' })).toBe('closed');
  });

  test('closes a posting after its closing date but not on it', () => {
    expect(level({ postedUpdatedAt: '2026-12-30', closingAt: '2026-12-30' })).toBe('closed');
    expect(level({ postedUpdatedAt: '2026-12-30', closingAt: '2026-12-31' })).toBe('new');
  });

  test('counts from the newer of the posted and updated dates', () => {
    const result = getFreshness(job({ postedAt: '2026-10-01', sourceUpdatedAt: '2026-12-29' }), { today: '2026-12-31' });
    expect(result).toMatchObject({ level: 'new', days: 2, date: '2026-12-29', basis: 'updated' });
    expect(getFreshness(job({ postedAt: '2026-12-29', postedUpdatedAt: '2026-12-29' }), { today: '2026-12-31' }).basis).toBe('posted');
  });

  test('falls back to the date the item was added, then to unknown', () => {
    expect(getFreshness(job({}), { today: '2026-12-31', addedAt: '2026-12-01T10:00:00+07:00' })).toMatchObject({ level: 'active', basis: 'added' });
    expect(getFreshness(job({}), { today: '2026-12-31' })).toMatchObject({ level: 'unknown', days: null, basis: null });
  });

  test('treats a date in the future as today', () => {
    expect(getFreshness(job({ postedUpdatedAt: '2027-01-03' }), { today: '2026-12-31' })).toMatchObject({ level: 'new', days: 0 });
  });

  test('describes the age in words', () => {
    const at = (days, basis = 'updated') => describeAge({ date: '2026-12-12', days, basis });
    expect(at(0)).toBe('Updated 12 Dec 2026 (today)');
    expect(at(1, 'posted')).toBe('Posted 12 Dec 2026 (1 day ago)');
    expect(at(9, 'added')).toBe('Added 12 Dec 2026 (9 days ago)');
    expect(describeAge({ date: null, days: null, basis: null })).toBe('Posted date unknown');
  });
});
