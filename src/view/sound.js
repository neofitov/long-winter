// The Long Winter's sounds (2026-12-02): Kenney's CC0 wood, snow and cloth sounds (assets/sfx, mp3 so iPhones play
// them) through Web Audio, each play a little off in pitch and volume so no two sound alike, and the winter made in code:
// the wind (loud outside, muffled in the lodge, let in by an open window or door), the fire's crackle and low roar
// growing with the fire, and birds at dawn. The game's moments (src/main.js, from the rules' events)
// and the people's beats (src/view/scene.js: footfalls, axe and shovel hits, timed to their motions) call in here.
// Nothing plays before the first touch (browsers' rule) and nothing here ever throws.
// Oleg's ears: no creaks or door squeaks, no metal pot clang, no scraping loops (memory: no-creak-sounds).
// Adapted from Before Dark's src/three/sound.js (its iPhone fixes, the switch, the ?soundlog for QA's sound role).

export const FILES = {
  snow: ['snow1', 'snow2', 'snow3', 'snow4', 'snow5'], wood: ['wood1', 'wood2', 'wood3', 'wood4', 'wood5'],
  chop: ['chop1'], heavy: ['heavy1', 'heavy2', 'heavy3'], drop: ['drop1', 'drop2', 'drop3'], knock: ['knock1', 'knock2', 'knock3'],
  plank: ['plank1', 'plank2'], soft: ['soft1', 'soft2'], cloth: ['cloth1', 'cloth2'],
  // the wolf's own voice (2026-12-07, Oleg's picks of ElevenLabs Sound Effects takes, made on his account: a long howl in a
  // snowy valley, a deep growl crouched by a cabin door, a warning snarl, a low pained yelp; licensed for the published game
  // only once his plan is a paid one)
  wolfHowl: ['wolf-howl'], wolfGrowl: ['wolf-growl'], wolfWarn: ['wolf-warn'], wolfYelp: ['wolf-yelp'],
  // the deer shot: ElevenLabs Sound Effects "A wounded red deer gives one short, hoarse, bleating cry of pain, then
  // collapses and falls heavily onto deep soft snow...", remade on the paid plan 2026-12-22 (take #4, the closest to Oleg's
  // first pick): two cries, then the body hitting the snow at 2.7 s into the take (DEER_THUD: scene.js times the fall to it)
  deerCry: ['deer-cry'],
  // the rifle shot: rifleBuffer below, rendered once to a file by tools/rifle-sound.mjs and decoded off the main thread
  // like the rest; made in the page it froze the game for a quarter of a second (2026-12-22, QA ROBUST-1)
  rifle: ['rifle-shot'],
};
const file = (n) => new URL(`../../assets/sfx/${n}.mp3`, import.meta.url);
const buf = {};

let ac = null, master = null, out = null, amb = null, muted = false;
let windOut = null, windIn = null, whistle = null, roar = null, nextCrackle = 0, nextGust = 0;
const state = { inside: true, fire: 0, night: 0, open: 0, storm: 0 };
const keep = (() => {
  try {
    return /[?&]playtest\b/.test(location.search) ? sessionStorage : localStorage;
  } catch {
    return null;
  }
})();
try {
  muted = keep.getItem('lw.sound') === '0';
} catch {}
export const soundOn = () => !muted;

// ?playtest and ?silent never make a sound (index.html takes the audio away there too); ?audible plays all the same
const silent = /[?&](playtest|silent)\b/.test(location.search) && !/[?&]audible\b/.test(location.search);

export function setSound(on) {
  muted = !on;
  try {
    keep.setItem('lw.sound', on ? '1' : '0');
  } catch {}
  if (out) out.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.05);
}

