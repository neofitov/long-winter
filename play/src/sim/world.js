// The rules of The Long Winter, with no drawing: a world object, step(w, dt) to move time on, order(w, ...) for what
// the player taps, and goal(w) for the one thing that glows. The screen (src/view) only reads the world, so tests and
// bots can play the whole game headless. Every number comes from src/config.js.
//
// Things the player can use (ids): hearth, barrel (water), table (meals), window, block (chopping block), workbench,
// door, snowPile, pine (the fallen pine with logs), crate, woodbox (walk home), ana, pip, and past the crate the wolf, the
// hunter's cabin and the deer (2026-12-05, the wolf gate). Anything else is a walk to a spot.
import { CFG, CYCLE } from '../config.js';

const A = CFG.at;

export function createWorld(saved) {
  const w = {
    v: 1,
    t: CFG.startDayTime, // seconds since the winter began
    played: 0, // seconds of play in this winter (first-time steps are timed by this)
    nights: 0, // nights held
    // (gun: a working rifle, mended at the workbench; rifle: the broken one from the hunter's cabin, not mended yet; shells:
    // his bullets; scared: seconds left of running from the wolf)
    hero: { x: 2.6, dir: -1, warmth: CFG.warmth.start, pack: {}, order: null, task: null, walking: false, floor: 0, stairs: null,
      needs: { ...CFG.needs.start.hero }, wear: { hunger: 0, thirst: 0, tired: 0 }, work: 0, sleep: null, sleepT: 0, eatT: 0, gun: false, rifle: false, shells: 0, scared: 0, startle: 0, cheer: 0,
      // (his tools, made at the workbench: 2026-12-22, Oleg)
      lockpick: false, knife: false },
    store: { ...CFG.start },
    fire: { fuel: 0, lit: false },
    // (stewT: seconds the stew has cooked, -1: none cooking; tender: who stands at it, stirring: melting and cooking go on
    // only while someone does, 2026-12-05, Oleg: "making water and cooking should keep characters busy until water and
    // food is ready"; of: the snow put in this time, for the progress ring)
    pot: { snow: 0, t: 0, stewT: -1, tender: null, of: 0, stews: 0 },
    // (dawns: catches so far, the first one is sure; used, broken: from when they broke, kept for old saves)
    snares: { set: false, catch: 0, dawns: 0, used: 0, broken: false },
    meal: { due: false, t: 0, what: null }, // (old: the household's supper; each person's eatT now)
    window: false, // boarded
    windowAt: null, // the nights held when it was boarded (they broke some nights later till 2026-12-08)
    drift: 0, // (no snowed-in room any more: Oleg, 2026-12-05, "remove the snow drift in the house"; kept at 0)
    // (side: which way it swings open, 'out' or 'in': away from whoever opened it)
    // (closer: who was sent to shut it as the wolf came near: one only, 2026-12-07)
    door: { open: false, side: 'in', closer: null },
    workbench: 0,
    spots: Object.fromEntries(CFG.spots.map((s) => [s.id, null])), // what's built on each build spot
    plan: null, // what the player chose to build where: { spot, item }
    wood: CFG.wood.stock, woodClock: 0,
    // (cans, scrap: what's still in it; it gives what fits in the backpack and keeps the rest: 2026-12-05)
    // (there from the start: the tins for the snares' wire are in it: 2026-12-21, Oleg; it showed at the first dawn)
    crate: { shown: true, taken: false, cans: CFG.crate.cans, scrap: CFG.crate.scrap },
    // the wolf past the crate (alert: watching someone near; pushed: how many shots drove it down the valley, its home
    // CFG.wolf.homes[pushed]; run: running off to it after a shot; lope: on its way between home and its night spot; howl:
    // seconds left of a howl, howlT till the next; spooked: shot tonight, it stays home; hit: its flinch at the shot), the
    // hunter's cabin, the deer
    // (2026-12-07: mode, what it's doing: feed (on its kill), rest, hunt (the deer at dawn), stalk (target: whom), back (to
    // what it was doing, after a stalk; calm: seconds till it can be drawn off again), go, eat (a hare at the snares), sniff,
    // night (on the house's far side), wait (there at dawn, till everyone's in); round: its night round, -1 none, 0 the
    // snares, 1 the house's door, 2 the house's far side; phase: the time of day it last saw; task: seconds left of eating or
    // sniffing; ateHare: tonight; biteT: its feeding clock; prowl: closing in on whom it stalks)
    wolf: { x: A.wolf, to: A.wolf, dir: -1, clock: 2, walking: false, alert: false, pushed: 0, run: false, lope: false, howl: 0, howlT: 8, spooked: false, hit: 0,
      mode: 'feed', round: -1, phase: 'day', target: null, task: 0, calm: 0, ateHare: false, biteT: 0, prowl: false, rush: false, watch: 0, watchWho: null, chased: false,
      // (round the house: z, off its lane, null when on it; leg: the next point of the way round; lap: times round so far;
      // beat: its growls; after: what follows a growl; base: where it chose its next quarry; spared: whom it gave up on this
      // time round)
      z: null, leg: 0, lap: 0, beat: 0, after: null, base: null, spared: [],
      // (foraged: it has been round the house since its last kill; trail: metres walked since its last sniff, out looking)
      // (alarm: whom it heard take the rifle from the hunter's cabin; toHouse: after watching them, for the house: 2026-12-21)
      // (gone: shot once, it keeps away from the family for good: 2026-12-21, Oleg)
      foraged: false, trail: 0, alarm: null, toHouse: false, gone: false },
    // (taken: the rifle and bullets; cans: the tins of food on its shelf, 2026-12-20)
    cabin: { taken: false, cans: CFG.cabin.cans },
    // (Ana's jacket for Luka, sewn from a deer hide in her rocking chair: t, seconds of work so far; paid, the hide gone into
    // it; done, he wears it: 2026-12-20, Oleg)
    jacket: { t: 0, paid: false, done: false },
    // (the rifle being mended at the workbench: t, seconds of work on it so far; paid, its 2 scrap gone into it: 2026-12-20)
    rifleFix: { t: 0, paid: false },
    // (the wolf's deer: a new winter starts with its kill by the wolf's home; home: where a live one grazes)
    deer: { x: A.wolf - CFG.wolf.atKill, to: A.wolf - CFG.wolf.atKill, home: A.wolf + CFG.wolf.deerAt, dir: -1, clock: 3, walking: false, run: false, alert: false, alive: false, meat: CFG.wolf.kill, hide: CFG.deer.hide },
    // (Ana and Pip: where they are, on which floor, on the stairs, sent somewhere, their job in hand, asleep in which bed)
    // (warmth: each one's own, since anyone can go out: 2026-12-05, Oleg; knit: Ana knitting in her rocking chair)
    ana: { x: A.chair, mood: 'cold', cheer: 0, order: null, walking: false, dir: 1, needs: { ...CFG.needs.start.ana }, wear: { hunger: 0, thirst: 0, tired: 0 },
      floor: 0, stairs: null, task: null, sleep: null, sleepT: 0, eatT: 0, warmth: CFG.warmth.start, knit: false, scared: 0, startle: 0 },
    pip: { x: A.pipSpot, to: A.pipSpot, mode: 'idle', clock: 0, cheer: 0, order: null, ordered: false, needs: { ...CFG.needs.start.pip }, wear: { hunger: 0, thirst: 0, tired: 0 },
      walking: false, dir: 1, floor: 0, stairs: null, task: null, sleep: null, sleepT: 0, eatT: 0, pack: {}, warmth: CFG.warmth.start, scared: 0, startle: 0 },
    house: 0, // how warm the rooms are, 0-1, follows the fire slowly
    done: {}, // first-time steps (statistics and the order of the first minutes)
    // the story's quests (src/sim/quests.js; 2026-12-07, Oleg: a diary that gives you quests, and a guide through the
    // first ones): guide 'on' (the guide leads through them in order), 'skip' or 'done' (they're done in any order), 'off'
    // (a winter from before the diary: no guide); i: the guide's quest now; tally: what has happened so far, by kind;
    // log: the quests done, in order; wait: seconds left before the one done is ticked off (a moment to see it happen)
    // (v 2: the ten quests, 2026-12-07; at: each quest of steps, how many of its steps are done)
    // (paced: the quests a while apart, each once its place is found: src/sim/quests.js, 2026-12-22, Oleg)
    // (announced: the quests whose chip has come up, so a reload doesn't blink one again or re-send its quest_ready: QA
    // PROGRESS-2, 2026-12-22)
    quest: { v: 2, guide: 'on', at: {}, tally: {}, log: [], days: {}, seen: {}, found: {}, paced: false, readyAt: 0, announced: {} },
    wearQ: [], // needs still to wear on, each person in their own time (wearLater)
    gustAt: null, // seconds into tonight when the door blows open
    // the snowstorm (k: its strength 0-1, what the rest reads; left: seconds it still blows, 0 between storms; next: seconds
    // till the next one; gustAt: at how many seconds left it blows the door open, or null)
    storm: { k: 0, left: 0, next: CFG.storm.first - CFG.startDayTime, gustAt: null },
    // the sky between storms (c: how cloudy, 0-1; cloudy: this spell's; next: seconds till it turns; seed: its own dice, so
    // the rest of the winter rolls as before)
    weather: { c: 0, cloudy: false, next: 100, seed: 11 },
    seed: 7,
    // (the stairs up, broken till Luka mends them; the idle walks' own dice, so the winter's other dice roll as before)
    stairsFixed: false,
    idleSeed: 3,
    // (the end screen seen, main.js: kept in the save, so a winter that travelled and was closed before it showed gets it on
    // load: 2026-12-22, QA PROGRESS-1 / STATS-3)
    endSeen: false,
    events: [],
  };
  if (saved && saved.v === 1 && typeof saved === 'object') {
    // each part of the save laid over the fresh world's own, field by field, and only where it has the same kind of value
    // (QA 2026-12-02 PROGRESS-3 / ROBUST-3: a save missing parts came back half-built, with NaN stores or a broken step)
    const sameKind = (a, b) => (typeof a === 'number' ? Number.isFinite(b) : a === null || b === null ? true : typeof a === typeof b && Array.isArray(a) === Array.isArray(b));
    for (const [k, v] of Object.entries(saved)) {
      if (k === 'events' || !(k in w)) continue;
      const def = w[k];
      if (def && typeof def === 'object' && !Array.isArray(def)) {
        if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
        for (const [k2, v2] of Object.entries(v)) if (!(k2 in def) || sameKind(def[k2], v2)) def[k2] = structuredClone(v2);
      } else if (sameKind(def, v)) w[k] = structuredClone(v);
    }
    // a winter always continues indoors, safe and warm-ish: what he carried goes into the store (it was lost before), and
    // a save from the middle of a rescue comes back with the rescue's warmth (QA 2026-12-02 PROGRESS-2)
    // (numbers kept in their ranges: an edited or damaged save could hold fuel that never burns out, negative stores, or
    // nights past the winter: QA 2026-12-05 ROBUST-1)
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    w.fire.fuel = clamp(w.fire.fuel, 0, CFG.fire.cap);
    for (const k of Object.keys(w.store)) w.store[k] = clamp(Math.round(w.store[k]), 0, 999);
    w.nights = clamp(Math.round(w.nights), 0, CFG.maxNights);
    for (const p of [w.hero, w.ana, w.pip]) p.warmth = clamp(Number.isFinite(p.warmth) ? p.warmth : CFG.warmth.start, 0, 100);
    w.drift = 0;
    w.wood = clamp(Math.round(w.wood), 0, CFG.wood.stock);
    w.house = clamp(w.house, 0, 1);
    for (const p of [w.hero, w.ana, w.pip]) {
      if (!p.needs || typeof p.needs !== 'object') p.needs = {};
      for (const k of ['hunger', 'thirst', 'tired']) p.needs[k] = clamp(Math.round(Number.isFinite(p.needs[k]) ? p.needs[k] : 1), 0, 3);
    }
    w.snares.catch = clamp(Math.round(w.snares.catch), 0, CFG.snares.cap);
    w.snares.used = clamp(Math.round(Number.isFinite(w.snares.used) ? w.snares.used : 0), 0, CFG.snares.uses);
    // (an old save's broken snares mended: they no longer break, 2026-12-08)
    w.snares.broken = false;
    w.meal.t = 0;
    // (and only real furniture on the build spots, the workbench one of them: 2026-12-22; an old winter's bench stood in the
    // workshop corner, its spot now)
    for (const k of Object.keys(w.spots)) if (typeof w.spots[k] !== 'string' || (!CFG.furniture[w.spots[k]] && w.spots[k] !== 'workbench') || w.spots[k] === 'sec') w.spots[k] = null;
    const benches = Object.keys(w.spots).filter((k) => w.spots[k] === 'workbench');
    if (!w.workbench) benches.forEach((k) => { w.spots[k] = null; });
    else if (!benches.length && !w.spots.shop) w.spots.shop = 'workbench';
    else benches.slice(1).forEach((k) => { w.spots[k] = null; });
    w.t = Math.max(0, w.t);
    // (a winter from before the diary: no guide through it, its quests ticked off as they're done)
    if (!saved.quest || typeof saved.quest !== 'object') w.quest.guide = 'off';
    if (!['on', 'skip', 'done', 'off'].includes(w.quest.guide)) w.quest.guide = 'off';
    // (a winter from before the broken stairs: mended if anything stands upstairs, or anyone's up there)
    if (!saved || !('stairsFixed' in saved)) w.stairsFixed = CFG.spots.some((s) => s.floor === 1 && w.spots[s.id]);
    // (a window boarded before the boards could break: as if boarded on loading)
    if (w.window && !Number.isFinite(w.windowAt)) w.windowAt = w.nights;
    // (a winter from before the ten quests: its quests start over, the tallies kept, the tour on if it was)
    if (!saved.quest || saved.quest.v !== 2) Object.assign(w.quest, { v: 2, at: {}, log: [], days: {}, guide: w.quest.guide === 'on' ? 'on' : 'skip' });
    if (!w.quest.at || typeof w.quest.at !== 'object' || Array.isArray(w.quest.at)) w.quest.at = {};
    if (!w.quest.tally || typeof w.quest.tally !== 'object' || Array.isArray(w.quest.tally)) w.quest.tally = {};
    if (!Array.isArray(w.quest.log)) w.quest.log = [];
    if (!w.quest.days || typeof w.quest.days !== 'object' || Array.isArray(w.quest.days)) w.quest.days = {};
    if (!w.quest.seen || typeof w.quest.seen !== 'object' || Array.isArray(w.quest.seen)) w.quest.seen = {};
    if (!w.quest.found || typeof w.quest.found !== 'object' || Array.isArray(w.quest.found)) w.quest.found = {};
    w.quest.paced = w.quest.paced === true;
    w.quest.readyAt = Number.isFinite(w.quest.readyAt) ? Math.min(w.quest.readyAt, w.played + 60) : 0;
    // (a winter from before the workbench and the tins came before the snares: those two ticked off once the snares were,
    // 2026-12-20)
    if (w.quest.log.includes('snares')) for (const id of ['bench', 'tins']) if (!w.quest.log.includes(id)) w.quest.log.push(id);
    // (what was in the backpack goes into the house: a winter always continues indoors; an old save's load too)
    const pack = w.hero.pack && typeof w.hero.pack === 'object' ? w.hero.pack : {};
    for (const [k, v] of Object.entries(pack)) if (k in w.store && Number.isFinite(v)) w.store[k] += clamp(Math.round(v), 0, CFG.pack.cap);
    const load = saved.hero && saved.hero.load;
    if (load && load.kind in w.store && Number.isFinite(load.n)) w.store[load.kind] += clamp(Math.round(load.n), 0, 3);
    if (load && Number.isFinite(load.cans)) w.store.cans += clamp(Math.round(load.cans), 0, CFG.crate.cans);
    if ((saved.hero && saved.hero.frozen) || saved.rescue) w.hero.warmth = Math.max(w.hero.warmth, CFG.warmth.wake);
    w.hero = { ...w.hero, x: A.hearth + 1.5, order: null, task: null, walking: false, pack: {}, floor: 0, stairs: null, sleep: null, sleepT: 0, eatT: 0, scared: 0, startle: 0 };
    w.hero.gun = w.hero.gun === true;
    w.hero.lockpick = w.hero.lockpick === true;
    w.hero.knife = w.hero.knife === true;
    w.hero.rifle = w.hero.rifle === true && !w.hero.gun;
    // (no scrap in the crate any more, 2026-12-08: what an older crate still held of it stays as it was)
    w.crate.cans = clamp(Math.round(w.crate.cans), 0, CFG.crate.cans);
    w.crate.scrap = clamp(Math.round(w.crate.scrap), 0, CFG.crate.scrap);
    w.hero.shells = clamp(Math.round(Number.isFinite(w.hero.shells) ? w.hero.shells : 0), 0, 99);
    // (the wolf back at its home, as far as it was driven; one shot dead in the build before is driven once; the deer at its
    // own)
    w.wolf.pushed = clamp(Math.round(w.wolf.pushed), 0, CFG.wolf.homes.length - 1);
    if (saved.wolf && saved.wolf.dead) w.wolf.pushed = Math.max(1, w.wolf.pushed);
    delete w.wolf.dead;
    delete w.wolf.meat;
    Object.assign(w.wolf, { x: wolfHome(w), to: wolfHome(w), walking: false, alert: false, run: false, lope: false, howl: 0, hit: 0,
      mode: 'rest', target: null, task: 0, calm: 0, prowl: false, z: null, leg: 0, lap: 0, round: -1, spared: [], base: null, after: null, trail: 0, watch: 0, watchWho: null, chased: false, alarm: null, toHouse: false });
    w.door.closer = null;
    // (the deer: a live one back on its ground past the wolf's home; a carcass far from the wolf's home, as the build before
    // left its own deer down the valley, by it now as its kill)
    // (not once the wolf is gone: its kill, with the jacket's hide, and any deer stay where they were; its far home moved
    // the kill to x 110 at every load: QA PROGRESS-3, 2026-12-22)
    if (!w.wolf.gone) {
      const home = wolfHome(w);
      if (w.deer.alive) {
        const x = Math.min(A.wild - CFG.deer.roam, home + CFG.wolf.deerAt);
        Object.assign(w.deer, { x, to: x, home: x, walking: false, run: false, alert: false, meat: 0 });
      } else if (Math.abs(w.deer.x - home) > CFG.wolf.huntRange) Object.assign(w.deer, { x: home - CFG.wolf.atKill, walking: false, run: false });
    } else Object.assign(w.deer, { walking: false, run: false, alert: false });
    {
      // (none past the road sign, where the valley ends now: an older winter's deer down there came back short of it)
      if (w.deer.x > A.wild) Object.assign(w.deer, { x: A.wild, to: A.wild, home: Math.min(A.wild - CFG.deer.roam, w.deer.home ?? A.wild) });
    }
    w.deer.meat = clamp(Math.round(w.deer.meat), 0, CFG.wolf.kill);
    // (no snow stop carried over a load: QA NEEDS3-1, 2026-12-22)
    for (const k of ['hero', 'ana', 'pip']) Object.assign(w[k], { snowEat: 0, thirstOut: 0 });
    w.deer.hide = w.deer.alive ? 0 : clamp(Math.round(Number.isFinite(w.deer.hide) ? w.deer.hide : 0), 0, CFG.deer.hide);
    // (an older winter's wolf kill had no hide, and no deer comes once the wolf is gone now: with no hide for the jacket
    // anywhere, its kill has one)
    if (!w.deer.alive && !w.deer.shot && !w.jacket.done && !w.jacket.paid && !((w.store.hide || 0) + ((w.hero.pack && w.hero.pack.hide) || 0))) w.deer.hide = CFG.deer.hide;
    w.weather.c = clamp(w.weather.c, 0, 1);
    w.weather.next = clamp(w.weather.next, 0, CFG.weather.spell[1]);
    // (a storm blowing when the game was left blows on; an older save's first storm comes as a new winter's would)
    w.storm.k = clamp(w.storm.k, 0, 1);
    w.storm.left = clamp(w.storm.left, 0, CFG.storm.last[1]);
    w.storm.next = clamp(w.storm.next, 0, Math.max(CFG.storm.gap[1], CFG.storm.first));
    if (!Number.isFinite(w.storm.gustAt)) w.storm.gustAt = null;
    delete w.hero.load;
    // (an old save's stew waiting in the pot is its 3 portions in the store)
    if (saved.pot && saved.pot.stew === true) w.store.stew += CFG.stew.portions;
    w.ana = { ...w.ana, order: null, walking: false, floor: 0, stairs: null, task: null, sleep: null, sleepT: 0, eatT: 0, knit: false, tend: null, x: clampIn(w, w.ana.x), scared: 0, startle: 0 };
    w.pot.tender = null;
    w.hero.tend = null;
    emptyPot(w);
    w.plan = null;
    // (the snow in Pip's pail goes into the store too, and what's in his backpack: 2026-12-20)
    if (saved.pip && Number.isFinite(saved.pip.pail)) w.store.snow += clamp(Math.round(saved.pip.pail), 0, CFG.pip.pail);
    const pipPack = w.pip.pack && typeof w.pip.pack === 'object' && !Array.isArray(w.pip.pack) ? w.pip.pack : {};
    for (const [k, v] of Object.entries(pipPack)) if (k in w.store && Number.isFinite(v)) w.store[k] += clamp(Math.round(v), 0, CFG.pip.pack);
    w.pip = { ...w.pip, x: A.pipSpot, to: A.pipSpot, mode: 'idle', order: null, ordered: false, walking: false, floor: 0, stairs: null, task: null, sleep: null, sleepT: 0, eatT: 0, pack: {}, tend: null, scared: 0, startle: 0 };
    delete w.pip.pail;
    w.cabin.cans = clamp(Math.round(Number.isFinite(w.cabin.cans) ? w.cabin.cans : CFG.cabin.cans), 0, CFG.cabin.cans);
    w.jacket.t = clamp(Number.isFinite(w.jacket.t) ? w.jacket.t : 0, 0, CFG.jacket.sec);
    w.jacket.paid = w.jacket.paid === true;
    w.jacket.done = w.jacket.done === true;
    w.rifleFix.t = clamp(Number.isFinite(w.rifleFix.t) ? w.rifleFix.t : 0, 0, CFG.rifle.sec);
    w.rifleFix.paid = w.rifleFix.paid === true;
  }
  return w;
}

// --- time of day --------------------------------------------------------------------------------------------------
export function phaseOf(t) {
  const c = ((t % CYCLE) + CYCLE) % CYCLE, { day, dusk, night } = CFG.cycle;
  if (c < day) return { name: 'day', k: c / day, into: c };
  if (c < day + dusk) return { name: 'dusk', k: (c - day) / dusk, into: c - day };
  if (c < day + dusk + night) return { name: 'night', k: (c - day - dusk) / night, into: c - day - dusk };
  return { name: 'dawn', k: (c - day - dusk - night) / CFG.cycle.dawn, into: c - day - dusk - night };
}
export const dayOf = (t) => Math.floor(t / CYCLE) + 1;

