// Small pictures for the overlay, drawn in the game's flat style with a dark outline (2026-12-05). Things in store and in a
// price are pictures, never emoji (the Roblox Long Winter's rule: there "🌲" read as trees; here Oleg read the firewood's
// "🪓" as "3 axes"); actions show a picture of the tool or the thing (the Roblox build's prompts show an icon, no words).
const svg = (body, size = 22, vb = 32) => `<svg class="pic" viewBox="0 0 ${vb} ${vb}" width="${size}" height="${size}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const O = 'stroke="#241a14" stroke-width="1.6" stroke-linejoin="round"';

const BODY = {
  // things
  logs: `<rect x="3" y="11" width="22" height="11" rx="5" fill="#6b4a33" ${O}/><ellipse cx="25" cy="16.5" rx="4.5" ry="5.5" fill="#d8b07a" ${O}/><ellipse cx="25" cy="16.5" rx="2" ry="2.6" fill="none" stroke="#a87a48" stroke-width="1"/>`,
  firewood: `<path d="M5 21 L15 7 L27 21 Z" fill="#e2bd86" ${O}/><path d="M5 21 L27 21 L25 26 L7 26 Z" fill="#6b4a33" ${O}/><path d="M15 10 L13 19" stroke="#b8925d" stroke-width="1.2"/>`,
  snow: `<circle cx="16" cy="17" r="10" fill="#f4f8ff" stroke="#2a3a55" stroke-width="1.6"/><path d="M10 20 a7 7 0 0 0 11 2" fill="none" stroke="#bcd3ef" stroke-width="2.2"/>`,
  water: `<path d="M16 4 C 11 12, 8 15, 8 20 a8 8 0 0 0 16 0 c0-5 -3-8 -8-16z" fill="#5aa7e8" stroke="#16324f" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 20 a4 4 0 0 0 3 4" stroke="#cfe8ff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  scrap: `<rect x="4" y="9" width="16" height="13" rx="2" fill="#9aa3ad" stroke="#22262b" stroke-width="1.6"/><circle cx="8.5" cy="13" r="1.6" fill="#4a5058"/><circle cx="15.5" cy="18" r="1.6" fill="#4a5058"/><path d="M21 25 L26 13 L29 14" stroke="#5d646c" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  // actions
  fire: `<path d="M16 3 C 20 9, 26 13, 26 20 a10 9 0 0 1 -20 0 c0-4 3-7 4-10 c1 3 2 4 4 5 c0-5 1-8 2-12z" fill="#ff8a2a" stroke="#5a2408" stroke-width="1.6" stroke-linejoin="round"/><path d="M16 15 c2 3 4 4 4 7 a4 4 0 0 1 -8 0 c0-2 2-4 4-7z" fill="#ffd36a"/>`,
  axe: `<path d="M8 28 L21 8" stroke="#8a5a34" stroke-width="3.2" stroke-linecap="round"/><path d="M17 5 L27 8 L25 17 L18 12 Z" fill="#c9d1d9" ${O}/><path d="M27 8 L25 17" stroke="#f2f5f7" stroke-width="1.4"/>`,
  hammer: `<path d="M9 28 L19 12" stroke="#8a5a34" stroke-width="3.2" stroke-linecap="round"/><rect x="12" y="4" width="14" height="7" rx="1.5" transform="rotate(32 19 8)" fill="#9aa3ad" ${O}/>`,
  shovel: `<path d="M23 4 L13 20" stroke="#8a5a34" stroke-width="3.2" stroke-linecap="round"/><path d="M20 4 h7" stroke="#8a5a34" stroke-width="3" stroke-linecap="round"/><path d="M9 17 L18 22 L14 29 C 10 29, 6 26, 7 22 Z" fill="#9aa3ad" ${O}/>`,
  door: `<rect x="8" y="3" width="16" height="26" rx="2" fill="#9c6d45" ${O}/><path d="M16 4 V28 M8.8 11 H23.2 M8.8 21 H23.2" stroke="#6b4a33" stroke-width="1.2"/><circle cx="21" cy="16" r="1.7" fill="#3a393d"/>`,
  crate: `<rect x="5" y="11" width="22" height="15" rx="1.5" fill="#9c6d45" ${O}/><path d="M5.8 16 H26.2 M5.8 21 H26.2" stroke="#6b4a33" stroke-width="1.2"/><path d="M4 8 L28 8 L27 12 L5 12Z" fill="#6d7178" stroke="#22262b" stroke-width="1.3"/>`,
  pot: `<path d="M7 13 h18 v5 a9 8 0 0 1 -18 0z" fill="#3a393d" stroke="#111" stroke-width="1.6"/><path d="M5 13 h22" stroke="#111" stroke-width="2.6" stroke-linecap="round"/><path d="M12 9 c0-2 2-2 2-5 M19 9 c0-2 2-2 2-5" stroke="#bcd3ef" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  meat: `<ellipse cx="15" cy="20" rx="9" ry="5.5" fill="#e6ddcf" ${O}/><circle cx="23" cy="17" r="4" fill="#e6ddcf" ${O}/><path d="M22 14 L17 5 L20 5 L24 13 M24 13 L22 4 L25 4 L26 13" fill="#e6ddcf" ${O}/><circle cx="24.5" cy="16.5" r="0.9" fill="#241a14"/><circle cx="6" cy="19" r="2.2" fill="#fff" ${O}/>`,
  cans: `<rect x="9" y="7" width="14" height="19" rx="2" fill="#a8b0b8" ${O}/><rect x="9" y="12" width="14" height="8" fill="#c0503a" stroke="#241a14" stroke-width="1.2"/><ellipse cx="16" cy="7.5" rx="7" ry="1.8" fill="#c9d1d9" stroke="#241a14" stroke-width="1.2"/>`,
  // (an empty tin, its lid cut open and bent back: made into scrap at the workbench; a deer hide; the jacket Ana sews from
  // it: 2026-12-20)
  empty: `<rect x="9" y="9" width="14" height="18" rx="2" fill="#a8b0b8" ${O}/><path d="M9.8 13 H22.2" stroke="#7d868f" stroke-width="1.1"/><ellipse cx="16" cy="9.5" rx="7" ry="1.8" fill="#4a5058" stroke="#241a14" stroke-width="1.2"/><path d="M10 9 L7 3.5 L15 5.5 Z" fill="#c9d1d9" stroke="#241a14" stroke-width="1.2" stroke-linejoin="round"/>`,
  hide: `<path d="M8 6 C12 8 20 8 24 6 C25 10 28 11 28 14 C26 16 26 20 27 24 C23 25 21 27 20 29 C17 27 15 27 12 29 C11 27 9 25 5 24 C6 20 6 16 4 14 C4 11 7 10 8 6 Z" fill="#a8774c" ${O}/><path d="M11 12 C14 14 18 14 21 12 M10 19 C14 21 18 21 22 19" fill="none" stroke="#7e5434" stroke-width="1.2" stroke-linecap="round"/><circle cx="13" cy="16" r="1" fill="#e8d2b0"/><circle cx="19" cy="17" r="1" fill="#e8d2b0"/>`,
  jacket: `<path d="M11 5 L16 8 L21 5 L27 9 L29 18 L25 19 L24 14 L24 28 L8 28 L8 14 L7 19 L3 18 L5 9 Z" fill="#8a5f3c" ${O}/><path d="M11 5 L16 12 L21 5" fill="#f1e6d2" stroke="#241a14" stroke-width="1.3" stroke-linejoin="round"/><path d="M16 12 V28" stroke="#5c3d26" stroke-width="1.3"/><circle cx="18" cy="17" r="1" fill="#3a2a1a"/><circle cx="18" cy="22" r="1" fill="#3a2a1a"/>`,
  // (the hunting knife, the lockpick, the road sign: 2026-12-22)
  knife: `<path d="M6 26 L13 19" stroke="#241a14" stroke-width="5.4" stroke-linecap="round"/><path d="M6 26 L13 19" stroke="#8a5a34" stroke-width="3.4" stroke-linecap="round"/><path d="M12 20 L14.5 17.5 L16 19 L13.5 21.5 Z" fill="#3a393d" stroke="#241a14" stroke-width="1"/><path d="M15 18 L27 5 C 28 9, 25 15, 16.5 19.5 Z" fill="#c9d1d9" ${O}/><path d="M16.5 17 L26 7" stroke="#f2f5f7" stroke-width="1"/>`,
  lockpick: `<circle cx="10" cy="11" r="5.5" fill="none" stroke="#241a14" stroke-width="4"/><circle cx="10" cy="11" r="5.5" fill="none" stroke="#9aa3ad" stroke-width="2.2"/><path d="M14 15 L25 26 M21 22 L24 19 M23.5 24.5 L26 22" stroke="#241a14" stroke-width="4" stroke-linecap="round"/><path d="M14 15 L25 26 M21 22 L24 19 M23.5 24.5 L26 22" stroke="#9aa3ad" stroke-width="2.2" stroke-linecap="round"/>`,
  sign: `<path d="M15 30 V6" stroke="#241a14" stroke-width="4.4" stroke-linecap="round"/><path d="M15 30 V6" stroke="#8a5a34" stroke-width="2.6" stroke-linecap="round"/><path d="M4 8 H24 L28 12 L24 16 H4 Z" fill="#c79a62" ${O}/><path d="M26 18 H8 L4 22 L8 26 H26 Z" fill="#b58658" ${O}/><path d="M8 12 H20 M10 22 H22" stroke="#6a4630" stroke-width="1.2"/><path d="M3 8 H25" stroke="#eef3fa" stroke-width="2" stroke-linecap="round"/>`,
  stew: `<path d="M12 9 c0-2 2-2 2-4.5 M17 9 c0-2 2-2 2-4.5" stroke="#bcd3ef" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M4 14 h24 a12 10 0 0 1 -24 0z" fill="#b58658" ${O}/><ellipse cx="16" cy="14" rx="12" ry="2.6" fill="#7a4426" stroke="#241a14" stroke-width="1.3"/><circle cx="12" cy="13.6" r="1.4" fill="#d9822b"/><circle cx="19" cy="14.2" r="1.5" fill="#e8d39a"/>`,
  house: `<path d="M5 15 L16 6 L27 15" fill="none" stroke="#241a14" stroke-width="2.2" stroke-linejoin="round"/><rect x="8" y="14" width="16" height="12" fill="#9c6d45" ${O}/><rect x="14" y="18" width="5" height="8" fill="#6a4630" stroke="#241a14" stroke-width="1.2"/><path d="M10 11 L16 6 L22 11" fill="#eef3fa" stroke="#241a14" stroke-width="1.2"/>`,
  split: `<rect x="7" y="18" width="18" height="9" rx="2" fill="#7a5236" ${O}/><ellipse cx="16" cy="18" rx="9" ry="2.6" fill="#c79a62" stroke="#241a14" stroke-width="1.3"/><path d="M11 18 L13 8 M21 18 L19 8" stroke="#c79a62" stroke-width="3.2" stroke-linecap="round"/><path d="M16 17 L16 5" stroke="#6a4630" stroke-width="2.4" stroke-linecap="round"/><path d="M12.5 5 h7 l-1 4 h-5z" fill="#9aa3ad" stroke="#22262b" stroke-width="1.2"/>`,
  melt: `<path d="M7 13 h18 v5 a9 8 0 0 1 -18 0z" fill="#3a393d" stroke="#111" stroke-width="1.6"/><path d="M5 13 h22" stroke="#111" stroke-width="2.6" stroke-linecap="round"/><path d="M9 12 c1-4 4-5 7-5 s6 1 7 5z" fill="#eef3fa" stroke="#241a14" stroke-width="1.2"/>`,
  cook: `<path d="M7 13 h18 v5 a9 8 0 0 1 -18 0z" fill="#3a393d" stroke="#111" stroke-width="1.6"/><path d="M5 13 h22" stroke="#111" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="20" cy="9" rx="5" ry="3" fill="#e6ddcf" stroke="#241a14" stroke-width="1.2"/><path d="M17 8 l-3 -5 M19 7 l-1 -5" stroke="#e6ddcf" stroke-width="1.6" stroke-linecap="round"/><path d="M11 10 c0-2 2-2 2-4.5" stroke="#bcd3ef" stroke-width="1.5" fill="none" stroke-linecap="round"/>`,
  snare: `<path d="M9 27 L11 6" stroke="#6a4630" stroke-width="3" stroke-linecap="round"/><circle cx="19" cy="20" r="6" fill="none" stroke="#3a393d" stroke-width="2"/><path d="M11 9 C16 10 18 12 19 14" stroke="#3a393d" stroke-width="1.6" fill="none"/>`,
  // a ball of wool with two needles, for knitting
  knit: `<path d="M8 4 L22 26 M24 4 L10 26" stroke="#8a5a34" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="20" r="8" fill="#b7506e" ${O}/><path d="M10 17 q6 -3 12 0 M9 21 q7 -3 14 0 M11 25 q5 -2 10 0" fill="none" stroke="#e58aa3" stroke-width="1.2"/>`,
  // a pillow and a z, for lying down in a bed
  sleep: `<rect x="3" y="17" width="26" height="9" rx="3" fill="#f6f0e2" ${O}/><path d="M5 17 h22 v3 H5z" fill="#d9c7a8"/><path d="M17 4 h7 l-7 8 h7" fill="none" stroke="#3a4a8a" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`,
  // the shotgun, the shells and gunpowder (2026-12-05, the wolf gate)
  // (a hunting rifle: the shotgun's place, 2026-12-08, Oleg)
  gun: `<path d="M2 24 L11 18.5 L13.5 21.5 L5.5 27.5 Z" fill="#8a5a34" ${O}/><path d="M11 18.5 L22.5 11 L24 13.4 L13.5 21.5 Z" fill="#a06a3c" ${O}/><path d="M22 12 L30.5 6.3" stroke="#241a14" stroke-width="3.4" stroke-linecap="round"/><path d="M22 12 L30.5 6.3" stroke="#7d868f" stroke-width="1.8" stroke-linecap="round"/><path d="M12.5 15.2 L19.5 10.6" stroke="#241a14" stroke-width="3.8" stroke-linecap="round"/><path d="M12.5 15.2 L19.5 10.6" stroke="#3a393d" stroke-width="2.2" stroke-linecap="round"/><path d="M13 22 q1.5 3 4 1.2" fill="none" stroke="#241a14" stroke-width="1.4"/>`,
  rifle: `<path d="M2 24 L11 18.5 L13.5 21.5 L5.5 27.5 Z" fill="#8a5a34" ${O}/><path d="M11 18.5 L22.5 11 L24 13.4 L13.5 21.5 Z" fill="#a06a3c" ${O}/><path d="M22 12 L30.5 6.3" stroke="#241a14" stroke-width="3.4" stroke-linecap="round"/><path d="M22 12 L30.5 6.3" stroke="#7d868f" stroke-width="1.8" stroke-linecap="round"/><path d="M12.5 15.2 L19.5 10.6" stroke="#241a14" stroke-width="3.8" stroke-linecap="round"/><path d="M12.5 15.2 L19.5 10.6" stroke="#3a393d" stroke-width="2.2" stroke-linecap="round"/><path d="M13 22 q1.5 3 4 1.2" fill="none" stroke="#241a14" stroke-width="1.4"/>`,
  // (bullets, two brass cartridges: the shells' place, 2026-12-08)
  shells: `<rect x="8" y="13" width="6" height="14" rx="1" fill="#d9b04a" ${O}/><path d="M8 13 q3 -9 6 0 z" fill="#b87333" ${O}/><rect x="18" y="13" width="6" height="14" rx="1" fill="#d9b04a" ${O}/><path d="M18 13 q3 -9 6 0 z" fill="#b87333" ${O}/><path d="M8 24 h6 M18 24 h6" stroke="#8a6a20" stroke-width="1.2"/>`,
  bullets: `<rect x="8" y="13" width="6" height="14" rx="1" fill="#d9b04a" ${O}/><path d="M8 13 q3 -9 6 0 z" fill="#b87333" ${O}/><rect x="18" y="13" width="6" height="14" rx="1" fill="#d9b04a" ${O}/><path d="M18 13 q3 -9 6 0 z" fill="#b87333" ${O}/><path d="M8 24 h6 M18 24 h6" stroke="#8a6a20" stroke-width="1.2"/>`,
  powder: `<path d="M8 13 C8 9 24 9 24 13 L26 25 C26 28 6 28 6 25 Z" fill="#2b2a2e" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/><path d="M11 12 C13 10 19 10 21 12" fill="none" stroke="#8a5a34" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="20" r="1.1" fill="#6d7178"/><circle cx="17" cy="23" r="1" fill="#6d7178"/><circle cx="20" cy="18" r="0.9" fill="#6d7178"/>`,
  // the wind: three gusts, for the draught that makes the fire burn faster (2026-12-07)
  wind: `<path d="M3 11 h15 a4 4 0 1 0 -4 -4" fill="none" stroke="#241a14" stroke-width="4" stroke-linecap="round"/><path d="M3 11 h15 a4 4 0 1 0 -4 -4" fill="none" stroke="#dff0ff" stroke-width="2" stroke-linecap="round"/><path d="M3 18 h22 a4 4 0 1 1 -4 4" fill="none" stroke="#241a14" stroke-width="4" stroke-linecap="round"/><path d="M3 18 h22 a4 4 0 1 1 -4 4" fill="none" stroke="#dff0ff" stroke-width="2" stroke-linecap="round"/><path d="M6 25 h7" fill="none" stroke="#241a14" stroke-width="4" stroke-linecap="round"/><path d="M6 25 h7" fill="none" stroke="#dff0ff" stroke-width="2" stroke-linecap="round"/>`,
  // the diary: a leather book with a label and a clasp (2026-12-07, the story and its quests)
  book: `<rect x="6" y="4" width="20" height="24" rx="2" fill="#8a3b2a" ${O}/><path d="M9.5 4.8 V27.2" stroke="#5a2418" stroke-width="1.6"/><rect x="12.5" y="9" width="10" height="6" rx="1" fill="#f1e2c4" stroke="#241a14" stroke-width="1.2"/><path d="M14.5 11.4 h6 M14.5 13 h4" stroke="#8a6a4a" stroke-width="0.9"/><path d="M25.5 14 h3.5 v6 h-3.5" fill="#d9b04a" stroke="#241a14" stroke-width="1.3" stroke-linejoin="round"/>`,
  build: `<path d="M6 26 L18 14" stroke="#8a5a34" stroke-width="3" stroke-linecap="round"/><rect x="14" y="5" width="12" height="6" rx="1.5" transform="rotate(45 20 8)" fill="#9aa3ad" ${O}/><path d="M18 26 L26 18" stroke="#d2a874" stroke-width="5" stroke-linecap="round"/><path d="M19 23 l1 2 M21 21 l1 2 M23 19 l1 2" stroke="#241a14" stroke-width="1"/>`,
};
// what a picture is made at, for a thing's action
// (melting snow, cooking a hare and serving the stew each have their own picture: cook and serve shared the bowl, and a
// tap's effect couldn't be told: player test 2026-12-05d)
export const VERB = { light: 'fire', feed: 'fire', pot: 'melt', board: 'hammer', build: 'build', split: 'split', chop: 'axe', scoop: 'shovel', clear: 'shovel', shut: 'door', out: 'door', in: 'door', open: 'crate', set: 'snare', check: 'meat', cook: 'cook', serve: 'stew', drink: 'water', sleep: 'sleep', fetch: 'snow', knit: 'knit', opendoor: 'door',
  // (the wolf gate: shooting, taking the meat of what's shot, searching the cabin, the workbench's menu and what it makes)
  shoot: 'gun', take: 'meat', skin: 'knife', travel: 'sign', lockpick: 'lockpick', knife: 'knife', search: 'crate', craft: 'build', gun: 'gun', shells: 'shells', rifle: 'hammer', home: 'house', repair: 'hammer' };

