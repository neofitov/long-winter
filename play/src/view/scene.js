// Draws the world from the side: the lodge with its front wall cut away, the snowy valley, the household, day and
// night, snow. It only reads the world (src/sim/world.js); update(w, dt) is called every frame. The lodge and the valley
// are made in code (src/view/lodge.js); the household (Luka, Ana, Pip) are real figures from src/view/people.js once
// loaded (greybox shapes stand in until then).
import * as THREE from 'three';
import { CFG } from '../config.js';
import { phaseOf, inside, thingX, spotBuildable, benchAt, benchX, doorGap, chilled, fireLeak, freezingCold, wolfKeepsIn, wolfGrowls } from '../sim/world.js';
import { loadHousehold, giveTool, giveShovel, gripShovel, loadAnimal, giveGun, gripGun, giveBackGun, muzzleOf, repaint, aimArms, giveBeltKnife } from './people.js';
import { buildWorld, toonMat, kit, makeHare, W, D, F, FLOOR, ATTIC_Y, STAIR_Z, SPOT_Z } from './lodge.js';
import { makeQuilt } from './quilt.js';
import { findables } from '../sim/quests.js';
import { bloodOn } from '../lib/channel.js';
import * as sound from './sound.js';

const A = CFG.at;
const WALK_Z = 0.9; // where people walk (in front of the furniture)
// (Ana walks further back, at 0.35; nearing the door, forward to ANA_DOOR_Z over a metre, there from ANA_DOOR_NEAR of it:
// clear of the open door, its 2.4 m leaf and her body; a ramp, as walking positions aren't eased)
const ANA_DOOR_NEAR = 2.8, ANA_DOOR_Z = 0.8;
const CHOP_Z = 0.25;
const HOUSE_L = -10;
// what Luka faces, for the camera to hold both: the animal he is shooting; the wolf watching him; once armed and out, an
// animal within his range
function framed(w) {
  const h = w.hero;
  if (h.task && h.task.how === 'shoot' && (h.task.id === 'wolf' || h.task.id === 'deer')) return w[h.task.id];
  // (and what follows the shot: the wolf galloping off, the deer falling: the camera went back to Luka at once and the
  // testers saw only blood on empty snow: play test 2026-12-22, Leo, Aisha)
  if (w.wolf.gone && w.wolf.run && Math.abs(w.wolf.x - h.x) < 26) return w.wolf;
  if (!w.deer.alive && w.deer.shot && w.played - (w.deer.downAt ?? -99) < 4.5) return w.deer;
  if (!w.wolf.gone && w.wolf.mode === 'watch' && w.wolf.watchWho === 'hero' && Math.abs(w.wolf.x - h.x) < 30) return w.wolf;
  if (inside(h.x) || !h.gun || !(h.shells > 0)) return null;
  const near = (x) => Math.abs(x - h.x) <= CFG.gun.range + 4;
  if (!w.wolf.gone && near(w.wolf.x)) return w.wolf;
  if (w.deer.alive && w.wolf.gone && near(w.deer.x)) return w.deer;
  return null;
} // the lodge's far (left) end: the fog never reaches over it
const BENCH_JOBS = new Set(['scrap', 'lockpick', 'knife']); // hammered at the workbench (2026-12-22) // where Luka stands to chop at the fallen pine, off the path (2026-12-22)
// Luka's aiming motion (Meshy's 'Rifle Aim Turn Right', 1.8 s: the gun comes up from his side and settles at his shoulder by
// 0.9 s): the moment in it the shot is fired, how long the aim is held after, and the kick of the shot (seconds)
// (after: held a little longer, the rifle up as the wolf runs: 2026-12-22)
// (after: the rifle held up a moment after the shot, then lowered over its last 0.35 s: 2026-12-22)
const SHOOT = { fire: 1.3, after: 1.15, kick: 0.22, lower: 0.35 };
// Luka's coat's paint, and the brown of the deer-hide jacket Ana sews him (2026-12-20)
const COAT = 0xb4372b, JACKET = 0x8a5f3c;
const _aim = new THREE.Vector3();
// how far in front of her rocking chair's spot Ana sits (its seat's front edge is 0.32 in front of it)
const SIT_Z = 0.72;

