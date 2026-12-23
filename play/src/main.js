// The Long Winter (web): puts the rules (src/sim), the scene (src/view/scene.js), the overlay (src/view/hud.js), the
// saves and the statistics together. Tap or click a thing to walk there and use it, or the ground to walk; A/D or the
// arrow keys walk too.
// Address options: ?preset=tour-done|day2 (a slice test's starting point: src/sim/presets.js), ?new (start a fresh winter), ?wood (a cheat for checks: 100 logs and 100 firewood in the house, or
// ?wood=N), ?all (100 of everything the house can store: logs, firewood, snow, water, hares, stew, cans; or ?all=N; both
// taken off the address once given), ?playtest (silent, kept in this tab only; the clock moves only via
// LW.run(ms)), ?fast=N (time runs N times faster, for checks), ?storm (a snowstorm starts now, for checks; taken off the
// address once given).
// Debug hook: window.LW = { w, run(ms), order(o), goal(), state(), events() }.
import { createWorld, step, order, orderPerson, goal, snapshot, phaseOf, howOf, plan, spotOpen, spotBuildable, thingFloor, PEOPLE, personOf, sleeperIn, freeBed, hearthLack, eatLack, drinkLack, startStorm, dayOf, inside, thingX, wolfAtHouse } from './sim/world.js';
import { CFG } from './config.js';
import { createScene } from './view/scene.js';
import { createHud } from './view/hud.js';
import { track, flush, setContext, setLeave, markPlayable, idleSec } from './lib/stats.js';
import { channel } from './lib/channel.js';
import * as sound from './view/sound.js';
import { cursor, VERB, pic, bedPic, skyPic, calendarPic } from './view/icons.js';
import { questTick, OPENING, TITLE, guideQuest, openQuests, END_TALE, CHAPTER, pace, currentQuest } from './sim/quests.js';
import { applyPreset, PRESETS } from './sim/presets.js';
import { botTick } from './sim/bot.js';
import { createGuide } from './view/guide.js';

const A = CFG.at;
const q = new URLSearchParams(location.search);
const playtest = q.has('playtest'), fast = Number(q.get('fast')) || 1;
// ?smoke (slice A of docs/kpi-slices.md, 2026-12-08): the test bot plays a new winter in the real game, fast with
// ?fast=N, for ?smoke=<seconds of game time> (600), while every error is counted; the result is window.SMOKE. Errors are
// caught from here on, before anything else runs.
const smoke = q.has('smoke') ? { target: Number(q.get('smoke')) || 600, errors: [], frames: 0, slowFrames: 0, sec: 0, done: false } : null;
if (smoke) {
  window.SMOKE = smoke;
  const note = (m) => { if (smoke.errors.length < 50) smoke.errors.push(String(m).slice(0, 300)); };
  addEventListener('error', (e) => note(`${e.message} @${(e.filename || '').split('/').pop()}:${e.lineno}`));
  addEventListener('unhandledrejection', (e) => note(`promise: ${(e.reason && e.reason.message) || e.reason}`));
  const ce = console.error.bind(console);
  console.error = (...a) => { note(a.map(String).join(' ')); ce(...a); };
}
const SAVE = 'lw.save.v1';
const store = (() => {
  try {
    return playtest ? sessionStorage : localStorage;
  } catch {
    return null;
  }
})();
const load = () => {
  try {
    if (q.has('new') || smoke) {
      store.removeItem(SAVE);
      // (taken off the address, so reloading later goes on with this winter instead of starting over again)
      q.delete('new');
      history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
    }
    const s = store && store.getItem(SAVE);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
};
const save = () => {
  try {
    if (store) store.setItem(SAVE, JSON.stringify(snapshot(w)));
  } catch { /* storage full or blocked: play on without saving */ }
};

// a part's starting point (?preset=intro, tutorial, tour-done, day2 or late: src/sim/presets.js, docs/parts.md): a new
// winter run on to there; the story page only for intro, the guide only for intro and tutorial; taken off the address, so
// a reload goes on with it
const preset = PRESETS.includes(q.get('preset')) ? q.get('preset') : null;
const saved = preset ? null : load();
const w = createWorld(saved);
if (preset) {
  applyPreset(w, preset);
  q.delete('preset');
  q.delete('new');
  history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
  save();
}
// (the quests a while apart, each once its place out in the valley has been seen; a winter from before, or a part's
// starting point, counts the places up to its quest now as seen: 2026-12-22, Oleg)
pace(w);
// the wood cheat (2026-12-05, Oleg: "give me cheat code for 100 wood like the ?new param"): logs and firewood into the
// house's store, once; taken off the address so a reload doesn't give it again
// (and everything: 2026-12-05, Oleg, "i need a cheat to give me all available resources instead of just wood")
// (and the crate's scrap, for the shotgun; no gunpowder: there is none in this winter)
for (const [key, kinds] of [['wood', ['logs', 'firewood']], ['all', ['logs', 'firewood', 'snow', 'water', 'meat', 'stew', 'cans', 'scrap']]]) {
  if (!q.has(key)) continue;
  const n = Math.max(0, Math.min(999, Math.round(Number(q.get(key)) || 100)));
  for (const k of kinds) w.store[k] = Math.min(999, (w.store[k] || 0) + n);
  q.delete(key);
  history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
}
// (a snowstorm now, for checks: 2026-12-06)
if (q.has('storm')) {
  startStorm(w);
  q.delete('storm');
  history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
}
track('winter_load', { resumed: !!saved, nights: w.nights, ...(preset ? { preset } : {}) });
const scene = createScene(document.getElementById('game'));
const hud = createHud(scene);

// --- sound: made at the first touch or key (browsers' rule); the switch bottom right, remembered; M switches it too ---
sound.logClock(() => w.played);
const soundBtn = document.createElement('button');
soundBtn.className = 'soundbtn';
const showSound = () => { soundBtn.textContent = sound.soundOn() ? '🔊' : '🔇'; soundBtn.setAttribute('aria-label', sound.soundOn() ? 'Sound off' : 'Sound on'); };
showSound();
// (a touch switches it at once, which also wakes the sound on iPhones; a mouse click or Enter/Space on it does too, once:
// QA 2026-12-02 SOUND-2)
let touchedAt = -1;
// (the stats: sound switched, and on what part: a sound that annoys shows here: QA STATS 2026-12-22)
const soundStat = () => track('sound', { on: sound.soundOn() ? 1 : 0, played: Math.round(w.played) });
const flip = () => { sound.wake(); sound.setSound(!sound.soundOn()); showSound(); soundStat(); };
soundBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); touchedAt = performance.now(); flip(); });
// (the click that follows that same touch is skipped; a keyboard's click, or a later one, switches it)
soundBtn.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() - touchedAt > 700) flip(); });
document.body.appendChild(soundBtn);
addEventListener('pointerdown', () => sound.wake(), true);

