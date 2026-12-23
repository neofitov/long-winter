// Where this copy of the game is published, and the settings that follow from it (src/channels.js). The build tool stamps
// the place into src/version.js; a copy run from the repo is 'dev' and takes the place it looks to be on (or, on this
// computer, ?channel=poki and so on, to try one).
import { CHANNEL } from '../version.js';
import { CHANNELS } from '../channels.js';

// (a page with no host, an iframe's srcdoc or a file, counts as local too: QA 2026-12-05, a test frame sent one event)
// (and every private network's address, not only 192.168: QA STATS 2026-12-22)
export const LOCAL = !location.hostname || /^(localhost|127\.0\.0\.1|\[::1\]|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname) || /[?&]playtest\b/.test(location.search);

const guess = () => {
  const asked = LOCAL && new URLSearchParams(location.search).get('channel');
  if (asked && Object.hasOwn(CHANNELS, asked)) return asked;
  return /crazygames/i.test(location.hostname) ? 'crazygames' : /github\.io$/i.test(location.hostname) ? 'site' : '';
};
const name = Object.hasOwn(CHANNELS, CHANNEL) ? CHANNEL : guess();
export const channel = { name, ...(CHANNELS[name] || { code: 'other', stats: true, blood: true }) };

// (where the player came from, when the link says so: ?from=reddit-a, for telling two ads' players apart; 2026-12-23)
export const from = (/[?&]from=([a-z0-9-]{1,20})(?:&|$)/.exec(location.search) || [])[1] || '';

// the player's own choice of blood, in the diary's Help; the place's till they choose, or the link's: ?blood=0, for a pitch
// to a portal that takes none (2026-12-23)
const KEY = 'lw.blood';
let blood = /[?&]blood=0(?:&|$)/.test(location.search) ? false : channel.blood;
try { const v = localStorage.getItem(KEY); if (v !== null) blood = v === '1'; } catch { /* storage blocked: the place's */ }
export const bloodOn = () => blood;
export function setBlood(on) {
  blood = on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* storage blocked: for this visit only */ }
}
