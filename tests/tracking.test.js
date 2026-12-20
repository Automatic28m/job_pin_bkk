import { beforeEach, describe, expect, it } from 'vitest';
import { createTrackingStore } from '../lib/tracking.js';

const memory = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
};
const backup = (applications, extra = {}) => JSON.stringify({ version: 1, home: null, applications, ...extra });

describe('tracking store', () => {
  let storage;
  let store;
  beforeEach(() => { storage = memory(); store = createTrackingStore(storage); });

  it('starts empty and available', async () => {
    expect(await store.list()).toEqual({ version: 1, home: null, applications: {}, available: true });
  });

  it('keeps earlier fields when one field changes and survives a reload', async () => {
    await store.save('a', { status: 'applied', appliedOn: '2027-01-10' });
    await store.save('a', { notes: 'Call HR' });
    const { applications } = await createTrackingStore(storage).list();
    expect(applications.a).toMatchObject({ status: 'applied', appliedOn: '2027-01-10', notes: 'Call HR', interviewAt: null });
    expect(applications.a.updatedAt).toBeTruthy();
  });

  it('round-trips through a backup file', async () => {
    await store.save('a', { status: 'offer', notes: 'ทดสอบ' });
    await store.setHome({ lat: 13.7, lng: 100.5 });
    const other = createTrackingStore(memory());
    expect(await other.importAll(await store.exportAll())).toEqual({ ok: true, count: 1 });
    const [a, b] = [await store.list(), await other.list()];
    expect(b).toEqual(a);
  });

  it('keeps the newer record when importing', async () => {
    await store.save('a', { status: 'interview' });
    await store.importAll(backup({ a: { status: 'applied', updatedAt: '2000-01-01T00:00:00Z' }, b: { status: 'applied', updatedAt: '2000-01-01T00:00:00Z' } }));
    const { applications } = await store.list();
    expect(applications.a.status).toBe('interview');
    expect(applications.b.status).toBe('applied');
  });

  it.each([
    ['broken JSON', '{oops'],
    ['null', 'null'],
    ['unsupported version', backup({}, { version: 2 })],
    ['unknown status', backup({ a: { status: 'hired', updatedAt: '2030-01-01T00:00:00Z' } })],
    ['list instead of records', backup([])],
    ['invalid timestamp', backup({ a: { status: 'applied', updatedAt: 'soon' } })],
    ['non-text notes', backup({ a: { status: 'applied', updatedAt: '2030-01-01T00:00:00Z', notes: { x: 1 } } })],
    ['invalid home', backup({}, { home: { lat: 'x', lng: 1 } })],
  ])('rejects %s and leaves data unchanged', async (_, text) => {
    await store.save('a', { status: 'applied' });
    const before = await store.list();
    const result = await store.importAll(text);
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
    expect(await store.list()).toEqual(before);
  });

  it('reports blocked storage but still works in memory', async () => {
    const fail = () => { throw new Error('blocked'); };
    const blocked = createTrackingStore({ getItem: fail, setItem: fail });
    expect((await blocked.list()).available).toBe(false);
    await blocked.save('a', { status: 'applied' });
    const state = await blocked.list();
    expect(state.applications.a.status).toBe('applied');
    expect(state.available).toBe(false);
  });

  it('sets damaged stored data aside instead of overwriting it', async () => {
    storage.setItem('jobpin:v1', '{damaged');
    expect((await createTrackingStore(storage).list()).applications).toEqual({});
    expect(storage.getItem('jobpin:v1:damaged')).toBe('{damaged');
  });
});