// iPhones lose a page's sound after the browser was in the background (Before Dark, 2026-11-09): the context is stopped and
// started again (kick) when it comes back, at the next touch, and made anew when it won't run
let stale = false, broken = false, made = 0, kicks = 0;
export function wake() {
  if (silent) return;
  try {
    if (!ac) return makeContext();
    if (broken || ac.state === 'closed') return restart();
    if (stale || ac.state !== 'running') {
      stale = false;
      kick();
    }
  } catch {}
}
function makeContext() {
  try {
    const c = (ac = new (window.AudioContext || window.webkitAudioContext)()), gen = ++made;
    master = c.createGain();
    master.gain.value = 0.9;
    master.connect(c.destination);
    out = c.createGain();
    out.gain.value = muted ? 0 : 1;
    out.connect(master);
    amb = c.createGain();
    amb.gain.value = 1;
    amb.connect(out);
    for (const list of Object.values(FILES)) {
      for (const n of list) {
        fetch(file(n)).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((d) => gen === made && (buf[n] = d)).catch(() => {});
      }
    }
    makeLoops();
    setTimeout(() => ac === c && kick(), 300);
  } catch {
    ac = null;
  }
}
function restart() {
  const old = ac;
  ac = master = out = amb = windOut = windIn = whistle = roar = null;
  for (const n of Object.keys(buf)) delete buf[n];
  nextCrackle = nextGust = 0;
  stale = broken = false;
  try {
    old.close().catch(() => {});
  } catch {}
  makeContext();
}
function kick() {
  const c = ac, k = ++kicks;
  if (!c) return;
  const go = () => c.resume();
  c.suspend().then(go, go).catch(() => {});
  const t0 = c.currentTime;
  setTimeout(() => {
    if (ac === c && k === kicks && !document.hidden && (c.state !== 'running' || c.currentTime < t0 + 0.2)) broken = true;
  }, 900);
}
function hide() {
  stale = true;
  kicks++;
  if (ac) ac.suspend().catch(() => {});
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hide();
  else if (ac) kick();
});
addEventListener('pagehide', hide);
addEventListener('pageshow', (e) => e.persisted && ((stale = true), ac && kick()));

// one of the named sound's variants; vol 0..1, rate around 1, both jittered; from: seconds into it to start at, cut: seconds
// of it to play, then a short fade (both of the sound's own time); false if it isn't loaded (yet)
export function play(name, vol = 0.6, rate = 1, delay = 0, from = 0, cut = 0, fadeOut = 0) {
  if (!ac || muted) return;
  const list = FILES[name], n = list && list[Math.floor(Math.random() * list.length)], b = n && buf[n];
  if (!b) return false;
  try {
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = b;
    // (a take timed to what's seen plays at its own speed: the deer's fall, 2026-12-22)
    const r = (s.playbackRate.value = STEADY.has(name) ? rate : rate * (0.92 + Math.random() * 0.16)), v = vol * (0.85 + Math.random() * 0.3);
    const len = Math.max(0.05, (cut || b.duration - from) / r), fade = fadeOut ? Math.min(fadeOut, len / 2) : cut ? Math.min(0.35, len / 3) : 0.012;
    const t = ac.currentTime + delay, end = t + len;
    g.gain.setValueAtTime(v, t);
    g.gain.setValueAtTime(v, Math.max(t, end - fade));
    g.gain.linearRampToValueAtTime(0, end);
    s.connect(g).connect(out);
    s.start(t, from, len * r + 0.02);
  } catch {}
}
// the wolf's voice: quieter the further it is from where the view is (setWolfDist, each frame), never a step higher than
// the take's own pitch (Oleg found the high ones puppy-like), and not one sound on top of another of the same kind; the
// made-in-code sound if the file isn't loaded (2026-12-07)
let wolfDist = 0;
const wolfBusy = {};
export const setWolfDist = (d) => { wolfDist = d; };
function wolf(kind, vol, opts = {}) {
  if (!ac || muted) return;
  const now = ac.currentTime;
  if ((wolfBusy[kind] || 0) > now) return;
  // (min: its howl is heard from afar, never fainter than that: 2026-12-07, Oleg, its howls keep the nights tense)
  const near = Math.max(opts.min || 0.15, Math.min(1, 1.1 - (wolfDist - 8) / 50));
  const r = play(kind, vol * near, opts.rate || 0.93, opts.delay || 0, opts.from || 0, opts.cut || 0, opts.fade || 0);
  if (r === false) return opts.fallback && opts.fallback(near);
  wolfBusy[kind] = now + (opts.hold || 1.5);
}

// (no tonal chimes or stings: Oleg, 2026-12-05, "super mario sounds like day completed that I don't like"; the game's
// moments sound like the winter itself: wood, cloth, snow, and birds at dawn)