// --- helpers -----------------------------------------------------------------------------------------------------
// (inside up to the door wall itself: QA 2026-12-05 RULES-1, the last 0.4 m by the door counted as outside, so Luka lost
// warmth, or froze, standing in his own doorway)
export const inside = (x) => x > A.lodgeL + 0.3 && x < A.lodgeR;
const rnd = (w) => ((w.seed = (w.seed * 16807) % 2147483647) - 1) / 2147483646;
const emit = (w, type, data = {}) => w.events.push({ type, t: +w.t.toFixed(1), ...data });
const first = (w, step, data) => {
  if (w.done[step]) return;
  w.done[step] = +w.played.toFixed(1);
  emit(w, step, data);
};
// the backpack: what's in it, the room left for a kind (a log weighs 2), putting in and taking out
export const PEOPLE = ['hero', 'ana', 'pip'];
export const personOf = (w, who) => (who === 'hero' ? w.hero : w[who]);
// a need wears on: a fraction of a step (1 / CFG.needs.ease), the step itself once the fractions make one (2026-12-08)
function wearOn(p, need) {
  const wear = p.wear || (p.wear = { hunger: 0, thirst: 0, tired: 0 });
  wear[need] = (wear[need] || 0) + 1 / CFG.needs.ease;
  if (wear[need] >= 1 - 1e-9) {
    wear[need] -= 1;
    p.needs[need] = Math.min(3, p.needs[need] + 1);
  }
}
// a wish granted: they cheer, standing still a moment (not mid-job, asleep, on the stairs or afraid; a tap of the player's
// ends it); 2026-12-07, Oleg: "only ana has heart reaction the others have no reaction to completed wish"
// (justDone: at the end of their own job, the drink or the meal that granted it)
export function cheer(w, who, sec = CFG.cheer.sec, justDone = false) {
  const p = personOf(w, who);
  if (p.sleep || (p.task && !justDone) || p.tend || p.stairs || p.scared > 0 || (p.order && p.order.flee)) return;
  p.cheer = sec;
  p.order = null;
  p.walking = false;
}
// (cheering: they stand still; running from the wolf ends it)
function cheering(w, p, dt) {
  if (!(p.cheer > 0)) return false;
  if (p.scared > 0 || (p.order && p.order.flee)) {
    p.cheer = 0;
    return false;
  }
  return true;
}
// how cold someone is, one rule for the cards, the shiver and the bubbles (2026-12-07, Oleg: "Pip and Ana are trembling and
// luka is not"): 3 frozen, 2 freezing, 1 cold (their own warmth under half, or indoors while the house is cold), 0 not
export const COLD_HOUSE = 0.45;
export function chilled(w, who) {
  const p = personOf(w, who);
  if (p.warmth <= 0) return 3;
  if (p.warmth < 25) return 2;
  return p.warmth < 50 || (inside(p.x) && w.house < COLD_HOUSE) ? 1 : 0;
}
// wishing for the fire: indoors, awake, with the fire out and the house cold; their bubble shows the flame till it's lit
// (2026-12-07, Oleg: "only pip has freezing with bubble - not clear what todo"; and the play scenarios' phase 1, Ana's
// first wish is the fire, granted in seconds)
export const wantsFire = (w, who) => {
  const p = personOf(w, who);
  return inside(p.x) && !p.sleep && !w.fire.lit && w.house < COLD_HOUSE;
};
// (Luka's backpack, and Pip's smaller one: 2026-12-20, Oleg, "give him a smaller backbapack 4 slots")
export const packOf = (w, who = 'hero') => { const p = personOf(w, who); return p.pack || (p.pack = {}); };
// (half of it very hungry: what's in it already stays, nothing more goes in: 2026-12-22, Oleg)
export const packCap = (who = 'hero', w = null) => {
  const cap = who === 'pip' ? CFG.pip.pack : CFG.pack.cap, p = w && personOf(w, who);
  return p && p.needs.hunger >= 3 ? Math.floor(cap / 2) : cap;
};
export const packUsed = (w, who = 'hero') => Object.entries(packOf(w, who)).reduce((n, [k, v]) => n + v * (CFG.pack.weight[k] || 1), 0);
export const packRoom = (w, kind, who = 'hero') => Math.max(0, Math.floor((packCap(who, w) - packUsed(w, who)) / (CFG.pack.weight[kind] || 1)));
const carried = (w, kind, who = 'hero') => packOf(w, who)[kind] || 0;
const packAdd = (w, kind, n, who = 'hero') => { if (n > 0) packOf(w, who)[kind] = carried(w, kind, who) + n; };
function packTake(w, kind, n, who = 'hero') {
  const pk = packOf(w, who), t = Math.min(n, carried(w, kind, who));
  pk[kind] = carried(w, kind, who) - t;
  if (!pk[kind]) delete pk[kind];
  return t;
}
const packEmpty = (w, who = 'hero') => !Object.keys(packOf(w, who)).length;
// (what someone carries in goes into the house's store as they come in through the door)
function unpack(w, who) {
  const pk = packOf(w, who);
  for (const [k, n] of Object.entries(pk)) {
    w.store[k] = (w.store[k] || 0) + n;
    emit(w, 'stored', { kind: k, n, who });
  }
  personOf(w, who).pack = {};
}
// (taken from the backpack first, the rest from the house's store: the snares' stakes and wire)
function takeAny(w, kind, n, who = 'hero') {
  const t = packTake(w, kind, n, who);
  w.store[kind] -= n - t;
}
const haveAny = (w, kind, who = 'hero') => carried(w, kind, who) + (w.store[kind] || 0);
// someone in the household needs: a step at least this high (Luka counted only when he's home)
const someone = (w, need, step) => PEOPLE.some((who) => (who !== 'hero' || inside(w.hero.x)) && personOf(w, who).needs[need] >= step);
// Luka's own needs on his work, his walking and the cold
// (frozen: no warmth left; it slows nobody down any more, nor does any other status, nor makes the cold bite harder:
// 2026-12-05, Oleg; at the top of a status they see to it themselves instead: autoStep)
export const frozen = (w, who = 'hero') => personOf(w, who).warmth <= 0;
const numb = () => 1;
const jobsBy = () => 1;
// (very tired: their work goes at half speed, chopping, splitting, building, making and mending, sewing, cooking, the snow;
// not eating, drinking, the fire, the door, sleeping; and nobody very tired sets off past the snares: 2026-12-22, Oleg, "1,2
// with farthest point the snares when very tired", his picks of This War of Mine's tiredness: it cost nothing before)
const veryTired = (p) => !!p && p.needs.tired >= 3;
const RESTFUL = new Set(['table', 'barrel', 'door', 'hearth', 'home']);
// (getting into bed is no job either: QA NEEDS2-1)
const toBed = (p) => !!p.sleep || (p.task && p.task.how === 'sleep') || (p.order && p.order.how === 'sleep');
// someone's most urgent need now: the worst step first, then on a tie thirst, hunger, tiredness; null below Thirsty,
// Hungry and Tired (for the picture over their head: 2026-12-22, Oleg, "a priority system is needed for the icon above
// character head based on most urgent need")
export function urgentNeed(p) {
  let best = null;
  for (const k of ['thirst', 'hunger', 'tired']) if (p.needs[k] >= 2 && (!best || p.needs[k] > p.needs[best])) best = k;
  return best;
}
export const workPace = (p, id) => (veryTired(p) && !(id && (RESTFUL.has(id) || (id.startsWith('spot:') && toBed(p)))) ? 0.5 : 1);
export const tiredFar = () => A.snares + 2;
const walkBy = () => 1;
// (very hungry: the cold gets in twice as fast outside, and they carry half a pack, till they've eaten: 2026-12-22, Oleg,
// "build it for 1 both effects", his pick for Very hungry, as Very tired works at half speed)
const coldBy = (p) => (p && p.needs && p.needs.hunger >= 3 ? 2 : 1);
// (a snowstorm: everyone outside walks slower, against it)
const stormWalk = (w) => 1 - (1 - CFG.storm.walk) * w.storm.k;
// (towards the wolf while it's in sight: a wary creep, not the jog; not running from it, not indoors)
const creeping = (w, p, gap, o) => p.scared > 0 && !(o && o.flee) && !p.floor && !inside(p.x) && Math.sign(gap) === Math.sign(w.wolf.x - p.x);
// (only split firewood burns: raw logs are split at the chopping block first; 2026-12-05, Oleg)
export const fuelAvail = (w) => w.store.firewood;
// (the logs there are to split at the block: in the backpack and at home)
export const splitAvail = (w) => carried(w, 'logs') + w.store.logs;
// (what a lit fire can be fed with: firewood, or logs)
export const feedAvail = (w) => w.store.firewood + w.store.logs;
// (how many a feeding puts on: what fits under the cap, at most feedMax, at least one)
export const feedRoom = (w) => Math.max(1, Math.min(CFG.fire.feedMax, Math.floor(CFG.fire.cap - w.fire.fuel)));
// the firewood at home and in the backpack, and what could be split from the logs in the backpack (the block works from
// the backpack only: logs at home are for building)
const firewoodAll = (w) => w.store.firewood + carried(w, 'firewood');
const fuelPotential = (w) => firewoodAll(w) + carried(w, 'logs') * CFG.split.firewoodPerLog;
const coldNow = (w) => CFG.cold[phaseOf(w.t).name];
// the pot is busy melting snow or cooking stew
export const potBusy = (w) => w.pot.snow > 0 || w.pot.stewT >= 0;
// standing at the pot, stirring it, till the water or the stew is ready; any order takes them away and it waits
function tend(w, who, what) {
  if (w.pot.tender && w.pot.tender !== who) personOf(w, w.pot.tender).tend = null;
  w.pot.tender = who;
  personOf(w, who).tend = what;
}
// (cancel: they walked away from it: the snow not melted yet goes back to the store, and the hare and the water of a stew not
// ready yet; what's done stays: 2026-12-05, Oleg, "treat walking away from the cooking or boiling as cancel and return
// resources to inventory")
function untend(w, who, cancel = false) {
  const p = personOf(w, who);
  if (p.tend) p.tend = null;
  if (w.pot.tender !== who) return;
  w.pot.tender = null;
  if (cancel) emptyPot(w);
}
function emptyPot(w) {
  if (w.pot.snow > 0) {
    w.store.snow += w.pot.snow;
    w.pot.snow = 0;
  }
  w.pot.t = 0;
  w.pot.of = 0;
  if (w.pot.stewT >= 0) {
    w.store.meat += CFG.stew.meat;
    w.store.water += CFG.stew.water;
    w.pot.stewT = -1;
  }
  w.pot.stews = 0;
}
// a meal can be served: the stew as soon as it's ready and someone isn't well fed, or a can each for whoever's hungry,
// Luka downstairs (player test 2026-12-05d round 4: served only from dusk, the stew waited all day while Pip begged)
// (each eats and drinks for themselves since 2026-12-05: Oleg, "pip and ana should be able to drink and feed from the fire
// same as luka"; these are Luka's own)
const supperReady = (w) => (w.store.stew > 0 || w.store.cans > 0) && w.hero.needs.hunger >= CFG.meal.from && w.hero.floor === 0 && !w.hero.stairs;
// water to drink at the fire: a cup each for whoever's thirsty, from the water melted in the pot
const drinkReady = (w) => w.store.water > 0 && w.hero.needs.thirst >= CFG.meal.from && w.hero.floor === 0 && !w.hero.stairs;
// a bed: who's asleep in it; the nearest free one for someone (the attic's once the workshop room is dug out)
export const sleeperIn = (w, spot) => PEOPLE.find((who) => personOf(w, who).sleep === spot) || null;
export function freeBed(w, who) {
  const p = personOf(w, who), far = (s) => Math.abs(s.x - p.x) + (s.floor !== (p.floor || 0) ? 6 : 0);
  const beds = CFG.spots.filter((s) => w.spots[s.id] === 'bed' && !takenBy(w, `spot:${s.id}`, who) && (s.floor === 0 || (w.drift === 0 && w.stairsFixed))).sort((a, b) => far(a) - far(b));
  return beds.length ? beds[0].id : null;
}
// relieved of a need they showed in their bubble (a step of 2 or more): their wish granted
function relieved(w, who, need, was) {
  if (was < 2) return;
  emit(w, 'wish_granted', { who, what: need });
  cheer(w, who, CFG.cheer.sec, true);
  if (who === 'ana' && need === 'thirst') first(w, 'first_wish', { who, what: need });
}
// a meal at the fire, for whoever eats it: a stew portion (well fed), or a can when the portions are gone (a step less
// hungry); a person who's well fed already doesn't eat
// (stew, or a tin, as chosen at the table: a tin fills less but leaves its scrap, for the rifle: 2026-12-19, Oleg, "eat
// action lets you eat either stew or can"; the stew first when nothing was chosen)
function eat(w, who) {
  const p = personOf(w, who), n = p.needs, was = n.hunger, food = p.food;
  p.food = null;
  if (was < CFG.meal.from) return;
  let what;
  if (w.store.stew > 0 && !(food === 'can' && w.store.cans > 0)) {
    w.store.stew--;
    n.hunger = 0;
    what = 'stew';
  } else if (w.store.cans > 0) {
    w.store.cans--;
    n.hunger--;
    what = 'can';
    // (the empty tin, made into scrap metal at the workbench: 2026-12-20, Oleg, "scrap can be produced on the workbench from
    // cans"; it was scrap at once, 2026-12-08)
    w.store.empty = (w.store.empty || 0) + 1;
  } else return;
  relieved(w, who, 'hunger', was);
  w.meal.due = false;
  emit(w, 'meal', { what, who });
  first(w, 'first_meal', { what });
}
// a cup of the water melted in the pot, for whoever drinks it
function drink(w, who) {
  const n = personOf(w, who).needs, was = n.thirst;
  if (was < CFG.meal.from || !w.store.water) return;
  w.store.water--;
  n.thirst = 0;
  relieved(w, who, 'thirst', was);
  emit(w, 'drink', { who });
  first(w, 'first_drink');
}

// take n fuel units: from the woodbox's logs, then its firewood, then the logs in your arms
// (feeding a lit fire: the firewood first, then logs, a log burning as long as a piece of firewood (split, it makes two);
// lighting it takes firewood only: 2026-12-08, Oleg, "allow the fire to be fed with 1 log or 1 firewood if char has
// firewood its priority but started only with firewood as it is now")
function takeFuel(w, n, logsToo = false) {
  const wood = Math.min(n, w.store.firewood);
  w.store.firewood -= wood;
  const logs = logsToo ? Math.min(n - wood, w.store.logs) : 0;
  w.store.logs -= logs;
  return wood + logs;
}

// The near edge of the snow in the snowed-in room, on the line people walk along. (2026-12-02, Oleg: Luka shovelled from
// too far away.) The scene draws the drift as a dome 3 m out from its middle at full, shrinking to 35% as it is cleared;
// the walking line is 1.5 m in front of its middle, where the dome reaches 0.87 of that.
export const driftEdge = (w) => A.drift + 3 * (0.35 + 0.65 * w.drift) * 0.87;

