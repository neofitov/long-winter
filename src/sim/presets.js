// A starting point for each part of the game (2026-12-08, Oleg: "slice the testing and fixing work into smaller parts";
// 2026-12-13, Oleg: "i want to cover the intro as its own preset and collect agent play testers feedback on it only -
// same goes for all other parts of the game we have currently or add in the future"; docs/parts.md). A part's test, by
// Oleg or the play testers (playtests/briefs.py), starts where its part starts.
// (2026-12-22, Oleg: "after writing the stroy scripting lets revise the testing presets for me and the test agents to be
// able to properly qa the game": one for each chapter of docs/story-script.md, each in the morning with Luka at home,
// the quest now the chapter's first, what the chapter needs and no more in the house)
//   intro      the opening: a new winter at its story page (shown even with ?playtest).
//   tutorial   Chapter 1, the first fire: a new winter past the story page, the guide at "Light the fire".
//   tour-done  Chapter 1's end: day 1 just before dusk, the first day's six quests done (the fire with its wood, the
//              window, the workbench, tins and scrap, the snares, water); "Hare stew" next.
//   day2       Chapter 2, the house: day 2's morning, the stew cooked; "A proper bed" next, then the stairs, Ana's bed and
//              her rocking chair.
//   cabin      Chapter 3, the hunter's cabin: day 3's morning, the house done, 1 scrap at home; "A lockpick" next, then
//              the cabin: the rifle, and the wolf's first sight of Luka, after him to the house.
//   rifle      Chapter 4, the rifle and the wolf: day 4's morning, the broken rifle and 2 bullets home, 2 scrap at home;
//              "Mend the rifle" next (a quarter day), then "Drive off the wolf".
//   wolf       Chapter 4's second half: day 4's morning, the rifle mended, 2 bullets; the wolf alive, eating its kill by
//              its home; "Drive off the wolf" now. For the stand-off and the shot (2026-12-22, Oleg: "is there a preset
//              with the rifle already made and the wolf alive so i can test the standoff").
//   jacket     Chapter 5, the jacket: day 5's morning, the wolf gone, the rifle and 1 bullet, a log and a scrap at home;
//              "A hunting knife" next, then the deer and Ana's jacket (a quarter day).
//   road       Chapter 6, the road: day 6's morning, Luka in Ana's jacket; "The road over the pass" next: the road sign,
//              Travel, the end of the first chapter.
// (No 'late' any more: the days after every quest were the end screen's, 2026-12-22.)
// Each runs a new winter forward to its time with everyone kept indoors, warm and fed (so the wolf, the deer, the weather
// and the dice are where a winter's own clock puts them), then sets what the player would have done by then.
import { CFG, CYCLE } from '../config.js';
import { step, PEOPLE, personOf } from './world.js';
import { FIRST_DAY, QUESTS } from './quests.js';

export const PRESETS = ['intro', 'tutorial', 'tour-done', 'day2', 'cabin', 'rifle', 'wolf', 'jacket', 'road', 'needs'];

// the winter's clock run on to t, nobody going out, nobody in need, the fire kept going
function runTo(w, t) {
  const dt = 0.05;
  while (w.t < t) {
    for (const who of PEOPLE) {
      const p = personOf(w, who);
      Object.assign(p.needs, { hunger: 1, thirst: 1, tired: 1 });
      p.warmth = Math.max(p.warmth, 80);
      p.auto = null;
    }
    Object.assign(w.fire, { lit: true, fuel: Math.max(w.fire.fuel, 3) });
    step(w, dt);
  }
  w.events.length = 0;
}

// the quests in the diary done, as their guide would have left them
function questsDone(w, ids) {
  const q = w.quest;
  for (const id of ids) {
    if (!q.log.includes(id)) q.log.push(id);
    q.days[id] = 1;
    const quest = QUESTS.find((x) => x.id === id);
    if (quest && quest.steps) q.at[id] = quest.steps.length;
  }
  q.guide = 'done';
}
// (every quest before this one)
const upTo = (id) => QUESTS.slice(0, QUESTS.findIndex((q) => q.id === id)).map((q) => q.id);

const done = (w, keys) => { for (const k of keys) if (!w.done[k]) w.done[k] = +w.played.toFixed(1); };