// (the greybox people and what Luka carries, in the house's two-tone paint)
const mat = (color, extra = {}) => toonMat({ color, ...extra });
const C = { snow: mat(0xeef3fa), bark: mat(0x5a3d29), metal: mat(0x6d7178) };

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog(0x000000, 30, 110);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 300);
  const pickable = [];
  const tag = (obj, id) => {
    obj.traverse((m) => { m.userData.thing = id; });
    pickable.push(obj);
    return obj;
  };

  // --- light ---
  const hemi = new THREE.HemisphereLight(0xdfe9ff, 0x8090a8, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3e0, 1.5);
  sun.position.set(-30, 40, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -10, near: 1, far: 120 });
  scene.add(sun, sun.target);

  const box = (w, h, d, m, x, y, z, parent = scene) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    parent.add(b);
    return b;
  };

  // --- the lodge and the valley: made in code in the people's style (src/view/lodge.js) ---
  const world = buildWorld(scene, tag);
  const { fire, flames, pot, storeLogs, storeFirewood, boards, leaning, doorPivot, drift, shovel, benchBuilt, woodLogs, crate } = world;
  // the fire's light and the rooms' warm glow, the light spilling out of the door at night, the lantern post's light
  // (inside the fireplace, low, and softer: in front of it at face height it lit the faces too brightly: Oleg, 2026-12-05)
  const fireLight = new THREE.PointLight(0xffa050, 0, 16, 1.5);
  fireLight.position.set(A.hearth, 1.4, -1.5);
  scene.add(fireLight);
  // (and the attic's two rooms, lit from below through the stairwell and the floorboards' cracks: warm while the house is)
  const roomGlow = [[-6, 2.8], [6, 2.8], [-4.5, F + 2.2], [4.5, F + 2.2]].map(([x, y]) => {
    const l = new THREE.PointLight(0xffb070, 0, 11, 1.7);
    l.position.set(x, y, 0.5);
    scene.add(l);
    return l;
  });
  const doorSpill = new THREE.PointLight(0xffa860, 0, 10, 1.8);
  doorSpill.position.set(A.lodgeR + 1.6, 1.4, 1.6);
  scene.add(doorSpill);
  const postLight = new THREE.PointLight(0xffc070, 0, 12, 1.6);
  postLight.position.set(A.post, 2.5, 0);
  scene.add(postLight);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // --- people ---
  function person({ coat, hat, skin = 0xf0c8a0, s = 1, hair }) {
    const g = new THREE.Group(), body = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.85, 4, 10), mat(coat));
    torso.position.y = 0.95;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), mat(skin));
    head.position.y = 1.9;
    body.add(torso, head);
    if (hat) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.42, 10), mat(hat));
      h.position.y = 2.24;
      body.add(h);
    }
    if (hair) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(hair));
      b.position.set(0, 2.15, -0.15);
      body.add(b);
    }
    body.children.forEach((m) => (m.userData.grey = true));
    g.add(body);
    g.scale.setScalar(s);
    g.userData.body = body;
    g.userData.mats = [torso.material, head.material];
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    scene.add(g);
    return g;
  }
  const hero = person({ coat: 0xb4372b, hat: 0x2f5fa8 });
  const ana = person({ coat: 0x6b4f8a, skin: 0xe8c0a0, s: 0.88, hair: 0xc9c9cf });
  const pip = person({ coat: 0xe2b23a, hat: 0x3f8f4f, s: 0.62 });
  tag(hero, 'hero');
  tag(ana, 'ana');
  tag(pip, 'pip');
  // (no lantern in his hand out in the dark any more, nor its light: a glowing box from the first greybox: 2026-12-13, Oleg,
  // "remove pip lantern when going out outside looks like deprecated design")
  // Pip's pail for snow (2026-12-05, bringing snow is his), in his other hand, the snow heaped in it once he has some
  // (in his own scaled group: sizes over his 0.62)
  const pipPail = (() => {
    const g = new THREE.Group(), k = kit(), sn = kit();
    k.cyl(0.24, 0.18, 0.36, 0x8f98a2, 0, -0.18, 0, 0, 0, 0, 12).cyl(0.25, 0.25, 0.04, 0x6d747c, 0, 0, 0, 0, 0, 0, 12);
    k.put(new THREE.TorusGeometry(0.22, 0.02, 4, 12, Math.PI), 0x3a393d, 0, 0, 0);
    g.add(k.mesh({ outline: 0.02 }));
    sn.dome(0.22, 0xf4f8ff, 0, 0, 0, 1, 0.7, 1);
    const snow = sn.mesh({ outline: 0.02 });
    g.add(snow);
    g.userData.snow = snow;
    g.visible = false;
    pip.add(g);
    return g;
  })();
  // (a hare from the snares in Pip's hand, held by its hind legs, head down: 2026-12-20)
  const pipHare = (() => {
    const m = makeHare();
    m.scale.setScalar(1.05);
    m.rotation.set(0, 0, -Math.PI / 2);
    m.visible = false;
    pip.add(m);
    return m;
  })();
  // what you carry: logs on your back, snow in your arms, scrap in a sack
  const loadLogs = [0, 1, 2].map((i) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 7), C.bark);
    l.rotation.z = Math.PI / 2;
    l.position.set(0, 1.1 + i * 0.24, -0.45);
    hero.userData.body.add(l);
    return l;
  });
  const loadSnow = [0, 1].map((i) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), C.snow);
    b.position.set(0, 1.05 + i * 0.3, 0.5);
    hero.userData.body.add(b);
    return b;
  });
  const loadScrap = box(0.6, 0.5, 0.4, C.metal, 0, 1.2, -0.45, hero.userData.body);
  // (none of it shows any more: what he gathers goes into his backpack, in the inventory: 2026-12-05, Oleg)
  [...loadLogs, ...loadSnow, loadScrap].forEach((m) => { m.visible = false; });
  // (and the snares' hares, in his arms: 2026-12-05, food)
  const loadMeat = [0, 1, 2].map((i) => {
    const m = makeHare();
    m.scale.setScalar(1.3);
    m.position.set(-0.3, 0.78 + i * 0.13, 0.42);
    m.rotation.set(0, 0, 0.1);
    m.visible = false;
    hero.userData.body.add(m);
    return m;
  });
  // steam: three puffs rising and fading, over the stew pot and the bowls at supper
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false });
  const makeSteam = (size) => {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(size, 6, 5), steamMat.clone());
      m.userData.k = i / 3;
      g.add(m);
    }
    g.visible = false;
    scene.add(g);
    return g;
  };
  const puff = (g, rise) => g.children.forEach((m, i) => {
    const k = (clock * 0.55 + m.userData.k) % 1;
    m.position.set(Math.sin((k + i) * 5) * 0.04, k * rise, 0);
    m.material.opacity = 0.42 * (1 - k);
    m.scale.setScalar(0.6 + k);
  });
  const potSteam = makeSteam(0.07);
  // supper's bowls (2026-12-05, food): wooden, with stew in them, held in the world where the hands are, kept upright
  const makeBowl = () => {
    const k = kit();
    k.put(new THREE.LatheGeometry([[0, 0], [0.055, 0], [0.095, 0.03], [0.11, 0.07], [0.1, 0.075]].map(([x, y]) => new THREE.Vector2(x, y)), 12), 0xb58658, 0, 0, 0);
    k.cyl(0.098, 0.098, 0.012, 0x7a4426, 0, 0.06, 0, 0, 0, 0, 12);
    const m = k.mesh({ outline: 0.01 });
    m.visible = false;
    scene.add(m);
    return { m, steam: makeSteam(0.035) };
  };
  const bowls = { hero: makeBowl(), ana: makeBowl(), pip: makeBowl() };
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  function holdBowl(b, person, group, both, show) {
    b.m.visible = b.steam.visible = !!(show && person);
    if (!b.m.visible) return;
    group.updateMatrixWorld(true);
    // (in the left hand, as the eating motion holds it: the spoon in the right)
    (both ? person.hand : person.lhand || person.hand).getWorldPosition(_a);
    if (both && person.lhand) _a.add(person.lhand.getWorldPosition(_b)).multiplyScalar(0.5);
    else _a.z += 0.04;
    b.m.position.set(_a.x, _a.y + (both ? 0.02 : 0.05), _a.z);
    b.steam.position.set(_a.x, _a.y + 0.12, _a.z);
    puff(b.steam, 0.3);
  }

  // the real figures (2026-12-01: Luka, Ana and Pip from Meshy Pro, painted by the game): each goes into its group's body in
  // place of the greybox shapes; Luka gets an axe and a hammer in his right hand, and carries his load in his arms in front
  const real = {};
  // (Luka wearing the jacket: his coat repainted)
  let jacketOn = false;
  // (how many of the five models have come in, or failed: the loading screen waits for them, 2026-12-07)
  // (the three people only since 2026-12-22: the wolf and the deer come in after them, behind the story page; nobody meets
  // them in the first minutes, and the phone's first load was 30 s, Oleg)
  // (part: how far each one has come, 0-1, for a loading bar that moves as they come; at: when each step was reached, ms
  // since the page opened, for the play stats: 2026-12-22, Oleg, the bar "stays 5% and then goes to 100%" on his phone)
  const loading = { total: 3, done: 0, part: { hero: 0, ana: 0, pip: 0 }, at: {} };
  let peopleIn = null;
  loadHousehold((who, f, stepName) => {
    loading.part[who] = Math.max(loading.part[who] || 0, f);
    if (stepName) (loading.at[who] = loading.at[who] || {})[stepName] = Math.round(performance.now());
  }).then((h) => {
    for (const [key, g] of [['hero', hero], ['ana', ana], ['pip', pip]]) {
      if (!h[key]) continue;
      g.userData.body.children.forEach((c) => { if (c.userData.grey) c.visible = false; });
      g.userData.body.add(h[key].model);
      g.userData.mats.push(...h[key].mats);
      g.userData.real = true;
      real[key] = h[key];
      // (the real figures answer taps too: QA 2026-12-02 WORLD-7, tags were set before they arrived)
      h[key].model.traverse((m) => { m.userData.thing = key; });
    }
    if (h.hero) {
      real.axe = giveTool(h.hero, 'axe');
      real.hammer = giveTool(h.hero, 'hammer');
      real.shovel = giveShovel(h.hero);
      real.log = giveTool(h.hero, 'log');
      // (the shotgun: in his hands while he shoots, across his back once he has it: 2026-12-05, the wolf gate)
      real.gun = giveGun(h.hero);
      real.backGun = giveBackGun(h.hero);
      // (the hunting knife: on his belt once made, in his hand as he skins a deer: 2026-12-22)
      real.beltKnife = giveBeltKnife(h.hero);
      real.knife = giveTool(h.hero, 'knife');
      loadLogs.forEach((l, i) => l.position.set(0, 0.8 + i * 0.17, 0.4));
      loadSnow.forEach((b, i) => b.position.set(0, 0.82 + i * 0.26, 0.4));
      loadScrap.position.set(0, 0.88, 0.42);
    }
    real.needles = h.ana ? [giveTool(h.ana, 'needle'), giveTool(h.ana, 'needle', h.ana.lhand)].filter(Boolean) : [];
    // (a tin cup and a wooden spoon for each: drinking at the barrel, stirring the pot)
    real.cups = {};
    real.spoons = {};
    // (the cup in the left hand: the drinking motion raises the left)
    for (const key of ['hero', 'ana', 'pip']) if (h[key]) { real.cups[key] = giveTool(h[key], 'cup', h[key].lhand || h[key].hand); real.spoons[key] = giveTool(h[key], 'spoon'); }
    // (and a handful of snow, in the right hand, the one the eating motion raises: 2026-12-22, Oleg)
    real.snowballs = {};
    for (const key of ['hero', 'ana', 'pip']) if (h[key]) real.snowballs[key] = giveTool(h[key], 'snowball');
  }).catch((e) => console.warn('people: the greybox figures stay', e)).finally(() => { loading.done += 3; if (peopleIn) peopleIn(); });
  const afterPeople = new Promise((r) => { peopleIn = r; });

  // --- the wolf and the deer past the crate (2026-12-05, the wolf gate): Meshy models, moved by the rules ---
  // (each in a group placed along the valley, turned the way it goes; inside it a tilt group about the middle of its body,
  // so the shot deer lies over on its side where it stood)
  // (the wolf 1.5 times Luka's height, Oleg's pick D of docs/style/meshy/pro/wolf-concepts.jpg: 2026-12-06)
  // (both on the wolf's lane, in front of all on the way, the fallen pine, the hut, the crate: 2026-12-07, Oleg, "wolf z-index
  // is too low and is hidden fully or partially by other objects"; the deer, its kill, with it)
  const BEAST = { wolf: { file: 'assets/animals/wolf.glb', height: 3.5, z: CFG.wolf.z, mid: 1.2, lie: 0 }, deer: { file: 'assets/animals/deer.glb', height: 2.5, z: CFG.wolf.z, mid: 1.05, lie: 0.4 } };
  const beasts = {};
  for (const [k, b] of Object.entries(BEAST)) {
    const g = new THREE.Group(), tilt = new THREE.Group();
    tilt.position.y = b.mid;
    g.add(tilt);
    // (an easy box to tap, the size of the animal)
    const hb = new THREE.Mesh(new THREE.BoxGeometry(k === 'wolf' ? 0.9 : 1.0, b.height, 2.0), new THREE.MeshBasicMaterial({ visible: false }));
    hb.position.y = b.height / 2;
    g.add(hb);
    g.position.set(A[k], 0, b.z);
    scene.add(g);
    tag(g, k);
    beasts[k] = { g, tilt, hb, a: null, sink: 0, seen: false };
    afterPeople.then(() => loadAnimal(b.file, b.height)).then((a) => {
      a.model.position.y -= b.mid;
      beasts[k].tilt.add(a.model);
      a.model.traverse((m) => { m.userData.thing = k; });
      beasts[k].a = a;
    }).catch((e) => console.warn(`the ${k} stays away`, e));
  }
  // where an animal stands: along the valley on its lane, or for the wolf going round the house, where the rules have it
  // (behind the house, along its walls, past its front), always on the snow, not the floor; it faces the way it goes, round
  // the house too, turned a little toward the camera; standing or backing off, the way it faces
  function placeBeast(k, x, z, dir, turnWithWay, dt, quick = false) {
    const B = beasts[k], g = B.g, u = g.userData;
    u.z = u.z === undefined ? z : u.z + (z - u.z) * Math.min(1, dt * 4);
    const vx = x - g.position.x, vz = u.z - g.position.z;
    g.position.set(x, groundAt(Math.max(x, A.lodgeR + 0.9)), u.z);
    // (really going somewhere, not just settling into its lane: else, standing, the way it faces)
    const want = u.placed && turnWithWay && dt > 0 && Math.hypot(vx, vz) / dt > 0.4 ? Math.atan2(vx, vz + 0.31 * Math.abs(vx)) : (dir > 0 ? 1 : -1) * (Math.PI / 2 - 0.3);
    if (u.yaw === undefined) u.yaw = want;
    const turn = ((want - u.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    // (quicker turning away as it's shot: round within its turn on the spot, 2026-12-22)
    u.yaw += turn * Math.min(1, dt * (quick ? 11 : 6));
    g.rotation.y = u.yaw;
    u.placed = true;
  }
  // the shot (2026-12-20, Oleg: "a cool visual effect fire burst from rifle and smoke"; it was a small ball of light and four
  // puffs): a tongue of fire out of the muzzle along the barrel with a star of flame round it, sparks flying on and
  // falling, its light on the snow and the people, a jolt of the view; then a plume of grey smoke rolling out along the
  // shot, rising and drifting off with the wind
  const softTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  // (the white-hot core adds light; the orange round it is painted on, or on the bright snow it washed out to white)
  const fireSprite = (color, add = false) => new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false }));
  const BURST = 0.13, SPARK = 0.45, SMOKE = 3.2;
  const burst = new THREE.Group();
  burst.visible = false;
  scene.add(burst);
  // (the tongue: along the barrel, white-hot at the muzzle to red at its tip: [colour, how far out, length, width])
  const tongue = [[0xff7a1c, 0.55, 1.5, 0.62], [0xff4a12, 1.3, 1.0, 0.36], [0xffb43c, 0.35, 1.1, 0.5], [0xfff6d8, 0.12, 0.7, 0.36]].map(([c, at, len, wd], i) => {
    const sp = fireSprite(c, i === 3);
    sp.userData = { at, len, wd };
    burst.add(sp);
    return sp;
  });
  // (the star round the muzzle: short spikes up, down and back)
  const star = [0, 1, 2].map(() => { const sp = fireSprite(0xff9a30); burst.add(sp); return sp; });
  const flashLight = new THREE.PointLight(0xffb060, 0, 18, 1.4);
  scene.add(flashLight);
  const NSPARK = 18, sparkPos = new Float32Array(NSPARK * 3), sparkVel = new Float32Array(NSPARK * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ map: softTex, color: 0xffc060, size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sparks.visible = false;
  sparks.frustumCulled = false;
  scene.add(sparks);
  // (the smoke's own, softer all the way out: the fire's left a hard round edge, and the puffs piled into one ball)
  const smokeTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i <= 8; i++) { const r = i / 8; grad.addColorStop(r, `rgba(255,255,255,${(Math.exp(-r * r * 4.5) * (1 - r)).toFixed(3)})`); }
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const puffs = Array.from({ length: 20 }, () => {
    // (a mid grey: a pale one was lost against the snow)
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0x858890, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    sp.visible = false;
    sp.userData = { v: new THREE.Vector3(), life: 1, t: 1, grow: 1 };
    scene.add(sp);
    return sp;
  });
  const muzzle = new THREE.Vector3(), aimDir = new THREE.Vector3(1, 0, 0);
  let burstT = 0, sparkT = 0, kickT = 0, shakeT = 0;
  const jitter = (k) => (Math.random() * 2 - 1) * k;
  function shot(at = 'wolf') {
    if (real.gun && real.gun.visible) {
      muzzleOf(real.gun, muzzle);
      aimDir.set(0, 1, 0).applyQuaternion(real.gun.userData.body.getWorldQuaternion(new THREE.Quaternion())).normalize();
    } else {
      const d = hero.userData.yaw > 0 ? 1 : -1;
      hero.getWorldPosition(muzzle).add(new THREE.Vector3(d * 1.1, 1.6, 0));
      aimDir.set(d, 0.05, 0).normalize();
    }
    burstT = BURST;
    sparkT = SPARK;
    // (the wolf hit: its wound and blood; a deer: its blood, as it falls)
    if (at === 'deer') bleedDeer();
    else if (beasts.wolf.a && Math.abs(beasts.wolf.g.position.x - muzzle.x) < 20) bleed();
    kickT = SHOOT.kick;
    shakeT = 0.22;
    flashLight.position.copy(muzzle).addScaledVector(aimDir, 0.6);
    for (let i = 0; i < NSPARK; i++) {
      sparkPos.set([muzzle.x, muzzle.y, muzzle.z], 3 * i);
      const sp = 7 + Math.random() * 9;
      sparkVel.set([aimDir.x * sp + jitter(2.2), aimDir.y * sp + jitter(2.2) + 1, aimDir.z * sp + jitter(1.5)], 3 * i);
    }
    puffs.forEach((p) => {
      const u = p.userData, k = Math.random();
      // (strung out along the shot, each its own speed, rise and size: a plume, not a ball)
      p.position.copy(muzzle).addScaledVector(aimDir, 0.1 + k * 1.4).add(new THREE.Vector3(jitter(0.1), jitter(0.12), jitter(0.15)));
      u.v.copy(aimDir).multiplyScalar(0.3 + Math.random() * 2.6).add(new THREE.Vector3(jitter(0.3), 0.12 + Math.random() * 0.4, jitter(0.4)));
      u.life = 1.6 + Math.random() * (SMOKE - 1.6);
      u.t = -0.03 - Math.random() * 0.08;
      u.grow = 0.6 + Math.random() * 1.1;
      p.material.rotation = Math.random() * Math.PI * 2;
      p.visible = true;
    });
  }
  // (each frame: the fire, the sparks, the smoke)
  function stepShot(dt, windX) {
    burstT = Math.max(0, burstT - dt);
    burst.visible = burstT > 0;
    flashLight.intensity = burstT > 0 ? 90 * (burstT / BURST) : 0;
    if (burst.visible) {
      const k = 1 - burstT / BURST, swell = 0.65 + 0.7 * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5), fade = 1 - k * k;
      // (the barrel's angle on the screen, for the sprites' tilt)
      const tilt = Math.atan2(aimDir.y, aimDir.x);
      for (const sp of tongue) {
        const u = sp.userData;
        sp.position.copy(muzzle).addScaledVector(aimDir, u.at * swell);
        sp.scale.set(u.len * swell, u.wd * swell, 1);
        sp.material.rotation = tilt;
        sp.material.opacity = fade;
      }
      star.forEach((sp, i) => {
        sp.position.copy(muzzle);
        sp.scale.set(0.9 * swell, 0.13 * swell, 1);
        sp.material.rotation = tilt + Math.PI / 2 + (i - 1) * 0.55;
        sp.material.opacity = fade * 0.85;
      });
    }
    sparkT = Math.max(0, sparkT - dt);
    sparks.visible = sparkT > 0;
    if (sparks.visible) {
      for (let i = 0; i < NSPARK; i++) {
        sparkVel[3 * i + 1] -= 9 * dt;
        for (let a = 0; a < 3; a++) { sparkVel[3 * i + a] *= 1 - 2.2 * dt; sparkPos[3 * i + a] += sparkVel[3 * i + a] * dt; }
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparks.material.opacity = Math.min(1, sparkT / (SPARK * 0.5));
    }
    for (const p of puffs) {
      if (!p.visible) continue;
      const u = p.userData;
      u.t += dt;
      // (a moment after the fire, not over it)
      if (u.t < 0) { p.material.opacity = 0; continue; }
      const k = u.t / u.life;
      if (k >= 1) { p.visible = false; continue; }
      u.v.multiplyScalar(1 - 1.7 * dt);
      p.position.addScaledVector(u.v, dt);
      p.position.y += 0.22 * dt;
      p.position.x += windX * 0.06 * dt;
      p.scale.setScalar((0.45 + k * 2.6) * u.grow);
      p.material.rotation += dt * 0.3;
      // (in fast, out slowly)
      p.material.opacity = 0.55 * Math.min(1, u.t * 10) * (1 - k);
    }
  }

  // the wolf hit (2026-12-21, Oleg: "there is no indication on the wolf that he is hit by the bullet - maybe like a little
  // wound"): the bullet through its shoulder, a dark wound with a run of blood on each side of its chest, carried on it as it
  // moves (so one shows whichever way it turns); a spray of blood at the shot, drops on the snow where it stood and a few
  // more as it runs off, fading in a while
  // (unlit, so the red shows on its dark fur)
  const BLOOD = { dark: new THREE.MeshBasicMaterial({ color: 0x7a1010 }), red: new THREE.MeshBasicMaterial({ color: 0xc8242a }), drip: new THREE.MeshBasicMaterial({ color: 0xa01a1c }) };
  const woundGeo = new THREE.SphereGeometry(1, 10, 8), dripGeo = new THREE.CylinderGeometry(0.5, 0.25, 1, 6);
  function makeWound(r) {
    const g = new THREE.Group();
    const add = (geo, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); g.add(o); return o; };
    add(woundGeo, BLOOD.dark, 0, 0, 0, r, r * 0.85, r * 0.22);
    add(woundGeo, BLOOD.red, r * 0.12, r * 0.1, r * 0.1, r * 0.5, r * 0.42, r * 0.16);
    // (blood run down from it)
    add(dripGeo, BLOOD.drip, -r * 0.25, -r * 1.25, r * 0.05, r * 0.32, r * 1.6, r * 0.1);
    add(dripGeo, BLOOD.drip, r * 0.35, -r * 1.0, r * 0.05, r * 0.24, r * 1.1, r * 0.08);
    return g;
  }
  const _wq = new THREE.Quaternion(), _wz = new THREE.Vector3(0, 0, 1);
  // (where the wound goes, measured on the wolf's model once, not worked out at the shot: two rays through its skinned
  // mesh and its skinned bounding box took ~90 ms on a PC and about a second on a phone, a freeze just as he fired:
  // 2026-12-22, Oleg, "there is a game freeze right before shooting the wolf"; measured that day: its box 4.78 tall, the fur
  // 0.47-0.49 either side of its chest bone at 0.29 above it, the same feeding or standing)
  const WOUND = { r: 0.36, up: 0.29, side: 0.48 };
  function woundWolf() {
    const B = beasts.wolf;
    if (!B.a) return null;
    let chest = B.chest;
    if (!chest) B.tilt.traverse((o) => { if (!chest && o.isBone && /^(chest|spine_04)$/.test(o.name)) chest = o; });
    if (!chest) return null;
    B.chest = chest;
    B.g.updateMatrixWorld(true);
    const c = chest.getWorldPosition(new THREE.Vector3()), r = WOUND.r;
    // (its sides, across the way it faces)
    const yaw = B.g.rotation.y, side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    let first = null;
    for (const sgn of [1, -1]) {
      const n = side.clone().multiplyScalar(sgn), at = c.clone().addScaledVector(n, WOUND.side).add(new THREE.Vector3(0, WOUND.up, 0));
      const wnd = makeWound(r);
      // (on the skin, facing out of it, its blood running down)
      wnd.position.copy(at).addScaledVector(n, r * 0.05);
      wnd.quaternion.setFromUnitVectors(_wz, n);
      chest.attach(wnd);
      wounds.push(wnd);
      if (!first) first = { at, n };
    }
    while (wounds.length > 6) { const old = wounds.shift(); old.parent && old.parent.remove(old); }
    return first || { at: c, n: side };
  }
  const wounds = [];
  // (the spray at the shot: dark red bits flying out and falling)
  const NBLOOD = 22, bloodPos = new Float32Array(NBLOOD * 3), bloodVel = new Float32Array(NBLOOD * 3);
  const bloodGeo = new THREE.BufferGeometry();
  bloodGeo.setAttribute('position', new THREE.BufferAttribute(bloodPos, 3));
  const bloodSpray = new THREE.Points(bloodGeo, new THREE.PointsMaterial({ color: 0x8a1010, size: 0.11, transparent: true, depthWrite: false }));
  bloodSpray.visible = false;
  bloodSpray.frustumCulled = false;
  scene.add(bloodSpray);
  let sprayT = 0;
  // (drops on the snow: flat dark red spots, fading)
  const dropGeo = new THREE.CircleGeometry(1, 9);
  const drops = [];
  // (40 made ahead, each with its own fading, and taken in turn: a new material each at the shot was more of its freeze,
  // 2026-12-22)
  const DROPS = Array.from({ length: 40 }, () => new THREE.Mesh(dropGeo, new THREE.MeshBasicMaterial({ color: 0xa3181c, transparent: true, opacity: 0.85, depthWrite: false })));
  let dropNext = 0;
  function drop(x, z, size) {
    const m = DROPS[dropNext];
    dropNext = (dropNext + 1) % DROPS.length;
    const was = drops.indexOf(m);
    if (was >= 0) drops.splice(was, 1);
    m.material.opacity = 0.85;
    m.rotation.x = -Math.PI / 2;
    // (on top of the snow's lumps out there, not under them)
    m.position.set(x, Math.max(groundAt(x), 0) + 0.06, z);
    m.scale.set(size, size * (0.6 + Math.random() * 0.6), 1);
    m.userData.t = 0;
    scene.add(m);
    drops.push(m);
  }
  let trailT = 0, trailNext = 0;
  // (blood switched off, by the player or for the place the game is on: the hit shows by the snow knocked off its coat, with
  // its yelp and its turn; what was already on the snow goes: 2026-12-23, src/channels.js)
  function bleed() {
    if (!bloodOn()) {
      const W = beasts.wolf.g.position;
      snowPuff(W.x + Math.sign(muzzle.x - W.x) * 1.2, W.y + 1.6, W.z + 0.5);
      return;
    }
    const hit = woundWolf();
    if (!hit) return;
    sprayT = 0.7;
    for (let i = 0; i < NBLOOD; i++) {
      bloodPos.set([hit.at.x, hit.at.y, hit.at.z], 3 * i);
      const sp = 1.5 + Math.random() * 3.5;
      bloodVel.set([hit.n.x * sp + aimDir.x * 2 + jitter(1.2), Math.random() * 2.2, hit.n.z * sp + jitter(1.2)], 3 * i);
    }
    const B = beasts.wolf.g;
    for (let i = 0; i < 7; i++) drop(B.position.x + jitter(0.9), B.position.z + jitter(0.5), 0.1 + Math.random() * 0.14);
    trailT = 2.6;
    trailNext = 0.2;
  }
  // (the deer shot: when, so its fall is timed to the thud in its sound; a puff of snow as it lands)
  let deerShotAt = null, deerLanded = false;
  const snowBits = Array.from({ length: 10 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xf4f8ff, transparent: true, opacity: 0, depthWrite: false }));
    sp.visible = false;
    sp.userData = { v: new THREE.Vector3(), t: 1, life: 1 };
    scene.add(sp);
    return sp;
  });
  function snowPuff(x, y, z) {
    snowBits.forEach((p) => {
      p.position.set(x + jitter(0.9), y + Math.random() * 0.2, z + jitter(0.4));
      p.userData.v.set(jitter(1.6), 0.6 + Math.random() * 1.2, jitter(0.8));
      p.userData.t = 0;
      p.userData.life = 0.7 + Math.random() * 0.5;
      p.visible = true;
    });
  }
  function stepSnowPuff(dt) {
    for (const p of snowBits) {
      if (!p.visible) continue;
      const u = p.userData;
      u.t += dt;
      const k = u.t / u.life;
      if (k >= 1) { p.visible = false; continue; }
      u.v.multiplyScalar(1 - 2.5 * dt);
      p.position.addScaledVector(u.v, dt);
      p.scale.setScalar(0.3 + k * 0.9);
      p.material.opacity = 0.8 * (1 - k);
    }
  }
  function bleedDeer() {
    deerShotAt = clock;
    deerLanded = false;
    const D = beasts.deer.g;
    if (!bloodOn()) return void snowPuff(D.position.x, D.position.y + 0.9, D.position.z + 0.3);
    sprayT = 0.6;
    for (let i = 0; i < NBLOOD; i++) {
      bloodPos.set([D.position.x, D.position.y + 0.9, D.position.z + 0.3], 3 * i);
      bloodVel.set([aimDir.x * (1 + Math.random() * 3) + jitter(1), Math.random() * 2, jitter(1.2)], 3 * i);
    }
    for (let i = 0; i < 6; i++) drop(D.position.x + jitter(0.8), D.position.z + jitter(0.4), 0.1 + Math.random() * 0.12);
  }
  function stepBlood(dt) {
    if (!bloodOn() && (drops.length || wounds.length || sprayT > 0 || trailT > 0)) {
      sprayT = trailT = 0;
      drops.splice(0).forEach((m) => scene.remove(m));
      wounds.splice(0).forEach((o) => o.parent && o.parent.remove(o));
    }
    sprayT = Math.max(0, sprayT - dt);
    bloodSpray.visible = sprayT > 0;
    if (bloodSpray.visible) {
      for (let i = 0; i < NBLOOD; i++) {
        bloodVel[3 * i + 1] -= 9.8 * dt;
        for (let a = 0; a < 3; a++) bloodPos[3 * i + a] += bloodVel[3 * i + a] * dt;
      }
      bloodGeo.attributes.position.needsUpdate = true;
      bloodSpray.material.opacity = Math.min(1, sprayT / 0.3);
    }
    // (a few drops behind it as it runs off)
    if (trailT > 0) {
      trailT -= dt;
      trailNext -= dt;
      if (trailNext <= 0) {
        trailNext = 0.18 + Math.random() * 0.2;
        const B = beasts.wolf.g;
        drop(B.position.x + jitter(0.3), B.position.z + jitter(0.3), 0.07 + Math.random() * 0.08);
      }
    }
    for (const m of drops) {
      m.userData.t += dt;
      m.material.opacity = 0.85 * Math.max(0, 1 - Math.max(0, m.userData.t - 25) / 15);
    }
  }

  // --- snow ---
  // (1200 flakes always; in a snowstorm up to STORM_FLAKES more, blown hard sideways: 2026-12-06, Oleg, "add snowstorms")
  const FLAKES = 1200, STORM_FLAKES = 1800, ALL_FLAKES = FLAKES + STORM_FLAKES;
  const flakeTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d'), grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.8)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  })();
  const snowGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(ALL_FLAKES * 3), sv = new Float32Array(ALL_FLAKES);
  for (let i = 0; i < ALL_FLAKES; i++) {
    sp[i * 3] = (rnd() - 0.5) * 70;
    sp[i * 3 + 1] = rnd() * 28;
    // flakes fall in front of the house and behind it, never inside the open rooms
    sp[i * 3 + 2] = rnd() < 0.7 ? 4.2 + rnd() * 18 : -4.5 - rnd() * 14;
    sv[i] = 0.6 + rnd() * 0.8;
  }
  // (drawn from a copy: the flakes seen over the open rooms left out, the rest as they fall)
  const spOut = new Float32Array(ALL_FLAKES * 3);
  snowGeo.setAttribute('position', new THREE.BufferAttribute(spOut, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: flakeTex, size: 0.3, transparent: true, depthWrite: false, opacity: 0.9 }));
  snowGeo.setDrawRange(0, FLAKES);
  scene.add(snow);
  // the snowstorm's blowing snow: streams low over the ground, in front of the house and behind it
  const SPIN = 900, gp = new Float32Array(SPIN * 3), gv = new Float32Array(SPIN), gy = new Float32Array(SPIN);
  for (let i = 0; i < SPIN; i++) {
    gp[i * 3] = (rnd() - 0.5) * 70;
    gy[i] = rnd() * 1.5;
    gp[i * 3 + 2] = rnd() < 0.75 ? 4.2 + rnd() * 10 : -4.5 - rnd() * 8;
    gv[i] = 0.6 + rnd() * 0.8;
  }
  const spinGeo = new THREE.BufferGeometry();
  spinGeo.setAttribute('position', new THREE.BufferAttribute(gp, 3));
  const spin = new THREE.Points(spinGeo, new THREE.PointsMaterial({ map: flakeTex, size: 0.24, transparent: true, depthWrite: false, opacity: 0 }));
  spin.visible = false;
  scene.add(spin);
  // and its driving snow: streaks slanting with the wind, thick in front of the view
  const streakTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.translate(32, 32);
    g.rotate(0.36);
    g.scale(1, 0.13);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, 30, 0, Math.PI * 2);
    g.fill();
    return new THREE.CanvasTexture(c);
  })();
  const DRIVE = 5000, rp = new Float32Array(DRIVE * 3), rv = new Float32Array(DRIVE);
  for (let i = 0; i < DRIVE; i++) {
    rp[i * 3] = (rnd() - 0.5) * 60;
    rp[i * 3 + 1] = rnd() * 18;
    rp[i * 3 + 2] = rnd() < 0.8 ? 4.5 + rnd() * 16 : -4.5 - rnd() * 10;
    rv[i] = 0.7 + rnd() * 0.6;
  }
  const driveGeo = new THREE.BufferGeometry();
  const rpOut = new Float32Array(DRIVE * 3);
  driveGeo.setAttribute('position', new THREE.BufferAttribute(rpOut, 3));
  const drive = new THREE.Points(driveGeo, new THREE.PointsMaterial({ map: streakTex, size: 0.85, transparent: true, depthWrite: false, opacity: 0 }));
  drive.visible = false;
  scene.add(drive);
  // the draught through the broken window: a thin stream of flakes blowing toward the fire
  const DRAFT = 60, dp = new Float32Array(DRAFT * 3), dk = new Float32Array(DRAFT);
  for (let i = 0; i < DRAFT; i++) dk[i] = rnd();
  const draftGeo = new THREE.BufferGeometry();
  draftGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const draft = new THREE.Points(draftGeo, new THREE.PointsMaterial({ map: flakeTex, size: 0.22, transparent: true, depthWrite: false, color: 0xbfd8ff, opacity: 0.85 }));
  scene.add(draft);
  // and through the open door: a wider stream of flakes and streaks, low along the floor to the fire (2026-12-07)
  const DOOR_DRAFT = 110, ddp = new Float32Array(DOOR_DRAFT * 3), ddk = new Float32Array(DOOR_DRAFT);
  for (let i = 0; i < DOOR_DRAFT; i++) ddk[i] = rnd();
  const doorDraftGeo = new THREE.BufferGeometry();
  doorDraftGeo.setAttribute('position', new THREE.BufferAttribute(ddp, 3));
  const doorDraft = new THREE.Points(doorDraftGeo, new THREE.PointsMaterial({ map: flakeTex, size: 0.24, transparent: true, depthWrite: false, color: 0xd6e6ff, opacity: 0.9 }));
  doorDraft.visible = false;
  scene.add(doorDraft);
  const doorStreaks = new THREE.Points(doorDraftGeo, new THREE.PointsMaterial({ map: streakTex, size: 0.6, transparent: true, depthWrite: false, color: 0xffffff, opacity: 0.35 }));
  doorStreaks.visible = false;
  scene.add(doorStreaks);

  // --- each frame ---
  const camPos = new THREE.Vector3(0, 5, 34), camLook = new THREE.Vector3(0, 3, 0);
  // a flake in front of the house, seen over its open rooms from the camera: not drawn (they fell in front of the cut-away
  // wall, and read as snow falling indoors: two testers, 2026-12-19); the rest copied as they are
  const ROOMS = { l: A.lodgeL + 0.2, r: A.lodgeR - 0.2, top: 7.4, z: D / 2 };
  function outFlake(src, out, i) {
    const x = src[i * 3], y = src[i * 3 + 1], z = src[i * 3 + 2];
    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
    if (z <= ROOMS.z || camPos.z <= z) return;
    const k = (camPos.z - ROOMS.z) / (camPos.z - z), px = camPos.x + (x - camPos.x) * k, py = camPos.y + (y - camPos.y) * k;
    if (px > ROOMS.l && px < ROOMS.r && py > 0 && py < ROOMS.top) out[i * 3 + 1] = -60;
  }
  const SKY_DAY = new THREE.Color(0xa9bed6), SKY_NIGHT = new THREE.Color(0x0f1d3d), SKY_DUSK = new THREE.Color(0x6a5a7a);
  // (a snowstorm's sky: a flat pale grey by day, a murky blue-grey by night)
  const SKY_STORM = new THREE.Color(0xb7bec7), SKY_STORM_NIGHT = new THREE.Color(0x27324a);
  let clock = 0, first = true;

  function darkness(w) {
    const p = phaseOf(w.t);
    if (p.name === 'day') return 0;
    if (p.name === 'dusk') return p.k;
    if (p.name === 'night') return 1;
    return 1 - p.k;
  }

  // the ground under someone: the lodge's floor inside, the snow outside (their feet sink in a little), a step down at
  // the door
  const groundAt = (x) => 0.3 - 0.36 * THREE.MathUtils.smoothstep(x, A.lodgeR, A.lodgeR + 0.9);
  // which way someone faces: the way they go, turned a little toward the camera so their face shows, more when they
  // stand about (three-quarters on); Ana in her chair faces the room. (Turned while walking, the feet slide only toward
  // or away from the camera, where it doesn't show.)
  const TURN = { walk: 0.35, work: 0.25, idle: 0.95 };
  let frameDt = 0, anaWave = 0, waveReady = true, heroWork = { what: null, left: 0 };

  // (y: a floor other than the ground's, the attic's or a step of the stairs; yaw: a way to face other than along the
  // walking line, back toward the stairs or forward from them, turned the short way round)
  // (chill: a blue tinge, Luka frozen at no warmth left)
  function placePerson(g, x, { walking = false, dir = 1, cold = false, sit = false, frozen = false, chill = 0, z = WALK_Z, face = walking ? 'walk' : 'idle', y = null, yaw = null, afraid = false }) {
    // (the real Ana sits 10 cm lower, so her feet reach the floor from her chair: QA 2026-12-02 PEOPLE-4)
    // (2 cm higher now, and further forward (SIT_Z): her shins went through the seat and its front rail as she knitted:
    // 2026-12-20, Oleg, "when knitting ana's legs seem like merging with the chair")
    g.position.set(x, (y === null ? groundAt(x) : y) + (sit && g.userData.real ? 0.02 : 0), z);
    // (upright again after lying in bed)
    g.rotation.x = 0;
    g.rotation.z = 0;
    const u = g.userData;
    let want = sit ? 0 : (dir > 0 ? 1 : -1) * (Math.PI / 2 - TURN[face]);
    if (yaw !== null) {
      want = yaw;
      if (u.yaw !== undefined) while (want - u.yaw > Math.PI) want -= 2 * Math.PI;
      if (u.yaw !== undefined) while (u.yaw - want > Math.PI) want += 2 * Math.PI;
    }
    u.yaw = u.yaw === undefined || frozen ? want : u.yaw + (want - u.yaw) * Math.min(1, frameDt * 7);
    g.rotation.y = u.yaw;
    // how fast they move (for the walk's pace), smoothed
    const sp = u.lastX === undefined || frameDt <= 0 ? 0 : Math.hypot(x - u.lastX, z - (u.lastZ ?? z)) / frameDt;
    u.lastX = x;
    u.lastZ = z;
    u.speed = (u.speed || 0) + (Math.min(sp, 12) - (u.speed || 0)) * Math.min(1, frameDt * 12);
    const b = g.userData.body;
    b.position.y = g.userData.real ? 0 : sit ? -0.45 : walking ? Math.abs(Math.sin(clock * 9)) * 0.08 : 0;
    // (a shiver, harder when freezing: cold is chilled()'s level, the same rule for all three, 2026-12-07; at no warmth
    // left too, now that there's no Frozen any more: 2026-12-08)
    b.position.x = cold && !frozen ? Math.sin(clock * 60) * (cold >= 2 ? 0.03 : 0.018) : 0;
    // (the wolf at the house: shaking with fear, whatever they do: 2026-12-08, Oleg, "they should be shaking")
    if (afraid) b.position.x = Math.sin(clock * 55) * 0.035 + Math.sin(clock * 23) * 0.012;
    const blue = frozen ? 0.65 : chill;
    g.userData.mats.forEach((m) => {
      if (!m.userData.base) m.userData.base = m.color.clone();
      m.color.copy(m.userData.base).lerp(new THREE.Color(0x9fc4ff), blue);
    });
  }

  // where someone stands: on their floor, or on the stairs (back from the walking line to their foot, up them along the
  // back wall and forward again at the top, or the other way down: the rules move people along x only, over the same time)
  function stance(p) {
    let x = p.x, y = p.floor ? ATTIC_Y : null, z = WALK_Z, yaw = null;
    if (p.stairs) {
      // (a stairs step with no t: at its start, not nowhere)
      const S = CFG.stairs, t = Number.isFinite(p.stairs.t) ? p.stairs.t : 0, up = p.stairs.up, a = 0.21, b = 0.79;
      const from = up ? S.foot : S.top, to = up ? S.top : S.foot, y0 = up ? FLOOR : ATTIC_Y, y1 = up ? ATTIC_Y : FLOOR;
      if (t < a) { x = from; y = y0; z = WALK_Z + (STAIR_Z - WALK_Z) * (t / a); yaw = Math.PI; }
      else if (t < b) { const k = (t - a) / (b - a); x = from + (to - from) * k; y = y0 + (y1 - y0) * k; z = STAIR_Z; }
      else { x = to; y = y1; z = STAIR_Z + (WALK_Z - STAIR_Z) * ((t - b) / (1 - b)); yaw = 0; }
    }
    return { x, y, z, yaw };
  }
  // lying in a bed (2026-12-05, Oleg: everyone sleeps in a bed): curled on their side under a quilt, head on the pillow
  // (the bed's left end), face to the room. (On the back, Ana's idle arm stuck up and through the bed.)
  // head: from their feet to the middle of their head (the head bone is at the neck); half: half their thickness lying on
  // a shoulder; from: where the quilt starts, under the chin
  // (a little sunk into the mattress and pillow, so a hand of their standing pose stays under the quilt)
  // (Ana's stoop makes her shorter than her neck's height says, and her hand reaches forward: she lies a little further
  // back, z)
  const SLEEP = { hero: { head: 1.75, half: 0.2, from: -0.42, z: -0.12 }, ana: { head: 1.5, half: 0.18, from: -0.4, z: -0.24 },
    pip: { head: 1.1, half: 0.18, from: -0.26, z: -0.12 } };
  // (asleep they lie still, held at this moment of their idle, in seconds: a calm one, arms down: 2026-12-13, Oleg)
  const SLEEP_POSE = { hero: 0, ana: 0, pip: 0 };
  const LIE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1)));
  // (the quilt: the bed's own patchwork blanket draped over them as they lie, pulled up from the foot as they lie down,
  // rising a little as they breathe: src/view/quilt.js; it was a red half-cylinder: 2026-12-12, Oleg, "looks like a red
  // cylinder")
  const quilts = {};
  for (const who of ['hero', 'ana', 'pip']) {
    quilts[who] = makeQuilt();
    scene.add(quilts[who].mesh);
  }
  function lieIn(g, who, spotId) {
    const s = CFG.spots.find((p) => p.id === spotId), d = SLEEP[who], top = (s.floor ? ATTIC_Y : FLOOR) + 0.55;
    g.position.set(s.x - 0.64 + d.head, top + d.half, SPOT_Z[spotId] + d.z);
    g.quaternion.copy(LIE);
    g.userData.body.position.set(0, 0, 0);
    g.userData.lastX = undefined;
    quilts[who].lay(g, { x: s.x, y: top, z: SPOT_Z[spotId] }, d.from, { len: d.head + 0.1, half: d.half, feet: d.head - 0.64 }, frameDt);
  }

  // where someone stands for a job there (2026-12-05): behind the table facing the room to eat, beside the water barrel to
  // drink, close to the pot to stir it; else null (their place on the walking line)
  const POT = { x: A.hearth - 0.42, y: FLOOR + 1.12, z: -2.05 };
  // (the last aim, held through the shot and a moment after: at the shot the task ends, and he turned square to the camera
  // with the rifle still up: 2026-12-22, Oleg, "at the the time of firing he starts facing the camera and holds the rifle
  // weirdly")
  let aimSpot = null;
  function jobSpot(p) {
    const id = p.task && p.task.id, how = p.task && p.task.how;
    if (p === curW.hero && !p.task && aimSpot && heroWork.what === 'shoot' && heroWork.left > 0) return aimSpot;
    // (at the door, opening or shutting it: facing it square, from whichever side they're on)
    // (shut or open away from them: square to the doorway; open towards them: at its free edge, turned to it)
    if (id === 'door') {
      const side = p.x < A.door ? -1 : 1, gap = doorGap(curW, curWho(p)), x = A.door + side * gap;
      if (gap < 1) return { x, z: gap < 0.3 ? 1.3 : 1.5, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2 };
      return { x, z: 0.95, yaw: Math.atan2(A.door + side * 1.1 - x, 0.4 - 0.95) };
    }
    if (id === 'table' && how === 'serve') return { x: A.table, z: -1.1, yaw: 0 };
    // (in front of the barrel in its corner by the fire, off the hearth stone)
    if (id === 'barrel') return { x: A.barrel + 0.1, z: -1.85, yaw: 0.25 };
    // (building and boarding: up to the piece, facing it, hammering at it: he hammered sideways at the air, Oleg 2026-12-05)
    // (searching the hunter's cabin: at its door, facing it)
    if (id === 'cabin') return { x: A.cabin, z: -0.95, yaw: Math.PI };
    // (chopping at the fallen pine: a step back off the path, to the section lying behind it, side-on to it as before)
    // (at the same reach on either side, so his axe lands on it: from the right he stood among the stacked logs, chopping
    // the snow beside it)
    if (id === 'pine' && how === 'chop') {
      const side = p.x < A.pine - 0.4 ? -1 : 1;
      return { x: A.pine - 0.4 + side * 0.77, z: CHOP_Z, yaw: -side * (Math.PI / 2 - TURN.work) };
    }
    // (aiming: square at the animal, wherever it stands back from the path)
    if (how === 'shoot' && (id === 'wolf' || id === 'deer')) {
      const t = curW[id];
      // (side-on to it, turned a little to the camera, as he walks)
      aimSpot = { x: p.x, z: WALK_Z, yaw: (Math.sign(t.x - p.x) || 1) * (Math.PI / 2 - TURN.walk), at: id };
      return aimSpot;
    }
    // (and the bench's small jobs: scrap, the lockpick, the knife: 2026-12-22, QA SENSES-1, he stood idle at them)
    if (how === 'build' || how === 'board' || how === 'rifle' || BENCH_JOBS.has(how)) {
      if (id === 'window') return { x: A.window + 0.4, z: -2.4, yaw: Math.atan2(-0.4, -0.9) };
      if (id === 'workbench') { const bs = benchAt(curW); return { x: benchX(curW) + 0.5, z: (bs ? SPOT_Z[bs.id] : -1.6) + 1.25, y: bs && bs.floor ? ATTIC_Y : null, yaw: Math.atan2(-0.5, -1.25) }; }
      const s = id && id.startsWith('spot:') && CFG.spots.find((q) => q.id === id.slice(5));
      if (s) return { x: s.x + 0.55, z: SPOT_Z[s.id] + 1.25, y: s.floor ? ATTIC_Y : null, yaw: Math.atan2(-0.55, -1.25) };
    }
    // (lighting and feeding the fire: kneeling at it, facing it, left of the pot: they faced the room, Oleg 2026-12-05)
    if (how === 'light' || how === 'feed') return { x: A.hearth - 0.45, z: -1.15, yaw: Math.atan2(0.45, -2.3 + 1.15) };
    // (a step back from the fire, off the hearth stone, turned to the pot: on the stone they stood too close to the fire,
    // Oleg 2026-12-05; and from the moment they start, not after a kneel at the walking line)
    if (p.tend || how === 'pot' || how === 'cook') return { x: POT.x + 1.0, z: -1.05, yaw: Math.atan2(-1.0, POT.z + 1.05) };
    return null;
  }
  // (eased over from the walking line and back, so they don't jump)
  // (a place that isn't a number is never eased to, and one gone bad is snapped back: once NaN, someone stayed drawn nowhere
  // for good, Ana in the film of 2026-12-19)
  function ease(g, x, z, snap) {
    const u = g.userData;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (snap || !Number.isFinite(u.ex) || !Number.isFinite(u.ez)) { u.ex = x; u.ez = z; return; }
    const k = Math.min(1, frameDt * 6);
    u.ex += (x - u.ex) * k;
    u.ez += (z - u.ez) * k;
  }
  // Ana's and Pip's footfalls on their walk's beats, as Luka's (snow outside, boards in), fainter the further they are from
  // the middle of the view (2026-12-13, Oleg: "pip and ana are not making footstep sounds")
  const WALKING = new Set(['run', 'walk', 'carry', 'shiverRun', 'shiverWalk']);
  // (how much of a sound at x reaches the view: all within 7 m of its middle, none past 16 m)
  const nearView = (x) => Math.max(0, Math.min(1, 1 - (Math.abs(x - camera.position.x) - 7) / 9));
  function footfalls(r, who, x, floor) {
    for (let n = r.beat(); n > 0; n--) {
      if (!WALKING.has(r.doing())) continue;
      sound.step(!floor && (x > A.lodgeR + 0.2 || x < A.lodgeL), who, nearView(x));
    }
  }
  // a person's motion for what they're doing, beyond walking (2026-12-05: Ana and Pip have their own now): stirring the
  // pot, eating, drinking, tending the fire, Pip's snow scooping; and the props it takes
  // (a handful of snow, very thirsty outside: first bent down reaching for it (the fire's tend, Pip's scoop), then eaten
  // from the hand: 2026-12-22, Oleg, it wasn't to be seen)
  const snowMotion = (p, who) => (p.snowEat > CFG.snowEat.sec - CFG.snowEat.bend ? (who === 'pip' ? 'scoop' : 'tend') : 'snowEat');
  function jobMotion(p, who) {
    const how = p.task && p.task.how;
    if (p.sleep) return 'idle';
    if (p.snowEat > 0) return snowMotion(p, who);
    // (putting the snow or the hare in and stirring: one motion, no kneel first: Oleg, 2026-12-05)
    if (p.tend || how === 'pot' || how === 'cook') return 'stir';
    if (how === 'serve') return 'eat';
    if (how === 'drink') return 'drink';
    if (how === 'fetch') return 'scoop';
    if (how === 'light' || how === 'feed') return 'tend';
    if (how === 'opendoor' || how === 'shut') return doorMotion(p, how);
    return null;
  }
  // (the door's motion played on for a moment after the job, for Ana and Pip, unless they walk off)
  const doorAfter = { ana: { m: null, t: 0 }, pip: { m: null, t: 0 } };
  function withDoorAfter(key, p, motion, dt) {
    const a = doorAfter[key];
    if (motion === 'push' || motion === 'pull') { a.m = motion; a.t = 0.5; return motion; }
    a.t = p.walking ? 0 : a.t - dt;
    return motion || (a.t > 0 ? a.m : null);
  }
  // opening the door: a push (it swings away from them); shutting it: a pull if it swung away from them, a push if it swung
  // their way (2026-12-05, Oleg: door motions for everyone, from either side)
  let doorSide = 'in', curW = null;
  // (who a person is, for the rules that ask: their key in the world)
  const curWho = (p) => (p === curW.hero ? 'hero' : p === curW.ana ? 'ana' : 'pip');
  const doorMotion = (p, how) => (how === 'opendoor' || (doorSide === 'out') === (p.x > A.door) ? 'push' : 'pull');
  // the spoon pointed from the hand into the pot, whatever the stirring motion does with the arm (Luka, Ana and Pip reach
  // it at different heights)
  const _sp = new THREE.Vector3(), _sq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);
  // (and long enough to reach it from a step back: a long ladle, its bowl in the pot)
  const _ws = new THREE.Vector3();
  function aimSpoon(sp) {
    if (!sp || !sp.visible) return;
    const u = sp.userData;
    if (!u.s0) { u.s0 = sp.scale.clone(); u.w0 = sp.getWorldScale(_ws).y; }
    sp.parent.updateMatrixWorld(true);
    sp.getWorldPosition(_sp);
    const to = new THREE.Vector3(POT.x, POT.y + 0.12, POT.z).sub(_sp), d = to.length();
    _sq.setFromUnitVectors(DOWN, to.normalize());
    sp.parent.getWorldQuaternion(_pq);
    sp.quaternion.copy(_pq.invert().multiply(_sq));
    const k = THREE.MathUtils.clamp(d / (0.7 * u.w0), 0.6, 2.6);
    sp.scale.set(u.s0.x, u.s0.y * k, u.s0.z);
  }
  function props(key, r, motion) {
    if (!r || !real.cups) return;
    if (real.snowballs && real.snowballs[key]) real.snowballs[key].visible = motion === 'snowEat';
    if (real.cups[key]) real.cups[key].visible = motion === 'drink';
    if (real.spoons[key]) real.spoons[key].visible = motion === 'stir';
    // (the drinking motion is longer than a drink: played to fit it)
    if (motion === 'drink') r.rate(r.length() / CFG.meal.drinkSec);
    // (the door's push or pull at a lively but natural pace, playing on a moment after the short job)
    if (motion === 'push' || motion === 'pull') r.rate(r.length() / 0.9);
  }

  let lastW = null;
  function update(w, dt) {
    lastW = w;
    clock += dt;
    doorSide = w.door.side;
    curW = w;
    // (a quilt stays laid while its sleeper's in bed: it's pulled up once, as they lie down)
    for (const who of ['hero', 'ana', 'pip']) if (!(who === 'hero' ? w.hero : w[who]).sleep) quilts[who].hide();
    frameDt = dt;
    const d = darkness(w), ph = phaseOf(w.t);
    const sky = ph.name === 'dusk' ? SKY_DAY.clone().lerp(SKY_DUSK, Math.min(1, d * 2)).lerp(SKY_NIGHT, Math.max(0, d * 2 - 1))
      : SKY_DAY.clone().lerp(SKY_NIGHT, d);
    // (a snowstorm greys the sky and dims the sun: no hard shadows under it)
    const sk = w.storm ? w.storm.k : 0;
    // (a cloudy spell greys the sky a little and dims the sun: 2026-12-07)
    const cl = w.weather ? w.weather.c : 0;
    if (cl > 0) sky.lerp(SKY_STORM.clone().lerp(SKY_STORM_NIGHT, d), cl * 0.35);
    if (sk > 0) sky.lerp(SKY_STORM.clone().lerp(SKY_STORM_NIGHT, d), sk * 0.8);
    scene.background.copy(sky);
    scene.fog.color.copy(sky);
    hemi.intensity = (1.1 - d * 0.6) * (1 - 0.2 * sk) * (1 - 0.1 * cl);
    hemi.color.set(d > 0.5 ? 0x6f86c0 : 0xdfe9ff);
    sun.intensity = (1.6 - d * 1.0) * (1 - 0.7 * sk) * (1 - 0.4 * cl);
    sun.color.set(d > 0.5 ? 0x9fb4ff : 0xfff3e0);
    renderer.toneMappingExposure = 1 + d * 0.15;
    world.setNight(d);
    world.setStorm(w.storm ? w.storm.k : 0);

    // the fire and the rooms' warm light
    // (the draught: the window unboarded, the door open: the flames roar, taller, flickering fast and leaning away from the
    // wind, as the fire eats its wood the faster: 2026-12-07, Oleg)
    const lit = w.fire.lit, roar = lit ? Math.min(1, (fireLeak(w) - 1) / 2.3) : 0, fs = 1 + roar * 1.7;
    const size = lit ? (0.45 + Math.min(1, w.fire.fuel / CFG.fire.cap) * 0.7) * (1 + 0.32 * roar) : 0;
    const flick = 1 + Math.sin(clock * 13 * fs) * (0.08 + 0.07 * roar) + Math.sin(clock * 7.3 * fs) * (0.06 + 0.05 * roar);
    // (the logs stay in the fireplace; the flames grow with the fuel, flicker, and lean away from the draught)
    world.embers.visible = lit;
    flames.forEach((f, i) => {
      f.visible = lit;
      f.scale.set(size * flick, size * (flick + Math.sin(clock * (9 + i * 2.3) * fs + i) * (0.12 + 0.12 * roar)), size * flick);
      f.rotation.z = roar > 0 ? 0.12 + 0.38 * roar + Math.sin(clock * 5 * fs + i) * (0.06 + 0.08 * roar) : Math.sin(clock * 3 + i) * 0.05;
    });
    fireLight.intensity = lit ? (7 + 12 * w.house) * flick * size : 0;
    roomGlow.forEach((l) => { l.intensity = lit ? 7 * w.house * (0.6 + d * 0.6) : 0; });
    doorSpill.intensity = lit && d > 0.3 ? 12 * w.house : 0;
    postLight.intensity = d > 0.3 ? 10 * d : 0;
    // (the lantern's glass glows only when it's lit: QA 2026-12-02 WORLD-8, it glowed all day)
    world.lantern.material.emissiveIntensity = d > 0.3 ? 1.5 : 0;
    // (the pot only while melting or cooking: the water goes into the barrel)
    pot.visible = w.pot.snow > 0 || w.pot.stewT >= 0;
    // the water barrel's level, and the food in store on the table: a bowl for each stew portion, the cans beside
    world.barrel.water.visible = w.store.water > 0;
    // (near the rim, rising to it as there's more: the game's camera looks in only a little from above)
    world.barrel.water.position.y = 0.62 + Math.min(1, w.store.water / 8) * 0.24;
    world.table.bowls.forEach((m, i) => { m.visible = i < w.store.stew; });
    world.table.cans.forEach((m, i) => { m.visible = i < w.store.cans; });
    // the stew in the pot while it cooks, steaming (done, its 3 portions go into the store)
    world.stewTop.visible = potSteam.visible = w.pot.stewT >= 0;
    if (potSteam.visible) {
      pot.getWorldPosition(potSteam.position);
      potSteam.position.y += 0.22;
      puff(potSteam, 0.6);
    }
    // the stairs: broken treads till Luka mends them (2026-12-07); their tap box only while there's mending to do
    world.stairs.mended.visible = !!w.stairsFixed;
    world.stairs.broken.visible = !w.stairsFixed;
    world.stairs.box.visible = !w.stairsFixed;
    // the snares: their bundle of stakes by the path from the start, the set line after, the night's catch by the loops
    // (broken: the line gone, the stakes lying in their bundle again till they're repaired: 2026-12-07)
    world.snares.bundle.visible = !w.snares.set || !!w.snares.broken;
    world.snares.set.visible = w.snares.set && !w.snares.broken;
    world.snares.caught.forEach((m, i) => { m.visible = w.snares.set && i < w.snares.catch; });

    // the house's things
    storeLogs.forEach((l, i) => { l.visible = i < w.store.logs; });
    storeFirewood.forEach((f, i) => { f.visible = i < w.store.firewood; });
    boards.forEach((b) => { b.visible = w.window; });
    leaning.forEach((b) => { b.visible = !w.window; });
    drift.visible = w.drift > 0;
    drift.scale.set(3 * (0.35 + 0.65 * w.drift), 2.6 * w.drift + 0.05, 3);
    // the workbench on the spot it's built on (the player's pick: 2026-12-22, Oleg), appearing piece by piece while he
    // builds it, then for good
    const bt = w.hero.task, bPlan = w.plan && w.plan.item === 'workbench' && bt && bt.id === `spot:${w.plan.spot}` ? w.plan.spot : null;
    const building = bPlan ? Math.min(1, bt.t / bt.sec) : 0;
    const bs = w.workbench ? benchAt(w) : building > 0 ? CFG.spots.find((s) => s.id === bPlan) : null;
    benchBuilt.visible = !!bs;
    if (bs) benchBuilt.position.set(bs.x, bs.floor ? ATTIC_Y - FLOOR : 0, SPOT_Z[bs.id]);
    world.benchParts.forEach((p, i) => { p.visible = !!w.workbench || i < Math.ceil(building * world.benchParts.length); });
    // the build spots: the gold plate while something can be built there (the workbench downstairs first), then the piece
    // chosen, appearing piece by piece as he builds it, standing for good once built
    for (const s of CFG.spots) {
      const v = world.spots[s.id], id = `spot:${s.id}`;
      const t = w.hero.task && w.hero.task.id === id ? Math.min(1, w.hero.task.t / w.hero.task.sec) : 0;
      const making = t > 0 && w.plan ? w.plan.item : null, built = w.spots[s.id];
      v.plate.visible = spotBuildable(w, s.id) && !making;
      for (const [item, it] of Object.entries(v.items)) {
        const on = built === item || making === item;
        it.group.visible = on;
        if (on) it.parts.forEach((p, i) => { p.visible = built === item || i < Math.ceil(t * it.parts.length); });
      }
    }
    woodLogs.forEach((l, i) => { l.visible = i < w.wood; });
    crate.visible = w.crate.shown && !w.crate.taken;

    // people
    const h = w.hero;
    // (startled at the sight of the wolf: his job waits, his tool down, turned to it, crouching back: 2026-12-06, Oleg)
    const startled = h.startle > 0;
    // (supper: a bowl in everyone's hands while they eat; Luka's only if he's home, downstairs and free)
    // (eating: his bowl while he eats at the table, nothing in his hands after: 2026-12-05, Oleg)
    const lukaEats = h.task && h.task.how === 'serve';
    const st = stance(h), hj = jobSpot(h);
    ease(hero, hj ? hj.x : st.x, hj ? hj.z : st.z, !hj && (h.walking || h.stairs));
    const hx = hero.userData.ex, hz = hero.userData.ez, hy = hj && hj.y ? hj.y : st.y, hyaw = hj && !startled ? hj.yaw : st.yaw;
    // (the wolf at the house, and he's in: afraid, 2026-12-08)
    // (shaking only while it growls: 2026-12-08, Oleg)
    const lukaAfraid = wolfKeepsIn(w, h) && wolfGrowls(w) && !h.sleep;
    placePerson(hero, hx, { walking: h.walking || (!!h.task && !startled), dir: h.dir, cold: chilled(w, 'hero'), chill: h.warmth <= 0 ? 0.35 : 0,
      face: h.walking ? 'walk' : h.task && !startled ? 'work' : 'idle', y: hy, z: hz, yaw: hyaw, afraid: lukaAfraid });
    if (h.sleep) lieIn(hero, 'hero', h.sleep);
    // (nothing in his arms: what he gathers goes into his backpack, shown in the inventory: 2026-12-05, Oleg, "luka
    // carrying items with both hands is not looking good")
    const load = null, how = h.task && !startled && h.task.how;
    // (chopping and splitting swing the axe, boarding and building the hammer, scooping snow and clearing the drift the
    // shovel; other work keeps the greybox's nod)
    const toolNow = how === 'chop' || how === 'split' ? 'axe' : how === 'board' || how === 'build' || how === 'rifle' || how === 'repair' || BENCH_JOBS.has(how) ? 'hammer'
      : how === 'scoop' || how === 'clear' ? 'shovel' : null;
    // (lighting and feeding the fire, the pot and the crate: crouched, a log in hand at the fire; shutting the door: a shove)
    // (and the food jobs: cooking at the hearth, setting and checking the snares: QA 2026-12-05c PEOPLE-3)
    // (taking meat from a shot animal and searching the cabin: crouched too; shooting: his shotgun motion)
    const handsNow = ['light', 'feed', 'open', 'set', 'check', 'take', 'skin', 'search'].includes(how) ? 'tend' : how === 'shoot' ? 'shoot' : how === 'shut' || how === 'opendoor' ? doorMotion(h, how) : null;
    // (no rocking back and forth any more: every job has its own motion now; 2026-12-05, Oleg)
    // (but the shot's kick: a jolt back, gone in a moment)
    kickT = Math.max(0, kickT - dt);
    hero.userData.body.rotation.x = -0.14 * Math.sin((kickT / SHOOT.kick) * Math.PI) * (kickT > 0 ? 1 : 0);
    // (the shovel leaning by the drift is the one he takes up to clear it)
    shovel.visible = w.drift > 0 && !(real.shovel && how === 'clear');
    if (real.hero) {
      // (the hammering made with Text to Motion barely moves; the strong chop swing, with the hammer in hand, reads better;
      // he jogs from place to place: at his size the game's pace is a jog, and the walk's feet would skate)
      // (a quick job, shutting the door or tipping snow in the pot, is over in half a second: its motion plays on for a
      // moment after, unless he walks off)
      // (and between two scoops or two logs the job is over for a moment: the swing carries on through it, tool in hand,
      // instead of starting again from the top)
      // (boarding and building: his own hammering motion, made 2026-12-05 for Oleg's "a build animation with a hammer")
      const work = toolNow === 'shovel' ? 'shovel' : toolNow === 'hammer' ? 'hammer' : toolNow ? 'chop' : handsNow;
      // (at the fire the kneel ends with the job, as Ana's and Pip's do: it went on as he walked away, Oleg 2026-12-05)
      // (after the shot, the motion plays on as he lowers the gun)
      if (work) heroWork = { what: work, tool: toolNow, how, left: toolNow ? 0.3 : how === 'light' || how === 'feed' ? 0 : how === 'opendoor' || how === 'shut' ? 0.5 : how === 'shoot' ? SHOOT.after : 1.1 };
      else heroWork.left = h.walking || startled ? 0 : heroWork.left - dt;
      const doingWork = work || (heroWork.left > 0 ? heroWork.what : null), toolShown = toolNow || (heroWork.left > 0 ? heroWork.tool : null);
      // (a handful of snow, very thirsty outside: the eating motion, nothing in hand: 2026-12-22, Oleg)
      const lukaJob = h.sleep ? 'idle' : h.snowEat > 0 ? snowMotion(h, 'hero') : h.tend || ['serve', 'drink', 'pot', 'cook'].includes(how) ? jobMotion(h, 'hero') : null;
      // (the wolf in sight: towards it a careful walk instead of his jog; standing about, a wary crouch; at first sight, the
      // startle, its flinch played a little quick to fit the stop)
      const wary = h.scared > 0 && !inside(h.x) && !h.floor && !(h.order && h.order.flee);
      // (a wish granted: a cheer, both hands up: 2026-12-07, Oleg, Meshy's 'Cheer with Both Hands Up', as Pip's)
      // (freezing: hugging himself, shivering, standing or on his way to the fire: 2026-12-08, Oleg)
      const lukaShivers = freezingCold(h) && !h.sleep && real.hero.has('shiver');
      // (indoors he walks on his own; sent by the player, or by a need at its worst, he runs: 2026-12-08, Oleg; afraid of
      // the wolf at the house, standing about, he hugs himself, shaking)
      const lukaStrolls = inside(h.x) && !(h.order && (h.mine || h.order.rush || h.order.flee));
      const lukaDoes = startled ? 'startle' : lukaJob || doingWork || (h.cheer > 0 ? 'cheer' : h.walking ? (h.creep ? 'walk' : load ? 'carry'
        : lukaStrolls ? (lukaShivers ? 'shiverWalk' : 'walk') : lukaShivers ? 'shiverRun' : 'run')
        : wary ? 'wary' : load ? 'hold' : lukaShivers || (lukaAfraid && real.hero.has('shiver')) ? 'shiver' : 'idle');
      // (asleep: still, in a quiet moment of his idle: 2026-12-13; eyes shut: 2026-12-20)
      if (h.sleep) real.hero.hold('idle', SLEEP_POSE.hero);
      // (shooting: his body still in a calm stance, side-on to the target, the hold alone raising the rifle, keeping it up
      // through the shot and lowering it; the aiming motion turned his whole body round to the camera as it raised the
      // rifle, and played on after the shot: 2026-12-22, Oleg, "luka animation while shooting is still not good")
      else real.hero.act(lukaDoes === 'shoot' ? 'idle' : lukaDoes, startled ? 0.12 : lukaDoes === 'wary' ? 0.4 : 0.25, startled ? 0.45 : lukaDoes === 'wary' ? 1.9 : 0);
      real.hero.sleepEyes(!!h.sleep);
      // (Ana's jacket, once she's sewn it: his red coat the deer hide's brown: 2026-12-20, Oleg)
      if (!!w.jacket.done !== jacketOn) {
        jacketOn = !!w.jacket.done;
        repaint(real.hero, jacketOn ? COAT : JACKET, jacketOn ? JACKET : COAT);
      }
      if (lukaDoes === 'startle') real.hero.rate(1.25);
      if (lukaDoes === 'wary') real.hero.rate(0);
      props('hero', real.hero, lukaJob || (doingWork === 'push' || doingWork === 'pull' ? doingWork : null));
      // (the shovel's dig, one for every two scoops of snow, so it lands as the snow comes up)
      if (doingWork === 'shovel') real.hero.rate(2.97 / (2 * CFG.gather.snowSec));
      // (the shot fired as the aiming ends: the motion played so its recoil comes then)

      if (real.gun) real.gun.visible = doingWork === 'shoot';
      if (real.backGun) real.backGun.visible = !!h.gun && doingWork !== 'shoot' && !h.sleep;
      if (real.knife) real.knife.visible = how === 'skin';
      if (real.beltKnife) real.beltKnife.visible = !!h.knife && how !== 'skin' && !h.sleep;
      if (real.log) real.log.visible = how === 'light' || how === 'feed';
      real.hero.pace(hero.userData.speed * Math.cos(TURN.walk) / hero.scale.x);
      if (real.axe) real.axe.visible = toolShown === 'axe';
      world.blockAxe.visible = toolShown !== 'axe';
      if (real.hammer) real.hammer.visible = toolShown === 'hammer';
      if (real.shovel) real.shovel.visible = toolShown === 'shovel';
      real.hero.mixer.update(dt);
      if (real.shovel && real.shovel.visible) gripShovel(real.hero, real.shovel);
      // (a hunter's hold, blended in as he raises it and out as he lowers it: 2026-12-21, Oleg)
      if (real.gun && real.gun.visible) {
        // (raised over 0.45 s from the start of the aim; lowered over the last of the time after the shot)
        const aiming = h.task && h.task.how === 'shoot', ease = (x) => x * x * (3 - 2 * x);
        const k = aiming ? ease(Math.min(1, h.task.t / 0.45)) : ease(Math.min(1, Math.max(0, heroWork.left) / SHOOT.lower));
        const tgt = (h.task && h.task.id) || (aimSpot && aimSpot.at) || 'wolf', tb = beasts[tgt] ? beasts[tgt].g.position : beasts.wolf.g.position;
        aimArms(real.hero, _aim.set(tb.x - hero.position.x || 1, 0, (tb.z - hero.position.z) * 0.3), k);
        gripGun(real.hero, real.gun);
      }
      // the sounds of his motions, on their beats: his feet (snow outside, boards inside), the axe or hammer, the shovel,
      // a log on the fire, the shove at the door
      // (fainter the further he is from the middle of the view, as Ana's and Pip's: his steps in the snow went on full while
      // the view was on Ana in the house: 2026-12-22, Oleg)
      const heard = nearView(h.x);
      for (let n = real.hero.beat(); n > 0; n--) {
        if (heard <= 0.02) break;
        const doing = real.hero.doing();
        // (snow from the doorway out, by the floor's own edge, not the rules' line 0.4 inside: QA 2026-12-05 SOUND-1)
        if (doing === 'run' || doing === 'carry' || doing === 'walk' || doing === 'shiverRun' || doing === 'shiverWalk') sound.step(!h.floor && (h.x > A.lodgeR + 0.2 || h.x < A.lodgeL), 'hero', heard);
        // (the job's kind remembered: the swing plays on a moment after a log is split; QA 2026-12-02 SOUND-1)
        else if (doing === 'chop') sound.hit((how || heroWork.how) === 'split' ? 'split' : 'axe', heard);
        else if (doing === 'hammer') sound.hit('hammer', heard);
        // (a hand's beat only while the job is on: after feeding, the motion plays on a moment with empty hands; QA
        // 2026-12-05 SOUND-2)
        else if (doing && (doing !== 'tend' || handsNow)) sound.hit(doing, heard);
      }
    }
    // (what he carries is set down while he swings a tool: it would float in front of him)
    const shown = real.hero && (toolNow || handsNow || (heroWork.left > 0 && heroWork.what)) ? null : load;
    loadLogs.forEach((l, i) => { l.visible = !!shown && shown.kind === 'logs' && i < shown.n; });
    loadSnow.forEach((b, i) => { b.visible = !!shown && shown.kind === 'snow' && i < shown.n; });
    // (standing with snow his arms open wide, palms up: a snowball sits in each palm, instead of two balls floating
    // between his hands (QA 2026-12-05b PEOPLE-1) or one flattened armful that read as a plate (Oleg, 2026-12-05))
    const holdSnow = !!shown && shown.kind === 'snow' && real.hero && real.hero.doing() === 'hold';
    if (holdSnow) {
      const body = hero.userData.body;
      hero.updateMatrixWorld(true);
      const l = body.worldToLocal(real.hero.lhand.getWorldPosition(new THREE.Vector3()));
      const r = body.worldToLocal(real.hero.hand.getWorldPosition(new THREE.Vector3()));
      // (one snowball: in the right palm; two: one in each)
      const palms = shown.n > 1 ? [r, l] : [r];
      loadSnow.forEach((b, i) => {
        const p = palms[i] || r;
        b.position.set(p.x, p.y + 0.1, p.z + 0.03);
        b.scale.setScalar(0.5);
        b.rotation.y = 0;
      });
    } else if (loadSnow[0].scale.y !== 1) {
      loadSnow.forEach((b, i) => { b.position.set(0, 0.82 + i * 0.26, 0.4); b.scale.setScalar(1); b.rotation.y = 0; });
    }
    // (the crate's cans come home in the same sack)
    loadScrap.visible = !!shown && (shown.kind === 'scrap' || shown.kind === 'cans');
    loadMeat.forEach((m, i) => { m.visible = !!shown && shown.kind === 'meat' && i < shown.n; });
    // (Ana sits only in her rocking chair once it's built, and only while she's at it; else she stands, or walks where
    // the player sends her: 2026-12-05, Oleg)
    // (seated only when knitting in her chair: her action now, 2026-12-05, Oleg)
    // (her rocking chair on whichever spot it's built: she sits in it 0.56 in front of the spot's middle, upstairs too)
    const knitAt = w.ana.knit ? CFG.spots.find((s) => s.id === w.ana.knit) : null;
    const anaSeated = !!knitAt && w.spots[knitAt.id] === 'rocker' && !w.ana.walking && !w.ana.sleep;
    const as = stance(w.ana), aj = jobSpot(w.ana);
    // (by the door, a step further forward: the open door lies along its hinge line, z 0.4, right where she walks, and she
    // went through it, open in or out: 2026-12-22, Oleg, "ana's body is merging with the door when she is walking by opened
    // door either way. doesnt happen for luka and pip")
    const anaWalkZ = 0.35 + (ANA_DOOR_Z - 0.35) * Math.max(0, Math.min(1, ANA_DOOR_NEAR + 1 - Math.abs(w.ana.x - A.door)));
    ease(ana, anaSeated ? knitAt.x : aj ? aj.x : as.x, anaSeated ? SPOT_Z[knitAt.id] + SIT_Z : aj ? aj.z : w.ana.stairs ? as.z : anaWalkZ, !aj && !anaSeated && (w.ana.walking || w.ana.stairs));
    if (w.ana.sleep) lieIn(ana, 'ana', w.ana.sleep);
    const anaAfraid = wolfKeepsIn(w, w.ana) && wolfGrowls(w) && !w.ana.sleep;
    if (!w.ana.sleep) placePerson(ana, ana.userData.ex, { sit: anaSeated, walking: w.ana.walking, dir: w.ana.dir, cold: chilled(w, 'ana'), z: ana.userData.ez, y: anaSeated ? (knitAt.floor ? ATTIC_Y : null) : aj && aj.y ? aj.y : as.y, yaw: aj ? aj.yaw : as.yaw, afraid: anaAfraid });
    // (her happy sway only without her motions: she cheers now, 2026-12-07)
    ana.userData.body.rotation.z = !real.ana && w.ana.mood === 'happy' ? Math.sin(clock * 2.5) * 0.12 : 0;
    // Ana knits by the fire, waves Luka off as he walks up to the door on his way out (so the wave is seen while the camera
    // still shows the lodge: 2026-12-05, Oleg missed it), and only sits hunched when she's cold
    const o0 = h.order, goingOut = !!o0 && (o0.use === 'door' ? !w.door.open && h.x < A.door : (o0.use ? thingX(w, o0.use) : o0.dir ? h.x + o0.dir * 5 : o0.x) > A.lodgeR);
    if (goingOut && inside(h.x) && h.x > A.lodgeR - 4.5 && waveReady) { anaWave = 3.4; waveReady = false; }
    if (!inside(h.x)) waveReady = true;
    anaWave = Math.max(0, anaWave - dt);
    if (real.ana) {
      // (she waves him off even when she's cold, so the camera's wait for the wave shows one: QA 2026-12-05 FEATURE-2)
      const low = w.ana.mood === 'cold';
      const anaJob = withDoorAfter('ana', w.ana, jobMotion(w.ana, 'ana'), dt);
      // (a wish granted: she cheers, both hands up, Meshy's 'Cheer with Both Hands Up' as the others (one hand up didn't read from the camera); in her rocking chair, a wave: 2026-12-07)
      const anaShivers = freezingCold(w.ana) && !anaSeated && real.ana.has('shiver');
      const anaDoes = anaJob || (w.ana.cheer > 0 ? (anaSeated ? 'wave' : 'cheer') : w.ana.walking ? (anaShivers ? 'shiverWalk' : 'walk') : anaWave > 0 ? (anaSeated ? 'wave' : 'waveStand')
        : anaSeated ? (low ? 'sit' : 'knit') : anaShivers || (anaAfraid && real.ana.has('shiver')) ? 'shiver' : 'idle');
      if (w.ana.sleep) real.ana.hold('idle', SLEEP_POSE.ana);
      else real.ana.act(anaDoes, 0.4);
      real.ana.sleepEyes(!!w.ana.sleep);
      props('ana', real.ana, anaJob);
      if (w.ana.walking) real.ana.pace(ana.userData.speed * Math.cos(TURN.walk) / ana.scale.x);
      for (const n of real.needles) n.visible = anaDoes === 'knit';
      real.ana.mixer.update(dt);
      footfalls(real.ana, 'ana', w.ana.x, w.ana.floor);
    }
    const p = w.pip, pipWalking = !!p.walking, pipDir = p.dir || 1, ps = stance(p), pj = jobSpot(p);
    ease(pip, pj ? pj.x : ps.x, pj ? pj.z : p.stairs ? ps.z : WALK_Z + 0.3, !pj && (pipWalking || p.stairs));
    if (p.sleep) lieIn(pip, 'pip', p.sleep);
    const pipAfraid = wolfKeepsIn(w, p) && wolfGrowls(w) && !p.sleep;
    if (!p.sleep) placePerson(pip, pip.userData.ex, { walking: pipWalking, dir: pipDir, cold: chilled(w, 'pip'), z: pip.userData.ez, y: pj && pj.y ? pj.y : ps.y, yaw: pj ? pj.yaw : ps.yaw, afraid: pipAfraid });
    if (real.pip) {
      const pipJob = withDoorAfter('pip', p, jobMotion(p, 'pip'), dt);
      const pipShivers = freezingCold(p) && real.pip.has('shiver');
      // (indoors he walks on his own; sent by the player, or by a need at its worst, he runs: 2026-12-08, Oleg)
      const pipStrolls = inside(p.x) && !(p.order && (p.mine || p.order.rush || p.order.flee)) && real.pip.has('walk');
      if (p.sleep) real.pip.hold('idle', SLEEP_POSE.pip);
      else real.pip.act(pipJob || (p.cheer > 0 ? 'cheer' : pipWalking ? (pipStrolls ? (pipShivers ? 'shiverWalk' : 'walk') : pipShivers ? 'shiverRun' : 'run')
        : pipShivers || (pipAfraid && real.pip.has('shiver')) ? 'shiver' : 'idle'));
      real.pip.sleepEyes(!!p.sleep);
      props('pip', real.pip, pipJob);
      real.pip.pace(pip.userData.speed * Math.cos(TURN.walk) / pip.scale.x);
      real.pip.mixer.update(dt);
      footfalls(real.pip, 'pip', p.x, p.floor);
    }
    if (real.spoons) for (const k of Object.keys(real.spoons)) aimSpoon(real.spoons[k]);
    else if (p.cheer > 0 && !p.sleep) pip.userData.body.position.y = Math.abs(Math.sin(clock * 8)) * 0.35;
    // (each one's own bowl, while they eat: 2026-12-05, each eats for themselves)
    holdBowl(bowls.ana, real.ana, ana, false, !!w.ana.task && w.ana.task.how === 'serve');
    holdBowl(bowls.pip, real.pip, pip, false, !!p.task && p.task.how === 'serve');
    // (Luka's 'hold' opens his arms wide, palms up: the bowl sits on one palm, not between them)
    holdBowl(bowls.hero, real.hero, hero, false, !!lukaEats);
    // the door: open only when someone opened it (or a gust did), swung away from whoever opened it: out into the snow
    // when opened from inside, into the room from outside; nothing opens it by being near (2026-12-05, Oleg)
    // (it starts to swing as the push or pull starts, not once the short job is over: 2026-12-05, Oleg)
    const atDoor = [h, w.ana, w.pip].find((q) => q.task && q.task.id === 'door');
    const opening = atDoor && atDoor.task.how === 'opendoor', shutting = atDoor && atDoor.task.how === 'shut';
    const doorOpen = opening || (!shutting && w.door.open);
    const swing = opening ? (atDoor.x < A.door ? 'out' : 'in') : w.door.side;
    const doorWant = doorOpen ? (swing === 'out' ? 1.6 : -1.6) : 0;
    doorPivot.rotation.y += (doorWant - doorPivot.rotation.y) * Math.min(1, dt * 8);
    // (the pail while he's on his way for snow or has some)
    // (his snow is in his backpack now, the pail what he scoops it with and carries it in: 2026-12-20)
    const pipSnow = (p.pack && p.pack.snow) || 0;
    pipPail.visible = !p.sleep && (pipSnow > 0 || (!!p.order && p.order.use === 'snowPile') || (!!p.task && p.task.id === 'snowPile'));
    pipPail.userData.snow.visible = pipSnow > 0;
    // (and a hare from the snares in his other hand, carrying them home: 2026-12-20, Oleg)
    pipHare.visible = !p.sleep && ((p.pack && p.pack.meat) || 0) > 0 && !!real.pip;
    if (pipHare.visible) {
      pip.updateMatrixWorld(true);
      pip.worldToLocal(real.pip.hand.getWorldPosition(pipHare.position));
      pipHare.position.y -= 0.24;
      pipHare.position.z += 0.06;
    }
    const pailHand = real.pip && (real.pip.lhand || real.pip.hand);
    // (set down beside him while he scoops snow into it)
    if (pipPail.visible && p.task && p.task.how === 'fetch') pipPail.position.set(0.55, 0.18, 0.35);
    else if (pipPail.visible && pailHand) {
      pip.worldToLocal(pailHand.getWorldPosition(pipPail.position));
      pipPail.position.y -= 0.2;
    } else if (pipPail.visible) pipPail.position.set(-0.45, 1.0, 0.2);

    // the wolf and the deer: where the rules have them, in the motion for what they do; the deer, the wolf's kill, lies over
    // and sinks into the snow as its meat goes; the wolf is never killed: shot, it cowers and runs off (2026-12-06, Oleg)
    for (const k of ['wolf', 'deer']) {
      const B = beasts[k], s = w[k], dead = k === 'deer' && !s.alive;
      const px = B.g.position.x, pz = B.g.position.z;
      placeBeast(k, s.x, k === 'wolf' && s.z !== null ? s.z : BEAST[k].z, s.dir, k === 'wolf' && (s.z !== null || Math.abs((B.g.userData.z || 0) - BEAST.wolf.z) > 0.05), dt, k === 'wolf' && !!s.run);
      // (how fast it really goes, for its feet)
      const spd = dt > 0 ? Math.hypot(B.g.position.x - px, B.g.position.z - pz) / dt : 0;
      B.spd = B.spd === undefined || spd > 60 ? 0 : B.spd + (spd - B.spd) * Math.min(1, dt * 8);
      const sinkTo = !dead ? 0 : s.meat <= 0 && !(s.hide > 0) ? 1 : (1 - Math.min(s.meat, CFG.wolf.kill) / CFG.wolf.kill) * 0.3;
      B.sink = !dead ? 0 : B.sink + (sinkTo - B.sink) * Math.min(1, dt * 0.6);
      B.g.visible = B.sink < 1;
      B.hb.visible = !dead || s.meat > 0 || s.hide > 0;
      const lie = k === 'deer' && dead ? 1 : 0;
      // (the deer shot: on its feet, staggering and leaning more and more through its cries, then down, falling faster as
      // it goes, so it hits the snow with the thud in its sound, a bounce and a puff of snow: 2026-12-22, Oleg, "make sure
      // the dropping to ground part of the sound matches the visual falling of the deer")
      const since = k === 'deer' && dead && deerShotAt !== null ? clock - deerShotAt : null;
      if (since !== null && since < sound.DEER_THUD + 1.2) {
        const hit = sound.DEER_THUD, fall = 0.42;
        let rz;
        if (since < hit - fall) {
          const g = since / (hit - fall);
          rz = 0.05 * Math.sin(since * 6.5) * (0.4 + g) + 0.16 * g * g;
        } else if (since < hit) {
          const f = (since - (hit - fall)) / fall;
          rz = 0.16 + (1.45 - 0.16) * f * f;
        } else {
          const b = since - hit;
          rz = 1.45 + 0.1 * Math.exp(-b * 8) * Math.sin(b * 26);
          if (!deerLanded) {
            deerLanded = true;
            snowPuff(B.g.position.x, B.g.position.y + 0.1, B.g.position.z + 0.4);
          }
        }
        B.tilt.rotation.z = rz;
      } else B.tilt.rotation.z += ((lie ? 1.45 : 0) - B.tilt.rotation.z) * Math.min(1, dt * 6);
      // (the wolf at the shot: a cower, its body ducking low for a moment as it whirls round into its gallop, no leap any
      // more: 2026-12-20, Oleg, "wolf animation when luka start firing looks awkard - remove or suggest better one"; it
      // played the jump's start, cut off after half a second)
      const cower = k === 'wolf' && s.hit > 0 ? Math.sin(Math.PI * Math.min(1, 1 - s.hit / CFG.wolf.hitSec)) : 0;
      // (wounded and run off: gone from the valley, 2026-12-22, Oleg)
      if (k === 'wolf') {
        const away = s.gone && !s.run && !(s.hit > 0);
        B.g.visible = !away;
        if (away) continue;
      }
      B.tilt.position.y = BEAST[k].mid + (BEAST[k].lie - BEAST[k].mid) * (B.tilt.rotation.z / 1.45) - B.sink * 0.9 - cower * 0.45;
      if (!B.a) continue;
      // (the wolf, 2026-12-07: its flinch and leap at the shot, running off, the rush at the deer, loping from place to place;
      // stalking head low, or backing a step, or standing its ground snarling; howling; feeding, looking up now and then;
      // sniffing at the snares and the door; watching from the house's far side at dawn; walking, standing)
      let doing;
      // (shot: a snarl as it flinches, a few steps round as it turns away, and only then its gallop: it galloped on the
      // spot from the shot, facing Luka, as if running at him: 2026-12-22, Oleg)
      const hurt = k === 'wolf' && s.run && (s.hit > 0 || s.turnAway > 0);
      if (hurt) doing = s.hit > 0 ? 'snarl' : 'walk';
      else if (k === 'wolf') {
        B.look = (B.look || 0) + dt;
        const m = s.mode, lookUp = B.look % 11 > 9.2;
        // (and crouched low growling at the house's sides, facing it, on its way round: 2026-12-07, Oleg)
        doing = s.run || (m === 'hunt' && s.rush) || (s.walking && s.lope) ? 'run' : m === 'growl' ? 'growl'
          : m === 'stalk' || (m === 'hunt' && s.walking) ? (s.walking ? (s.prowl || m === 'hunt' ? 'stalk' : 'back') : 'snarl')
          : m === 'circle' && s.walking && s.prowl ? 'stalk' : s.walking ? 'walk' : s.howl > 0 ? 'howl' : m === 'watch' ? 'alert' : m === 'feed' || m === 'eat' ? (lookUp ? 'alert' : 'eat')
          : m === 'sniff' ? 'sniff' : 'idle';
      } else doing = dead ? 'idle' : s.run ? 'run' : s.walking ? 'walk' : 'idle';
      B.a.act(doing, k === 'wolf' && s.hit > 0 ? 0.12 : 0.3);
      // (walks and runs at the speed it really goes, so its feet keep to the snow: 2026-12-07, Oleg)
      if (hurt) B.a.rate(doing === 'walk' ? 1.6 : 1);
      else if (!dead && ['run', 'walk', 'stalk', 'back'].includes(doing)) B.a.pace(B.spd);
      // (the shot deer moves on as it staggers, still once it's down)
      else B.a.rate(dead ? (k === 'deer' && deerShotAt !== null && clock - deerShotAt < sound.DEER_THUD ? 0.7 : 0) : doing === 'growl' ? 0.8 : 1);
      B.a.mixer.update(dt);
    }
    // the cabin's door: open once he's searched it (as he starts)
    const searching = h.task && h.task.id === 'cabin';
    world.cabin.door.rotation.y += ((w.cabin.taken || searching ? -1.35 : 0) - world.cabin.door.rotation.y) * Math.min(1, dt * 4);
    // the shot's fire, sparks and smoke, and the wolf's blood
    stepShot(dt, 2.2 + Math.sin(clock * 0.4) * 1.4 + sk * 10);
    stepBlood(dt);
    stepSnowPuff(dt);

    // the wind and the fire for the ears: where Luka is, the fire's size, the dark, a window or door letting the cold in
    sound.setScene(inside(h.x) || (h.x < A.lodgeR + 0.6 && h.x > A.lodgeL), size, d, Math.min(1, (w.window ? 0 : 0.7) + (w.door.open ? 1 : 0)));
    sound.setStorm(sk);
    // (how far the wolf is from where the view is, for its voice)
    sound.setWolfDist(Math.hypot(w.wolf.x - camLook.x, (w.wolf.z ?? CFG.wolf.z) - camLook.z));
    sound.tick();

    // snow follows the camera; the draught blows in from the window toward the fire
    // (in a snowstorm: thicker, bigger, falling faster and blown hard, in gusts, with snow streaming low over the ground)
    const wind = 2.2 + Math.sin(clock * 0.4) * 1.4 + sk * (10 + Math.sin(clock * 1.3) * 3.5 + Math.sin(clock * 3.7) * 1.5);
    // (sunny, a sprinkle; cloudy, the snow falling; a snowstorm, much more)
    const nFlakes = Math.round(FLAKES * (0.25 + 0.75 * Math.max(cl, sk))) + Math.round(STORM_FLAKES * sk), fall = 2.6 + 2.2 * sk;
    snowGeo.setDrawRange(0, nFlakes);
    snow.material.size = 0.3 + 0.12 * sk;
    for (let i = 0; i < nFlakes; i++) {
      let x = sp[i * 3] + wind * sv[i] * dt, y = sp[i * 3 + 1] - fall * sv[i] * dt;
      if (y < 0) y += 28;
      if (x > camPos.x + 35) x -= 70;
      if (x < camPos.x - 35) x += 70;
      sp[i * 3] = x;
      sp[i * 3 + 1] = y;
      outFlake(sp, spOut, i);
    }
    snowGeo.attributes.position.needsUpdate = true;
    drive.visible = sk > 0.02;
    if (drive.visible) {
      // (fewer in front of the house seen from inside: the rooms stay clear to play in)
      const nDrive = Math.round(DRIVE * sk);
      driveGeo.setDrawRange(0, nDrive);
      drive.material.opacity = 0.75 * Math.min(1, sk * 1.3) * (0.4 + 0.6 * THREE.MathUtils.smoothstep(lastX || 0, A.lodgeR - 0.5, A.lodgeR + 7));
      for (let i = 0; i < nDrive; i++) {
        let x = rp[i * 3] + wind * 1.25 * rv[i] * dt, y = rp[i * 3 + 1] - fall * 1.6 * rv[i] * dt;
        if (y < 0) y += 18;
        if (x > camPos.x + 30) x -= 60;
        if (x < camPos.x - 30) x += 60;
        rp[i * 3] = x;
        rp[i * 3 + 1] = y;
        outFlake(rp, rpOut, i);
      }
      driveGeo.attributes.position.needsUpdate = true;
    }
    spin.visible = sk > 0.02;
    if (spin.visible) {
      spin.material.opacity = 0.8 * sk;
      for (let i = 0; i < SPIN; i++) {
        let x = gp[i * 3] + (wind * 1.5 + 3) * gv[i] * dt;
        if (x > camPos.x + 35) x -= 70;
        if (x < camPos.x - 35) x += 70;
        gp[i * 3] = x;
        gp[i * 3 + 1] = gy[i] * (0.6 + 0.4 * sk) + Math.sin(clock * 6 + i * 1.7) * 0.12;
      }
      spinGeo.attributes.position.needsUpdate = true;
    }
    doorDraft.visible = doorStreaks.visible = w.door.open;
    if (w.door.open) {
      for (let i = 0; i < DOOR_DRAFT; i++) {
        ddk[i] = (ddk[i] + dt * (0.45 + 0.5 * sk) * (0.7 + (i % 5) * 0.12)) % 1;
        const k = ddk[i];
        ddp[i * 3] = A.door + 0.4 - k * (A.door - A.hearth - 0.6);
        ddp[i * 3 + 1] = 0.35 + (i % 7) * 0.22 + Math.sin(k * 11 + i) * 0.18 + k * 0.25;
        ddp[i * 3 + 2] = -0.8 + ((i * 37) % 19) / 19 * 2.6 + Math.cos(k * 6 + i) * 0.2;
      }
      doorDraftGeo.attributes.position.needsUpdate = true;
    }
    draft.visible = !w.window;
    if (!w.window) {
      for (let i = 0; i < DRAFT; i++) {
        dk[i] = (dk[i] + dt * (0.35 + 0.5 * sk)) % 1;
        const k = dk[i];
        dp[i * 3] = A.window - k * (A.window - A.hearth - 1);
        dp[i * 3 + 1] = 2.4 - k * 1.2 + Math.sin(k * 9 + i) * 0.25;
        dp[i * 3 + 2] = -D / 2 + 0.6 + k * 2.2 + Math.cos(i * 1.7) * 0.4;
      }
      draftGeo.attributes.position.needsUpdate = true;
    }

    // the camera: the whole cut-away inside, a closer follow outside, blended smoothly over the few metres past the door
    // as he walks out or in (2026-12-05, Oleg: the camera locked on Ana's wave and the game felt stuck; make the switch
    // between inside and outside smooth instead)
    const aspect = camera.aspect;
    const hfov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect);
    const inSpan = aspect < 1 ? 11 : W + 3, inDist = Math.max(20, inSpan / 2 / Math.tan(hfov / 2));
    // (on whoever is selected: 2026-12-05, character switching; or where the player dragged the view to, till they tap the
    // selected person's card again or pick someone: 2026-12-05, Oleg, camera 1 and 2)
    // (the view held or dragged aside: the one followed walking off its edge takes it back to them, so it follows someone
    // walking home after a look around: 2026-12-08, a baseline tester dragged it back to Luka by hand)
    // (only as they leave it: someone already off it, the view dragged away from them, stays put while they move: the
    // rerun play test, 2026-12-08, Luka strolling in the house snapped the dragged view back from the pine in the guide)
    {
      const p0 = focus === 'hero' ? h : w[focus], seen = onView(p0.x);
      if ((lookX !== null || held) && clock - pannedAt > 0.5 && focusX !== null && Math.abs(p0.x - focusX) > 1e-4 && focusSeen && !seen) follow();
      focusX = p0.x;
      focusSeen = seen;
    }
    const fp = focus === 'hero' ? h : w[focus], tgt = focus === 'hero' && lookX === null ? framed(w) : null;
    // (Luka and what he faces both in the view: the wolf watching him at the cabin, an animal in his sights, the shot: the
    // testers missed each of them, the wolf off the screen: play test 2026-12-22)
    // (the wolf's flight followed for its first 3 s, Luka left behind for a moment: at a gallop it left the view in a
    // second: play test 2026-12-22, Leo)
    const fleeing = focus === 'hero' && lookX === null && w.wolf.gone && w.wolf.run && w.played - (w.done.wolf_shot ?? -99) < 3;
    // (no view going to the wolf as it comes for someone: 2026-12-22, Oleg, "wolf focus camera not working remove the effect")
    const fx = lookX !== null ? lookX : fleeing ? w.wolf.x - 3 * Math.sign(w.wolf.x - fp.x || 1) : tgt ? fp.x + Math.max(-10, Math.min(10, (tgt.x - fp.x) / 2)) : fp.x, fdir = lookX !== null || tgt || fleeing ? 0 : fp.dir || 1;
    // (looking around: the view goes where it's dragged, inside too, instead of the whole house held still)
    const inX = lookX !== null ? lookX : aspect < 1 ? Math.max(A.lodgeL + 5, Math.min(A.lodgeR - 5, fx)) : 0;
    const out = THREE.MathUtils.smoothstep(fx, A.lodgeR - 0.5, A.lodgeR + 7);
    const tx = THREE.MathUtils.lerp(inX, fx + fdir * 3, out), ty = THREE.MathUtils.lerp(4.4, 2.6, out), dist = THREE.MathUtils.lerp(inDist, 24, out);
    const want = new THREE.Vector3(tx, ty + dist * 0.09, dist), look = new THREE.Vector3(tx, ty, 0);
    // (quicker while dragged, so the view keeps up with the finger)
    const k = first ? 1 : 1 - Math.exp(-dt * (clock - pannedAt < 0.2 ? 14 : 2.5));
    lastDist = dist;
    // (a snowstorm closes the view in: the fog comes near; softer seen into the house, which stays clear)
    const sf = sk * (0.35 + 0.65 * out);
    scene.fog.near = THREE.MathUtils.lerp(30, dist * 0.55, sf);
    scene.fog.far = THREE.MathUtils.lerp(110, dist + 26, sf);
    lastX = fx;
    first = false;
    if (!held) {
      camPos.lerp(want, k);
      camLook.lerp(look, k);
    }
    camera.position.copy(camPos);
    // (the shot jolts the view: 2026-12-20)
    if (shakeT > 0) {
      shakeT = Math.max(0, shakeT - dt);
      const j = shakeT / 0.22;
      camera.position.x += Math.sin(clock * 90) * 0.09 * j;
      camera.position.y += Math.cos(clock * 77) * 0.07 * j;
    }
    // (and the gusts shake the view a little, outside)
    if (sk > 0) {
      camera.position.x += Math.sin(clock * 17) * Math.sin(clock * 2.3) * 0.04 * sk * out;
      camera.position.y += Math.sin(clock * 13.7) * Math.sin(clock * 1.9) * 0.03 * sk * out;
    }
    camera.lookAt(camLook);
    // how far the view reaches: about 2 screens either side of the one followed, fading into fog from 1.6; the view
    // dragged no further than where the fog closes in (2026-12-07, Oleg: "build a visibility distance fog so player is not
    // able to see beyond 2 screens when sliding the view"); a screen is the view's width outside, at least 14 m (a phone
    // held upright sees only 6)
    // (1.5 screens now, and 1 in a snowstorm: 2026-12-20, Oleg, "make the visible distance shorter like 1.5 screen size and
    // 1 scren size in storms"; the fog thickening over the last 0.3 of a screen, the view dragged till its edge meets it)
    {
      const S = Math.max(14, 2 * 24 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect);
      const far = (1.5 - 0.5 * sk) * S;
      Object.assign(reach, { x: fp.x, near: far - 0.3 * S, far, pan: Math.max(0.2 * S, far - 0.5 * S) });
      // (the places the player has seen: within half a screen of the view's middle; the quests about them come up only
      // then: 2026-12-22, Oleg)
      const found = w.quest.found || (w.quest.found = {});
      for (const [k, x] of findables(w)) if (!found[k] && x !== null && Math.abs(x - camLook.x) <= 0.5 * S) found[k] = true;
      if (lookX !== null) lookX = Math.max(fp.x - reach.pan, Math.min(fp.x + reach.pan, lookX));
      camera.updateMatrixWorld();
      placeFog(scene.background);
    }
    sun.position.set(camPos.x - 30, 40, 30);
    sun.target.position.set(camPos.x, 0, 0);
    renderer.render(scene, camera);
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    // (the pixel ratio followed too: browser zoom or another screen changes it: QA 2026-12-05 ROBUST-2)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 40 : 30;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  // (and the page's own size: a frame resized without a window resize event, as a portal's can be: QA ROBUST 2026-12-22)
  if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(document.documentElement);
  resize();

  // what was tapped: a thing's id, or a spot on the walking line
  const ray = new THREE.Raycaster(), walkPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -WALK_Z), hit = new THREE.Vector3();
  // (skip: the selected person, whose own body doesn't catch taps meant for what's behind them)
  function pick(clientX, clientY, skip = null) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
    const hits = ray.intersectObjects(pickable.filter((o) => o.visible), true);
    // (a part counts only if it and everything it hangs in is shown: a build spot's hidden furniture doesn't catch taps)
    const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    for (const hh of hits) {
      if (!shown(hh.object)) continue;
      const id = hh.object.userData.thing;
      if (id && id !== skip) return { id };
    }
    if (!ray.ray.intersectPlane(walkPlane, hit)) return null;
    // (a tap up on the attic's floor, inside the lodge, is a spot up there)
    if (hit.y > F + 0.1 && hit.x > CFG.attic.minX - 0.6 && hit.x < CFG.attic.maxX + 0.6) return { x: hit.x, floor: 1 };
    return { x: hit.x };
  }

  // the warm glow round a thing the mouse is over (lodge.js makes a hidden glow outline for every part)
  const glows = new Map();
  function setGlow(id) {
    if (!glows.size) for (const o of pickable) o.traverse((m) => { if (m.userData.glow) { const k = m.userData.thing; if (!glows.has(k)) glows.set(k, []); glows.get(k).push(m); } });
    for (const [k, list] of glows) for (const m of list) m.visible = k === id;
  }

  // a world point on screen, for the overlay (labels, bubbles, the glowing goal)
  const v = new THREE.Vector3();
  function toScreen(x, y, z = 0) {
    v.set(x, y, z).project(camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, behind: v.z > 1 };
  }

  // the fog at the edges of the view's reach: two bands over the 3D view, under the overlay, the sky's colour, clear up to
  // reach.near from the one followed and thick from reach.far (a fog by distance along the valley, not from the camera)
  const reach = { x: 0, near: 40, far: 50, pan: 36 };
  const fogEl = document.createElement('div');
  fogEl.className = 'visfog';
  fogEl.innerHTML = '<i class="l"></i><i class="r"></i>';
  document.body.appendChild(fogEl);
  const shadeEl = document.createElement('div');
  shadeEl.className = 'groundshade';
  document.body.appendChild(shadeEl);
  const [fogL, fogR] = fogEl.children;
  function placeFog(color) {
    const sx = (x) => { v.set(x, 2, 0).project(camera); return ((v.x + 1) / 2) * innerWidth; };
    // (never over the lodge: home is known, and its left third went white with someone selected out in the valley:
    // play test 2026-12-22, Aisha, Gary, Kai)
    let ln = reach.x - reach.near, lf = reach.x - reach.far;
    if (ln > HOUSE_L && ln < A.door + 2) { lf -= ln - HOUSE_L; ln = HOUSE_L; }
    const l0 = sx(ln), l1 = sx(lf), r0 = sx(reach.x + reach.near), r1 = sx(reach.x + reach.far);
    // (the sky's colour as it shows on screen)
    const rgb = color.clone().convertLinearToSRGB(), k = `${Math.round(rgb.r * 255)},${Math.round(rgb.g * 255)},${Math.round(rgb.b * 255)}`;
    // (each band: the fog thickening over its width, solid past reach.far)
    const band = (el, show, left, width, from, to, dir) => {
      el.style.display = show ? '' : 'none';
      if (!show) return;
      el.style.left = `${left.toFixed(0)}px`;
      el.style.width = `${width.toFixed(0)}px`;
      el.style.background = `linear-gradient(to ${dir}, rgba(${k},0) 0px, rgba(${k},0.55) ${(from + (to - from) * 0.45).toFixed(0)}px, rgba(${k},1) ${to.toFixed(0)}px)`;
    };
    band(fogL, l0 > 0, 0, Math.min(innerWidth, l0), 0, l0 - l1, 'left');
    band(fogR, r0 < innerWidth, Math.max(0, r0), innerWidth - Math.max(0, r0), 0, r1 - r0, 'right');
  }

  // the person the camera follows (the selected one)
  // (dragged: the view moved by the player's drag, not just held still where it was)
  let focus = 'hero', lookX = null, pannedAt = -1, lastDist = 24, lastX = 0, dragged = false, focusX = null, focusSeen = true;
  // (picking someone follows them again; someone already on the screen, the view stays where it is, so a tap aimed just
  // after lands where it was aimed: 2026-12-08, Oleg's simplify pass, a baseline tester's tap meant for the block landed in
  // the house as the view slid to Luka)
  const onView = (x) => { const s = toScreen(x, 1.5, 0); return !s.behind && s.x > innerWidth * 0.08 && s.x < innerWidth * 0.92; };
  // (held: the camera kept exactly where it is, position and all, after choosing someone already on screen; a view held at
  // its middle alone still zoomed out when the one before was just outside: QA UI-2, 2026-12-08)
  let held = false;
  const setFocus = (who) => {
    focus = who;
    const p = lastW && (who === 'hero' ? lastW.hero : lastW[who]);
    held = !!(p && onView(p.x));
    lookX = null;
    dragged = false;
    focusX = null;
  };
  const follow = () => { lookX = null; dragged = false; held = false; };
  // the view dragged by so many pixels: the valley follows the finger (at the view's depth, a pixel is so much world)
  function panBy(px) {
    const perPx = (2 * lastDist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / innerHeight;
    // (no further than the view's reach: past it there's only fog)
    // (from a held view: the drag starts where the camera looks)
    if (held) { lookX = camLook.x; held = false; }
    lookX = Math.max(A.minX, Math.min(A.maxX, (lookX !== null ? lookX : lastX) - px * perPx));
    lookX = Math.max(reach.x - reach.pan, Math.min(reach.x + reach.pan, lookX));
    pannedAt = clock;
    dragged = true;
  }
  // portraits for the character cards: each person's head, facing the camera, rendered once from the 3D view
  function portraits() {
    const out = {}, cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60), crop = document.createElement('canvas');
    crop.width = crop.height = 128;
    const g2 = crop.getContext('2d'), gl = renderer.domElement;
    for (const [key, g] of [['hero', hero], ['ana', ana], ['pip', pip]]) {
      const r = real[key];
      if (!r || !r.head) continue;
      // (alone in the picture: before the first frame places them, all three stand on the same spot)
      const others = [hero, ana, pip].filter((o) => o !== g), shown = others.map((o) => o.visible);
      others.forEach((o) => { o.visible = false; });
      const yaw = g.rotation.y;
      g.rotation.y = 0;
      g.updateMatrixWorld(true);
      // (the head bone is at the neck: the face is a third of the way from it to the top of the head; framed head and
      // shoulders, about twice the head's height)
      const p = r.head.getWorldPosition(new THREE.Vector3()), top = new THREE.Box3().setFromObject(r.model).max.y;
      const head = Math.max(0.3, top - p.y), face = p.y + head * 0.38, frame = head * 1.9;
      cam.aspect = gl.width / gl.height;
      cam.updateProjectionMatrix();
      const d = frame / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
      cam.position.set(p.x + d * 0.12, face + head * 0.1, p.z + d);
      cam.lookAt(p.x, face, p.z);
      renderer.render(scene, cam);
      const side = Math.min(gl.width, gl.height);
      g2.clearRect(0, 0, 128, 128);
      g2.drawImage(gl, (gl.width - side) / 2, (gl.height - side) / 2, side, side, 0, 0, 128, 128);
      out[key] = crop.toDataURL('image/jpeg', 0.85);
      g.rotation.y = yaw;
      others.forEach((o, i) => { o.visible = shown[i]; });
    }
    return out;
  }

  // the shot's shaders made now, while the game loads, not at the first shot: its fire, sparks, smoke, the wound and the
  // blood were first drawn then and their shaders compiled in that frame (2026-12-22, Oleg, "there is a game freeze right
  // before shooting the wolf its like 200 ms on the pc but on the phone is 1s")
  // (every smoke puff, snow bit and blood drop: each its own material, each set up on first sight; their textures sent too)
  {
    const tmp = [makeWound(0.1), ...DROPS.filter((d) => !d.parent)], shown = [burst, sparks, bloodSpray, ...puffs, ...snowBits];
    tmp.forEach((o) => scene.add(o));
    const was = shown.map((o) => o.visible);
    shown.forEach((o) => { o.visible = true; });
    try {
      renderer.compile(scene, camera);
      renderer.initTexture(softTex);
      renderer.initTexture(smokeTex);
    } catch (e) { /* a warm-up only */ }
    shown.forEach((o, i) => { o.visible = was[i]; });
    tmp.forEach((o) => scene.remove(o));
  }

  // (debug: the three.js scene, the camera and the people's groups, for tools such as tools/style-board.js)
  return { update, pick, toScreen, setGlow, setFocus, follow, panBy, shot, panned: () => lookX !== null && dragged,
    // (the view dragged as far as it goes that way: on a phone held upright the fallen pine is past the view's reach from
    // the house, and the guide's drag step waited for it for ever: 2026-12-22, Oleg)
    panEnd: (dir) => lookX !== null && (dir > 0 ? lookX >= Math.min(A.maxX, reach.x + reach.pan) - 0.3 : lookX <= Math.max(A.minX, reach.x - reach.pan) + 0.3), portraits, renderer, loading,
    // (whether a point along the valley is out in the fog, for the overlay's bubbles)
    fogged: (x) => !(x >= HOUSE_L && x <= A.door + 0.5) && Math.abs(x - reach.x) > reach.near + (reach.far - reach.near) * 0.5, reach: () => ({ ...reach }), debug: { scene, camera, renderer, people: { hero, ana, pip }, real, beasts, quilts, sleepPose: SLEEP_POSE } };
}