// --- input ---
const keys = new Set();
const keyDir = () => (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  sound.wake();
  // (Enter or Space presses the intro's button)
  if (intro.classList.contains('on') && (k === 'enter' || k === ' ')) { e.preventDefault(); intro.querySelector('.intro-go').click(); return; }
  // (P pauses: the diary, with Resume and New game, and closes it again; not Escape, CrazyGames' key for leaving full
  // screen, which games may not use: docs.crazygames.com/requirements/technical, 2026-12-13)
  if (k === 'p' && !e.repeat && guide.diary.isOpen) return guide.diary.close();
  if (k === 'p' && !e.repeat && !hold.intro && !hold.card && !hold.load) return guide.diary.open();
  if (k === 'm' && !keys.has(k)) { sound.setSound(!sound.soundOn()); showSound(); soundStat(); }
  // (while a page is open, no walking by keys)
  if (hold.intro || hold.diary || hold.card) return;
  if (keys.has(k)) return;
  keys.add(k);
  if (['a', 'd', 'arrowleft', 'arrowright'].includes(k)) act('key', k === 'a' || k === 'arrowleft' ? 'left' : 'right', () => orderPerson(w, sel, { dir: keyDir() }));
});
addEventListener('keyup', (e) => {
  keys.delete(e.key.toLowerCase());
  if (['a', 'd', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) orderPerson(w, sel, { dir: keyDir() });
});
addEventListener('blur', () => {
  keys.clear();
  const p = sel === 'hero' ? w.hero : w[sel];
  if (p.order && p.order.dir) orderPerson(w, sel, { dir: 0 });
});
// using a thing: the build spot opens its build card (2026-12-05, Oleg: choose what to build there); anything else is an
// order to go and use it
// (a build spot, once the workbench stands, opens its card of furniture: choosing one sends Luka there to build it)
// (the workbench on one downstairs first, then the furniture: 2026-12-22, Oleg)
const spotFree = (id) => id.startsWith('spot:') && spotBuildable(w, id.slice(5));
// a built bed: whoever's selected lies down in it (2026-12-05, Oleg: "all character should be able to sleep in bed")
const bedAt = (id) => id.startsWith('spot:') && w.spots[id.slice(5)] === 'bed';
function sleepIn(who, id) {
  hud.closeBuild();
  const p = personOf(w, who), taken = sleeperIn(w, id.slice(5));
  // (taken, or not tired: nothing; no explaining popups: 2026-12-05, Oleg)
  if ((taken && taken !== who) || p.needs.tired < 1) return;
  orderPerson(w, who, { use: id, how: 'sleep' });
}
// a thing's menu (the hearth's, the table's, the workbench's, a build spot's, the chopping block's): opened only with whoever
// is selected at it; from further off they walk there first, and it opens as they arrive (2026-12-22, Oleg: "Each character
// needs to be near the corresponding workstation when the action is visible on screen ... the character needs to move near
// the workstation, and just after that, this screen to select the action is showed"; the block's Split logs opened with
// Luka still at the pine)
const MENU_NEAR = 1.5;
let menuWalk = null;
// (a spot's floor, or the workbench's, built upstairs or down: 2026-12-22)
const floorOf = (id) => thingFloor(id, w);
function openMenu(id, at) {
  const p = personOf(w, sel), x = thingX(w, id, sel), floor = floorOf(id);
  if (!p.stairs && (p.floor || 0) === floor && Math.abs(p.x - x) <= MENU_NEAR) {
    menuWalk = null;
    hud.menuWalk = null;
    return hud.openBuild(at);
  }
  hud.closeBuild();
  orderPerson(w, sel, { x, floor });
  menuWalk = { id, at, who: sel, x, floor, order: p.order };
  hud.menuWalk = id;
}
// (there: the menu; sent elsewhere, refused, or someone else chosen: none)
function menuWalkTick() {
  if (!menuWalk) return;
  const m = menuWalk, p = personOf(w, m.who);
  const there = !p.stairs && (p.floor || 0) === m.floor && Math.abs(p.x - m.x) <= MENU_NEAR;
  if (sel !== m.who || (p.order && p.order !== m.order) || (!p.order && !p.walking && !there)) {
    menuWalk = null;
    hud.menuWalk = null;
    return;
  }
  if (p.order || p.walking || !there) return;
  menuWalk = null;
  hud.menuWalk = null;
  // (still to be had there: the block with logs to split, a spot still free, the fire not being tended)
  if (m.at === 'block' && !howOf(w, 'block', 'split')) return;
  if (m.id.startsWith('spot:') && !spotFree(m.id)) return;
  if (m.at === 'hearth' && p.tend) return;
  hud.openBuild(m.at);
}
// (the table and the water barrel: whoever's selected goes to eat or drink; when they can't, nothing)
function use(id) {
  menuWalk = null;
  hud.menuWalk = null;
  guide.tapped(id);
  // (the way home, for whoever is outside carrying something: just inside the door: 2026-12-07, the guide)
  if (id === 'home') {
    hud.closeBuild();
    return orderPerson(w, sel, { x: A.door - 1.8, floor: 0 });
  }
  // (the door: through it, out or in: a tap on it did nothing once its own button was gone: the rerun play test, 2026-12-08)
  if (id === 'door') {
    hud.closeBuild();
    return orderPerson(w, sel, { x: inside(personOf(w, sel).x) ? A.door + 2.5 : A.door - 1.8, floor: 0 });
  }
  if (bedAt(id)) return sleepIn(sel, id);
  if (id === 'table' || id === 'barrel') {
    hud.closeBuild();
    // (no food or no water: nothing; not hungry or not thirsty: sent anyway, they say so: 2026-12-12, Oleg)
    const lack = id === 'table' ? eatLack(w, sel) : drinkLack(w, sel);
    if (lack && lack !== 'nobody') return;
    // (the stew and tins both there, and hungry: which, on the table's menu: 2026-12-19, Oleg)
    if (id === 'table' && !lack && w.store.stew > 0 && w.store.cans > 0) return openMenu('table', 'table');
    return orderPerson(w, sel, { use: id });
  }
  // (Ana's rocking chair, on whichever spot it stands: she sits and knits there)
  if (id.startsWith('spot:') && w.spots[id.slice(5)] === 'rocker' && sel === 'ana') {
    hud.closeBuild();
    return orderPerson(w, 'ana', { use: id, how: 'knit' });
  }
  // (the snow pile: Pip's, a trip for a pail of snow that he takes in and puts on to melt)
  if (id === 'snowPile') {
    hud.closeBuild();
    if (sel === 'pip') return orderPerson(w, 'pip', { use: 'snowPile', how: 'fetch' });
    return;
  }
  // (the hearth opens its menu: feed the fire, make water, cook; not for someone stirring the pot: they do nothing else till
  // it's ready, no menu at all: 2026-12-05, Oleg)
  if (id === 'hearth') return personOf(w, sel).tend ? null : openMenu('hearth', 'hearth');
  // (Ana and Pip walk to anything else, and do nothing there)
  if (sel !== 'hero') {
    hud.closeBuild();
    return orderPerson(w, sel, { use: id });
  }
  // (built, its menu: mending the hunting rifle: 2026-12-08)
  if (id === 'workbench' && w.workbench) return openMenu('workbench', 'bench');
  if (spotFree(id)) return openMenu(id, id.slice(5));
  // (the chopping block: its card, how many logs to split: 2026-12-08, the simplify pass)
  if (id === 'block') return howOf(w, 'block', 'split') ? openMenu('block', 'block') : null;
  hud.closeBuild();
  order(w, { use: id });
}
hud.onUse = use;
// (the way home beside each one's card: whoever's card it is goes home, chosen or not: 2026-12-22, Oleg)
hud.onHome = (who) => {
  if (who === sel) return use('home');
  hud.closeBuild();
  orderPerson(w, who, { x: A.door - 1.8, floor: 0 });
};
// an action chosen on the hearth's menu: whoever's selected goes to the fire and does that (atHearth: Luka)
const atHearth = (how) => { hud.closeBuild(); order(w, { use: 'hearth', how }); };
// (n: the amount chosen on the card, snow to melt or pots of stew)
hud.onHearth = (how, n) => { guide.tapped('hearth', how); hud.closeBuild(); orderPerson(w, sel, { use: 'hearth', how, n }); };
// something chosen on the workbench's menu: Luka goes and makes it
// (a card tapped that can't be had yet, what it's short of: where players are stuck: 2026-12-13, slice E's "Mend the
// rifle" tapped with no scrap)
hud.onShort = (at, what) => track('card_short', { at: at || '', what: what || '', played: Math.round(w.played) });
hud.onCraft = (how) => { guide.tapped('workbench', how); hud.closeBuild(); order(w, { use: 'workbench', how }); };
// the logs chosen on the chopping block's card: Luka goes and splits that many (2026-12-08, the simplify pass)
hud.onEat = (food) => { guide.tapped('table'); hud.closeBuild(); orderPerson(w, sel, { use: 'table', food }); };
hud.onSplit = (n) => { guide.tapped('block', 'split'); hud.closeBuild(); order(w, { use: 'block', how: 'split', left: n }); };
// the selected person (2026-12-05, character switching): taps and keys go to them; the camera follows them
let sel = 'hero';
const selectedOnce = new Set(['hero']);
function select(who) {
  if (who === sel) return;
  // (a walk on a held key stops when another is selected; a job or a walk somewhere goes on, as in This War of Mine)
  const was = sel === 'hero' ? w.hero : w[sel];
  if (was.order && was.order.dir) orderPerson(w, sel, { dir: 0 });
  sel = who;
  hud.sel = who;
  // (the first switch to each one: switching people is the likeliest early wall: QA STATS 2026-12-22)
  if (!selectedOnce.has(who)) {
    selectedOnce.add(who);
    track('crew_select', { who, quest: (guideQuest(w) || openQuests(w)[0] || {}).id || '', played: Math.round(w.played) });
  }
  scene.setFocus(who);
  hud.closeBuild();
}
hud.onSelect = select;
hud.onRecenter = () => scene.follow();
// --- a loading screen till the models are in, then, in a new winter, the story and what to do, then the guide; the clock
// waits for all of them, for the diary while it's open, and while the guide waits for a tap (2026-12-07, Oleg: "no loading
// indicator", "i want a tutorial to explain me what is the situation tell me what todo in general", then "change
// storytelling narration to fairytale", "after the dialog closes freeze game and point an arrow to ana"; ?playtest shows
// the intro and the guide only with ?intro) ---
const hold = { load: true, intro: false, guide: false, diary: false, card: false };
// (the end screen up: its own part in the stats, not the intro's)
let endOn = false;
// where the game was when a session ends (or an error came): the part of it, the quest on, the winter's day (gday: 'day'
// is the stats' own, days since the first visit) and its time, the nights held: src/lib/stats.js (2026-12-13, Oleg:
// "measure players on all parts of the game")
setContext(() => {
  const gq = guideQuest(w), open = openQuests(w);
  // (and the chapter of docs/story-script.md: the quest on's, or 7 once the road is taken: 2026-12-22, Oleg, "monitor for
  // statistics and fill any gaps there"; the end screen its own part, 'after' once played on past it)
  const quest = (gq || open[0] || {}).id || '', ended = !!w.done.travelled;
  const part = hold.load ? 'loading' : endOn ? 'end' : hold.intro ? 'intro' : gq ? 'tutorial' : open.length ? 'quests' : ended ? 'after' : 'free';
  return { part, quest, ch: ended ? 7 : CHAPTER[quest] || 0, guide: w.quest.guide || '', gday: dayOf(w.t), ph: phaseOf(w.t).name,
    played: Math.round(w.played), nights: w.nights };
});
const held = () => Object.values(hold).some(Boolean);
const fresh = !saved && !preset, loadFrom = performance.now();
const veil = document.createElement('div');
veil.className = 'veil';
veil.innerHTML = `<div class="veil-in"><div class="veil-title">${TITLE}</div><div class="veil-bar"><i></i></div><div class="veil-note">Loading…</div></div>`;
document.body.appendChild(veil);
// (a new game from the pause menu: the address's ?new, which takes this winter's save away as the page loads again)
const newGame = () => {
  flush(true);
  const p = new URLSearchParams(location.search);
  p.set('new', '');
  location.search = p.toString();
};
const guide = createGuide({ w, hud, scene, getSel: () => sel, setHold: (k, v) => { hold[k] = v; }, track, wake: () => sound.wake(), newGame });
let shown = 0;
(function watchLoad() {
  const { done, total, part } = scene.loading, secs = (performance.now() - loadFrom) / 1000;
  // (how far the three have come, each as its file comes in and each step of making them ready; the bar creeps a little
  // ahead between steps, never far: it stood at 5% on a phone, then jumped to 100%: 2026-12-22, Oleg; setTimeout, so a
  // hidden tab goes on too)
  const got = done >= total ? 1 : Object.values(part).reduce((a, b) => a + b, 0) / total;
  shown = Math.max(got, Math.min(got + 0.05, shown + 0.003));
  veil.querySelector('.veil-bar i').style.width = `${Math.round(Math.min(1, shown) * 100)}%`;
  if (done < total && secs < 40) return setTimeout(watchLoad, 60);
  // portraits for the cards, from the models just in
  hud.setPortraits(scene.portraits());
  // (and how long it took, step by step, in seconds since the page opened: the scripts in (js), the last file in (dl), the
  // last one ready (ready): 2026-12-22, Oleg's phone took 10 s; on a phone on the Wi-Fi, told to the local server too)
  const at = Object.values(scene.loading.at), last = (k) => +(Math.max(0, ...at.map((a) => a[k] || 0)) / 1000).toFixed(1);
  const took = { js: +(loadFrom / 1000).toFixed(1), dl: last('got'), ready: last('ready') };
  track('load_done', { sec: +secs.toFixed(1), models: done, ...took });
  if (/^(192\.168|10)\.|^172\.(1[6-9]|2\d|3[01])\./.test(location.hostname) && navigator.sendBeacon) navigator.sendBeacon('/__load', JSON.stringify({ sec: +secs.toFixed(1), ...took, at: scene.loading.at }));
  veil.classList.add('off');
  setTimeout(() => veil.remove(), 600);
  hold.load = false;
  // (the play's clock starts now, as CrazyGames' starts when loading is complete: src/lib/stats.js)
  markPlayable();
  // (Travel taken and the tab closed or reloaded in the 4.5 s before the end screen: it shows now, with game_finished;
  // nothing reopened it, and Travel can't be taken again: 2026-12-22, QA PROGRESS-1 / STATS-3)
  if (w.done.travelled && !w.endSeen) setTimeout(openEnd, 800);
  const shows = !(playtest || smoke) || q.has('intro') || preset === 'intro' || preset === 'tutorial';
  if ((fresh && shows) || preset === 'intro') openIntro();
  // (a winter left in the middle of the guide: on with it)
  else if (shows && w.quest.guide === 'on') startGuide();
  // (CrazyGames' covers, made from the game: ?playtest&cover=<saver port>[&shots=A,B]: src/view/cover.js, loaded only here)
  if (q.has('cover')) import('./view/cover.js').then((m) => m.makeCovers({ w, scene, view: scene.debug, port: Number(q.get('cover')) || 5198, only: q.get('shots'), sizes: q.get('sizes'), notitle: q.has('notitle') }));
  // (and its preview videos' frames: ?playtest&film=<saver port>[&clips=N,D][&dry]: src/view/film.js, tools/film.mjs)
  if (q.has('film')) import('./view/film.js').then((m) => m.makeFilms({ w, scene, view: scene.debug, tick, pause: (v) => { filming = v; }, port: Number(q.get('film')) || 5199, only: q.get('clips'), dry: q.has('dry') }));
})();
// the guide through the first fire, with Ana chosen already: Luka chosen, testers' first tap on Light fire was his, and
// the guide said "Tap Ana" (2026-12-19)
function startGuide() {
  guide.start();
  const q = guideQuest(w), s = q && q.steps && q.steps[0];
  if (s && s.who) select(s.who);
}
const intro = document.createElement('div');
intro.className = 'intro';
document.body.appendChild(intro);
let introAt = 0;
// each one: who they are in a sentence, and what only they can do (2026-12-07, Oleg: "remove luka goes out and add 1
// sentence description to each char in addition to their skills")
const PEOPLE_LINE = {
  hero: ['Luka', 'A strong, quiet carpenter who would walk through any storm for his family.', 'chops wood, builds, sets snares'],
  // (and knits: 2026-12-07, Oleg, "add a kniting skill to ana (wording only)"; keeps the hearth, so it's her who lights the
  // first fire: 2026-12-19, Oleg, "keep ana", 5 of 6 play testers asked why Ana lights it)
  ana: ['Ana', 'His old mother, kind and wise, who remembers every winter tale there is.', 'keeps the hearth, cooks, sews'],
  pip: ['Pip', 'His little son, quick as a hare and afraid of nothing but the dark.', 'brings snow, hares and tins'],
};
// (one page: the story and the family, then straight into the game and its guide; the needs and how to do things are
// taught by doing it, and kept in the diary's Help: 2026-12-13, Oleg, "tutorial first page intro is enough then start
// with the interactive tutorial"; the second page was every play tester's first complaint, 2026-12-09)
// the player's goal, in a line (2026-12-19, Oleg's yes)
const GOAL = 'Keep them warm, fed and safe through the winter.';
function openIntro() {
  hold.intro = true;
  introAt = introAt || performance.now();
  intro.innerHTML = `<div class="intro-in story"><h1>${TITLE}</h1>
      <p class="tale">${OPENING}</p>
      <div class="intro-people">${PEOPLE.map((k) => `<div class="ip"><img src="${hud.portraits[k] || ''}" alt=""><div><b>${PEOPLE_LINE[k][0]}</b><span class="d">${PEOPLE_LINE[k][1]}</span><span class="s">Skills: ${PEOPLE_LINE[k][2]}</span></div></div>`).join('')}</div>
      <p class="intro-goal">${GOAL}</p>
      ${channel.stats ? '<p class="intro-stats">The game sends anonymous play statistics to help us make it better. You can turn them off in the diary (the book), under Help.</p>' : ''}
      <div class="intro-foot"><button class="intro-go">Start</button></div></div>`;
  intro.classList.add('on');
  intro.querySelector('.intro-go').onclick = (e) => {
    e.stopPropagation();
    sound.wake();
    intro.classList.remove('on');
    hold.intro = false;
    track('intro_done', { sec: +((performance.now() - introAt) / 1000).toFixed(1) });
    introAt = 0;
    startGuide();
  };
}
// the end of what there is for now: Luka sets off over the pass from the road sign, warm in Ana's jacket (2026-12-22, Oleg,
// "the jacket is needed to proceed to next level which we dont have right now so you can display a game finished more
// levels to come screen", then "ending screen after luka has the jacket and goes to a road sign");
// the winter can go on, or start anew
function openEnd() {
  hold.intro = true;
  hud.closeBuild();
  intro.innerHTML = `<div class="intro-in story end"><h1>${TITLE}</h1>
      <p class="tale">${END_TALE}</p>
      <p class="intro-goal">The first chapter is done. More of the story is coming soon!</p>
      <div class="intro-foot end-btns"><button class="intro-go end-go">Keep playing</button><button class="end-new">New game</button></div></div>`;
  intro.classList.add('on');
  endOn = true;
  guide.closeAsk();
  // (once a winter: it was sent at every Travel: QA PROGRESS-1, 2026-12-22)
  if (!w.endSeen) track('game_finished', { played: Math.round(w.played), gday: dayOf(w.t), nights: w.nights });
  w.endSeen = true;
  intro.querySelector('.end-go').onclick = (e) => {
    e.stopPropagation();
    intro.classList.remove('on');
    hold.intro = false;
    endOn = false;
    // (playing on: Luka is home again, not standing at the sign: "one more night", the road waits: play test 2026-12-22)
    Object.assign(w.hero, { x: A.door - 2.5, order: null, task: null, floor: 0, stairs: null, walking: false });
    hud.heard('home_again', {});
    select('hero');
    scene.follow();
    track('end_keep', {});
  };
  intro.querySelector('.end-new').onclick = (e) => {
    e.stopPropagation();
    track('end_new', {});
    newGame();
  };
}
hud.onBuild = (what, spot) => {
  // (a card on a build card: the workbench's own, or furniture on a spot; the guide's step, if it's its)
  guide.tapped(spot ? `spot:${spot}` : 'workbench', what);
  if (!spot) return order(w, { use: what });
  plan(w, spot, what);
  order(w, { use: `spot:${spot}` });
};
// --- the player's actions, for the statistics: every tap, button, card, switch, key and drag, what it was at and what
// came of it (ok; no_<why>, refused; none, nothing happened; short, a card that can't be had), the game's clock, and a tap's
// screen cell (6 across, 4 down); and what was going on as they left (2026-12-22, Oleg: "so we know exactly what each player
// did, what he build, where he clicket etc and where he left and assume why": docs/analytics-plan.md) ---
const ACT = { dead: [], ref: '' };
const cellOf = (x, y) => `${Math.min(5, Math.max(0, Math.floor((x / innerWidth) * 6)))}${Math.min(3, Math.max(0, Math.floor((y / innerHeight) * 4)))}`;
const actSnap = () => { const p = personOf(w, sel); return JSON.stringify([sel, p.order, p.task && p.task.id, menuWalk && menuWalk.id, !!document.querySelector('.build.on')]); };
function act(a, t, fn, extra = {}) {
  const n = w.events.length, before = actSnap();
  try {
    return fn ? fn() : undefined;
  } finally {
    const ref = w.events.slice(n).find((e) => e.type === 'refuse');
    const r = ref ? `no_${ref.why}` : extra.r || (fn && actSnap() === before ? 'none' : 'ok');
    if (ref) ACT.ref = String(ref.why);
    if (r !== 'ok') ACT.dead.push(performance.now());
    while (ACT.dead.length > 30) ACT.dead.shift();
    const { r: _r, ...more } = extra;
    track('act', { w: sel, a, t: String(t ?? '').slice(0, 30), r, g: Math.round(w.played), ...more });
  }
}
const wrapHud = (name, a, target) => { const f = hud[name]; hud[name] = (...args) => act(a, target(...args), () => f(...args)); };
wrapHud('onUse', 'btn', (id) => id);
wrapHud('onHome', 'home', (who) => who);
wrapHud('onSelect', 'select', (who) => who);
wrapHud('onHearth', 'card', (how) => `hearth:${how}`);
wrapHud('onCraft', 'card', (how) => `bench:${how}`);
wrapHud('onEat', 'card', (food) => `table:${food}`);
wrapHud('onSplit', 'card', () => 'block:split');
wrapHud('onBuild', 'card', (what, spot) => `build:${what}${spot ? `@${spot}` : ''}`);
{
  const f = hud.onShort;
  hud.onShort = (at, what) => { f(at, what); act('card', `${at || ''}:${what || ''}`, null, { r: 'short' }); };
}
// (frames: how long each takes while the game is on screen and playing, for the frame rate players really get)
const FR = { n: 0, slow: 0, b: new Array(21).fill(0) };
const noteFrame = (ms) => { FR.n++; if (ms > 50) FR.slow++; FR.b[Math.min(20, Math.floor(ms / 5))]++; };
const fpsMedian = () => { let k = 0; for (let i = 0; i < FR.b.length; i++) { k += FR.b[i]; if (k >= FR.n / 2) return FR.n ? Math.round(1000 / (i * 5 + 2.5)) : 0; } return 0; };
const worstNeed = () => {
  let best = '', top = 0;
  for (const who of PEOPLE) {
    const p = personOf(w, who);
    if (p.warmth < CFG.auto.freezing && top < 4) { best = `${who}:cold`; top = 4; }
    for (const k of ['hunger', 'thirst', 'tired']) if (p.needs[k] > top) { top = p.needs[k]; best = `${who}:${k}${p.needs[k]}`; }
  }
  return top >= 2 ? best : '';
};
setLeave(() => {
  const now = performance.now(), cq = currentQuest(w), at = Object.values(w.done).filter(Number.isFinite);
  const job = w.rifleFix.paid && w.rifleFix.t < CFG.rifle.sec ? `rifle${Math.round((100 * w.rifleFix.t) / CFG.rifle.sec)}`
    : w.jacket.paid && !w.jacket.done ? `jacket${Math.round((100 * w.jacket.t) / CFG.jacket.sec)}` : '';
  return { idle: Math.round(idleSec()), prog: Math.round(w.played - (at.length ? Math.max(...at) : 0)), job, offer: cq ? cq.id : '', need: worstNeed(),
    wolf: w.wolf.gone ? 'gone' : wolfAtHouse(w) ? 'house' : w.wolf.mode || '', dead: ACT.dead.filter((t) => now - t < 60000).length, ref: ACT.ref,
    fps: fpsMedian(), slow: FR.n ? Math.round((100 * FR.slow) / FR.n) : 0, sel };
});
// the mouse over a thing that can be used: it glows warm and the cursor turns into its action (This War of Mine)
const canvas = document.getElementById('game');
// (no magnifying glass, text selection or long-press menu on a phone: the phone's own touch gestures on the game's view are
// stopped, its taps and drags are the pointer events below; nothing anywhere starts a selection or a menu: 2026-12-22, Oleg,
// "there is a magnifying option on my iphone when i hold tap")
canvas.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
for (const t of ['selectstart', 'contextmenu', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault());
// dragging the view looks around along the valley (the mouse or a finger); a tap, with no drag, walks or uses (2026-12-05,
// Oleg: camera 1 and 2, so the house can be seen to while Luka is far out, and the other way round)
let press = null;
canvas.addEventListener('pointerdown', (e) => {
  press = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, moved: false };
  try { canvas.setPointerCapture(e.pointerId); } catch { /* not every pointer can be captured */ }
});
canvas.addEventListener('pointerup', (e) => {
  if (!press || press.id !== e.pointerId) return;
  const p = press;
  press = null;
  if (p.moved) {
    canvas.style.cursor = '';
    act('drag', '', null, { px: Math.round(p.lastX - p.x) });
  } else tapAt(p.x, p.y);
});
canvas.addEventListener('pointercancel', () => { press = null; });
// (the mouse wheel looks around too)
// (a spin of the wheel is one action in the statistics, however many steps)
let wheelT = null, wheelSum = 0;
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const d = -(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY);
  scene.panBy(d);
  wheelSum += d;
  clearTimeout(wheelT);
  wheelT = setTimeout(() => { act('wheel', '', null, { px: Math.round(wheelSum) }); wheelSum = 0; }, 800);
}, { passive: false });
canvas.addEventListener('pointermove', (e) => {
  if (press && press.id === e.pointerId) {
    if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) press.moved = true;
    if (press.moved) {
      scene.panBy(e.clientX - press.lastX);
      press.lastX = e.clientX;
      hud.hover = null;
      scene.setGlow(null);
      canvas.style.cursor = 'grabbing';
      return;
    }
  }
  if (e.pointerType !== 'mouse') return;
  const hit = scene.pick(e.clientX, e.clientY, sel);
  // (over another person: a hand, a tap selects them)
  if (hit && PEOPLE.includes(hit.id)) {
    hud.hover = null;
    scene.setGlow(null);
    canvas.style.cursor = 'pointer';
    return;
  }
  // (no fireplace cursor for someone stirring the pot: nothing else for them till it's ready)
  const id = hit && hit.id && !(hit.id === 'hearth' && personOf(w, sel).tend) ? hit.id : null;
  const how = !id ? null : howFor(id);
  // (the door, for anyone: the way out, or in)
  const doorHow = id === 'door' ? (inside(personOf(w, sel).x) ? 'out' : 'in') : null;
  const verb = how || doorHow;
  hud.hover = how ? id : null;
  scene.setGlow(verb ? id : null);
  canvas.style.cursor = verb ? cursor(VERB[verb]) : '';
});
canvas.addEventListener('pointerleave', () => { hud.hover = null; scene.setGlow(null); canvas.style.cursor = ''; });
// what the selected person would do with a thing now: the hover's cursor, and a tap next to it
// (a bed: lie down; Ana and Pip: the fire, to eat or drink, and the beds only)
function howFor(id) {
  return bedAt(id) ? howOf(w, id, 'sleep', sel) : id === 'table' || id === 'barrel' ? howOf(w, id, null, sel)
    : id.startsWith('spot:') && w.spots[id.slice(5)] === 'rocker' ? howOf(w, id, 'knit', sel)
    : sel !== 'hero' ? (id === 'hearth' ? (['feed', 'pot', 'cook'].some((k) => !hearthLack(w, k, sel)) ? 'feed' : null)
      : id === 'snowPile' ? howOf(w, id, 'fetch', sel)
      // (Pip: the hares in the snares, the tins in the crate and the cabin: their cursor too, as their buttons: 2026-12-21,
      // Oleg, "mouse icon does not apper on the snare with hares when i have pip selected")
      : ['snares', 'crate', 'cabin'].includes(id) ? howOf(w, id, null, sel) : null)
    : spotFree(id) ? 'build' : id === 'workbench' && w.workbench ? 'craft' : id === 'hearth' ? howOf(w, id) || 'feed'
    // (the block: its card, the house's logs too; the pine: Chop, faded while it can't: 2026-12-08)
    : id === 'block' ? howOf(w, id, 'split') : id === 'pine' ? 'chop' : howOf(w, id);
}
// (a tap on the ground walks there, nothing more: the ground next to the barrel, the table, the hearth, the block and others
// used them (slice D round 2), and it read as a bug: a tap below the fireplace or the block set them to it, and walking past
// the table or the barrel they ate or drank: 2026-12-12, Oleg, his first play from ?preset=tour-done)
function tapAt(x, y) {
  const hit = scene.pick(x, y, sel), c = cellOf(x, y);
  // (a tap on nothing at all: a dead tap, for the statistics)
  if (!hit) return act('tap', 'nothing', null, { r: 'none', c });
  // (a tap on someone in the room selects them, as in This War of Mine: 2026-12-05, Oleg's "ana first move caused both
  // her and luka to move": a tap on Ana sent Luka walking over to her. The one selected is passed through, so a tap on
  // Luka standing at the hearth still uses the hearth.)
  if (PEOPLE.includes(hit.id)) return act('select', hit.id, () => select(hit.id), { c });
  if (hit.id) act('use', hit.id, () => use(hit.id), { c });
  // (a tap in the doorway is through the door: the door stands edge-on in the side view, a sliver a tap rarely hits, and a
  // walk to the doorway left them standing in it: the rerun play test, 2026-12-08)
  // (only from the other side of it: a tap on the snow just outside, by someone outside, walked them back in: a day 2
  // tester, 2026-12-19)
  else if (!hit.floor && Math.abs(hit.x - A.door) < 1 && inside(hit.x) !== inside(personOf(w, sel).x)) act('use', 'door', () => use('door'), { c });
  else act('walk', hit.floor ? 'attic' : inside(hit.x) ? 'in' : 'out', () => orderPerson(w, sel, { x: hit.x, floor: hit.floor }), { c, x: Math.round(hit.x) });
}