// a few soft bird chirps, far off: dawn after a night held
export function birds(vol = 0.02, delay = 0) {
  if (!ac || muted) return;
  try {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let b = 0; b < n; b++) {
      const t = ac.currentTime + delay + b * (0.35 + Math.random() * 0.5), notes = 2 + Math.floor(Math.random() * 3), base = 2600 + Math.random() * 1200;
      for (let k = 0; k < notes; k++) {
        const t0 = t + k * (0.08 + Math.random() * 0.05), o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(base, t0);
        o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.35), t0 + 0.06);
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.08);
        o.connect(g).connect(amb);
        o.start(t0);
        o.stop(t0 + 0.1);
      }
    }
  } catch {}
}

function noiseBuffer(seconds, brown = 0.6) {
  const b = ac.createBuffer(1, Math.floor(ac.sampleRate * seconds), ac.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = last * brown + (Math.random() * 2 - 1) * (1 - brown);
    d[i] = last;
  }
  // (the loop's ends meet: faded in and out over 20 ms, so it doesn't click each time round)
  const f = Math.floor(ac.sampleRate * 0.02);
  for (let i = 0; i < f; i++) { d[i] *= i / f; d[d.length - 1 - i] *= i / f; }
  return b;
}
// a looped noise through a filter into the ambience, its gain set by tick()
function loop(type, freq, q, brown) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuffer(4, brown);
  s.loop = true;
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  g.gain.value = 0;
  s.connect(f).connect(g).connect(amb);
  s.start();
  return { g, f };
}
function makeLoops() {
  windOut = loop('bandpass', 520, 0.6, 0.85);
  windIn = loop('lowpass', 260, 0.7, 0.9);
  whistle = loop('bandpass', 1300, 9, 0.5);
  roar = loop('lowpass', 180, 0.8, 0.95);
}

// what the listener's world is like: inside or out, the fire's size 0..1, night 0..1, a window or door open (0..1)
export function setScene(inside, fire, night, open) {
  state.inside = inside;
  state.fire = fire;
  state.night = night;
  state.open = open;
}

// a snowstorm's strength, 0-1 (2026-12-06): the wind rises with it, gusts harder and oftener, and howls in the open
export function setStorm(k) {
  state.storm = k;
}
// each frame: the wind and the fire follow the scene; the wind gusts now and then; the fire crackles
export function tick() {
  if (!ac || ac.state !== 'running' || muted) return;
  const now = ac.currentTime, { inside, fire, night, open, storm } = state;
  if (now > nextGust) nextGust = now + (3 + Math.random() * 6) * (1 - 0.45 * storm);
  const gust = 1 + (0.6 + 0.7 * storm) * Math.max(0, Math.sin(((nextGust - now) / 9) * Math.PI));
  const wind = (0.05 + night * 0.04) * gust * (1 + 2.4 * storm);
  windOut.g.gain.setTargetAtTime(inside ? 0 : wind * 1.2, now, 0.4);
  windIn.g.gain.setTargetAtTime(inside ? wind * (0.35 + open * 0.8) : 0, now, 0.4);
  windOut.f.frequency.setTargetAtTime(420 + gust * 220 + storm * 260, now, 0.6);
  whistle.g.gain.setTargetAtTime(inside ? open * 0.012 * gust * (1 + storm) : 0.009 * storm * gust, now, 0.5);
  roar.g.gain.setTargetAtTime(fire * (inside ? 0.09 : 0.012), now, 0.3);
  if (fire > 0.02 && now > nextCrackle) {
    nextCrackle = now + 0.04 + Math.random() * (0.45 - fire * 0.3);
    crackle(now, fire * (inside ? 1 : 0.15));
  }
}
let crackleBuf = null;
function crackle(t, k) {
  if (!crackleBuf) crackleBuf = noiseBuffer(0.2, 0.3);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = crackleBuf;
  f.type = 'highpass';
  f.frequency.value = 1600 + Math.random() * 2600;
  g.gain.setValueAtTime(0.09 * k * Math.random(), t);
  g.gain.exponentialRampToValueAtTime(0.0003, t + 0.012 + Math.random() * 0.03);
  s.connect(f).connect(g).connect(amb);
  s.start(t, Math.random() * 0.15, 0.05);
}
// air: the fire catching (up) or dying (down)
export function whoosh(up = true, vol = 0.2, delay = 0) {
  if (!ac || muted) return;
  try {
    const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuffer(1.1, 0.7);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(up ? 300 : 1400, t);
    f.frequency.exponentialRampToValueAtTime(up ? 1600 : 250, t + 0.9);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + (up ? 0.35 : 0.05));
    g.gain.exponentialRampToValueAtTime(0.0005, t + 1.05);
    s.connect(f).connect(g).connect(out);
    s.start(t);
  } catch {}
}