// --- what each thing does when used: where it is, whether it can be used now, how long it takes, and the result --
const THINGS = {
  hearth: {
    x: () => A.hearth,
    // (want: the action chosen on the hearth's menu, 2026-12-05, Oleg: "on the fireplace show the what to build menu as
    // well - can either feed fire or melt snow or cook meal or eat food"; without one, the bot's pick in its order)
    // (who: cooking is Ana's; the rest anyone's)
    can: (w, want, who = 'hero') => {
      if (want) return hearthLack(w, want, who) ? null : want === 'feed' && !w.fire.lit ? 'light' : want;
      if (who !== 'hero') return null;
      if (!w.fire.lit) return fuelAvail(w) >= CFG.fire.lightFuel ? 'light' : null;
      // (a low fire first, so the glow's flame and the action match: player test 2026-12-05d, the pot came first)
      if (w.fire.fuel < CFG.fire.cap * CFG.fire.low && feedAvail(w) > 0) return 'feed';
      // (meals at the table and water at the barrel now: 2026-12-05, Oleg)
      // (no cooking for him, Ana's skill; making water only when chosen: it keeps him at the pot till it's done)
      if (w.fire.fuel < CFG.fire.cap - 0.5 && feedAvail(w) > 0) return 'feed';
      return null;
    },
    // (putting the snow or the hare in is instant: the stirring that follows has the one progress ring, Oleg 2026-12-05)
    sec: (w, how) => (how === 'light' ? CFG.fire.lightSec : how === 'feed' ? CFG.fire.feedSec : how === 'cook' || how === 'pot' ? 0 : 0.5),
    // (n: how much was chosen on the menu: snow to melt, pots of stew; auto: someone seeing to a need on their own)
    done: (w, how, who = 'hero', n = 0, auto = false) => {
      if (how === 'light') {
        w.fire.fuel = takeFuel(w, CFG.fire.lightFuel);
        w.fire.lit = true;
        emit(w, 'fire_lit');
        // (who lit the first one, for its story line: the fire is everyone's to light, QA STORY1-2, 2026-12-22)
        if (!w.done.hearth_lit) w.firstFireBy = who;
        first(w, 'hearth_lit');
      } else if (how === 'feed') {
        // (never over the cap: QA 2026-12-02 RULES-3)
        // (as many as chosen on its card, firewood first, then logs: 2026-12-08, the simplify pass, a baseline tester saw
        // his logs drop by 3 when the card said 1)
        // (on their own, firewood only: 2026-12-08)
        w.fire.fuel = Math.min(CFG.fire.cap, w.fire.fuel + takeFuel(w, n > 0 ? Math.min(n, feedRoom(w)) : feedRoom(w), !auto));
        emit(w, 'fed');
      } else if (how === 'cook') {
        // (snow left melting in a pot nobody stirs goes back into the store first: 2026-12-05, Oleg could not cook after
        // making water)
        if (w.pot.snow > 0 && w.pot.stewT < 0) {
          w.store.snow += w.pot.snow;
          w.pot.snow = 0;
          w.pot.t = 0;
          w.pot.of = 0;
        }
        // (a hare and a cup of water into the pot, the next of the pots chosen after it, or a stew left cooking taken up)
        if (w.pot.stewT < 0) {
          w.store.meat -= CFG.stew.meat;
          w.store.water -= CFG.stew.water;
          w.pot.stewT = 0;
          w.pot.stews = Math.max(1, Math.min(n || 1, CFG.pot.maxStews));
          emit(w, 'cook');
        }
        tend(w, who, 'cook');
      } else {
        // (the snow chosen, from the store into the pot, with what's melting in it already; stirred till it's all water)
        if (!w.pot.snow) {
          w.pot.t = 0;
          w.pot.of = 0;
        }
        const put = Math.min(w.store.snow, n || w.store.snow);
        w.pot.snow += put;
        w.pot.of += put;
        w.store.snow -= put;
        emit(w, 'pot_on');
        tend(w, who, 'pot');
      }
    },
  },
  // the water barrel by the fireplace: the water melted in the pot goes in it, and anyone drinks a cup from it (2026-12-05,
  // Oleg: separate places to drink and to eat, standing from the start)
  barrel: {
    x: () => A.barrel,
    reach: () => 0.9,
    can: (w, want, who = 'hero') => ((!want || want === 'drink') && !drinkLack(w, who) ? 'drink' : null),
    sec: () => CFG.meal.drinkSec,
    done: (w, how, who = 'hero') => drink(w, who),
  },
  // the table in the workshop room: meals are eaten there, a stew portion or a can (the food in store stands on it)
  table: {
    x: () => A.table + 0.4,
    reach: () => 0.5,
    can: (w, want, who = 'hero') => ((!want || want === 'serve') && !eatLack(w, who) ? 'serve' : null),
    sec: () => CFG.meal.eatSec,
    done: (w, how, who = 'hero') => eat(w, who),
  },
  window: {
    x: () => A.window,
    can: (w) => (!w.window && w.store.logs >= CFG.window.logs ? 'board' : null),
    sec: () => CFG.window.sec,
    done: (w) => {
      w.store.logs -= CFG.window.logs;
      w.window = true;
      w.windowAt = w.nights;
      emit(w, 'boarded');
      first(w, 'window_boarded');
    },
  },
  block: {
    x: () => A.block,
    // (outside, from the backpack: a log out, its firewood back in, one log a tap: 2026-12-05, Oleg)
    // (and the logs stored at home too, their firewood back into the store; as many as chosen on its card, a log at a time:
    // 2026-12-08, Oleg's simplify pass, the baseline testers never learned that logs at home had to be split, and split
    // one tap a log)
    // (the block's own button and card: the store's logs too; a walk there to split what he carries: the backpack's only)
    can: (w, want, who = 'hero') => (who === 'hero' && (want === 'split' ? splitAvail(w) : carried(w, 'logs')) > 0 ? 'split' : null),
    sec: () => CFG.split.secPerLog,
    repeat: true,
    done: (w) => {
      if (carried(w, 'logs') > 0) {
        packTake(w, 'logs', 1);
        packAdd(w, 'firewood', CFG.split.firewoodPerLog);
      } else {
        w.store.logs--;
        w.store.firewood += CFG.split.firewoodPerLog;
      }
      // (one fewer of those chosen: none left, he stops)
      const o = w.hero.order;
      if (o && o.use === 'block' && Number.isFinite(o.left)) o.left--;
      emit(w, 'split');
      first(w, 'first_split');
    },
  },
  workbench: {
    // (on the build spot the player chose for it, upstairs too: 2026-12-22, Oleg)
    x: (w) => benchX(w) + 1.5,
    floor: (w) => benchFloor(w),
    // (built, it makes the shotgun and shells, chosen on its menu: 2026-12-05, Oleg, "build at workbench")
    // (and scrap metal from the empty tins, one at a time till they're all done: 2026-12-20, Oleg)
    can: (w, want, who = 'hero') => {
      if (who !== 'hero') return null;
      // (built on a build spot now, chosen there: 2026-12-22)
      return w.workbench && ['rifle', 'scrap', 'lockpick', 'knife'].includes(want) && !benchLack(w, want) ? want : null;
    },
    sec: (w, how) => (how === 'rifle' ? CFG.rifle.sec : how === 'scrap' ? CFG.workbench.scrapSec : how === 'lockpick' || how === 'knife' ? CFG[how].sec : CFG.workbench.sec),
    repeat: true,
    // (the rifle: a day's work, taken up where it was left; its scrap goes in as he starts)
    from: (w, how) => (how === 'rifle' ? w.rifleFix.t / CFG.rifle.sec : 0),
    progress: (w, k, how) => {
      if (how !== 'rifle') return;
      if (!w.rifleFix.paid) {
        w.store.scrap -= CFG.rifle.scrap;
        w.rifleFix.paid = true;
        emit(w, 'rifle_start');
      }
      w.rifleFix.t = k * CFG.rifle.sec;
    },
    done: (w, how) => {
      if (how === 'lockpick' || how === 'knife') {
        const C = CFG[how];
        w.store.scrap -= C.scrap;
        w.store.logs -= C.logs || 0;
        w.hero[how] = true;
        emit(w, 'built', { what: how });
        first(w, `${how}_made`);
        return;
      }
      if (how === 'scrap') {
        w.store.empty--;
        w.store.scrap++;
        emit(w, 'scrap_made');
        first(w, 'first_scrap');
        return;
      }
      if (how === 'rifle') {
        w.rifleFix.t = CFG.rifle.sec;
        w.hero.rifle = false;
        w.hero.gun = true;
        emit(w, 'built', { what: 'rifle' });
        first(w, 'rifle_fixed');
        return;
      }
    },
  },
  // the door: shut it when a gust blew it open; otherwise it's the way out, or in (2026-12-05, Oleg: "make action on the
  // door to open it and get out"; before, only walking out onto the snow took him out)
  // the door: anyone opens it and shuts it, from either side, and only then: it swings away from whoever opens it, and
  // shut, nobody walks through it (2026-12-05, Oleg: "the door should not auto open when a character is near it - only on
  // interaction and should both sides depending from which side is interacted with, same for closing")
  door: {
    // (right up to it before the push or pull: from further off they pushed from afar while they slid over to it; shut, where
    // a shut door stops a walk; open away from them, in the doorway, to reach through for it; open towards them, back at its
    // free edge: 2026-12-05, Oleg)
    x: (w, who = 'hero') => A.door + doorSide(w, who) * doorGap(w, who),
    reach: () => 0.1,
    face: (w) => (w.hero.x < A.door ? 1 : -1),
    // (want: opening it on the way somewhere does nothing if someone opened it meanwhile)
    // (no button of its own any more: whoever walks into it opens it, and it shuts behind them once the doorway is clear:
    // 2026-12-08, Oleg's simplify pass after the baseline play test, where the open door was the top complaint)
    can: (w, want) => (want === 'opendoor' ? (w.door.open ? null : 'opendoor') : want === 'shut' ? (w.door.open ? 'shut' : null) : null),
    sec: () => CFG.door.shutSec,
    done: (w, how, who = 'hero') => {
      if (how === 'opendoor') {
        w.door.open = true;
        w.door.side = personOf(w, who).x < A.door ? 'out' : 'in';
        emit(w, 'door_open');
        return null;
      }
      w.door.open = false;
      emit(w, 'door_shut');
      first(w, 'first_door_shut');
      return null;
    },
  },
  snowPile: {
    x: () => A.snowPile,
    // (Pip's skill: he fills his pail; it goes into the store as he comes in: 2026-12-05, Oleg, "pip bring snow")
    // (into his backpack now, and full, he waits by the pile till he's sent home: 2026-12-20, Oleg, "i dont like he auto
    // returning to the house when he has gathered snow"; he took it home by himself since 2026-12-08)
    can: (w, want, who = 'hero') => (who === 'pip' && packRoom(w, 'snow', 'pip') >= 1 ? 'fetch' : null),
    sec: () => CFG.gather.snowSec,
    repeat: true,
    done: (w) => {
      packAdd(w, 'snow', 1, 'pip');
      emit(w, 'scoop', { who: 'pip' });
      if (packRoom(w, 'snow', 'pip') < 1) emit(w, 'packFull', { who: 'pip' });
      return null;
    },
  },
  pine: {
    x: () => A.pine,
    // (snow in your arms is dropped for the logs: 2026-12-02, Oleg got stuck holding snow the pot couldn't take, with the
    // pine and the crate refusing him. Snow costs nothing, the pile by the door never runs out.)
    // (into the backpack while there's room: four logs fill it)
    can: (w) => (w.wood > 0 && packRoom(w, 'logs') >= 1 ? 'chop' : null),
    sec: () => CFG.gather.logSec,
    repeat: true,
    done: (w) => {
      w.wood--;
      packAdd(w, 'logs', 1);
      emit(w, 'log');
    },
  },
  // (Luka or Pip, into their backpack: 2026-12-20, Oleg, "pip also can ... search for food in the create and the cabin")
  crate: {
    x: () => A.crate,
    can: (w, want, who = 'hero') => ((who === 'hero' || who === 'pip') && w.crate.shown && !w.crate.taken && packRoom(w, 'cans', who) >= 1 ? 'open' : null),
    sec: () => CFG.gather.crateSec,
    done: (w, how, who = 'hero') => {
      // (its cans, and scrap again: for the shotgun at the workbench, 2026-12-05; what doesn't fit in the backpack stays in
      // it for the next trip)
      const c = w.crate, cans = Math.min(c.cans, packRoom(w, 'cans', who));
      packAdd(w, 'cans', cans, who);
      c.cans -= cans;
      const scrap = Math.min(c.scrap, packRoom(w, 'scrap', who));
      packAdd(w, 'scrap', scrap, who);
      c.scrap -= scrap;
      c.taken = c.cans + c.scrap <= 0;
      emit(w, 'crate', { who });
      first(w, 'first_crate');
    },
  },
  // the stairs up to the attic: broken, mended once by Luka with a few logs and his hammer (2026-12-07, Oleg)
  stairs: {
    // (under the gap in the treads, not at the stairs' foot: 2026-12-12, Oleg, "character is building the staircase from
    // too far"; it was foot + 0.5, a metre and a half from the nearest missing tread)
    x: () => CFG.stairs.foot - 1.0,
    // (right there, not the usual 1.3 m short of it)
    reach: () => 0.3,
    face: () => -1,
    can: (w) => (!w.stairsFixed && w.store.logs >= CFG.stairs.repairLogs ? 'repair' : null),
    sec: () => CFG.stairs.repairSec,
    done: (w) => {
      w.store.logs -= CFG.stairs.repairLogs;
      w.stairsFixed = true;
      // (once: mended once and for all; it was emitted twice, and counted twice in the statistics: 2026-12-13)
      first(w, 'stairs_fixed');
    },
  },
  // the snares: set once with 2 logs (stakes), then each dusk they hold a hare or two (at most 2) to bring home
  // (they no longer break after the 4th time their hares are taken, to be repaired with a log: set once, they stay set:
  // 2026-12-08, the simplify pass)
  snares: {
    x: () => A.snares,
    // (the stakes: 2 logs, from his backpack, else the house's; the wire: 1 scrap metal, from the house: 2026-12-20, Oleg,
    // "make the snare require 1 scrap"; set by Luka, the hares taken by Luka or Pip: "pip also can bring rabits home")
    can: (w, want, who = 'hero') => {
      if (!w.snares.set) return who === 'hero' && !snaresLack(w) ? 'set' : null;
      return (who === 'hero' || who === 'pip') && w.snares.catch > 0 && packRoom(w, 'meat', who) >= 1 ? 'check' : null;
    },
    sec: (w, how) => (how === 'set' ? CFG.snares.setSec : CFG.snares.checkSec),
    done: (w, how, who = 'hero') => {
      if (how === 'set') {
        takeAny(w, 'logs', CFG.snares.logs);
        takeAny(w, 'scrap', CFG.snares.scrap);
        w.snares.set = true;
        first(w, 'snares_set');
        return;
      }
      const n = Math.min(w.snares.catch, packRoom(w, 'meat', who));
      w.snares.catch -= n;
      packAdd(w, 'meat', n, who);
      emit(w, 'catch', { n, from: 'snares', who });
      first(w, 'first_catch');
    },
  },
  // the wolf: Luka shoots at it from range with the shotgun; it isn't killed, it runs off to its next home further down
  // the valley and stays there, opening the way to explore (2026-12-06, Oleg); not while it's running off already
  wolf: {
    // (from as far as he shoots, but never from further in than the doorway: the wolf comes up to the house at night)
    // (in range already, outside: from where he stands, not backing off as it comes nearer: 2026-12-21, Oleg, "while firing
    // luka is sliding backwards when wolf is closing in")
    x: (w) => (!inside(w.hero.x) && w.hero.x > A.door && Math.abs(w.wolf.x - w.hero.x) <= CFG.gun.range ? w.hero.x
      : w.hero.x < w.wolf.x ? Math.max(A.door + 0.3, w.wolf.x - CFG.gun.range) : w.wolf.x + CFG.gun.range),
    reach: () => 0.5,
    face: (w) => Math.sign(w.wolf.x - w.hero.x) || 1,
    can: (w, want, who = 'hero') => (who === 'hero' && (!want || want === 'shoot') && w.hero.gun && w.hero.shells > 0 && !w.wolf.run && !w.wolf.gone && !roundHouse(w.wolf.x) ? 'shoot' : null),
    sec: () => CFG.gun.aimSec,
    done: (w) => {
      const wf = w.wolf, last = CFG.wolf.homes.length - 1;
      w.hero.shells--;
      first(w, 'first_wolf_seen');
      wf.pushed = Math.min(last, wf.pushed + 1);
      // (its round over for tonight, whomever it stalked forgotten)
      Object.assign(wf, { run: true, lope: false, spooked: true, hit: CFG.wolf.hitSec, turnAway: CFG.wolf.turnSec, howl: 0, alert: false, to: wolfHome(w), round: -1, mode: 'rest', target: null, rush: false, z: null, spared: [], turned: false, hound: false, standT: 0 });
      // (and it keeps away a night: shot after dark, the next night too, not only till the dawn: 2026-12-19, Oleg, "wolf
      // skips 1 night"; shot by day, it was away that night already)
      wf.offNights = phaseOf(w.t).name === 'night' ? 1 : 0;
      // (and for good now: it never comes back to the house, the snares or anyone: 2026-12-21, Oleg, "no need for the wolf
      // to return after he has been shot")
      wf.gone = true;
      // (no new deer comes with it gone: its kill lies there, the hide for Luka to skin: 2026-12-22, Oleg, "deer respawning
      // after wolf is driven off feels awkward - do not respawn the deer")
      emit(w, 'shot', { at: 'wolf' });
      emit(w, 'yelp');
      first(w, 'wolf_shot');
      if (wf.pushed === last) first(w, 'wolf_far');
    },
  },
  // the hunter's cabin: a broken hunting rifle and 2 bullets, searched once (2026-12-08, Oleg)
  // (and 2 tins of food: Luka takes all he finds, the tins as far as his backpack holds them; Pip only the tins, the rifle
  // left for his father: 2026-12-20, Oleg)
  cabin: {
    x: () => A.cabin,
    reach: () => 1.6,
    can: (w, want, who = 'hero') => {
      // (its tins only once it's open: Luka with the lockpick, or anyone after he's been in: 2026-12-22, Oleg, 3 tins there)
      const open = w.cabin.taken || (who === 'hero' && w.hero.lockpick);
      const tins = open && w.cabin.cans > 0 && packRoom(w, 'cans', who) >= 1;
      // (locked: the lockpick opens it, 2026-12-22, Oleg)
      if (who === 'hero') return (!w.cabin.taken && w.hero.lockpick) || tins ? 'search' : null;
      return who === 'pip' && tins ? 'search' : null;
    },
    sec: () => CFG.cabin.sec,
    done: (w, how, who = 'hero') => {
      const tins = Math.min(w.cabin.cans, packRoom(w, 'cans', who));
      packAdd(w, 'cans', tins, who);
      w.cabin.cans -= tins;
      if (who === 'hero' && !w.cabin.taken) {
        w.cabin.taken = true;
        if (!w.hero.gun) w.hero.rifle = true;
        w.hero.shells += CFG.cabin.bullets;
        // (the hunter's spare parts, into his backpack: 2026-12-22)
        packAdd(w, 'scrap', CFG.cabin.scrap || 0, who);
        first(w, 'cabin_found');
        // (and the wolf knows: it comes into sight, howls, watches him, then makes for the house: 2026-12-21, Oleg, "i was
        // able to get the rifle without the wolf seing me but that defeats the narrative of the game - i want to be able to
        // get the rifle but to encounter the wolf and then the wolf to come to the house")
        w.wolf.alarm = who;
        first(w, 'wolf_alarm');
      }
      emit(w, 'cabin', { who, tins });
    },
  },
  // a deer past the cabin: shot from range, its meat taken; a new one comes at dawn
  // the wolf's kill by its home: the meat it leaves is Luka's to take, if he can get to it, at night while it's off on its
  // round, or after a shot sent it off (2026-12-07, Oleg: "one deer, the wolf's"; no shooting the deer any more)
  // (and once the wolf is gone, wounded, Luka shoots a deer himself, from as far as he shoots: its meat and its hide, for
  // Ana's jacket: 2026-12-22, Oleg, "deer is not dropping jacket material"; it was the wolf's alone)
  deer: {
    x: (w) => (w.deer.alive ? (!inside(w.hero.x) && Math.abs(w.deer.x - w.hero.x) <= CFG.gun.range ? w.hero.x : w.deer.x - Math.sign(w.deer.x - w.hero.x || 1) * CFG.gun.range)
      : w.deer.x + (Math.sign(w.hero.x - w.deer.x) || -1) * 0.9),
    reach: (w) => (w.deer.alive ? 0.5 : CFG.reach),
    face: (w) => Math.sign(w.deer.x - w.hero.x) || 1,
    // (and its hide, for Ana's jacket: 2026-12-20, Oleg)
    can: (w, want, who = 'hero') => {
      if (who !== 'hero') return null;
      if (w.deer.alive) return (!want || want === 'shoot') && w.wolf.gone && armedHero(w) ? 'shoot' : null;
      // (skinned with the hunting knife, its meat and its hide: 2026-12-22, Oleg; it was 'take', the meat by hand)
      return (!want || want === 'skin' || want === 'take') && w.hero.knife && packRoom(w, 'meat') >= 1 && (w.deer.meat > 0 || (w.deer.hide || 0) > 0) ? 'skin' : null;
    },
    sec: (w, how) => (how === 'shoot' ? CFG.gun.aimSec : CFG.deer.takeSec),
    done: (w, how) => {
      if (how === 'shoot') {
        w.hero.shells--;
        Object.assign(w.deer, { alive: false, run: false, walking: false, alert: false, meat: CFG.deer.meat, hide: CFG.deer.hide, shot: true, downAt: w.played });
        emit(w, 'shot', { at: 'deer' });
        emit(w, 'deer_down');
        first(w, 'deer_shot');
        return;
      }
      const n = Math.min(w.deer.meat, packRoom(w, 'meat'));
      w.deer.meat -= n;
      packAdd(w, 'meat', n);
      if (n) emit(w, 'catch', { n, from: 'deer' });
      // (the wolf's kill only: his own deer was counted as the wolf's: QA STATS-1, 2026-12-22)
      if (n && !w.deer.shot) first(w, 'first_wolf_meat');
      const hide = Math.min(w.deer.hide || 0, packRoom(w, 'hide'));
      w.deer.hide = (w.deer.hide || 0) - hide;
      packAdd(w, 'hide', hide);
      if (hide) { emit(w, 'hide'); first(w, 'first_hide'); }
    },
  },
  // the road sign out of the valley, a screen past the deer's meadow: Luka sets off over the pass, warm in Ana's jacket; the
  // end of the first chapter (2026-12-22, Oleg: "for first crazy games iteration we will end with ... ending screen after
  // luka has the jacket and goes to a road sign ... and an action to travel - action visible without jacket but explain
  // its too cold to travel light wear"); without the jacket he refuses, saying so (refuses: 'coldTravel')
  sign: {
    x: () => A.sign - 1.2,
    reach: () => 0.6,
    face: () => 1,
    // (once: the end screen came again at every Travel: play test 2026-12-22, Gary, Leo)
    can: (w, want, who = 'hero') => (who === 'hero' && w.jacket.done && !w.done.travelled ? 'travel' : null),
    sec: () => 1.2,
    // (he says goodbye and walks off up the road, out of sight, before the end screen: it came up as he stood at the
    // sign: play test 2026-12-22, Gary, Leo)
    done: (w) => {
      emit(w, 'travel');
      first(w, 'travelled');
      return { x: A.maxX - 1 };
    },
  },
  // walking home to the woodbox; what you carry is stored as you come in through the door
  // (close up, so walking home to it means coming in through the door: from 1.3 m it was reached from the doorway)
  woodbox: { x: () => A.woodbox, reach: () => 0.4, can: () => null },
  ana: { x: (w) => w.ana.x + 0.9, can: () => null },
  pip: { x: (w) => w.pip.x, can: () => null },
};
// the build spots: one piece of furniture each, chosen on the spot's build card (hud.js) and built by Luka there
for (const s of CFG.spots) {
  THINGS[`spot:${s.id}`] = {
    x: () => s.x,
    floor: s.floor,
    // (a bed: anyone tired lies down in it, if nobody else is asleep there: 2026-12-05, Oleg)
    can: (w, want, who = 'hero') => {
      if (w.spots[s.id] === 'bed') {
        const in_ = sleeperIn(w, s.id);
        return want === 'sleep' && personOf(w, who).needs.tired >= 1 && (!in_ || in_ === who) ? 'sleep' : null;
      }
      // (her rocking chair, on whichever spot it's built: Ana sits and knits there; nothing made yet: 2026-12-05, Oleg,
      // "add the action to knit but produce nothing", clothes later)
      // (only while there's the jacket to work on: 2026-12-21, Oleg, "ana doesn need to knit when not producing anything")
      if (w.spots[s.id] === 'rocker') return want === 'knit' && who === 'ana' && w.ana.knit !== s.id && !jacketLack(w) ? 'knit' : null;
      // (what's chosen on its card, if it can still go there: the workbench first, then a bed, or the one rocking chair)
      if (who !== 'hero' || !w.plan || w.plan.spot !== s.id || !spotOpen(w, s.id) || !spotItems(w, s.id).includes(w.plan.item)) return null;
      const it = w.plan.item === 'workbench' ? CFG.workbench : CFG.furniture[w.plan.item];
      return w.store.logs >= it.logs && w.store.scrap >= (it.scrap || 0) ? 'build' : null;
    },
    sec: (w, how) => (how === 'sleep' ? CFG.sleep.lieSec : how === 'knit' ? 0.6 : w.plan && w.plan.item === 'workbench' ? CFG.workbench.sec : CFG.furniture.sec),
    // (Ana walks right up to her chair to sit in it)
    reach: (w, who = 'hero') => (who === 'ana' && w.spots[s.id] === 'rocker' ? 0.15 : CFG.reach),
    done: (w, how, who = 'hero') => {
      if (how === 'knit') {
        w.ana.knit = s.id;
        w.ana.x = s.x;
        emit(w, 'knit', { jacket: !jacketLack(w) });
        return;
      }
      if (how === 'sleep') {
        const p = personOf(w, who);
        // (someone lay down in it first, the two at once: another bed, or wait for it; it tipped a sleeping Pip out:
        // 2026-12-19, a tester)
        const in_ = sleeperIn(w, s.id);
        if (in_ && in_ !== who) {
          bedTaken(w, who, p);
          return;
        }
        p.sleep = s.id;
        p.sleepT = 0;
        emit(w, 'sleep', { who, spot: s.id });
        first(w, 'first_sleep');
        return;
      }
      const item = w.plan.item;
      if (item === 'workbench') {
        w.store.logs -= CFG.workbench.logs;
        w.store.scrap -= CFG.workbench.scrap;
        w.workbench = 1;
        w.spots[s.id] = 'workbench';
        w.plan = null;
        emit(w, 'built', { what: 'workbench', spot: s.id });
        first(w, 'workbench_built');
        return;
      }
      w.store.logs -= CFG.furniture[item].logs;
      w.spots[s.id] = item;
      w.plan = null;
      emit(w, 'built', { what: item, spot: s.id });
      first(w, 'first_furniture');
    },
  };
}
// what's missing for an action on the hearth's menu (null: it can be done now): 'skill' (someone else's), 'firewood',
// 'full' (the fire is), 'snow', 'meat', 'water', 'fire' (it's out), 'pot' (busy), 'food', 'nobody' (they don't need it)
export function hearthLack(w, how, who = 'hero') {
  const lit = w.fire.lit;
  if (how === 'feed') {
    if (!lit) return fuelAvail(w) >= CFG.fire.lightFuel ? null : 'firewood';
    return feedAvail(w) < 1 ? 'firewood' : w.fire.fuel > CFG.fire.cap - 0.5 ? 'full' : null;
  }
  // (each one's skills: cooking is Ana's)
  if (how === 'cook' && who !== 'ana') return 'skill';
  // (a pot left melting or cooking, with nobody at it, can be taken up again; one someone else stirs is busy)
  const other = w.pot.tender && w.pot.tender !== who;
  if (how === 'pot') {
    const resume = w.pot.snow > 0 && w.pot.stewT < 0;
    if (!resume && w.store.snow < 1) return 'snow';
    if (!lit) return 'fire';
    if ((!resume && potBusy(w)) || other) return 'pot';
    return null;
  }
  if (how === 'cook') {
    const resume = w.pot.stewT >= 0;
    if (!resume && w.store.meat < CFG.stew.meat) return 'meat';
    if (!resume && w.store.water < CFG.stew.water) return 'water';
    if (!lit) return 'fire';
    // (snow left in a pot nobody stirs is taken out for the stew; one someone stirs is busy)
    if (other || (!resume && w.pot.snow > 0 && w.pot.tender)) return 'pot';
    return null;
  }
  return 'nobody';
}
// what's missing to make something at the workbench (null: it can be made now): 'bench' (not built), 'have' (the shotgun,
// made already), 'gun' (shells need it first), or the store's 'logs', 'scrap', 'powder' short
export function benchLack(w, how) {
  if (!w.workbench) return 'bench';
  // (the hunting rifle: mended already, not found yet in the hunter's cabin, or short of scrap)
  if (how === 'rifle') return w.hero.gun ? 'have' : !w.hero.rifle ? 'rifle' : !w.rifleFix.paid && w.store.scrap < CFG.rifle.scrap ? 'scrap' : null;
  // (scrap metal: an empty tin to make it from)
  if (how === 'scrap') return (w.store.empty || 0) < 1 ? 'empty' : null;
  // (the lockpick, the hunting knife: made once, of scrap, the knife of a log too)
  if (how === 'lockpick' || how === 'knife') {
    const C = CFG[how];
    return w.hero[how] ? 'have' : w.store.scrap < C.scrap ? 'scrap' : w.store.logs < (C.logs || 0) ? 'logs' : null;
  }
  return 'nobody';
}
// what's missing to set the snares (null: they can be set): 'logs' (2, in the backpack or at home) or 'scrap' (1, for the
// wire), 'set' already
export const snaresLack = (w) => (w.snares.set ? 'set' : haveAny(w, 'logs') < CFG.snares.logs ? 'logs' : haveAny(w, 'scrap') < CFG.snares.scrap ? 'scrap' : null);
// what's missing to eat at the table, or drink at the barrel (null: they can): 'food' / 'water', or 'nobody' when they're
// well fed, or not thirsty (each eats and drinks for themselves)
export const eatLack = (w, who = 'hero') => (!(w.store.stew > 0 || w.store.cans > 0) ? 'food' : personOf(w, who).needs.hunger < CFG.meal.from ? 'nobody' : null);
export const drinkLack = (w, who = 'hero') => (w.store.water < 1 ? 'water' : personOf(w, who).needs.thirst < CFG.meal.from ? 'nobody' : null);
// choosing what to build on a spot (the build card), before walking there to build it
export function plan(w, spot, item) {
  const s = CFG.spots.find((p) => p.id === spot);
  if (s && spotItems(w, spot).includes(item)) w.plan = { spot, item };
}
// the workbench's build spot (an old winter's, or one set straight to 1, in the workshop corner), and where it stands
export const benchAt = (w) => (w.workbench ? CFG.spots.find((s) => w.spots[s.id] === 'workbench') || CFG.spots.find((s) => s.id === 'shop') : null);
export const benchX = (w) => (benchAt(w) || { x: A.workbench }).x;
export const benchFloor = (w) => (benchAt(w) || {}).floor || 0;
// Ana's rocking chair, anywhere: one only (2026-12-22, Oleg)
export const rockerBuilt = (w) => Object.values(w.spots).includes('rocker');
// what can be built on a spot: the workbench first, on any spot; then a bed, and Ana's rocking chair till there
// is one (2026-12-22, Oleg: one workbench, one rocking chair, the workbench where the player chooses)
export function spotItems(w, id) {
  const s = CFG.spots.find((p) => p.id === id);
  if (!s) return [];
  // (upstairs too, once the stairs are mended: 2026-12-22, Oleg, "i repaired the staircase before building workbench and
  // i can not build it on top level")
  if (!w.workbench) return ['workbench'];
  return (s.only || ['bed', 'rocker']).filter((it) => it !== 'rocker' || !rockerBuilt(w));
}
// a spot that can be built on now: open, with something that can go there
export const spotBuildable = (w, id) => spotOpen(w, id) && spotItems(w, id).length > 0;
// (the workbench's floor is where it was built: w needed for it)
export const thingFloor = (id, w) => {
  const f = THINGS[id] && THINGS[id].floor;
  return (typeof f === 'function' ? (w ? f(w) : 0) : f) || 0;
};
// a spot that can be used now: empty, and reachable (the attic's once the workshop room is dug out)
export const spotOpen = (w, id) => !w.spots[id] && !(w.workbench && benchAt(w).id === id) && (CFG.spots.find((s) => s.id === id).floor === 0 || (w.drift === 0 && w.stairsFixed));
export const thingX = (w, id, who = 'hero') => THINGS[id].x(w, who);
export const usable = (w, id) => !!(THINGS[id] && THINGS[id].can(w));
// what using a thing would do now ('light', 'chop', 'out' ...), or null (want: an action chosen on the hearth's menu)
export const howOf = (w, id, want, who = 'hero') => (THINGS[id] ? THINGS[id].can(w, want, who) : null);

