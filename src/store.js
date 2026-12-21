import { emptyState, normalizeState } from './logic.js';

export const STORAGE_KEY = 'lamplight.v1';
/** Keys used by earlier versions, newest first. Data found there is moved to STORAGE_KEY once. */
export const LEGACY_KEYS = ['evening.v1'];

/** Load from localStorage. Never throws: returns an empty state if storage is missing or broken. */
export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (raw) return normalizeState(JSON.parse(raw));
    return migrateLegacy(storage);
  } catch {
    return emptyState();
  }
}

/** Move data from an old key to STORAGE_KEY. The old key is removed only after the new one is written. */
function migrateLegacy(storage) {
  for (const key of LEGACY_KEYS) {
    const old = storage?.getItem(key);
    if (!old) continue;
    const state = normalizeState(JSON.parse(old));
    if (save(state, storage)) storage.removeItem(key);
    return state;
  }
  return emptyState();
}

/** Returns true when saved. */
export function save(state, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function wipe(storage = globalThis.localStorage) {
  try {
    for (const key of [STORAGE_KEY, ...LEGACY_KEYS]) storage.removeItem(key);
  } catch {
    /* storage unavailable: nothing to wipe */
  }
}

export function exportJson(state) {
  return JSON.stringify({ app: 'lamplight', exportedAt: new Date().toISOString(), ...state }, null, 2);
}

/** Parse an exported file. Throws on invalid JSON. */
export function importJson(text) {
  return normalizeState(JSON.parse(text));
}
