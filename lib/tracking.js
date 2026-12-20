import { STATUSES } from './config.js';

const KEY = 'jobpin:v1';
const VERSION = 1;
const EMPTY_RECORD = { status: 'saved', appliedOn: null, interviewAt: null, followUpOn: null, notes: '', updatedAt: null };
const emptyState = () => ({ version: VERSION, home: null, applications: {} });

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isHome = (home) => home === null || (isObject(home) && Number.isFinite(home.lat) && Math.abs(home.lat) <= 90 && Number.isFinite(home.lng) && Math.abs(home.lng) <= 180);
const isDateText = (value) => value === null || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(value) && !Number.isNaN(Date.parse(value)));

/** Reads a saved state or backup. Throws with a readable message when it is not valid. */
function parseState(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This file is not a valid JobPin backup.'); }
  if (!isObject(data) || !isObject(data.applications)) throw new Error('This file is not a valid JobPin backup.');
  if (data.version !== VERSION) throw new Error('This backup was made by an unsupported version.');
  if (!isHome(data.home ?? null)) throw new Error('The home location in this backup is not valid.');

  const entries = Object.entries(data.applications).map(([id, value]) => {
    const record = { ...EMPTY_RECORD, ...(isObject(value) ? value : { status: null }) };
    const valid = STATUSES.includes(record.status)
      && [record.appliedOn, record.interviewAt, record.followUpOn].every(isDateText)
      && typeof record.notes === 'string'
      && typeof record.updatedAt === 'string' && !Number.isNaN(Date.parse(record.updatedAt));
    if (!valid) throw new Error(`The record for "${id}" in this backup is not valid.`);
    return [id, Object.fromEntries(Object.keys(EMPTY_RECORD).map((key) => [key, record[key]]))];
  });
  return { version: VERSION, home: data.home ?? null, applications: Object.fromEntries(entries) };
}

/**
 * The only module that reads or writes personal data. Methods are async so the
 * browser storage behind it can later be replaced by a database.
 */
export function createTrackingStore(storage) {
  let available = true;
  let memory = emptyState();

  function read() {
    if (!available) return memory;
    let text;
    try { text = storage.getItem(KEY); } catch { available = false; return memory; }
    if (text === null) return emptyState();
    try { return parseState(text); } catch {
      try { storage.setItem(`${KEY}:damaged`, text); } catch { /* the original stays in place until the next save */ }
      return emptyState();
    }
  }

  function write(state) {
    memory = state;
    if (!available) return;
    try { storage.setItem(KEY, JSON.stringify(state)); } catch { available = false; }
  }

  return {
    async list() {
      const state = read();
      return { ...state, available };
    },
    async save(id, patch) {
      const state = read();
      const record = { ...EMPTY_RECORD, ...state.applications[id], ...patch, updatedAt: new Date().toISOString() };
      write({ ...state, applications: { ...state.applications, [id]: record } });
    },
    async setHome(home) {
      write({ ...read(), home });
    },
    async exportAll() {
      return JSON.stringify(read(), null, 2);
    },
    async importAll(text) {
      let incoming;
      try { incoming = parseState(text); } catch (error) { return { ok: false, error: error.message }; }
      const state = read();
      const applications = { ...state.applications };
      for (const [id, record] of Object.entries(incoming.applications)) {
        if (!applications[id] || Date.parse(record.updatedAt) > Date.parse(applications[id].updatedAt)) applications[id] = record;
      }
      write({ ...state, home: incoming.home ?? state.home, applications });
      return { ok: true, count: Object.keys(incoming.applications).length };
    },
  };
}
