import {
  MOODS, MAX_TODAY, dayKey, parseDay, saveCheckin, companionReply, lastDays, weekSummary,
  addTask, todayTasks, somedayTasks, doneLog, doneOn, pickForToday, unpick, completeTask,
  undoComplete, deleteTask,
} from './logic.js';
import { load, save, wipe, exportJson, importJson } from './store.js';
import { mountLumi } from './lumi.js';

{
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const VIEWS = ['checkin', 'today', 'week', 'data'];

  let state = load();
  let storageOk = true;
  const today = () => dayKey(new Date());

  function commit(next) {
    state = next;
    storageOk = save(state);
    render();
  }

  // ---- mood faces: mouth curve from frown (1) to smile (5)
  const face = (v) => {
    const c = 22 + (v - 3) * 3.5;
    return `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="11" cy="13" r="1.8" fill="currentColor"/><circle cx="21" cy="13" r="1.8" fill="currentColor"/><path d="M10 21 Q16 ${c} 22 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  };
  $('moods').innerHTML = MOODS.map((m) => `<label><input type="radio" name="mood" id="mood-${m.value}" value="${m.value}"><span>${face(m.value)}${m.label}</span></label>`).join('');

  const fmtDate = (key, opts) => parseDay(key).toLocaleDateString(undefined, opts);

  // ---- routing
  function route() {
    const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'checkin';
    for (const id of VIEWS) $(`v-${id}`).hidden = id !== v;
    for (const a of document.querySelectorAll('.tabs a')) {
      if (a.dataset.view === v) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  }
  addEventListener('hashchange', route);

  // ---- check-in
  function fillForm() {
    const e = state.checkins[today()];
    if (!e) return;
    $(`mood-${e.mood}`).checked = true;
    $('anxiety').value = e.anxiety;
    $('anxiety-out').value = e.anxiety;
    $('sleep').value = e.sleep ?? '';
    $('note').value = e.note;
  }

  $('anxiety').addEventListener('input', () => { $('anxiety-out').value = $('anxiety').value; });

  $('checkin-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    if (!fd.get('mood')) {
      $('checkin-status').textContent = 'Pick a mood first.';
      return;
    }
    commit(saveCheckin(state, today(), {
      mood: fd.get('mood'), anxiety: fd.get('anxiety'), sleep: fd.get('sleep'), note: fd.get('note'),
    }));
    $('checkin-status').textContent = storageOk ? 'Saved.' : 'Shown, but this browser would not save it.';
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('reply').scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  });

  const lumi = mountLumi($('lumi'), { mood: 'calm' });
  let lastMood = null;
  function renderReply() {
    const r = companionReply(state.checkins, today(), doneOn(state, today()));
    $('support').hidden = !r?.suggestSupport;
    const mood = r ? r.mood : 'calm';
    lumi.setMood(mood);
    if (r && lastMood !== null && mood !== lastMood && (mood === 'happy' || mood === 'proud')) lumi.flutter();
    lastMood = mood;
    $('reply-text').textContent = r ? r.text : 'Good evening. How was today?';
    $('reply-effort').textContent = r ? r.effort : '';
    $('save-checkin').textContent = r ? 'Update check-in' : 'Save check-in';
  }

  // ---- tasks
  const key = () => today();
  function renderTasks() {
    const t = todayTasks(state, key());
    const s = somedayTasks(state, key());
    const d = doneLog(state);
    const full = t.length >= MAX_TODAY;
    $('today-count').textContent = `${t.length} of ${MAX_TODAY}`;
    $('today-empty').hidden = t.length > 0;
    $('today-list').innerHTML = t.map((x) => `<li><button class="check" data-act="done" data-id="${esc(x.id)}" aria-label="Mark done: ${esc(x.title)}"></button><span class="t">${esc(x.title)}</span><button class="icon" data-act="unpick" data-id="${esc(x.id)}" aria-label="Back to someday">↩</button></li>`).join('');
    $('someday-list').innerHTML = s.length
      ? s.map((x) => `<li><span class="t">${esc(x.title)}</span><button data-act="pick" data-id="${esc(x.id)}" ${full ? 'disabled title="Today is full"' : ''}>Today</button><button class="icon" data-act="del" data-id="${esc(x.id)}" aria-label="Delete ${esc(x.title)}">✕</button></li>`).join('')
      : '<li class="muted">Nothing here yet.</li>';
    $('done-count').textContent = `(${d.length})`;
    $('done-list').innerHTML = d.length
      ? d.slice(0, 100).map((x) => `<li><span class="t">${esc(x.title)}</span><span class="when">${esc(new Date(x.doneAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))}</span><button class="icon" data-act="undo" data-id="${esc(x.id)}" aria-label="Undo">↺</button></li>`).join('')
      : '<li class="muted">Finished tasks will collect here.</li>';
  }

  const ACTS = {
    done: (id) => completeTask(state, id),
    unpick: (id) => unpick(state, id),
    pick: (id) => pickForToday(state, id, key()),
    del: (id) => deleteTask(state, id),
    undo: (id) => undoComplete(state, id),
  };
  $('v-today').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-act]');
    if (b) commit(ACTS[b.dataset.act](b.dataset.id));
  });
  $('add-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    commit(addTask(state, $('new-task').value));
    $('new-task').value = '';
    $('new-task').focus();
  });

  // ---- week
  function renderWeek() {
    const w = weekSummary(state.checkins, today());
    $('week-title').textContent = `Checked in ${w.checkedIn} of the last 7 days`;
    const stat = (v, l, cls = '') => `<div class="stat ${cls}"><b>${v ?? '–'}</b><span>${l}</span></div>`;
    $('week-stats').innerHTML = stat(`${w.checkedIn}/7`, 'days checked in', 'hero') + stat(w.mood, 'avg mood (1–5)') + stat(w.anxiety, 'avg anxiety (0–10)') + stat(w.sleep, 'avg sleep (h)');
    $('week-chart').innerHTML = lastDays(state.checkins, today()).map((d, i) => {
      const e = d.entry;
      const bars = e
        ? `<div class="bars" title="Mood ${e.mood}/5, anxiety ${e.anxiety}/10"><i class="m" style="height:${e.mood * 20}%"></i><i class="a" style="height:${Math.max(e.anxiety * 10, 2)}%"></i></div>`
        : '<div class="bars none"></div>';
      return `<div class="day ${i === 6 ? 'today' : ''}">${bars}<small>${esc(fmtDate(d.key, { weekday: 'short' }))}</small></div>`;
    }).join('');
  }

  // ---- data
  const status = (t) => { $('data-status').textContent = t; };
  $('export-btn').addEventListener('click', () => {
    try {
      const blob = new Blob([exportJson(state)], { type: 'application/json' });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `lamplight-export-${today()}.json` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      status('Download started. If nothing happened, use Copy instead.');
    } catch {
      status('Download is blocked here. Use Copy instead.');
    }
  });
  $('copy-btn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(exportJson(state));
      status('Copied to clipboard.');
    } catch {
      status('Copy was blocked by the browser.');
    }
  });
  $('import-file').addEventListener('change', async (ev) => {
    const f = ev.target.files?.[0];
    if (!f) return;
    try {
      commit(importJson(await f.text()));
      fillForm();
      status(`Imported ${Object.keys(state.checkins).length} check-ins and ${state.tasks.length} tasks.`);
    } catch {
      status('That file is not a valid Lamplight export.');
    }
    ev.target.value = '';
  });
  $('delete-btn').addEventListener('click', () => { $('delete-step1').hidden = true; $('delete-step2').hidden = false; });
  $('delete-no').addEventListener('click', () => { $('delete-step1').hidden = false; $('delete-step2').hidden = true; });
  $('delete-yes').addEventListener('click', () => {
    wipe();
    state = load();
    $('checkin-form').reset();
    $('anxiety-out').value = $('anxiety').value;
    $('save-checkin').textContent = 'Save check-in';
    $('delete-step1').hidden = false;
    $('delete-step2').hidden = true;
    render();
    status('All data deleted from this device.');
  });

  function render() {
    $('dateline').textContent = fmtDate(today(), { weekday: 'long', day: 'numeric', month: 'long' });
    renderReply();
    renderTasks();
    renderWeek();
  }

  route();
  fillForm();
  render();
  // Re-render when the app is reopened on a new day.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* not available here (e.g. sandboxed preview) */ });
  }
}
