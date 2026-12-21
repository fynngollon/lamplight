import { emptyState, normalizeState } from './logic.js';

export const STORAGE_KEY = 'evening.v1';

/** Load from localStorage. Never throws: returns an empty state if storage is missing or broken. */
export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    return raw ? normalizeState(JSON.parse(raw)) : emptyState();
  } catch {
    return emptyState();
  }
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
    storage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: nothing to wipe */
  }
}

export function exportJson(state) {
  return JSON.stringify({ app: 'evening', exportedAt: new Date().toISOString(), ...state }, null, 2);
}

/** Parse an exported file. Throws on invalid JSON. */
export function importJson(text) {
  return normalizeState(JSON.parse(text));
}