// --- what happened: statistics and the overlay's moments ---
const STEPS = new Set(['hearth_lit', 'window_boarded', 'first_trip', 'first_wish', 'room_cleared', 'first_split', 'first_door_shut',
  'first_night_survived', 'first_crate', 'workbench_built', 'first_furniture', 'snares_set', 'first_catch', 'first_stew', 'first_meal', 'night_3', 'first_freeze',
  // (the wolf gate: how far players get past it)
  'first_scared', 'rifle_fixed', 'wolf_shot', 'wolf_far', 'cabin_found', 'first_deer',
  // (the wolf first seen; the first snowstorm: 2026-12-06; first stalked by it, its first hare from the snares, the first
  // meat taken from its kill: 2026-12-07)
  'first_wolf_seen', 'first_storm', 'first_stalked', 'first_wolf_hare', 'first_wolf_meat',
  // (the snares worn out and mended: 2026-12-07)
  'snares_broke', 'snares_fixed', 'first_window_broke', 'stairs_fixed',
  // (the tins' scrap, the deer hide and Ana's jacket, the rifle's day of mending started: 2026-12-20)
  'first_scrap', 'first_hide', 'jacket_done', 'rifle_start',
  // (the tools, the deer shot, the end: 2026-12-22)
  'lockpick_made', 'knife_made', 'deer_shot', 'travelled',
  // (the jacket started, the wolf alerted by the rifle taken and first at the house: 2026-12-22)
  'jacket_start', 'wolf_alarm', 'wolf_at_house',
  // (the stand-off run out, the wolf coming at Luka; the first sleep, drink and snow eaten: sent by the rules, never tracked:
  // 2026-12-22, QA STATS)
  'first_hounded', 'first_sleep', 'first_drink', 'first_snow_eaten']);
