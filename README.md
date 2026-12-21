# Lamplight

A small, private evening companion with Lumi, a firefly: check in (mood, anxiety, sleep, note), get a short
supportive reply, pick up to 3 tasks for today from a someday list, and see the last
7 days as "X of 7" instead of streaks. Installable PWA, works offline, data never leaves
the device.

> Not a medical tool. In a crisis call 112 or TelefonSeelsorge 0800 111 0 111.

## Run it

```sh
npm install
npm start          # serves on http://localhost:5173
npm run lint
npm test
npm run preview:build   # dist/preview.html, a single-file preview
```

No build step for the app itself: plain HTML, CSS and ES modules.

## Install on your phone

Pushing to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`; enable Pages with
source "GitHub Actions" once in the repo settings). Open the URL on the phone, then
"Add to Home Screen" (iOS Safari) or "Install app" (Android Chrome).

## Layout

| File | What it does |
| --- | --- |
| `src/logic.js` | Pure logic: check-in validation, companion replies, support pointer, 7-day trend, task rules. Fully unit-tested. |
| `src/store.js` | localStorage load/save, export, import, wipe. |
| `src/app.js` | DOM and events only. |
| `sw.js` | Offline cache (network first). Bump `VERSION` when shell files change. |
| `test/` | Vitest tests. |

## Lumi, the companion (scripted)

`src/lumi.js` is the approved animated firefly (`mountLumi(el, { mood })` returns `setMood`, `setStill`, `flutter`).
Motion turns off under `prefers-reduced-motion`. The rules live in `companionReply` in `src/logic.js`:

| Lumi mood | When | Priority |
| --- | --- | --- |
| comforting | very bad day (mood "Awful" or anxiety 9+), or a bad stretch: 3+ bad days in the last 7 | 1 |
| concerned | bad day (mood "Low" or anxiety 7+) | 2 |
| proud | back after 3+ days away, 2+ tasks done today, or 5+ check-ins in the last 7 | 3 |
| happy | good day (mood "Good"+ and anxiety 4 or lower) | 4 |
| calm | everything else, and before today's check-in | 5 |

- The support box (PBS, GP, TelefonSeelsorge, 112) shows whenever Lumi is comforting.
- 14 lines per mood in `LINES`; consecutive days walk through the list, so a line never repeats within 14 days.
- Voice: one or two short sentences, no "you should", no exclamation marks on hard days, no guilt for missed days.

## Privacy

- Everything is stored in `localStorage` under `lamplight.v1` on this device only (data from the old `evening.v1` key is moved over automatically).
- "My data" exports JSON, imports an export, or deletes everything.
- No analytics, no network calls besides loading the app and its font.

## Workflow

- Backlog = GitHub issues. Think board, decisions and retro live in Notion.
- One feature per branch and PR; CI (lint + tests) must pass.