// --- the player's taps ---------------------------------------------------------------------------------------------
// order(w, { use: id }) walks to a thing and uses it; order(w, { x }) walks to a spot; order(w, { dir: -1|0|1 }) walks
// while a key is held (0 stops)
// (freezing, they won't stay out, nor go out: a player's order that keeps them outside, or takes them out, they refuse,
// running home to the fire instead; walking towards home is fine: 2026-12-08, Oleg, "characters that are freezing can not be
// outside - they refuse to obey player commands and run back to the house")
export const freezingCold = (p) => p.warmth < CFG.auto.freezing;
// (and only while home can warm them: the fire lit, or firewood to light it; with neither, someone has to go out for wood)
export const homeWarms = (w) => w.fire.lit || fuelAvail(w) >= CFG.fire.lightFuel;
function refuses(w, who, o) {
  const p = personOf(w, who);
  if (o.auto || o.dir === 0) return false;
  // (not hungry or not thirsty: told to eat or drink, they say so instead: 2026-12-12, Oleg, "people should refuse eating
  // and drinking if not hungry or thursty")
  if (o.use === 'table' && eatLack(w, who) === 'nobody') return 'full';
  // (the cabin locked, no knife for the deer, too cold to travel without the jacket: said so: 2026-12-22, Oleg)
  if (who === 'hero' && o.use === 'cabin' && !w.cabin.taken && !w.hero.lockpick) return 'locked';
  if (who === 'hero' && o.use === 'deer' && !w.deer.alive && !w.hero.knife && (w.deer.meat > 0 || w.deer.hide > 0)) return 'noKnife';
  if (who === 'hero' && o.use === 'sign' && !w.jacket.done) return 'coldTravel';
  if (who === 'hero' && o.use === 'snares' && !w.snares.set && snaresLack(w)) return 'snaresShort';
  if ((who === 'hero' || who === 'pip') && o.use === 'snares' && w.snares.set && !(w.snares.catch > 0)) return 'snaresEmpty';
  if (o.use === 'barrel' && drinkLack(w, who) === 'nobody') return 'quenched';
  // (very tired: not past the snares, nor further out from there; back towards home is fine)
  if (veryTired(p) && !p.floor) {
    if (o.dir) { if (o.dir > 0 && p.x >= tiredFar() - 0.1) return 'tiredFar'; }
    else {
      const x = o.use && THINGS[o.use] ? THINGS[o.use].x(w, who) : o.x;
      if (Number.isFinite(x) && x > tiredFar() && x > p.x + 0.5) return 'tiredFar';
    }
  }
  // (the wolf at the house: nobody indoors opens the door or goes out; anything indoors they still do: 2026-12-08, Oleg;
  // but Luka with his rifle and a bullet, sent to shoot it)
  if (wolfKeepsIn(w, p) && !armedShot(w, who, o)) {
    if (o.use === 'door' && o.how === 'opendoor') return 'wolf';
    const x = o.use && THINGS[o.use] ? THINGS[o.use].x(w, who) : o.x;
    if (Number.isFinite(x) && !inside(x) && !o.dir) return 'wolf';
  }
  // (Travel with the jacket goes even freezing: he's leaving for good, and the end screen follows: 2026-12-22)
  if (!freezingCold(p) || p.floor || !homeWarms(w) || (who === 'hero' && o.use === 'sign' && w.jacket.done)) return false;
  if (o.dir) return !inside(p.x) && Math.sign(o.dir) !== Math.sign(A.hearth - p.x) && 'cold';
  const x = o.use && THINGS[o.use] ? THINGS[o.use].x(w, who) : o.x;
  return Number.isFinite(x) && !inside(x) && 'cold';
}
// the wolf at the house (near its door, or round it), not running off from a shot; and whether that keeps someone in
export const wolfAtHouse = (w) => !w.wolf.run && !w.wolf.gone && w.wolf.x < A.door + CFG.wolf.houseNear;
export const indoorsP = (p) => inside(p.x) || !!p.floor || !!p.stairs;
export const wolfKeepsIn = (w, p) => wolfAtHouse(w) && indoorsP(p);
// (the wolf at the house growling: crouched growling at it, or a growl or snarl just now; indoors they shake only then:
// 2026-12-08, Oleg, "people in the house to shiver only when wolf growls")
export const wolfGrowls = (w) => wolfAtHouse(w) && (w.wolf.mode === 'growl' || w.wolf.growlT > 0);
const armedShot = (w, who, o) => who === 'hero' && !!o && o.use === 'wolf' && w.hero.gun && w.hero.shells > 0;
export function order(w, o) {
  const h = w.hero;
  // (sent to shoot from afar: he walks out till he has it in his sights and stops there, for the player to take the shot,
  // and watch it: it went off by itself at the end of a long walk, unseen: play test 2026-12-22, Aisha, Leo, Sam)
  // (the deer: a shot if it's alive, skinning if it's down, fixed as it's ordered: a skin order fired a shot at a deer that
  // came by meanwhile: whole-chapter play test 2026-12-22, Maya)
  if (o && o.use === 'deer' && !o.how) o = { ...o, how: w.deer.alive ? 'shoot' : 'skin' };
  if (o && (o.use === 'wolf' || o.use === 'deer') && (!o.how || o.how === 'shoot') && !o.auto && w[o.use] && (o.use === 'deer' ? w.deer.alive : !w.wolf.gone)
    && Math.abs(w[o.use].x - h.x) > CFG.gun.range + 2) o = { ...o, approach: true };
  const why = refuses(w, 'hero', o);
  if (why) {
    emit(w, 'refuse', { who: 'hero', why });
    return;
  }
  playerTakes(h, o);
  // (any order gets him up out of bed, or away from the pot)
  if (h.sleep && !(o.dir === 0)) h.sleep = null;
  if (!(o.dir === 0)) untend(w, 'hero', true);
  if (o.dir !== undefined) {
    h.order = o.dir ? { dir: o.dir } : null;
    h.task = null;
    return;
  }
  if (o.use && THINGS[o.use]) {
    // (tapping again the thing he's already at keeps the job going: QA 2026-12-02 ROBUST-1, impatient taps restarted it)
    if (h.order && h.order.use === o.use && h.order.how === o.how && h.order.n === o.n) return;
    h.order = { use: o.use, ...(o.how ? { how: o.how } : {}), ...(o.approach ? { approach: true } : {}) };
    if (o.n) h.order.n = o.n;
    // (how many times over: the logs chosen on the block's card)
    if (Number.isFinite(o.left)) h.order.left = o.left;
    // (his own doing, a need at its worst: the fire fed with firewood only)
    if (o.auto) h.order.auto = true;
    // (freezing, at a run to the shut door too, not only on from it: 2026-12-08)
    if (o.rush) h.order.rush = true;
    h.task = null;
    return;
  }
  if (Number.isFinite(o.x)) {
    const floor = o.floor === 1 && w.stairsFixed ? 1 : 0;
    h.order = floor === 1 ? { x: Math.max(CFG.attic.minX, Math.min(CFG.attic.maxX, o.x)), floor } : { x: Math.max(A.minX, Math.min(A.maxX, o.x)) };
    if (o.rush) h.order.rush = true;
    h.task = null;
  }
}

// --- Ana and Pip, sent by the player (2026-12-05, Oleg): indoors only, upstairs too once the workshop room is dug out;
// they eat and drink at the fire and sleep in a bed, and do nothing else for now ---------------------------------------
function clampIn(w, x, floor = 0, maxX = A.door - 0.8) {
  if (floor === 1) return Math.max(CFG.attic.minX, Math.min(CFG.attic.maxX, x));
  return Math.max(w.drift > 0 ? driftEdge(w) + 0.5 : A.lodgeL + 0.6, Math.min(maxX, x));
}
// (anyone can go out: 2026-12-05, Oleg; through the door only when it's open)
// which side of the door someone is on (-1 in, 1 out), and how far from it they stand to use it
const doorSide = (w, who) => (personOf(w, who).x < A.door ? -1 : 1);
export const doorGap = (w, who) => (!w.door.open ? 0.5 : (w.door.side === 'in') === (doorSide(w, who) < 0) ? 2.0 : 0.15);
// standing at the shut door, on either side (where doorBounds stops them)
const byDoor = (w, p) => !w.door.open && !p.floor && Math.abs(Math.abs(p.x - A.door) - 0.45) < 0.06;
// the wolf: nobody comes nearer than just inside its scare, where it scares the unarmed back, and nobody gets past it (a
// tap after tap walked the test bot through it in the step before each scare); Luka with his shotgun too, who stands his
// ground there and shoots to drive it off (2026-12-06, Oleg)
export const wolfHome = (w) => CFG.wolf.homes[Math.min(w.wolf.pushed || 0, CFG.wolf.homes.length - 1)];
function wolfStop(w, who, x, nx) {
  const wf = w.wolf;
  // (not once it's gone: it kept Luka from the road sign by where it last stood, 2026-12-22)
  if (wf.gone || personOf(w, who).floor || inside(x) || roundHouse(wf.x)) return nx;
  const side = Math.sign(x - wf.x) || -1, limit = wf.x + side * (CFG.wolf.scare - 0.05);
  return side < 0 ? Math.min(nx, Math.max(x, limit)) : Math.max(nx, Math.min(x, limit));
}
function doorBounds(w, x, lo, hi) {
  if (w.door.open) return [lo, hi];
  return x < A.door ? [lo, Math.min(hi, A.door - 0.45)] : [Math.max(lo, A.door + 0.45), hi];
}
export function orderPerson(w, who, o) {
  // (what to eat, chosen at the table: stew or a tin)
  if (o && o.use === 'table' && personOf(w, who)) personOf(w, who).food = o.food || null;
  if (who === 'hero') return order(w, o);
  const p = w[who];
  if (!p) return;
  const why = refuses(w, who, o);
  if (why) {
    emit(w, 'refuse', { who, why });
    return;
  }
  playerTakes(p, o);
  if (!(o.dir === 0)) {
    p.sleep = null;
    p.knit = false;
    untend(w, who, true);
  }
  p.task = null;
  if (o.dir !== undefined) p.order = o.dir ? { dir: o.dir } : null;
  else if (o.use && THINGS[o.use]) p.order = o.how ? { use: o.use, how: o.how, ...(o.n ? { n: o.n } : {}), ...(o.rush ? { rush: true } : {}), ...(o.auto ? { auto: true } : {}) } : { use: o.use };
  else if (Number.isFinite(o.x)) {
    const floor = o.floor === 1 && w.drift === 0 && w.stairsFixed ? 1 : 0;
    p.order = { x: clampIn(w, o.x, floor, A.maxX), floor };
    if (o.rush) p.order.rush = true;
  }
  if (who === 'pip' && !o.auto) {
    p.ordered = true;
    p.mode = 'idle';
  }
}
// one step of Ana or Pip doing what they were sent to do: walking (by the stairs to the other floor), then the job there;
// true while they're busy with it
// very thirsty outside: now and then they stop for a handful of snow, thirst a step down, a chunk of warmth gone; true while
// they stand eating it (nothing else goes on meanwhile; their errand goes on after) (2026-12-22, Oleg)
function snowing(w, who, p, dt) {
  const C = CFG.snowEat;
  // (never indoors: a stop under way when they came in, or a winter loaded by the hearth, is dropped: QA NEEDS3-1)
  if (p.snowEat > 0 && (inside(p.x) || p.floor)) p.snowEat = 0;
  if (p.snowEat > 0) {
    p.snowEat = Math.max(0, p.snowEat - dt);
    p.walking = false;
    if (p.snowEat === 0) {
      p.needs.thirst = Math.min(p.needs.thirst, 2);
      p.warmth = Math.max(0, p.warmth - C.warmth);
      emit(w, 'snow_eaten', { who });
      first(w, 'first_snow_eaten');
      // (out for it by themselves: back in again, through the door as any order goes)
      if (p.snowSelf && (!p.order || p.order.auto)) orderPerson(w, who, { x: A.door - 2, floor: 0, auto: true });
      p.snowSelf = false;
    }
    return true;
  }
  const can = p.needs.thirst >= 3 && !inside(p.x) && !p.floor && !p.stairs && !p.sleep && !p.task && !(p.scared > 0) && !freezingCold(p);
  p.thirstOut = can ? (p.thirstOut || 0) + dt : 0;
  // (gone out for it themselves, there: at once)
  const self = p.auto === 'thirst' && !p.order;
  if (p.thirstOut < (self ? 0.4 : C.after)) return false;
  p.thirstOut = 0;
  p.snowEat = C.sec;
  p.snowSelf = self;
  p.walking = false;
  emit(w, 'snow_eat', { who });
  return true;
}
function stepHelper(w, who, speed, dt) {
  const p = w[who];
  p.walking = false;
  p.creep = false;
  if (snowing(w, who, p, dt)) return true;
  if (p.stairs) {
    const S = CFG.stairs;
    p.stairs.t = Math.min(1, p.stairs.t + dt / (S.sec * (CFG.walk.inside / speed)));
    const k = p.stairs.up ? p.stairs.t : 1 - p.stairs.t;
    p.x = S.foot + (S.top - S.foot) * k;
    p.dir = Math.sign(p.stairs.up ? S.top - S.foot : S.foot - S.top);
    p.walking = true;
    if (p.stairs.t >= 1) {
      p.floor = p.stairs.up ? 1 : 0;
      p.stairs = null;
    }
    return true;
  }
  // (startled at the sight of the wolf, as Luka is)
  if (p.startle > 0) {
    p.startle = Math.max(0, p.startle - dt);
    p.dir = Math.sign(w.wolf.x - p.x) || p.dir;
    return true;
  }
  if (cheering(w, p, dt)) return true;
  const o = p.order;
  if (!o) return false;
  const wantFloor = o.dir ? p.floor : o.use ? thingFloor(o.use, w) : o.floor || 0;
  const maxX = A.maxX;
  let target = clampIn(w, o.dir ? p.x + o.dir * 5 : o.use ? THINGS[o.use].x(w, who) : o.x, wantFloor, maxX), via = false;
  // (very tired, walked out by the keys: no further than the snares)
  if (o.dir > 0 && !o.auto && veryTired(p) && target > Math.max(p.x, tiredFar())) target = Math.max(p.x, tiredFar());
  if (wantFloor !== p.floor) {
    if (w.drift > 0 || !w.stairsFixed) {
      p.order = null;
      return false;
    }
    target = p.floor === 0 ? CFG.stairs.foot : CFG.stairs.top;
    via = true;
    if (Math.abs(target - p.x) < 0.08) {
      p.stairs = { t: 0, up: p.floor === 0 };
      p.task = null;
      return true;
    }
  }
  const gap = target - p.x;
  // (at a thing when within reach of it, or as close as the walls let them get)
  const reach = o.use && THINGS[o.use].reach ? THINGS[o.use].reach(w, who) : CFG.reach;
  const close = !via && (Math.abs(gap) < 0.08 || (o.use && Math.abs(THINGS[o.use].x(w, who) - p.x) <= reach));
  if (!close || o.dir) {
    // (frozen, at half speed; not through a shut door)
    // (running from the wolf: faster)
    // (outside: slower in a snowstorm; towards the wolf in sight, a creep)
    // (indoors at a walk only on their own; sent by the player, at a run: 2026-12-08, Oleg)
    const run = o.flee || o.rush, base = inside(p.x) && !run && !p.mine && CFG.walk.stroll[who] ? CFG.walk.stroll[who] : speed;
    const cr = creeping(w, p, gap, o), pace = base * numb(p) * (run ? CFG.wolf.fleeRun : 1) * (inside(p.x) ? 1 : stormWalk(w)) * (cr ? CFG.wolf.creep : 1);
    let nx = clampIn(w, p.x + Math.sign(gap) * Math.min(Math.abs(gap), pace * dt), p.floor, maxX);
    if (!p.floor) { const [lo, hi] = doorBounds(w, p.x, -Infinity, Infinity); nx = wolfStop(w, who, p.x, Math.max(lo, Math.min(hi, nx))); }
    if (Math.abs(nx - p.x) < 1e-6) {
      // (stopped by the shut door: they open it and go on)
      if (byDoor(w, p)) {
        if (wolfKeepsIn(w, p)) {
          emit(w, 'refuse', { who, why: 'wolf' });
          p.order = null;
          return true;
        }
        p.pend = o;
        p.order = { use: 'door', how: 'opendoor' };
        p.task = null;
        return true;
      }
      if (!o.dir) p.order = null;
      return true;
    }
    const was = inside(p.x);
    p.dir = Math.sign(gap) || p.dir;
    p.x = nx;
    p.walking = true;
    p.creep = cr;
    // (in through the door: what's in his backpack goes into the store)
    if (!was && inside(p.x) && p.pack && !packEmpty(w, who)) unpack(w, who);
    return true;
  }
  if (!o.use) {
    p.order = null;
    return true;
  }
  // (what they can use: the fire, the beds, Ana's chair, the door to shut it, and Pip the snow pile; anything else they
  // only walk to)
  // (someone else at it: their turn waits by it; a bed taken: another, or none)
  if (takenBy(w, o.use, who, o.how)) {
    p.task = null;
    if (o.use.startsWith('spot:')) bedTaken(w, who, p);
    return true;
  }
  // (Pip out to the snares for the hares, and to the crate and the cabin for food too: 2026-12-20, Oleg)
  const mayUse = ['hearth', 'barrel', 'table', 'snowPile', 'door'].includes(o.use) || o.use.startsWith('spot:') || (who === 'pip' && ['snares', 'crate', 'cabin'].includes(o.use));
  const thing = THINGS[o.use], how = mayUse ? thing.can(w, o.how, who) : null;
  if (!how) {
    p.order = p.pend || null;
    p.pend = null;
    p.task = null;
    return true;
  }
  p.dir = Math.sign(thing.x(w, who) - p.x) || p.dir;
  if (!p.task || p.task.how !== how) p.task = { id: o.use, how, t: 0, sec: thing.sec(w, how) };
  p.task.t += dt * workPace(p, o.use);
  if (p.task.t >= p.task.sec) {
    const then = thing.done(w, how, who, o.n || 0, !!o.auto);
    p.task = null;
    if (then && then.use) p.order = { ...then };
    else if (then && Number.isFinite(then.x)) p.order = { x: then.x, floor: 0 };
    else if (p.pend) {
      p.order = p.pend;
      p.pend = null;
    } else if (!(thing.repeat && thing.can(w, o.how, who))) p.order = null;
  }
  return true;
}

