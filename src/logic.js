// Pure logic for the Lamplight app. No DOM, no storage: everything here is unit-tested.

export const MAX_TODAY = 3;
export const SCHEMA_VERSION = 1;

export const MOODS = [
  { value: 1, label: 'Awful' },
  { value: 2, label: 'Low' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
];

/** Local calendar date as YYYY-MM-DD (never UTC). */
export function dayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parse YYYY-MM-DD as a local date at noon (avoids DST edge cases). */
export function parseDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(key, n) {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export function emptyState() {
  return { version: SCHEMA_VERSION, checkins: {}, tasks: [] };
}

/** Accept anything (old data, imported file, garbage) and return a valid state. */
export function normalizeState(raw) {
  const s = emptyState();
  if (!raw || typeof raw !== 'object') return s;
  if (raw.checkins && typeof raw.checkins === 'object') {
    for (const [k, c] of Object.entries(raw.checkins)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !c || typeof c !== 'object') continue;
      const entry = validateCheckin(c);
      if (entry) s.checkins[k] = { ...entry, at: typeof c.at === 'string' ? c.at : null };
    }
  }
  if (Array.isArray(raw.tasks)) {
    for (const t of raw.tasks) {
      if (!t || typeof t.title !== 'string' || !t.title.trim()) continue;
      s.tasks.push({
        id: typeof t.id === 'string' ? t.id : makeId(),
        title: t.title.trim().slice(0, 200),
        createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
        today: typeof t.today === 'string' ? t.today : null,
        doneAt: typeof t.doneAt === 'string' ? t.doneAt : null,
      });
    }
  }
  return s;
}

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

/** Returns a clean check-in or null if required fields are missing. */
export function validateCheckin(c) {
  const anxiety = Number(c.anxiety);
  const mood = Number(c.mood);
  if (!Number.isFinite(anxiety) || !Number.isFinite(mood)) return null;
  const sleepNum = c.sleep === '' || c.sleep == null ? null : Number(c.sleep);
  return {
    anxiety: clamp(Math.round(anxiety), 0, 10),
    mood: clamp(Math.round(mood), 1, 5),
    sleep: sleepNum == null || !Number.isFinite(sleepNum) ? null : clamp(Math.round(sleepNum * 2) / 2, 0, 24),
    note: typeof c.note === 'string' ? c.note.slice(0, 2000) : '',
  };
}

export function saveCheckin(state, key, input, now = new Date()) {
  const entry = validateCheckin(input);
  if (!entry) return state;
  return { ...state, checkins: { ...state.checkins, [key]: { ...entry, at: now.toISOString() } } };
}

/** 'veryBad' | 'bad' | 'mixed' | 'good' */
export function classifyDay(entry) {
  if (!entry) return null;
  if (entry.anxiety >= 9 || entry.mood === 1) return 'veryBad';
  if (entry.anxiety >= 7 || entry.mood === 2) return 'bad';
  if (entry.mood >= 4 && entry.anxiety <= 4) return 'good';
  return 'mixed';
}

const REPLIES = {
  veryBad: [
    'That sounds like a really heavy day. You still showed up here, and that took something.',
    'Days like this are hard to carry. You don\'t have to fix anything tonight. Resting counts.',
    'Thank you for being honest about how bad it was. That\'s not weakness, it\'s paying attention.',
  ],
  bad: [
    'That was a tough one. It makes sense to feel worn out after a day like this.',
    'Hard days happen, and they don\'t cancel the good ones. Be as kind to yourself as you would be to a friend.',
    'You noticed how you feel and wrote it down. That is a real step, even on a rough day.',
  ],
  mixed: [
    'A bit of everything today. Thanks for checking in.',
    'Not great, not terrible. Noticing the in-between days matters too.',
    'Checked in. Small, steady steps like this add up.',
  ],
  good: [
    'Good day! What you did today helped make it one. Notice that.',
    'Nice. You put effort in, and it shows. Enjoy this evening.',
    'That\'s a day worth remembering. Well done for looking after yourself.',
  ],
};

function hashString(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * Count bad or very bad days among the check-ins of the last `n` calendar days ending at `key`.
 */
export function badDaysInWindow(checkins, key, n = 5) {
  let count = 0;
  for (let i = 0; i < n; i++) {
    const t = classifyDay(checkins[addDays(key, -i)]);
    if (t === 'bad' || t === 'veryBad') count++;
  }
  return count;
}

/**
 * Scripted companion reply.
 * Returns { tone, text, effort, suggestSupport }.
 * suggestSupport is true after a very bad day, or 3+ bad days in the last 5.
 */
export function companionReply(checkins, key, doneToday = 0) {
  const entry = checkins[key];
  const tone = classifyDay(entry);
  if (!tone) return null;
  const options = REPLIES[tone];
  const text = options[hashString(key) % options.length];
  let effort = '';
  if (doneToday > 0) {
    effort = doneToday === 1 ? 'And you finished a task today.' : `And you finished ${doneToday} tasks today.`;
  } else if (entry.sleep != null && entry.sleep < 6) {
    effort = 'Short sleep makes everything harder. An early night could help.';
  }
  const suggestSupport = tone === 'veryBad' || badDaysInWindow(checkins, key, 5) >= 3;
  return { tone, text, effort, suggestSupport };
}

/** The last 7 calendar days ending today, oldest first. */
export function lastDays(checkins, key, n = 7) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const k = addDays(key, -i);
    out.push({ key: k, entry: checkins[k] || null });
  }
  return out;
}

