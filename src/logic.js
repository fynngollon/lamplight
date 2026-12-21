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

// Lumi's lines. Voice rules: one or two short sentences, fewest words on bad days, no "you should",
// no exclamation marks on hard days, no guilt for missed days, never diagnoses.
// 14 lines per mood: a line never repeats within 14 days for the same mood (see pickLine).
export const LINES = {
  calm: [
    'An ordinary day is allowed. Thanks for checking in.',
    'Nothing big to report is still worth writing down.',
    'Quiet day. I\'ll keep the lamp on.',
    'A bit of everything today. That\'s most days, really.',
    'Not great, not bad. Noticing the in-between days matters too.',
    'Thanks for stopping by the lamp tonight.',
    'Some days are just days. This one is written down now.',
    'A steady evening. Let\'s leave it at that.',
    'You checked in. That\'s the whole job tonight.',
    'Middle-of-the-road days count. They\'re what the week is made of.',
    'I\'m glad you came by. Rest well.',
    'Nothing to fix tonight. Just a day, noted.',
    'Plain days make the good ones easier to see.',
    'Logged and done. The evening is yours.',
  ],
  happy: [
    'That sounds like a good one. Notice what helped, it might help again.',
    'Good evening. I like it when the lamp is this bright.',
    'A good day. Hold on to how this feels.',
    'Nice. Whatever you did today, it worked.',
    'That\'s a day worth remembering.',
    'Good days deserve to be noticed too. Thanks for writing it down.',
    'The lamp is glowing tonight. So are you, a little.',
    'You looked after yourself today, and it shows.',
    'What made today good? Worth a moment\'s thought.',
    'Enjoy this evening. You earned a calm one.',
    'A bright one. I\'ll remember it for the next grey day.',
    'Good to see you like this.',
    'Today went well. That counts.',
    'This is a nice evening to sit by the lamp.',
  ],
  proud: [
    'That took effort, and you did it.',
    'Not perfect, just steady. Steady is what counts.',
    'You showed up. That\'s the hard part.',
    'This is what building a habit looks like.',
    'Small steps, and you keep taking them.',
    'I noticed the effort today.',
    'You did the thing, even though it\'s easy not to.',
    'That\'s real progress, even if it feels small.',
    'Look at you, keeping the lamp lit.',
    'Effort counts more than results. You put in effort.',
    'You keep coming back. That matters more than any single day.',
    'Today you followed through. Remember that.',
    'One evening at a time. You\'re doing it.',
    'Well done for sticking with it.',
  ],
  concerned: [
    'That sounds heavy. You don\'t have to fix it tonight.',
    'Anxious evenings are hard. You still stopped to notice it.',
    'Rough day. I\'m here.',
    'That was a tough one. It makes sense to feel worn out.',
    'Hard days happen. They don\'t cancel the good ones.',
    'Be as kind to yourself tonight as you would be to a friend.',
    'You wrote it down. That\'s a real step on a day like this.',
    'If it helps: breathe out a little longer than you breathe in.',
    'Nothing else needs doing tonight.',
    'That sounds like a lot to carry.',
    'Thanks for telling me. Rest if you can.',
    'A hard day. Tomorrow is a new page.',
    'It\'s okay to have nothing left tonight.',
    'I\'ll keep the lamp low and stay close.',
  ],
  comforting: [
    'It\'s been a rough few days. You deserve more support than a little app can give.',
    'This has been a lot, for a while now. You don\'t have to carry it alone.',
    'Several hard evenings in a row. Could you tell someone you trust?',
    'I\'m glad you keep checking in, even now.',
    'Hard stretches end, even when it doesn\'t feel like it.',
    'You\'re still here, still noticing. That takes strength.',
    'Talking to a real person can help. I\'ve put some options below.',
    'This week has been heavy. Be gentle with yourself.',
    'That sounds really hard. You don\'t need to be okay tonight.',
    'I\'m a small firefly, but I can tell this is a lot.',
    'Rest counts as doing something.',
    'One thing tonight: something warm, and an early night if you can.',
    'You keep showing up on hard days. That matters.',
    'It\'s okay to ask for help. It\'s a normal step, not a big one.',
  ],
};

const dayNumber = (key) => Math.round(parseDay(key).getTime() / 86400000);

/** Deterministic line for a mood and day: consecutive days walk through the list, so no repeat within its length. */
export function pickLine(mood, key) {
  const list = LINES[mood] || LINES.calm;
  return list[((dayNumber(key) % list.length) + list.length) % list.length];
}

/** Count bad or very bad days among the check-ins of the last `n` calendar days ending at `key`. */
export function badDaysInWindow(checkins, key, n = 7) {
  let count = 0;
  for (let i = 0; i < n; i++) {
    const t = classifyDay(checkins[addDays(key, -i)]);
    if (t === 'bad' || t === 'veryBad') count++;
  }
  return count;
}

/** A bad stretch: 3 or more bad days within the last 7 calendar days (today included). */
export const STRETCH_DAYS = 3;
export const STRETCH_WINDOW = 7;

/** Days since the previous check-in before `key`, or null if there is none. */
export function daysSincePrevious(checkins, key) {
  const prev = Object.keys(checkins).filter((k) => k < key).sort().pop();
  return prev ? dayNumber(key) - dayNumber(prev) : null;
}

/**
 * Lumi's reaction to today's check-in.
 * Returns { tone, mood, text, effort, suggestSupport } or null without a check-in.
 * mood is one of Lumi's states: calm, happy, proud, concerned, comforting.
 * Priority: comforting (very bad day or bad stretch) > concerned (bad day) > proud (effort) > happy > calm.
 */
export function companionReply(checkins, key, doneToday = 0) {
  const entry = checkins[key];
  const tone = classifyDay(entry);
  if (!tone) return null;
  const stretch = badDaysInWindow(checkins, key, STRETCH_WINDOW) >= STRETCH_DAYS;
  const gap = daysSincePrevious(checkins, key);
  const returned = gap != null && gap >= 3;
  const checkedIn = lastDays(checkins, key, 7).filter((d) => d.entry).length;
  const hard = tone === 'bad' || tone === 'veryBad';

  let mood;
  if (tone === 'veryBad' || stretch) mood = 'comforting';
  else if (hard) mood = 'concerned';
  else if (returned || doneToday >= 2 || checkedIn >= 5) mood = 'proud';
  else if (tone === 'good') mood = 'happy';
  else mood = 'calm';

  let effort = '';
  if (returned) effort = 'You came back after a few days away. That\'s the hard part.';
  else if (doneToday > 0) effort = doneToday === 1 ? 'And you finished a task today.' : `And you finished ${doneToday} tasks today.`;
  else if (!hard && checkedIn >= 5) effort = `${checkedIn} of the last 7 evenings.`;
  else if (entry.sleep != null && entry.sleep < 6) effort = 'Short sleep makes everything harder. An early night could help.';

  return { tone, mood, text: pickLine(mood, key), effort, suggestSupport: mood === 'comforting' };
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
