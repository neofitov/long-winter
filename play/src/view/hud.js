// The words-free overlay: the warmth bar, the hunger bowl, nights held and nights to spring, what's in store, action
// icons over things near Luka, wish bubbles, the fire meter, the build card, and the frost when you're cold. Plain DOM
// over the canvas, placed each frame from world positions (scene.toScreen). (No glowing goal and no hints since
// 2026-12-05: Oleg, "remove the hint system ... totally useless".)
import { CFG } from '../config.js';
import { thingX, inside, phaseOf, dayOf, weatherOf, howOf, thingFloor, spotOpen, spotItems, spotBuildable, benchAt, benchX, PEOPLE, personOf, packUsed, packOf, packCap, hearthLack, benchLack, chilled, wantsFire, fireLeak, wolfKeepsIn, wolfGrowls, feedRoom, feedAvail, splitAvail, jacketLack, snaresLack, workPace, freeBed, urgentNeed } from '../sim/world.js';
import { SPOT_Z } from './lodge.js';
import { pic, VERB, workbenchPic, bedPic, rockerPic, skyPic, calendarPic, SKY_NAME } from './icons.js';
import { FLOOR, ATTIC_Y } from './lodge.js';

const A = CFG.at;
const el = (tag, cls, parent = document.body, html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.innerHTML = html;
  parent.appendChild(e);
  return e;
};

