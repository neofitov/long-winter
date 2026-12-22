// The winter's story and its quests (2026-12-07, Oleg: "change storytelling narration to fairytale something in the genre
// of little red riding hood, hanzel and gretel, The Three Little Pigs", "give option to review the story like a diary that
// gives you quests", a guide through the first ones; then "quests right now are too many. try to fold them into 10 quest
// each one going to a more complex scenario to cover all game basics"; then without the night's and the wolf's, and the door
// and the window in their own quest only).
//
// Eleven quests, each a little more than the one before, together the game's basics: the fire; drinking and eating; wood
// (looking along the valley, walking, chopping, splitting, going home); the draught (the window: only there);
// the snares; water from snow; hare stew; the workshop (the workbench and a bed); then a ladder on: the stairs up to
// the attic, a bed for Ana, Ana's rocking chair (2026-12-08).
// The first six are steps in order, each saying who does it, what to tap (use: a thing's button, 'home' for the way home;
// card: a card on that thing's menu; walkTo: first walk there) and when it's done: the tally of one kind of event since the
// winter began reaching `need`, or `met`, by how things are now; `after`: seconds the game runs on before the next, so what
// it led to is seen. The guide's tour leads through these six in a new winter. The last two are worked out step by step
// from how things are (questPlan), and ticked off once done. Each quest done adds its lines to the story in the diary.
import { dayOf, packRoom, spotOpen, inside, personOf, freezingCold, thingX, homeWarms, wolfKeepsIn, packOf, rockerSpot, eatLack, jacketLack } from './world.js';
import { CFG } from '../config.js';

export const TITLE = 'The Long Winter';
export const OPENING = 'Once upon a time, in a valley where the snow fell and fell, there stood an old lodge at the edge of a dark pine wood. '
  + 'In it lived Luka the carpenter, his old mother Ana and his little son Pip. One winter the snow shut the valley off from the whole wide world, '
  + 'the fire in the hearth went out, and somewhere deep in the wood a hungry wolf began to prowl.';
// (the end of what there is for now: Luka sets off over the pass from the road sign, warm in Ana's jacket: 2026-12-22, Oleg)
export const END_TALE = 'And so Luka, warm in the jacket his mother had sewn from the deer\'s hide, set off along the road over the snowy pass. '
  + 'The wolf was gone from the valley, there was wood by the fire and water in the barrel, and the little lodge was snug and warm. '
  + 'What Luka found beyond the pass… that is a story for another day.';
export const GUIDE_END = 'And so the little family was warm and fed, with wood by the fire and water in the barrel. '
  + 'But the winter was long, and the nights were cold and dark, and the wolf was still out there in the wood…';

const packed = (w, kind, who = 'hero') => packOf(w, who)[kind] || 0;
// (the firewood split, in his backpack and at home)
const fireWood = (w) => w.store.firewood + packed(w, 'firewood');
// (the logs to split: his backpack's, and the house's, which the block splits too)
const anyLogs = (w) => w.store.logs + packed(w, 'logs');
// (a step that uses something says so: needs, whether it's there now; without it, back: the step of the quest that gets it,
// or refill: the way to get it from outside the quest, shown in its place till it's there: 2026-12-07, Oleg, "quest
// requiring multiple steps should check if resources for the current step is available if not return the char to the prev
// step")

// what quests are and why to do them, in a line: the first quest says it, and the diary's Help (2026-12-13, Oleg; one short
// line: 2026-12-19, Oleg)
export const QUEST_WHAT = '<b>Quests</b> are what the family needs most: finish them to see everyone through the winter.';
// (2026-12-19, Oleg: only the first, Light the fire, is led by itself; the rest the player takes on or not, one at a time,
// shown when it comes up; and a quest is done when what it asks for is done, in any order, guided or not: each has its
// done(w) on what happened (the tallies of the events) and how things are, its steps only for the guide)
// each quest's chapter in docs/story-script.md (the stats' 'ch': 2026-12-22)
export const CHAPTER = { fire: 1, draught: 1, bench: 1, tins: 1, snares: 1, water: 1, stew: 2, workshop: 2, stairs: 2, anabed: 2,
  rocker: 2, lockpick: 3, cabin: 3, rifle: 4, wolf: 4, knife: 5, jacket: 5, road: 6 };
// a quest's story line as this winter went: the first fire lit by whoever lit it (the line had Ana strike the spark even
// when Luka lit it: QA STORY1-2, 2026-12-22)
export const taleOf = (q, w) => (q.id === 'fire' && w && (w.firstFireBy === 'hero' || w.firstFireBy === 'pip')
  ? q.story.replace('Then old Ana knelt at the cold hearth', w.firstFireBy === 'pip' ? 'Then little Pip knelt at the cold hearth' : 'Then Luka knelt at the cold hearth')
  : q.story);