// (each refusal once a session, why and on what quest: where players try what the game won't let them do yet (a locked
// cabin, no knife, too cold for the pass): 2026-12-22)
const refusedOnce = new Set();
function onEvents() {
  for (const e of w.events) {
    sound.moment(e.type);
    hud.heard(e.type, e);
    if (STEPS.has(e.type)) track(e.type, { played: Math.round(w.played) });
    // (each shot: at what, how far, the bullets left: there are just enough for the wolf and a deer: QA STATS 2026-12-22)
    if (e.type === 'shot') track('shot', { at: e.at || '', dist: Math.round(Math.abs((e.at === 'deer' ? w.deer.x : w.wolf.x) - w.hero.x)), shells: w.hero.shells });
    if (e.type === 'refuse' && e.why && !refusedOnce.has(e.why)) {
      refusedOnce.add(e.why);
      track('refused', { why: String(e.why), who: e.who || '', played: Math.round(w.played) });
    }
    // (each thing built, not just the first: the workbench, every bed, chair and rocking chair, the rifle mended; and a
    // tin eaten, the scrap for the rifle, the step testers missed: 2026-12-13)
    if (e.type === 'built') track('built', { what: e.what || '', played: Math.round(w.played), gday: dayOf(w.t) });
    if (e.type === 'meal' && e.what === 'can') track('can_eaten', { scrap: w.store.scrap, played: Math.round(w.played) });
    if (e.type === 'night_held') {
      track('night_held', { n: e.n });
      // (a new day: the sunrise and its number, no words: 2026-12-07)
      hud.show(`<span style="display:flex;align-items:center;gap:10px">${skyPic('dawn', 48)}${calendarPic(e.n + 1, 44)}</span>`, 3.2);
      save();
    }
    if (e.type === 'freeze') track('freeze', { night: phaseOf(w.t).name === 'night' });
    // (supper: the bowl of stew, or the can they shared, for a moment on screen)
    if (e.type === 'meal') hud.show(pic(e.what === 'stew' ? 'stew' : 'cans', 34), 2.6);
    // (the shot: its flash and smoke; the shotgun made: its picture a moment)
    if (e.type === 'shot') scene.shot(e.at);
    if (e.type === 'built' && e.what === 'rifle') hud.show(pic('rifle', 40), 2.4);
    // (a tin's scrap made, the jacket done: their pictures a moment)
    if (e.type === 'scrap_made') hud.show(pic('scrap', 34), 1.8);
    // (and the end of what there is for now, after a moment to see him in it)
    if (e.type === 'jacket_done') { hud.show(pic('jacket', 44), 2.8); save(); }
    // (the end of the first chapter: Luka sets off over the pass from the road sign, warm in the jacket, 2026-12-22, Oleg)
    // (the end screen once he's walked a way up the road: 2026-12-22)
    if (e.type === 'travel') { save(); setTimeout(openEnd, 4500); }
    if (e.type === 'built' && (e.what === 'lockpick' || e.what === 'knife')) hud.show(pic(e.what, 40), 2.2);
    if (e.type === 'wish_granted' || e.type === 'built' || e.type === 'stored') save();
  }
  w.events.length = 0;
}

