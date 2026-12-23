// A simple player for tests and balance runs: it always walks to the glowing thing, and goes home when nothing glows
// and it is outside. Lazy players skip some goals; careless ones stay out too long.
import { goal, order, orderPerson, inside, plan, freeBed, phaseOf, hearthLack } from './world.js';
import { CFG } from '../config.js';

// (the door opens as anyone walks into it and shuts behind them: no door to see to: 2026-12-08, the simplify pass)
const go = (w, who, o) => orderPerson(w, who, o);
// Ana and Pip, as a player would send them: to the fire for water or a meal; Ana to cook a hare when nobody's well fed
// and there's no stew; Pip for snow and to melt it while there's little water about; a free bed when tired at night
function careFor(w) {
  const night = ['dusk', 'night'].includes(phaseOf(w.t).name);
  const hungry = [w.hero, w.ana, w.pip].some((p) => p.needs.hunger >= 1);
  for (const who of ['ana', 'pip']) {
    const p = w[who], n = p.needs;
    if (p.order || p.task || p.stairs || p.sleep || p.tend) continue;
    // (Pip waits by the snow pile with a full backpack: in with it)
    if (who === 'pip' && !inside(p.x)) {
      go(w, who, { x: CFG.at.pipSpot });
      continue;
    }
    if (n.thirst >= 2 && w.store.water > 0) orderPerson(w, who, { use: 'barrel' });
    else if (n.hunger >= 2 && (w.store.stew > 0 || w.store.cans > 0)) orderPerson(w, who, { use: 'table' });
    else if (who === 'ana' && hungry && !w.store.stew && !hearthLack(w, 'cook', 'ana')) orderPerson(w, who, { use: 'hearth', how: 'cook' });
    else if (who === 'pip' && w.store.snow > 0 && !hearthLack(w, 'pot', 'pip')) orderPerson(w, who, { use: 'hearth', how: 'pot', n: Math.min(w.store.snow, CFG.pot.maxSnow) });
    else if (who === 'pip' && !night && w.store.water + w.pot.snow + w.store.snow + ((p.pack && p.pack.snow) || 0) < 3) go(w, who, { use: 'snowPile', how: 'fetch' });
    else if (n.tired >= 2 && night) {
      const bed = freeBed(w, who);
      if (bed) orderPerson(w, who, { use: `spot:${bed}`, how: 'sleep' });
    }
  }
}

export function botTick(w, opts = {}) {
  const h = w.hero;
  careFor(w);
  // (running from the wolf: let him run; re-sending him every moment kept him from ever opening the door: 2026-12-07)
  if (h.order && h.order.flee) return;
  const g = goal(w);
  if (opts.careless && !inside(h.x) && h.pack.logs) {
    // keeps chopping past the safe point: walks on to the far end of the valley
    if (!h.order || h.order.x !== 100) order(w, { x: 100 });
    return;
  }
  // (a build spot: choose the cheapest piece there is the logs for, as the card would)
  if (g && g.startsWith('spot:') && !(w.plan && w.plan.spot === g.slice(5))) {
    const spot = CFG.spots.find((s) => s.id === g.slice(5));
    const fits = spot && spot.only ? spot.only : Object.keys(CFG.furniture).filter((k) => k !== 'sec' && k !== 'rocker');
    const item = fits.filter((k) => CFG.furniture[k].logs <= w.store.logs)
      .sort((a, b) => CFG.furniture[a].logs - CFG.furniture[b].logs)[0];
    if (item) plan(w, g.slice(5), item);
  }
  if (g) {
    // (at the workbench once it stands: scrap from the empty tins, for the snares' wire: 2026-12-20)
    if (!h.order || (h.order.use !== g && h.order.use !== 'door')) go(w, 'hero', g === 'workbench' && w.workbench ? { use: g, how: 'scrap' } : { use: g });
    return;
  }
  if (!inside(h.x) && !h.order) return go(w, 'hero', { x: 6 });
  // (nothing to do at home and tired: to bed)
  if (!h.order && !h.sleep && h.needs.tired >= 2) {
    const bed = freeBed(w, 'hero');
    if (bed) order(w, { use: `spot:${bed}`, how: 'sleep' });
  }
}

// plays `seconds` of game time in steps of dt; returns the world
export function play(w, step, seconds, opts = {}, dt = 1 / 20) {
  for (let t = 0; t < seconds; t += dt) {
    botTick(w, opts);
    step(w, dt);
  }
  return w;
}