// (things in store as pictures: the firewood's emoji, an axe, read as "3 axes": Oleg, 2026-12-05)
// (and empty tins, for scrap at the workbench, and deer hides, for Ana's jacket: 2026-12-20)
const KINDS = ['logs', 'firewood', 'snow', 'water', 'scrap', 'empty', 'meat', 'hide', 'stew', 'cans'];
// the things that show an action icon when Luka is near, or the mouse is over them (TWoM, the Roblox build's prompts)
// (and the build spots, the ground floor's and the attic's: 2026-12-05)
const SPOTS = CFG.spots.map((s) => `spot:${s.id}`);
// (and past the crate the wolf, the hunter's cabin and the deer: 2026-12-05, the wolf gate)
// (no door: it opens as anyone walks into it and shuts behind them: 2026-12-08, Oleg's simplify pass)
// (and the road sign out of the valley: 2026-12-22)
const ACTS = ['hearth', 'barrel', 'table', 'window', 'block', 'workbench', 'snowPile', 'pine', 'crate', 'snares', 'wolf', 'cabin', 'deer', 'sign', 'stairs', ...SPOTS];
// (things shot from range: their icon over the animal, shown from as far as he shoots)
// (the deer is the wolf's now, only its meat Luka's to take, from close by: 2026-12-07)
const RANGED = ['wolf'];
// (Ana's first wish shows water, what Luka really brings her from the melted snow: 2026-12-05, Oleg; it showed coffee)
const WISH = { tea: pic('water', 28), stew: pic('stew', 28), snowman: '⛄', chair: '🪑' };
// the people (2026-12-05: This War of Mine's bios, from the cast: docs/style/people-style.md)
const BIO = {
  hero: { name: 'Luka', age: '38, the carpenter', skills: 'Builds and mends at the workbench, chops wood, sets snares, shoots and skins once he has a rifle and a knife', story: "Ana's son and Pip's father. He goes out into the cold so the others don't have to, and in the evenings he whittles toys for Pip." },
  ana: { name: 'Ana', age: '74, retired schoolteacher', skills: 'Keeps the hearth, cooks, sews in her rocking chair', story: 'A knitter who hums by the fire and tells stories of the winters before. She needs her chair by the stove, and something warm to drink.' },
  pip: { name: 'Pip', age: '8, a bright spark', skills: 'Brings snow, makes water, fetches hares and tins', story: "Luka's son. He keeps his treasures on the windowsill, runs from room to room, and doesn't like the dark." },
};
// statuses, the Roblox build's words and colours: only what's off (hunger, thirst, tiredness) and the cold
// (what the top of each means: they see to it themselves: 2026-12-05, Oleg; no status slows anyone any more)
const ST = {
  // (no Well fed: 2026-12-07, Oleg, "remove the well fed and scared statuses")
  hunger: { 2: ['🍖 Hungry', 'rgb(150,108,40)'], 3: ['🍖 Very hungry', 'rgb(176,80,32)', 'the cold gets in twice as fast outside, carries half a pack; goes to eat by themselves, if there is food'] },
  thirst: { 2: ['💧 Thirsty', 'rgb(60,110,160)', 'drinks by themselves, if there is water in the barrel'], 3: ['💧 Very thirsty', 'rgb(40,80,170)', 'drinks by themselves; melts snow for it if the barrel is empty; outside, stops to eat snow, and it chills them'] },
  // (no Rested: 2026-12-07, Oleg, "remove the rested status")
  tired: { 2: ['💤 Tired', 'rgb(96,84,120)'], 3: ['💤 Very tired', 'rgb(120,72,120)', 'works at half speed, goes no further than the snares; goes to bed by themselves, if a bed is free'] },
};
function statuses(w, who) {
  const p = personOf(w, who), out = [];
  // (only what's wrong, and only the cold, hunger, thirst and tiredness: no Scared, Asleep, Knitting, Making water, Cooking
  // or "going to eat" any more: 2026-12-07, Oleg, "in the status bar only the negative status to remain related to sleeping,
  // feeding, drinking, cold - nothing else")
  // (everyone's warmth, since anyone can go out; and Cold in a cold house too, the same for all three: 2026-12-07, Oleg,
  // Ana and Pip shivered while Luka's card said nothing)
  const c = chilled(w, who);
  // (no Frozen chip: Freezing to the end of it: 2026-12-08, Oleg, "remove the frozen status")
  if (c >= 2) out.push({ text: '❄️ Freezing', color: 'rgb(40,90,170)', means: 'runs home to the fire, and won\'t go out' });
  else if (c === 1) out.push({ text: '❄️ Cold', color: 'rgb(70,110,150)', means: w.fire.lit ? 'warmth runs out outside' : 'the fire is out' });
  for (const need of ['hunger', 'thirst', 'tired']) {
    const s = ST[need][p.needs[need]];
    if (s) out.push({ text: s[0], color: s[1], means: s[2] || '' });
  }
  return out;
}
// what each one thinks, in a short sentence of their own, by what matters most to them now; it takes turns with their wish
// bubble (2026-12-07, Oleg: "add thinking indicators to rotate with the wishes bubles where character says what he thinks
// in a short sentence for example - I should get something to eat, I am haven't slep in a while, Wolf is scary - I should
// run home! / etc think of more")
const SAYS = {
  wolf: { hero: 'The wolf! Back to the house, quick!', ana: 'The wolf is scary. I should run home!', pip: 'Wolf! I want to go home!' },
  wolfNear: { hero: "It's right outside... nobody open that door.", ana: 'Heaven help us, it can smell us in here.', pip: "I can hear it sniffing at the door!" },
  freezing: { hero: 'So cold... I must get to the fire.', ana: 'My old bones are freezing!', pip: "I can't feel my toes!" },
  fire: { hero: 'A fire first, or we all freeze.', ana: 'Brr! Someone light the fire, please.', pip: "It's so cold my nose hurts!" },
  thirst: { hero: 'I could drink a whole bucket.', ana: 'My mouth is as dry as old bread.', pip: "I'm sooo thirsty!" },
  // (at the worst step: what they'll do about it, or what's missing, the house having nothing for it: 2026-12-22, Oleg, "very
  // thirsty but they are commenting other stuff around the house instead of saying they are thirsty and what will they do")
  thirst3: {
    hero: (w) => (w.store.water > 0 ? "I'm parched. A cup from the barrel." : w.store.snow > 0 ? "I'm parched. I'll melt some snow." : "Not a drop of water in the house... out there, I'll eat snow."),
    ana: (w) => (w.store.water > 0 ? 'A cup of water, dear, before I faint.' : w.store.snow > 0 ? "I'll melt a little snow for a drink." : 'Not a drop of water, dear. Someone must fetch snow.'),
    pip: (w) => (w.store.water > 0 ? "I'm getting a drink!" : w.store.snow > 0 ? "I'll melt my snow for a drink!" : "No water! Send me to the snow pile!"),
  },
  hunger3: {
    hero: (w) => (w.store.stew > 0 || w.store.cans > 0 ? 'I need to eat, now.' : 'Nothing to eat in the house... the snares, maybe.'),
    ana: (w) => (w.store.stew > 0 || w.store.cans > 0 ? "I must eat something, dear." : w.store.meat > 0 && w.store.water > 0 ? "I'll cook that hare, we're all starving." : "Not a crumb. Bring me a hare and some water, and I'll make a stew."),
    pip: (w) => (w.store.stew > 0 || w.store.cans > 0 ? "I'm starving! Food!" : "I'm starving... are there hares in the snares?"),
  },
  tired3: {
    hero: (w) => (freeBed(w, 'hero') ? "Dead tired. To bed." : 'Dead tired, and no bed to lie in. I should build one.'),
    ana: (w) => (freeBed(w, 'ana') ? 'These old bones need my bed.' : 'No bed for these old bones... a bed, Luka, please.'),
    pip: (w) => (freeBed(w, 'pip') ? "I'm going to bed..." : "I'm so sleepy... where can I sleep?"),
  },
  hunger: { hero: 'I should get something to eat.', ana: 'A bowl of stew would do nicely.', pip: "My tummy's rumbling like a bear!" },
  tired: { hero: "I haven't slept in a while.", ana: 'These old bones need a bed.', pip: 'My eyes keep closing...' },
  coldOut: { hero: 'My fingers are going numb. Home soon.', ana: 'Too cold out here for an old woman.', pip: 'Brr! Time to go in!' },
  packFull: { hero: 'My pack is full. Time to head home.', pip: "My backpack's full! Time to go home." },
  hungerCold: { hero: "My belly's empty... the cold is getting right in.", ana: "I'm so hungry, dear, I can't get warm.", pip: "I'm so hungry I'm freezing!" },
  packHungry: { hero: 'Too hungry to carry more than this.', pip: "I can't carry any more, I'm too hungry..." },
  // (saying what to do about it: the testers heard the fire was dying and didn't know: play test 2026-12-22, Maya)
  fireLow: { hero: 'The fire is dying down. I should split more firewood.', ana: 'The fire needs feeding, dear: split logs at the block.', pip: 'The fire is getting small... Papa, split more wood!' },
  noWood: { hero: "We're nearly out of firewood.", ana: 'Not much firewood left by the hearth.' },
  storm: { hero: 'What a storm! Best stay near the fire.', ana: 'Listen to that wind howl.', pip: 'The whole house is shaking!' },
  howl: { hero: 'That wolf sounds hungry tonight.', ana: 'That wolf again... keep the door shut.', pip: 'Was that the wolf?!' },
  darkOut: { hero: "It's getting dark. Better not stay out long.", pip: "It's getting dark out here..." },
  window: { hero: 'That broken window lets the wind in. Boards!', ana: 'Such a draught from that window...', pip: 'The wind broke the window boards!' },
  snares: { hero: 'Maybe a hare in the snare by morning.', pip: 'I hope the snare catches a hare!' },
  idle: {
    // (a wish for something already built is left out: Luka still wished for a workbench to make beds with both built, the
    // play tests 2026-12-09)
    hero: ['We need more wood before nightfall.', 'Pip deserves a proper sled one day.', (w) => (w.workbench ? null : 'With a workbench I could make us beds.')],
    ana: ['This winter reminds me of when I was a girl.', (w) => (w.jacket.done ? null : Object.values(w.spots).includes('rocker') ? 'Bring me a deer hide, Luka, and I will sew you a jacket.' : 'With a rocking chair I could sew you a warm jacket, Luka.'), 'Your father loved winters like this, Luka.'],
    pip: ['Can we build a snowman tomorrow?', "I'm not afraid of the dark... much.", 'I wish I had a sled!'],
  },
};
// what they say about what's near them, idle at home (2026-12-07, Oleg: "comment on things near them (if there isnt
// something more important that occupies their mind)")
const NEAR = [
  { id: 'hearth', x: () => A.hearth, say: (w) => (!w.fire.lit ? { hero: 'A cold hearth is a sad thing.', ana: 'This hearth wants a fire.', pip: 'The fireplace is all dark...' }
    : w.fire.fuel < CFG.fire.cap * 0.3 ? { hero: 'The fire is getting low.', ana: 'Feed the fire soon, dear.', pip: 'The fire is getting tiny!' }
      : { hero: 'A good fire. That will hold a while.', ana: 'Nothing like a warm hearth.', pip: 'The fire is so pretty!' }) },
  { id: 'barrel', x: () => A.barrel, say: (w) => (w.store.water < 1 ? { hero: 'The water barrel is empty.', ana: 'Not a drop left in the barrel.', pip: 'The barrel is empty! I can fetch snow!' }
    : w.store.water >= 4 ? { hero: 'Plenty of water in the barrel.', ana: 'A full barrel. Good.', pip: 'Lots of water!' }
      : { hero: 'The barrel is getting low.', ana: 'We should melt more snow soon.', pip: 'Only a little water left.' }) },
  { id: 'table', x: () => A.table + 0.4, say: (w) => (w.store.stew > 0 ? { hero: 'Stew on the table. Good.', ana: 'A bowl of stew keeps us going.', pip: 'Mmm, stew for supper!' }
    : w.store.cans > 0 ? { hero: 'A few tins left on the table.', ana: 'Tins again...', pip: 'Tins! What is in them?' }
      : { hero: 'Not a crumb on the table.', ana: 'The table is bare...', pip: "There's nothing to eat..." }) },
  { id: 'window', x: () => A.window, say: (w) => (w.window ? { hero: 'Good strong boards on that window.', ana: 'No more draught from that window.', pip: "I can't see out any more!" }
    : { hero: 'That window needs boarding up.', ana: 'Brr, the wind comes right through.', pip: 'I can see the snow from here!' }) },
  { id: 'woodbox', x: () => A.woodbox, say: (w) => (w.store.firewood < 2 ? { hero: 'Hardly any firewood left.', ana: 'The woodbox is nearly empty.', pip: 'Only a few sticks left!' }
    : { hero: 'A nice stack of firewood.', ana: 'Enough wood for a while.', pip: 'So much wood!' }) },
  { id: 'stairs', x: () => CFG.stairs.foot - 0.4, say: (w) => (!w.stairsFixed ? { hero: 'Those stairs need mending before anyone climbs them.', ana: "I wouldn't trust those stairs.", pip: 'Can I go up? The stairs are broken...' }
    : { hero: 'The stairs hold well now.', ana: 'All those steps, at my age!', pip: 'Up and down, up and down!' }) },
  { id: 'workbench', x: (w) => (benchAt(w) && benchAt(w).floor ? Infinity : benchX(w) + 1), say: (w) => (w.workbench ? { hero: w.hero.rifle ? (w.rifleFix.paid ? 'A day of work and that rifle will shoot again.' : 'Two bits of scrap and that rifle would shoot again.') : (w.store.empty || 0) > 0 ? 'Those empty tins would make good scrap.' : 'A fine workbench.', pip: 'Can I use the workbench?' } : { hero: 'A workbench would fit nicely here.' }) },
  { id: 'door', x: () => A.door - 1.2, say: () => ({ hero: 'Listen to that wind outside.', ana: 'Wrap up warm if you go out, Luka.', pip: 'I wonder what is out there...' }) },
  { id: 'sill', x: () => A.pipSpot, say: () => ({ pip: 'My treasures are safe on the sill.' }) },
];
// what they make of what they went to see to with nothing else to do (the 'noticed' event, sim/world.js attend: 2026-12-13,
// Oleg, "moving to objects that need building or need to be worked on and commenting relatively"): NEAR's lines, and the
// corner where a bed could go
const NOTICE = {
  ...Object.fromEntries(NEAR.map((n) => [n.id, n.say])),
  'spot:corner': (w) => (Object.values(w.spots).filter((x) => x === 'bed').length < 3
    ? { hero: 'A bed would fit nicely in this corner.', ana: 'A bed here, and Pip would sleep warm.', pip: 'Could my bed go here?' }
    : { hero: 'Something for this corner, one day.', ana: 'A nice corner, this.', pip: 'This corner is a good hiding place!' }),
};
// what they say as they go to see to it themselves, at the worst of a need (2026-12-07, Oleg: "they can also comment if they
// are about to do something on their own (if their status worsenes)")
// (refusing an order while freezing: 2026-12-08)
const REFUSE_SAYS = { hero: "Too cold! I'm going home first.", ana: 'No, dear, I must get warm first.', pip: "I'm too cold! I want to go home!" };
// (refusing to open the door or go out, the wolf at the house: 2026-12-08, Oleg)
const REFUSE_WOLF = { hero: "Not with the wolf at the door!", ana: 'Keep that door shut, dear! The wolf!', pip: "No! The wolf is out there!" };
// (sent to eat or drink, not hungry or not thirsty: 2026-12-12, Oleg)
const REFUSE_FULL = { hero: "I'm not hungry yet.", ana: "Not now, dear. I'm not hungry.", pip: "I'm not hungry!" };
// (the hunter's cabin locked, a deer to skin with no knife, the pass too cold without the jacket: 2026-12-22, Oleg, "explain
// its too cold to travel light wear")
const REFUSE_LOCKED = { hero: "Locked tight. A bit of bent scrap would pick it." };
const REFUSE_NOKNIFE = { hero: "I need a knife to skin it. I could make one at the workbench." };
const REFUSE_SNARES = { hero: 'For snares I need 2 logs for the stakes and a strip of scrap for the wire.' };
const REFUSE_SNARES_EMPTY = { hero: 'Nothing in the snares yet. Hares come in the night: by morning.', pip: 'No hares yet! They come in the night.' };
const REFUSE_COLD_TRAVEL = { hero: "Too cold for the pass in these clothes. I need something warmer." };
// (very tired: no further than the snares; and their work goes slowly, said as they start it: 2026-12-22, Oleg)
const SNOW_GO = { hero: 'No water at home... a mouthful of snow outside, then.', ana: "I'll step out for a little snow, dear.", pip: "I'm going out to eat snow!" };
const SNOW_SAYS = { hero: 'So thirsty... just a mouthful of snow.', ana: 'A little snow will have to do, dear.', pip: "Snow! Brr, it's cold in my tummy." };
const REFUSE_TIRED_FAR = { hero: 'Too tired for a long walk. I need a bed first.', ana: "These old legs won't go that far today, dear. I need my bed.", pip: "I'm too sleepy to go so far..." };
const TIRED_WORK = { hero: 'My arms are like lead... this will take a while.', ana: 'My hands are so slow today...', pip: "I'm so sleepy... it's taking ages." };
const REFUSE_QUENCHED = { hero: "I'm not thirsty.", ana: "I've had my water, dear.", pip: "I'm not thirsty!" };
const AUTO_SAYS = {
  thirst: { hero: "I'm parched. I'll get a drink.", ana: 'I need a cup of water, dear.', pip: "I'm getting a drink!" },
  hunger: { hero: "I'm starving. I'll find something to eat.", ana: 'I must eat something.', pip: "I'm getting food, I'm so hungry!" },
  tired: { hero: "I can't keep my eyes open. Bed.", ana: 'These old bones need a lie-down.', pip: "I'm going to bed..." },
  cold: { hero: 'Too cold! Back to the fire.', ana: 'I must get to the fire.', pip: 'Brr! To the fire!' },
};
// the worst steps' lines that hold for someone now, one of them by turns (about 12 s each), or false
function worst(w, who, out, n, clock) {
  const ks = [];
  if (n.thirst >= 3) ks.push('thirst3');
  if ((who === 'hero' || who === 'pip') && out && n.hunger >= 3 && packUsed(w, who) >= packCap(who, w)) ks.push('packHungry');
  else if (out && n.hunger >= 3) ks.push('hungerCold');
  else if (n.hunger >= 3) ks.push('hunger3');
  if (n.tired >= 3) ks.push('tired3');
  const said = ks.filter((k) => SAYS[k] && SAYS[k][who]);
  return said.length ? said[Math.floor((clock || 0) / 12) % said.length] : false;
}
// the thought now: { key, text, ambient } or null (asleep: none)
function thoughtOf(w, who, howlAgo, clock) {
  const p = personOf(w, who);
  if (p.sleep) return null;
  const out = !inside(p.x) && !p.floor, n = p.needs, ph = phaseOf(w.t).name, c = chilled(w, who);
  const cases = [
    [p.scared > 0 || (p.order && p.order.flee), 'wolf'],
    [wolfKeepsIn(w, p), 'wolfNear'],
    [c >= 2, 'freezing'],
    [wantsFire(w, who), 'fire'],
    // (every worst step before any milder need, taking turns when there are several, so each is said: QA NEEDS2-3,
    // 2026-12-22: Thirsty after a mouthful of snow hid the very hungry lines)
    [worst(w, who, out, n, clock), 'worst'],
    [n.thirst >= 2, 'thirst'],
    [n.hunger >= 2, 'hunger'],
    [n.tired >= 2, 'tired'],
    [out && p.warmth < 50, 'coldOut'],
    [(who === 'hero' || who === 'pip') && out && packUsed(w, who) >= packCap(who, w), 'packFull'],
    [!out && w.fire.lit && w.fire.fuel < CFG.fire.cap * CFG.fire.low, 'fireLow'],
    [!out && w.fire.lit && w.store.firewood < 2, 'noWood'],
    [!out && w.storm.k > 0.4, 'storm'],
    [howlAgo < 8, 'howl'],
    [out && (ph === 'dusk' || ph === 'night'), 'darkOut'],
    [!out && !w.window && w.fire.lit, 'window'],
    // (not with hares in them already: QA 2026-12-08; nor with hares just brought home, nor a pot of stew to eat: a tester,
    // 2026-12-19)
    [!out && w.snares.set && !w.snares.catch && ph === 'night' && !(w.store.meat > 0) && !(w.store.stew > 1), 'snares'],
  ];
  for (const [ok, k0] of cases) {
    const k = k0 === 'worst' ? ok : k0;
    if (ok && SAYS[k] && SAYS[k][who]) return { key: k, text: typeof SAYS[k][who] === 'function' ? SAYS[k][who](w) : SAYS[k][who] };
  }
  // (nothing pressing: what's near them in the house, if anything; else a musing)
  if (!out && !p.floor) {
    const near = NEAR.map((n) => ({ n, d: Math.abs(n.x(w) - p.x) })).filter((o) => o.d < 2.2).sort((a, b) => a.d - b.d)[0];
    const line = near && near.n.say(w)[who];
    if (line) return { key: `near:${near.n.id}`, text: line, ambient: true };
  }
  const idle = SAYS.idle[who].map((l) => (typeof l === 'function' ? l(w) : l)).filter(Boolean);
  return { key: 'idle', text: idle[Math.floor(clock / 36) % idle.length], ambient: true };
}
// (one thought at a time, about every 10 s, from whoever has the most pressing: 2026-12-07, Oleg, "character tought are
// expressing too frequently should be something like 1 time in 10 sec unless char is commenting an action that is making
// right now")
const THINK_EVERY = 10, THINK_SHOW = 3.5;
// what they say as they start doing something, there and then (each line once in a while, not at every log or scoop)
const DOING = {
  chop: { hero: 'Chop, chop! Good dry wood.' },
  split: { hero: 'Split it, and it will burn.' },
  set: { hero: 'There. Come along, little hares.' },
  check: { hero: 'Hares! Supper is saved.', pip: 'Hares! I caught them! Well... the snare did.' },
  repair: { hero: 'Good as new.' },
  board: { hero: "That'll keep the wind out." },
  build: { hero: 'A few nails, and... there!' },
  rifle: { hero: "There. She'll shoot straight again." },
  // (a tin hammered flat, and its scrap: 2026-12-20)
  scrap: { hero: 'Bang, bang... a good strip of scrap.' },
  // (Ana's jacket from the deer hide, and the hide off the wolf's kill: 2026-12-20)
  // (what it does, said: the testers never learned it: play test 2026-12-22, Sam)
  jacketDone: { hero: 'Warm as a bear! The cold will take far longer to get to me now.', ana: 'There. Now the cold will have to work harder.' },
  hide: { hero: 'A good thick hide. Mother will know what to do with it.' },
  light: { hero: "Let's get this fire going.", ana: 'A spark, a flame, a fire!', pip: 'I can do it! I can light it!' },
  feed: { hero: 'More wood for the fire.', ana: 'Here you go, little fire.', pip: 'Eat up, fire!' },
  pot: { hero: 'Snow into water.', ana: 'A pot of snow for the barrel.', pip: 'Stir, stir, stir...' },
  // (not "hare": deer meat goes in the pot too: a tester, 2026-12-19)
  cook: { ana: 'A good stew for us all.' },
  serve: { hero: 'Mm, that hits the spot.', ana: 'Just like my mother made.', pip: 'Yum! More please!' },
  drink: { hero: 'Ah, cold and clean.', ana: 'Sweetest water in the valley.', pip: 'Gulp, gulp, gulp!' },
  sleep: { hero: 'Just a little rest...', ana: 'Off to bed, old girl.', pip: 'Tell me a story, Grandma...' },
  fetch: { pip: 'Snow, snow, lovely snow!' },
  shut: { hero: 'There. Keep the cold out.', ana: 'Door shut, fire safe.', pip: 'Shut tight!' },
  open: { hero: "What's in here, then?", pip: 'Tins! Food for everyone!' },
  search: { hero: 'A rifle! Broken, but I can mend it.' },
  take: { hero: 'The wolf left us some.' },
  // (the deer skinned with his knife; the tools made: 2026-12-22)
  skin: { hero: 'A fine thick hide. Mother will know what to do with it.' },
  lockpick: { hero: "That'll open old Jakob's cabin." },
  knife: { hero: 'Sharp enough to skin a deer.' },
  travel: { hero: 'Goodbye for now. I will find us a way out.' },
  knit: { ana: 'Knit one, purl one...' },
  sew: { ana: 'Stitch by stitch, a jacket for my boy.' },
  shoot: { hero: 'Get away from my family!' },
  // (at a deer: not the wolf's line: play test 2026-12-22, Aisha)
  shootDeer: { hero: 'Easy... easy...' },
  // (after the shot: what it did, a night's peace: the testers never saw what a bullet bought, 2026-12-19, Oleg, "wolf skips
  // 1 night")
  shotDone: { hero: "That'll teach it to keep away." },
  shotDeer: { hero: 'A clean shot. Its hide will keep me warm.' },
  pineWait: { hero: "Bare for now. I'll wait here for the next log." },
  homeAgain: { hero: 'Not yet. One more night at home, then the pass.' },
  sightWolf: { hero: 'There you are. Steady now...' },
  sightDeer: { hero: 'There. Quiet now...' },
  flee: { hero: 'Back! Back to the house!', ana: 'Oh my, the wolf! Run!', pip: 'Wolf! Run, run!' },
};
// (these said once it's done, not as it starts: cut short, a drink or the hares left in the snare made the line a lie: the
// slice D test, 2026-12-08; DONE_BY: the event that says it's done, and whose line)
const DONE = new Set(['drink', 'serve', 'check', 'take', 'skin', 'open', 'search', 'board', 'build', 'rifle', 'lockpick', 'knife', 'repair', 'set', 'scrap']);
const DONE_BY = {
  drink: (e) => ['drink', e.who || 'hero'],
  meal: (e) => ['serve', e.who || 'hero'],
  catch: (e) => [e.from === 'deer' ? 'skin' : 'check', e.who || 'hero'],
  crate: (e) => ['open', e.who || 'hero'],
  // (Luka's line only when he found the rifle; Pip's for the tins)
  cabin: (e) => (e.who === 'pip' ? ['open', 'pip'] : ['search', 'hero']),
  scrap_made: () => ['scrap', 'hero'],
  hide: () => ['skin', 'hero'],
  jacket_done: () => ['jacketDone', 'hero'],
  boarded: () => ['board', 'hero'],
  built: (e) => [e.what === 'rifle' || e.what === 'lockpick' || e.what === 'knife' ? e.what : 'build', 'hero'],
  stairs_fixed: () => ['repair', 'hero'],
  // (the wolf's line for the wolf only; the deer its own: QA STORY2-1, 2026-12-22)
  shot: (e) => [e.at === 'deer' ? 'shotDeer' : 'shotDone', 'hero'],
  pine_wait: () => ['pineWait', 'hero'],
  home_again: () => ['homeAgain', 'hero'],
  sighted: (e) => [e.at === 'deer' ? 'sightDeer' : 'sightWolf', 'hero'],
  snares_set: () => ['set', 'hero'],
};
// what someone is doing now, for their comment on it
const doingOf = (p, w) => (p.order && p.order.flee ? 'flee' : p.sleep ? 'sleep' : p.tend ? p.tend : p.task && p.task.how ? p.task.how : p.knit ? (w && !jacketLack(w) ? 'sew' : 'knit') : null);
// the word under each action's icon (2026-12-07, Oleg: the icons alone were taken for wishes)
const ACT_WORD = { light: 'Light fire', feed: 'Feed fire', pot: 'Melt snow', board: 'Board up', build: 'Build', split: 'Split', chop: 'Chop',
  scoop: 'Dig', clear: 'Dig', shut: 'Shut', out: 'Go out', in: 'Go in', opendoor: 'Open', open: 'Open', set: 'Set snares', check: 'Take hares',
  cook: 'Cook', serve: 'Eat', drink: 'Drink', sleep: 'Sleep', fetch: 'Get snow', knit: 'Knit', shoot: 'Shoot', take: 'Take meat', search: 'Search',
  craft: 'Make', repair: 'Repair', sew: 'Sew jacket', skin: 'Skin deer', travel: 'Travel' };
