// The guide through the first quests, and the diary (2026-12-07, Oleg: "after the dialog closes freeze game and point an
// arrow to ana, user selects ana then highligh fire button -> user clicks -> all cheer", the same for water with Ana, food
// with Pip, Luka's wood and snare, Pip's water; "allow the user to skip the guide"; "give option to review the story like a
// diary that gives you quests"; "suggest more informational dialogs like explaining character statuses").
//
// The guide never stops the game, nor dims it (2026-12-19, Oleg: "do not pause the game while running the tutorials",
// "drop dimming and game pausing during quests and tutorials"): an arrow points at whom to choose (their card, top left),
// then at the button to tap (lit up), or at the card on its menu; everything else can still be tapped. Only the first
// quest, Light the fire, is led by itself; the rest come one at a time, each offered as the one before is done, with its
// story, and shown by the quest chip by the diary till the player takes it on: "the rest user should choose todo or not.
// make a stronger indication when quest is available and do not allow more than 1 quest at a time". A quest is done once
// what it asks for is done, guided or not (quests.js). The diary (the book, bottom right) holds the story so far, the
// quest now, and help pages; it's the pause menu too, so the game waits while it's open.
import { taleOf, TOUR, FIRST_DAY, OPENING, GUIDE_END, TITLE, QUEST_WHAT, guideQuest, skipGuide, passStep, currentQuest, nextQuest, questById, questPlan, stepsDone } from '../sim/quests.js';
import { personOf, PEOPLE, chilled, inside } from '../sim/world.js';
import { pic } from './icons.js';
import { words } from './words.js';
import { CFG } from '../config.js';
import { statsOn, setStats, playerId } from '../lib/stats.js';
import { channel, bloodOn, setBlood } from '../lib/channel.js';

const NAME = { hero: 'Luka', ana: 'Ana', pip: 'Pip' };
// what the tip under the arrow says to tap, for each thing's button
const TAP = { hearth: 'the fireplace', barrel: 'Drink', table: 'Eat', pine: 'Chop', block: 'Split', home: 'Go home', snowPile: 'Get snow' };
// the guide's words and pictures for sliding the view and walking (2026-12-07, Oleg)
const NEAR = 4.5;
const SAY_SLIDE = 'Slide the view: drag the snow to the left (or turn the mouse wheel) to look along the valley to the fallen pine.';
const SAY_WALK = 'Now walk Luka there: tap the snow by the pine (or hold D or the right arrow key).';
const HAND = '<svg viewBox="0 0 40 40" width="46" height="46" aria-hidden="true"><path d="M15 34 c-4-5 -8-9 -8-12 c0-2 2-3 4-2 l3 3 V8 c0-2 3-2 3 0 v10 c0-2 3-2 3 0 v1 c0-2 3-2 3 0 v1 c0-2 3-2 3 0 v8 c0 5 -2 8 -4 10z" fill="#fff8e6" stroke="#241a14" stroke-width="2" stroke-linejoin="round"/></svg><span>&larr; drag</span>';
// the diary's Show me: the guide's arrow, small
const GO_ICON = '<svg viewBox="0 0 46 46" width="20" height="20" aria-hidden="true"><path d="M15 3 h16 v19 h10 L23 43 L5 22 h10 z" fill="#ffcf5a" stroke="#241a14" stroke-width="4" stroke-linejoin="round"/></svg>';
// an arrow pointing down; turned to point left or up
const ARROW = '<svg viewBox="0 0 46 46" aria-hidden="true"><path d="M15 3 h16 v19 h10 L23 43 L5 22 h10 z" fill="#ffcf5a" stroke="#241a14" stroke-width="3" stroke-linejoin="round"/></svg>';
// the statuses, for the diary's help page (the cards' own words and colours, src/view/hud.js)
const STATUS_HELP = [
  ['❄️ Cold', 'rgb(70,110,150)', 'The house is cold (the fire is out), or they have been out in the snow. Light or feed the fire.'],
  ['❄️ Freezing', 'rgb(40,90,170)', "Very cold. They run home to the fire by themselves, and won't go out till they're warm."],
  ['💧 Thirsty', 'rgb(60,110,160)', 'Drink at the water barrel. Very thirsty, they go and drink by themselves if there is water; outside they stop to eat snow, which chills them.'],
  ['🍖 Hungry', 'rgb(150,108,40)', 'Eat at the table. Very hungry, the cold gets to them twice as fast outside and they carry half a pack; they go and eat by themselves if there is food.'],
  ['💤 Tired', 'rgb(96,84,120)', 'Sleep in a bed. Very tired, they work at half speed and go no further than the snares; they go to bed by themselves if a bed is free.'],
];

const el = (tag, cls, html = '', parent = document.body) => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  parent.appendChild(e);
  return e;
};
const stop = (e) => e.stopPropagation();