/** "X of last 7 days" summary. Averages are null when there's no data. */
export function weekSummary(checkins, key) {
  const days = lastDays(checkins, key, 7).filter((d) => d.entry);
  const avg = (f) => {
    const vals = days.map((d) => d.entry[f]).filter((v) => v != null);
    return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
  };
  return { checkedIn: days.length, of: 7, anxiety: avg('anxiety'), mood: avg('mood'), sleep: avg('sleep') };
}

// ---------- Tasks ----------

export function makeId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function addTask(state, title, now = new Date()) {
  const t = String(title || '').trim().slice(0, 200);
  if (!t) return state;
  return {
    ...state,
    tasks: [...state.tasks, { id: makeId(), title: t, createdAt: now.toISOString(), today: null, doneAt: null }],
  };
}

/** Tasks picked for today that are not done yet. */
export function todayTasks(state, key) {
  return state.tasks.filter((t) => t.today === key && !t.doneAt);
}

/** Open tasks not picked for today (includes tasks picked on an earlier day and not done). */
export function somedayTasks(state, key) {
  return state.tasks.filter((t) => !t.doneAt && t.today !== key);
}

export function doneLog(state) {
  return state.tasks.filter((t) => t.doneAt).sort((a, b) => b.doneAt.localeCompare(a.doneAt));
}

export function doneOn(state, key) {
  return state.tasks.filter((t) => t.doneAt && dayKey(new Date(t.doneAt)) === key).length;
}

function mapTask(state, id, fn) {
  return { ...state, tasks: state.tasks.map((t) => (t.id === id ? fn(t) : t)) };
}

/** Pick a task for today. Refused (state unchanged) when today already holds MAX_TODAY. */
export function pickForToday(state, id, key) {
  if (todayTasks(state, key).length >= MAX_TODAY) return state;
  return mapTask(state, id, (t) => (t.doneAt ? t : { ...t, today: key }));
}

export function unpick(state, id) {
  return mapTask(state, id, (t) => ({ ...t, today: null }));
}

export function completeTask(state, id, now = new Date()) {
  return mapTask(state, id, (t) => ({ ...t, doneAt: now.toISOString() }));
}

export function undoComplete(state, id) {
  return mapTask(state, id, (t) => ({ ...t, doneAt: null }));
}

export function deleteTask(state, id) {
  return { ...state, tasks: state.tasks.filter((t) => t.id !== id) };
}