// the sky, for the time of day and the weather in one picture, and the day's number on a calendar page (2026-12-07, Oleg:
// "suggest better icons also i dont like "Day:" and "Weather:" texts - if icons are good players would be able to
// understand")
const RAYS = (cx, cy, r0, r1, from = 0, to = 360, n = 8) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = ((from + ((to - from) * (i + 0.5)) / n) * Math.PI) / 180;
    d += `M${(cx + Math.cos(a) * r0).toFixed(1)} ${(cy + Math.sin(a) * r0).toFixed(1)} L${(cx + Math.cos(a) * r1).toFixed(1)} ${(cy + Math.sin(a) * r1).toFixed(1)} `;
  }
  return `<path d="${d}" stroke="#5a3a08" stroke-width="3.6" stroke-linecap="round"/><path d="${d}" stroke="#ffc83a" stroke-width="1.8" stroke-linecap="round"/>`;
};
const SUN = (cx, cy, r) => `${RAYS(cx, cy, r + 3, r + 6.5)}<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffc83a" stroke="#5a3a08" stroke-width="1.6"/><circle cx="${cx - r * 0.35}" cy="${cy - r * 0.35}" r="${r * 0.3}" fill="#ffe9a0"/>`;
const MOON = (dx = 0, dy = 0, k = 1) => `<g transform="translate(${dx} ${dy}) scale(${k})"><path d="M19 4.5 A11.5 11.5 0 1 0 27.5 22 A9 9 0 0 1 19 4.5 Z" fill="#f4e7a8" stroke="#3a3420" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="20" r="1.4" fill="#e2d38c"/><circle cx="15" cy="12" r="1" fill="#e2d38c"/></g>`;
const STAR = (x, y, r) => `<path d="M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z" fill="#fff4c2" stroke="#3a3420" stroke-width="0.9" stroke-linejoin="round"/>`;
const CLOUD = (fill = '#e8edf3', line = '#2a3a55') => `<path d="M9 27 h15.5 a5.2 5.2 0 0 0 0.6 -10.4 a7 7 0 0 0 -13.4 -1.2 a5.6 5.6 0 0 0 -2.7 11.6 z" fill="${fill}" stroke="${line}" stroke-width="1.6" stroke-linejoin="round"/>`;
const HALF_SUN = (fill, glow) => `${RAYS(16, 22, 9.5, 13, 195, 345, 5)}<path d="M8 22 a8 8 0 0 1 16 0 z" fill="${fill}" stroke="#5a3a08" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 22.5 h26" stroke="#241a14" stroke-width="2" stroke-linecap="round"/><path d="M7 26.5 h18 M10 29.5 h12" stroke="${glow}" stroke-width="1.6" stroke-linecap="round"/>`;
const FLAKE = (x, y, r) => `<path d="M${x} ${y - r} V${y + r} M${x - r * 0.87} ${y - r / 2} L${x + r * 0.87} ${y + r / 2} M${x - r * 0.87} ${y + r / 2} L${x + r * 0.87} ${y - r / 2}" stroke="#2a3a55" stroke-width="2.8" stroke-linecap="round"/><path d="M${x} ${y - r} V${y + r} M${x - r * 0.87} ${y - r / 2} L${x + r * 0.87} ${y + r / 2} M${x - r * 0.87} ${y + r / 2} L${x + r * 0.87} ${y - r / 2}" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>`;
const SKY = {
  sun: SUN(16, 16, 7.5),
  sunCloud: `<g transform="translate(-4 -5)">${SUN(16, 16, 6.5)}</g>${CLOUD()}`,
  moon: `${MOON()}${STAR(26, 7, 3)}${STAR(28, 15, 1.8)}`,
  moonCloud: `${MOON(-4, -4, 0.85)}${STAR(27, 6, 2.4)}${CLOUD('#c9d2de', '#1e2a40')}`,
  dawn: HALF_SUN('#ffd76a', '#f3a95e'),
  dusk: HALF_SUN('#ff8a4a', '#c8534a'),
  storm: `<path d="M7 17 h17 a5 5 0 0 0 0.5 -10 a7 7 0 0 0 -13 -1.2 a5.5 5.5 0 0 0 -4.5 11.2 z" fill="#7d8796" stroke="#1e2633" stroke-width="1.6" stroke-linejoin="round"/>${FLAKE(10, 23, 3)}${FLAKE(20, 26, 3)}<path d="M23 20.5 h6 M25 24.5 h5 M2 27 h5" stroke="#9fb0c4" stroke-width="1.6" stroke-linecap="round"/>`,
};
export const SKY_NAME = { sun: 'Sunny', sunCloud: 'Cloudy', moon: 'Clear night', moonCloud: 'Cloudy night', dawn: 'Dawn', dusk: 'Dusk', storm: 'Snowstorm' };
export const skyPic = (kind, size = 34) => (SKY[kind] ? svg(SKY[kind], size) : '');
// the day's number on a tear-off calendar page
export const calendarPic = (n, size = 30) => {
  const fs = n < 10 ? 15 : n < 100 ? 13 : 10;
  return svg(`<rect x="4" y="6" width="24" height="23" rx="3" fill="#fff8e6" stroke="#241a14" stroke-width="1.6"/><path d="M4 13 V9 a3 3 0 0 1 3 -3 h18 a3 3 0 0 1 3 3 v4 z" fill="#c0503a" stroke="#241a14" stroke-width="1.6" stroke-linejoin="round"/><rect x="9.5" y="3" width="2.6" height="6" rx="1.2" fill="#3a393d"/><rect x="19.9" y="3" width="2.6" height="6" rx="1.2" fill="#3a393d"/><text x="16" y="${n < 100 ? 25.5 : 24.5}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="${fs}" fill="#241a14">${n}</text>`, size);
};