export const QUESTS = [
  // (and the wood for it first: the family starts with nothing, so Luka chops and splits the firewood, and Ana lights it:
  // 2026-12-21, Oleg, "family should start with 0 resources"; "Wood for the fire", its own quest before, is folded in)
  { id: 'fire', tour: true, title: 'Light the fire', how: 'Luka chops logs at the fallen pine and splits them at the chopping block; Ana keeps the hearth: she lights the fire with the firewood.',
    done: (w) => w.fire.lit || tallied(w, 'lit') >= 1,
    story: 'Luka took up his axe and went out into the snow, to the great pine the storm had felled. Chop, chop! went the axe. At the block by the lodge he split the logs, for a log will not burn until it is split. Then old Ana knelt at the cold hearth and struck a spark. The little flame caught, and grew, and the cold crept away under the door. "Hooray!" cried all three.',
    steps: [
      // (Chop in sight at once, wherever the pine is: a tap on it walks him there and chops; no dragging the view or tapping
      // the snow first: 2026-12-22, Oleg, "for the light fire quest you can remove the drag suggestion and the click snow
      // suggestion ... and replace it with clicking chop wood icon directly icon showing in the players field of view"; on a
      // phone held upright the drag never reached the pine)
      { who: 'hero', use: 'pine', met: (w) => anyLogs(w) >= 2 || fireWood(w) >= CFG.fire.lightFuel || w.fire.lit, after: 0.4,
        say: 'Choose Luka, then tap Chop: he walks to the fallen pine and chops it into logs.', again: 'No logs left to split: back to the fallen pine to chop more.' },
      // (the block's card, how many to split; done once he's split enough for the fire and stopped)
      { who: 'hero', use: 'block', card: 'split', met: (w) => (fireWood(w) >= CFG.fire.lightFuel || w.fire.lit) && !(w.hero.order && w.hero.order.use === 'block'), after: 0.6,
        say: 'At the chopping block by the lodge, tap Split, then Split logs: a log burns only once it is split.',
        needs: (w) => anyLogs(w) >= 1 || fireWood(w) >= CFG.fire.lightFuel || w.fire.lit || !!(w.hero.order && w.hero.order.use === 'block'), back: 0 },
      { who: 'hero', use: 'home', met: (w) => w.store.firewood >= CFG.fire.lightFuel || w.fire.lit, after: 0.4, say: 'Tap Go home: the firewood goes by the fire.',
        needs: (w) => fireWood(w) >= CFG.fire.lightFuel || w.fire.lit, back: 0 },
      { who: 'ana', use: 'hearth', card: 'feed', tally: 'lit', need: 1, after: 4.4, say: 'Choose Ana, tap the fireplace, then Light fire.',
        needs: (w) => w.fire.lit || w.store.firewood >= CFG.fire.lightFuel, back: 0 },
    ] },
  // (the window only: the door shuts by itself now, 2026-12-08, the simplify pass)
  { id: 'draught', title: 'Keep the draught out', how: 'The broken window lets the wind in, and the fire burns away much faster: board up the window.',
    done: (w) => !!w.window,
    story: 'But the wind was a sly old thing. In through the broken window it crept, and the hungry fire gobbled up its wood far too fast. So Luka nailed boards across the window, and the fire settled down to a slow, happy glow.',
    steps: [
      { who: 'hero', use: 'window', met: (w) => !!w.window, after: 1.6, say: 'The broken window lets the wind in: see the fire roar and burn away? Luka boards it up with 2 logs.',
        needs: (w) => w.store.logs >= CFG.window.logs, refill: (w) => logsFor(w, CFG.window.logs, 'the window') },
    ] },
  // (the workbench, and the tins and their scrap, before the snares: the snares' wire is scrap metal now, made at the
  // workbench from an empty tin: 2026-12-20, Oleg, "before catching rabbits and cooking food teach the player how to eat
  // from cans and create scrap metal"; the workbench was the workshop quest's, after the stew)
  // (on a build spot downstairs the player picks: 2026-12-22, Oleg)
  { id: 'bench', title: 'A workbench', how: 'Luka builds a workbench from 5 logs on a build spot, wherever you like: he makes and mends things at it.',
    done: (w) => !!w.workbench,
    story: 'A carpenter is not himself without his bench. From five good logs Luka built a sturdy workbench, and hung his hammer over it.' },
  { id: 'tins', title: 'Tins and scrap', how: 'Luka is hungry: he fetches the tins from the old crate up the valley, past the fallen pine, eats one at the table, then hammers the empty tin flat at the workbench into scrap metal.',
    done: (w) => tallied(w, 'scrap') >= 1,
    story: 'Luka\'s belly rumbled. Far up the valley he dug an old crate out of the snow, with a few tins in it. At home he opened a tin of beans and ate it cold, and the empty tin he did not throw away: at his workbench he hammered it flat, bang, bang, bang, into a strip of good scrap metal. "Wire for a snare," said he.' },
  { id: 'snares', title: 'Snares for hares', how: 'Luka sets the snares by the hare tracks, past the fallen pine: 2 logs for the stakes, 1 scrap metal for the wire.',
    done: (w) => !!w.snares.set,
    story: 'Out he went once more, and by the hare tracks past the pine he drove in two stakes and strung his wire between them. "By morning, a hare for the pot," said he.' },
  // (Pip's backpack: full, he waits at the pile till he's sent home, so Go home is a step again: 2026-12-20, Oleg)
  { id: 'water', title: 'Water from snow', how: 'Pip fills his backpack with snow, takes it home and melts the snow into water.',
    done: (w) => tallied(w, 'water') >= 1,
    story: 'Now it was Pip\'s turn. Out he ran with his little backpack, filled it to the top with clean white snow and carried it home without spilling a flake. He tipped the snow into the pot, and stirred and stirred till it was water for the barrel.',
    steps: [
      { who: 'pip', use: 'snowPile', met: (w) => packed(w, 'snow', 'pip') >= CFG.pip.pack || (packed(w, 'snow', 'pip') >= 1 && !pipScooping(w)) || w.store.snow >= 1 || w.pot.snow > 0, after: 0.4,
        say: 'Choose Pip, then tap the snow pile outside: he fills his backpack.', again: 'No snow left to melt: back to the snow pile, Pip.' },
      { who: 'pip', use: 'home', met: (w) => (w.store.snow >= 1 || w.pot.snow > 0) && inside(w.pip.x), after: 0.4, say: 'Tap Go home: Pip takes the snow in.',
        needs: (w) => packed(w, 'snow', 'pip') >= 1 || w.store.snow >= 1 || w.pot.snow > 0, back: 0 },
      // (snow in the house to melt, or melting already; none, back to the pile; the fire lit for it)
      { who: 'pip', use: 'hearth', card: 'pot', tally: 'water', need: 1, after: 1.6, say: 'Tap the fireplace, then Make water.',
        needs: (w) => w.store.snow >= 1 || w.pot.snow > 0, back: 0 },
    ] },
  // (the id kept, for the saves: the workbench is its own quest now, 2026-12-20)
  // (before the stew now: something to build while the snares wait for a hare: 2026-12-22, Oleg, "move making the bed quest
  // before cooking rabits quest so that the player has something todo while waiting for snare to catch rabit")
  { id: 'workshop', title: 'A proper bed', how: 'Luka builds a bed on a build spot: the tired rest in a bed.',
    done: (w) => !!w.workbench && Object.values(w.spots).includes('bed'),
    story: 'Luka made a bed with a straw mattress, so that whoever was weary could sleep soft and warm.' },
  { id: 'stew', title: 'Hare stew', how: 'Luka or Pip takes the hares from the snares and brings them home; Ana cooks them with water into a stew.',
    done: (w) => !!w.done.first_stew,
    story: 'There were hares in the snare at last. Ana cooked them into a stew so good that Pip asked for more, and then for more again.' },
  // (a ladder on from the workshop, so "No quests left" doesn't come at minute five: 2026-12-08, Oleg's yes, slice D round
  // 2 of docs/kpi-slices.md; all four testers ran out of quests between 4:43 and 7:25)
  { id: 'stairs', title: 'Up to the attic', how: 'Luka mends the broken stairs with 3 logs: the attic above has room for more beds.',
    done: (w) => !!w.stairsFixed,
    story: 'The old stairs had broken long ago, and nobody had been up to the attic since. Luka mended them with three stout logs, and now the way was open, Pip would be first up it, to a snug room under the roof with space for beds.' },
  // (a bed upstairs, whichever bed was first: 2026-12-21, Oleg, "a bed for ana quest is active even though i have already
  // made a bed on second floor"; it asked for two beds, and the first one, built up there, counted for the bed before)
  { id: 'anabed', title: 'A bed for Ana', how: 'Luka builds a bed upstairs in the attic, so old Ana can rest as well.',
    done: (w) => CFG.spots.some((s) => s.floor === 1 && w.spots[s.id] === 'bed'),
    story: 'Up in the attic Luka built a bed, with a quilt Ana had sewn when she was young. "I have not slept so well since I was a girl," said Ana in the morning, and she hummed all day.' },
  { id: 'rocker', title: "Ana's rocking chair", how: 'Luka builds a rocking chair on a free build spot: in it, Ana can sew.',
    done: (w) => Object.values(w.spots).includes('rocker'),
    story: 'Then Luka made a rocking chair, just the right height for an old lady. Ana ran her hand along its arm and smiled. "Now, if only I had something warm to sew," she said.' },
  // (the way out of the valley, the first chapter's end: the hunter's cabin and its rifle, the wolf driven off, a knife to
  // skin a deer, Ana's jacket, the road sign: 2026-12-22, Oleg, "game still has no ending but for first crazy games
  // iteration we will end with current scripting and ending screen after luka has the jacket and goes to a road sign")
  { id: 'lockpick', title: 'A lockpick', how: "Luka bends a strip of scrap metal into a lockpick at the workbench: the hunter's cabin up the valley is locked.",
    done: (w) => !!w.hero.lockpick,
    story: 'Far up the valley, past the old crate, stood a hunter\'s cabin, its door locked fast. Luka bent a strip of scrap into a lockpick at his bench. "Old Jakob always kept a rifle in there," he said.' },
  { id: 'cabin', title: "The hunter's cabin", how: "Luka picks the lock of the hunter's cabin past the old crate, searches it, and brings what he finds home. Beware: the wolf lives near.",
    // (done once he's home with it: its line tells the chase home, and it came up before it, over the wolf watching him:
    // play test 2026-12-22, Kai, Leo)
    // (or once the chase home is over without him: the wolf gone, or a minute and a half gone by since he found it; its
    // "the wolf has seen him: run!" came up long after, with no wolf about: three play testers, 2026-12-22)
    done: (w) => !!w.cabin.taken && (inside(w.hero.x) || chaseOver(w)),
    story: 'Click went the lock, and in the cabin Luka found the old hunter\'s rifle, broken, two bullets, a pouch of spare parts and three tins of beans. But as he came out, a great grey wolf stood watching him from the trees, and it lifted its head and howled. Luka ran all the way home, and the wolf came after him, right up to the lodge.' },
  { id: 'rifle', title: 'Mend the rifle', how: 'Luka mends the rifle at the workbench with 2 scrap metal (the hunter\'s spare parts): a quarter of a day\'s work. He goes back to it whenever he is free.',
    done: (w) => !!w.hero.gun,
    story: 'Long hours Luka worked at the old rifle, filing and fitting, till at last the trigger clicked clean and true.' },
  { id: 'wolf', title: 'Drive off the wolf', how: 'Luka finds the wolf and shoots it with the rifle. Wounded, it leaves the valley for good.',
    done: (w) => !!w.wolf.gone,
    story: 'Luka went out with the rifle and found the wolf. Bang! went the rifle, and the wolf yelped and fled away up the valley, a red stain on its shoulder. It was never seen there again.' },
  { id: 'knife', title: 'A hunting knife', how: 'Luka makes a hunting knife at the workbench from a log and scrap metal: to skin a deer.',
    done: (w) => !!w.hero.knife,
    story: 'From a good piece of ash and a sharpened strip of scrap Luka made a hunting knife, and hung it on his belt.' },
  // (Ana's jacket for Luka, from a deer hide, half a day's work in her chair: 2026-12-20, Oleg)
  // (from the deer the wolf left, skinned once it's gone: no new deer comes then: 2026-12-22, Oleg)
  { id: 'jacket', title: 'A warm jacket', how: "Luka skins the deer the wolf left past the hunter's cabin with his knife; Ana sews its hide into a warm jacket in her rocking chair, a quarter of a day's work. Luka needs it for the road ahead.",
    done: (w) => !!w.jacket.done,
    story: 'With the wolf gone, Luka went up to the meadow past the cabin and brought home a deer\'s thick hide. Ana stitched it in her rocking chair, and out came a warm brown jacket. "Now the cold will have to work harder to catch you," she told Luka.' },
  { id: 'road', title: 'The road over the pass', how: "Warm in Ana's jacket, Luka walks to the road sign past the deer's meadow and sets off over the pass, to find the way out of the valley.",
    done: (w) => !!w.done.travelled,
    // (what the scene shows: alone at the sign, a look back: play test 2026-12-22, the kiss was never seen)
    story: 'At the road sign Luka looked back once at the little lodge, where his mother and his son would be waiting by the fire. Then he buttoned up his warm jacket and set off along the road over the snowy pass.' },
];
export const TOUR = QUESTS.filter((q) => q.tour);
// (the first day's quests, the old tour: the story's first chapter, and the tour-done preset)
// (seven now: the fire, wood, the window, the workbench, tins and scrap, the snares, water: 2026-12-20)
// (six now: the fire with its wood, the window, the workbench, tins and scrap, the snares, water: 2026-12-21)
export const FIRST_DAY = QUESTS.slice(0, 6);
// (the place each quest is about, out in the valley: the quest comes up only once the player has seen it, within half a
// screen of the view's middle (src/view/scene.js notes it in w.quest.found): 2026-12-22, Oleg, "do not spawn quests like
// tins for scrap and rabits for cooking before the player has explored and seen this part of the game ... same goes for
// cabin, wolf, deer and everything else")
export const FINDS = { tins: ['crate'], snares: ['snares'], water: ['snowPile'], stew: ['snares'], lockpick: ['cabin'], cabin: ['cabin'],
  wolf: ['wolf'], knife: ['deer'], jacket: ['deer'], road: ['sign'] };