// how high above the floor each thing's action icon floats
// (the table's and the barrel's above the heads of whoever eats or drinks there: 2026-12-05, Oleg, the bubbles hid them)
const HEIGHT = { hearth: 3.6, barrel: 2.6, table: 2.7, window: 3.7, block: 1.9, workbench: 2.2, door: 3.4, snowPile: 1.8, pine: 2, crate: 1.8, woodbox: 1.9, snares: 1.5,
  wolf: 4.0, deer: 2.7, cabin: 3.3, stairs: 3.6, sign: 3.4 };
// (over the lower flight's missing treads, clear of the workshop's build spot to its left: 2026-12-22, Oleg, "make sure both
// objects dont overlap as icons and on mouse hover")
const STAIRS_ICON_X = () => CFG.stairs.foot - 1.2;
for (const id of SPOTS) HEIGHT[id] = 2.1;
// (things upstairs: their icons float that much higher)
const lift = (id, w) => (thingFloor(id, w) ? ATTIC_Y - FLOOR : 0);
// what can be built: on the workbench's own spot the workbench, on the others the furniture (all needing the workbench)
const ITEMS = { workbench: { pic: workbenchPic, name: 'Workbench' }, bed: { pic: bedPic, name: 'Bed' }, rocker: { pic: rockerPic, name: 'Rocking chair' } };
const FURNITURE = Object.keys(CFG.furniture).filter((k) => k !== 'sec');
// the hearth's menu (2026-12-05, Oleg: "on the fireplace show the what to build menu as well - can either feed fire or melt
// snow or cook meal or eat food"; and water to drink, the only way to quench thirst): a card per action, what it uses
// under it, short in red, and why it can't be done now
// (eating at the table and drinking at the water barrel, each a tap of its own: 2026-12-05, Oleg)
const HEARTH = ['feed', 'pot', 'cook'];
const HEARTH_PIC = { feed: 'fire', pot: 'melt', cook: 'cook' };
const HEARTH_NAME = { feed: 'Feed fire', pot: 'Make water', cook: 'Cook meal' };
const WHY = { full: 'fire is full', nobody: { serve: 'not hungry', drink: 'not thirsty' }, pot: 'pot in use', fire: 'fire is out' };
// (only what the selected person can do: cooking is Ana's; 2026-12-05, Oleg)
const menuFor = (who) => HEARTH.filter((k) => k !== 'cook' || who === 'ana');
const CHEAPEST = Math.min(...FURNITURE.map((k) => CFG.furniture[k].logs));
// the workbench's menu once it stands (2026-12-05, the wolf gate): the shotgun, and shells, which need gunpowder there's
// none of in this winter (Oleg: "craftable as tease but no resources for the poc")
// (the hunting rifle from the hunter's cabin, mended with 2 scrap metal: no shotgun or shells any more: 2026-12-08, Oleg)
// (and scrap metal, an empty tin hammered flat: 2026-12-20, Oleg; the rifle a day's work now, its progress on its card)
// (and the lockpick and the hunting knife: 2026-12-22, Oleg)
const BENCH = ['scrap', 'lockpick', 'knife', 'rifle'];
const BENCH_NAME = { scrap: 'Scrap metal', lockpick: 'Lockpick', knife: 'Hunting knife', rifle: 'Mend the rifle' };
const BENCH_NEED = { scrap: [['empty', 1]], lockpick: [['scrap', CFG.lockpick.scrap]], knife: [['logs', CFG.knife.logs], ['scrap', CFG.knife.scrap]], rifle: [['scrap', CFG.rifle.scrap]] };
const BENCH_PIC = { scrap: 'scrap', lockpick: 'lockpick', knife: 'knife', rifle: 'rifle' };