// the rifle shot (2026-12-20, Oleg: "we need a better riffle sound, right now sounds like a bb gun"; it was three short
// bursts of filtered noise): made once into a buffer, sample by sample: the bullet's sharp crack (an instant edge, no fade
// in), the blast's roar falling from bright to dull, a deep thump under it, and the valley answering: a long rolling
// rumble and the shot coming back off the hills, quieter and duller each time, a little apart left and right
let rifleBuf = null;
export function rifleBuffer(ctx = ac) {
  if (rifleBuf && rifleBuf.sampleRate === ctx.sampleRate) return rifleBuf;
  const sr = ctx.sampleRate, n = Math.floor(sr * 3.6), rnd = () => Math.random() * 2 - 1;
  const crack = new Float32Array(n), body = new Float32Array(n), boom = new Float32Array(n), roll = [new Float32Array(n), new Float32Array(n)];
  const peak = (a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9);
  const norm = (a, k) => { const p = peak(a); for (let i = 0; i < a.length; i++) a[i] *= k / p; };
  const blastN = Math.floor(sr * 0.7);
  let hp = 0, prev = 0, lp1 = 0, lp2 = 0, ph = 0;
  for (let i = 0; i < blastN; i++) {
    const t = i / sr, wn = rnd();
    // (the crack: bright noise high-passed, gone in a few milliseconds, and the bullet's N-wave, 1.3 ms)
    hp = 0.75 * (hp + wn - prev);
    prev = wn;
    crack[i] = hp * Math.exp(-t / 0.006) + (t < 0.0013 ? 1.6 * (1 - (2 * t) / 0.0013) : 0);
    // (the roar: noise through a lowpass falling 8 kHz to 300 Hz, twice for a softer slope)
    const fc = 300 + 7700 * Math.exp(-t / 0.03), a = Math.exp((-2 * Math.PI * fc) / sr);
    lp1 = a * lp1 + (1 - a) * wn;
    lp2 = a * lp2 + (1 - a) * lp1;
    body[i] = lp2 * Math.exp(-t / 0.09) * (1 - Math.exp(-t / 0.0015));
    // (the thump: a deep pressure swell falling from 90 to 40 Hz, a quarter of a second)
    ph += (2 * Math.PI * (40 + 50 * Math.exp(-t / 0.045))) / sr;
    boom[i] = Math.sin(ph) * Math.exp(-t / 0.12) * (1 - Math.exp(-t / 0.003));
  }
  norm(crack, 0.75);
  norm(body, 1.0);
  norm(boom, 0.7);
  // (the blast as one, and a duller copy of it for the echoes)
  const blast = new Float32Array(n), dull = new Float32Array(n);
  let d1 = 0, d2 = 0;
  const da = Math.exp((-2 * Math.PI * 700) / sr);
  for (let i = 0; i < n; i++) {
    blast[i] = crack[i] + body[i] + boom[i];
    d1 = da * d1 + (1 - da) * (body[i] + boom[i] * 0.6);
    d2 = da * d2 + (1 - da) * d1;
    dull[i] = d2;
  }
  norm(dull, 1);
  // (the valley's rumble: dark noise rising fast and rolling away over two seconds and more, in waves)
  for (const ch of [0, 1]) {
    let r1 = 0, r2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, fc = 220 + 900 * Math.exp(-t / 0.35), a = Math.exp((-2 * Math.PI * fc) / sr);
      r1 = a * r1 + (1 - a) * rnd();
      r2 = a * r2 + (1 - a) * r1;
      const wave = 0.7 + 0.3 * Math.sin(t * (ch ? 7.3 : 8.1) + ch) * Math.sin(t * 2.1 + 0.5);
      roll[ch][i] = r2 * (1 - Math.exp(-t / 0.05)) * Math.exp(-t / 0.85) * wave;
    }
    norm(roll[ch], 0.42);
  }
  // (the hills answering: [left, right] delays in seconds, and how loud)
  const ECHO = [[0.31, 0.37, 0.34], [0.72, 0.64, 0.2], [1.21, 1.33, 0.12], [1.95, 1.8, 0.06]];
  const out = ctx.createBuffer(2, n, sr), fadeN = Math.floor(sr * 0.15);
  for (const ch of [0, 1]) {
    const o = out.getChannelData(ch);
    for (let i = 0; i < n; i++) {
      let v = blast[i] + roll[ch][i];
      for (const e of ECHO) { const j = i - Math.floor(e[ch] * sr); if (j >= 0) v += dull[j] * e[2]; }
      // (a soft limit: loud, never clipped)
      o[i] = Math.tanh(v * 0.95) * (i > n - fadeN ? (n - i) / fadeN : 1);
    }
  }
  rifleBuf = out;
  return out;
}
export function gunshot(vol = 0.8) {
  if (!ac || muted) return;
  try {
    const s = ac.createBufferSource(), g = ac.createGain();
    // (its file; made here only if the file never came)
    s.buffer = buf['rifle-shot'] || rifleBuffer();
    s.playbackRate.value = 0.97 + Math.random() * 0.06;
    g.gain.value = vol;
    s.connect(g).connect(out);
    s.start(ac.currentTime);
  } catch {}
}
// the wolf's growl: a low rumble of noise, shaking fast, swelling and dying away (no tone)
export function growl(vol = 0.25, sec = 1.3) {
  if (!ac || muted) return;
  try {
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), shake = ac.createGain();
    const lfo = ac.createOscillator(), depth = ac.createGain();
    s.buffer = noiseBuffer(sec + 0.1, 0.85);
    f.type = 'bandpass';
    f.frequency.setValueAtTime(150, t);
    f.frequency.linearRampToValueAtTime(220, t + sec * 0.4);
    f.frequency.linearRampToValueAtTime(130, t + sec);
    f.Q.value = 2.5;
    lfo.frequency.value = 26;
    depth.gain.value = 0.5;
    shake.gain.value = 0.5;
    lfo.connect(depth).connect(shake.gain);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * 4, t + 0.18);
    g.gain.setValueAtTime(vol * 4, t + sec * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0005, t + sec);
    s.connect(f).connect(shake).connect(g).connect(out);
    s.start(t);
    lfo.start(t);
    lfo.stop(t + sec + 0.05);
  } catch {}
}