// (and a while after the last one is done, for the player to look about on their own: 2026-12-22, Oleg, "make the quests
// spawn less frequently not right after the prev one is completed to give the player more time to look around on his own";
// seconds of play)
export const QUEST_GAP = 45;
// (both only in a paced winter, the game's: w.quest.paced, set as the game starts; the rules' tests run unpaced)
// (one done already, ahead of its turn, at once: done quests dripped in 45 s apart with nothing to do: two play testers,
// 2026-12-22)
export const questReady = (w, q) => !w.quest.paced || (q.done && q.done(w))
  || (w.played >= (w.quest.readyAt || 0) && (FINDS[q.id] || []).every((k) => (w.quest.found || {})[k]));
// the next quest to do, ready to come up or not
export const nextQuest = (w) => QUESTS.find((q) => !w.quest.log.includes(q.id)) || null;
// (the quest the player is on: the first not done, one at a time, once it's ready: 2026-12-19, Oleg, "do not allow more
// than 1 quest at a time")
export const currentQuest = (w) => {
  const q = nextQuest(w);
  return q && questReady(w, q) ? q : null;
};
// a winter paced from now on (a new one, or one from before, or a part's starting point): the places of the quests done and
// of the one next count as seen
export function pace(w) {
  if (w.quest.paced) return;
  w.quest.paced = true;
  w.quest.found = w.quest.found || {};
  for (const q of QUESTS) {
    for (const k of FINDS[q.id] || []) w.quest.found[k] = true;
    if (!w.quest.log.includes(q.id)) break;
  }
}
// (what the scene notes as seen: the place and where it is)
export const findables = (w) => [['snowPile', CFG.at.snowPile], ['snares', CFG.at.snares], ['crate', CFG.at.crate], ['cabin', CFG.at.cabin],
  ['wolf', w.wolf.gone ? null : w.wolf.x], ['deer', w.deer.alive || w.deer.meat > 0 || w.deer.hide > 0 ? w.deer.x : null], ['sign', CFG.at.sign]];