export const pic = (name, size = 22) => (BODY[name] ? svg(BODY[name], size) : '');
// the same picture as a mouse cursor (TWoM: the cursor turns into the action over a thing you can use)
export const cursor = (name) => (BODY[name] ? `url("data:image/svg+xml,${encodeURIComponent(svg(`<circle cx="16" cy="16" r="15" fill="#fff8e6" stroke="#241a14" stroke-width="1.4"/><g transform="translate(5 5) scale(0.69)">${BODY[name]}</g>`, 32))}") 16 16, pointer` : '');

// the workbench, larger, for its build card
// the household's hunger, as a bowl (2026-12-05, food): 0 well fed (full, a heart over it), 1 fed (half full), 2 hungry
// (empty), 3 very hungry (empty, a red rim)
export const hungerPic = (level, size = 26) => {
  const fill = level === 0 ? 11 : level === 1 ? 15 : 99;
  const stew = fill < 99 ? `<path d="M5.5 ${fill} h21 a11 ${21 - fill} 0 0 1 -21 0z" fill="#7a4426"/>` : '';
  const heart = level === 0 ? '<path d="M16 8 c-2-3 -6-1 -4 2 l4 3 l4 -3 c2-3 -2-5 -4-2z" fill="#e0566b" stroke="#241a14" stroke-width="1"/>' : '';
  const rim = level === 3 ? '#d23a2a' : '#241a14';
  return svg(`${heart}<path d="M4 14 h24 a12 10 0 0 1 -24 0z" fill="#b58658" stroke="${rim}" stroke-width="${level === 3 ? 2.4 : 1.6}" stroke-linejoin="round"/>${stew}<path d="M4 14 h24" stroke="${rim}" stroke-width="${level === 3 ? 2.4 : 1.6}"/>`, size);
};
// the furniture on the build spots' cards (2026-12-05)
const S2 = 'stroke="#241a14" stroke-width="2" stroke-linejoin="round"';
export const bedPic = (size = 64) => svg(`<rect x="10" y="40" width="4" height="12" fill="#845a37" ${S2}/><rect x="50" y="40" width="4" height="12" fill="#845a37" ${S2}/><rect x="9" y="34" width="46" height="7" fill="#845a37" ${S2}/><rect x="11" y="27" width="42" height="8" rx="2" fill="#f2e2b0" ${S2}/><rect x="27" y="25" width="26" height="10" rx="2" fill="#a5473b" ${S2}/><rect x="14" y="21" width="12" height="7" rx="3" fill="#f6f0e2" ${S2}/><rect x="5" y="16" width="6" height="36" rx="1.5" fill="#b58658" ${S2}/><rect x="53" y="28" width="6" height="24" rx="1.5" fill="#b58658" ${S2}/>`, size, 64);
export const shelfPic = (size = 64) => svg(`<rect x="12" y="8" width="5" height="50" fill="#845a37" ${S2}/><rect x="47" y="8" width="5" height="50" fill="#845a37" ${S2}/><rect x="9" y="20" width="46" height="4" fill="#9c6d45" ${S2}/><rect x="9" y="36" width="46" height="4" fill="#9c6d45" ${S2}/><rect x="9" y="52" width="46" height="4" fill="#9c6d45" ${S2}/><rect x="20" y="10" width="7" height="10" rx="2" fill="#9a78a8" ${S2}/><rect x="30" y="12" width="6" height="8" rx="2" fill="#9a78a8" ${S2}/><ellipse cx="38" cy="30" rx="8" ry="6" fill="#f2e2b0" ${S2}/><path d="M20 52 v-9 a5 4 0 0 1 10 0 v9z" fill="#a8a39c" ${S2}/>`, size, 64);
export const chairPic = (size = 64) => svg(`<rect x="19" y="12" width="4" height="44" fill="#845a37" ${S2}/><rect x="39" y="12" width="4" height="44" fill="#845a37" ${S2}/><rect x="18" y="14" width="26" height="9" rx="1.5" fill="#b58658" ${S2}/><rect x="15" y="34" width="32" height="6" rx="1.5" fill="#b58658" ${S2}/><rect x="17" y="30" width="28" height="5" rx="2" fill="#8a6aa0" ${S2}/><rect x="16" y="40" width="4" height="16" fill="#845a37" ${S2}/><rect x="42" y="40" width="4" height="16" fill="#845a37" ${S2}/>`, size, 64);
// Ana's rocking chair: the chair on curved runners
export const rockerPic = (size = 64) => svg(`<path d="M8 54 Q32 62 56 50" fill="none" stroke="#d2a874" stroke-width="3.5" stroke-linecap="round"/><path d="M8 54 Q32 62 56 50" fill="none" stroke="#241a14" stroke-width="1.2"/><rect x="17" y="10" width="4" height="40" fill="#845a37" ${S2}/><rect x="41" y="10" width="4" height="40" fill="#845a37" ${S2}/><rect x="16" y="12" width="30" height="12" rx="2" fill="#b58658" ${S2}/><rect x="13" y="33" width="36" height="6" rx="1.5" fill="#b58658" ${S2}/><rect x="15" y="29" width="32" height="5" rx="2" fill="#8a6aa0" ${S2}/><rect x="15" y="39" width="4" height="13" fill="#845a37" ${S2}/><rect x="43" y="39" width="4" height="13" fill="#845a37" ${S2}/>`, size, 64);
export const workbenchPic = (size = 64) => svg(`<rect x="6" y="20" width="52" height="8" rx="1.5" fill="#b58658" stroke="#241a14" stroke-width="2"/><rect x="10" y="28" width="5" height="24" fill="#9c6d45" stroke="#241a14" stroke-width="2"/><rect x="49" y="28" width="5" height="24" fill="#9c6d45" stroke="#241a14" stroke-width="2"/><rect x="12" y="42" width="40" height="4" fill="#845a37" stroke="#241a14" stroke-width="1.6"/><rect x="8" y="13" width="10" height="7" fill="#3a393d" stroke="#111" stroke-width="1.6"/><path d="M28 18 l15 -3 l1 3.5 l-15 3z" fill="#c9d1d9" stroke="#22262b" stroke-width="1.3"/><rect x="43" y="13.5" width="6" height="4" rx="1" fill="#6a4630" stroke="#241a14" stroke-width="1.2"/>`, size, 64);