// --- seeing to themselves, at the top of a status (2026-12-05, Oleg: "allow the characters to autoperform some actions
// when on the maximum level of the corresponding status") ---------------------------------------------------------------
// freezing: home through the door (opening it), the door shut behind once everyone's in, the fire lit or fed, and by it
// till warm again; very thirsty: a cup at the barrel; very hungry: a meal at the table (Ana cooks if there's no food but a
// hare and water); very tired: a free bed. The most pressing first; what they were doing is dropped (a pot they stirred,
// cancelled). Sent elsewhere by the player, they leave that need be till it drops and climbs back.
const AUTO = ['cold', 'thirst', 'hunger', 'tired'];
// (where each one stands to warm up at the fire)
const FIRE_SPOT = { hero: 1.4, ana: -1.2, pip: 2.4 };
const topOf = (need) => (need === 'thirst' ? CFG.auto.thirst : 3);
const atTop = (p, need) => (need === 'cold' ? p.warmth < CFG.auto.freezing : p.needs[need] >= topOf(need));
const eased = (p, need) => (need === 'cold' ? p.warmth >= CFG.auto.warm : p.needs[need] < topOf(need));
// (a need at its worst step: freezing, very hungry, very thirsty, very tired; seen to wherever they are, at once. Below it
// (only Thirsty now: a cup at the barrel) only in the house, and only once the player has left them be a while: 2026-12-22,
// Oleg, "luka started running back to the house when his status was hungry,tired - looks too interrupting from UX
// perspective. can you restrict the auto actions on not severe statuses to be limited to in-house only and when char has
// been idle(not commanded from the player for 10s)")
const severe = (p, need) => need === 'cold' || p.needs[need] >= 3;
const mayTend = (p, need) => severe(p, need) || (inside(p.x) && (p.sinceCmd ?? Infinity) >= CFG.auto.mildIdle);
// (the player's order: they stop seeing to it by themselves, till it eases)
function playerTakes(p, o) {
  // (when the player last sent them anywhere: a milder need waits for a quiet while after it)
  if (!o.auto) p.sinceCmd = 0;
  if (!(o.dir === 0)) p.pend = null;
  // (the player's errand: no need at its worst cuts in on it but the cold: 2026-12-08, Oleg, "even critical status
  // activities should not interrupt player commands with freezing activity being the exception")
  if (!(o.dir === 0)) p.mine = !o.auto;
  if (o.auto || o.dir === 0) return;
  // (a tap of the player's ends a cheer: they go at once)
  p.cheer = 0;
  // (every need at its top as the player sends them: theirs to decide now)
  const off = p.autoOff || (p.autoOff = {});
  for (const n of AUTO) if (atTop(p, n)) off[n] = true;
  p.auto = null;
  p.byAuto = false;
}
// the next step for a need: an order, null (nothing to do but stay at it: asleep, by the fire, at the pot), or undefined
// (nothing they can do about it: no food, no water, no bed)
// (lighting or feeding the fire; anyone else going to, or at, the thing for that)
const fireJob = (t) => !!t && t.id === 'hearth' && (t.how === 'light' || t.how === 'feed');
function othersOn(w, who, use, how) {
  return PEOPLE.some((o) => {
    if (o === who) return false;
    const q = personOf(w, o);
    if (q.order && q.order.use === use && (!how || q.order.how === how)) return true;
    return use === 'hearth' && how === 'feed' ? fireJob(q.task) : !!q.task && q.task.id === use;
  });
}
function autoPlan(w, who, need) {
  const p = personOf(w, who);
  if (need === 'cold') {
    // (opening it to come in, shutting it once all are in: each one only that, so a second one at the door doesn't open
    // again what the first just shut: 2026-12-07)
    // (and one of them only to shut the door, one only to light or feed the fire; the rest straight to its warmth:
    // 2026-12-07, Oleg, all of them went for the fire)
    // (outside: running home: 2026-12-08, Oleg; the door opens as they reach it and shuts behind them by itself: the
    // simplify pass)
    if (!inside(p.x)) return { x: A.hearth + FIRE_SPOT[who], floor: 0, rush: true };
    const fireTaken = othersOn(w, who, 'hearth', 'feed');
    if (!fireTaken && !w.fire.lit && fuelAvail(w) >= CFG.fire.lightFuel) return { use: 'hearth', how: 'feed' };
    // (with firewood only: logs go on the fire only when the player chooses, so the logs saved for building stay: 2026-12-08,
    // Oleg, after the rerun play test, where the saved logs went into the fire "on their own")
    if (!fireTaken && w.fire.lit && w.fire.fuel < CFG.fire.cap * CFG.fire.low && fuelAvail(w) > 0) return { use: 'hearth', how: 'feed' };
    // (each their own spot by it, not all on one: 2026-12-08, Oleg, "prevent the characters ending up stacked together")
    const spot = A.hearth + FIRE_SPOT[who];
    return p.floor || Math.abs(p.x - spot) > 0.8 ? { x: spot, floor: 0 } : null;
  }
  // (very thirsty and no water: melt some snow, if there's snow, the fire's lit and the pot is free; anyone makes water)
  // (Thirsty: only a drink from the barrel, if there's water in it; melting snow for it only once Very thirsty: 2026-12-21,
  // Oleg, "characters seem to be auto performing actions when not on critical status", his pick B: Pip at Thirsty melted
  // snow and then drank)
  if (need === 'thirst') {
    if (!drinkLack(w, who)) return { use: 'barrel' };
    if (p.needs.thirst < 3) return undefined;
    if (p.tend === 'pot') return null;
    if (!hearthLack(w, 'pot', who)) return { use: 'hearth', how: 'pot', n: Math.min(w.store.snow, CFG.auto.waterSnow) };
    // (nothing to drink in the house: out of the door for a handful of snow, then back in; not freezing, not with the wolf at
    // the house: 2026-12-22, Oleg, "make the character go outside to eat snow if they are very thirsty")
    // (snow in the house: that, melted, once the fire and the pot are free; out only with none)
    if (w.store.snow > 0 || freezingCold(p) || wolfAtHouse(w)) return undefined;
    // (each their own spot by the door, not all on one)
    const spot = A.door + CFG.snowEat.out + { hero: 0, ana: 1.3, pip: 2.6 }[who];
    if (!inside(p.x) && !p.floor && Math.abs(p.x - spot) < 1.5) return null;
    return { x: spot, floor: 0, snow: true };
  }
  if (need === 'hunger') {
    if (!eatLack(w, who)) return { use: 'table' };
    if (who === 'ana' && p.tend === 'cook') return null;
    if (who === 'ana' && eatLack(w, who) === 'food' && !hearthLack(w, 'cook', 'ana')) return { use: 'hearth', how: 'cook', n: 1 };
    return undefined;
  }
  if (p.sleep) return null;
  const bed = freeBed(w, who);
  return bed ? { use: `spot:${bed}`, how: 'sleep' } : undefined;
}
const doing = (p, o) => (p.order && (o.use ? p.order.use === o.use && p.order.how === o.how : Math.abs((p.order.x ?? -99) - o.x) < 0.5))
  || (p.task && o.use && p.task.id === o.use && (!o.how || p.task.how === o.how || o.how === 'feed'));
function autoStep(w, who, dt = 0) {
  const p = personOf(w, who), off = p.autoOff || (p.autoOff = {});
  // (setting off over the pass: Travel, and his walk up the road after it till the end screen, aren't turned back by the
  // cold; a play tester's Luka froze at the sign and ran home under the end screen that said he had set off: 2026-12-22)
  if (who === 'hero' && ((p.task && p.task.id === 'sign') || (w.done.travelled && !w.endSeen))) return;
  // (counted from when the player's errand is done: walking home on it, or at it, is not being left be)
  p.sinceCmd = p.mine && (p.order || p.task || p.tend || p.knit || p.sleep) ? 0 : (p.sinceCmd ?? Infinity) + dt;
  for (const n of AUTO) if (off[n] && !atTop(p, n)) delete off[n];
  // (a need the player overrode: theirs again once they're done with the player's errand and stand idle a moment; it
  // stayed off till the need eased, so the frozen never lit a fire again, and stood there: 2026-12-07, Oleg)
  const idle = !p.order && !p.task && !p.tend && !p.stairs && !p.sleep && !p.knit && !(p.startle > 0);
  p.idleT = idle ? (p.idleT || 0) + dt : 0;
  if (p.idleT >= CFG.auto.resumeSec) for (const n of Object.keys(off)) delete off[n];
  if (p.auto && eased(p, p.auto)) p.auto = null;
  const need = AUTO.find((n) => !off[n] && (atTop(p, n) || p.auto === n) && mayTend(p, n) && autoPlan(w, who, n) !== undefined);
  if (!need) {
    p.auto = null;
    return;
  }
  if (p.auto !== need) {
    p.auto = need;
    p.byAuto = false;
  }
  if (p.stairs) return;
  const plan = autoPlan(w, who, need);
  if (!plan) return;
  // (already at it: theirs, or the same thing the player sent them to)
  if (doing(p, plan)) {
    p.byAuto = true;
    return;
  }
  // (a step of their own under way: let it finish)
  if (p.byAuto && (p.order || p.task || p.tend)) return;
  // (the player's errand under way: it goes first, unless they're freezing)
  if (need !== 'cold' && p.mine && (p.order || p.task || p.tend || p.knit)) return;
  // (a need at its worst: at a run, but to bed: 2026-12-08, Oleg; a milder one at a walk)
  orderPerson(w, who, { ...plan, auto: true, ...(need !== 'tired' && severe(p, need) ? { rush: true } : {}) });
  p.byAuto = true;
}

// standing on top of each other: the one with nothing to do steps aside, Pip first, then Ana, then Luka (2026-12-08, Oleg,
// "prevent the characters ending up stacked together"); not while busy, asleep, on the stairs or running from the wolf
const ROOM = 0.75;
function makeRoom(w) {
  const free = (p) => !p.order && !p.task && !p.tend && !p.sleep && !p.stairs && !p.knit && !(p.scared > 0) && !(p.startle > 0) && !p.walking && !(p.snowEat > 0);
  for (const who of ['pip', 'ana', 'hero']) {
    const p = personOf(w, who);
    if (!free(p)) continue;
    const near = PEOPLE.find((o) => o !== who && !personOf(w, o).sleep && !personOf(w, o).stairs && (personOf(w, o).floor || 0) === (p.floor || 0)
      && inside(personOf(w, o).x) === inside(p.x) && Math.abs(personOf(w, o).x - p.x) < ROOM);
    if (!near) continue;
    const o = personOf(w, near);
    // (the other already on its way off: it makes the room; two at one pace no longer step off together side by side, and
    // whoever the player put there stays, the other steps aside: 2026-12-08)
    if (o.order || o.walking) continue;
    if (p.mine && !o.mine) continue;
    const side = Math.sign(p.x - o.x) || (who === 'pip' ? 1 : -1);
    const fits = (x) => (inside(p.x) ? clampIn(w, x, p.floor || 0) : x);
    let x = fits(o.x + side * (ROOM + 0.45));
    if (Math.abs(x - o.x) < ROOM) x = fits(o.x - side * (ROOM + 0.45));
    if (Math.abs(x - o.x) < ROOM) continue;
    if (who === 'pip' && !p.ordered) {
      p.to = x;
      p.clock = Math.max(p.clock, 4);
    } else orderPerson(w, who, { x, floor: p.floor || 0, auto: true });
  }
}
// What each one goes to see to, with nothing to do at home (2026-12-13, Oleg: "character self moving patterns look too much
// scripted - luka is moving on his own while ana and pip are moving together. can we reconstruct the character behavior
// to look more AI like moving to objects that need building or need to be worked on and commenting relatively"; it was a
// walk to a spot drawn by dice, and Pip followed Ana about whenever the house was cold).
// Each idle one weighs everything in the house by what needs doing (the fire low or out, the firewood or the water short,
// nothing to eat, the stairs broken, the window open, a free corner for a bed, the rifle waiting for its scrap) and by
// their own skills (Luka builds and fetches wood, Ana cooks, Pip brings snow; cold, everyone wants the fire), less for
// what they looked at lately, never what another is going to; sets off at their own time, not two at once, and says what
// they make of it on arriving (the 'noticed' event: hud.js). With nothing wanting them: the fire, the window, the door.
const idleRnd = (w) => ((w.idleSeed = (w.idleSeed * 16807) % 2147483647) - 1) / 2147483646;
export const ATTEND = [
  { id: 'hearth', x: (w, who) => A.hearth + FIRE_SPOT[who],
    want: (w, who) => (chilled(w, who) ? 3.2 : !w.fire.lit ? 3 : w.fire.fuel < CFG.fire.cap * 0.35 ? 2 : who === 'ana' ? 0.7 : 0.45) },
  { id: 'woodbox', x: () => A.woodbox - 1.0, want: (w, who) => (fuelAvail(w) < 3 ? (who === 'hero' ? 2.6 : 1.1) : 0.15) },
  { id: 'barrel', x: () => A.barrel + 0.9,
    want: (w, who) => (w.store.water < 1 ? (who === 'pip' ? 3 : 1.4) : w.store.water < 3 ? (who === 'pip' ? 1.6 : 0.6) : 0.15) },
  { id: 'table', x: () => A.table + 1.2, want: (w, who) => (!(w.store.stew > 0 || w.store.cans > 0) ? (who === 'ana' ? 2.2 : 0.8) : 0.3) },
  { id: 'stairs', x: () => CFG.stairs.foot + 0.8, want: (w, who) => (!w.stairsFixed ? (who === 'hero' ? 2.2 : 0.5) : 0.15) },
  { id: 'window', x: () => A.window - 0.9, want: (w, who) => (!w.window ? (who === 'hero' ? 2.2 : 0.9) : who === 'pip' ? 0.9 : 0.35) },
  // (not one upstairs: these walks are downstairs)
  { id: 'workbench', x: (w) => benchX(w) + 1.6, want: (w, who) => (benchFloor(w) ? 0 : who !== 'hero' ? 0.1 : !w.workbench ? 2.4 : w.hero.rifle ? 1.8 : 0.4) },
  // (a free corner downstairs, once there's a workbench: a bed while there are fewer beds than people)
  { id: 'spot:corner', x: () => CFG.spots.find((t) => t.id === 'corner').x - 0.6,
    want: (w, who) => (!w.workbench || w.spots.corner ? 0 : who === 'hero' ? (bedsFor(w) < PEOPLE.length ? 1.7 : 0.6) : 0.3) },
  { id: 'door', x: () => A.door - 1.3, want: (w, who) => (who === 'pip' ? 0.5 : 0.25) },
];
const bedsFor = (w) => Object.values(w.spots).filter((x) => x === 'bed').length;
// (Ana's rocking chair, wherever it's built and she can get to it)
export const rockerSpot = (w) => CFG.spots.find((s) => w.spots[s.id] === 'rocker' && (s.floor === 0 || (w.drift === 0 && w.stairsFixed))) || null;
// what's missing for Ana's jacket (null: she can work on it): 'done', 'rocker' (no chair to work in), 'hide' (none, and
// none gone into it yet)
export const jacketLack = (w) => (w.jacket.done ? 'done' : !rockerSpot(w) ? 'rocker' : !w.jacket.paid && (w.store.hide || 0) < CFG.jacket.hides ? 'hide' : null);
// Ana back to her work on the jacket by herself, with nothing else to do a moment (2026-12-20, Oleg, "ana can resume
// knitting either on her own when has nothing else todo on when player commands her")
const KNIT_IDLE = 3;
function backToKnitting(w, dt) {
  const p = w.ana, s = rockerSpot(w);
  const idle = !p.order && !p.task && !p.tend && !p.sleep && !p.knit && !p.stairs && !(p.cheer > 0) && !(p.scared > 0) && !(p.startle > 0) && !p.auto && indoorsP(p);
  // (only once the player has had her start it, the hide in it: 2026-12-22, Oleg, "luka and ana to start auto mending rifle
  // and sewing actions only after the player has chosen to start creating those items")
  p.knitIdle = idle && s && !jacketLack(w) && w.jacket.paid ? (p.knitIdle || 0) + dt : 0;
  if (p.knitIdle < KNIT_IDLE || takenBy(w, `spot:${s.id}`, 'ana', 'knit')) return false;
  p.knitIdle = 0;
  orderPerson(w, 'ana', { use: `spot:${s.id}`, how: 'knit', auto: true });
  return true;
}
// someone free at home feeds a low fire with firewood (never logs: Oleg, 2026-12-08), one at a time: it went out with
// firewood in the store and nobody near it, right at the rocking chair's moment (play test 2026-12-22, Aisha)
function feedLowFire(w, who) {
  const p = personOf(w, who);
  const free = !p.order && !p.task && !p.tend && !p.sleep && !p.knit && !p.stairs && !p.floor && inside(p.x) && !(p.cheer > 0) && !(p.scared > 0) && !p.auto;
  if (!free || !w.fire.lit || w.fire.fuel >= CFG.fire.cap * 0.3 || (w.store.firewood || 0) < 1) return false;
  if (othersOn(w, who, 'hearth', 'feed')) return false;
  orderPerson(w, who, { use: 'hearth', how: 'feed', n: Math.min(w.store.firewood, 2), auto: true });
  return true;
}
// Luka back to mending the rifle by himself, near the workbench with nothing else to do (2026-12-20, Oleg)
function backToRifle(w, dt) {
  const h = w.hero;
  const near = (h.floor || 0) === benchFloor(w) && !h.stairs && inside(h.x) && Math.abs(h.x - THINGS.workbench.x(w)) <= CFG.rifle.near;
  const idle = !h.order && !h.task && !h.tend && !h.sleep && !h.stairs && !(h.cheer > 0) && !(h.scared > 0) && !(h.startle > 0) && !h.auto;
  // (only once the player has had him start it, the scrap in it: 2026-12-22, Oleg)
  h.mendIdle = idle && near && !benchLack(w, 'rifle') && w.rifleFix.paid ? (h.mendIdle || 0) + dt : 0;
  if (h.mendIdle < KNIT_IDLE) return false;
  h.mendIdle = 0;
  orderPerson(w, 'hero', { use: 'workbench', how: 'rifle', auto: true });
  return true;
}
function attend(w, who, dt) {
  if (who === 'ana' && backToKnitting(w, dt)) return;
  if (who === 'hero' && backToRifle(w, dt)) return;
  if (feedLowFire(w, who)) return;
  const p = personOf(w, who), a = p.attend || (p.attend = { id: null, at: null, seen: true, recent: [] });
  // (there: what they make of it)
  if (a.id && !a.seen && !p.order && Math.abs(p.x - a.at) < 0.5) {
    a.seen = true;
    emit(w, 'noticed', { who, id: a.id });
  }
  const idle = !p.order && !p.task && !p.tend && !p.sleep && !p.knit && !p.stairs && !p.floor && inside(p.x) && !(p.cheer > 0) && !(p.scared > 0) && !p.auto;
  if (!idle) {
    // (sent somewhere else, or busy: not going to look at it any more)
    if (p.order && Math.abs((p.order.x ?? NaN) - a.at) > 0.01) a.id = null;
    p.wanderT = Math.max(Number.isFinite(p.wanderT) ? p.wanderT : 0, 4);
    return;
  }
  p.wanderT = (Number.isFinite(p.wanderT) ? p.wanderT : 4) - dt;
  if (p.wanderT > 0) return;
  // (not two setting off at once)
  if (w.t - (w.attendAt ?? -99) < 2.5) {
    p.wanderT = 1 + idleRnd(w) * 2;
    return;
  }
  // (another going to it, wanting it as much or more: theirs; wanting it less, it's still this one's, the stairs for
  // Luka even if Ana is looking at them)
  const going = PEOPLE.filter((o) => o !== who).map((o) => [o, personOf(w, o).attend]).filter(([, oa]) => oa && oa.id);
  let best = null, top = 0;
  for (const t of ATTEND) {
    const mine = t.want(w, who);
    if (going.some(([o, oa]) => oa.id === t.id && t.want(w, o) >= mine)) continue;
    const x = t.x(w, who);
    let s = mine;
    if (a.recent.includes(t.id)) s *= 0.25;
    if (Math.abs(x - p.x) < 1.2) s *= 0.3;
    s *= 0.75 + 0.5 * idleRnd(w);
    if (s > top) { top = s; best = { id: t.id, x }; }
  }
  const [lo, hi] = CFG.idleWalk;
  p.wanderT = lo + idleRnd(w) * (hi - lo);
  if (!best) return;
  Object.assign(a, { id: best.id, at: best.x, seen: false, recent: [best.id, ...a.recent].slice(0, 3) });
  w.attendAt = w.t;
  orderPerson(w, who, { x: best.x, floor: 0, auto: true });
}