export function createHud(scene) {
  const root = el('div', 'hud');
  const top = el('div', 'hud-top', root);
  // the household, top left (2026-12-05, Oleg: "top left to provide character bio menu and possibility to switch
  // characters similar to this war of mine"): a card each, portrait, name and statuses; tap one to switch to that
  // person, tap the one selected (or its i) for their bio
  const crew = el('div', 'crew', top);
  const cards = {}, homeBtns = {};
  for (const who of PEOPLE) {
    const c = el('div', 'pcard', crew, `<div class="por"><img alt=""></div><div class="pc-body"><div class="pc-name">${BIO[who].name}<span class="pc-i">i</span></div><div class="pc-st"></div></div>`);
    c.dataset.who = who;
    // (the way home beside each one's card while they're outside: a tap sends them home; it sat alone under the cards for
    // whoever was chosen, and on an upright phone the backpack lay over it: 2026-12-22, Oleg, "the go back button move next
    // to each character status screen for all view ports")
    const hb = (homeBtns[who] = el('button', 'pc-home', c, pic('house', 22)));
    hb.setAttribute('aria-label', `${BIO[who].name}: go home`);
    hb.title = 'Go home';
    hb.style.display = 'none';
    // (the i: their bio; the card: pick them, the camera going to them; the picked one's card again: the camera back on
    // them after looking around: 2026-12-05, Oleg)
    c.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target.closest && e.target.closest('.pc-home')) return api.onHome(who);
      // (the i again closes it: the slice D round 2 test, 2026-12-08, a bio left open over the screen)
      if (e.target.classList.contains('pc-i')) return bioWho === who ? closeBio() : openBio(who);
      if (api.sel !== who) api.onSelect(who);
      else api.onRecenter(who);
    });
    cards[who] = c;
  }
  // (the nights held; no countdown to spring: there's no spring: 2026-12-05, Oleg)
  // (and a snowstorm while it blows: 2026-12-06)
  // (the day's number on a calendar page and the sky, for the time of day and the weather in one picture, no words:
  // 2026-12-07, Oleg: "i dont like "Day:" and "Weather:" texts - if icons are good players would be able to understand";
  // their names on hover)
  // (the day and the sky top right, the inventory under them: 2026-12-22, Oleg, "move the inventory top right below the
  // calendar")
  const right = el('div', 'hud-right', top);
  const mid = el('div', 'season', right, '<span class="n when"></span>');
  const whenEl = mid.querySelector('.when');
  // the inventory, top right (2026-12-05, Oleg: "separate house and backpack inventories ... similar to this war of mine
  // and the roblox game"): Luka's backpack while he's outside, the house's store at home, as in the Roblox build
  const inv = el('div', 'inv', right, '<div class="inv-head"></div><div class="inv-items"></div>');
  const invHead = inv.querySelector('.inv-head'), invItems = inv.querySelector('.inv-items');
  // a person's bio (This War of Mine's bio page): portrait, who they are, how they are now
  const bio = el('div', 'bio', root);
  bio.addEventListener('pointerdown', (e) => e.stopPropagation());
  let bioWho = null;
  function openBio(who) {
    bioWho = who;
    bio.classList.add('on');
    bio.dataset.who = who;
  }
  function closeBio() {
    bioWho = null;
    bio.classList.remove('on');
  }
  // (and a tap anywhere else closes it)
  addEventListener('pointerdown', (e) => { if (bioWho && !bio.contains(e.target) && !(e.target.classList && e.target.classList.contains('pc-i'))) closeBio(); }, true);

  const progress = el('div', 'progress', root, '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" /><circle class="p" cx="18" cy="18" r="15" /></svg>');
  const progressArc = progress.querySelector('.p');
  const fireMeter = el('div', 'firemeter', root, '<i></i>');
  const fireFill = fireMeter.querySelector('i');
  // (the draught by it: the wind's sign and how many times faster the fire burns: 2026-12-07, Oleg)
  const fireWind = el('div', 'firewind', root);
  fireWind.title = 'A draught: the fire burns faster';
  const bubbles = { ana: el('div', 'bubble', root), pip: el('div', 'bubble', root), hero: el('div', 'bubble', root) };
  // (the bubbles only show: no taps on them, 2026-12-05, Oleg)
  // action icons over usable things: tap one to go and use it
  const acts = {};
  for (const id of ACTS) {
    const a = (acts[id] = el('button', 'act', root));
    a.dataset.thing = id;
    a.addEventListener('pointerdown', (e) => { e.stopPropagation(); api.onUse(id); });
  }
  // the build card at the build spot: what can be built there, its price in pictures (short in red), faded when you can't
  const build = el('div', 'build', root);
  build.innerHTML = `<div class="build-top">${pic('build', 24)}<button class="build-x" aria-label="Close">✕</button></div><div class="cards"></div>`;
  const cardsEl = build.querySelector('.cards');
  build.querySelector('.build-x').addEventListener('pointerdown', (e) => { e.stopPropagation(); api.closeBuild(); });
  // (at: 'workbench', or a build spot's id; a card per thing that can be built there)
  let buildAt = null, buildDist = null;
  // (the amounts chosen on the hearth's cards)
  const qty = {};
  const stepper = () => `<span class="qty"><span class="q" data-d="-1">−</span><b class="qn"></b><span class="q" data-d="1">+</span></span>`;
  function fillCards(at) {
    // (the hearth: its menu of actions; the chopping block: how many logs to split, 2026-12-08, the simplify pass)
    const hearth = at === 'hearth', bench = at === 'bench', block = at === 'block', table = at === 'table';
    build.classList.toggle('menu', hearth || bench || block || table);
    build.querySelector('.build-top').firstChild.outerHTML = pic(hearth ? 'fire' : block ? VERB.split : table ? 'stew' : 'build', 24);
    if (table) {
      // (the table: the stew or a tin, 2026-12-19, Oleg, "eat action lets you eat either stew or can"; a tin leaves its
      // scrap, said on its card: nothing said where the rifle's scrap came from, the day 2 testers)
      build.classList.remove('wide');
      cardsEl.innerHTML = [['stew', 'stew', 'Eat stew'], ['can', 'cans', 'Eat a tin']].map(([it, p, name]) => `<button class="card" data-what="${it}">${pic(p, 40)}<span class="card-name">${name}</span><span class="price"></span><span class="why"></span></button>`).join('');
    } else if (block) {
      build.classList.remove('wide');
      qty.split = 0;
      cardsEl.innerHTML = `<button class="card" data-what="split">${pic(VERB.split, 40)}<span class="card-name">Split logs</span>${stepper()}<span class="price"></span><span class="why"></span></button>`;
    } else if (bench) {
      build.classList.remove('wide');
      cardsEl.innerHTML = BENCH.map((it) => `<button class="card" data-what="${it}">${pic(BENCH_PIC[it], 40)}<span class="card-name">${BENCH_NAME[it]}</span><span class="price"></span><span class="why"></span></button>`).join('');
    } else if (hearth) {
      build.classList.remove('wide');
      // (making water and cooking: how much, with − and + : 2026-12-05, Oleg)
      // (and feeding the fire: how many pieces, firewood first then logs, 2026-12-08, the simplify pass)
      qty.pot = 0;
      qty.cook = 1;
      qty.feed = 0;
      cardsEl.innerHTML = menuFor(api.sel).map((it) => `<button class="card" data-what="${it}">${pic(HEARTH_PIC[it], 40)}<span class="card-name">${HEARTH_NAME[it]}</span>${stepper()}<span class="price"></span><span class="why"></span></button>`).join('');
    } else {
      // (a bed, a chair or Ana's rocking chair on any spot: 2026-12-05, Oleg)
      const spot = CFG.spots.find((p) => p.id === at);
      // (the workbench first, on a spot downstairs; then a bed, and Ana's rocking chair till there's one: 2026-12-22, Oleg)
      const list = spot && lastWorld ? spotItems(lastWorld, at) : ['workbench'];
      build.classList.toggle('wide', list.length > 1);
      cardsEl.innerHTML = list.map((it) => `<button class="card" data-what="${it}">${ITEMS[it].pic(list.length > 1 ? 50 : 64)}<span class="card-name">${ITEMS[it].name}</span><span class="price"></span></button>`).join('');
    }
    // (the − n + is its own: a tap on it, a faded end or the number, never runs the card: QA UI-1, 2026-12-08, a tap on a
    // faded + fell through and split every log in the house)
    cardsEl.querySelectorAll('.qty').forEach((q) => q.addEventListener('pointerdown', (e) => e.stopPropagation()));
    cardsEl.querySelectorAll('.q').forEach((b) => b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (b.classList.contains('off')) return;
      const it = b.closest('.card').dataset.what;
      qty[it] = (qty[it] || 1) + Number(b.dataset.d);
      b.closest('.card').dataset.key = '';
    }));
    cardsEl.querySelectorAll('.card').forEach((c) => c.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (c.classList.contains('short')) return api.onShort(buildAt, c.dataset.what);
      const at = buildAt;
      api.closeBuild();
      if (at === 'hearth') return api.onHearth(c.dataset.what, qty[c.dataset.what] || 0);
      if (at === 'table') return api.onEat(c.dataset.what);
      if (at === 'block') return api.onSplit(qty.split || 1);
      if (at === 'bench') return api.onCraft(c.dataset.what);
      api.onBuild(c.dataset.what, at === 'workbench' ? null : at);
    }));
  }
  build.addEventListener('pointerdown', (e) => e.stopPropagation());
  const frost = el('div', 'frost', root);
  const toast = el('div', 'toast', root);
  let toastT = 0;

  const place = (e, s, dx = 0, dy = 0) => {
    e.style.transform = `translate(${(s.x + dx).toFixed(1)}px, ${(s.y + dy).toFixed(1)}px)`;
  };
  // (on screen if its point is inside the view at all; the ring and icons are then kept inside the edges: QA 2026-12-05
  // UI-3, the edge arrow showed over the goal's own icon near the edge)
  const onScreen = (s) => s.x > 0 && s.x < innerWidth && s.y > 40 && s.y < innerHeight - 10 && !s.behind;
  // (xHalf: kept further in from the sides, for a button's word under it: 2026-12-07, the guide's buttons pinned at an edge)
  // (and off the corner of the diary, the quest chip and the sound switch, bottom right: a button pinned at the right edge
  // sat on the diary's: play test 2026-12-22, Maya)
  const keepIn = (s, half, xHalf = half) => {
    const x = Math.min(innerWidth - xHalf - 4, Math.max(xHalf + 4, s.x));
    let y = Math.max(half + 46, Math.min(innerHeight - half - 4, s.y));
    if (x > innerWidth - 170 && y > innerHeight - 150) y = Math.max(half + 46, innerHeight - 150);
    return { x, y };
  };
  // (and never over the people's cards, top left, or the inventory, top right: below them instead: 2026-12-08, the
  // baseline testers' buttons piled over the cards)
  let bars = [];
  // (again after each move: below the cards, it may land on Go home)
  // (a menu whose top reaches down beside the people's cards: moved right of them, if it fits; on a short screen the
  // workbench's menu lay under Pip's card: QA UI-2, 2026-12-22)
  const clearCards = (cx, half, topY) => {
    const cr = crew.getBoundingClientRect();
    if (topY >= cr.bottom || cx - half >= cr.right) return cx;
    const x = cr.right + 6 + half;
    return x + half + 4 <= innerWidth ? x : cx;
  };
  const clearBar = (s, r = 24) => {
    let at = s;
    for (let k = 0; k < 3; k++) {
      const b = bars.find((q) => at.x + r > q.left && at.x - r < q.right && at.y - r < q.bottom && at.y + r > q.top);
      if (!b) break;
      at = { x: at.x, y: b.bottom + r + 4 };
    }
    return at;
  };

  function show(text, sec = 2.6) {
    toast.innerHTML = text;
    toast.classList.add('on');
    toastT = sec;
  }

  let lastWorld = null;
  function update(w, dt) {
    lastWorld = w;
    const h = w.hero;
    bars = [crew.getBoundingClientRect(), inv.getBoundingClientRect()];
    // the top bar: the household's cards, the nights, the inventory
    // (the sky: a snowstorm; the sun setting at dusk, rising at dawn; the moon by night, the sun by day, each behind a cloud
    // when it's cloudy; the day's number turns at dawn)
    const ph = phaseOf(w.t).name, day = dayOf(w.t) + (ph === 'dawn' ? 1 : 0), weather = weatherOf(w);
    const sky = weather === 'storm' ? 'storm' : ph === 'dusk' ? 'dusk' : ph === 'dawn' ? 'dawn' : ph === 'night' ? (weather === 'cloudy' ? 'moonCloud' : 'moon') : weather === 'cloudy' ? 'sunCloud' : 'sun';
    const key = `${day}|${sky}`;
    if (whenEl.dataset.k !== key) {
      whenEl.dataset.k = key;
      whenEl.innerHTML = `${calendarPic(day, 34)}${skyPic(sky, 38)}`;
      whenEl.title = `Day ${day} · ${SKY_NAME[sky]}`;
    }
    for (const who of PEOPLE) {
      const c = cards[who], st = statuses(w, who), key = st.map((s) => s.text).join('|');
      c.classList.toggle('sel', api.sel === who);
      if (c.dataset.key !== key) {
        c.querySelector('.pc-st').innerHTML = st.map((s) => `<span class="st" style="background:${s.color}">${s.text}</span>`).join('');
        c.dataset.key = key;
      }
    }
    const pack = api.sel === 'hero' && !inside(h.x);
    // (Pip's own backpack of 4 while he's out or carrying something: 2026-12-20, Oleg; his pail before)
    const pail = api.sel === 'pip' && (packUsed(w, 'pip') > 0 || !inside(w.pip.x));
    const from = pack ? h.pack : pail ? packOf(w, 'pip') : w.store;
    const head = pack ? `🎒 <b>${packUsed(w)}/${packCap('hero', w)}</b>` : pail ? `🎒 <b>${packUsed(w, 'pip')}/${packCap('pip', w)}</b>` : '🏠';
    const items = KINDS.filter((k) => (from[k] || 0) > 0 || (!pack && !pail && k === 'logs'));
    // (his shells once he has the shotgun, at home and out: they're his, not the house's)
    // (Luka's own: the broken rifle till it's mended, his bullets)
    // (and the jacket Ana sewed him, once he wears it: 2026-12-20)
    const coat = (api.sel === 'hero' && w.jacket.done ? `<span class="cell" title="A warm jacket: the cold bites slower">${pic('jacket', 22)}</span>` : '')
      + (api.sel === 'hero' && h.lockpick && !w.cabin.taken ? `<span class="cell" title="A lockpick: for the hunter's cabin">${pic('lockpick', 22)}</span>` : '')
      + (api.sel === 'hero' && h.knife ? `<span class="cell" title="A hunting knife: to skin a deer">${pic('knife', 22)}</span>` : '');
    const shells = (api.sel === 'hero' && (h.gun || h.rifle || h.shells > 0)
      ? (h.rifle ? `<span class="cell broken" title="A broken hunting rifle: mend it at the workbench">${pic('rifle', 22)}</span>` : '') + `<span class="cell" title="Bullets">${pic('bullets', 20)}<b>${h.shells}</b></span>` : '') + coat;
    const ikey = head + items.map((k) => `${k}${from[k] || 0}`).join(',') + (shells ? `s${h.shells}${h.rifle ? 'r' : ''}${coat}` : '');
    if (inv.dataset.key !== ikey) {
      invHead.innerHTML = head;
      invItems.innerHTML = (items.map((k) => `<span class="cell">${pic(k, 20)}<b>${from[k] || 0}</b></span>`).join('') + shells) || '<span class="cell empty">—</span>';
      inv.classList.toggle('pack', pack || pail);
      inv.dataset.key = ikey;
    }
    // the bio, while it's open
    if (bioWho) {
      const st = statuses(w, bioWho), b = BIO[bioWho];
      const key = bioWho + st.map((s) => s.text).join('|') + (api.portraits[bioWho] || '').length;
      if (bio.dataset.key !== key) {
        bio.innerHTML = `<button class="bio-x" aria-label="Close">✕</button><div class="bio-top"><img src="${api.portraits[bioWho] || ''}" alt=""><div><div class="bio-name">${b.name}</div><div class="bio-age">${b.age}</div></div></div>
          <p>${b.story}</p><div class="bio-skills"><b>Skills:</b> ${b.skills}</div><div class="bio-st">${st.length ? st.map((s) => `<div><span class="st" style="background:${s.color}">${s.text}</span> ${s.means || ''}</div>`).join('') : '<div class="bio-ok">Fine for now.</div>'}</div>`;
        bio.querySelector('.bio-x').addEventListener('pointerdown', (e) => { e.stopPropagation(); bioWho = null; bio.classList.remove('on'); });
        bio.dataset.key = key;
      }
    }


    // the task in hand, the selected person's
    // (at the pot: how far the water or the stew has come)
    const me = personOf(w, api.sel), pt = w.pot;
    // (Ana in her rocking chair, sewing Luka's jacket: how far it's come, a day's work: 2026-12-20)
    const sewing = api.sel === 'ana' && me.knit && !jacketLack(w) && !me.walking;
    const job = (me.task && me.task.sec > 0 ? me.task : null) || (me.tend === 'cook' ? { t: pt.stewT, sec: CFG.stew.sec } : me.tend === 'pot' ? { t: pt.of - pt.snow + pt.t / CFG.pot.secPerSnow, sec: Math.max(1, pt.of) } : null)
      || (sewing ? { t: w.jacket.t, sec: CFG.jacket.sec } : null);
    if (job) {
      progress.style.display = '';
      place(progress, scene.toScreen(me.tend ? A.hearth : me.x, (api.sel === 'pip' ? 2.1 : 2.9) + (me.floor ? ATTIC_Y - FLOOR : 0), 0.9), -18, -18);
      progressArc.style.strokeDashoffset = (94.2 * (1 - Math.min(1, job.t / job.sec))).toFixed(1);
    } else progress.style.display = 'none';

    // the fire meter over the hearth (only once it's lit, and while it's low, you're near, or there's a draught)
    const leak = w.fire.lit ? fireLeak(w) : 1, drafty = leak > 1.01;
    const showFire = w.fire.lit && (w.fire.fuel < CFG.fire.cap * 0.5 || Math.abs(h.x - A.hearth) < 4 || drafty) && !(scene.fogged && scene.fogged(A.hearth));
    fireMeter.style.display = showFire ? '' : 'none';
    fireWind.style.display = showFire && drafty ? '' : 'none';
    if (showFire) {
      // (on the chimney breast, under the glowing goal's ring: QA 2026-12-02 UI-2, it sat inside the ring)
      const at = scene.toScreen(A.hearth, 2.75, -2.6);
      place(fireMeter, at, -26, 0);
      fireFill.style.width = `${Math.min(100, (w.fire.fuel / CFG.fire.cap) * 100).toFixed(0)}%`;
      fireMeter.classList.toggle('low', w.fire.fuel < CFG.fire.cap * CFG.fire.low);
      fireMeter.classList.toggle('drafty', drafty);
      if (drafty) {
        const k = `×${leak.toFixed(1).replace(/\.0$/, '')}`;
        if (fireWind.dataset.k !== k) {
          fireWind.innerHTML = `${pic('wind', 22)}<b>${k}</b>`;
          fireWind.dataset.k = k;
        }
        place(fireWind, at, -(fireWind.offsetWidth || 52) / 2, -26);
      }
    }

    // wishes, or a shiver when it's cold
    // (each person's most pressing need: the fire while it's out and the house is cold, then thirst, hunger, tiredness at 2
    // steps or more; else a mood)
    // (Luka too, the same as Ana and Pip, so a bubble and a card always agree: 2026-12-07, Oleg, "luka has meal bowl wish
    // but his status is Cold only")
    // (the most urgent: the worst step first, then on a tie the fire, thirst, hunger, tiredness; it was the first in that
    // order at any step, a Thirsty Luka's drop over his very hunger and tiredness: 2026-12-22, Oleg, "a priority system is
    // needed for the icon above character head based on most urgent need")
    const need = (who) => (wantsFire(w, who) ? 'fire' : urgentNeed(personOf(w, who)));
    const NEED_PIC = { fire: pic('fire', 28), thirst: pic('water', 28), hunger: pic('stew', 28), tired: '💤' };
    // (asleep: a 💤 over the bed instead, not a wish)
    const wants = { ana: !w.ana.sleep && need('ana'), pip: !w.pip.sleep && need('pip'), hero: !h.sleep && need('hero') };
    // (running from the wolf: a frightened face over them, whatever else)
    // (and indoors with the wolf at the house, while it growls: 2026-12-08, Oleg, "expressing scared emojis", then "show
    // scared buble only when growling")
    const fright = (p) => p.scared > 0 || (p.order && p.order.flee) || (wolfKeepsIn(w, p) && wolfGrowls(w) && !p.sleep);
    // (cold indoors with the fire lit, the door left open: a cold face, the same for all three)
    // (not while they cheer: the room is still warming up then)
    const shivers = (who) => inside(personOf(w, who).x) && chilled(w, who) >= 1 && !(personOf(w, who).cheer > 0);
    const say = {
      // (no heart any more: a granted wish is a cheer, for all three: 2026-12-07, Oleg, "remove ana's heart")
      ana: fright(w.ana) ? '😨' : w.ana.sleep ? '💤' : wants.ana ? NEED_PIC[wants.ana] : shivers('ana') ? '🥶' : '',
      // (no bubble for his cheer: it read as a wish nobody could explain: player test 2026-12-05d)
      pip: fright(w.pip) ? '😨' : w.pip.sleep ? '💤' : wants.pip ? NEED_PIC[wants.pip] : shivers('pip') ? '🥶' : '',
      hero: fright(h) ? '😨' : h.sleep ? '💤' : wants.hero ? NEED_PIC[wants.hero] : shivers('hero') ? '🥶' : '',
    };
    api.wants = wants;
    thinkClock += dt;
    const guiding = !!api.guide.act;
    // (a comment on what someone has just started doing, there and then; the same line not again within 20 s)
    for (const who of PEOPLE) {
      const p = personOf(w, who), d0 = doingOf(p, w), d = d0 === 'shoot' && p.task && p.task.id === 'deer' ? 'shootDeer' : d0, was = doingNow[who];
      doingNow[who] = d;
      // (and as they set off to see to a need themselves, at its worst)
      const a = p.auto && !p.sleep ? p.auto : null, wasA = autoNow[who];
      autoNow[who] = a;
      if (a && a !== wasA && AUTO_SAYS[a] && AUTO_SAYS[a][who] && thinkClock - (saidAt[`${who}:auto:${a}`] ?? -99) >= 20) {
        saidAt[`${who}:auto:${a}`] = thinkClock;
        // (out of the door for snow, with nothing to drink in the house: 2026-12-22, Oleg)
        const text = a === 'thirst' && !(w.store.water > 0) && !(w.store.snow > 0) && p.order && !inside(p.order.x ?? 0) ? SNOW_GO[who] : AUTO_SAYS[a][who];
        thought = { who, text, until: thinkClock + 3, doing: true };
        nextThought = thinkClock + THINK_EVERY;
        continue;
      }
      // (very tired, starting a slowed job: that it goes slowly, instead of the job's own line, now and then)
      const slow = d && d !== was && !DONE.has(d) && workPace(p, p.task ? p.task.id : p.tend ? 'pot' : null) < 1 && (p.task || p.tend)
        && thinkClock - (saidAt[`${who}:tiredWork`] ?? -99) >= 45;
      if (slow) {
        saidAt[`${who}:tiredWork`] = thinkClock;
        thought = { who, text: TIRED_WORK[who], until: thinkClock + 3, doing: true };
        nextThought = thinkClock + THINK_EVERY;
        continue;
      }
      const line = d && d !== was && !DONE.has(d) && DOING[d] && DOING[d][who];
      if (!line || thinkClock - (saidAt[`${who}:${d}`] ?? -99) < 20) continue;
      saidAt[`${who}:${d}`] = thinkClock;
      thought = { who, text: line, until: thinkClock + 2.8, doing: true };
      nextThought = thinkClock + THINK_EVERY;
    }
    // (else one thought every 10 s or so: whoever has the most pressing one, taking turns when it's a tie; musings only
    // when nobody has anything else, and not while the guide waits for a tap)
    if (thought && thinkClock >= thought.until) thought = null;
    if (!thought && thinkClock >= nextThought) {
      const order = PEOPLE.map((_, i) => PEOPLE[(lastThinker + 1 + i) % PEOPLE.length]);
      const all = order.map((who) => {
        const p = personOf(w, who);
        if (p.stairs || p.task || p.tend || (scene.fogged && scene.fogged(p.x))) return null;
        const th = thoughtOf(w, who, thinkClock - howlAt, thinkClock);
        return th && !(th.ambient && guiding) ? { who, th } : null;
      }).filter(Boolean);
      const pick = all.find((t) => !t.th.ambient) || all[0];
      if (pick) {
        thought = { who: pick.who, text: pick.th.text, until: thinkClock + THINK_SHOW };
        lastThinker = PEOPLE.indexOf(pick.who);
        nextThought = thinkClock + THINK_EVERY;
      } else nextThought = thinkClock + 2;
    }
    const placed = [];
    // (the selected one's progress ring over their head, while they work: their words go above it)
    const ring = progress.style.display !== 'none' ? progress.getBoundingClientRect() : null;
    for (const who of ['ana', 'pip', 'hero']) {
      const b = bubbles[who], p = personOf(w, who);
      // (their thought now, in place of their bubble; a comment on what they're doing shows even while they're at it)
      const thinking = !!thought && thought.who === who;
      const th = thinking ? thought : null;
      // (none on the stairs, nor while they're busy eating, drinking, stirring or at some other job: it hid them, Oleg
      // 2026-12-05)
      if ((!say[who] && !thinking) || p.stairs || ((p.task || p.tend) && !(thinking && th.doing))) {
        b.style.display = 'none';
        continue;
      }
      b.style.display = '';
      b.classList.toggle('think', thinking);
      if (thinking) {
        if (b.textContent !== th.text) b.textContent = th.text;
      } else if (b.dataset.say !== say[who]) b.innerHTML = say[who];
      b.dataset.say = thinking ? '' : say[who];
      b.classList.toggle('wish', !thinking && !!wants[who] && say[who] === NEED_PIC[wants[who]]);
      const bed = p.sleep && CFG.spots.find((s) => s.id === p.sleep);
      const lift = (bed ? bed.floor : p.floor) ? ATTIC_Y - FLOOR : 0;
      const x = bed ? bed.x - 0.4 : p.x, y = (bed ? 1.5 : who === 'ana' ? 2.6 : who === 'pip' ? 2.0 : 2.9) + lift;
      // (kept inside the screen: QA 2026-12-02 UI-3, Pip's bubble was cut off at a phone's edge)
      const s = scene.toScreen(x, y, bed ? SPOT_Z[bed.id] : who === 'ana' ? -0.3 : 1.2), bw = b.offsetWidth || 52;
      // (a person off screen shows no bubble: QA 2026-12-05 UI-1, both were pinned to the edge over the goal's arrow; nor one
      // out in the fog past the view's reach: 2026-12-07)
      if (s.behind || s.x < -10 || s.x > innerWidth + 10 || (scene.fogged && scene.fogged(x))) { b.style.display = 'none'; continue; }
      const bh = b.offsetHeight || 38;
      // (by the screen's right edge, a wide one opens to the left of the head, its tail still at them: 2026-12-08)
      const edge = s.x - 20 + bw > innerWidth - 4 && s.x + 20 - bw > 4;
      const at = { x: edge ? Math.min(innerWidth - 24, s.x) : Math.min(innerWidth - bw - 4, Math.max(4 + 20, s.x)), y: Math.max(50 + bh - 38, s.y) };
      // (above the progress ring, not over it: 2026-12-21, Oleg, "when performing action the progress bar is overlapping with
      // the text indicator"; the bubble's foot sits 8 px over its point)
      if (ring && who === api.sel) at.y = Math.min(at.y, ring.top + 2);
      // (pushed aside from the other's bubble when the two would overlap: QA 2026-12-05 UI-2)
      // (pushed far from its person, a wide thought by the screen's edge: stacked above the other instead, 2026-12-08)
      for (const o of placed) if (Math.abs(at.x - o.x) < Math.max(bw, o.w) + 6 && Math.abs(at.y - o.y) < Math.max(bh, o.h) + 6) {
        const nx = o.x + (o.x + bw + o.w + 10 < innerWidth ? o.w + 6 : -(bw + 6));
        if (Math.abs(nx - s.x) > 120 && o.y - o.h - 8 > bh + 12) at.y = o.y - o.h - 8;
        else at.x = nx;
      }
      // (a thought over an action's button: it opens to the other side of the head instead, so the button stays clear)
      let dx = edge ? -bw + 20 : -20;
      if (thinking) {
        const over = (L) => Object.values(acts).some((a) => {
          if (a.style.display === 'none') return false;
          const r = a.getBoundingClientRect();
          return r.left < L + bw && r.right > L && r.top < at.y - 8 && r.bottom + 18 > at.y - bh - 8;
        });
        const L0 = at.x + dx;
        if (over(L0)) {
          // (only if it fits on the left: flipped, it ran off a phone's left edge: QA NEEDS2-4)
          if (!edge && !over(at.x - bw + 20) && at.x - bw + 20 >= 4) dx = -bw + 20;
          else {
            // (buttons both sides, or by the screen's edge: above them instead)
            const tops = Object.values(acts).filter((a) => a.style.display !== 'none').map((a) => a.getBoundingClientRect())
              .filter((r) => r.left < L0 + bw && r.right > L0).map((r) => r.top);
            if (tops.length) at.y = Math.max(bh + 12, Math.min(at.y, Math.min(...tops) - 2));
          }
        }
      }
      b.classList.toggle('flip', dx !== -20);
      placed.push({ ...at, w: bw, h: bh });
      place(b, at, dx, -(bh + 8));
    }

    // the way home first, and kept clear of by the rest: the guide's button for a thing off the screen is pinned at its edge,
    // where Go home is too, and the two sat on each other ("Board up me": all four tutorial testers, 2026-12-19)
    // (whenever the one selected is outside, always in one place: on the left, under the people's cards: 2026-12-22, Oleg,
    // "make the go home icon always visible on the left side of the screen when selecting character that is out of the
    // house for convenience"; it showed only while they carried something, over the door)
    // (beside each one's card now, for whoever is outside: 2026-12-22, Oleg)
    for (const who of PEOPLE) {
      const p = personOf(w, who), out = !inside(p.x) && !p.floor && !p.stairs && !p.sleep;
      homeBtns[who].style.display = out ? '' : 'none';
      if (out) bars.push(homeBtns[who].getBoundingClientRect());
    }
    // action icons: over each thing Luka could use now, when he's near it (same side of the door), the mouse is over it,
    // or it's the glowing goal (inside its ring); the build spot shows its icon whenever it's open, faded when he can't
    // afford anything there yet
    for (const id of ACTS) {
      const a = acts[id];
      const sp = id.startsWith('spot:') ? id.slice(5) : null;
      // (the workbench on a spot downstairs first, then furniture: 2026-12-22, Oleg)
      const spot = !!sp && spotBuildable(w, sp);
      // (the snares show their icon before they're set, faded while there aren't the logs for them, so they can be found:
      // 2026-12-05, Oleg: "i dont know how to create a trap")
      const unset = id === 'snares' && !w.snares.set;
      // (broken, with no hares left in them: their icon shows the repair and its price, faded without the log: 2026-12-07;
      // the broken stairs too, with their 3 logs)
      // (the snares no longer break: 2026-12-08, the simplify pass)
      const broken = id === 'stairs' && !w.stairsFixed && api.sel === 'hero';
      // (the fallen pine: Chop whenever Luka's by it, faded while it has no logs left or his backpack is full, so a tap
      // on it never seems to do nothing: 2026-12-08, a baseline tester's Chop "missing on several taps")
      const pine = id === 'pine' && api.sel === 'hero';
      const lockedCabin = id === 'cabin' && api.sel === 'hero' && !w.cabin.taken && !h.lockpick;
      const knifeless = id === 'deer' && api.sel === 'hero' && !w.deer.alive && !h.knife && (w.deer.meat > 0 || w.deer.hide > 0);
      const coldRoad = id === 'sign' && api.sel === 'hero' && !w.jacket.done;
      // (the window too: its icon and price before there are the logs for it)
      const unsetWin = id === 'window' && !w.window && !!w.done.hearth_lit;
      // (the hearth's icon whenever something on its menu can be done: the most pressing action's picture)
      const menu = id === 'hearth' && menuFor('hero').some((k) => !hearthLack(w, k));
      // (a bed: lie down in it, whoever's selected; Ana and Pip: the fire, the beds, the door to shut it, Ana's chair to
      // knit in, Pip's snow pile)
      const bed = sp && w.spots[sp] === 'bed';
      const mine = api.sel !== 'hero';
      // (the workbench, once it stands: its menu, the shotgun and shells)
      const benchMenu = id === 'workbench' && !!w.workbench && !mine;
      const how = benchMenu ? 'craft' : bed ? howOf(w, id, 'sleep', api.sel)
        : id === 'barrel' || id === 'table' ? howOf(w, id, null, api.sel)
        : sp && w.spots[sp] === 'rocker' ? howOf(w, id, 'knit', api.sel)
        : mine ? (id === 'hearth' ? (menuFor(api.sel).some((k) => !hearthLack(w, k, api.sel)) ? 'feed' : null)
          : id === 'snowPile' ? howOf(w, id, 'fetch', api.sel) : id === 'door' ? howOf(w, id, null, api.sel)
          // (Pip: the hares from the snares, the tins in the crate and the cabin: 2026-12-20, Oleg)
          : api.sel === 'pip' && ['snares', 'crate', 'cabin'].includes(id) ? howOf(w, id, null, 'pip') : null)
        : spot ? 'build' : unset ? 'set' : broken ? 'repair' : unsetWin ? 'board' : pine ? 'chop'
        // (shown faded, with why, till he can: the cabin locked, the deer to skin with no knife, the pass too cold without the
        // jacket: 2026-12-22, Oleg, "action visible without jacket but explain its too cold to travel")
        // (not once the road is travelled: a dead Travel button stayed, QA STORY2-1, 2026-12-22)
        : lockedCabin ? 'search' : knifeless ? 'skin' : id === 'sign' && !w.done.travelled ? 'travel'
        // (the chopping block: its card, for the logs he carries and the house's: 2026-12-08)
        : id === 'block' ? howOf(w, id, 'split') : howOf(w, id) || (menu ? 'feed' : null);
      // (near: about 2.8 m, half what it was: 2026-12-05, Oleg; and on the same floor, not on the stairs)
      // (Pip's snow pile shows from anywhere near the door)
      // (the wolf and the deer: from as far as he shoots, the icon over the animal; the cabin from its doorstep)
      // (a live deer too: shot from range, once the wolf is gone, 2026-12-22)
      // (and the deer he shot: its Skin / Needs knife from where he fired, not only at 2.8 m: QA 2026-12-22)
      const ranged = RANGED.includes(id) || id === 'deer';
      const x = ranged ? w[id].x : thingX(w, id, api.sel), near = !me.stairs && !me.sleep && thingFloor(id, w) === (me.floor || 0) && (api.sel === 'pip' && id === 'snowPile' ? Math.abs(x - me.x) < 6
        : ranged ? Math.abs(x - me.x) < CFG.gun.range + 3 : id === 'cabin' ? Math.abs(x - me.x) < 4
        : Math.abs(x - me.x) < 2.8 && (id === 'door' || inside(x) === inside(me.x)));
      // (not over what the selected person is using already: eating at the table, drinking, stirring the pot)
      const using = (me.task && me.task.id === id) || (me.tend && id === 'hearth');
      // (and the guide's button now, wherever it is: 2026-12-07, Oleg, "bring back the action highlights")
      // (the deer's Skin only once it's down: it showed over the deer still on its feet: play test 2026-12-22, Sam)
      const falling = id === 'deer' && !w.deer.alive && w.played - (w.deer.downAt ?? -99) < 3.6;
      const show = !!how && !using && !falling && (near || api.hover === id || api.guide.act === id);
      a.style.display = show ? '' : 'none';
      if (!show) continue;
      // (the snares' icon shows their price, 2 logs, until they're set: player test 2026-12-05d, they took the logs silently)
      // (and the window's, 2 logs, before it's boarded: player test 2026-12-05d)
      const price = unset ? CFG.snares.logs : broken ? (id === 'stairs' ? CFG.stairs.repairLogs : CFG.snares.repairLogs) : unsetWin ? CFG.window.logs : 0;
      // (and the snares' wire, 1 scrap: 2026-12-20, Oleg)
      const scrapPrice = unset ? CFG.snares.scrap : 0;
      // (whether there's enough for it in the key too: the stairs' 3 stayed red with 4 logs in the house, drawn when there were
      // fewer: 2026-12-22, Oleg)
      const logsShort = price && (w.store.logs || 0) + (packOf(w, 'hero').logs || 0) < price, scrapShort = scrapPrice && (w.store.scrap || 0) + (packOf(w, 'hero').scrap || 0) < scrapPrice;
      const key = VERB[how] + (price ? `:price${logsShort ? 'L' : ''}${scrapShort ? 'S' : ''}` : '') + (unset ? `:${snaresLack(w) || ''}` : '');
      // (and its word under it: 2026-12-07, Oleg)
      // (Chop faded: why, in its word, and the next log's bar while the pine regrows: the testers tapped a faded Chop that
      // "did nothing, no message": 2026-12-09)
      // (the snares short of their wire or stakes: said, and the short one red: QA STORY1-3, 2026-12-22)
      const snLack = unset && !howOf(w, id) ? snaresLack(w) : null;
      // (a full pack said first: at a bare pine with a full pack it said Regrowing: QA needs run, 2026-12-22)
      const pineWhy = pine && !howOf(w, 'pine') ? (packUsed(w) >= packCap('hero', w) || w.wood > 0 ? 'Pack full' : 'Regrowing') : lockedCabin ? 'Locked' : knifeless ? 'Needs knife'
        : snLack === 'scrap' ? 'Needs scrap' : snLack === 'logs' ? 'Needs logs' : null;
      // (Ana's rocking chair: sewing the jacket while there's a hide for it, else knitting: 2026-12-20)
      const sewing = how === 'knit' && !jacketLack(w);
      const word = pineWhy || (id === 'hearth' && how === 'feed' ? 'Fire' : sewing ? ACT_WORD.sew : ACT_WORD[how] || '');
      if (a.dataset.verb !== key + word) {
        a.innerHTML = pic(VERB[how], 26) + (price ? `<span class="cost"><span class="${logsShort ? 'short' : ''}">${price}${pic('logs', 13)}</span>${scrapPrice ? ` <span class="${scrapShort ? 'short' : ''}">${scrapPrice}${pic('scrap', 13)}</span>` : ''}</span>` : '') + (word ? `<span class="lbl">${word}</span>` : '');
        a.dataset.verb = key + word;
        a.setAttribute('aria-label', word);
      }
      a.classList.toggle('faded', (spot && w.store.logs < Math.min(...spotItems(w, sp).map((it) => (it === 'workbench' ? CFG.workbench : CFG.furniture[it]).logs))) || ((unset || broken) && !howOf(w, id)) || (unsetWin && !howOf(w, 'window')) || (pine && !howOf(w, 'pine'))
        || lockedCabin || knifeless || coldRoad);
      if (pineWhy === 'Regrowing') {
        let g = a.querySelector('.grow i');
        if (!g) {
          a.insertAdjacentHTML('beforeend', '<span class="grow"><i></i></span>');
          g = a.querySelector('.grow i');
        }
        g.style.width = `${Math.round(100 * Math.min(1, (w.woodClock || 0) / CFG.wood.regrowSec))}%`;
      }
      a.classList.toggle('hot', api.hover === id);
      // (the stairs' over the flight itself, up from the barrel's and the workbench's: 2026-12-07; further up the flight,
      // over its upper gap, clear of the workbench's Build: 2026-12-12, Oleg, "workbench build/make icon and staircase build
      // icon are too close to each other")
      // (the wolf's Shoot beside Luka, on its side, not riding on the wolf as it moves: taps missed it, all four testers who
      // shot, 2026-12-19)
      // (Luka indoors: by the door he'd go out of, not beside him over the fire's button: play test 2026-12-22, Sam)
      const sp0 = id === 'wolf' ? scene.toScreen(inside(me.x) ? A.door - 0.6 : me.x + Math.sign(w.wolf.x - me.x || 1) * 1.6, 2.9, 0)
        : scene.toScreen(id === 'stairs' ? STAIRS_ICON_X() : id === 'sign' ? A.sign + 0.5 : x, (HEIGHT[id] || 2.2) + lift(id, w), 0);
      // (off the screen, no button: they were pinned at its edge, piled on each other and over the people's cards; the
      // guide's own still is, with its arrow at it: 2026-12-08, Oleg's simplify pass)
      if (!onScreen(sp0) && api.guide.act !== id) {
        a.style.display = 'none';
        continue;
      }
      place(a, clearBar(keepIn(sp0, 19, 40)), -19, -19);
    }


    // the build card: its price against the store, and it closes if Luka walks far away
    if (buildOpen && buildAt === 'bench') {
      // the workbench's menu: each thing's price against the store; the shotgun once made, done
      for (const c of cardsEl.querySelectorAll('.card')) {
        const it = c.dataset.what, lack = benchLack(w, it), need = BENCH_NEED[it];
        // (the rifle under way: how far mended, its scrap in it already)
        const mending = it === 'rifle' && w.rifleFix.paid && lack !== 'have', pct = Math.floor((100 * w.rifleFix.t) / CFG.rifle.sec);
        const key = `${lack}|${need.map(([k]) => `${k}${w.store[k] || 0}`).join(',')}|${mending ? pct : ''}`;
        if (c.dataset.key === key) continue;
        c.dataset.key = key;
        // (the broken rifle itself, in red till it's found in the hunter's cabin)
        c.querySelector('.price').innerHTML = lack === 'have' ? '' : mending ? `<span>${pct}% mended</span>` : (lack === 'rifle' ? `<span class="short">${pic('rifle', 20)}</span> ` : '')
          + need.map(([k, m]) => `<span class="${(w.store[k] || 0) < m ? 'short' : ''}">${pic(k, 18)} ${m}${k === 'scrap' ? ' scrap' : k === 'empty' ? ' empty tin' : ''}</span>`).join(' ')
          + (it === 'scrap' ? ` <span class="makes">→ 1${pic('scrap', 16)}</span>` : it === 'rifle' ? ' <span class="makes">a quarter day\'s work</span>' : '');
        c.querySelector('.why').textContent = lack === 'have' ? '✓' : lack === 'scrap' ? 'Scrap: hammer empty tins flat here' : lack === 'empty' ? 'Empty tins: eat a tin at the table' : lack === 'logs' ? 'Logs: chop at the fallen pine' : '';
        c.querySelector('.why').style.color = lack === 'have' ? '#5fae5f' : '';
        c.classList.toggle('short', !!lack);
      }
      const bs = benchAt(w), up = bs && bs.floor ? ATTIC_Y - FLOOR : 0, at = scene.toScreen(benchX(w), 3.0 + up, bs ? SPOT_Z[bs.id] : -1.6), half = Math.max(104, (build.offsetWidth || 0) / 2 + 2);
      const barBottom = top.getBoundingClientRect().bottom + 6;
      const cardH = build.offsetHeight || 200, y = Math.min(innerHeight - 4, Math.max(barBottom + cardH, at.y));
      place(build, { x: clearCards(Math.max(half + 4, Math.min(innerWidth - half - 4, at.x)), half, y - cardH), y }, -half, -cardH);
      const dist = Math.abs(h.x - benchX(w)) + ((h.floor || 0) !== (bs && bs.floor ? 1 : 0) ? 5 : 0);
      if (buildDist === null) buildDist = dist;
      if (dist > Math.max(6, buildDist + 0.5)) api.closeBuild();
    } else if (buildOpen && buildAt === 'table') {
      for (const c of cardsEl.querySelectorAll('.card')) {
        const it = c.dataset.what, have = it === 'stew' ? w.store.stew : w.store.cans, key = `${have}|${w.store.scrap}`;
        if (c.dataset.key === key) continue;
        c.dataset.key = key;
        c.querySelector('.price').innerHTML = `<span class="${have < 1 ? 'short' : ''}">${pic(it === 'stew' ? 'stew' : 'cans', 18)} 1</span>`
          + (it === 'can' ? `<span class="makes">→ 1${pic('empty', 16)} empty tin</span>` : '');
        c.querySelector('.why').textContent = have < 1 ? 'none left' : it === 'stew' ? 'Fills you up' : 'Fills a little';
        c.querySelector('.why').style.color = have < 1 ? '' : '#6b5a48';
        c.classList.toggle('short', have < 1);
      }
      const at = scene.toScreen(A.table, 2.6, -1.1), half = Math.max(100, (build.offsetWidth || 0) / 2 + 2);
      const barBottom = top.getBoundingClientRect().bottom + 6;
      const cardH = build.offsetHeight || 170, y = Math.min(innerHeight - 4, Math.max(barBottom + cardH, at.y));
      place(build, { x: clearCards(Math.max(half + 4, Math.min(innerWidth - half - 4, at.x)), half, y - cardH), y }, -half, -cardH);
      const dist = Math.abs(me.x - A.table) + (me.floor ? 5 : 0);
      if (buildDist === null) buildDist = dist;
      if (dist > Math.max(6, buildDist + 0.5)) api.closeBuild();
    } else if (buildOpen && buildAt === 'block') {
      // the chopping block's card: how many logs to split, from his backpack first, then the house's; what they make
      // (2026-12-08, the simplify pass)
      // (2 to start with, a fire's feeding: the rest stay logs, for building, unless more are chosen)
      const c = cardsEl.querySelector('.card'), most = splitAvail(w);
      if (!qty.split) qty.split = Math.min(2, most);
      qty.split = Math.max(1, Math.min(Math.max(1, most), qty.split));
      const n = qty.split, key = `${n}|${most}`;
      if (c && c.dataset.key !== key) {
        c.dataset.key = key;
        c.querySelector('.qn').textContent = n;
        c.querySelectorAll('.q').forEach((b) => b.classList.toggle('off', (b.dataset.d < 0 && n <= 1) || (b.dataset.d > 0 && n >= most)));
        c.querySelector('.price').innerHTML = `<span class="${most < n ? 'short' : ''}">${pic('logs', 18)} ${n}</span><span class="makes">→ ${n * CFG.split.firewoodPerLog}${pic('firewood', 16)}</span>`;
        c.querySelector('.why').textContent = most ? '' : 'no logs';
        c.classList.toggle('short', !most);
      }
      const at = scene.toScreen(A.block, 2.6, 0), half = Math.max(86, (build.offsetWidth || 0) / 2 + 2);
      const barBottom = top.getBoundingClientRect().bottom + 6;
      const cardH = build.offsetHeight || 170, y = Math.min(innerHeight - 4, Math.max(barBottom + cardH, at.y));
      place(build, { x: clearCards(Math.max(half + 4, Math.min(innerWidth - half - 4, at.x)), half, y - cardH), y }, -half, -cardH);
      const dist = Math.abs(h.x - A.block) + (h.floor ? 5 : 0);
      if (buildDist === null) buildDist = dist;
      if (dist > Math.max(6, buildDist + 0.5)) api.closeBuild();
    } else if (buildOpen && buildAt === 'hearth') {
      // the hearth's menu: each action's cost against the store, and why it can't be done now
      for (const c of cardsEl.querySelectorAll('.card')) {
        const it = c.dataset.what, lack = hearthLack(w, it, api.sel), lit = w.fire.lit;
        // (how much: snow up to what's in store and a pot's worth, pots of stew up to the hares and the water for them; pieces
        // on the fire up to what fits and what there is: 2026-12-08)
        const most = it === 'pot' ? Math.min(w.store.snow, CFG.pot.maxSnow) : it === 'cook' ? Math.min(w.store.meat, w.store.water, CFG.pot.maxStews)
          : lit ? Math.min(feedRoom(w), feedAvail(w)) : 1;
        if (it === 'pot' && !qty.pot) qty.pot = Math.min(4, most);
        if (it === 'feed' && !qty.feed) qty.feed = most;
        qty[it] = Math.max(1, Math.min(Math.max(1, most), qty[it] || 1));
        const n = qty[it];
        // (feeding a lit fire: firewood first, then logs, as many as chosen, each shown; lighting it: firewood only; a
        // baseline tester saw his logs drop by 3 when the card said 1)
        const fw = Math.min(n, w.store.firewood);
        const need = it === 'feed' ? (lit ? [['firewood', fw], ['logs', n - fw]].filter(([, m], i) => m > 0 || (i === 0 && n - fw === 0)) : [['firewood', CFG.fire.lightFuel]])
          : it === 'pot' ? [['snow', n]] : [['meat', CFG.stew.meat * n], ['water', CFG.stew.water * n]];
        if (it === 'feed') c.querySelector('.card-name').textContent = lit ? 'Feed fire' : 'Light fire';
        const key = `${lack}|${n}|${most}|${lit}|${need.map(([k]) => `${k}${w.store[k] || 0}`).join(',')}`;
        if (c.dataset.key === key) continue;
        c.dataset.key = key;
        const qn = c.querySelector('.qn');
        // (lighting takes its fixed firewood: no − and + for it)
        c.querySelector('.qty').style.display = it === 'feed' && !lit ? 'none' : '';
        if (qn) {
          qn.textContent = n;
          c.querySelectorAll('.q').forEach((b) => b.classList.toggle('off', (b.dataset.d < 0 && n <= 1) || (b.dataset.d > 0 && n >= most)));
        }
        // (the price, and what it makes: as much water as snow; 3 portions a pot)
        c.querySelector('.price').innerHTML = need.map(([k, m]) => `<span class="${(w.store[k] || 0) < m ? 'short' : ''}">${pic(k, 18)} ${m}</span>`).join(' ')
          + (it === 'cook' ? `<span class="makes">→ ${CFG.stew.portions * n}${pic('stew', 16)}</span>` : it === 'pot' ? `<span class="makes">→ ${n}${pic('water', 16)}</span>` : '');
        const why = WHY[lack];
        c.querySelector('.why').textContent = typeof why === 'object' ? why[it] : why || '';
        c.classList.toggle('short', !!lack);
      }
      const at = scene.toScreen(A.hearth, 3.0, -1.8), half = Math.max(152, (build.offsetWidth || 0) / 2 + 2);
      const barBottom = top.getBoundingClientRect().bottom + 6;
      const cardH = build.offsetHeight || 220, y = Math.min(innerHeight - 4, Math.max(barBottom + cardH, at.y));
      place(build, { x: clearCards(Math.max(half + 4, Math.min(innerWidth - half - 4, at.x)), half, y - cardH), y }, -half, -cardH);
      // (closed when the one it's for walks away from the hearth, or goes upstairs)
      const dist = Math.abs(me.x - A.hearth) + (me.floor ? 5 : 0);
      if (buildDist === null) buildDist = dist;
      if (dist > Math.max(6, buildDist + 0.5)) api.closeBuild();
    } else if (buildOpen) {
      const bench = buildAt === 'workbench', s = bench ? null : CFG.spots.find((p) => p.id === buildAt);
      const have = { logs: w.store.logs, scrap: w.store.scrap };
      for (const c of cardsEl.querySelectorAll('.card')) {
        const it = c.dataset.what, need = bench || it === 'workbench' ? { logs: CFG.workbench.logs, scrap: CFG.workbench.scrap } : { logs: CFG.furniture[it].logs };
        for (const k of Object.keys(need)) if (!need[k]) delete need[k];
        // (furniture needs the workbench first: its picture in red on the price until it stands)
        const noBench = !bench && it !== 'workbench' && !w.workbench;
        c.querySelector('.price').innerHTML = (noBench ? `<span class="short">${workbenchPic(20)}</span>` : '')
          + Object.keys(need).map((k) => `<span class="${have[k] < need[k] ? 'short' : ''}">${pic(k, 18)} ${need[k]}</span>`).join(' ');
        c.classList.toggle('short', noBench || Object.keys(need).some((k) => have[k] < need[k]));
      }
      const x = bench ? A.workbench : s.x, fl = bench ? 0 : s.floor;
      // (closed when he walks away from it: QA 2026-12-05 FEATURE-1; the Roblox build closes it past 11 studs; a card
      // opened from further off closes once he goes further still; a floor apart counts as 5 m)
      const dist = Math.abs(h.x - x) + (h.floor !== fl ? 5 : 0);
      if (buildDist === null) buildDist = dist;
      const gone = bench ? w.workbench || w.drift > 0 : !spotOpen(w, s.id);
      if (gone || dist > Math.max(6, buildDist + 0.5)) api.closeBuild();
      else {
        const half = build.classList.contains('wide') ? 168 : 86, z = bench ? -1.6 : -1.8, at = scene.toScreen(x, 2.4 + (fl ? ATTIC_Y - FLOOR : 0), z);
        const cx = Math.max(half + 4, Math.min(innerWidth - half - 4, at.x));
        // (above the spot when it fits under the top bar, else just below its floor, so the spot and Luka stay in view:
        // QA 2026-12-05b UI-1, on a sideways phone it was pushed down over the attic)
        // (under the top bar as it really is: two rows of chips on a phone: QA 2026-12-05c UI-2)
        const barBottom = top.getBoundingClientRect().bottom + 6;
        if (at.y - 150 >= barBottom) place(build, { x: cx, y: at.y }, -half, -150);
        else {
          // (else beside the spot, at its height: below the attic's floor it covered Luka standing downstairs: QA
          // 2026-12-05c UI-3)
          const cardH = build.offsetHeight || 160, wide = half * 2, mid = scene.toScreen(x, (fl ? ATTIC_Y : FLOOR) + 1.0, z);
          const left = mid.x + 46 + wide <= innerWidth - 4 ? mid.x + 46 : Math.max(4, mid.x - 46 - wide);
          place(build, { x: left, y: Math.max(barBottom, Math.min(innerHeight - cardH - 8, mid.y - cardH / 2)) }, 0, 0);
        }
      }
    }

    // (an open card kept clear of the guide's panel: moved up over it when there's room under the top bar: QA UI-3,
    // 2026-12-08, at 800x450 the panel hid the bottom of a build spot's cards)
    build.style.marginTop = '';
    if (buildOpen) {
      const gp = document.querySelector('.g-panel.on');
      if (gp) {
        const b = build.getBoundingClientRect(), g = gp.getBoundingClientRect(), barB = top.getBoundingClientRect().bottom + 6;
        if (b.bottom > g.top - 4 && b.top < g.bottom && b.right > g.left && b.left < g.right) {
          const up = Math.min(b.bottom - (g.top - 6), Math.max(0, b.top - barB));
          if (up > 0) build.style.marginTop = `${-up}px`;
        }
      }
    }

    // frost at the edges when you're cold outside
    const cold = !inside(me.x) ? Math.max(0, (40 - me.warmth) / 40) : 0;
    frost.style.opacity = cold.toFixed(2);

    if (toastT > 0) {
      toastT -= dt;
      if (toastT <= 0) toast.classList.remove('on');
    }
    void phaseOf;
  }

  let buildOpen = false, thinkClock = 0, howlAt = -99, thought = null, nextThought = 4, lastThinker = -1;
  const doingNow = {}, saidAt = {}, autoNow = {};
  const api = {
    // (something heard: the wolf's howl, for their thoughts)
    heard(type, e) {
      if (type === 'howl') howlAt = thinkClock;
      // (arrived where they went to see to something: what they make of it, at once)
      if (type === 'noticed' && e && lastWorld && NOTICE[e.id] && thinkClock - (saidAt[`${e.who}:noticed`] ?? -99) >= 6) {
        // (a need at its worst: that, not what they came across: 2026-12-22, Oleg)
        const n = personOf(lastWorld, e.who).needs, worst = n.thirst >= 3 || n.hunger >= 3 || n.tired >= 3;
        const line = worst ? (thoughtOf(lastWorld, e.who, 99, thinkClock) || {}).text : NOTICE[e.id](lastWorld)[e.who];
        if (line && !(thought && thought.doing && thought.until > thinkClock)) {
          saidAt[`${e.who}:noticed`] = thinkClock;
          thought = { who: e.who, text: line, until: thinkClock + 3.2, doing: true };
          nextThought = thinkClock + THINK_EVERY;
        }
      }
      // (a handful of snow, very thirsty outside: said as they stop for it: 2026-12-22, Oleg)
      if (type === 'snow_eat' && e && SNOW_SAYS[e.who]) {
        thought = { who: e.who, text: SNOW_SAYS[e.who], until: thinkClock + 3, doing: true };
        nextThought = thinkClock + THINK_EVERY;
      }
      // (a thing done: its line now)
      if (DONE_BY[type]) {
        const [k, who] = DONE_BY[type](e || {}), line = DOING[k] && DOING[k][who];
        if (line && thinkClock - (saidAt[`${who}:${k}`] ?? -99) >= 20) {
          saidAt[`${who}:${k}`] = thinkClock;
          thought = { who, text: line, until: thinkClock + 2.8, doing: true };
          nextThought = thinkClock + THINK_EVERY;
        }
      }
      // (refused, freezing: said at once)
      const says = !e ? REFUSE_SAYS : e.why === 'wolf' ? REFUSE_WOLF : e.why === 'full' ? REFUSE_FULL : e.why === 'quenched' ? REFUSE_QUENCHED
        : e.why === 'locked' ? REFUSE_LOCKED : e.why === 'noKnife' ? REFUSE_NOKNIFE : e.why === 'snaresShort' ? REFUSE_SNARES : e.why === 'snaresEmpty' ? REFUSE_SNARES_EMPTY : e.why === 'coldTravel' ? REFUSE_COLD_TRAVEL : e.why === 'tiredFar' ? REFUSE_TIRED_FAR : REFUSE_SAYS;
      if (type === 'refuse' && e && says[e.who] && thinkClock - (saidAt[`${e.who}:refuse`] ?? -99) >= 4) {
        saidAt[`${e.who}:refuse`] = thinkClock;
        thought = { who: e.who, text: says[e.who], until: thinkClock + 3, doing: true };
        nextThought = thinkClock + THINK_EVERY;
      }
    },
    update, show, hover: null, sel: 'hero', portraits: {}, wants: {},
    // the guide (src/view/guide.js): act, the button it points at, shown wherever that thing is
    guide: { act: null },
    // (the way home: the chosen one's, beside their card)
    actEl: (id) => (id === 'home' ? homeBtns[api.sel] : acts[id] || null),
    cardEl: (who) => cards[who] || null,
    menuCard: (what) => (buildOpen ? cardsEl.querySelector(`.card[data-what="${what}"]`) : null),
    get buildAt() { return buildAt; },
    onSelect: () => {},
    onRecenter: () => {},
    setPortraits(p) {
      api.portraits = p;
      for (const who of PEOPLE) if (p[who]) cards[who].querySelector('img').src = p[who];
    },
    onUse: () => {}, onHome: () => {}, onBuild: () => {}, onHearth: () => {}, onCraft: () => {}, onShort: () => {}, onEat: () => {},
    openBuild(at = 'workbench') {
      // (the hearth's cards depend on who's selected: always made afresh)
      // (a build spot's too: what can go there changes, the workbench then furniture, one rocking chair: 2026-12-22)
      if (buildAt !== at || at === 'hearth' || CFG.spots.some((s) => s.id === at)) fillCards(at);
      buildAt = at;
      buildDist = null;
      buildOpen = true;
      build.classList.add('on');
    },
    closeBuild() { buildOpen = false; build.classList.remove('on'); },
    get buildOpen() { return buildOpen; },
  };
  return api;
}