// the wolf's howl at night (2026-12-06; 2026-12-07, Oleg: "howling anim stays but add a sound to it as well": the first
// one, a breath of noise through a narrow band, was too faint to hear): a voice rising, held with a waver and falling
// away, soft through the throat, with breath under it; as long as the howl motion
export function howl(vol = 0.17, sec = 4.0) {
  if (!ac || muted) return;
  try {
    const t = ac.currentTime, lp = ac.createBiquadFilter(), g = ac.createGain(), vib = ac.createOscillator(), wob = ac.createGain();
    lp.type = 'lowpass';
    lp.frequency.value = 1500;
    lp.Q.value = 0.6;
    vib.frequency.value = 5.2;
    wob.gain.value = 8;
    vib.connect(wob);
    const f0 = 290;
    for (const [type, k, level] of [['sine', 1, 1], ['triangle', 2, 0.22], ['sine', 3, 0.08]]) {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0 * k * 0.92, t);
      o.frequency.exponentialRampToValueAtTime(f0 * k * 1.8, t + sec * 0.3);
      o.frequency.setValueAtTime(f0 * k * 1.8, t + sec * 0.62);
      o.frequency.exponentialRampToValueAtTime(f0 * k * 1.25, t + sec);
      wob.connect(o.frequency);
      og.gain.value = level;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + sec + 0.05);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + sec * 0.22);
    g.gain.setValueAtTime(vol, t + sec * 0.6);
    g.gain.linearRampToValueAtTime(0, t + sec);
    lp.connect(g).connect(out);
    vib.start(t);
    vib.stop(t + sec + 0.05);
    // (breath under the voice)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), bg = ac.createGain();
    s.buffer = noiseBuffer(sec + 0.2, 0.35);
    f.type = 'bandpass';
    f.Q.value = 6;
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(950, t + sec * 0.3);
    f.frequency.linearRampToValueAtTime(700, t + sec);
    bg.gain.setValueAtTime(0, t);
    bg.gain.linearRampToValueAtTime(vol * 0.5, t + sec * 0.3);
    bg.gain.linearRampToValueAtTime(0, t + sec);
    s.connect(f).connect(bg).connect(out);
    s.start(t);
  } catch {}
}
// a sharp breath in, at the first sight of the wolf (2026-12-06): a short rush of breathy noise, quick in, cut off
export function gasp(vol = 0.1) {
  if (!ac || muted) return;
  try {
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuffer(0.4, 0.3);
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(1400, t);
    f.frequency.linearRampToValueAtTime(2300, t + 0.22);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * 3, t + 0.18);
    g.gain.linearRampToValueAtTime(0, t + 0.26);
    s.connect(f).connect(g).connect(out);
    s.start(t);
  } catch {}
}
// its yelp at the shot: a short sharp squeal of noise, up and down
export function yelp(vol = 0.22) {
  if (!ac || muted) return;
  try {
    const t = ac.currentTime + 0.08, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuffer(0.5, 0.3);
    f.type = 'bandpass';
    f.Q.value = 10;
    f.frequency.setValueAtTime(900, t);
    f.frequency.linearRampToValueAtTime(1500, t + 0.08);
    f.frequency.linearRampToValueAtTime(700, t + 0.35);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * 4, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.38);
    s.connect(f).connect(g).connect(out);
    s.start(t);
  } catch {}
}