// --- the loop ---
let last = performance.now(), saveClock = 0, filming = false;
function frame(now) {
  // (the film steps the game itself, a frame at a time)
  if (filming) {
    last = now;
    return requestAnimationFrame(frame);
  }
  if (smoke) smokeFrame(now - last);
  if (!held() && document.visibilityState === 'visible' && now - last > 0 && now - last < 1000) noteFrame(now - last);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!playtest && !held()) tick(dt * fast);
  menuWalkTick();
  scene.update(w, dt);
  hud.update(w, dt);
  guide.update(dt);
  requestAnimationFrame(frame);
}
// (a need at its worst step, once a session for each one's each need: the self-care that cuts into errands: QA STATS
// 2026-12-22)
const worstOnce = new Set();
let worstClock = 0;
function worstNeeds(dt) {
  if ((worstClock += dt) < 1) return;
  worstClock = 0;
  for (const who of PEOPLE) {
    const p = personOf(w, who);
    for (const need of ['hunger', 'thirst', 'tired', 'cold']) {
      const at = need === 'cold' ? p.warmth < CFG.auto.freezing : p.needs[need] >= 3;
      const k = `${who}|${need}`;
      if (at && !worstOnce.has(k)) {
        worstOnce.add(k);
        track('need_worst', { who, need, played: Math.round(w.played) });
      }
    }
  }
}
function tick(dt) {
  worstNeeds(dt);
  // (whoever's menu is open stays at it: no idle stroll off, and one under way stops; Ana walked away from the fireplace's
  // menu, it closed, and the first Light fire tap was lost: two tutorial testers, 2026-12-19)
  if (hud.buildOpen) {
    const p = personOf(w, sel);
    p.wanderT = Math.max(Number.isFinite(p.wanderT) ? p.wanderT : 0, 3);
    if (p.attend && p.attend.id && p.order && Number.isFinite(p.order.x) && Math.abs(p.order.x - p.attend.at) < 0.01) {
      p.order = null;
      p.attend.id = null;
    }
  }
  // big steps (?fast) are cut into small ones so the rules stay exact
  // (?smoke: the test bot takes its turn before each)
  for (let left = dt; left > 0; left -= 0.05) {
    if (smoke && !smoke.done) botTick(w);
    step(w, Math.min(0.05, left));
  }
  // (the quests: tallied from the events before they're cleared; the guide's next, or a new page in the diary)
  const done = questTick(w, dt);
  // (every quest done, guided or not: how far players get, quest by quest: 2026-12-13)
  for (const id of done) track('quest_done', { id, played: Math.round(w.played), gday: dayOf(w.t) });
  guide.questsDone(done);
  onEvents();
  saveClock += dt;
  if (saveClock > 5) {
    saveClock = 0;
    save();
  }
}
// ?smoke: frames counted (slow ones over 50 ms), the screens a player opens opened and closed now and then, and done
// once the game has run its seconds
let smokeUi = 0;
function smokeFrame(ms) {
  smoke.frames++;
  if (ms > 50) smoke.slowFrames++;
  smoke.sec = +w.played.toFixed(1);
  if (smoke.done) return;
  if (w.played >= smoke.target) {
    Object.assign(smoke, { done: true, nights: w.nights, quests: w.quest.log.length, store: { ...w.store }, workbench: !!w.workbench,
      spots: Object.values(w.spots).filter(Boolean), froze: !!w.done.first_freeze, wolfSeen: !!w.done.first_wolf_seen });
    return;
  }
  const k = Math.floor(w.played / 20);
  if (k === smokeUi) return;
  smokeUi = k;
  const who = PEOPLE[k % 3];
  if (who !== sel) select(who);
  if (k % 3 === 0) { hud.openBuild('hearth'); setTimeout(() => hud.closeBuild(), 400); }
  if (k % 5 === 0) { guide.diary.open('quests'); setTimeout(() => guide.diary.close(), 600); }
  if (k % 7 === 0) { hud.openBuild('block'); setTimeout(() => hud.closeBuild(), 400); }
  // (and the mouse over the view, and a tap on a button showing, as a player would: the hover and the taps run their code)
  const cv = document.getElementById('game'), px = ((k * 137) % 97) / 97 * innerWidth, py = (0.3 + ((k * 61) % 53) / 53 * 0.6) * innerHeight;
  cv.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: px, clientY: py, pointerType: 'mouse' }));
  const acts = [...document.querySelectorAll('.hud .act')].filter((a) => a.style.display !== 'none');
  if (acts.length && k % 2 === 1) acts[k % acts.length].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
}
requestAnimationFrame(frame);
addEventListener('pagehide', () => {
  save();
  flush(true);
});

