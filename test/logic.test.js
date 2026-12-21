import { describe, it, expect } from 'vitest';
import {
  dayKey, addDays, emptyState, normalizeState, validateCheckin, saveCheckin, classifyDay,
  companionReply, badDaysInWindow, LINES, pickLine, daysSincePrevious, lastDays, weekSummary, addTask, todayTasks, somedayTasks,
  pickForToday, unpick, completeTask, undoComplete, deleteTask, doneLog, doneOn, MAX_TODAY,
} from '../src/logic.js';
import { load, save, wipe, exportJson, importJson, STORAGE_KEY, LEGACY_KEYS } from '../src/store.js';
import { lumiSvg, MOODS as LUMI_MOODS } from '../src/lumi.js';

const T = '2026-12-21';
const e = (mood, anxiety, sleep = 7) => ({ mood, anxiety, sleep, note: '' });

describe('dates', () => {
  it('uses the local calendar date', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('check-in validation', () => {
  it('clamps and rounds values', () => {
    expect(validateCheckin({ mood: 9, anxiety: -3, sleep: '7.3', note: 'x' })).toEqual({ mood: 5, anxiety: 0, sleep: 7.5, note: 'x' });
  });
  it('treats empty sleep as unknown', () => {
    expect(validateCheckin({ mood: 3, anxiety: 3, sleep: '' }).sleep).toBeNull();
  });
  it('rejects a check-in without a mood', () => {
    expect(validateCheckin({ anxiety: 3 })).toBeNull();
    expect(saveCheckin(emptyState(), T, { anxiety: 3 })).toEqual(emptyState());
  });
  it('overwrites the same day instead of adding a second entry', () => {
    let s = saveCheckin(emptyState(), T, e(2, 8));
    s = saveCheckin(s, T, e(4, 2));
    expect(Object.keys(s.checkins)).toEqual([T]);
    expect(s.checkins[T].mood).toBe(4);
  });
});

describe('companion', () => {
  it('classifies days', () => {
    expect(classifyDay(e(1, 0))).toBe('veryBad');
    expect(classifyDay(e(3, 9))).toBe('veryBad');
    expect(classifyDay(e(2, 3))).toBe('bad');
    expect(classifyDay(e(3, 7))).toBe('bad');
    expect(classifyDay(e(4, 4))).toBe('good');
    expect(classifyDay(e(5, 6))).toBe('mixed');
    expect(classifyDay(null)).toBeNull();
  });
  it('returns null without a check-in', () => {
    expect(companionReply({}, T)).toBeNull();
  });
  it('maps day types to Lumi moods', () => {
    expect(companionReply({ [T]: e(3, 5) }, T).mood).toBe('calm');
    expect(companionReply({ [T]: e(4, 2) }, T).mood).toBe('happy');
    expect(companionReply({ [T]: e(2, 5) }, T).mood).toBe('concerned');
    expect(companionReply({ [T]: e(1, 5) }, T).mood).toBe('comforting');
  });
  it('suggests support after one very bad day', () => {
    expect(companionReply({ [T]: e(1, 5) }, T).suggestSupport).toBe(true);
  });
  it('does not suggest support after a single bad day', () => {
    expect(companionReply({ [T]: e(2, 5) }, T).suggestSupport).toBe(false);
  });
  it('treats 3 bad days in the last 7 as a bad stretch', () => {
    const c = { [T]: e(3, 5), [addDays(T, -3)]: e(3, 8), [addDays(T, -5)]: e(2, 2), [addDays(T, -6)]: e(2, 2) };
    expect(badDaysInWindow(c, T)).toBe(3);
    const r = companionReply(c, T);
    expect(r.mood).toBe('comforting');
    expect(r.suggestSupport).toBe(true);
  });
  it('ignores bad days older than 7 days', () => {
    const c = { [T]: e(2, 5), [addDays(T, -1)]: e(2, 5), [addDays(T, -7)]: e(2, 5) };
    expect(companionReply(c, T).mood).toBe('concerned');
  });
  it('is proud when you come back after 3+ days away', () => {
    const c = { [T]: e(3, 5), [addDays(T, -4)]: e(3, 5) };
    expect(daysSincePrevious(c, T)).toBe(4);
    const r = companionReply(c, T);
    expect(r.mood).toBe('proud');
    expect(r.effort).toMatch(/came back/);
  });
  it('is proud after 2 finished tasks or 5 of 7 check-ins, but not on a bad day', () => {
    expect(companionReply({ [T]: e(4, 2) }, T, 2).mood).toBe('proud');
    const five = Object.fromEntries([0, 1, 2, 3, 4].map((i) => [addDays(T, -i), e(3, 4)]));
    expect(companionReply(five, T).mood).toBe('proud');
    expect(companionReply(five, T).effort).toMatch(/5 of the last 7/);
    expect(companionReply({ ...five, [T]: e(2, 4) }, T).mood).toBe('concerned');
  });
  it('praises finished tasks', () => {
    expect(companionReply({ [T]: e(4, 2) }, T, 2).effort).toMatch(/2 tasks/);
  });
  it('mentions short sleep when nothing else applies', () => {
    expect(companionReply({ [T]: e(3, 5, 4) }, T, 0).effort).toMatch(/sleep/i);
  });
  it('has at least 10 lines for every Lumi mood', () => {
    expect(Object.keys(LINES).sort()).toEqual([...LUMI_MOODS].sort());
    for (const m of LUMI_MOODS) expect(LINES[m].length).toBeGreaterThanOrEqual(10);
  });
  it('never repeats a line within 14 days for the same mood', () => {
    for (const m of LUMI_MOODS) {
      const seen = new Set();
      for (let i = 0; i < 14; i++) seen.add(pickLine(m, addDays(T, i)));
      expect(seen.size).toBe(14);
    }
  });
  it('keeps hard-day lines calm: no exclamation marks, no "you should"', () => {
    for (const l of [...LINES.concerned, ...LINES.comforting]) expect(l).not.toMatch(/!|you should/i);
  });
});

describe('7-day trend', () => {
  it('returns 7 days oldest first, with gaps as null', () => {
    const days = lastDays({ [T]: e(3, 3) }, T);
    expect(days).toHaveLength(7);
    expect(days[0].key).toBe(addDays(T, -6));
    expect(days[6].entry.mood).toBe(3);
    expect(days[3].entry).toBeNull();
  });
  it('counts "X of last 7 days" and averages', () => {
    const c = { [T]: e(4, 2, 8), [addDays(T, -1)]: e(2, 6, null), [addDays(T, -7)]: e(1, 10) };
    expect(weekSummary(c, T)).toEqual({ checkedIn: 2, of: 7, anxiety: 4, mood: 3, sleep: 8 });
  });
  it('has null averages with no data', () => {
    expect(weekSummary({}, T).mood).toBeNull();
  });
});

describe('tasks', () => {
  const three = () => ['a', 'b', 'c', 'd'].reduce((s, t) => addTask(s, t), emptyState());

  it('ignores blank titles', () => {
    expect(addTask(emptyState(), '   ').tasks).toHaveLength(0);
  });
  it(`allows at most ${MAX_TODAY} tasks for today`, () => {
    let s = three();
    for (const t of s.tasks) s = pickForToday(s, t.id, T);
    expect(todayTasks(s, T)).toHaveLength(MAX_TODAY);
    expect(somedayTasks(s, T).map((t) => t.title)).toEqual(['d']);
  });
  it('frees a slot when a task is done', () => {
    let s = three();
    const [a, b, c, d] = s.tasks;
    for (const t of [a, b, c]) s = pickForToday(s, t.id, T);
    s = completeTask(s, a.id, new Date(2026, 11, 21, 20));
    s = pickForToday(s, d.id, T);
    expect(todayTasks(s, T).map((t) => t.title)).toEqual(['b', 'c', 'd']);
    expect(doneLog(s).map((t) => t.title)).toEqual(['a']);
    expect(doneOn(s, T)).toBe(1);
  });
  it('returns unfinished tasks from an earlier day to someday', () => {
    let s = three();
    s = pickForToday(s, s.tasks[0].id, addDays(T, -1));
    expect(todayTasks(s, T)).toHaveLength(0);
    expect(somedayTasks(s, T)).toHaveLength(4);
  });
  it('unpicks, undoes and deletes', () => {
    let s = three();
    const id = s.tasks[0].id;
    s = unpick(pickForToday(s, id, T), id);
    expect(todayTasks(s, T)).toHaveLength(0);
    s = undoComplete(completeTask(s, id), id);
    expect(doneLog(s)).toHaveLength(0);
    expect(deleteTask(s, id).tasks).toHaveLength(3);
  });
  it('sorts the done-log newest first', () => {
    let s = three();
    s = completeTask(s, s.tasks[0].id, new Date(2026, 11, 1));
    s = completeTask(s, s.tasks[1].id, new Date(2026, 11, 5));
    expect(doneLog(s).map((t) => t.title)).toEqual(['b', 'a']);
  });
});

describe('storage, export and import', () => {
  const mem = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  };
  it('round-trips through storage', () => {
    const st = mem();
    const s = addTask(saveCheckin(emptyState(), T, e(3, 4)), 'x');
    expect(save(s, st)).toBe(true);
    expect(load(st)).toEqual(s);
  });
  it('survives missing or broken storage', () => {
    expect(load(undefined)).toEqual(emptyState());
    const st = mem();
    st.setItem(STORAGE_KEY, '{not json');
    expect(load(st)).toEqual(emptyState());
    expect(save(emptyState(), { setItem: () => { throw new Error('quota'); } })).toBe(false);
  });
  it('wipes everything', () => {
    const st = mem();
    save(addTask(emptyState(), 'x'), st);
    wipe(st);
    expect(load(st)).toEqual(emptyState());
  });
  it('imports its own export', () => {
    const s = addTask(saveCheckin(emptyState(), T, e(5, 1)), 'y');
    expect(importJson(exportJson(s))).toEqual(s);
  });
  it('drops invalid records on import', () => {
    const s = normalizeState({ checkins: { bad: e(3, 3), [T]: { mood: 'x' } }, tasks: [{ title: '' }, null, { title: 'ok' }] });
    expect(s.checkins).toEqual({});
    expect(s.tasks.map((t) => t.title)).toEqual(['ok']);
  });
  it('rejects non-JSON on import', () => {
    expect(() => importJson('nope')).toThrow();
  });
  it('moves data from the old evening.v1 key and keeps every check-in', () => {
    const st = mem();
    const old = addTask(saveCheckin(saveCheckin(emptyState(), T, e(2, 7)), addDays(T, -1), e(4, 3)), 'x');
    st.setItem('evening.v1', JSON.stringify(old));
    expect(LEGACY_KEYS).toContain('evening.v1');
    expect(load(st)).toEqual(old);
    expect(JSON.parse(st.getItem(STORAGE_KEY))).toEqual(old);
    expect(st.getItem('evening.v1')).toBeNull();
  });
  it('prefers the new key over leftover old data', () => {
    const st = mem();
    st.setItem('evening.v1', JSON.stringify(addTask(emptyState(), 'old')));
    save(addTask(emptyState(), 'new'), st);
    expect(load(st).tasks.map((t) => t.title)).toEqual(['new']);
  });
  it('keeps the old data if the new key cannot be written', () => {
    const st = mem();
    st.setItem('evening.v1', JSON.stringify(addTask(emptyState(), 'keep')));
    const ro = { ...st, setItem: () => { throw new Error('quota'); } };
    expect(load(ro).tasks.map((t) => t.title)).toEqual(['keep']);
    expect(st.getItem('evening.v1')).not.toBeNull();
  });
  it('wipe also clears the old key', () => {
    const st = mem();
    st.setItem('evening.v1', '{}');
    wipe(st);
    expect(st.getItem('evening.v1')).toBeNull();
  });
});

describe('Lumi', () => {
  it('draws every mood and falls back to calm for unknown ones', () => {
    for (const m of LUMI_MOODS) expect(lumiSvg(m)).toContain(`data-mood="${m}"`);
    expect(lumiSvg('nope')).toContain('data-mood="calm"');
  });
});