// --- the bot's plan -----------------------------------------------------------------------------------------------
// (Not shown to players since 2026-12-05: Oleg, "remove the hint system ... totally useless". It was the glowing goal;
// it stays as the plan the test bot (sim/bot.js) and the QA tools follow.)
// What matters most now, in the Roblox build's order (games/LongWinter/src/server/Guide.luau): what you carry goes home;
// the fire (light it, feed it, split logs for it, fetch wood for it); food (cook a hare; hungry with nothing coming:
// the snares); then shelter, Ana's wish, firewood split, the snares set on the first day, wood, the crate, the drift
// and the workbench (2026-12-05, Oleg: "hints are misleading they are not pointing me to the most important thing").
// It never sends him on a trip outside he can't make there and back while still warm, and brings him home when he's
// outside with nothing left to do there (QA 2026-12-05b RULES-2/3). Each goal comes with why: fire, food (hungry),
// snares (for the snares), home, cold, shelter, wish, wood, find, build (the overlay shows some by the glow).
function guide(w) {
  const h = w.hero, [g, why] = pickGoal(w);
  // (home is through the door: what he carries is stored as he walks in; the wood box, further in, drew the edge arrow
  // while the door was on screen: player test 2026-12-05d)
  // (home: in past the door, to the woodbox; the bot opens the door on the way: sim/bot.js)
  const home = { id: 'woodbox', why: 'home' };
  if (g && g !== 'woodbox' && !inside(THINGS[g].x(w))) return tripWarm(w, g) ? { id: g, why } : inside(h.x) ? { id: null } : home;
  if (!g && !inside(h.x)) return home;
  return { id: g || null, why };
}
export const goal = (w) => guide(w).id;
export const goalWhy = (w) => guide(w).why || null;
// warm enough to walk to a thing outside, do the job and walk back in, with a margin
function tripWarm(w, id) {
  const h = w.hero, x = THINGS[id].x(w);
  const sec = (Math.abs(x - h.x) + Math.abs(x - A.door)) / (CFG.walk.outside * walkBy(w)) + 8;
  return h.warmth >= sec * (CFG.warmth.outsideDrain / (CFG.needs.ease * CFG.needs.slow)) * coldNow(w) * coldBy(h) * 1.25;
}
// the snares' next step: set them (2 logs: out for logs first), or bring the catch home
function snaresGoal(w) {
  // (the wire first: an empty tin made into scrap at the workbench, a tin eaten for it: 2026-12-20)
  if (!w.snares.set && haveAny(w, 'scrap') < CFG.snares.scrap) {
    if (w.workbench && (w.store.empty || 0) >= 1) return 'workbench';
    if (w.store.cans > 0 && !eatLack(w, 'hero')) return 'table';
    return null;
  }
  if (!w.snares.set) return haveAny(w, 'logs') >= CFG.snares.logs ? 'snares' : w.wood > 0 ? 'pine' : null;
  if (w.snares.catch > 0) return 'snares';
  return null;
}
// what the load in his arms is for, by what it is: logs for the snares, the window, the fire or the workbench; snow for
// Ana's wish or a stew; hares and cans for food (player test 2026-12-05d round 3: taken from whatever the glow would
// show next, carried snow showed a flame)
function loadFor(w) {
  if (packEmpty(w)) return null;
  if (carried(w, 'meat') || carried(w, 'cans')) return 'food';
  if (carried(w, 'snow')) return someone(w, 'thirst', 2) ? 'wish' : w.store.meat > 0 ? 'food' : null;
  if (carried(w, 'logs')) {
    if (!w.snares.set) return 'food';
    if (!w.window && w.done.hearth_lit) return 'shelter';
    if (fuelPotential(w) < 6 || !w.fire.lit) return 'fire';
    if (w.drift === 0 && !w.workbench) return 'build';
    return 'wood';
  }
  return null;
}
function pickGoal(w) {
  const h = w.hero;
  // what you carry: keep gathering until your arms are full, then home with it
  // (snow the pot can't take now, because it's busy or the fire is out, doesn't hold you up: as if your arms were empty)
  // (unless the fire is out or dying with nothing at home to burn and he has no logs on him: wood first, the snow can wait)
  const starved = (!w.fire.lit || w.fire.fuel < 1) && firewoodAll(w) < (w.fire.lit ? 1 : CFG.fire.lightFuel);
  if (!packEmpty(w) && !inside(h.x) && !(starved && !carried(w, 'logs'))) {
    // (the reason is what the load is for: what the glow would point to once it's home, so the snares' logs keep the
    // snare picture all the way: player test 2026-12-05d, it flipped to logs and the door)
    const why = loadFor(w) || 'home';
    // (back to the pine only while he's still by it: QA 2026-12-05 RULES-2, a log regrowing called him back from halfway home)
    if (carried(w, 'logs') && packRoom(w, 'logs') >= 1 && w.wood > 0 && Math.abs(h.x - A.pine) < 6) return ['pine', why];
    if (carried(w, 'snow') && carried(w, 'snow') < CFG.carry.snow && packRoom(w, 'snow') >= 1) return ['snowPile', why];
    // (logs for the snares: set them on the way; logs for the fire: split at the block on the way, one at a time, while
    // there's little firewood; the rest go home for building)
    // (and the wire for them at home: 2026-12-20)
    if (!w.snares.set && carried(w, 'logs') >= CFG.snares.logs && !snaresLack(w)) return ['snares', 'food'];
    if (carried(w, 'logs') && firewoodAll(w) < 6) return ['block', 'fire'];
    return ['woodbox', why];
  }
  // (the catch right by him first, when the fire isn't about to go out: player test 2026-12-05d, the glow left a hare in
  // the snare beside him for the fire)
  if (w.snares.set && w.snares.catch > 0 && Math.abs(h.x - A.snares) < 4 && (!w.fire.lit || w.fire.fuel >= 1) && howOf(w, 'snares')) {
    return ['snares', 'food'];
  }
  // the fire: light it, feed it, split logs when there's no firewood, fetch wood when there's nothing; first only when it
  // is out or nearly out (about a minute and a half left), then food, then the fire burning low (player test 2026-12-05d
  // round 4: at 'low', three minutes of fire, it beat the hares in the snares and the cooking all day)
  const fireGoal = () => {
    if (fuelAvail(w) >= (w.fire.lit ? 1 : CFG.fire.lightFuel)) return ['hearth', 'fire'];
    if (carried(w, 'logs') > 0) return ['block', 'fire'];
    if (w.wood > 0) return ['pine', 'fire'];
    return null;
  };
  if (!w.fire.lit || w.fire.fuel < 1) {
    const fg = fireGoal();
    if (fg) return fg;
  }
  // his own meal at the fire: a stew portion when he's not already well fed, or a can when he's hungry (Ana and Pip go
  // themselves: the bot sends them)
  if ((w.store.stew > 0 || w.store.cans > 0) && h.needs.hunger >= CFG.meal.from) return ['table', 'food'];
  // a hare in store goes in the pot with a cup of water (melted from snow first; the glow stays on the pot while the snow
  // for it melts, instead of sending him off for wood and back: player test 2026-12-05d round 3); not right after a meal
  // (cooking is Ana's and the water for it Pip's now: the bot sends them)
  // hungry with nothing coming: the snares' catch, or setting them
  const coming = w.store.stew > 0 || w.pot.stewT >= 0 || w.store.meat > 0;
  if (someone(w, 'hunger', 2) && !coming) {
    const sn = snaresGoal(w);
    if (sn) return [sn, 'food'];
  }
  // a catch waiting in the snares by day (the bowl only when they're not well fed: by a full bowl it read oddly)
  if (w.snares.set && w.snares.catch > 0 && phaseOf(w.t).name !== 'night') return ['snares', 'food'];
  // the fire burning low
  if (w.fire.fuel < CFG.fire.cap * CFG.fire.low) {
    const fg = fireGoal();
    if (fg) return fg;
  }
  // shelter: the draughty window, once the fire's going
  if (w.done.hearth_lit && !w.window) {
    if (w.store.logs >= CFG.window.logs) return ['window', 'shelter'];
    if (w.wood > 0) return ['pine', 'shelter'];
  }
  // water for whoever's thirsty (at the fire), else snow for the pot (after the window, so the first minutes stay the
  // fire, the window, the wood)
  if (w.store.water > 0 && h.needs.thirst >= CFG.meal.from) return ['barrel', 'wish'];
  // keep some firewood: out by day for logs, to split on the way home
  if (fuelAvail(w) < 2 && w.wood > 0 && phaseOf(w.t).name === 'day') return ['pine', 'fire'];
  const ph = phaseOf(w.t).name;
  // (at night, the indoor jobs: the drift, the workbench and furniture, when there are the logs: player test
  // 2026-12-05d, the glow went dark all night)
  // (and in the last of the daylight no long trips start: one sent out just before dusk turned for home on arrival:
  // player test 2026-12-05d round 4)
  const late = ph === 'day' && CFG.cycle.day - phaseOf(w.t).into < 25;
  if (ph === 'night' || ph === 'dusk' || late) {
    const job = buildGoal(w, false);
    if (job) return job;
    return [null];
  }
  // the snares set on the first day (a catch at the first dawn), the catch brought home by day (for food: the bowl by the
  // glow links them, player test 2026-12-05d: nothing said snares were for food)
  const sn = snaresGoal(w);
  if (sn) return [sn, 'food'];
  if (fuelPotential(w) < 6 && w.wood > 0) return ['pine', 'wood'];
  if (w.crate.shown && !w.crate.taken) return ['crate', 'find'];
  return buildGoal(w, true) || [null];
}
// building: the workbench (out for logs by day), then furniture on the nearest open spot when there are the logs for
// the cheapest piece and the fire is safe (the Roblox guide's build spots)
const CHEAPEST = Math.min(...Object.keys(CFG.furniture).filter((k) => k !== 'sec').map((k) => CFG.furniture[k].logs));
function buildGoal(w, day) {
  const h = w.hero;
  if (w.drift === 0 && !w.workbench) {
    // (on the first build spot downstairs that's free: 2026-12-22)
    const s = CFG.spots.find((p) => p.floor === 0 && spotOpen(w, p.id)) || CFG.spots.find((p) => spotOpen(w, p.id));
    if (s && w.store.logs >= CFG.workbench.logs && w.store.scrap >= CFG.workbench.scrap) return [`spot:${s.id}`, 'build'];
    if (day && w.store.logs < CFG.workbench.logs && w.wood > 0) return ['pine', 'build'];
    return null;
  }
  if (w.workbench && w.store.logs >= CHEAPEST && fuelAvail(w) >= 4) {
    const far = (s) => Math.abs(s.x - h.x) + (s.floor !== h.floor ? 6 : 0);
    const open = CFG.spots.filter((s) => spotOpen(w, s.id)).sort((a, b) => far(a) - far(b));
    if (open.length) return [`spot:${open[0].id}`, 'build'];
  }
  return null;
}

// --- moving time on -------------------------------------------------------------------------------------------------
export function step(w, dt) {
  const before = phaseOf(w.t);
  w.t += dt;
  w.played += dt;
  const ph = phaseOf(w.t);
  if (ph.name !== before.name) onPhase(w, ph.name);
  stepWear(w);
  stepStorm(w, dt);
  stepWeather(w, dt);
  stepHero(w, dt);
  stepFire(w, dt, ph);
  stepWarmth(w, dt);
  stepHousehold(w, dt);
  stepSleep(w, dt);
  stepWild(w, dt);
  stepDoor(w, dt);
  for (const who of PEOPLE) autoStep(w, who, dt);
  for (const who of PEOPLE) attend(w, who, dt);
  makeRoom(w);

  // the fallen pine slowly gives more logs
  if (w.wood < CFG.wood.stock) {
    w.woodClock += dt;
    if (w.woodClock >= CFG.wood.regrowSec) {
      w.woodClock = 0;
      w.wood++;
    }
  }
  return w;
}

// a need's wear, each person in their own time: Luka at the turn of the day, Ana and Pip CFG.needs.stagger seconds after,
// so the three don't all turn thirsty, tired or hungry at once (2026-12-08, Oleg's yes, slice D round 2: "all needs hit
// everyone at once"); tiredness not while asleep
function wearLater(w, needs) {
  for (const who of PEOPLE) w.wearQ.push({ who, needs, at: +(w.t + (CFG.needs.stagger[who] || 0)).toFixed(2) });
}
function stepWear(w) {
  if (!w.wearQ.length) return;
  w.wearQ = w.wearQ.filter((q) => {
    if (q.at > w.t) return true;
    const p = personOf(w, q.who);
    for (const n of q.needs) if (n !== 'tired' || !p.sleep) wearOn(p, n);
    return false;
  });
}

function onPhase(w, name) {
  emit(w, name);
  if (name === 'dusk') {
    w.meal.due = true;
    // a day's wear: everyone thirstier and wearier, each in their own time (wearLater)
    wearLater(w, ['thirst', 'tired']);
  }
  if (name === 'dawn') {
    // the snares hold the night's catch by morning, as their quest and story say (it was at dusk: players told "by morning"
    // found them empty and waited a whole day: whole-chapter play tests, 2026-12-22)
    if (w.snares.set) {
      const [lo, hi] = CFG.snares.catch;
      const got = w.snares.dawns ? lo + Math.floor(rnd(w) * (hi - lo + 1)) : CFG.snares.first;
      w.snares.dawns = (w.snares.dawns || 0) + 1;
      w.snares.catch = Math.min(CFG.snares.cap, w.snares.catch + got);
    }
    // everyone's a step hungrier and thirstier (rest comes only from sleeping in a bed now: 2026-12-05, Oleg); the snares
    // have caught something in the night
    w.meal.due = false;
    wearLater(w, ['hunger', 'thirst']);
    // (a new deer grazing past the wolf's home, for the wolf to run down; what was left of the last one is gone: 2026-12-07)
    // (only while the wolf is about: once it's gone, no deer comes back; its kill, or one Luka shot, lies till it's skinned
    // (the scene sinks an emptied one into the snow): 2026-12-22, Oleg, "deer respawning after wolf is driven off feels
    // awkward")
    if (!w.wolf.gone) {
      const x = Math.min(A.wild - CFG.deer.roam, wolfHome(w) + CFG.wolf.deerAt + (rnd(w) * 2 - 1) * 1.5);
      Object.assign(w.deer, { alive: true, meat: 0, hide: 0, x, to: x, home: x, walking: false, run: false, alert: false, clock: 3, shot: false });
      emit(w, 'deer_back');
    }
  }
  // (no gusts blowing the door open any more: 2026-12-08, the simplify pass; the night's dice still rolled, so the rest of
  // the winter falls as before)
  if (name === 'night' && rnd(w) < CFG.door.gustChance) rnd(w);
  // (no last night, no spring: the count goes on: 2026-12-05, Oleg)
  if (name === 'dawn' && w.nights < CFG.maxNights) {
    w.nights++;
    emit(w, 'night_held', { n: w.nights });
    // (the boards over the window stay: built once, it stays built: 2026-12-08, the simplify pass; they broke after
    // CFG.windowNights nights before)
    if (w.nights === 1) first(w, 'first_night_survived');
    if (w.nights === 3) first(w, 'night_3');
    if (w.nights === 1) {
      w.crate.shown = true;
      emit(w, 'crate_shown');
    }
  }
}

// a bed sent to, someone asleep in it: another free bed, else waiting by it for its turn, as at the barrel; given up only
// when nobody's tired enough to sleep any more (2026-12-09: Ana stopped by a taken bed and never took it once free, QA)
function bedTaken(w, who, p) {
  const other = p.needs.tired >= 1 && freeBed(w, who);
  if (other) p.order = { use: `spot:${other}`, how: 'sleep', ...(p.order && p.order.auto ? { auto: true } : {}) };
  else if (p.needs.tired < 1) p.order = null;
}

function stepHero(w, dt) {
  const h = w.hero;
  h.walking = false;
  h.creep = false;
  if (snowing(w, 'hero', h, dt)) return;
  // on the stairs: up or down to the end, whatever he's been asked meanwhile
  if (h.stairs) {
    const S = CFG.stairs;
    h.stairs.t = Math.min(1, h.stairs.t + dt / S.sec);
    const k = h.stairs.up ? h.stairs.t : 1 - h.stairs.t;
    h.x = S.foot + (S.top - S.foot) * k;
    h.dir = Math.sign(h.stairs.up ? S.top - S.foot : S.foot - S.top);
    h.walking = true;
    if (h.stairs.t >= 1) {
      h.floor = h.stairs.up ? 1 : 0;
      h.stairs = null;
    }
    return;
  }
  // (startled at first sight of the wolf: a moment's stop, turned to it, whatever he was doing; then on with it: 2026-12-06,
  // Oleg, "make luka scared when wolf get in his eyesight")
  if (h.startle > 0) {
    h.startle = Math.max(0, h.startle - dt);
    h.dir = Math.sign(w.wolf.x - h.x) || h.dir;
    return;
  }
  if (cheering(w, h, dt)) return;
  const o = h.order;
  if (!o) return;
  let target = null;
  if (o.dir) target = h.x + o.dir * 5;
  else if (o.use) target = THINGS[o.use].x(w);
  else target = o.x;
  // on the other floor: to the stairs first (they're under the snow until the workshop room is dug out)
  const wantFloor = o.dir ? h.floor : o.use ? thingFloor(o.use, w) : o.floor || 0;
  let viaStairs = false;
  if (wantFloor !== h.floor) {
    if (w.drift > 0 || !w.stairsFixed) {
      h.order = null;
      return;
    }
    target = h.floor === 0 ? CFG.stairs.foot : CFG.stairs.top;
    viaStairs = true;
    if (Math.abs(target - h.x) < 0.08) {
      h.stairs = { t: 0, up: h.floor === 0 };
      h.task = null;
      return;
    }
  }
  const gap = target - h.x;
  const reach = o.use && THINGS[o.use].reach ? THINGS[o.use].reach(w) : CFG.reach;
  const close = !viaStairs && (o.use ? Math.abs(gap) <= reach : Math.abs(gap) < 0.08);
  if (!close || o.dir) {
    // (outside: slower in a snowstorm; towards the wolf in sight, a creep)
    const cr = creeping(w, h, gap, o);
    // (indoors at a walk only on his own; sent by the player, at a run: 2026-12-08, Oleg)
    const run = o.flee || o.rush;
    const speed = (inside(h.x) ? (run || h.mine ? CFG.walk.inside : CFG.walk.stroll.hero) : CFG.walk.outside * stormWalk(w)) * walkBy(w) * (run ? CFG.wolf.fleeRun : 1) * (cr ? CFG.wolf.creep : 1);
    const move = Math.sign(gap) * Math.min(Math.abs(gap), speed * dt);
    const was = inside(h.x);
    // the snowed-in room can't be walked into until it's cleared; the attic ends at its walls
    const minX = h.floor === 1 ? CFG.attic.minX : w.drift > 0 ? driftEdge(w) + 0.5 : A.minX;
    // (very tired, walked out by the keys: no further than the snares)
    const maxX = h.floor === 1 ? CFG.attic.maxX : o.dir > 0 && !o.auto && veryTired(h) ? Math.max(h.x, tiredFar()) : A.maxX;
    // (a shut door: nobody walks through it)
    const [lo, hi] = h.floor === 1 ? [minX, maxX] : doorBounds(w, h.x, minX, maxX);
    const nx = wolfStop(w, 'hero', h.x, Math.max(lo, Math.min(hi, h.x + move)));
    // (stopped by the shut door: he opens it, then goes on where he was going: 2026-12-05, Oleg)
    if (Math.abs(nx - h.x) < 1e-6 && Math.abs(move) > 1e-6 && byDoor(w, h)) {
      if (wolfKeepsIn(w, h) && !armedShot(w, 'hero', o)) {
        emit(w, 'refuse', { who: 'hero', why: 'wolf' });
        h.order = null;
        return;
      }
      h.pend = o;
      h.order = { use: 'door', how: 'opendoor' };
      h.task = null;
      return;
    }
    // (blocked, by the drift or the valley's ends: he stops instead of running in place forever; QA 2026-12-02 ROBUST-2)
    if (Math.abs(nx - h.x) < 1e-6 && Math.abs(move) > 1e-6) {
      if (!o.dir) h.order = null;
      return;
    }
    h.x = nx;
    h.dir = Math.sign(gap) || h.dir;
    h.walking = true;
    h.creep = cr;
    if (!was && inside(h.x)) arriveHome(w);
    if (was && !inside(h.x)) emit(w, 'out');
    return;
  }
  if (!o.use) {
    h.order = null;
    return;
  }
  // (there, in sight of it: he stops, and the shot is the player's)
  if (o.approach) {
    h.order = null;
    h.task = null;
    emit(w, 'sighted', { at: o.use });
    return;
  }
  // at the thing: use it; someone else at it, his turn waits (a bed taken: another, or none)
  if (takenBy(w, o.use, 'hero', o.how)) {
    h.task = null;
    if (o.use.startsWith('spot:')) bedTaken(w, 'hero', h);
    return;
  }
  const thing = THINGS[o.use], how = thing.can(w, o.how);
  // (sent to a bare pine, or chopping it bare, with room in his pack: he waits by it and chops each log as it grows back,
  // till his pack is full or he's sent elsewhere; he walked home and back for a log or two: play test 2026-12-22, Gary)
  if (!how && pineWait(w, o)) {
    if (!h.waitPine) emit(w, 'pine_wait');
    h.waitPine = true;
    h.task = null;
    return;
  }
  h.waitPine = false;
  if (!how) {
    h.order = h.pend || null;
    h.pend = null;
    h.task = null;
    return;
  }
  h.dir = thing.face ? thing.face(w) : Math.sign(thing.x(w) - h.x) || h.dir;
  if (!h.task || h.task.id !== o.use || h.task.how !== how) {
    // (hungry, jobs take longer)
    const sec = thing.sec(w, how) * jobsBy(w);
    h.task = { id: o.use, how, t: thing.from ? thing.from(w, how) * sec : 0, sec };
  }
  h.task.t += dt * workPace(h, o.use);
  // (work tires him: a step for every so much of it; not the long, quiet mending of the rifle, as Ana's knitting doesn't)
  if (how !== 'rifle') h.work = (h.work || 0) + dt;
  if (h.work >= CFG.needs.workPerStep * CFG.needs.ease * CFG.needs.slow) {
    h.work = 0;
    h.needs.tired = Math.min(3, h.needs.tired + 1);
  }
  if (thing.progress) thing.progress(w, Math.min(1, h.task.t / h.task.sec), how);
  if (h.task.t >= h.task.sec) {
    // (a thing may send him on: the door walks him through)
    const then = thing.done(w, how, 'hero', o.n || 0, !!o.auto);
    h.task = null;
    if (then && typeof then.x === 'number') h.order = { x: Math.max(A.minX, Math.min(A.maxX, then.x)) };
    else if (h.pend) {
      // (the door opened on the way: on where he was going)
      h.order = h.pend;
      h.pend = null;
    } else if (!(thing.repeat && (thing.can(w, o.how) || pineWait(w, o)) && !(o.left <= 0))) h.order = null;
  }
}
const pineWait = (w, o) => o.use === 'pine' && !o.auto && w.wood <= 0 && packRoom(w, 'logs') >= 1;

// walking in through the door: whatever you carry goes into the woodbox
function arriveHome(w) {
  const h = w.hero;
  emit(w, 'in');
  // (the first trip counts on any return home: logs can now go into the snares or onto the block straight from his
  // arms, and the first trip then never came, nor Ana's wish and the drift that wait for it: player test 2026-12-05d)
  first(w, 'first_trip');
  // (Pip cheers Luka home)
  if (inside(w.pip.x) && !w.pip.floor) cheer(w, 'pip', 2.5);
  // (the backpack empties into the house's store as he comes in: Oleg, 2026-12-05, "when character enters the house
  // backpack inventory is transfered to the shared house inventory")
  if (packEmpty(w)) return;
  unpack(w, 'hero');
}

// how much faster the fire burns for the draught: the window unboarded, and a snowstorm through it
// (1: no draught; the overlay shows it, the scene's flames roar with it)
export function fireLeak(w) {
  // (the door no longer: it stands open only as someone goes through, and shuts behind them: 2026-12-08, the simplify pass)
  const draught = !w.window;
  return (w.window ? 1 : CFG.fire.windowLeak) * (draught ? 1 + (CFG.storm.leak - 1) * w.storm.k : 1);
}
function stepFire(w, dt, ph) {
  const f = w.fire;
  if (f.lit) {
    f.fuel -= (CFG.fire.burnPerMin / 60) * CFG.cold[ph.name] * fireLeak(w) * dt;
    if (f.fuel <= 0) {
      f.fuel = 0;
      f.lit = false;
      emit(w, 'fire_out');
    }
  }
  // the pot, while the fire burns and someone stands at it stirring: the stew cooks into 3 portions, or the snow melts
  // into water for the barrel; done, they're free again
  const tender = w.pot.tender && personOf(w, w.pot.tender);
  const stirred = !!tender && !!tender.tend && f.lit;
  if (w.pot.stewT >= 0 && stirred) {
    w.pot.stewT += dt * workPace(tender);
    if (w.pot.stewT >= CFG.stew.sec) {
      w.pot.stewT = -1;
      w.store.stew += CFG.stew.portions;
      emit(w, 'stew');
      first(w, 'first_stew');
      // (the next of the pots chosen, while there's a hare and water for it)
      w.pot.stews = Math.max(0, (w.pot.stews || 1) - 1);
      if (w.pot.stews > 0 && w.store.meat >= CFG.stew.meat && w.store.water >= CFG.stew.water) {
        w.store.meat -= CFG.stew.meat;
        w.store.water -= CFG.stew.water;
        w.pot.stewT = 0;
        emit(w, 'cook');
      } else {
        w.pot.stews = 0;
        untend(w, w.pot.tender);
      }
    }
  } else if (w.pot.snow > 0 && stirred) {
    w.pot.t += dt * workPace(tender);
    if (w.pot.t >= CFG.pot.secPerSnow) {
      w.pot.t = 0;
      w.pot.snow--;
      w.store.water++;
      emit(w, 'water');
      if (!w.pot.snow) untend(w, w.pot.tender);
    }
  } else if (tender && tender.tend && !w.pot.snow && w.pot.stewT < 0) untend(w, w.pot.tender);
}


