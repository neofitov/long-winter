// Anonymous play statistics: a random id kept in this browser, a session id, and named events with a few numbers.
// No names, no IP, nothing personal. Events are sent in batches to our own collector (a Cloudflare Worker,
// stats/worker.js; why in docs/analytics.md). Local copies (localhost) and ?playtest keep their events in this tab's
// sessionStorage ("lw.events") instead, so tests never mix with real players; ?stats=live sends from anywhere.
// A player can switch it off: localStorage "lw.optout" = "1".
// (a page with no host, an iframe's srcdoc or a file, counts as local too: QA 2026-12-05, a test frame sent one event)
// (and every private network's address, not only 192.168: QA STATS 2026-12-22)
const LOCAL = !location.hostname || /^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname) || /[?&]playtest\b/.test(location.search);
const ENDPOINT = LOCAL && !/[?&]stats=live\b/.test(location.search) ? null : 'https://lw-stats.neofitov.workers.dev/e';
// (the build: its commit, stamped by tools/stamp.mjs before an upload, so a change's before and after can be told apart;
// 'dev' on a copy run from the repo: 2026-12-13)
import { BUILD } from '../version.js';
const VERSION = BUILD;

let store;
try {
  store = localStorage;
} catch {
  store = null;
}
const get = (k) => { try { return store && store.getItem(k); } catch { return null; } };
const set = (k, v) => { try { if (store) store.setItem(k, v); } catch { /* storage blocked */ } };
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

let optout = get('lw.optout') === '1';
// (the player's own switch, in the diary's Help: off, nothing more is sent, and what waits unsent is dropped; it stays
// off in this browser: 2026-12-22, Oleg, for CrazyGames' QA row on an in-game privacy mention, as Before Dark had)
export const statsOn = () => !optout;
export function setStats(on) {
  optout = !on;
  set('lw.optout', on ? '0' : '1');
  if (!on) queue = [];
}
let uid = get('lw.uid');
const returning = !!uid;
if (!uid) {
  uid = rid();
  set('lw.uid', uid);
  set('lw.first', String(Date.now()));
}
const firstSeen = Number(get('lw.first')) || Date.now();
const sid = rid();
const started = performance.now();
const device = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100) ? 'mobile' : 'desktop';
let queue = [];

export function track(name, data = {}) {
  if (optout) return;
  queue.push({ e: name, s: +((performance.now() - started) / 1000).toFixed(1), ...data });
  if (queue.length >= 20) flush();
}

export function flush(final = false) {
  if (!queue.length) return;
  const batch = { uid, sid, v: VERSION, device, day: Math.floor((Date.now() - firstSeen) / 86400000), events: queue };
  queue = [];
  if (!ENDPOINT) {
    try {
      const kept = JSON.parse(sessionStorage.getItem('lw.events') || '[]');
      kept.push(...batch.events.map((e) => ({ ...e, device: batch.device, day: batch.day })));
      sessionStorage.setItem('lw.events', JSON.stringify(kept.slice(-500)));
    } catch { /* storage blocked */ }
    return;
  }
  const body = JSON.stringify(batch);
  if (final && navigator.sendBeacon) navigator.sendBeacon(ENDPOINT, body);
  else fetch(ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {});
}

// Time on the game with its tab in view, as CrazyGames counts a play's time (a switched-away tab pauses it): the marks
// their gameplay funnel and conversion use, once a session each (play_1min: conversion; play_10min: the funnel's 10+ min
// step and the play time "success" line; play_30min), and the total in session_end (2026-12-08, docs/kpi-slices.md)
let visible = 0, lastTick = performance.now();
const MARKS = [[60, 'play_1min'], [600, 'play_10min'], [1800, 'play_30min']];
function tick() {
  const now = performance.now();
  if (document.visibilityState === 'visible') visible += (now - lastTick) / 1000;
  lastTick = now;
  while (MARKS.length && visible >= MARKS[0][0]) track(MARKS.shift()[1]);
}
export const visibleSec = () => (tick(), visible);

// (the frame's size: the small frames' troubles show by it; 2026-12-13)
track('session_start', { returning, w: Math.round(innerWidth), h: Math.round(innerHeight), dpr: Math.round((devicePixelRatio || 1) * 100) / 100 });

// what the game was at when the session ended: which part of it, the quest, the day (main.js sets it): where players
// leave, part by part (2026-12-13, Oleg: "do we have the proper stat system build to measure players on all parts")
let context = () => ({});
export const setContext = (fn) => { context = fn; };
const where = () => { try { return context() || {}; } catch { return {}; } };

// errors on real players' screens (only our tests caught them before): the first few a session, short (2026-12-13)
let errors = 0;
const noteError = (m, at = '') => {
  if (errors++ >= 5) return;
  // (without the browser's "Uncaught Error: ", which took 16 of its 40 characters: QA 2026-12-22)
  track('error', { m: String(m || '').replace(/^Uncaught (\w*Error: )?/, '').slice(0, 40), at: String(at).slice(0, 40), ...where() });
};
addEventListener('error', (e) => noteError(e.message, `${(e.filename || '').split('/').pop()}:${e.lineno}`));
addEventListener('unhandledrejection', (e) => noteError(`promise: ${(e.reason && e.reason.message) || e.reason}`));
setInterval(tick, 1000);
// (a batch a minute: half the rows of every 30 s, with the end sent as the tab is hidden anyway: QA 2026-12-22)
setInterval(() => flush(), 60000);
// session_end as the tab is hidden, not only on pagehide: phones kill a tab in the background without one, and the play
// time and where-players-leave queries need its vis, part and ch (QA STATS 2026-12-22). Shown again and hidden again, a
// later one is sent (vis counts on): the queries take each session's last (highest vis).
let ended = false;
const endSession = () => {
  if (ended) return;
  ended = true;
  tick();
  track('session_end', { vis: Math.round(visible), ...where() });
  flush(true);
};
addEventListener('pagehide', endSession);
document.addEventListener('visibilitychange', () => {
  // (hidden: the time in view up to the switch counted, the state already says hidden; shown again: counting from now)
  const now = performance.now();
  if (document.visibilityState === 'hidden') {
    visible += (now - lastTick) / 1000;
    lastTick = now;
    endSession();
  } else ended = false;
  lastTick = now;
});