window.LW = {
  w,
  // (the view follows every step, as it does in play: drawn once at the end, the camera lagged far behind Luka and a
  // toast stayed up all day in long runs: player test 2026-12-05d)
  run: (ms) => {
    for (let t = 0; t < ms; t += 50) {
      // (?smoke stepped from here when frames are slow to come: a hidden tab)
      if (smoke) smokeFrame(50);
      tick(0.05);
      scene.update(w, 0.05);
      hud.update(w, 0.05);
    }
    return LW.state();
  },
  order: (o) => order(w, o),
  view: scene.debug,
  pan: (px) => scene.panBy(px),
  follow: () => scene.follow(),
  toScreen: (x, y, z) => scene.toScreen(x, y, z),
  goal: () => goal(w),
  state: () => ({
    played: +w.played.toFixed(1), phase: phaseOf(w.t).name, nights: w.nights, x: +w.hero.x.toFixed(2), warmth: +w.hero.warmth.toFixed(1),
    store: w.store, fire: +w.fire.fuel.toFixed(2), lit: w.fire.lit, window: w.window, drift: +w.drift.toFixed(2),
    goal: goal(w), done: w.done, needs: { hero: w.hero.needs, ana: w.ana.needs, pip: w.pip.needs }, pack: w.hero.pack,
    sleep: { hero: w.hero.sleep, ana: w.ana.sleep, pip: w.pip.sleep }, floors: { ana: w.ana.floor, pip: w.pip.floor },
    gun: w.hero.gun, shells: w.hero.shells, wolf: { x: +w.wolf.x.toFixed(1), pushed: w.wolf.pushed, run: w.wolf.run, howl: w.wolf.howl > 0, mode: w.wolf.mode, round: w.wolf.round, target: w.wolf.target, z: w.wolf.z === null ? null : +w.wolf.z.toFixed(1), lap: w.wolf.lap }, door: { open: w.door.open, closer: w.door.closer }, deer: { x: +w.deer.x.toFixed(1), alive: w.deer.alive, meat: w.deer.meat }, catch: w.snares.catch, cabin: w.cabin.taken,
    scared: +w.hero.scared.toFixed(1), startle: +w.hero.startle.toFixed(2), creep: !!w.hero.creep, storm: { k: +w.storm.k.toFixed(2), left: Math.round(w.storm.left), next: Math.round(w.storm.next) }, cloud: +w.weather.c.toFixed(2),
  }),
  events: () => { try { return JSON.parse(sessionStorage.getItem('lw.events') || '[]'); } catch { return []; } },
  // a picture of the 3D view (without the overlay), posted to tools/shot-saver.mjs; returns the saved file's path
  shot: async (name = 'shot', port = 5197) => {
    scene.update(w, 0.001);
    hud.update(w, 0.001);
    // the 3D view, then the overlay roughly painted on top (boxes, bars and their text at their screen places)
    const gl = scene.renderer.domElement, c = document.createElement('canvas');
    c.width = innerWidth;
    c.height = innerHeight;
    const g = c.getContext('2d');
    g.drawImage(gl, 0, 0, c.width, c.height);
    for (const e of document.querySelectorAll('.hud *')) {
      // (a toast that has been taken off is left out, even mid-fade in a hidden tab)
      if (e.closest('.toast') && !e.closest('.toast').classList.contains('on')) continue;
      const r = e.getBoundingClientRect(), st = getComputedStyle(e);
      if (!r.width || st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) continue;
      if (st.backgroundColor && st.backgroundColor !== 'rgba(0, 0, 0, 0)') {
        g.globalAlpha = Math.min(1, Number(st.opacity) || 1);
        g.fillStyle = st.backgroundColor;
        g.fillRect(r.left, r.top, r.width, r.height);
      }
      if (st.borderTopWidth !== '0px' && st.borderTopStyle !== 'none') {
        g.strokeStyle = st.borderTopColor;
        g.lineWidth = parseFloat(st.borderTopWidth);
        g.strokeRect(r.left, r.top, r.width, r.height);
      }
      // (the overlay's pictures too: each svg drawn from its own markup, so a picture-only tester sees the icons)
      if (e.tagName.toLowerCase() === 'svg' && !e.closest('.progress')) {
        const img = new Image();
        img.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(e))}`;
        try {
          await img.decode();
          g.globalAlpha = Math.min(1, Number(getComputedStyle(e.closest('.faded') || e).opacity) || 1);
          g.drawImage(img, r.left, r.top, r.width, r.height);
        } catch { /* a picture that won't draw is left out */ }
        g.globalAlpha = 1;
        continue;
      }
      const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
      if (own) {
        g.globalAlpha = 1;
        g.fillStyle = st.color;
        g.font = `${st.fontWeight} ${st.fontSize} system-ui, 'Segoe UI Emoji', sans-serif`;
        g.textBaseline = 'top';
        g.fillText(own, r.left + parseFloat(st.paddingLeft || 0), r.top + parseFloat(st.paddingTop || 0));
      }
      g.globalAlpha = 1;
    }
    const url = c.toDataURL('image/jpeg', 0.8);
    const r = await fetch(`http://127.0.0.1:${port}/${encodeURIComponent(name)}`, { method: 'POST', body: url });
    return r.text();
  },
};