// everyone's warmth: draining outside (twice as fast at night), filling by a lit fire indoors; at none left, frozen
function stepWarmth(w, dt) {
  const W = CFG.warmth;
  for (const who of PEOPLE) {
    const p = personOf(w, who), was = p.warmth;
    if (inside(p.x)) {
      if (w.fire.lit) p.warmth += W.insideFire * (w.window ? 1 : 0.5) * dt;
      else p.warmth -= (W.insideCold / (CFG.needs.ease * CFG.needs.slow)) * coldNow(w) * dt;
    } else {
      // (a snowstorm bites harder; Ana's jacket keeps Luka warm longer: 2026-12-20, Oleg)
      const wool = who === 'hero' && w.jacket.done ? CFG.jacket.cold : 1;
      p.warmth -= (W.outsideDrain / (CFG.needs.ease * CFG.needs.slow)) * coldNow(w) * coldBy(p) * (1 + (CFG.storm.cold - 1) * w.storm.k) * wool * dt;
    }
    p.warmth = Math.max(0, Math.min(100, p.warmth));
    // (frozen: no more falling where he stands for Pip to fetch him home: they go on, slowly; 2026-12-05, Oleg: "remove
    // pip saving luka from freezing")
    if (p.warmth <= 0 && was > 0) {
      emit(w, 'freeze', { who });
      first(w, 'first_freeze');
    }
  }
}

// Ana and Pip: how warm the house feels, their moods, Pip wandering about, and their wishes
function stepHousehold(w, dt) {
  const target = w.fire.lit ? (w.window ? 1 : 0.65) : 0;
  w.house += (target - w.house) * Math.min(1, dt * 0.6);
  const cold = w.house < COLD_HOUSE;
  // the fire wish granted: whoever wished for it, once it's lit and the room warms; they all cheer (2026-12-07, Oleg: "user
  // clicks -> all cheer"; Ana's heart is gone)
  for (const who of PEOPLE) {
    const p = personOf(w, who), want = wantsFire(w, who);
    if (p.wantFire && !want && w.fire.lit && inside(p.x) && !p.sleep) {
      emit(w, 'wish_granted', { who, what: 'warmth' });
      cheer(w, who);
      if (who === 'ana') first(w, 'first_wish', { who, what: 'warmth' });
    }
    p.wantFire = want;
  }
  for (const who of PEOPLE) {
    const p = personOf(w, who);
    if (p.cheer > 0) p.cheer = Math.max(0, p.cheer - dt);
  }
  w.ana.mood = w.ana.cheer > 0 ? 'happy' : cold ? 'cold' : 'warm';
  // (each one's bowl, for the moment they eat)
  for (const who of PEOPLE) {
    const p = personOf(w, who);
    if (p.eatT > 0) p.eatT = Math.max(0, p.eatT - dt);
  }
  // Ana goes where the player sends her
  if (!w.ana.sleep) stepHelper(w, 'ana', CFG.walk.ana, dt);
  else w.ana.walking = false;
  // her work in her rocking chair: Luka's jacket, from a deer hide, a day's work; done, he wears it (2026-12-20, Oleg); with
  // no hide she only knits
  if (w.ana.knit && w.spots[w.ana.knit] === 'rocker' && !w.ana.walking && !jacketLack(w)) {
    if (!w.jacket.paid) {
      w.store.hide -= CFG.jacket.hides;
      w.jacket.paid = true;
      emit(w, 'jacket_start');
    }
    w.jacket.t += dt * workPace(w.ana);
    if (w.jacket.t >= CFG.jacket.sec) {
      w.jacket.t = CFG.jacket.sec;
      w.jacket.done = true;
      w.ana.knit = false;
      // (once: first() sends the event itself; it went out twice: QA STATS-2, 2026-12-22)
      first(w, 'jacket_done');
      cheer(w, 'ana');
      cheer(w, 'hero');
    }
  }

  // Pip: sent by the player, he goes and stays there; else he wanders downstairs, or huddles by Ana when it's cold
  const p = w.pip;
  p.clock -= dt;
  if (p.sleep) {
    p.walking = false;
    return;
  }
  if (stepHelper(w, 'pip', CFG.walk.pip, dt) || p.floor || p.ordered) {
    p.to = p.x;
    return;
  }
  // (no huddling by Ana when it's cold, nor a walk of his own by dice: what he goes to see to is attend's, as the others':
  // he followed Ana about, 2026-12-13, Oleg)
  p.mode = cold ? 'huddle' : 'idle';
  const gap = p.to - p.x;
  p.walking = Math.abs(gap) > 0.05;
  if (p.walking) p.dir = Math.sign(gap);
  p.x += Math.sign(gap) * Math.min(Math.abs(gap), (inside(p.x) ? CFG.walk.stroll.pip : CFG.walk.pip) * dt);
}

// the wolf and the deer (2026-12-05, the wolf gate)
// the nearest person to x on the ground floor (or outside), and how far
function nearest(w, x) {
  let best = null, d = Infinity;
  for (const who of PEOPLE) {
    const p = personOf(w, who);
    if (p.floor || p.stairs || p.sleep) continue;
    if (Math.abs(p.x - x) < d) { d = Math.abs(p.x - x); best = who; }
  }
  return [best, d];
}
// pacing about its spot, or standing still watching someone near
function wander(w, a, home, roam, speed, dt) {
  const gap = a.to - a.x;
  if (Math.abs(gap) < 0.05) {
    a.walking = false;
    a.clock -= dt;
    if (a.clock <= 0) {
      a.to = home + (rnd(w) * 2 - 1) * roam;
      a.clock = 3 + rnd(w) * 5;
    }
    return;
  }
  a.walking = true;
  a.dir = Math.sign(gap);
  a.x += Math.sign(gap) * Math.min(Math.abs(gap), speed * dt);
}
// --- the wolf (2026-12-07, Oleg: "predator - stalks luka so luka has no choice but escaping further away - should be able
// to outrun the wolf because wolf is walking slowly when prowling. wolf should be occupied with eating the deer by day and
// coming close to the house and eating the rabbits in the snares by night and howling"; his picks: caught, they panic and
// run as before; one hare a night; one deer, the wolf's) -----------------------------------------------------------------
// By day it feeds on its kill by its home; at dusk it sets off on its night round: the snares (a hare, if any are in them
// and it's had none tonight), the house's door (a sniff and a howl), then round behind the house to its far side, where it
// howls till dawn, and the way east is open for a dash out to what's left of its kill; at dawn it goes home, but never
// past the house while anyone is out, so nobody is cut off from home, and runs down the new deer there. Anyone outdoors it
// notices (nearer while it eats) it stalks at a slow prowl they can outrun, till they're far enough off or it has strayed
// too far from what it was doing; Luka with his shotgun and a shell it stops short of, snarling. All CFG.wolf.
// (outdoors: out of the house, downstairs, awake; round the house: the wolf behind it or on its far side, out of reach)
const outdoors = (p) => !p.floor && !p.stairs && !p.sleep && !inside(p.x);
const roundHouse = (x) => x < A.lodgeR + 2;
const armedHero = (w) => w.hero.gun && w.hero.shells > 0;
// where it means to be: on its round, the snares, the house's door, where it chose its next quarry; by day its kill, the
// deer, or its home (dayAnchor)
function dayAnchor(w) {
  const WC = CFG.wolf, dr = w.deer, home = wolfHome(w);
  if (Math.abs(dr.x - home) < WC.huntRange && (dr.alive || dr.meat > 0)) return dr.alive ? dr.x : dr.x + WC.atKill;
  return home;
}
function wolfAnchor(w) {
  const wf = w.wolf, WC = CFG.wolf;
  if (wf.round === 0) return A.snares + WC.atSnares;
  if (wf.round === 1) return A.door + WC.loop.face;
  // (out looking for food too: where it took up whoever it stalks, not its home far behind it: 2026-12-08)
  if (wf.round === 2 || wf.round === 3) return Number.isFinite(wf.base) ? wf.base : wf.x;
  return dayAnchor(w);
}
// out looking for food: the nearest of the hares in the snares (if any are in them; it smells them) and the house's door
function forageTo(w) {
  const wf = w.wolf, WC = CFG.wolf, snares = A.snares + WC.atSnares, door = A.door + WC.loop.face;
  const hares = w.snares.set && w.snares.catch > 0 && !wf.ateHare;
  return hares && Math.abs(snares - wf.x) < Math.abs(door - wf.x) ? snares : door;
}
// after its time round the house, its next quarry: whichever is nearest of anyone outdoors within its giving up (not whoever
// it gave up on this time round), the hares in the snares (if it's had none tonight), its kill; anyone first, then the
// hares, if as near (2026-12-07, Oleg: "after that wolf pick target by priority whichever is closer - human outside,
// rabbits, deer")
function wolfPick(w) {
  const wf = w.wolf, WC = CFG.wolf, all = [];
  for (const who of PEOPLE) {
    const p = personOf(w, who), d = Math.abs(p.x - wf.x);
    if (outdoors(p) && !wf.spared.includes(who) && d < WC.giveUp) all.push({ kind: 'human', who, d, rank: 0 });
  }
  if (w.snares.set && w.snares.catch > 0 && !wf.ateHare) all.push({ kind: 'hares', d: Math.abs(A.snares + WC.atSnares - wf.x), rank: 1 });
  all.push({ kind: 'kill', d: Math.abs(dayAnchor(w) - wf.x), rank: 2 });
  all.sort((a, b) => a.d - b.d || a.rank - b.rank);
  return all[0];
}
// the way round the house: from its door along the near wall to the back, behind it, up the far wall, along its front and
// back to the door; on each side of the house it crouches low, growling, facing it, and on its far side howls after
// (2026-12-07, Oleg: "wolf to circle around the house", then the crouch before its howl at the house's sides, not the jump)
function loopWay() {
  // (its stops facing the house, by the door and on the far side, further out than it walks along the walls: its head
  // stays outside: 2026-12-07, Oleg)
  const L = CFG.wolf.loop, east = A.lodgeR + L.side, west = A.lodgeL - L.side, door = A.door + L.face, far = A.lodgeL - L.face;
  // (from its growl at the door it turns away along the near wall to the back, not a step forward first: facing the house,
  // its head went in through the wall: 2026-12-08, Oleg)
  return [[door, L.doorZ], [east, L.backZ], [west, L.backZ], [far, (L.backZ + L.frontZ) / 2], [west, L.frontZ], [east, L.frontZ], [door, L.doorZ]];
}
export const LOOP_HOWL = 3;
// (along the front of the house, towards the camera: growling as it goes, head low: 2026-12-08, Oleg, "when wolf passes in
// front of the house should growl")
const LOOP_FRONT = 5;
function circle(w, dt) {
  const wf = w.wolf, WC = CFG.wolf, way = loopWay();
  wf.lope = false;
  // (crouched low, growling at the house, a growl each time; on its far side a howl after)
  if (wf.mode === 'growl') {
    wf.walking = false;
    wf.task -= dt;
    wf.beat -= dt;
    if (wf.beat <= 0) {
      wf.beat = WC.growlEvery;
      emit(w, 'snarl');
    }
    if (wf.task <= 0) {
      wf.mode = 'circle';
      if (wf.after === 'howl') {
        wf.howl = WC.howlSec;
        emit(w, 'howl');
      }
      wf.after = null;
    }
    return;
  }
  wf.mode = 'circle';
  let left = WC.walk * dt;
  while (left > 1e-6) {
    const [tx, tz] = way[wf.leg], dx = tx - wf.x, dz = tz - wf.z, d = Math.hypot(dx, dz);
    if (d > left) {
      wf.x += (dx / d) * left;
      wf.z += (dz / d) * left;
      if (Math.abs(dx) > 1e-6) wf.dir = Math.sign(dx);
      wf.walking = true;
      if (wf.leg === LOOP_FRONT) {
        wf.prowl = true;
        wf.beat = (Number.isFinite(wf.beat) ? wf.beat : 0) - dt;
        if (wf.beat <= 0) {
          wf.beat = WC.growlEvery;
          emit(w, 'snarl');
        }
      }
      return;
    }
    wf.x = tx;
    wf.z = tz;
    left -= d;
    // at the door: round once, then on to its next quarry; else a growl at the house's near side, facing it
    if (wf.leg === 0 || wf.leg === way.length - 1) {
      if (wf.leg === way.length - 1) wf.lap++;
      if (wf.lap >= WC.laps) {
        Object.assign(wf, { round: 2, z: null, mode: 'idle', walking: false, base: wf.x });
        return;
      }
      Object.assign(wf, { mode: 'growl', task: WC.growlSec, beat: 0.2, leg: 1, walking: false, dir: -1, after: null });
      // (the stats: the first time it growls at the house, 2026-12-22)
      first(w, 'wolf_at_house');
      return;
    }
    // (on to the front: its first growl as it sets off along it)
    if (wf.leg + 1 === LOOP_FRONT) wf.beat = 0.2;
    // on its far side: a growl facing the house, then a howl
    if (wf.leg === LOOP_HOWL) {
      Object.assign(wf, { mode: 'growl', task: WC.growlSec, beat: 0.2, leg: wf.leg + 1, walking: false, dir: 1, after: 'howl' });
      return;
    }
    wf.leg++;
  }
}
// (the startle, a crouch and a step back: as it turns on them, not at first sight: 2026-12-08, Oleg, "there is a scared
// animation when luka steps back - this should happen only when wolf starts chasing him")
function startle(w, who) {
  const p = personOf(w, who);
  // (not Luka with his rifle: 2026-12-22, Oleg, "remove luka scared effect - slipping back when he has the rifle")
  if (!outdoors(p) || (p.order && p.order.flee) || (who === 'hero' && armedHero(w))) return;
  p.startle = CFG.wolf.startleSec;
  emit(w, 'startle', { who });
}
function stepWolf(w, dt) {
  const wf = w.wolf, WC = CFG.wolf, dr = w.deer, ph = phaseOf(w.t).name, home = wolfHome(w);
  // (its round begins at dusk, at the house, none on a night it was shot; one under way at dawn goes on to its end, its
  // kill)
  if (wf.phase !== ph) {
    // (no setting off at dusk any more: it goes looking when its kill is eaten up; a hare a night, from dusk)
    if (ph === 'dusk') wf.ateHare = false;
    if (ph === 'dawn') {
      wf.keepAway = wf.offNights > 0;
      if (wf.keepAway) wf.offNights--;
    }
    // (shot once, never again: 2026-12-21, Oleg, "no need for the wolf to return after he has been shot")
    if ((ph === 'dawn' || ph === 'day') && !wf.keepAway && !wf.gone) wf.spooked = false;
    wf.phase = ph;
  }
  if (!Array.isArray(wf.spared)) wf.spared = [];
  wf.hit = Math.max(0, wf.hit - dt);
  wf.howl = Math.max(0, wf.howl - dt);
  wf.calm = Math.max(0, (wf.calm || 0) - dt);
  wf.prowl = false;
  wf.lope = false;
  // (never through anyone outdoors: it stops short of them, further off from Luka with a shot to fire; but not as it runs
  // from a shot)
  // (and never past the road sign: A.wild, 2026-12-22, Oleg)
  const go = (to, speed, free = false) => {
    to = Math.min(to, A.wild);
    let gap = to - wf.x;
    if (!free) for (const who of PEOPLE) {
      const p = personOf(w, who);
      if (!outdoors(p) || Math.sign(p.x - wf.x) !== Math.sign(gap)) continue;
      const room = Math.abs(p.x - wf.x) - (who === 'hero' && armedHero(w) && !(wf.hound && wf.target === 'hero') ? WC.standoff : WC.closest);
      if (room < Math.abs(gap)) gap = Math.sign(gap) * Math.max(0, room);
    }
    wf.walking = Math.abs(gap) > 0.05;
    if (wf.walking) wf.dir = Math.sign(gap);
    wf.x += Math.sign(gap) * Math.min(Math.abs(gap), speed * dt);
    // (where it's going, so pacing about a spot once there starts from it)
    wf.to = to;
    return Math.abs(to - wf.x) <= 0.05;
  };
  // shot: its flinch, then off to its next home down the valley
  if (wf.hit > 0) {
    wf.walking = false;
    return;
  }
  if (wf.run) {
    // (turned away from the shooter on the spot first, then off: 2026-12-22, Oleg)
    if (wf.turnAway > 0) {
      wf.turnAway = Math.max(0, wf.turnAway - dt);
      wf.walking = false;
      wf.dir = Math.sign(wf.to - wf.x) || wf.dir;
      return;
    }
    // (wounded, a heavier lope for its first seconds, so its flight can be seen: at its dash it left the view in a second:
    // play test 2026-12-22, Leo)
    const wounded = wf.gone && w.played - (w.done.wolf_shot ?? -99) < 3.5 + CFG.wolf.turnSec;
    if (go(wf.to, wounded ? WC.dash * 0.5 : WC.dash, true)) Object.assign(wf, { run: false, mode: 'rest', clock: 2, to: wf.x });
    return;
  }
  // (wounded, run off: out of the valley for good, nothing more of it, not even a howl: 2026-12-22, Oleg, "remove the wolf
  // completely from the game scene after he has been wounded")
  if (wf.gone) {
    Object.assign(wf, { walking: false, mode: 'rest', howl: 0, round: -1, target: null, alarm: null, z: null });
    return;
  }
  // (before anyone has seen it: it spots whoever comes within WC.spot, howls, watches them WC.watchSec, then sets off for the
  // house, time enough for Luka to search the hunter's cabin and run: 2026-12-08, Oleg, "wolf to be close enough to see luka
  // and start coming to the house but luka should have time to take the hunting house resources")
  // (the rifle just taken from the hunter's cabin: wherever it is, it comes up to within sight of him at a lope, howls and
  // watches; then for the house, its kill or not, following him if he runs ahead (round 3); already at the house, it stays
  // on it there; him home first, it goes to the house: 2026-12-21, Oleg)
  if (wf.alarm && wf.gone) wf.alarm = null;
  if (wf.alarm) {
    const p = personOf(w, wf.alarm);
    if (wf.round === 1) wf.alarm = null;
    else if (!outdoors(p)) {
      Object.assign(wf, { alarm: null, round: 3, mode: 'roam', trail: 0, foraged: false, chased: false, target: null, z: null });
    } else if (Math.abs(p.x - wf.x) > WC.spot - 2) {
      Object.assign(wf, { mode: 'go', target: null, z: null, howl: 0 });
      wf.lope = true;
      go(p.x + Math.sign(wf.x - p.x || 1) * (WC.spot - 4), WC.lope);
      return;
    } else {
      first(w, 'first_wolf_seen');
      Object.assign(wf, { watch: WC.watchSec, watchWho: wf.alarm, mode: 'watch', howl: WC.howlSec, task: 0, walking: false, toHouse: true, alarm: null, round: -1, target: null, z: null });
      emit(w, 'howl');
      emit(w, 'wolf_spotted', { who: wf.watchWho });
    }
  }
  if (!w.done.first_wolf_seen && wf.round < 0 && !(wf.watch > 0)) {
    const who = PEOPLE.find((k) => { const p = personOf(w, k); return outdoors(p) && Math.abs(p.x - wf.x) < WC.spot; });
    if (who) {
      first(w, 'first_wolf_seen');
      Object.assign(wf, { watch: WC.watchSec, watchWho: who, mode: 'watch', howl: WC.howlSec, task: 0, walking: false });
      emit(w, 'howl');
      emit(w, 'wolf_spotted', { who });
    }
  }
  if (wf.watch > 0) {
    wf.watch = Math.max(0, wf.watch - dt);
    wf.walking = false;
    const p = personOf(w, wf.watchWho || 'hero');
    wf.dir = Math.sign(p.x - wf.x) || wf.dir;
    // (then, its kill not eaten yet, it drives them off it and back to its meal, to the house at nightfall as ever; only
    // with nothing left of it does it set off for the house: 2026-12-08, Oleg, a new winter's first sight of it chased
    // Luka all the way home from its uneaten deer)
    const meal = !dr.alive && dr.meat > 0 && Math.abs(dr.x - home) < WC.huntRange;
    // (the rifle taken: for the house whatever its kill: 2026-12-21)
    if (wf.watch <= 0) Object.assign(wf, meal && !wf.toHouse ? { mode: 'idle', watchWho: null } : { round: 3, mode: 'roam', trail: 0, foraged: false, watchWho: null, chased: false, toHouse: false });
    return;
  }
  const anchor = wolfAnchor(w);
  // (followed: whoever comes after it from behind, within its notice, as it walks off, it turns on, even on its way back to
  // what it was doing: 2026-12-22, Oleg, "wolf was leaving from his house tour and i started following it with luka but
  // couldnt shoot the wolf because it wasnt turning his head to luka just waling away")
  if ((wf.mode === 'back' || wf.mode === 'go') && wf.walking && wf.z === null && wf.round !== 1 && !roundHouse(wf.x)) {
    const who = PEOPLE.find((k) => {
      const p = personOf(w, k), d = Math.abs(p.x - wf.x);
      return outdoors(p) && p.walking && d < WC.notice && Math.sign(p.x - wf.x) === -wf.dir && Math.sign(wf.x - p.x) === p.dir;
    });
    if (who) {
      Object.assign(wf, { mode: 'stalk', target: who, turned: true, base: wf.x, howl: 0, task: 0, calm: 0, hound: false, standT: 0, chase: false });
      emit(w, 'growl');
      first(w, 'first_stalked');
    }
  }
  // someone to stalk: the nearest one outdoors within its notice, nearer while it eats; not while it runs down the deer,
  // nor round the house, nor after it gave up on someone till it's back at what it was doing (and a moment more), nor
  // while it goes round the house: that has it busy (anyone too near still runs from it, and nobody gets by it)
  if (wf.mode !== 'stalk' && wf.mode !== 'hunt' && wf.mode !== 'back' && wf.calm <= 0 && !roundHouse(wf.x) && wf.z === null && !wf.gone) {
    let best = null, bd = wf.mode === 'feed' || wf.mode === 'eat' ? WC.feedNotice : WC.notice;
    for (const who of PEOPLE) {
      const p = personOf(w, who), d = Math.abs(p.x - wf.x);
      if (outdoors(p) && d < bd && !wf.spared.includes(who)) {
        best = who;
        bd = d;
      }
    }
    if (best) {
      Object.assign(wf, { mode: 'stalk', target: best, howl: 0, task: 0, z: null, turned: false, hound: false, standT: 0 });
      if (wf.round === 2 || wf.round === 3) wf.base = wf.x;
      if (wf.round === 3) wf.chased = true;
      emit(w, 'growl');
      startle(w, best);
      first(w, 'first_stalked');
    }
  }
  if (wf.mode === 'stalk') {
    const p = wf.target ? personOf(w, wf.target) : null, d = p ? Math.abs(p.x - wf.x) : Infinity;
    // (out looking for food, whoever runs ahead of it the way it was going anyway, it follows at its prowl all the way,
    // however far ahead they get, till they're in: no giving up, no stops to sniff: 2026-12-08, Oleg, "the wolf stops to
    // sniff, why is that and can the wolf just continue to chase luka slowly")
    // (at its stop by the door already, the way on is the door: 2026-12-08, it gave up as he opened it)
    const ft = forageTo(w), onWay = wf.round === 3 && p && Math.sign(p.x - wf.x) === (Math.sign(ft - wf.x) || Math.sign(A.door - wf.x));
    // (its kill not eaten yet: only till they're well away from it, then back to its meal: 2026-12-08, Oleg)
    const guarding = wf.round < 0 && !dr.alive && dr.meat > 0 && Math.abs(dr.x - home) < WC.huntRange;
    // (turned on someone following it: its leash from where it turned, its kill far behind it not guarded)
    const lead = wf.turned && Number.isFinite(wf.base) ? wf.base : anchor;
    if (!p || !outdoors(p) || (guarding && !wf.turned && Math.abs(p.x - dr.x) > WC.guard) || (!onWay && (d > WC.giveUp || Math.abs(wf.x - lead) > WC.leash))) {
      // (lost them, or strayed too far from what it was doing: back to it, not to be drawn off again on the way; on its
      // round, on to the next stop, so whoever it drove off isn't kept from home all night)
      // (on its round: not that one again this time round, and on to its next quarry)
      if (wf.round >= 0 && wf.target && !wf.spared.includes(wf.target)) wf.spared.push(wf.target);
      Object.assign(wf, { mode: 'back', target: null, calm: WC.calmSec, task: 0, chase: false, turned: false, hound: false, standT: 0 });
      if (wf.round === 0) Object.assign(wf, { round: 2, base: wf.x });
    } else {
      // (closing in, head low, at a prowl; never into the yard by the door; Luka with a shot to fire, it stops short of, and
      // holds its ground there: walking at it doesn't drive it back, only a shot does)
      // (the stand-off: held off by Luka with his rifle, both standing their ground; after standoffSec it comes at him, and he
      // runs from it like anyone else unless he takes the shot: 2026-12-22, Oleg, "wolf waits 5 s and start targeting luka
      // instead of the deer")
      const held = wf.target === 'hero' && armedHero(w) && !wf.hound;
      if (held && d <= WC.standoff + 0.6) {
        wf.standT = (wf.standT || 0) + dt;
        if (wf.standT >= WC.standoffSec) {
          wf.hound = true;
          emit(w, 'snarl');
          emit(w, 'wolf_hounds', { who: wf.target });
          first(w, 'first_hounded');
        }
      } else if (held) wf.standT = 0;
      const side = Math.sign(p.x - wf.x) || wf.dir || 1, keep = wf.target === 'hero' && armedHero(w) && !wf.hound ? WC.standoff : WC.closest;
      const to = d <= keep ? wf.x : Math.max(A.door + WC.loop.face, p.x - side * keep);
      // (far behind them: a gallop, a snarl as it sets off; near: its stalking walk, so it never catches them but drives
      // them on, home: 2026-12-08, Oleg)
      const chase = d > WC.chaseFar || (wf.chase && d > WC.chaseNear);
      if (chase && !wf.chase) emit(w, 'snarl');
      wf.chase = chase;
      wf.lope = chase;
      wf.prowl = !chase && Math.abs(to - wf.x) > 0.05 && Math.sign(to - wf.x) === side;
      go(to, chase ? WC.chase : WC.prowl);
      wf.dir = side;
      return;
    }
  }
  // (a howl: it stands for it)
  if (wf.howl > 0) {
    wf.walking = false;
    return;
  }
  // by day, the deer by its home: stalked at a prowl, then the rush; the day's kill
  if (wf.round < 0 && dr.alive && (wf.mode === 'hunt' || (Math.abs(dr.x - home) < WC.huntRange + 6 && Math.abs(wf.x - home) < WC.roam + 3))) {
    if (wf.mode !== 'hunt') Object.assign(wf, { mode: 'hunt', rush: false, task: WC.huntSec });
    wf.task -= dt;
    if (!wf.rush && Math.abs(dr.x - wf.x) < WC.rushAt) wf.rush = true;
    wf.lope = wf.rush;
    go(dr.x, wf.rush ? WC.dash : WC.prowl);
    wf.prowl = !wf.rush && wf.walking;
    if (Math.abs(dr.x - wf.x) < WC.killReach) {
      // (the wolf's kill: its meat and its hide, for Luka to skin once the wolf is gone, for Ana's jacket: 2026-12-22, Oleg,
      // "allow deer skin to be gained from the dead corpse left from the wolf"; it had none, the hide only from a deer Luka
      // shot himself)
      Object.assign(dr, { alive: false, meat: WC.kill, hide: CFG.deer.hide, walking: false, run: false, alert: false, shot: false });
      Object.assign(wf, { mode: 'feed', biteT: 0, rush: false, foraged: false });
      emit(w, 'wolf_kill');
    } else if (wf.task <= 0) Object.assign(wf, { mode: 'rest', rush: false });
    return;
  }
  if (wf.mode === 'hunt') Object.assign(wf, { mode: 'rest', rush: false });
  // getting there: a lope between places, a slow walk up to the house's door, a walk back after a stalk
  // (it paces about its home or the house's far side; to its kill, the snares, the door it goes right up)
  const kill = Math.abs(dr.x - home) < WC.huntRange && (dr.alive || dr.meat > 0);
  // round the house: on round it
  if (wf.round === 1 && wf.z !== null) {
    circle(w, dt);
    return;
  }
  // out looking for food
  if (wf.round === 3) {
    forage(w, dt, go);
    return;
  }
  const settle = wf.round < 0 && !kill ? WC.roam : 0;
  if (Math.abs(wf.x - anchor) > settle + (settle ? 0.5 : 0.15)) {
    if (wf.mode !== 'back') wf.mode = 'go';
    // (and home after its round at the house, at a walk, as it came: 2026-12-08, Oleg, "after doing 1 lap of the house wolf
    // starts running back ... more natural if he slowly returns to his feeding ground")
    const slow = wf.mode === 'back' || wf.homeward || (wf.round === 1 && Math.abs(wf.x - anchor) < WC.walkUp);
    wf.lope = !slow;
    go(anchor, slow ? WC.walk : WC.lope);
    return;
  }
  if (['back', 'go', 'stalk'].includes(wf.mode)) wf.mode = 'idle';
  wf.homeward = false;
  // the snares: a hare, if it's had none tonight, eaten there; else a sniff about them; then on to the house
  if (wf.round === 0) {
    if (wf.mode !== 'eat' && wf.mode !== 'sniff') {
      // (the hare out of the snare as it starts on it)
      const hare = w.snares.catch > 0 && !wf.ateHare;
      Object.assign(wf, { mode: hare ? 'eat' : 'sniff', task: hare ? WC.eatSec : WC.sniffSec / 2, dir: Math.sign(A.snares - wf.x) || -1 });
      if (hare) {
        w.snares.catch--;
        wf.ateHare = true;
        emit(w, 'wolf_hare');
        first(w, 'first_wolf_hare');
      }
    }
    wf.walking = false;
    wf.task -= dt;
    // (then on looking for food, if it hasn't been round the house yet; else its next quarry)
    if (wf.task <= 0) Object.assign(wf, { mode: 'idle', round: wf.foraged ? 2 : 3, base: wf.x, trail: 0 });
    return;
  }
  // at the house's door: off round the house, from the door
  if (wf.round === 1) {
    // (a fresh time round: its laps counted from here)
    Object.assign(wf, { z: WC.z, leg: 0, lap: 0, mode: 'circle', spared: [], foraged: true });
    circle(w, dt);
    return;
  }
  // its next quarry: anyone outdoors, the hares, its kill, whichever is nearest; its kill with anyone out past it (it would
  // drive them off from home), round the house again, so they can slip in behind it
  if (wf.round === 2) {
    const q = wolfPick(w);
    if (q.kind === 'human') {
      Object.assign(wf, { mode: 'stalk', target: q.who, base: wf.x, howl: 0 });
      emit(w, 'growl');
      startle(w, q.who);
      first(w, 'first_stalked');
    } else if (q.kind === 'hares') wf.round = 0;
    else if (PEOPLE.some((who) => outdoors(personOf(w, who)) && personOf(w, who).x > wf.x)) Object.assign(wf, { round: 1, lap: 0 });
    else Object.assign(wf, { round: -1, homeward: true });
    return;
  }
  // by day: feeding on its kill, a bite at a time; with none left, pacing about its home
  if (!dr.alive && dr.meat > 0 && Math.abs(dr.x - home) < WC.huntRange) {
    wf.mode = 'feed';
    wf.walking = false;
    wf.dir = Math.sign(dr.x - wf.x) || wf.dir;
    wf.biteT += dt;
    // (its bites spread over what's left of the day, so the kill lasts till dusk, and it sets off at nightfall: 2026-12-08,
    // Oleg, "make the kill last until dusk"; by night, a bite every biteSec)
    const pf = phaseOf(w.t), left = pf.name === 'day' ? CFG.cycle.day - pf.into : pf.name === 'dawn' ? CFG.cycle.dawn - pf.into + CFG.cycle.day : 0;
    if (wf.biteT >= Math.max(WC.biteSec, (left + wf.biteT) / Math.max(1, dr.meat))) {
      wf.biteT = 0;
      dr.meat = Math.max(0, dr.meat - 1);
    }
    return;
  }
  // its kill eaten up (and no deer to run down, and not shot today): off looking for food, the house once; after that,
  // the hares if any come into the snares; else resting about its home
  // (not till someone has seen it out in the valley: it never comes to the house, nor the snares, first: 2026-12-07, Oleg,
  // "wolf shouldnt come to the house before player first sees him")
  if (wf.round < 0 && !wf.spooked && !kill && w.done.first_wolf_seen) {
    if (!wf.foraged) {
      Object.assign(wf, { round: 3, mode: 'roam', trail: 0, chased: false });
      return;
    }
    if (w.snares.set && w.snares.catch > 0 && !wf.ateHare) {
      wf.round = 0;
      return;
    }
  }
  wf.mode = 'rest';
  // (at night about its home, a howl now and then, heard from the house: 2026-12-07, Oleg, "wolf should still howl at night
  // to keep the atmosphere tense"; its own clock, not the winter's dice)
  if (ph === 'night' || ph === 'dusk') {
    wf.howlT = (Number.isFinite(wf.howlT) ? wf.howlT : 8) - dt;
    if (wf.howlT <= 0) {
      const [lo, hi] = WC.farHowl;
      wf.howlT = lo + ((w.t * 7.31) % (hi - lo));
      Object.assign(wf, { howl: WC.howlSec, walking: false });
      emit(w, 'howl', { far: true });
      return;
    }
  }
  wander(w, wf, home, WC.roam, WC.walk, dt);
}
// out looking for food (2026-12-07, Oleg): at a walk with its nose down, a sniff at the snow every so often, for the
// nearest of the hares in the snares (if any are in them; it smells them) and the house; there, the hares eaten or round
// the house
function forage(w, dt, go) {
  const wf = w.wolf, WC = CFG.wolf, snares = A.snares + WC.atSnares;
  const to = forageTo(w);
  if (wf.mode === 'sniff') {
    wf.walking = false;
    wf.task -= dt;
    if (wf.task <= 0) wf.mode = 'roam';
    return;
  }
  wf.mode = 'roam';
  const x0 = wf.x;
  if (go(to, wf.chased ? WC.prowl : WC.walk)) {
    Object.assign(wf, { round: to === snares ? 0 : 1, mode: 'idle', walking: false });
    return;
  }
  wf.trail += Math.abs(wf.x - x0);
  // (after whoever it chased this time out got in: no more sniffing about, it knows where they went; on at its prowl)
  wf.prowl = !!wf.chased && wf.walking;
  if (!wf.chased && wf.trail >= WC.sniffEvery) Object.assign(wf, { trail: 0, mode: 'sniff', task: WC.sniffStop, walking: false });
}
function stepWild(w, dt) {
  for (const who of PEOPLE) {
    const p = personOf(w, who);
    if (p.scared > 0) p.scared = Math.max(0, p.scared - dt);
  }
  // the wolf (stepWolf), and what anyone outdoors does about it
  const wf = w.wolf, WC = CFG.wolf, n0 = w.events.length;
  stepWolf(w, dt);
  wf.alert = wf.mode === 'stalk';
  // (a growl or a snarl heard just now: indoors they shake for a moment, 2026-12-08)
  wf.growlT = w.events.slice(n0).some((e) => e.type === 'snarl' || e.type === 'growl') ? 1.6 : Math.max(0, (wf.growlT || 0) - dt);
  {
    // (seeing it: anyone outside with it ahead of them within sight, or near enough to notice it anyway, is scared of it,
    // Luka with his shotgun too, while it stays in sight (a little further, once seen); at first sight they stop a moment,
    // turned to it (startle), and towards it they creep: 2026-12-06, Oleg, "make luka scared when wolf get in his eyesight";
    // in a snowstorm it's seen only nearer; not as it runs off from a shot)
    const sight = WC.sight + (CFG.storm.sight - WC.sight) * w.storm.k;
    for (const who of PEOPLE) {
      const p = personOf(w, who);
      // (not Luka with his rifle: no wary crouch, no creeping towards it: 2026-12-22, Oleg; nobody once it's gone)
      if (wf.run || wf.gone || p.floor || p.stairs || p.sleep || inside(p.x)) continue;
      if (who === 'hero' && armedHero(w)) { if (!w.done.first_wolf_seen && Math.abs(p.x - wf.x) < sight) first(w, 'first_wolf_seen'); p.scared = 0; continue; }
      const d = Math.abs(p.x - wf.x), was = p.scared > 0;
      if (!(d < (was ? sight + 2 : sight) && (was || d < WC.near || Math.sign(wf.x - p.x) === p.dir))) continue;
      if (!was) first(w, 'first_wolf_seen');
      p.scared = Math.max(p.scared, WC.scaredSec);
    }
    // (too near it, anyone but Luka with his shotgun is scared and runs back the way they came: 2026-12-05, Oleg, "without
    // one luka would be scared and run away from the wolf"; not while it runs off itself)
    for (const who of PEOPLE) {
      const p = personOf(w, who);
      // (Luka with his rifle too, once it comes at him after a stand-off, unless he's taking the shot: 2026-12-22, Oleg)
      const armed = who === 'hero' && armedHero(w), hounded = armed && wf.hound && wf.target === 'hero';
      if (wf.run || wf.gone || (armed && !hounded) || p.floor || p.stairs || p.sleep || inside(p.x) || roundHouse(wf.x) || Math.abs(p.x - wf.x) >= WC.scare) continue;
      if (hounded && ((p.order && p.order.use === 'wolf') || (p.task && p.task.id === 'wolf'))) continue;
      if (!armed) p.scared = WC.scaredSec;
      // (a startle cut short: they run)
      p.startle = Math.min(p.startle || 0, 0.3);
      // (running already, or opening the shut door on the way: sent running again every moment, the door never opened and
      // he froze outside it: 2026-12-07)
      if ((p.order && p.order.flee) || (p.pend && p.pend.flee)) continue;
      const away = Math.sign(p.x - wf.x) || -1;
      orderPerson(w, who, { x: wf.x + away * (WC.scare + WC.flee), auto: true });
      if (p.order) p.order.flee = true;
      emit(w, 'scared', { who });
      first(w, 'first_scared');
    }
  }
  // the deer: grazing about its spot, standing to look at anyone near, trotting off from anyone close (not while Luka
  // takes aim at it)
  const dr = w.deer, DC = CFG.deer;
  // (run down by the wolf: away from it for its life once it rushes, till it's caught)
  if (dr.alive && wf.mode === 'hunt' && wf.rush) {
    const away = Math.sign(dr.x - wf.x) || 1;
    Object.assign(dr, { run: true, walking: true, alert: false, dir: away });
    dr.x = Math.max(A.lodgeR + 4, Math.min(A.wild, dr.x + away * DC.flee * dt));
    dr.to = dr.x;
  } else if (dr.alive) {
    const ground = Number.isFinite(dr.home) ? dr.home : dr.x;
    const [near, d] = nearest(w, dr.x);
    const aimed = w.hero.task && w.hero.task.id === 'deer';
    if (near && d < DC.shy && !aimed && !dr.run) {
      const away = Math.sign(dr.x - personOf(w, near).x) || 1;
      dr.to = Math.max(ground - DC.roam, Math.min(ground + DC.roam, dr.x + away * 7));
      // (cornered at the end of its ground: the other way, past them)
      if (Math.abs(dr.to - dr.x) < 2) dr.to = Math.max(ground - DC.roam, Math.min(ground + DC.roam, dr.x - away * 9));
      dr.run = true;
    }
    dr.alert = !!near && d < DC.notice && !dr.run;
    if (dr.run) {
      const gap = dr.to - dr.x;
      dr.walking = true;
      dr.dir = Math.sign(gap) || dr.dir;
      dr.x += Math.sign(gap) * Math.min(Math.abs(gap), DC.trot * dt);
      if (Math.abs(gap) < 0.05) { dr.run = false; dr.walking = false; dr.clock = 2; }
    } else if ((dr.alert || aimed) && near) {
      dr.walking = false;
      dr.to = dr.x;
      dr.dir = Math.sign(personOf(w, near).x - dr.x) || dr.dir;
    } else wander(w, dr, ground, DC.roam, DC.walk, dt);
  }
}