export const questById = (id) => QUESTS.find((q) => q.id === id) || null;
// (for the diary: what's done of a quest of steps)
export const stepsDone = (w, q) => (q.steps ? Math.min(q.steps.length, (w.quest.at || {})[q.id] || 0) : 0);

// the kind of event each one is, for the tallies
function kindOf(e) {
  switch (e.type) {
    case 'fire_lit': return 'lit';
    case 'drink': return `drink_${e.who || 'hero'}`;
    case 'meal': return `meal_${e.who || 'hero'}`;
    case 'log': return 'log';
    case 'snares_set': return 'snares';
    case 'split': return 'split';
    case 'stored': return `home_${e.who || 'hero'}`;
    case 'scoop': return `scoop_${e.who || 'pip'}`;
    case 'water': return 'water';
    case 'scrap_made': return 'scrap';
    default: return null;
  }
}
const stepMet = (w, s) => (s.met ? s.met(w) : (w.quest.tally[s.tally] || 0) >= s.need);
function tallied(w, k) { return (w.quest.tally || {})[k] || 0; }
// (the wolf's chase after the cabin's rifle over: it's gone, or 90 s have passed since the cabin was found)
const chaseOver = (w) => !!w.wolf.gone || w.played - (w.done.cabin_found ?? w.played) > 90;