export function createGuide({ w, hud, scene, getSel, setHold, track, wake, newGame }) {
  // --- the guide ---
  // (two ways: the tour through the first quests in a new winter, or any one quest chosen in the diary, its next step
  // worked out from how things are now: quests.js questPlan; 2026-12-07, Oleg)
  const arrow = el('div', 'g-arrow', ARROW), tip = el('div', 'g-tip');
  const panel = el('div', 'g-panel');
  panel.addEventListener('pointerdown', stop);
  // (mode: 'tour' or 'quest'; focus: the quest chosen; cur: the step now; stage: 'lead' (the game waits for its tap),
  // 'doing' (the game runs till it's done), 'wait' (nothing to do but wait: the game runs, the panel says what for))
  let mode = null, focus = null, cur = null, stage = null, hot = null, idleT = 0, busy = null, missingT = 0, stepAt = 0, guideAt = 0, tourQ = null;
  // (before a step's button, for one with walkTo: 'slide' (the player drags the view till the place is in sight), then
  // 'walk' (taps the snow by it, or holds a key, till Luka is there); a hand showing the drag, a ring on the snow)
  let pre = null, pauseT = 0;
  const dragEl = el('div', 'g-drag', HAND), spotEl = el('div', 'g-spot');

  function light(e) {
    if (hot === e) return;
    if (hot) hot.classList.remove('g-hot');
    hot = e;
    if (hot) hot.classList.add('g-hot');
  }
  function hideArrow() {
    arrow.classList.remove('on');
    tip.classList.remove('on');
  }
  // the arrow's tip at the target: from its right side for a card on the left, else from above (from below near the top)
  function pointAt(target, say) {
    const r = target.getBoundingClientRect();
    if (!r.width) return hideArrow();
    let way, x, y;
    // (and a button pinned at the left edge: from its right, not over Go home above it: 2026-12-19)
    if (target.classList.contains('pcard') || r.left < 70) {
      way = 'left';
      x = r.right + 6;
      y = r.top + r.height / 2;
    } else if (r.top < 120) {
      way = 'up';
      x = r.left + r.width / 2;
      y = r.bottom + (target.querySelector('.lbl') ? 22 : 6);
    } else {
      way = 'down';
      x = r.left + r.width / 2;
      y = r.top - (target.querySelector('.cost') ? 12 : 6);
    }
    const at = way === 'left' ? [x, y - 23] : way === 'up' ? [x - 23, y] : [x - 23, y - 46];
    arrow.className = `g-arrow on ${way}`;
    arrow.style.transform = `translate(${at[0].toFixed(0)}px, ${at[1].toFixed(0)}px) rotate(${way === 'left' ? 90 : way === 'up' ? 180 : 0}deg)`;
    tip.textContent = words(say);
    tip.classList.add('on');
    const tw = tip.offsetWidth || 90;
    // (beside the arrow pointing left, or under it when there's no room on a phone)
    const beside = way === 'left' && x + 52 + tw <= innerWidth - 6;
    let tx = beside ? x + 52 : Math.max(6, Math.min(innerWidth - tw - 6, (way === 'left' ? x + 23 : x) - tw / 2));
    let ty = beside ? y - 14 : way === 'left' ? y + 26 : way === 'up' ? y + 50 : y - 46 - 34;
    // (not over the guide's panel: beside the arrow instead, the side with room)
    const pr = panel.classList.contains('on') ? panel.getBoundingClientRect() : null, th = tip.offsetHeight || 28;
    if (pr && way !== 'left' && tx < pr.right && tx + tw > pr.left && ty < pr.bottom && ty + th > pr.top) {
      tx = x + 30 + tw <= innerWidth - 6 ? x + 30 : x - 30 - tw;
      ty = way === 'up' ? y + 10 : y - 36;
    }
    // (nor over the people's cards, top left, when pointing at something else: beside the cards instead: QA UI-4,
    // 2026-12-08, at 800x450 it hid Ana's name)
    const crew = !target.classList.contains('pcard') && document.querySelector('.crew');
    const cr = crew && crew.getBoundingClientRect();
    if (cr && tx < cr.right && tx + tw > cr.left && ty < cr.bottom && ty + th > cr.top) tx = cr.right + 8;
    tip.style.transform = `translate(${tx.toFixed(0)}px, ${ty.toFixed(0)}px)`;
  }
  // the panel: at the top, under the cards, over the attic (2026-12-07, Oleg: "show the guide text on top there is room on
  // the second floor because first floor hides the characters"); at the bottom while a menu would be under it
  let panelKey = '', panelDx = 0;
  function showPanel(s) {
    const key = `${s.title}|${s.say}|${s.n}|${mode}`;
    if (key === panelKey && panel.classList.contains('on')) return;
    panelKey = key;
    // (the tour's first quest says what quests are and why to do them: 2026-12-13, Oleg, "on the first interactive
    // tutorial explain what quests are and why player needs to do them")
    const firstQ = mode === 'tour' && tourQ && tourQ.id === TOUR[0].id;
    const story = firstQ ? `<div class="g-story g-what">${QUEST_WHAT}</div>` : '';
    panel.innerHTML = `${story}<div class="g-row"><div class="g-text"><div class="g-title">${words(s.title)}${s.of > 1 ? ` <span class="g-n">${s.n + 1}/${s.of}</span>` : ''}</div><div class="g-how">${words(s.say)}</div></div><button class="g-skip">Skip tutorial</button></div>`;
    panel.querySelector('.g-skip').addEventListener('click', (e) => { stop(e); skip(); });
    panel.classList.add('on');
  }
  function placePanel() {
    if (!panel.classList.contains('on')) return;
    const bar = document.querySelector('.hud-top'), y = (bar ? bar.getBoundingClientRect().bottom : 60) + 8;
    const menu = document.querySelector('.build.on');
    const h = panel.offsetHeight || 80, m = menu && menu.getBoundingClientRect();
    // (and while the button pointed at is just under it, with the arrow over it: on a short screen)
    const t = hot && hot.getBoundingClientRect();
    // (and always at the bottom on a short screen: at the top it sat over the fireplace and the people, and jumped up and
    // down as the steps went: the tutorial testers at 800x450 and on a phone, 2026-12-19)
    const under = innerHeight < 600 || (m && m.top < y + h + 6 && m.bottom > y) || (t && t.width && t.top - 60 < y + h && t.bottom > y);
    panel.classList.toggle('low', !!under);
    panel.style.top = under ? '' : `${y.toFixed(0)}px`;
    // (low, it steps aside from a thing's button and its word under it: at 821x462 it hid the downstairs build spot's
    // Build, release QA UI-3, 2026-12-22; the smallest step left or right that clears them, the quest chip and the diary)
    let dx = 0;
    if (under) {
      const r = panel.getBoundingClientRect(), x0 = r.left - panelDx, pw = r.width;
      const boxes = [];
      for (const el of document.querySelectorAll('.act, .qchip, .diarybtn, .soundbtn')) {
        if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
        let b = el.getBoundingClientRect();
        if (!b.width) continue;
        b = { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
        for (const c of el.querySelectorAll('.lbl, .grow')) {
          const q = c.getBoundingClientRect();
          if (!q.width) continue;
          b.left = Math.min(b.left, q.left);
          b.right = Math.max(b.right, q.right);
          b.bottom = Math.max(b.bottom, q.bottom);
        }
        if (b.bottom > r.top - 4 && b.top < r.bottom) boxes.push(b);
      }
      const clear = (d) => boxes.every((b) => b.right + 6 <= x0 + d || b.left - 6 >= x0 + d + pw);
      if (!clear(0)) {
        const tries = [];
        for (const b of boxes) tries.push(b.left - 6 - pw - x0, b.right + 6 - x0);
        const ok = tries.filter((d) => x0 + d >= 8 && x0 + d + pw <= innerWidth - 8 && clear(d)).sort((a, b) => Math.abs(a) - Math.abs(b));
        if (ok.length) dx = Math.round(ok[0]);
      }
    }
    if (dx !== panelDx) {
      panelDx = dx;
      panel.style.marginLeft = dx ? `${dx}px` : '';
    }
  }
  // the tour through the first quests, from a new winter (or a winter left in the middle of it)
  function start() {
    if (w.quest.guide !== 'on') return;
    mode = 'tour';
    focus = null;
    cur = null;
    tourQ = null;
    guideAt = performance.now();
    track('guide_start', { at: (guideQuest(w) || {}).id || '' });
  }
  // the quest now, chosen by the player (the chip, the offer after a quest, the diary); the tour, if it's the tour's quest
  // now; else the tour gives way to it. Only the quest now: one at a time (2026-12-19, Oleg)
  function startQuest(id, from = '') {
    const c = currentQuest(w);
    if (!c || c.id !== id) return;
    offer.fresh = false;
    asked = null;
    const now = guideQuest(w);
    if (now && now.id === id) {
      if (mode !== 'tour') start();
      return;
    }
    if (w.quest.guide === 'on') {
      track('guide_skip', { at: now ? now.id : '', for: id });
      skipGuide(w);
    }
    end();
    mode = 'quest';
    focus = id;
    guideAt = performance.now();
    track('quest_guide', { id, from });
  }
  function end() {
    pre = null;
    asked = null;
    dragEl.classList.remove('on');
    spotEl.classList.remove('on');
    mode = null;
    focus = null;
    stage = null;
    cur = null;
    light(null);
    hideArrow();
    panel.classList.remove('on');
    panelKey = '';
    hud.guide.act = null;
  }
  // (Skip tutorial, the same button everywhere: 2026-12-07, Oleg, "rename the Hide button to Skip tutorial, so its consistent")
  function skip() {
    track('guide_skip', { at: mode === 'quest' ? focus : tourQ ? tourQ.id : '', mode });
    if (w.quest.guide === 'on') skipGuide(w);
    asked = null;
    offer.fresh = false;
    end();
    // (to the diary's Help: how to do things and what they need, now the intro is one page: 2026-12-13, Oleg, "if player
    // skips - point him to the help section in the diary")
    note(`${pic('book', 22)}<span>Help and your quests are in the diary</span>`, () => diary.open('help'));
    diaryBtn.classList.add('new');
  }
  // a quest just done, guided or not: the game runs on a moment (the cheer), then its story and the next quest in the panel,
  // the game going on all the while: Start (its guide) or Not now (the chip by the diary keeps it); it folds into the chip by
  // itself after a while (2026-12-19, Oleg: one experience, no pause, the player chooses)
  let asked = null;
  const offer = { id: null, fresh: false };
  const OFFER_SEC = 30;
  function showAsk(a) {
    const key = `ask|${a.done.id}|${a.next ? a.next.id : ''}`;
    if (panelKey === key && panel.classList.contains('on')) return;
    panelKey = key;
    // (the stats: an offer shown, not only answered: a player who leaves while one is up left no trace: QA STATS 2026-12-22)
    if (a.next) track('quest_offer_shown', { id: a.next.id });
    // (two parts, told apart at a glance: the quest done, quiet, with its story; the next one in its own box, with the
    // buttons in it: 2026-12-21, Oleg, "its not clear to me which quest is finished and which is suggested to start. the new
    // quest looks like a paragraph under the finished one")
    // (every quest done at once, each with its story line: only the last one's showed, and the players who did quests ahead
    // of their offers lost the others' lines: whole-chapter play tests 2026-12-22, Leo, Maya)
    const done = [...(a.also || []), a.done].map((q) => `<div class="g-done"><div class="g-done-head"><span class="g-check">✓ Done</span> <b>${q.title}</b></div><div class="g-story">${taleOf(q, w)}${q.id === FIRST_DAY[FIRST_DAY.length - 1].id ? ` ${GUIDE_END}` : ''}</div></div>`).join('');
    const next = a.next
      ? `<div class="g-up"><div class="g-text"><span class="g-badge">Next quest</span><div class="g-up-title">${a.next.title}</div><div class="g-how">${a.next.how}</div></div>`
        + '<div class="g-btns"><button class="g-next">Start</button><button class="g-skip">Not now</button></div></div>'
      // (the next one comes a while later, by the diary, small, unannounced: 2026-12-22, Oleg, "start the quests minimized to
      // not disturb the player with constant popups")
      : `<div class="g-row"><div class="g-text g-how">${nextQuest(w) ? '' : 'No more quests for now: the winter goes on.'}</div><div class="g-btns"><button class="g-skip">Close</button></div></div>`;
    panel.innerHTML = words(done + next);
    const go = panel.querySelector('.g-next');
    if (go) go.addEventListener('click', (e) => {
      stop(e);
      track('quest_offer', { id: a.next.id, take: 1 });
      panelKey = '';
      startQuest(a.next.id, 'offer');
    });
    panel.querySelector('.g-skip').addEventListener('click', (e) => { stop(e); later(a, 0); });
    panel.classList.add('on');
  }
  // (Not now, or left a while: into the chip)
  function later(a, auto) {
    if (a.next) track('quest_offer', { id: a.next.id, take: 0, auto });
    asked = null;
    offer.fresh = !!a.next && !!auto;
    panel.classList.remove('on');
    panelKey = '';
  }
  // the person the step is for stopped without doing it: point again
  const idle = (p) => !p.order && !p.task && !p.tend && !p.walking && !p.stairs && !(p.cheer > 0) && !p.sleep;

  // the step now: { key, who, use, card, menu, walkTo, after, n, of, title, say }, { wait, title }, or { done }; the tour's
  // quest is the first of its six not done, a quest chosen in the diary that one (quests.js questPlan: its step now)
  function stepNow() {
    const q = mode === 'tour' ? guideQuest(w) : questById(focus);
    if (mode === 'tour' && q !== tourQ) {
      if (tourQ) track('guide_quest', { id: tourQ.id, sec: +((performance.now() - stepAt) / 1000).toFixed(1) });
      tourQ = q;
    }
    if (!q || w.quest.log.includes(q.id)) return { done: true };
    const p = questPlan(w, q.id);
    if (!p) return { done: true };
    if (p.wait) return { wait: true, key: `wait|${p.wait}`, title: q.title, say: p.wait };
    return { ...p, title: q.title };
  }
  function update(dt) {
    // (a menu open under it: the panel steps out of its way while it's open (it hid the menu's cards on short screens);
    // and while it asks for a drag of the view, a drag on it goes through to the snow: play test 2026-12-22, Kai, Maya)
    {
      const m = document.querySelector('.build.on'), pr = panel.classList.contains('on') && m ? panel.getBoundingClientRect() : null;
      const mr = pr ? m.getBoundingClientRect() : null;
      panel.classList.toggle('away', !!(pr && mr && mr.left < pr.right && mr.right > pr.left && mr.top < pr.bottom && mr.bottom > pr.top));
      panel.classList.toggle('pass', pre === 'slide');
    }
    // (the diary open over it: no arrow through it)
    if (diary.isOpen) {
      hideArrow();
      return;
    }
    if (asked) {
      // (the game runs on a moment after the quest's last step, then the offer shows: the game still runs)
      if (asked.t > 0) {
        asked.t -= dt;
        return;
      }
      asked.shown = (asked.shown || 0) + dt;
      if (asked.shown > OFFER_SEC) return later(asked, 1);
      showAsk(asked);
      placePanel();
      return;
    }
    if (!mode) return;
    const s = stepNow();
    // (its quest done: the offer of the next, from questsDone; or the tour's step passed over, ticking it off)
    if (s.done) {
      const id = mode === 'tour' ? (tourQ || TOUR[0]).id : focus;
      if (w.quest.log.includes(id)) questsDone([id]);
      else end();
      return;
    }
    if (!cur || s.key !== cur.key) {
      // (the step just done: the game runs on a moment, so what it led to is seen: the cheer, the boards going up)
      const pauseFor = cur && !cur.wait && cur.after ? cur.after : 0;
      if (cur && !cur.wait) track('guide_step', { id: cur.key, sec: +((performance.now() - stepAt) / 1000).toFixed(1) });
      stepAt = performance.now();
      stage = s.wait ? 'wait' : pauseFor ? 'pause' : 'lead';
      pauseT = pauseFor;
      idleT = 0;
      missingT = 0;
      // (taught once: back at the pine for more logs, no sliding and walking lesson again)
      pre = s.walkTo && !(w.quest.seen || {}).walked && Math.abs(personOf(w, s.who).x - CFG.at[s.walkTo]) > NEAR ? 'slide' : null;
    }
    if (stage === 'pause') {
      pauseT -= dt;
      if (pauseT <= 0) stage = 'lead';
    }
    cur = s;
    if (pre !== 'slide') dragEl.classList.remove('on');
    if (pre !== 'walk') spotEl.classList.remove('on');
    // (the slide and the walk: their own words in the panel)
    showPanel(pre && getSel() === s.who ? { ...s, say: pre === 'slide' ? SAY_SLIDE : SAY_WALK } : s);
    placePanel();
    if (pre && stage === 'lead' && getSel() === s.who) return leadUp(s);
    if (stage !== 'lead') {
      light(null);
      hideArrow();
      hud.guide.act = null;
      if (stage === 'doing') {
        idleT = idle(personOf(w, busy || s.who)) ? idleT + dt : 0;
        if (idleT > 1.5) {
          stage = 'lead';
          busy = null;
        }
      }
      return;
    }
    // leading: it points, the game runs on and everything can be tapped (2026-12-19, Oleg: no pause, no dimming; it dimmed
    // and stopped the game in the tour till then)
    let target, say;
    if (getSel() !== s.who) {
      hud.guide.act = null;
      target = hud.cardEl(s.who);
      say = `Tap ${NAME[s.who]}`;
    } else {
      hud.guide.act = s.use;
      const c = s.card && hud.buildOpen && hud.buildAt === s.menu ? hud.menuCard(s.card) : null;
      if (c) {
        target = c;
        say = `Tap ${(c.querySelector('.card-name') || {}).textContent || ''}`;
      } else {
        target = hud.actEl(s.use);
        const lbl = target && target.querySelector('.lbl');
        say = `Tap ${TAP[s.use] || (lbl && lbl.textContent) || ''}`;
      }
    }
    // (on the way to the thing whose menu the step uses: its menu opens as they get there, and the guide points at its card
    // then: 2026-12-22, Oleg)
    if (hud.menuWalk && hud.menuWalk === s.use && getSel() === s.who) {
      light(null);
      hideArrow();
      missingT = 0;
      return;
    }
    // (already on it: walking home for a step home, or sent to the step's thing: doing, not a missing button; a quest's guide
    // gave up with "That can't be done just now" on a Luka already walking home: the slice D round 2 test, 2026-12-08)
    {
      const p = personOf(w, s.who);
      const at = (p.order && p.order.use === s.use) || (p.task && p.task.id === s.use);
      // (a card's step: building there, or the hearth's or the block's same job: QA GUIDE-3, 2026-12-08, a workbench being
      // built made the guide give up)
      const how = (p.order && p.order.how) || (p.task && p.task.how);
      const cardOn = s.card && at && (s.use === 'workbench' || s.use.startsWith('spot:') || how === s.card || (s.card === 'feed' && how === 'light'));
      const onIt = (s.use === 'home' && p.order && Number.isFinite(p.order.x) && inside(p.order.x) && !inside(p.x))
        || (!s.card && at) || cardOn;
      if (onIt) {
        stage = 'doing';
        idleT = 0;
        return;
      }
    }
    // (the deer falling: its Skin waits till it's down; not a missing button: the guide gave up over it with "That can't
    // be done just now": play test 2026-12-22, Aisha)
    if (s.use === 'deer' && !w.deer.alive && w.played - (w.deer.downAt ?? -99) < 4) {
      missingT = 0;
      return;
    }
    const shown = target && target.style.display !== 'none' && target.getBoundingClientRect().width > 0;
    if (!shown) {
      light(null);
      hideArrow();
      // (its button can't show, say the water ran out: in the tour this one is passed over; a quest's guide stops)
      missingT += dt;
      if (missingT > 1.5) {
        if (mode === 'tour') {
          track('guide_pass', { id: s.key });
          if (tourQ) passStep(w, tourQ.id);
        } else {
          // (quietly back into the chip, no "That can't be done just now": it told the testers nothing: play test 2026-12-22)
          track('quest_guide_stuck', { id: focus, at: s.key });
          end();
        }
      }
      return;
    }
    missingT = 0;
    light(target);
    pointAt(target, say);
  }
  // the way to a step's place: the view slid till it's in sight (the game waits), then Luka walked there (the game runs)
  function leadUp(s) {
    const x = CFG.at[s.walkTo], p = personOf(w, s.who);
    hud.guide.act = null;
    light(null);
    if (pre === 'slide') {
      hideArrow();
      // (in sight: its near end on the screen)
      const sx = scene.toScreen(x - 3, 1, 0).x;
      dragEl.classList.add('on');
      // (above the guide's panel when it sits low on a short screen, not over its words: QA UI-5, 2026-12-22)
      let dy = innerHeight * 0.7;
      const pr = panel.classList.contains('on') ? panel.getBoundingClientRect() : null;
      if (pr && pr.height && dy + 84 > pr.top && dy < pr.bottom) dy = Math.max(56, pr.top - 84);
      dragEl.style.transform = `translate(${Math.round(innerWidth * 0.55)}px, ${Math.round(dy)}px)`;
      // (or the view dragged as far as it goes towards it: on a phone held upright the pine is past its reach from the house,
      // and the step never ended: 2026-12-22, Oleg)
      if (scene.panned() && ((sx > 50 && sx < innerWidth - 50) || scene.panEnd(Math.sign(x - p.x) || 1))) {
        pre = 'walk';
        track('guide_slid', { sec: +((performance.now() - stepAt) / 1000).toFixed(1) });
      }
      return;
    }
    // walking there: a ring on the snow by the place, the arrow at it
    const at = scene.toScreen(x - 2.5, 0.05, 0.9);
    // (the place still off the screen, a narrow one: the ring on the snow at the screen's edge towards it, and the view
    // follows him there, so a tap or two more brings it in sight: 2026-12-22, Oleg)
    const off = at.x > innerWidth - 60 || at.x < 40;
    if (off) {
      at.x = Math.max(40, Math.min(innerWidth - 80, at.x));
      if (p.walking && scene.panned()) scene.follow();
    }
    spotEl.classList.add('on');
    spotEl.style.transform = `translate(${Math.round(at.x - 34)}px, ${Math.round(at.y - 14)}px)`;
    pointAt(spotEl, 'Tap the snow here');
    // (there: the button next; or already sent to it, by a tap on the pine itself: on with it)
    const sent = (p.order && p.order.use === s.use) || (p.task && p.task.id === s.use);
    if (Math.abs(p.x - x) <= NEAR || sent) {
      pre = null;
      spotEl.classList.remove('on');
      hideArrow();
      scene.follow();
      if (sent) stage = 'doing';
      w.quest.seen = { ...(w.quest.seen || {}), walked: true };
      track('guide_walked', { sec: +((performance.now() - stepAt) / 1000).toFixed(1) });
    }
  }
  // a tap on a thing's button (or a card on its menu): the guide's own sets the game going
  function tapped(id, how) {
    // (the fire fed while the guide waits for something else: the game runs on till whoever went is done, then the guide
    // leads again: 2026-12-08, Oleg's simplify pass, the guide kept baseline testers from feeding a dying fire)
    if (mode && stage === 'lead' && cur && id === 'hearth' && how === 'feed' && !(id === cur.use && cur.card === 'feed')) {
      stage = 'doing';
      busy = getSel();
      idleT = 0;
      return;
    }
    if (!mode || stage !== 'lead' || !cur || getSel() !== cur.who || id !== cur.use) return;
    if (cur.card && how !== cur.card) return;
    stage = 'doing';
    busy = null;
    idleT = 0;
  }

  // --- notes: a line at the top for a moment (a new page in the diary, a page worth reading) ---
  // (one at a time: the next waits till this one is gone)
  const noteEl = el('div', 'g-note'), queue = [];
  let noteT = 0, noteTap = null;
  noteEl.addEventListener('pointerdown', (e) => {
    stop(e);
    const f = noteTap;
    noteEl.classList.remove('on');
    noteT = 0;
    if (f) f();
  });
  function note(html, onTap = null, sec = 4.5) {
    if (noteT > 0) {
      if (!queue.some((n) => n[0] === html)) queue.push([html, onTap, sec]);
      return;
    }
    noteEl.innerHTML = words(html);
    noteEl.classList.toggle('tap', !!onTap);
    noteEl.classList.add('on');
    noteTap = onTap;
    noteT = sec;
  }

  // --- the diary ---
  const diaryBtn = el('button', 'soundbtn diarybtn', pic('book', 26));
  // (the diary is the pause menu too: the game waits while it's open; P opens it (Esc till CrazyGames' rules): 2026-12-07, Oleg, "add a pause game menu
  // with option to start a new game or resume current game. can be part of the diary menu")
  diaryBtn.setAttribute('aria-label', 'Diary and pause');
  diaryBtn.title = 'Diary and pause (P)';
  diaryBtn.addEventListener('pointerdown', stop);
  diaryBtn.addEventListener('click', (e) => { stop(e); diary.open(); });
  const box = el('div', 'intro diary');
  box.addEventListener('pointerdown', stop);
  let tab = 'quests', openAt = 0;
  const diary = {
    get isOpen() { return box.classList.contains('on'); },
    // (on the quests: 2026-12-07, Oleg, "the diary to open quests menu by default")
    open(t = 'quests') {
      wake();
      tab = t;
      openAt = performance.now();
      diaryBtn.classList.remove('new');
      setHold('diary', true);
      box.classList.add('on');
      track('diary_open', { tab });
      render();
    },
    close() {
      if (!diary.isOpen) return;
      box.classList.remove('on');
      setHold('diary', false);
      track('diary_closed', { sec: +((performance.now() - openAt) / 1000).toFixed(1) });
    },
  };
  function storyHtml() {
    let out = `<h1>${TITLE}</h1><p class="tale">${OPENING}</p>`, day = 0;
    for (const id of w.quest.log) {
      const q = questById(id);
      if (!q) continue;
      const d = (w.quest.days || {})[id] || 1;
      if (d !== day) {
        day = d;
        out += `<h3>Day ${d}</h3>`;
      }
      out += `<p class="tale">${taleOf(q, w)}</p>`;
      // (after the first day's last quest, as the done box shows it: the tour is only the fire now, QA STORY1-1 2026-12-22)
      if (id === FIRST_DAY[FIRST_DAY.length - 1].id) out += `<p class="tale">${GUIDE_END}</p>`;
    }
    if (!w.quest.log.length) out += '<p class="d-soft">The rest of the story is still to be written…</p>';
    return out;
  }
  // the quest now, with its Start (its guide), and those done; one at a time (2026-12-19, Oleg)
  function questsHtml() {
    const c = currentQuest(w), done = w.quest.log.map(questById).filter(Boolean);
    const going = c && ((mode === 'tour' && guideQuest(w) === c) || (mode === 'quest' && focus === c.id));
    const now = c
      ? `<div class="d-quest now"><div class="d-q"><b>${c.title}${c.steps && c.steps.length > 1 ? ` <em>${stepsDone(w, c)}/${c.steps.length}</em>` : ''}</b><span>${c.how}</span></div><button class="d-go${going ? ' on' : ''}" data-q="${c.id}" aria-label="Show me how">${GO_ICON}<i>${going ? 'Showing' : 'Start'}</i></button></div><p class="d-soft">The next quest comes once this one is done.</p>`
      : `<p class="d-soft">${nextQuest(w) ? 'A new quest comes in a while: look around the valley meanwhile.' : 'No quests left for now.'}</p>`;
    return `<h1>Quests</h1>${now}${done.length ? `<h3>Done</h3>${done.map((q) => `<div class="d-done">✓ ${q.title}</div>`).join('')}` : ''}`;
  }
  function helpHtml() {
    return words(`<h1>Help</h1>
      <h3>Quests</h3><p>${QUEST_WHAT} One at a time: <b>Start</b> on it shows you how, or do it your own way.</p>
      <h3>What they need</h3><div class="intro-rows">
      <div class="ir">${pic('fire', 30)}<span><b>Fire.</b> It keeps the whole house warm, and it burns firewood: Luka chops logs from the fallen pine and splits them at the block.</span></div>
      <div class="ir">${pic('water', 30)}<span><b>Water.</b> Everyone gets thirsty. Pip fetches snow, and it melts into water in the pot over the fire.</span></div>
      <div class="ir">${pic('stew', 30)}<span><b>Food.</b> Everyone gets hungry. Luka's snares catch hares, and Ana cooks them into stew.</span></div>
      <div class="ir"><span class="demo-bubble">${pic('fire', 22)}</span><span>A bubble over someone shows what they need most.</span></div></div>
      <h3>How to do things</h3><div class="intro-rows">
      <div class="ir"><span class="demo-card"><img src="${hud.portraits.ana || ''}" alt="">${NAME.ana}</span><span><b>1.</b> Choose a person in the list on the left.</span></div>
      <div class="ir"><span class="demo-act">${pic('fire', 20)}<i>Light fire</i></span><span><b>2.</b> Tap a button over what they should use. They walk there and do it.</span></div></div>
      <h3 id="d-statuses">Statuses</h3><p class="d-soft">Under each name on the left. Tap the <b>i</b> on a card for more about that person.</p>
      <div class="d-statuses">${STATUS_HELP.map(([t, c, m]) => `<div><span class="st" style="background:${c}">${t}</span> ${m}</div>`).join('')}</div>
      <h3 id="d-blood">Blood</h3><p class="d-soft">A little shows when Luka shoots. Without it, only the snow flies.</p>
      <button class="d-stats" data-s="blood">Blood: <b>${bloodOn() ? 'On' : 'Off'}</b></button>
      ${channel.stats ? `<h3 id="d-privacy">Your privacy</h3><p class="d-soft">To learn where players get stuck, the game sends us, its makers, anonymous play statistics:
      a random number for this browser, what happens in the game, and the country. No names, no e-mail, no IP address, and
      nothing is shared or sold. You can turn them off here.</p>
      <button class="d-stats" data-s="stats">Anonymous statistics: <b>${statsOn() ? 'On' : 'Off'}</b></button>
      <p class="d-soft">This browser's number: <b class="d-id">${playerId()}</b></p>` : ''}`);
  }
  function render() {
    const body = tab === 'quests' ? questsHtml() : tab === 'help' ? helpHtml() : storyHtml();
    box.innerHTML = `<div class="intro-in diary-in"><div class="d-tabs">${[['story', 'Story'], ['quests', 'Quests'], ['help', 'Help']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="d-body">${body}</div><div class="d-foot"><button class="d-new">New game</button><button class="intro-go">Resume</button></div></div>`;
    box.querySelectorAll('.d-tabs button').forEach((b) => b.addEventListener('click', (e) => { stop(e); tab = b.dataset.t; track('diary_tab', { tab }); render(); }));
    box.querySelector('.intro-go').addEventListener('click', (e) => { stop(e); diary.close(); });
    // (the switches in Help: the statistics, 2026-12-22; the blood, 2026-12-23. The page stays where it was read to)
    box.querySelectorAll('.d-stats').forEach((b) => b.addEventListener('click', (e) => {
      stop(e);
      if (b.dataset.s === 'blood') { setBlood(!bloodOn()); track('blood', { on: bloodOn() }); } else setStats(!statsOn());
      const at = box.querySelector('.d-body').scrollTop;
      render();
      box.querySelector('.d-body').scrollTop = at;
    }));
    // (a new game: asked once, the winter now lost with it)
    box.querySelector('.d-new').addEventListener('click', (e) => {
      stop(e);
      const foot = box.querySelector('.d-foot');
      foot.innerHTML = '<span class="d-ask">Start a new winter? This one will be lost.</span><button class="d-yes">Start over</button><button class="intro-go d-no">Keep playing</button>';
      foot.classList.add('ask');
      foot.querySelector('.d-yes').addEventListener('click', (e2) => { stop(e2); track('new_game', { played: Math.round(w.played), nights: w.nights }); newGame(); });
      foot.querySelector('.d-no').addEventListener('click', (e2) => { stop(e2); render(); });
    });
    box.querySelectorAll('.d-go').forEach((b) => b.addEventListener('click', (e) => {
      stop(e);
      diary.close();
      startQuest(b.dataset.q, 'diary');
    }));
    if (tab === 'story') {
      const b = box.querySelector('.d-body');
      b.scrollTop = b.scrollHeight;
    }
  }
  // (the statuses page, from a note's tap)
  function openStatuses() {
    diary.open('help');
    const h = box.querySelector('#d-statuses');
    if (h) h.scrollIntoView();
  }

  // a quest ticked off, guided or not: its guide over, a new page in the diary, and the offer of the next (one at a time:
  // the last of several at once)
  function questsDone(ids) {
    const q = questById(ids[ids.length - 1]);
    if (!q || (asked && asked.done === q)) return;
    // (the others done with it, and one still waiting to be shown: all their lines in the box)
    const also = [...(asked && !asked.shown ? [...(asked.also || []), asked.done] : []), ...ids.slice(0, -1).map(questById)].filter((x) => x && x !== q);
    // (the wolf driven off: its flight seen first, the box came up over it at once: play test 2026-12-22, Sam, Leo)
    const t = Math.max(mode && cur && !cur.wait && cur.after ? cur.after : 0.8, q.id === 'wolf' ? 4.5 : 0);
    if (mode === 'tour') track('guide_done', { sec: +((performance.now() - guideAt) / 1000).toFixed(1) });
    else if (mode === 'quest') track('quest_guide_done', { id: focus, sec: +((performance.now() - guideAt) / 1000).toFixed(1) });
    // (its box only for a quest the player took up, its guide on: one done their own way is ticked off quietly, a new page
    // in the diary: 2026-12-22, Oleg, the box "is showing every time although i am not engaging in the quest pipeline at all")
    const engaged = !!mode;
    if (mode) end();
    diaryBtn.classList.add('new');
    // (the road: the end screen is its done box; "No more quests for now" came up before it: play test 2026-12-22, Aisha)
    if (q.id === 'road' || !engaged) return;
    // (no box over the game: a "Done" chip by the diary, blinking 10 times then hiding like a new quest's; a tap opens the
    // diary at its story: 2026-12-22, Oleg, "this popup is too intrusive replace with the quest hint next to the diary if
    // player click it to lead him to the diary story. to auto hide same as new quest hint")
    doneHint = { q, wait: t, shown: 0, lastT: null };
    track('quest_done_hint', { id: q.id });
  }
  let doneHint = null;
  const doneChip = el('button', 'qchip donechip');
  doneChip.addEventListener('pointerdown', stop);
  doneChip.addEventListener('click', (e) => {
    stop(e);
    if (!doneHint) return;
    track('quest_done_hint_tap', { id: doneHint.q.id });
    doneHint = null;
    doneChip.classList.remove('on');
    diary.open('story');
  });
  function doneChipOn() {
    const now = performance.now();
    if (!doneHint) {
      doneChip.classList.remove('on', 'fresh');
      return;
    }
    const dt = Math.min(1000, now - (doneHint.lastT ?? now));
    doneHint.lastT = now;
    // (a moment first: the cheer, the wolf's flight)
    if (doneHint.wait > 0) {
      doneHint.wait -= dt / 1000;
      doneChip.classList.remove('on', 'fresh');
      return;
    }
    const show = !mode && !diary.isOpen;
    if (show) doneHint.shown += dt;
    if (doneHint.shown >= BLINKS * BLINK_MS) {
      doneHint = null;
      diaryBtn.classList.add('new');
      doneChip.classList.remove('on', 'fresh');
      return;
    }
    doneChip.classList.toggle('on', show);
    doneChip.classList.toggle('fresh', show);
    // (the tick drawn, centred in its circle: the ✓ character sat low and to the left: 2026-12-22, Oleg)
    const html = `<span class="dc-tick"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.6 8.4l2.9 2.9 5.9-6.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span><em>Done</em><b>${words(doneHint.q.title)}</b></span>`;
    if (doneChip.dataset.k !== html) {
      doneChip.innerHTML = html;
      doneChip.dataset.k = html;
      doneChip.setAttribute('aria-label', `Quest done: ${doneHint.q.title}. Tap to read its story`);
    }
  }
  // the quest chip, by the diary: the quest now, while no guide leads and no offer shows; it pulses while new (2026-12-19,
  // Oleg: "make a stronger indication when quest is available"); a tap starts its guide
  const chip = el('button', 'qchip');
  chip.addEventListener('pointerdown', stop);
  chip.addEventListener('click', (e) => {
    stop(e);
    if (offer.id) startQuest(offer.id, 'chip');
  });
  // (a new quest's chip blinks 10 times, then hides: the quest waits in the diary, its dot on the book: 2026-12-22, Oleg,
  // "new quest hint to blink 10 times then hide"; the blink is 1.1 s, counted only while it shows)
  const BLINKS = 10, BLINK_MS = 1100;
  function chipOn() {
    const c = currentQuest(w), now = performance.now();
    if (c && c.id !== offer.id) {
      offer.id = c.id;
      // (announced already, before a reload: waiting in the diary as it was, no new blink, no second quest_ready: QA
      // PROGRESS-2, 2026-12-22)
      const ann = w.quest.announced || (w.quest.announced = {});
      // (or done already, ahead of its turn: it ticks at once, no "New quest" for it)
      const again = !!ann[c.id] || !!(c.done && c.done(w));
      offer.fresh = !again;
      offer.gone = again;
      offer.shown = 0;
      // (a quest come up: by the chip only, pulsing, not a box over the game)
      if (!again) {
        ann[c.id] = true;
        track('quest_ready', { id: c.id });
      }
    }
    if (!c) offer.id = null;
    const show = !!c && !offer.gone && !doneHint && !mode && !asked && w.quest.guide !== 'on' && !diary.isOpen;
    if (show && offer.fresh) offer.shown = (offer.shown || 0) + Math.min(1000, now - (offer.lastT || now));
    offer.lastT = now;
    if (show && offer.fresh && offer.shown >= BLINKS * BLINK_MS) {
      offer.gone = true;
      offer.fresh = false;
      diaryBtn.classList.add('new');
      track('quest_chip_hidden', { id: c.id });
      chip.classList.remove('on', 'fresh');
      return;
    }
    chip.classList.toggle('on', show);
    chip.classList.toggle('fresh', show && offer.fresh);
    if (!show) return;
    const html = `${GO_ICON}<span><em>${offer.fresh ? 'New quest' : 'Quest'}</em><b>${words(c.title)}</b></span>`;
    if (chip.dataset.k !== html) {
      chip.innerHTML = html;
      chip.dataset.k = html;
      chip.setAttribute('aria-label', `Quest: ${c.title}. Tap to start it`);
    }
  }
  // once the guide is over, the first time someone gets a status that asks for something (Thirsty, Hungry, Tired, Scared,
  // Freezing) they didn't have when watching began: a note suggesting the statuses page
  let watchT = 0, had = null, fireWarned = false;
  const asks = (k) => {
    const p = personOf(w, k), n = p.needs, out = [];
    if (n.hunger >= 2) out.push('hunger');
    if (n.thirst >= 2) out.push('thirst');
    if (n.tired >= 2) out.push('tired');
    if (chilled(w, k) >= 2) out.push('freezing');
    return out.map((s) => `${k}:${s}`);
  };
  function watch(dt) {
    if (noteT > 0) {
      noteT -= dt;
      if (noteT <= 0) {
        noteEl.classList.remove('on');
        const next = queue.shift();
        if (next) note(...next);
      }
    }
    // (notes under the guide's panel while it shows)
    const bar = document.querySelector('.hud-top'), pr = panel.classList.contains('on') && !panel.classList.contains('low') ? panel.getBoundingClientRect() : null;
    noteEl.style.top = `${Math.round((pr ? pr.bottom : bar ? bar.getBoundingClientRect().bottom : 70) + 8)}px`;
    // (the fire nearly out and no firewood split: said plainly, once each time; it died with logs in the store and nobody
    // noticed the bubbles: whole-chapter play tests 2026-12-22, Aisha, Maya; firewood only on a fire by itself, Oleg's rule)
    {
      const low = w.done.hearth_lit && w.fire.fuel < CFG.fire.cap * 0.2 && (w.store.firewood || 0) < 1;
      if (low && !fireWarned) {
        fireWarned = true;
        note(`${pic('fire', 22)}<span><b>The fire is ${w.fire.lit ? 'nearly out' : 'out'}!</b> ${(w.store.logs || 0) > 0 ? 'Luka can split logs into firewood at the chopping block.' : 'Luka can chop logs at the fallen pine and split them at the block.'}</span>`, null, 7);
      }
      if (w.fire.lit && (w.fire.fuel >= CFG.fire.cap * 0.35 || (w.store.firewood || 0) >= 1)) fireWarned = false;
    }
    if (mode === 'tour' || w.quest.guide === 'on' || (w.quest.seen || {}).statuses) return;
    watchT += dt;
    if (watchT < 1) return;
    watchT = 0;
    const now = PEOPLE.flatMap(asks);
    if (!had) {
      had = new Set(now);
      return;
    }
    // (not in the middle of a shot: it came up over the deer's: play test 2026-12-22, Sam; noted next time instead)
    const aiming = w.hero.task && w.hero.task.how === 'shoot';
    if (aiming) return;
    const fresh = now.find((k) => !had.has(k));
    had = new Set(now);
    if (!fresh) return;
    w.quest.seen = { ...(w.quest.seen || {}), statuses: true };
    note(`${pic('book', 22)}<span>${NAME[fresh.split(':')[0]]} has a new status. <b>What do statuses mean?</b> Tap to read.</span>`, openStatuses, 8);
  }

  return {
    start, startQuest, update(dt) { update(dt); watch(dt); doneChipOn(); chipOn(); }, tapped, questsDone, diary,
    // (the done box put away, under the end screen: it stayed open behind it and came back after Keep playing: QA 2026-12-22)
    closeAsk() { if (asked) later(asked, 1); },
    get leading() { return !!mode; },
  };
}