// the door shuts behind whoever went through it, once the doorway has been clear a moment: nobody has to go back and shut
// it, and there's no door button (2026-12-08, Oleg's simplify pass: the open door after every trip was the baseline play
// test's top complaint; This War of Mine has no door chore either). It stood open till someone shut it before, and with
// the wolf near, the nearest one indoors went and shut it.
const DOORWAY = 1.3, DOOR_CLEAR = 0.6;
function stepDoor(w, dt) {
  const d = w.door;
  d.closer = null;
  if (!d.open) {
    d.clear = 0;
    return;
  }
  // (only someone going through holds it: someone standing still in the doorway doesn't, or the door stood open all night
  // with Pip left there: the rerun play test, 2026-12-08)
  const inWay = PEOPLE.some((who) => {
    const p = personOf(w, who);
    return (!p.floor && !p.stairs && Math.abs(p.x - A.door) < DOORWAY && (p.walking || !!p.order)) || (p.task && p.task.id === 'door');
  });
  d.clear = inWay ? 0 : (d.clear || 0) + dt;
  if (d.clear >= DOOR_CLEAR) {
    d.open = false;
    d.clear = 0;
    emit(w, 'door_shut');
  }
}
// one at a time at the water barrel, the table, a bed (2026-12-07, Oleg: "characters are using the water barel, dining
// table and bed simoultaniously - only 1 char should be using at a time"): who else is at it, or asleep in it
// (and lighting or feeding the fire: 2026-12-07, Oleg, "starting fire or feeding fire does not follow the 1 person per object
// rule - when freezing all chars decided to interact with the fire"; the pot at it has its own one stirring)
export function takenBy(w, id, who, how) {
  if (id === 'hearth') return how === 'feed' ? PEOPLE.find((o) => o !== who && fireJob(personOf(w, o).task)) || null : null;
  const bed = id.startsWith('spot:') && w.spots[id.slice(5)] === 'bed';
  if (id !== 'barrel' && id !== 'table' && !bed) return null;
  return PEOPLE.find((o) => o !== who && ((personOf(w, o).task && personOf(w, o).task.id === id) || (bed && personOf(w, o).sleep === id.slice(5)))) || null;
}

// the sky between storms: sunny and cloudy spells, the clouds gathering before a snowstorm and staying while it blows
// (2026-12-07, Oleg: the HUD names the weather)
function stepWeather(w, dt) {
  const s = w.weather, W = CFG.weather;
  s.next -= dt;
  if (s.next <= 0) {
    s.seed = (s.seed * 16807) % 2147483647;
    const [lo, hi] = W.spell;
    s.cloudy = !s.cloudy;
    s.next = lo + ((s.seed - 1) / 2147483646) * (hi - lo);
  }
  const want = s.cloudy || w.storm.left > 0 || w.storm.next < W.before ? 1 : 0;
  s.c = Math.max(0, Math.min(1, s.c + Math.sign(want - s.c) * Math.min(Math.abs(want - s.c), dt / W.ease)));
}
// what the weather is, for the HUD: a snowstorm blowing, cloudy, or clear (sunny by day)
export const weatherOf = (w) => (w.storm.left > 0 || w.storm.k > 0.4 ? 'storm' : w.weather.c > 0.5 ? 'cloudy' : 'clear');

// snowstorms (2026-12-06, Oleg: "add snowstorms to the game to make it more immersive"): one builds up, blows a while and
// dies down, then the next comes some minutes later
export function startStorm(w) {
  const s = w.storm, S = CFG.storm, [lo, hi] = S.last;
  s.left = lo + rnd(w) * (hi - lo);
  // (no gust blowing the door open any more: 2026-12-08, the simplify pass; its dice still rolled)
  if (rnd(w) < S.gust) rnd(w);
  s.gustAt = null;
  emit(w, 'storm');
  first(w, 'first_storm');
}
function stepStorm(w, dt) {
  const s = w.storm, S = CFG.storm;
  if (s.left > 0) {
    s.left = Math.max(0, s.left - dt);
    s.k = Math.min(1, s.k + dt / S.ramp);
    if (s.left === 0) {
      const [lo, hi] = S.gap;
      s.next = lo + rnd(w) * (hi - lo);
      emit(w, 'storm_end');
    }
  } else {
    s.k = Math.max(0, s.k - dt / S.ramp);
    s.next -= dt;
    if (s.next <= 0) startStorm(w);
  }
}

// sleeping: a step less tired every so often, up again once Rested (or when the bed's gone)
function stepSleep(w, dt) {
  for (const who of PEOPLE) {
    const p = personOf(w, who);
    if (!p.sleep) continue;
    if (w.spots[p.sleep] !== 'bed') {
      p.sleep = null;
      continue;
    }
    p.sleepT = (p.sleepT || 0) + dt;
    if (p.sleepT < CFG.sleep.secPerStep) continue;
    p.sleepT = 0;
    p.needs.tired = Math.max(0, p.needs.tired - 1);
    if (p.needs.tired === 0) {
      p.sleep = null;
      emit(w, 'woke', { who });
      first(w, 'first_rested');
    }
  }
}

// what the save keeps (everything but the passing events)
export const snapshot = (w) => {
  const { events, ...keep } = w;
  return keep;
};