// the tour's quest now, or null (skipped, or done)
export const guideQuest = (w) => (w.quest.guide === 'on' ? TOUR.find((q) => !w.quest.log.includes(q.id)) || null : null);

function tick(w, id) {
  const q = w.quest;
  if (q.log.includes(id)) return false;
  q.log.push(id);
  // (the next one a while later)
  if (q.paced) q.readyAt = w.played + QUEST_GAP;
  q.days = q.days || {};
  q.days[id] = dayOf(w.t);
  return true;
}
// a quest of steps on as far as its steps are done, in their order; ticked off after its last
function stepOn(w, q, got) {
  const at = w.quest.at || (w.quest.at = {});
  let i = at[q.id] || 0;
  const back = w.quest.back || (w.quest.back = {});
  while (i < q.steps.length && stepMet(w, q.steps[i])) {
    i++;
    delete back[q.id];
  }
  // (the step now can't be done for want of what it uses: back to the step of the quest that gets it, saying why)
  const s = q.steps[i];
  if (s && s.needs && Number.isInteger(s.back) && !s.needs(w)) {
    i = s.back;
    back[q.id] = i;
  }
  at[q.id] = i;
  if (i >= q.steps.length && tick(w, q.id)) got.push(q.id);
}

// after each step (before the events are cleared): the tallies from this step's events, and the quests done now; returns
// the ids of the quests ticked off. A quest is done once what it asks for is done, guided or not, step by step or not
// (2026-12-19, Oleg: "mark quests as completed if the user did the actions required even not following step by step the
// quest mechanic"); its steps go on as far as they're done, for the diary and the guide.
export function questTick(w) {
  const q = w.quest, got = [];
  for (const e of w.events) {
    const k = kindOf(e);
    if (k) q.tally[k] = (q.tally[k] || 0) + 1;
  }
  // (one quest at a time, in their order: the one now goes on, and is done once what it asks for is; what was done before
  // it came up counts, so it can be done the moment it does)
  const c = currentQuest(w);
  if (c) {
    if (c.steps) stepOn(w, c, got);
    if (c.done && !q.log.includes(c.id) && c.done(w) && tick(w, c.id)) got.push(c.id);
  }
  if (q.guide === 'on' && !guideQuest(w)) q.guide = 'done';
  return got;
}

// the tour skipped (its quests stay in the diary, each going on as it's done), or a step of the tour's passed over when it
// can't be done now (its button can't show: say the water ran out)
export function skipGuide(w) {
  w.quest.guide = 'skip';
}
export function passStep(w, id) {
  const q = questById(id);
  if (!q || !q.steps) return;
  const at = w.quest.at || (w.quest.at = {});
  at[id] = (at[id] || 0) + 1;
  if (at[id] >= q.steps.length) tick(w, id);
  if (w.quest.guide === 'on' && !guideQuest(w)) w.quest.guide = 'done';
}

// the quests still to do, in their order, for the diary
export const openQuests = (w) => QUESTS.filter((q) => !w.quest.log.includes(q.id));

