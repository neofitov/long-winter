// Every number the game plays by, in one place (the rules in src/sim read only these). Times are in seconds, distances
// in metres along the valley (x), the lodge spans x -9..9 and its door is on the right wall.
export const CFG = {
  // one day and night is 405 s (a day of 225 s, a night of 135 s, 22.5 s of dusk and of dawn)
  // (1.5 times longer, the day and the night: 2026-12-12, Oleg, his first play from ?preset=tour-done: "day/night 50%
  // longer"; it was 150 / 15 / 90 / 15)
  cycle: { day: 225, dusk: 22.5, night: 135, dawn: 22.5 },
  startDayTime: 30, // a new winter starts 30 s into day 1, so dusk comes at about 3:15
  cold: { day: 1, dusk: 1.4, night: 2, dawn: 1.4 },
  // (no spring, no end: the nights count on and on, for players to want more: 2026-12-05, Oleg; maxNights only caps a save's
  // number)
  maxNights: 999,

  walk: { inside: 4.2, outside: 3.4, pip: 2.6, ana: 1.4,
    // (indoors, Luka and Pip at a walk, Ana's pace, when they go about on their own; sent by the player, or by a need at its
    // worst, they run: 2026-12-08, Oleg, "when walking freely around the house pip and luka should be using their slow
    // walking speed and animations unless a critical status activity requires for running", then "they should perform
    // walking only when decide to walk around on their own, when player commands them they should be running")
    stroll: { hero: 1.4, pip: 1.2 } },
  reach: 1.3, // how close you must stand to use a thing

  // warmth 0-100: drains outside (twice as fast at night), fills by a lit fire. At 0 he's Frozen: he walks and works at
  // frozenSlow speed until he's warm again (2026-12-05, Oleg: "remove pip saving luka from freezing"; he no longer falls
  // and is fetched home, nor loses his backpack). (wake: an old save from the middle of a rescue comes back this warm)
  // (outside 1.5 times faster again, the cold only: from full to Freezing about 1:55 by day, 0:56 at night, 0:35 in a night
  // storm; it was 2:50 by day, every trip a third of it: 2026-12-22, Oleg, "what is the base freezing level now feels we can
  // push it a bit", his pick 1, the fire's warming and the Freezing line kept)
  warmth: { start: 70, outsideDrain: 1.5, insideCold: 0.25, insideFire: 8, wake: 35 },

  // the hearth burns fuel units: a log is 1, a split log gives 2 firewood of 1 each
  // (burning 1.5 times slower: 2026-12-12, Oleg, "fire to burn out 50% slower"; it was 0.6 a minute)
  fire: { cap: 6, burnPerMin: 0.4, lightFuel: 2, lightSec: 2.4, feedSec: 1.1, feedMax: 3, low: 0.3,
    // (the draught: the fire burns this much faster with the window unboarded; 2026-12-07, Oleg, "the fire burns faster when
    // door is open or window not barred": up from 1.3, so it shows; the door no longer, it shuts behind whoever goes
    // through: 2026-12-08, the simplify pass)
    windowLeak: 1.5 },

  // (carry.snow: only the test bot's habit, two scoops a trip; the player takes as much as the backpack holds: 2026-12-05,
  // Oleg, "i can take only 2 snowballs from the snow pile even when my backpack is not full")
  carry: { logs: 3, snow: 2, scrap: 2, meat: 3 },
  gather: { logSec: 1.5, snowSec: 1.1, crateSec: 2.4 },
  // (at the chopping block outside, one log from the backpack at a time, the firewood back into the backpack: 2026-12-05,
  // Oleg: "making firewood to be considered outside activity and firewood to use backpack inventory. also can use 1 log
  // at a time"; a log weighs 2 and its two firewood 1 each, so the backpack never overfills)
  split: { secPerLog: 1.4, firewoodPerLog: 2 },
  // (how much goes in at once, chosen on the hearth's menu: up to maxSnow snow to melt, up to maxStews pots of stew one
  // after another: 2026-12-05, Oleg, "allow the user to select how many of specific resource wants to make")
  // (1.5 times faster, the melting and the stew: 2026-12-21, Oleg, "speed up cooking and snow melting time by 50%"; it was 4.5
  // a snow and 20 a stew)
  pot: { secPerSnow: 3, maxSnow: 10, maxStews: 3 },
  // boarding the window takes logs (2026-12-05, Oleg: "barring the window now takes no resources")
  window: { sec: 3.2, logs: 2 },
  clearSec: 7,
  // (shutSec: opening or shutting it, short: the door swings as the push or pull starts, and the motion plays on a moment
  // after: 2026-12-05, Oleg, at 1 s the door moved only once the motion was over)
  // (a gust blows the shut door open on gustChance of the nights, none for sure on the first any more: 2026-12-07, Oleg, "make
  // the gusts opening the door rarer occurrence"; it was half the nights and always the first)
  // (gustChance: kept only so the night's dice roll as before; no gusts since 2026-12-08, the simplify pass)
  door: { shutSec: 0.4, gustChance: 0.15 },
  // the workbench takes wood only (2026-12-05, Oleg)
  // (scrapSec: an empty tin hammered flat into scrap metal at it, one at a time: 2026-12-20, Oleg, "scrap can be produced on
  // the workbench from cans")
  workbench: { logs: 5, scrap: 0, sec: 4, scrapSec: 2.2 },
  // (8 logs on it, a full backpack's worth: 2026-12-07, Oleg, "allow luka to collect 8 logs")
  // (a log every 40 s, from 22: about 7 a day, so the fire and the next piece of furniture draw on the same few logs:
  // 2026-12-08, Oleg's simplify pass, "every log on the fire becomes a bed not built"; tools/balance.mjs: the bot had 21
  // logs piled up by day 5 at 22 s)
  // (26 s, about 10 a day: at 40 three of the six rerun testers quit on one-log trips for the bed while the fire ate the
  // rest: 2026-12-08, Oleg's yes, slice D of docs/kpi-slices.md)
  wood: { stock: 8, regrowSec: 26 },

  // (2 split firewood to light the first fire, 2 logs to board the window: logs don't burn until split)
  // (powder: gunpowder for shells, none to be found in this winter)
  // (and 2 cups of water and 2 bowls of yesterday's stew, so the guide's first quests can be done straight away: Ana's
  // drink and Pip's meal; 2026-12-07, Oleg's guide: fire, then water with Ana, then food with Pip)
  // (the boards over the window hold this many nights, then the wind breaks them: 2026-12-07, Oleg, "window to break after 3
  // nights")
  // (2 tins in the house and no stew: Luka eats a tin and makes scrap of the empty one at the workbench, for the snares' wire,
  // before the hares and the stew: 2026-12-20, Oleg, "before catching rabbits and cooking food teach the player how to eat
  // from cans and create scrap metal"; the 2 bowls of stew were for a meal quest that's gone. empty: empty tins; hide: deer
  // hides, for Ana's jacket)
  // (nothing at all now: 2026-12-21, Oleg, "remove cans available in the beggining and any other materials . family should
  // start with 0 resources": the first fire's firewood is chopped and split first, the tins fetched from the crate)
  start: { logs: 0, firewood: 0, snow: 0, water: 0, scrap: 0, meat: 0, cans: 0, empty: 0, stew: 0, powder: 0, hide: 0 },
  // (a wish granted: whoever had it cheers, standing still that long; the fire's warmth, all of them: 2026-12-07, Oleg,
  // "only ana has heart reaction the others have no reaction to completed wish")
  cheer: { sec: 2.6 },

  // the attic (2026-12-05, Oleg: "expand the house to include more rooms and more building spots"): two rooms under the
  // roof, a bunk room and a store room, reached by stairs along the back wall of the workshop room once it's dug out
  attic: { minX: -8.4, maxX: 8.4 },
  // (sec: the whole way, back from the walking line to the stairs, up or down them, and forward again)
  // (broken at the start: Luka mends them once, with repairLogs logs, before anyone can go up: 2026-12-07, Oleg, "stairs to
  // be broken and need a one time repair to be able chars to get to the second floor")
  stairs: { foot: -3.7, top: -8.1, sec: 4.2, repairLogs: 3, repairSec: 3 },
  // (idle at home, they walk about the house now and then: seconds between their walks: 2026-12-07, Oleg, "chars to move
  // around the house when idle")
  idleWalk: [10, 22],
  // build spots: each takes one piece of furniture, chosen on its build card; every piece needs the workbench first
  // (This War of Mine: the workshop builds the rest); the workbench has its own spot in the workshop room
  spots: [
    // (Ana's rocking chair is built on any of these now, with the bed and the chair: Oleg, 2026-12-05; its own spot by the
    // fire gave way to the table and the water barrel)
    // (the workshop corner is a build spot like the rest: the workbench goes on whichever spot downstairs the player
    // picks, one only, and Ana's rocking chair one only too: 2026-12-22, Oleg, "restrict the building to 1 rocking char and
    // 1 workbecnch - allow the player to choose workbench build spot"; an old winter's bench stands in the workshop corner)
    // (further left, out from under the stairs' lower flight: it hid the broken stairs and caught their taps: 2026-12-22,
    // Oleg, "building spot below the stairs overlaps too much with staircase"; it was at -5.8; at.workbench the same)
    { id: 'shop', x: -7.3, floor: 0 },
    { id: 'corner', x: 4.4, floor: 0 },
    { id: 'bunkL', x: -6.0, floor: 1 }, { id: 'bunkR', x: -2.6, floor: 1 },
    { id: 'storeL', x: 2.4, floor: 1 }, { id: 'storeR', x: 5.6, floor: 1 },
  ],
  // (no shelf: Oleg, 2026-12-05, "remove the shelf")
  // (no plain chair any more, it did nothing: 2026-12-13, Oleg, "the chair currently has no purpose better remove it"; an
  // old winter's chair is gone from its spot when it loads)
  furniture: { sec: 3, bed: { logs: 8 }, rocker: { logs: 4 } },

  // food (2026-12-05, Oleg picked option A of docs/food-proposal.md): wire snares set outside (the crate's scrap, once the
  // workbench stands) hold a hare or two each dawn; a hare and a cup of water cook into a pot of stew on the fire; the
  // household eats together at dusk once Luka is home, or shares a can from the crate. Hunger in steps like This War of
  // Mine and the Roblox build, one step up each dawn: 0 well fed, 1 fed, 2 hungry, 3 very hungry. Nobody starves: hungry,
  // jobs take longer; very hungry, he walks slower and the cold bites harder; well fed, he's a little quicker.
  // (a dawn's catch is 0 to 2 hares, about one supper a day: some mornings there's nothing and the cans see you through)
  // (the snares cost 2 logs and need nothing built first: they lie by the path from the start, and the glow has them set
  // on the first day so there's a catch at the first dawn: 2026-12-05, Oleg: "i dont know how to create a trap or gather
  // food"; behind the crate's wire and the workbench they came too late and were never shown)
  // (first: the first dawn after they're set always holds 2, so the first try works: player test 2026-12-05d, an empty
  // first catch made them look broken)
  // (cap: at most 2 hares in them: 2026-12-07, Oleg; they no longer break after uses takes: 2026-12-08, the simplify pass)
  // (a dusk catches 0 or 1 after the first 2, from 0-2: about half a hare a day against the household's two thirds, so
  // the tins, and the meat left at the wolf's kill, count: 2026-12-08, the simplify pass, food that runs a little short)
  // (and 1 scrap metal for the wire, from the house: 2026-12-20, Oleg, "make the snare require 1 scrap")
  // (a hare a day, the first dusk too: 2026-12-21, Oleg, "reduce rabit cathing speed it 1 per day"; it was 2 the first time,
  // then 0 or 1)
  snares: { logs: 2, scrap: 1, setSec: 2.4, checkSec: 1.2, catch: [1, 1], first: 1, cap: 2, uses: 4, repairLogs: 1, repairSec: 2.4 },
  // (a pot of stew is 3 portions, kept in the house's store when it's done: 2026-12-05, Oleg, "1 cooked meal should be 3
  // portions"; eaten at the fire, a portion each for whoever isn't well fed)
  stew: { water: 1, meat: 1, sec: 13.3, portions: 3 },
  // eating at the table and drinking at the barrel take as long as their motions (2026-12-05, Oleg: proper eating and
  // drinking; the bowl no longer stays in their hands after)
  // (from: they eat only once Hungry and drink only once Thirsty, the step their status shows; below it they refuse:
  // 2026-12-12, Oleg, "people should refuse eating and drinking if not hungry or thursty"; it was any step above well fed)
  meal: { eatSec: 4, drinkSec: 3.2, from: 2 },
  // (and the scrap for the shotgun: 2026-12-05, the wolf gate)
  // (no scrap in it any more: the scrap metal comes from its tins, eaten: 2026-12-08, Oleg)
  // (the only tins in the valley, in the stash past the snares, there from the start: 2026-12-21, Oleg, "cans to be
  // available only at the stash beyond the rabbit snares"; 4: one for the snares' wire, two for the rifle, one to spare)
  // (6 now: the lockpick and the hunting knife take a scrap each too, 2026-12-22)
  // (and a strip of scrap with the tins: the lockpick's, which waited for someone to get Hungry to eat a tin, 18 minutes in
  // one whole-chapter play test, 2026-12-22)
  // (3 now, the other 3 in the hunter's cabin: the cabin's scrap pays for the rifle and the knife, so the crate's tins are
  // the first day's meal and wire and food till the first stew: 2026-12-22, Oleg, "why is crate giving so much loot ... can
  // loot be splitted between crate and cabin", his yes to 3 + 1 scrap here, 3 in the cabin)
  crate: { cans: 3, scrap: 1 },
  // the wolf gate (2026-12-05, Oleg: "a wolf that can be killed with a shotgun - without one luka would be scared and run
  // away from the wolf"; one wolf, a Meshy model; past it a hunter's cabin with a one-time stash, and deer to shoot for
  // meat). The wolf paces roam either side of its spot past the crate; it stands and watches anyone within notice. Nobody
  // comes nearer than scare to it, and anyone but Luka with his shotgun is scared there and runs back flee metres past
  // that, fleeRun times as fast, shown scared for scaredSec.
  // (2026-12-06, Oleg: a big wolf, 1.5 times Luka's height, "howling and coming closer at night. shotgun not killing him but
  // pushing him away further so luka can explore": each shot sends it running, dash m/s, to the next of its homes further
  // down the valley, and it stays there; by dusk it lopes in to prowl about its night spot, just past the pine, howling now
  // and then (howlSec, every howlEvery s), and back home at dawn, or as soon as it's shot; hitSec: its flinch at the shot)
  // (nightRoam: tighter about its night spot, in sight from the pine but never too near it)
  // (2026-12-06, Oleg: "make luka scared when wolf get in his eyesight": anyone outside with the wolf ahead of them within
  // sight metres, about as far as the screen shows ahead of Luka, or anywhere within near, is scared of it, Luka with his
  // shotgun too; at first sight they stop for startleSec, turned to it, crouching back; while it's in sight they go
  // towards it at creep of their pace, warily; the unarmed still run from it only within scare)
  // (2026-12-07, Oleg: "predator - stalks luka so luka has no choice but escaping further away - should be able to outrun
  // the wolf because wolf is walking slowly when prowling. wolf should be occupied with eating the deer by day and coming
  // close to the house and eating the rabbits in the snares by night and howling"; his picks: caught, they panic and run as
  // before; one hare a night; one deer, the wolf's.) By day it feeds on its kill by its home: the carcass holds kill meat,
  // it eats one every biteSec, standing atKill past it; at dawn it hunts the new deer, which comes deerAt past its home:
  // stalking up on it at a prowl, then the rush from rushAt, caught within killReach (a deer or a kill within huntRange of
  // its home is its own; a hunt gives up after huntSec). Anyone outdoors within notice (feedNotice
  // while it eats) it stalks at prowl, slower than anyone runs from it, to within closest of them (standoff of Luka with
  // his shotgun and a shell, snarling), giving up past giveUp of them or leash of what it was doing, then calmSec before
  // it's drawn off again. Its night round: first the house, a slow walk up for the last walkUp metres to its door, and
  // round it laps times: on each side of it, facing it, crouched low growling growlSec (a growl every growlEvery), and on
  // its far side a howl after; then whichever is nearest of anyone outdoors, the hares in the snares (standing atSnares
  // past them: one hare a night, eatSec; or a sniff), its kill, anyone first if as near; its kill with anyone out past it,
  // round the house again (2026-12-07, Oleg: the jump at the door "is not good", the crouch before the howl instead,
  // facing the house at its sides, with a growl; "one lap around the house should be enough and after that wolf pick
  // target by priority whichever is closer - human outside, rabbits, deer").
  // (Hungry, not by the clock: 2026-12-07, Oleg: "would be good if takes him roughly 2/3 a day before finishing it and
  // starts exploring slowly more food options like the rabbits or the house - this flow would be more natural because
  // right now feels scripted": its kill's kill meat, a bite every biteSec, lasts about two thirds of a day; finished, it
  // goes looking, at a walk, a sniff at the snow every sniffEvery metres for sniffStop seconds, for the nearest of the
  // hares in the snares, if any are in them, and the house; once it's been round the house it rests at home till the next
  // dawn's deer, but for the hares, if any come into the snares that night.)
  // (2026-12-07, Oleg: "wolf to circle around the house a few times schratching and howling and then go back to what he was
  // initially doing"; "wolf walk speed can be a bit faster"; "wolf running speed seem like should be a lot faster given how
  // his feet move": its run's feet go 21.9 m/s, its walk's 4.35, its stalk's 4.2 at their own pace, so lope and dash are
  // a gallop now, and every motion plays at the speed it really goes; z: its lane along the valley, in front of everything
  // on the way (the fallen pine, the hut, the crate), its kill there too; loop: the way round the house, door the spot by
  // its door, side past its walls, backZ behind it, frontZ in front of it)
  // (doorNear: that near the door, with the door open, the nearest one indoors and free shuts it: 2026-12-07, Oleg)
  // (its first home past the hunter's cabin for now, the deer with it: 2026-12-07, Oleg, "move the wolf and the deer beyond
  // the lodge for now"; farHowl: seconds between its howls at night about its home, heard from afar)
  // (spot: before anyone has seen it, it spots whoever comes this near, howls, and after watchSec of watching them sets off
  // for the house, time enough for Luka to search the hunter's cabin: 2026-12-08, Oleg)
  // (its homes all short of the road sign now, the last ones where it goes once shot, out of sight: 2026-12-22, Oleg, "disable
  // wolf and deer spawning and roaming beyond the post"; they were 124 and 142, past it)
  wolf: { homes: [88, 112, 116], farHowl: [16, 30], spot: 20, watchSec: 9, roam: 4, walk: 2.2, prowl: 2.0, lope: 10, dash: 15, notice: 13, feedNotice: 10, scare: 8, flee: 6,
    fleeRun: 1.5, scaredSec: 3, howlEvery: [12, 24], howlSec: 5, hitSec: 0.5, sight: 14, near: 9, startleSec: 1.4, creep: 0.55,
    closest: 5.5, standoff: 8.3, giveUp: 18, leash: 22, calmSec: 4, kill: 5, biteSec: 20, atKill: 1.6, deerAt: 7, huntRange: 20,
    sniffEvery: 7, sniffStop: 2.4,
    // (at the house: anywhere west of houseNear past the door, round it too; nobody indoors opens the door then: 2026-12-08,
    // Oleg, "when wolf is near the house, characters should refuse to open the door")
    houseNear: 16,
    // (whoever it stalks breaking into a run away from it: after them at full speed, its gallop: 2026-12-08, Oleg, "make the
    // wolf chase luka on full speed when luka starts running"; closest, how near its middle comes to theirs: 5.5, its nose
    // reaching 3.4-3.9 m ahead of its middle, so its head stays at their heels (at 2.5 it reached past Luka, over him))
    chase: 15,
    // (but never catching them: a gallop only while they're more than chaseFar ahead, back to its stalking walk once within
    // chaseNear, so it herds them home: 2026-12-08, Oleg, "make the wolf gallop if far away from luka and when close walk so
    // it never catches him but pushes him to the house")
    chaseFar: 16, chaseNear: 9,
    // (by day, at its kill: after whoever comes near only till they're guard metres from it, then back to its meal: 2026-12-08,
    // Oleg, "while wolf has not eaten his pray it should not have the need to chase luka all the way to the house but just
    // enough to get him away from the deer")
    guard: 20,
    // (the stand-off: held at its distance from Luka with his rifle, who holds his; after standoffSec it comes at him instead,
    // its kill left: 2026-12-22, Oleg, "wolf waits 5 s and start targeting luka instead of the deer")
    standoffSec: 5,
    // (shot: its flinch (hitSec), then it turns away on the spot for turnSec, then it runs: it ran off still facing the
    // shooter, as if at him: 2026-12-22, Oleg, "after it is shot the wolf starts running before it turns away from the
    // player so it looks like its starting to run towards the player")
    turnSec: 0.45,
    rushAt: 6, huntSec: 25, killReach: 1.5, atSnares: 2, eatSec: 8, sniffSec: 6, laps: 1, growlSec: 3.4, growlEvery: 1.3, walkUp: 15,
    // (face: how far from the house's wall it stops to growl or howl facing it, its middle: its nose reaches 3.4 m ahead
    // crouched, 3.9 m standing or howling, so its head stays outside: 2026-12-07, Oleg, "wolf head goes into the house";
    // side: how far out it walks along the walls, its body side-on to them)
    doorNear: 22, z: 2.2, loop: { face: 4.3, doorZ: 0.8, side: 2.4, backZ: -5.9, frontZ: 6.1 } },
  // the shotgun, made at the workbench from logs and the crate's scrap, comes with shells; Luka shoots from range, aimSec
  // to raise it, aim and fire (Meshy's motion). Shells are made at the workbench too, from scrap and gunpowder, but there's
  // no gunpowder in this winter: a card to want (2026-12-05, Oleg: "craftable as tease but no resources for the poc")
  // (range: from outside the wolf's scare, 2026-12-06)
  gun: { range: 9, aimSec: 1.4 },
  // (no shotgun or shells any more: a broken hunting rifle and 2 bullets in the hunter's cabin, the rifle mended at the
  // workbench with 2 scrap metal, the empty tins of the crate's 2 cans: 2026-12-08, Oleg; the rifle shoots as the shotgun
  // did, a bullet a shot)
  // (mending it is a day's work at the workbench now, a whole day and night: 2026-12-20, Oleg, "luka mends riffle during 24
  // perdiod either on his own when close and nothing todo or by player command. 24h sounds like enough time to me so that
  // the player can experience the wolf prowling around the house at night before luka has time to mend the rifle"; the 2
  // scrap go into it as he starts; near: how close to the workbench he goes back to it by himself, idle)
  // (half a day now: 2026-12-21, Oleg, "jacket and rifle mending times reduce to half a day")
  // (a quarter of a day's work, 101.25 s: half a day was where the play testers left, 2026-12-22, Oleg: "quarter day for both")
  rifle: { scrap: 2, sec: 101.25, near: 5 },
  // tools made at the workbench (2026-12-22, Oleg): a lockpick from scrap, to open the hunter's cabin; a hunting knife from
  // wood and scrap, to skin a deer (its meat and its hide)
  lockpick: { scrap: 1, sec: 3 },
  knife: { logs: 1, scrap: 1, sec: 4 },
  // the hunter's cabin past the wolf: its stash, searched once
  // (and 2 tins of food on its shelf, for whoever searches it, Pip too, who takes only the food: 2026-12-20, Oleg, "pip
  // also can ... search for food in the create and the cabin")
  // (no tins there any more: the crate's are the only ones, 2026-12-21, Oleg)
  // (and 3 scrap, the old hunter's spare parts: the rifle's 2 and the knife's 1, so neither waits on someone getting Hungry
  // to eat a tin: play test 2026-12-22, every cabin and rifle tester stopped at that wall)
  // (and 3 tins again, the crate's other half: 2026-12-22, Oleg)
  cabin: { bullets: 2, cans: 3, sec: 2.4, scrap: 3 },
  // a deer grazing past the wolf's home: it stands and looks at anyone within notice, trots off from anyone within shy, runs
  // from the wolf at flee; a new one each dawn, for the wolf to run down (2026-12-07: the wolf's, not Luka's to shoot); its
  // carcass's meat, what the wolf leaves, Luka takes in takeSec
  // (hide: the hide on the wolf's kill, for Ana's jacket: 2026-12-20, Oleg)
  // (meat: what a deer Luka shoots himself gives, once the wolf is gone: 2026-12-22, Oleg)
  deer: { roam: 3, walk: 0.8, trot: 2.6, flee: 6, notice: 10, shy: 4, takeSec: 1.6, hide: 1, meat: 3 },
  // snowstorms (2026-12-06, Oleg: "add snowstorms to the game to make it more immersive"): the first at first (seconds of
  // the winter's clock: day 2's morning), then one every gap seconds, by day or night; each builds up over ramp seconds,
  // blows for last seconds and dies down over ramp seconds. At full strength the cold outside bites cold times as hard,
  // everyone walks outside at walk of their pace, the fire burns leak times as fast while the window or the door lets the
  // wind in, the shut door blows open once in a gust (on gust of the storms), and the wolf is seen only from sight metres.
  // Nothing is lost: no night losses (memory: no-loss-at-night); the cold and the slow trips are the storm's bite
  storm: { first: 330, gap: [200, 380], last: [45, 75], ramp: 10, cold: 1.6, walk: 0.8, leak: 1.4, gust: 0.2, sight: 9 },
  // the sky between storms (2026-12-07, Oleg: the HUD names the weather, "Sunny, Cloudy, Snowstorm"): sunny and cloudy
  // spells of spell seconds each, the clouds coming over or clearing in ease seconds, and gathering before seconds before a
  // snowstorm; sunny: a brighter sun and only a sprinkle of snow; cloudy: a greyer sky and the snow falling. Looks only.
  weather: { spell: [60, 150], ease: 10, before: 30 },
  // (supper lasts 10 s: at 7 the player tests missed it)
  // each person's needs (2026-12-05, Oleg: "they are separate characters each should have its own hunger level expressed
  // in statuses similar to this war of mine ... hunger, thirst, tiredness to start with"), in steps like This War of
  // Mine and the Roblox build's status chips: words that show only when something is off, or good:
  //   hunger 0 Well fed, 1 -, 2 Hungry, 3 Very hungry: a step up each dawn; a stew portion -> 0, a can -> one less
  //   thirst 0 -, 1 -, 2 Thirsty, 3 Very thirsty: a step up at dawn and at dusk; a cup of water -> 0
  //   tired 0 Rested, 1 -, 2 Tired, 3 Very tired: a step up at dusk, and for Luka with every workPerStep s of work; a
  //     night indoors takes it down (to Rested in a bed, one step on the floor: This War of Mine's 'slept poorly')
  // Nobody dies of any of them. Luka's work and walking follow his own needs; Ana and Pip show theirs in their bubbles.
  needs: {
    // (nobody Thirsty or Hungry at the start, only Cold: 2026-12-19, Oleg, "start only cold"; testers felt behind before
    // they'd begun, with all three Cold, Thirsty and Hungry)
    // (but Luka Hungry, so he eats a tin on the first day and makes scrap of it: 2026-12-20, Oleg's pick)
    start: { hero: { hunger: 2, thirst: 1, tired: 1 }, ana: { hunger: 1, thirst: 1, tired: 1 }, pip: { hunger: 1, thirst: 1, tired: 0 } },
    workPerStep: 90,
    // (each person's wear at dusk and dawn comes this many seconds after the turn: not all three at once: 2026-12-08)
    stagger: { hero: 0, ana: 25, pip: 50 },
    // (everything wears 1.5 times slower: a step of hunger, thirst or tiredness at two dawns or dusks of every three, work
    // tiring Luka at 135 s a step, the cold draining warmth 1.5 times slower: 2026-12-08, Oleg, "make the statuses 1.5 times
    // easier to mantain")
    ease: 1.5,
    // (and every status 1.5 times slower again in play time: 2026-12-12, Oleg, "make all statuses progression 50% slower".
    // Hunger, thirst and tiredness wear at dawn and dusk, which the 1.5 times longer days already space out that much; the
    // work tiring Luka and the cold draining warmth go by the clock, so they're slowed by this)
    slow: 1.5,
  },
  // (no status slows anyone, speeds them up or makes the cold bite harder any more: 2026-12-05, Oleg, "i want to remove all
  // other effects like slowing, buffs etc that we have now associated with statuses"; instead, at the top of a status they
  // see to it by themselves: freezing under 'freezing' warmth (home to the fire, till 'warm' again), very thirsty, very
  // hungry, very tired)
  // (resumeSec: a need the player overrode at its top, they see to again once done with the player's errand and standing
  // idle that long: 2026-12-07, Oleg: everyone frozen, very hungry and thirsty, the door open, and nobody doing anything;
  // waterSnow: the most snow they melt for themselves when very thirsty with no water)
  // (thirst: they go and drink by themselves once Thirsty, not only at its worst: 2026-12-19, Oleg, "let people drink"; but
  // only from the barrel: melting snow for it waits for Very thirsty, 2026-12-21, Oleg's B)
  // (mildIdle: below a need's worst step, they see to it only in the house and once the player hasn't sent them anywhere
  // for this long: 2026-12-22, Oleg)
  auto: { freezing: 25, warm: 45, resumeSec: 2, waterSnow: 3, thirst: 2, mildIdle: 10 },
  // the backpack (2026-12-05, Oleg: "separate house and backpack inventories ... like this war of mine and the roblox
  // game"): what Luka gathers outside goes into it, and into the house's store when he walks in. It holds cap, a log
  // weighing 2 and anything else 1 (the Roblox build's numbers: four logs fill it).
  // (a log weighs 1 now, eight logs fill it, and firewood a half, so splitting a log takes no more room: 2026-12-07, Oleg,
  // "allow luka to collect 8 logs")
  pack: { cap: 8, weight: { logs: 1, firewood: 0.5 } },
  // sleeping in a bed (2026-12-05, Oleg: "all character should be able to sleep in bed to regain their rested status"):
  // anyone tired can lie down in a free bed; a step less tired every secPerStep, and up again once Rested. A bed is the
  // only rest now (no more resting on the floor at dawn), so tiredness climbs a step each dusk until they sleep.
  sleep: { secPerStep: 15, lieSec: 0.6 },
  // each one's own skills (2026-12-05, Oleg: "lets make character skills unique that only they can do instead of stats or
  // quantity diff ... luka building, chopping, hunting / ana cooking / pip bring snow", and "pip also make water"): Luka
  // builds, chops and splits, sets and checks the snares and opens the crate; Ana cooks, and knits in her rocking chair;
  // Pip brings snow in his pail (pail: how much it holds) and waits by the pile with it till he's sent in. Anyone feeds
  // the fire, makes water, eats, drinks, sleeps, shuts the door and goes outside (2026-12-05, Oleg).
  // (pail: his old pail, what an old save had in it)
  // (a backpack of his own, 4 places, for snow, hares from the snares and tins from the crate and the cabin, all brought
  // home through the door; full of snow, he waits at the pile till he's sent home: 2026-12-20, Oleg, "give him a smaller
  // backbapack 4 slots . also i dont like he auto returning to the house when he has gathered snow")
  pip: { pail: 4, pack: 4 },
  // Ana's jacket for Luka (2026-12-20, Oleg: "the rocking chair to be like a workbench for ana where she knits one warm
  // sweater for luka to resist cold longer and allow him to pass to the next level (later)", then "the sweater to require
  // something from the deer as material or could be a jacket. can take 1 full day to produce same as the rifle"): a deer
  // hide from the wolf's kill, sewn in her rocking chair over sec, a whole day and night; she goes back to it by herself
  // with nothing else to do. Worn, the cold outside drains Luka's warmth only cold times as fast.
  // (half a day now: 2026-12-21, Oleg)
  jacket: { sec: 101.25, hides: 1, cold: 0.6 },
  // very thirsty outside: after so many seconds out, a stop of sec to eat a handful of snow; thirst a step down (Thirsty), so
  // much warmth gone (2026-12-22, Oleg's pick 2 of the "very" statuses, "i am trying going out with luka but he is not eating
  // snow")
  // (bend: the first part of it, reaching down for the snow, then eating it from the hand: 2026-12-22, Oleg, "not obvious ...
  // they are not bending to reach for the snow and are not holding snowball")
  // (and longer, 5 s, to be seen: 2026-12-22, Oleg, "also make the eating snow progress longer")
  // (out: how far past the door a very thirsty person goes by themselves for it, with nothing to drink in the house:
  // 2026-12-22, Oleg, "make the character go outside to eat snow if they are very thirsty")
  snowEat: { after: 4, sec: 5, bend: 1.5, warmth: 10, out: 2.5 },

  // where things stand along the valley
  at: {
    // (the valley ends a short way past the road sign: walking and the view stop there; it ran on to 150: 2026-12-22, Oleg,
    // "cut the playable range to a short distance after the travel sign post")
    minX: -8.4, maxX: 128,
    lodgeL: -9, lodgeR: 9, wallA: -3, wallB: 3, door: 9,
    // (the table right of the fireplace, the water barrel in the corner left of it, by the fire; the woodbox in the right
    // room's back right corner: 2026-12-05, Oleg)
    drift: -6, workbench: -7.3, table: 2.1,
    hearth: 0, chair: -1.7, woodbox: 7.95, barrel: -2.55,
    // (the chopping block stands outside, between the snow pile and the lantern post: Oleg, 2026-12-05)
    block: 15.5, window: 6.3, pipSpot: 7.2,
    // (the crate nearer, at 52: at 70 the trip was too cold for a newcomer: player test 2026-12-05d)
    // (the lantern post by the door and the snow pile further out, swapped: Oleg, 2026-12-05; the post a little past the
    // door's outward swing)
    // (the fallen pine nearer and the snares past it, swapped: 2026-12-07, Oleg)
    snowPile: 20, post: 12.4, pine: 27, snares: 38, crate: 52,
    // (the wolf gate: the wolf's first spot, the hunter's cabin past it: 2026-12-06; the deer lives by the wolf now)
    wolf: 88, cabin: 76,
    // (the road sign out of the valley, a screen past the deer's meadow: the end of the first chapter, 2026-12-22, Oleg)
    sign: 118,
    // (and the wolf and the deer never go past wild, just short of the sign: 2026-12-22, Oleg, "disable wolf and deer
    // spawning and roaming beyond the post")
    wild: 116,
  },
};

export const CYCLE = CFG.cycle.day + CFG.cycle.dusk + CFG.cycle.night + CFG.cycle.dawn;