// --- ?playtest: the simulated players' eyes and hands (2026-12-08, the user playtest framework: Notion "User playtest
// framework (spec)", playtests/; ported from Before Dark's PT). The game stands still and moves only through these, as a
// real player's would: on while they look, read and act; not while the game itself waits (loading, the intro, the
// guide's tap, the diary, a card). Each keeps and reports the player's own clock: the load, plus what they did, plus 2 s
// for every look-and-decide and 1 s for every line read. look() saves the screen as the player sees it: the 3D view
// with its own filter (the guide's dimming), the page over it drawn by the browser itself (an SVG foreignObject: wrapped
// text, gradients, the fog, the icons), to tools/shot-saver.mjs as <name>.jpg; and, for the report only (the tester
// never reads it), a trace of where they got to as trace_<name>.json.
if (playtest) {
  const PTC = { clock: 0, name: 'pt', acts: 0, looks: 0, ready: false, port: Number(q.get('shots')) || 5197 };
  const clock = () => `clock ${Math.floor(PTC.clock / 60000)}:${String(Math.floor(PTC.clock / 1000) % 60).padStart(2, '0')}`;
  const advance = (ms) => {
    for (let t = 0; t < ms; t += 50) {
      if (!held()) tick(0.05);
      // (and a menu opening as whoever was sent arrives: it never did in a hidden pane, no frames: 2026-12-22)
      menuWalkTick();
      scene.update(w, 0.05);
      hud.update(w, 0.05);
      guide.update(0.05);
    }
    PTC.clock += ms;
  };
  const at = (x, y) => document.elementFromPoint(x, y) || canvas;
  const fire = (el, type, x, y, kind, hover = false) => el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: kind === 'touch' ? 2 : 1,
    pointerType: kind, bubbles: true, cancelable: true, isPrimary: true, button: 0, buttons: type === 'pointerup' || hover ? 0 : 1 }));
  const what = (el) => (el === canvas ? 'the game' : el.closest('button') ? 'a button' : el.closest('.pcard') ? 'a card' : el.tagName.toLowerCase());
  const css = () => [...document.styleSheets].map((s) => { try { return [...s.cssRules].map((r) => r.cssText).join('\n'); } catch { return ''; } }).join('\n');
  const trace = () => ({
    name: PTC.name, clock: Math.round(PTC.clock / 1000), acts: PTC.acts, looks: PTC.looks, played: Math.round(w.played), day: dayOf(w.t), phase: phaseOf(w.t).name,
    guide: w.quest.guide, quests: [...w.quest.log], held: Object.keys(hold).filter((k) => hold[k]), nights: w.nights,
    needs: Object.fromEntries(PEOPLE.map((k) => [k, { ...personOf(w, k).needs, warmth: Math.round(personOf(w, k).warmth) }])),
    store: w.store, fire: w.fire.lit, wolf: { x: Math.round(w.wolf.x), mode: w.wolf.mode }, hero: Math.round(w.hero.x), events: LW.events().slice(-40),
  });
  window.PT = {
    // (once the page has loaded: the load counts on the clock, as a real player waits through it)
    async ready(name = 'pt') {
      PTC.name = name;
      await new Promise((r) => { const k = () => (!hold.load && LW.view.real.hero ? r() : setTimeout(k, 200)); k(); });
      if (!PTC.ready) PTC.clock = Math.round(performance.now() - loadFrom);
      PTC.ready = true;
      return `ready; ${clock()}`;
    },
    // time passing while the player does nothing (at most 10 s a call)
    wait(ms = 1000) {
      advance(Math.max(0, Math.min(10000, ms)));
      return clock();
    },
    // reading: a second a line actually read
    read(lines = 1) {
      advance(Math.max(1, Math.min(30, lines)) * 1000);
      return clock();
    },
    // a tap or a click where the player points (a mouse moves there first: the thing under it glows)
    tap(x, y, kind = 'mouse') {
      const el = at(x, y);
      if (kind === 'mouse') fire(el, 'pointermove', x, y, kind, true);
      fire(el, 'pointerdown', x, y, kind);
      fire(el, 'pointerup', x, y, kind);
      if (el !== canvas) (el.closest('button') || el).click?.();
      PTC.acts++;
      advance(300);
      return `tapped ${what(el)}; ${clock()}`;
    },
    // a press, a slide through the points over ms (the game goes on meanwhile), a let go: looking along the valley
    drag(pts, ms = 600, kind = 'mouse') {
      const el = at(...pts[0]), n = Math.max(2, Math.round(Math.min(ms, 10000) / 50 / (pts.length - 1)));
      fire(el, 'pointerdown', ...pts[0], kind);
      for (let s = 1; s < pts.length; s++) {
        const [ax, ay] = pts[s - 1], [bx, by] = pts[s];
        for (let k = 1; k <= n; k++) {
          fire(el, 'pointermove', ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, kind);
          advance(50);
        }
      }
      fire(el, 'pointerup', ...pts[pts.length - 1], kind);
      PTC.acts++;
      advance(200);
      return `dragged; ${clock()}`;
    },
    // the mouse wheel (or a finger swiping a page) at a point: a page that scrolls there scrolls by dy pixels; over the game,
    // the wheel looks along the valley
    scroll(x, y, dy = 200) {
      const el = at(x, y);
      let s = el;
      while (s && s !== document.body && !(/(auto|scroll)/.test(getComputedStyle(s).overflowY) && s.scrollHeight > s.clientHeight + 1)) s = s.parentElement;
      if (s && s !== document.body) s.scrollTop += dy;
      else el.dispatchEvent(new WheelEvent('wheel', { clientX: x, clientY: y, deltaY: dy, bubbles: true, cancelable: true }));
      PTC.acts++;
      advance(300);
      return `scrolled ${s && s !== document.body ? 'a page' : 'the view'}; ${clock()}`;
    },
    // a key held for ms (A/D or the arrows walk; P opens the diary; Enter or Space presses the intro's button)
    key(k, ms = 150) {
      const key = k.length === 1 ? k.toLowerCase() : k;
      dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      advance(Math.max(50, Math.min(10000, ms)));
      dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
      PTC.acts++;
      return `pressed ${k} for ${ms} ms; ${clock()}`;
    },
    // the screen as the player sees it, then 2 s of looking and deciding (the game goes on meanwhile)
    // (side: the picture's longer side at most; store pictures want it whole, 1280: 2026-12-23)
    async look(name = PTC.name, side = 900) {
      scene.update(w, 0.001);
      hud.update(w, 0.001);
      for (const a of document.getAnimations()) { try { a.finish(); } catch { /* an endless one */ } }
      const W = innerWidth, H = innerHeight, s = Math.min(1, side / Math.max(W, H));
      const out = document.createElement('canvas');
      out.width = Math.round(W * s);
      out.height = Math.round(H * s);
      const g = out.getContext('2d');
      g.scale(s, s);
      const gl = scene.renderer.domElement, f = getComputedStyle(gl).filter;
      g.filter = f && f !== 'none' ? f : 'none';
      g.drawImage(gl, 0, 0, W, H);
      g.filter = 'none';
      // the page over it: a copy, its canvases as pictures, drawn by the browser from the page's own styles
      const copy = document.body.cloneNode(true), live = [...document.body.querySelectorAll('canvas')];
      // (a page scrolled down shows where it's scrolled to: the copy keeps no scroll, so its insides are moved up instead;
      // found in the copy by the same place among the same siblings, before anything is taken out of it)
      // (all found first, then moved, so one inside another is still found; and its scrollbar not drawn: the copy's own
      // stood at the top, and the playtesters of 2026-12-08 took the diary's Help page, scrolled to its end, for one that
      // wouldn't scroll)
      const scrolled = [];
      for (const el of document.body.querySelectorAll('*')) {
        if (!(el.scrollTop > 0 || el.scrollLeft > 0)) continue;
        let c = copy;
        const path = [];
        for (let n = el; n && n !== document.body; n = n.parentElement) path.unshift([...n.parentElement.children].indexOf(n));
        for (const k of path) c = c && c.children[k];
        if (c) scrolled.push([c, el.scrollLeft, el.scrollTop]);
      }
      for (const [c, sl, st] of scrolled) {
        const shift = document.createElement('div');
        shift.style.cssText = `position:relative;left:${-sl}px;top:${-st}px`;
        while (c.firstChild) shift.appendChild(c.firstChild);
        c.appendChild(shift);
        c.style.overflow = 'hidden';
      }
      [...copy.querySelectorAll('canvas')].forEach((c, i) => {
        if (live[i] === gl || !live[i].width) return c.remove();
        const img = document.createElement('img');
        img.src = live[i].toDataURL();
        img.style.cssText = live[i].style.cssText;
        img.className = live[i].className;
        c.replaceWith(img);
      });
      copy.querySelectorAll('script').forEach((n) => n.remove());
      const inner = [...copy.childNodes].map((n) => new XMLSerializer().serializeToString(n)).join('');
      const bs = getComputedStyle(document.body);
      const font = bs.fontFamily.replace(/"/g, "'");
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" class="${document.body.className}" style="width:${W}px;height:${H}px;position:relative;margin:0;overflow:hidden;font-family:${font};color:${bs.color}"><style>${css().replace(/<\/?style/gi, '')}</style>${inner}</div></foreignObject></svg>`;
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      try {
        await img.decode();
        g.drawImage(img, 0, 0, W, H);
      } catch { /* the page's layer didn't draw: the 3D view alone */ }
      PTC.looks++;
      const post = (file, body) => fetch(`http://127.0.0.1:${PTC.port}/${encodeURIComponent(file)}`, { method: 'POST', body }).catch(() => null);
      const r = await post(name, out.toDataURL('image/jpeg', 0.8));
      await post(`trace_${PTC.name}.json`, JSON.stringify(trace()));
      const said = `look: ${out.width}x${out.height}; page x = picture x * ${(1 / s).toFixed(3)}, page y = picture y * ${(1 / s).toFixed(3)}; ${clock()}`;
      advance(2000);
      return r && r.ok ? said : 'look failed (is the picture saver running?)';
    },
    clock: () => clock(),
  };
}