// --- the next step towards a quest (the guide's, from the tour or a Show me in the diary) ---
// From how things are now: who to choose, what to tap (use: a thing's button, 'home', a build spot 'spot:<id>'; card: a card
// on the menu that opens there, menu: which menu that is), and what to say; { wait } when there's nothing to do but wait
// (the stew cooking, the snares' catch at dusk); null once it's done.
const step = (who, use, say, card = null, menu = null) => ({ who, use, say, card, menu: card ? menu || use : null, key: `${who}|${use}|${card || ''}` });
// logs in the house: Luka chops them at the fallen pine and takes them home
function logsFor(w, n, what) {
  if (w.store.logs >= n) return null;
  const carry = w.hero.pack.logs || 0;
  // (once he's left the pine with them, home: a log regrowing as he walked home turned Go home back into Chop: the rerun
  // play test, 2026-12-08)
  const atPine = Math.abs(w.hero.x - CFG.at.pine) < 6;
  // (the pine bare and not enough yet: said so, not "N for the bed" with fewer: the slice D test, 2026-12-08)
  if (carry && w.wood < 1 && atPine && w.store.logs + carry < n) return step('hero', 'home', `The pine is bare for now: take ${carry === 1 ? 'this log' : `these ${carry} logs`} home. It gives more in a while.`);
  if (carry && (w.store.logs + carry >= n || packRoom(w, 'logs') < 1 || w.wood < 1 || !atPine)) return step('hero', 'home', `Go home: the logs go into the house, ${n} for ${what}.`);
  if (w.wood > 0) return step('hero', 'pine', `Luka chops logs at the fallen pine: ${n} in the house for ${what}.`);
  return { wait: 'The fallen pine has no logs left just now: it gives more in a while.' };
}
// firewood in the house: logs split at the block, outside, then home
function firewoodFor(w, n) {
  if (w.store.firewood >= n) return null;
  const pf = w.hero.pack.firewood || 0, pl = w.hero.pack.logs || 0;
  if (pf && (w.store.firewood + pf >= n || !pl)) return step('hero', 'home', 'Go home: the firewood goes by the fire.');
  if (pl) return step('hero', 'block', 'Split the logs at the chopping block: logs burn only once split.', 'split');
  // (the logs at home split there too: 2026-12-08, the simplify pass)
  if (w.store.logs > 0) return step('hero', 'block', 'Luka splits logs from the house at the chopping block: logs burn only once split.', 'split');
  if (w.wood > 0) return step('hero', 'pine', 'Luka chops logs at the fallen pine, to split into firewood.');
  return { wait: 'The fallen pine has no logs left just now: it gives more in a while.' };
}
// someone at home with free hands for the fire: Ana, unless she's at the pot (sent away, the pot would stop), then Pip, Luka
const freeHands = (w) => ['ana', 'pip', 'hero'].find((who) => { const p = personOf(w, who); return !p.tend && inside(p.x) && !p.floor; }) || 'ana';
const NAMES = { ana: 'Ana', pip: 'Pip', hero: 'Luka' };
// the fire lit (and, while the pot is on, kept fed: it cooks and melts only over a fire)
function fireLit(w) {
  if (w.fire.lit) return null;
  const who = freeHands(w);
  return w.store.firewood >= CFG.fire.lightFuel ? step(who, 'hearth', `Choose ${NAMES[who]}, tap the fireplace, then Light fire.`, 'feed') : firewoodFor(w, CFG.fire.lightFuel);
}
function fireFed(w) {
  const lit = fireLit(w);
  if (lit || w.fire.fuel >= 1.5) return lit;
  const who = freeHands(w);
  return w.store.firewood + w.store.logs >= 1 ? step(who, 'hearth', `The fire is low: choose ${NAMES[who]}, tap the fireplace, then Feed fire.`, 'feed') : firewoodFor(w, 1);
}
// water in the barrel: Pip fetches snow and melts it
function waterFor(w) {
  if (w.store.water >= 1) return null;
  if (w.pot.snow > 0) return fireFed(w) || { wait: 'The snow is melting in the pot.' };
  if (w.store.snow >= 1) return fireLit(w) || step('pip', 'hearth', 'Pip melts the snow: tap the fireplace, then Make water.', 'pot');
  if (packed(w, 'snow', 'pip') > 0 && w.pip.x > CFG.at.lodgeR && !pipScooping(w)) return step('pip', 'home', 'Tap Go home: Pip takes the snow in.');
  return step('pip', 'snowPile', 'Choose Pip, then tap the snow pile outside: snow to melt into water.');
}
// the crate's things home
// (Pip at the snow pile, filling his backpack)
const pipScooping = (w) => !!((w.pip.task && w.pip.task.id === 'snowPile') || (w.pip.order && w.pip.order.use === 'snowPile'));
function crateFor(w, kind, n) {
  if ((w.store[kind] || 0) >= n) return null;
  if (packed(w, kind)) return step('hero', 'home', `Go home with the ${kind === 'scrap' ? 'scrap' : 'tins'}.`);
  if (!w.crate.shown) return { wait: 'Something lies under the snow far up the valley: it shows at the first dawn.' };
  if ((w.crate[kind] || 0) > 0) return step('hero', 'crate', `Luka searches the old crate far up the valley: ${kind === 'scrap' ? 'scrap' : 'tins'}.`);
  return { wait: `There is no more ${kind} to be found this winter.` };
}
const benchFirst = (w) => (w.workbench ? null : crateFor(w, 'scrap', CFG.workbench.scrap) || logsFor(w, CFG.workbench.logs, 'the workbench')
  || benchSpot(w));
// (the workbench on a build spot: the one the player chose, else the first free one, downstairs first: 2026-12-22, Oleg)
function benchSpot(w) {
  const mine = w.plan && w.plan.item === 'workbench' && spotOpen(w, w.plan.spot) ? w.plan.spot : null;
  const spot = mine || freeSpot(w);
  return spot ? step('hero', `spot:${spot}`, 'Tap a build spot, then Workbench.', 'workbench', spot) : { wait: 'Every build spot is taken.' };
}
// a free build spot, downstairs first (or upstairs first: floor 1)
const freeSpot = (w, floor = 0) => (CFG.spots.find((s) => s.floor === floor && spotOpen(w, s.id)) || CFG.spots.find((s) => spotOpen(w, s.id)) || {}).id;