// (where the take's sound starts, and when after the shot its body hits the snow: measured on the take, 2026-12-22)
const DEER_FROM = 0.15;
const STEADY = new Set(['deerCry']);
export const DEER_THUD = 2.7; // (the paid plan's take, 2026-12-22; 3.33 s in the free plan's)
// a deer's cry as it falls: a short hoarse bleat, rising then dropping and breaking off, a little after the shot; noise
// through a narrow band that sweeps, so a voice, not a tone (2026-12-22)
export function deerCry(vol = 0.3) {
  if (!ac || muted) return;
  try {
    const t = ac.currentTime + 0.12, s = ac.createBufferSource(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuffer(0.9, 0.2);
    f.type = 'bandpass';
    f.Q.value = 7;
    f.frequency.setValueAtTime(650, t);
    f.frequency.linearRampToValueAtTime(980, t + 0.12);
    f.frequency.linearRampToValueAtTime(520, t + 0.55);
    f2.type = 'bandpass';
    f2.Q.value = 5;
    f2.frequency.setValueAtTime(1500, t);
    f2.frequency.linearRampToValueAtTime(1150, t + 0.55);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * 3.2, t + 0.05);
    g.gain.setValueAtTime(vol * 3.2, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.6);
    s.connect(f).connect(g);
    s.connect(f2).connect(g);
    g.connect(out);
    s.start(t);
    s.stop(t + 0.7);
  } catch {}
}

// ---- the people's beats (scene.js, timed to their motions) ----
// (who: Ana's a little softer, Pip's lighter and quicker; far: how much of it reaches the view, 0-1: 2026-12-13, Oleg, "pip
// and ana are not making footstep sounds")
const STEP = { hero: [1, 1], ana: [0.75, 1.06], pip: [0.6, 1.25] };
export function step(onSnow, who = 'hero', near = 1) {
  const [v, r] = STEP[who] || STEP.hero;
  if (near <= 0.02) return;
  // (snow softer than the boards, by the ear: the snow takes are brighter and longer, at 0.32 they were 4 dB over the
  // boards, measured K-weighted: 2026-12-22, Oleg, "footsteps outside in the snow are too loud compared to other game
  // sounds", 0.23, 1 dB over; then "reduce the db of the snow steps further", 0.16, about 2 dB under)
  play(onSnow ? 'snow' : 'wood', (onSnow ? 0.16 : 0.26) * v * near, (onSnow ? 1 : 1.05) * r);
}
// (near: how much of it reaches the view, 0-1, as a footstep's: 2026-12-22, Oleg)
export function hit(kind, near = 1) {
  if (near <= 0.02) return;
  const v = near;
  if (kind === 'axe') play('chop', 0.5 * v);
  else if (kind === 'split') { play('chop', 0.45 * v, 1.05); play('drop', 0.22 * v, 1.2, 0.05); }
  else if (kind === 'hammer') play('knock', 0.42 * v, 1.1);
  else if (kind === 'shovel') { play('snow', 0.5 * v, 0.75); play('soft', 0.18 * v, 1.3, 0.03); }
  else if (kind === 'tend') play('drop', 0.28 * v, 0.95);
  else if (kind === 'push') play('heavy', 0.4 * v, 1.05);
}