// the first day's work, as tour-done leaves it: the window boarded, the workbench, the snares set, the crate's tins home
function firstDay(w) {
  w.window = true;
  w.windowAt = 0;
  w.workbench = 1;
  // (on its build spot, the workshop corner: 2026-12-22)
  w.spots.shop = 'workbench';
  w.drift = 0;
  Object.assign(w.snares, { set: true, catch: 0, dawns: Math.max(w.snares.dawns || 0, 0) });
  Object.assign(w.crate, { shown: true, taken: true, cans: 0 });
  w.quest.tally.scrap = Math.max(w.quest.tally.scrap || 0, 1);
  done(w, ['hearth_lit', 'first_wish', 'first_meal', 'first_trip', 'first_split', 'window_boarded', 'workbench_built', 'first_scrap', 'first_crate', 'snares_set']);
}
// the house's work, as the house chapter leaves it: two beds, the stairs mended, Ana's rocking chair
function house(w) {
  w.stairsFixed = true;
  Object.assign(w.spots, { corner: 'bed', bunkL: 'bed', storeL: 'rocker' });
  done(w, ['first_catch', 'first_stew', 'stairs_fixed', 'first_furniture', 'first_night_survived']);
}
// (Luka at home by the fire, the others too, free, the packs empty)
function home(w) {
  const at = { hero: CFG.at.hearth + 1.6, ana: CFG.at.chair, pip: CFG.at.hearth + 3 };
  for (const who of PEOPLE) {
    const p = personOf(w, who);
    // (and nothing they were going to look at on the way: 2026-12-13)
    Object.assign(p, { x: at[who], floor: 0, stairs: null, order: null, task: null, sleep: null, tend: null, auto: null, attend: null, wanderT: 4 + 3 * PEOPLE.indexOf(who), knit: false });
    if ('to' in p) p.to = at[who];
    if ('pack' in p) p.pack = {};
  }
  w.hero.warmth = Math.max(w.hero.warmth, 90);
}