// scrap metal: an empty tin hammered flat at the workbench; no empty tin, someone hungry eats a tin at the table first
function scrapFor(w, n = 1) {
  if (w.store.scrap + packed(w, 'scrap') >= n) return null;
  const first = benchFirst(w);
  if (first) return first;
  if ((w.store.empty || 0) >= 1) return step('hero', 'workbench', 'Luka hammers the empty tin flat at the workbench: tap the workbench, then Scrap metal.', 'scrap', 'bench');
  if (w.store.cans < 1) return crateFor(w, 'cans', 1) || { wait: 'No tins left to eat.' };
  const who = ['hero', 'pip', 'ana'].find((x) => !eatLack(w, x));
  if (!who) return { wait: 'Nobody is hungry just now: a tin is eaten once someone is Hungry.' };
  const name = NAMES[who];
  return w.store.stew > 0 ? step(who, 'table', `${name} is hungry: choose ${name}, tap the table, then Eat a tin.`, 'can', 'table')
    : step(who, 'table', `${name} is hungry: choose ${name}, then tap the table to eat a tin.`);
}
const PLAN = {
  bench: (w) => benchFirst(w),
  tins: (w) => {
    // (done once scrap is made: an empty tin hammered flat; asked for whatever scrap there is already)
    if ((w.store.empty || 0) >= 1) return benchFirst(w) || step('hero', 'workbench', 'Luka hammers the empty tin flat at the workbench: tap the workbench, then Scrap metal.', 'scrap', 'bench');
    return scrapFor(w, w.store.scrap + packed(w, 'scrap') + 1);
  },
  snares: (w) => {
    if (w.snares.set) return null;
    // (the wire first, then the stakes: 2 logs in his backpack, or at home)
    const wire = scrapFor(w, CFG.snares.scrap);
    if (wire) return wire;
    if (packed(w, 'logs') + w.store.logs < CFG.snares.logs) {
      return w.wood > 0 ? step('hero', 'pine', 'Out to the fallen pine: Luka chops 2 logs for the snare stakes.') : { wait: 'The fallen pine gives more logs in a while.' };
    }
    return step('hero', 'snares', 'Past the pine, tap Set snares: 2 logs for the stakes, 1 scrap for the wire. Hares come at dusk.');
  },
  lockpick: (w) => {
    if (w.hero.lockpick) return null;
    return benchFirst(w) || scrapFor(w, CFG.lockpick.scrap) || step('hero', 'workbench', 'Tap the workbench, then Lockpick.', 'lockpick', 'bench');
  },
  cabin: (w) => {
    // (found: home, with the wolf after him; the quest is done at home now: play test 2026-12-22)
    if (w.cabin.taken) return inside(w.hero.x) || chaseOver(w) ? null : step('hero', 'home', 'The wolf has seen him! Tap Go home: run!');
    if (!w.hero.lockpick) return PLAN.lockpick(w);
    return step('hero', 'cabin', "Up the valley past the old crate, Luka picks the lock of the hunter's cabin and searches it.");
  },
  rifle: (w) => {
    if (w.hero.gun) return null;
    if (!w.hero.rifle) return PLAN.cabin(w);
    if (!w.rifleFix.paid) {
      const scrap = scrapFor(w, CFG.rifle.scrap);
      if (scrap) return scrap;
    }
    const pct = Math.floor((100 * w.rifleFix.t) / CFG.rifle.sec);
    if (w.hero.task && w.hero.task.how === 'rifle') return { wait: `Luka is mending the rifle: ${pct}% done. It takes a quarter of a day; he goes back to it whenever he is free.` };
    return step('hero', 'workbench', `Tap the workbench, then Mend the rifle (${pct}% done).`, 'rifle', 'bench');
  },
  wolf: (w) => {
    if (w.wolf.gone) return null;
    if (!w.hero.gun) return PLAN.rifle(w);
    if (w.hero.shells < 1) return { wait: 'No bullets left.' };
    return step('hero', 'wolf', 'Out in the valley, Luka finds the wolf and shoots it: tap Shoot when it is near.');
  },
  knife: (w) => {
    if (w.hero.knife) return null;
    return benchFirst(w) || scrapFor(w, CFG.knife.scrap) || logsFor(w, CFG.knife.logs, 'the knife') || step('hero', 'workbench', 'Tap the workbench, then Hunting knife.', 'knife', 'bench');
  },
  road: (w) => {
    if (w.done.travelled) return null;
    if (!w.jacket.done) return PLAN.jacket(w);
    return step('hero', 'sign', 'Past the deer\'s meadow, at the road sign, Luka sets off over the pass: tap Travel.');
  },
  jacket: (w) => {
    const s = rockerSpot(w);
    if (!s) return PLAN.rocker(w);
    const pct = Math.floor((100 * w.jacket.t) / CFG.jacket.sec);
    if (jacketLack(w) === 'hide') {
      if (packed(w, 'hide')) return step('hero', 'home', 'Go home with the deer hide.');
      // (the hunting knife to skin it: 2026-12-22)
      if (!w.hero.knife) return PLAN.knife(w);
      // (the wolf gone first: the deer is its kill; then that deer, or one still grazing there, shot: 2026-12-22, Oleg)
      if (!w.wolf.gone) return PLAN.wolf(w);
      if (!w.deer.alive && (w.deer.hide || 0) > 0) return step('hero', 'deer', w.deer.shot ? 'Luka skins the deer with his knife: its meat and its hide.' : "Past the hunter's cabin, Luka skins the deer the wolf left with his knife: its hide, and any meat left on it.");
      if (w.deer.alive && w.hero.gun && w.hero.shells > 0) return step('hero', 'deer', "Past the hunter's cabin, Luka shoots the deer with his rifle, for its hide.");
      return { wait: w.deer.alive ? 'No bullets left to hunt the deer with.' : 'No deer hide left in the valley.' };
    }
    if (w.ana.knit === s.id || (w.ana.order && w.ana.order.how === 'knit')) return { wait: `Ana is sewing the jacket: ${pct}% done. It takes a quarter of a day; she goes back to it whenever she is free.` };
    return step('ana', `spot:${s.id}`, `Choose Ana, then tap her rocking chair: she sews Luka's jacket (${pct}% done).`);
  },
  stew: (w) => {
    if (w.pot.stewT >= 0) return fireFed(w) || { wait: 'Ana is cooking: the stew is nearly ready.' };
    if (w.store.meat >= CFG.stew.meat) {
      return waterFor(w) || fireLit(w) || (w.pot.snow > 0 ? { wait: 'The pot is melting snow: Ana cooks once it is free.' } : null)
        || step('ana', 'hearth', 'Choose Ana, tap the fireplace, then Cook meal.', 'cook');
    }
    const sn = w.snares;
    if (packed(w, 'meat')) return step('hero', 'home', 'Go home with the hares.');
    if (packed(w, 'meat', 'pip')) return step('pip', 'home', 'Tap Go home: Pip takes the hares in.');
    if (!sn.set) return PLAN.snares(w);
    if (sn.catch > 0) return step('hero', 'snares', 'Luka takes the hares from the snares: or send Pip.');
    return { wait: 'The snares catch hares in the night: take them home in the morning.' };
  },
  workshop: (w) => {
    const first = benchFirst(w);
    if (first) return first;
    const spot = freeSpot(w);
    // (none free downstairs and the attic still shut: the stairs first: QA RULES-2, 2026-12-08)
    if (!spot) return w.stairsFixed ? { wait: 'Every build spot is taken.' } : PLAN.stairs(w);
    return logsFor(w, CFG.furniture.bed.logs, 'the bed') || step('hero', `spot:${spot}`, 'Tap the build spot, then Bed.', 'bed', spot);
  },
  stairs: (w) => (w.stairsFixed ? null : logsFor(w, CFG.stairs.repairLogs, 'the stairs')
    || step('hero', 'stairs', 'Tap the broken stairs, then Repair: 3 logs.')),
  anabed: (w) => {
    // (a bed upstairs: done by any bed up there, the first one too: 2026-12-21)
    const first = benchFirst(w) || PLAN.stairs(w);
    if (first) return first;
    const spot = freeSpot(w, 1);
    if (!spot) return { wait: 'Every build spot is taken.' };
    return logsFor(w, CFG.furniture.bed.logs, "Ana's bed") || step('hero', `spot:${spot}`, 'Tap a build spot upstairs, then Bed.', 'bed', spot);
  },
  rocker: (w) => {
    if (rockerSpot(w)) return null;
    const first = benchFirst(w);
    if (first) return first;
    const spot = freeSpot(w, w.stairsFixed ? 1 : 0);
    // (none free downstairs and the attic still shut: the stairs first, not "every spot taken": QA RULES-1, 2026-12-08)
    if (!spot) return w.stairsFixed ? { wait: 'Every build spot is taken.' } : PLAN.stairs(w);
    return logsFor(w, CFG.furniture.rocker.logs, 'the rocking chair') || step('hero', `spot:${spot}`, 'Tap a build spot, then Rocking chair.', 'rocker', spot);
  },
};
// (a quest of steps: its step now, with when it's done and how long the game runs on after)
// (someone freezing won't go out: the step waits till they're warm by the fire: 2026-12-08)
function tooColdFor(w, p) {
  if (!p || !p.who || p.wait) return p;
  // (asleep: the step waits till they're up, not a tap that gets them out of bed: the slice D round 2 test, 2026-12-08)
  if (personOf(w, p.who).sleep) return { wait: `${NAMES[p.who]} is asleep. This waits till ${NAMES[p.who]} is up.` };
  if (p.use === 'home' || p.use.startsWith('spot:')) return p;
  const who = personOf(w, p.who);
  // (the wolf at the house: nobody goes out till it's gone: 2026-12-08, Oleg)
  const tx = thingX(w, p.use, p.who);
  if (wolfKeepsIn(w, who) && Number.isFinite(tx) && !inside(tx)) return { wait: 'The wolf is at the house! Nobody goes out till it has gone.' };
  if (!freezingCold(who) || !homeWarms(w) || !Number.isFinite(thingX(w, p.use, p.who)) || inside(thingX(w, p.use, p.who))) return p;
  return { wait: `${NAMES[p.who]} is too cold to go out: warming up by the fire first.` };
}
export function questPlan(w, id) {
  return tooColdFor(w, planOf(w, id));
}
function planOf(w, id) {
  const q = questById(id);
  if (!q || w.quest.log.includes(id)) return null;
  if (PLAN[id]) return PLAN[id](w);
  const i = stepsDone(w, q), s = q.steps[i];
  if (!s) return null;
  // (what it uses isn't there, from outside the quest: the way to get it first, in its place)
  if (s.needs && s.refill && !s.needs(w)) {
    const r = s.refill(w);
    if (r) return r.wait ? r : { ...r, n: i, of: q.steps.length, after: 0.4 };
  }
  // (the melting needs the fire lit: lit first, by whoever has free hands)
  if (s.card === 'pot') {
    const lit = fireLit(w);
    if (lit) return { ...lit, n: i, of: q.steps.length, after: 0.4 };
  }
  const again = (w.quest.back || {})[id] === i && s.again;
  return { ...step(s.who, s.use, again || s.say, s.card || null, s.card ? s.use : null), key: `${id}:${i}`, walkTo: s.walkTo || null, after: s.after || 0, n: i, of: q.steps.length };
}