// ---- the game's moments (main.js, from the rules' events) ----
let wishAt = -1e9;
export function moment(type) {
  switch (type) {
    case 'fire_lit': whoosh(true, 0.22); break;
    case 'fire_out': whoosh(false, 0.14); break;
    case 'fed': play('drop', 0.38, 0.9); break;
    case 'stored': play('drop', 0.4); play('drop', 0.32, 1.1, 0.12); break;
    // (a handful of snow scooped up, very thirsty outside: a soft crunch: 2026-12-22)
    case 'snow_eat': play('snow', 0.14, 1.35, 0.9); break;
    case 'gust': play('heavy', 0.6, 0.85); whoosh(true, 0.16, 0.05); break;
    case 'door_shut': play('heavy', 0.45, 1.05); break;
    // (opened: the cold let in, no creak: memory no-creak-sounds)
    case 'door_open': whoosh(true, 0.1, 0.04); break;
    case 'pot_on': play('soft', 0.35, 0.8); break;
    case 'water': play('soft', 0.16, 1.6); break;
    case 'boarded': play('plank', 0.4); break;
    // (the boards torn off the window by the wind: they fall: 2026-12-07)
    // (the stairs mended: planks and the hammer's knocks, as building)
    case 'stairs_fixed': play('plank', 0.4); play('knock', 0.3, 1, 0.18); play('knock', 0.3, 1.05, 0.36); break;
    case 'window_broke': play('plank', 0.35, 0.8); play('drop', 0.35, 0.85, 0.15); break;
    case 'built': play('plank', 0.4); play('knock', 0.3, 1, 0.18); play('knock', 0.3, 1.05, 0.36); break;
    case 'cleared': play('soft', 0.3, 0.7); play('snow', 0.3, 0.8, 0.1); break;
    case 'crate': play('plank', 0.35, 0.9); play('cloth', 0.3, 1, 0.15); break;
    // (once for wishes granted together: the fire warms all three at once, 2026-12-07)
    case 'wish_granted':
      if (performance.now() - wishAt < 600) break;
      wishAt = performance.now();
      play('cloth', 0.3); play('soft', 0.18, 1.2, 0.12); break;
    case 'night_held': birds(0.02, 0.4); break;
    case 'freeze': whoosh(false, 0.2); break;
    case 'load_lost': play('soft', 0.3, 0.8); break;
    case 'snares_set': play('knock', 0.3, 1.2); play('knock', 0.26, 1.3, 0.2); break;
    case 'catch': play('cloth', 0.3, 0.9); break;
    // (a tin hammered flat into scrap; the deer's hide taken; Ana's jacket done: 2026-12-20)
    case 'scrap_made': play('knock', 0.32, 1.25); play('knock', 0.28, 1.3, 0.14); break;
    case 'hide': play('cloth', 0.34, 0.8); break;
    // (the deer shot: its cry and its fall in the snow, 2026-12-22, Oleg, "we need a sound for the deer when diyng")
    // (the take from its first sound, 0.15 s in, 0.15 s after the shot: its thud lands DEER_THUD after the shot; the cry in
    // code and a thud if the take isn't loaded)
    case 'deer_down':
      if (play('deerCry', 0.9, 1, DEER_FROM, DEER_FROM) === false) { deerCry(); play('heavy', 0.45, 0.8, DEER_THUD); play('snow', 0.4, 0.7, DEER_THUD + 0.07); }
      break;
    case 'jacket_done': play('cloth', 0.32); play('soft', 0.2, 1.1, 0.15); break;
    case 'cook': play('drop', 0.3, 0.8); play('soft', 0.3, 0.7, 0.15); break;
    case 'stew': play('soft', 0.18, 0.9); break;
    case 'meal': play('cloth', 0.26); play('soft', 0.2, 1.1, 0.2); break;
    case 'drink': play('soft', 0.24, 1.4); break;
    // (the wolf gate: the shot, the wolf growling as someone comes near, and again as it scares them off; the cabin's stash)
    case 'shot': gunshot(); break;
    // (the wolf's own voice now, Oleg's picks of the ElevenLabs takes: its warning snarl as it comes for someone or scares
    // them off; its long howl, sung as its head goes up in the howl motion; a short growl over its kill; the deep growl
    // crouched at the house, cut to the crouch; the low yelp on the shot, from where it yelps: 2026-12-07)
    case 'growl': wolf('wolfWarn', 0.8, { hold: 3, fallback: (k) => growl(0.2 * k) }); break;
    // (as long as its howl motion, 5 s from its start, the sound coming in at 1.6 s: the 12 s take sang on long after its
    // head came down, 2026-12-08, Oleg, "wolf howl is too long")
    // (the paid plan's take, 2026-12-22: it starts 0.55 s sooner in its file, so it comes in 0.55 s later and stops where the
    // old one did)
    case 'howl': wolf('wolfHowl', 0.6, { delay: 2.15, cut: 2.68, fade: 1.0, hold: 5, rate: 0.95, min: 0.45, fallback: (k) => howl(0.17 * k, 3.4) }); break;
    case 'wolf_kill': wolf('wolfGrowl', 0.5, { cut: 2, hold: 2, fallback: (k) => growl(0.22 * k, 0.8) }); break;
    // (the wolf crouched growling at the house: a growl again and again: 2026-12-07, Oleg, "growling sound on that
    // animation")
    case 'snarl': wolf('wolfGrowl', 0.85, { cut: 3.6, hold: 3.4, fallback: (k) => growl(0.3 * k, 1.25) }); break;
    // (from just before its yelp: 0.1 s into the paid plan's take, 2026-12-22; 0.75 s into the old one)
    case 'yelp': wolf('wolfYelp', 0.9, { from: 0.1, hold: 2, fallback: () => yelp() }); break;
    case 'startle': gasp(); break;
    case 'scared': wolf('wolfWarn', 0.8, { hold: 3, fallback: (k) => growl(0.3 * k, 1.0) }); break;
    case 'cabin': play('plank', 0.35, 0.85); play('cloth', 0.3, 1, 0.2); break;
    default: return false;
  }
  return true;
}