export function applyPreset(w, name) {
  // (the start of a new winter, as it is: main.js shows the story page, or starts the guide)
  if (name === 'intro' || name === 'tutorial') return true;
  if (name === 'tour-done') {
    runTo(w, CFG.cycle.day - 12);
    questsDone(w, FIRST_DAY.map((x) => x.id));
    // (the crate's 3 tins home, one eaten and made into the snares' wire; its strip of scrap for the lockpick; no stew yet)
    Object.assign(w.store, { logs: 2, firewood: 3, snow: 0, water: 2, stew: 0, meat: 0, cans: 2, empty: 0, scrap: 1 });
    Object.assign(w.fire, { lit: true, fuel: 4 });
    firstDay(w);
    Object.assign(w.snares, { set: true, catch: 0, dawns: 0 });
  } else if (name === 'day2') {
    runTo(w, CYCLE + CFG.startDayTime);
    questsDone(w, upTo('workshop'));
    // (the bed first now, then the stew: no stew cooked yet, so its quest is the cook's to do: 2026-12-22, Oleg)
    Object.assign(w.store, { logs: 1, firewood: 3, snow: 0, water: 2, stew: 0, meat: 0, cans: 2, empty: 0, scrap: 1 });
    Object.assign(w.fire, { lit: true, fuel: 4 });
    firstDay(w);
    done(w, ['first_night_survived']);
  } else if (name === 'cabin') {
    runTo(w, 2 * CYCLE + CFG.startDayTime);
    questsDone(w, upTo('lockpick'));
    // (the crate's tins eaten since; its strip of scrap for the lockpick)
    Object.assign(w.store, { logs: 3, firewood: 5, snow: 0, water: 3, stew: 2, meat: 0, cans: 0, empty: 1, scrap: 1 });
    Object.assign(w.fire, { lit: true, fuel: 4 });
    firstDay(w);
    house(w);
  } else if (name === 'rifle') {
    runTo(w, 3 * CYCLE + CFG.startDayTime);
    questsDone(w, upTo('rifle'));
    // (the cabin's 3 scrap brought home: the rifle's and the knife's, and its 3 tins, 2026-12-22)
    Object.assign(w.store, { logs: 3, firewood: 5, snow: 0, water: 3, stew: 2, meat: 0, cans: 3, empty: 0, scrap: 3 });
    Object.assign(w.fire, { lit: true, fuel: 4 });
    firstDay(w);
    house(w);
    // (the cabin searched: the broken rifle and its 2 bullets; the wolf has seen him, been to the house in the night)
    Object.assign(w.cabin, { taken: true, cans: 0 });
    Object.assign(w.hero, { lockpick: true, rifle: true, gun: false, shells: CFG.cabin.bullets });
    done(w, ['lockpick_made', 'cabin_found', 'first_wolf_seen']);
  } else if (name === 'wolf') {
    runTo(w, 3 * CYCLE + CFG.startDayTime);
    questsDone(w, upTo('wolf'));
    Object.assign(w.store, { logs: 3, firewood: 5, snow: 0, water: 3, stew: 2, meat: 0, cans: 3, empty: 0, scrap: 1 });
    Object.assign(w.fire, { lit: true, fuel: 4 });
    firstDay(w);
    house(w);
    Object.assign(w.cabin, { taken: true, cans: 0 });
    // (the rifle mended, its 2 bullets)
    Object.assign(w.hero, { lockpick: true, rifle: false, gun: true, shells: CFG.cabin.bullets });
    Object.assign(w.rifleFix, { t: CFG.rifle.sec, paid: true });
    // (the wolf at its home, eating the deer it killed this morning: it guards it by day, comes to the house by night)
    const home = CFG.wolf.homes[0], kx = home - CFG.wolf.atKill;
    Object.assign(w.deer, { alive: false, meat: CFG.wolf.kill, hide: CFG.deer.hide, x: kx, to: kx, home: kx, walking: false, run: false, alert: false, shot: false });
    Object.assign(w.wolf, { pushed: 0, gone: false, spooked: false, run: false, hit: 0, x: home, to: home, mode: 'feed', biteT: 0, round: -1, target: null, z: null, alarm: null,
      watch: 0, calm: 0, howl: 0, offNights: 0, keepAway: false, turned: false, hound: false, standT: 0, spared: [] });
    done(w, ['lockpick_made', 'cabin_found', 'first_wolf_seen', 'rifle_fixed']);
  } else if (name === 'jacket') {
    runTo(w, 4 * CYCLE + CFG.startDayTime);
    questsDone(w, upTo('knife'));
    Object.assign(w.store, { logs: 4, firewood: 6, snow: 0, water: 3, stew: 2, meat: 0, cans: 0, empty: 0, scrap: 1, hide: 0 });
    Object.assign(w.fire, { lit: true, fuel: 4 });
    firstDay(w);
    house(w);
    Object.assign(w.cabin, { taken: true, cans: 0 });
    Object.assign(w.hero, { lockpick: true, rifle: false, gun: true, shells: CFG.cabin.bullets - 1 });
    Object.assign(w.rifleFix, { t: CFG.rifle.sec, paid: true });
    // (the wolf wounded and gone; its kill by its old home, with its hide: no new deer comes now, 2026-12-22, Oleg)
    const away = CFG.wolf.homes[1];
    Object.assign(w.wolf, { pushed: 1, gone: true, spooked: true, run: false, hit: 0, x: away, to: away, mode: 'rest', round: -1, target: null, z: null, alarm: null, watch: 0 });
    const dx = CFG.wolf.homes[0] - CFG.wolf.atKill;
    Object.assign(w.deer, { alive: false, meat: 2, hide: CFG.deer.hide, x: dx, to: dx, home: dx, walking: false, run: false, alert: false, shot: false });
    Object.assign(w.jacket, { t: 0, paid: false, done: false });
    done(w, ['lockpick_made', 'cabin_found', 'first_wolf_seen', 'rifle_fixed', 'wolf_shot']);
  } else if (name === 'road') {
    runTo(w, 5 * CYCLE + CFG.startDayTime);
    questsDone(w, upTo('road'));
    Object.assign(w.store, { logs: 4, firewood: 6, snow: 0, water: 3, stew: 3, meat: 1, cans: 0, empty: 0, scrap: 0, hide: 0 });
    Object.assign(w.fire, { lit: true, fuel: 4 });
    firstDay(w);
    house(w);
    Object.assign(w.cabin, { taken: true, cans: 0 });
    Object.assign(w.hero, { lockpick: true, knife: true, rifle: false, gun: true, shells: 0 });
    Object.assign(w.rifleFix, { t: CFG.rifle.sec, paid: true });
    const away = CFG.wolf.homes[1];
    Object.assign(w.wolf, { pushed: 1, gone: true, spooked: true, run: false, hit: 0, x: away, to: away, mode: 'rest', round: -1, target: null, z: null, alarm: null, watch: 0 });
    Object.assign(w.jacket, { t: CFG.jacket.sec, paid: true, done: true });
    // (the wolf's kill skinned, sunk into the snow: no new deer comes once the wolf is gone, 2026-12-22, Oleg)
    const rx = CFG.wolf.homes[0] - CFG.wolf.atKill;
    Object.assign(w.deer, { alive: false, meat: 0, hide: 0, x: rx, to: rx, home: rx, walking: false, run: false, alert: false, shot: false });
    done(w, ['lockpick_made', 'cabin_found', 'first_wolf_seen', 'rifle_fixed', 'wolf_shot', 'knife_made', 'first_hide', 'jacket_done']);
  } else if (name === 'needs') {
    // (every need at its worst, for trying them out: very hungry, very thirsty, very tired, cold, all three; nothing in the
    // house to see to them, no food, no water, no snow, no bed, so they last; the fire lit, wood by it: 2026-12-22, Oleg,
    // "give me preset with all status depleted so i can test them")
    runTo(w, CYCLE + CFG.startDayTime);
    questsDone(w, upTo('workshop'));
    Object.assign(w.store, { logs: 6, firewood: 6, snow: 0, water: 0, stew: 0, meat: 0, cans: 0, empty: 0, scrap: 1 });
    Object.assign(w.fire, { lit: true, fuel: 4 });
    firstDay(w);
    Object.assign(w.snares, { set: true, catch: 0 });
    home(w);
    for (const who of PEOPLE) {
      const p = personOf(w, who);
      Object.assign(p.needs, { hunger: 3, thirst: 3, tired: 3 });
      p.warmth = 45;
    }
    return true;
  } else return false;
  home(w);
  return true;
}