// ?soundlog (QA's sound role: an agent can't hear, so it reads what the game asked for): every sound call with the game's
// clock (main.js logClock) and the page's, into window.SOUNDLOG: { t, ms, name, args, depth (0: the game's own call, 1+: a
// part of a sound made of others), muted }. It logs in ?playtest too, where nothing is heard.
let clock = () => 0, depth = 0;
export const logClock = (fn) => (clock = fn);
if (/[?&]soundlog\b/.test(location.search)) {
  const log = (window.SOUNDLOG = []);
  const wrap = (name, fn) => (...args) => {
    const e = { t: +clock().toFixed(3), ms: Math.round(performance.now()), name, args, depth, muted };
    log.push(e);
    depth++;
    try {
      const r = fn(...args);
      if (r === false) e.skipped = true;
      return r;
    } finally {
      depth--;
    }
  };
  wake = wrap('wake', wake);
  setSound = wrap('setSound', setSound);
  play = wrap('play', play);
  birds = wrap('birds', birds);
  whoosh = wrap('whoosh', whoosh);
  gunshot = wrap('gunshot', gunshot);
  growl = wrap('growl', growl);
  howl = wrap('howl', howl);
  yelp = wrap('yelp', yelp);
  wolf = wrap('wolf', wolf);
  gasp = wrap('gasp', gasp);
  step = wrap('step', step);
  hit = wrap('hit', hit);
  moment = wrap('moment', moment);
}
export const audioState = () => ({ made: !!ac, state: ac?.state ?? null, muted, broken, stale, contexts: made, silent, loaded: Object.keys(buf).length });
