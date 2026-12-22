// The lodge and the valley, made in code (2026-12-02, in place of the greybox): log walls with cut ends, a plank floor
// and partitions, a stone fireplace and chimney, a shingled roof under snow, windows, a plank door, Ana's rocking chair,
// the woodbox, the chopping block, the workbench, and outside the snow pile, the lantern post, the fallen pine, the
// salvage crate, pines and far mountains. Drawn the way the people are (src/view/people.js): flat colours, two-tone
// shading and a dark outline, so the household and the house read as one picture.
//
// Every object is built from simple parts merged into one mesh (one draw call) with a colour per part; its outline is
// the same mesh again, pushed out along its welded normals and drawn inside out. Positions and sizes follow the greybox
// they replace (the rules in src/sim and the overlay know where things are); buildWorld returns the same handles the
// scene animated before.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CFG } from '../config.js';

const A = CFG.at;
export const W = A.lodgeR - A.lodgeL, D = 7, F = 4.2, FLOOR = 0.3;
// the attic (2026-12-05): its floor's top, the knee walls under the raised roof, the stairs along the workshop's back wall
export const K = 1.5, ATTIC_Y = F + 0.25, STAIR_Z = -2.85;
// how far back each build spot's furniture stands (the beds: where the sleepers lie)
export const SPOT_Z = { rocker: -0.86, shop: -1.6, corner: -2.2, bunkL: -1.5, bunkR: -1.5, storeL: -2.2, storeR: -2.2 };

// the palette: warm woods and stone inside, blue-white snow outside (docs/style/people-style.md's colours for the people)
export const PAL = {
  log: 0x7a5236, logDark: 0x684429, logEnd: 0xc79a62, plank: 0x9c6d45, plankDark: 0x845a37, floor: 0x8e603b, floorDark: 0x7a5131,
  stone: 0x8f8b86, stoneDark: 0x75716d, stoneLight: 0xa8a39c, soot: 0x2a2523, roof: 0x5c3f30, roofDark: 0x4a3229,
  snow: 0xeef3fa, snowShade: 0xdbe5f2, ice: 0xcfe6f7, iron: 0x3a393d, glass: 0x22365e, frame: 0x6a4630, bark: 0x5a3d29,
  wood: 0xb58658, woodLight: 0xd2a874, pine: 0x2f5a4a, pineDark: 0x264b3e, rug: 0xa5473b, rugBorder: 0xe9d3a1,
  lilac: 0x9a78a8, cream: 0xf2e2b0, cushion: 0x8a6aa0,
};

// --- the paint: two-tone shading, as on the people ---
const TOON = new THREE.DataTexture(new Uint8Array([120, 255]), 2, 1, THREE.RedFormat);
TOON.minFilter = TOON.magFilter = THREE.NearestFilter;
TOON.needsUpdate = true;
export const toonMat = (o = {}) => new THREE.MeshToonMaterial({ gradientMap: TOON, ...o });
const VC = toonMat({ vertexColors: true });

// --- the outline: the mesh again, pushed out in world units along normals welded across its parts' seams ---
const hullMats = new Map();
function hullMat(thick, color = 0x1d1a24) {
  const key = `${thick}:${color}`;
  if (!hullMats.has(key)) {
    hullMats.set(key, new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { thick: { value: thick }, color: { value: new THREE.Color(color) } }]),
      vertexShader: `uniform float thick; attribute vec3 hullNormal;
        #include <fog_pars_vertex>
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          wp.xyz += normalize(mat3(modelMatrix) * hullNormal) * thick;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform vec3 color;
        #include <fog_pars_fragment>
        void main() { gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      side: THREE.BackSide,
      fog: true,
    }));
  }
  return hullMats.get(key);
}
// (the outline's material for a mesh that keeps its own hullNormal attribute, as the quilt does: 2026-12-12)
export const outlineMat = (thick) => hullMat(thick);
function hull(geo, thick) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position);
  const welded = mergeVertices(g, 1e-3);
  welded.computeVertexNormals();
  welded.setAttribute('hullNormal', welded.attributes.normal);
  welded.deleteAttribute('normal');
  const m = new THREE.Mesh(welded, hullMat(thick));
  m.raycast = () => {};
  // the warm glow round it when the mouse is over a thing that can be used (scene.js setGlow), hidden otherwise
  const glow = new THREE.Mesh(welded, hullMat(thick + 0.045, 0xffcf5a));
  glow.raycast = () => {};
  glow.visible = false;
  glow.userData.glow = true;
  m.add(glow);
  return m;
}

// --- the kit: parts put together, merged into one mesh with a colour per part ---
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _c = new THREE.Color();
export function kit() {
  const geos = [];
  const k = {
    put(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
      g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
      _c.setHex(color);
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[3 * i] = _c.r; col[3 * i + 1] = _c.g; col[3 * i + 2] = _c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geos.push(g);
      return k;
    },
    box: (w, h, d, color, x, y, z, rx, ry, rz) => k.put(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz),
    cyl: (r0, r1, h, color, x, y, z, rx, ry, rz, seg = 10) => k.put(new THREE.CylinderGeometry(r0, r1, h, seg), color, x, y, z, rx, ry, rz),
    cone: (r, h, color, x, y, z, rx, ry, rz, seg = 8) => k.put(new THREE.ConeGeometry(r, h, seg), color, x, y, z, rx, ry, rz),
    ball: (r, color, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) => k.put(new THREE.SphereGeometry(r, seg, Math.max(5, Math.round(seg * 0.6))), color, x, y, z, 0, 0, 0, sx, sy, sz),
    dome: (r, color, x, y, z, sx = 1, sy = 1, sz = 1, seg = 14) => k.put(new THREE.SphereGeometry(r, seg, 7, 0, Math.PI * 2, 0, Math.PI / 2), color, x, y, z, 0, 0, 0, sx, sy, sz),
    // a log lying along x or z, with lighter cut ends
    log(len, r, color, x, y, z, axis = 'x', ends = PAL.logEnd) {
      const rot = axis === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
      k.cyl(r, r, len, color, x, y, z, ...rot, 9);
      for (const s of [-1, 1]) {
        const o = s * (len / 2 + 0.006);
        k.cyl(r * 0.84, r * 0.84, 0.02, ends, axis === 'x' ? x + o : x, y, axis === 'z' ? z + o : z, ...rot, 9);
      }
      return k;
    },
    get empty() { return geos.length === 0; },
    mesh({ outline = 0.028, shadow = true, material = VC } = {}) {
      const geo = mergeGeometries(geos, false);
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, material);
      m.castShadow = m.receiveShadow = shadow;
      if (outline) m.add(hull(geo, outline));
      return m;
    },
  };
  return k;
}

// a winter hare lying on its side (caught in a snare, carried home, kept on the pantry shelf): fawn-white, dark ear tips
// (2026-12-05, food)
export function makeHare() {
  const k = kit(), fur = 0xe6ddcf, dark = 0x4a3b30;
  k.ball(0.2, fur, 0, 0.1, 0, 1.15, 0.55, 0.6, 9);
  k.ball(0.09, fur, 0.24, 0.12, 0, 1.1, 0.9, 0.9, 8);
  // (long ears up from the head, leaning back, with dark tips)
  for (const dz of [-0.035, 0.035]) k.box(0.05, 0.2, 0.025, fur, 0.2, 0.27, dz, 0, 0, 0.6).box(0.052, 0.05, 0.03, dark, 0.15, 0.35, dz, 0, 0, 0.6);
  k.ball(0.05, 0xffffff, -0.23, 0.12, 0, 1, 1, 1, 6);
  k.box(0.18, 0.04, 0.05, fur, -0.12, 0.03, 0.08, 0, 0.3, 0);
  k.ball(0.014, dark, 0.31, 0.15, 0.06, 1, 1, 1, 4);
  return k.mesh({ outline: 0.012 });
}

let seed = 11;
// a snow dome with a gently rough surface (not a perfect half ball), its rim flat on the ground
function roughDome(r, seg, rough) {
  const g = new THREE.SphereGeometry(r, seg, Math.round(seg / 2.4), 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const up = v.y / r, n = Math.sin(v.x * 3.1 + v.z * 1.7) * 0.5 + Math.sin(v.z * 4.3 - v.x * 2.2) * 0.35 + Math.sin(v.x * 7.7 + v.z * 6.1) * 0.15;
    v.multiplyScalar(1 + n * rough * up);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const jit = (a) => (rnd() - 0.5) * 2 * a;

// a wall of stacked logs along x (at z) or along z (at x), from a to b, with openings { a, b, y0, y1 } left out
function logWall(k, axis, at, a, b, holes = [], phase = 0, top = F + K) {
  const R = 0.22, step = 0.4;
  for (let i = 0, y = FLOOR + 0.22 + phase; y < top - 0.05; i++, y += step) {
    // the run of this row, cut where a hole crosses it
    let runs = [[a - 0.34, b + 0.34]];
    // (a row is left out only where the hole takes most of the log: QA 2026-12-02 WORLD-1, a strip of sky showed above the
    // window frames when a row merely touching the hole went too)
    for (const h of holes) if (y + R * 0.5 > h.y0 && y - R * 0.5 < h.y1) {
      runs = runs.flatMap(([r0, r1]) => (h.b <= r0 || h.a >= r1 ? [[r0, r1]] : [[r0, h.a], [h.b, r1]].filter(([p, q]) => q - p > 0.15)));
    }
    const col = (i + (axis === 'x' ? 0 : 1)) % 2 ? PAL.logDark : PAL.log;
    for (const [r0, r1] of runs) {
      const len = r1 - r0, mid = (r0 + r1) / 2, r = R * (0.94 + jit(0.05));
      if (axis === 'x') k.log(len, r, col, mid, y, at, 'x');
      else k.log(len, r, col, at, y, mid, 'z');
    }
  }
}

// a window: frame, cross bars, the glass (lit a little at night by the scene); 'broken' leaves a pane out
function windowFrame(k, w, h, { broken = false } = {}) {
  const t = 0.12;
  k.box(w + 0.24, t, 0.2, PAL.frame, 0, h / 2 + t / 2, 0).box(w + 0.36, t * 1.3, 0.34, PAL.frame, 0, -h / 2 - t / 2, 0.07);
  k.box(t, h, 0.2, PAL.frame, -w / 2 - t / 2, 0, 0).box(t, h, 0.2, PAL.frame, w / 2 + t / 2, 0, 0);
  k.box(0.07, h, 0.12, PAL.frame, 0, 0, 0.02).box(w, 0.07, 0.12, PAL.frame, 0, 0, 0.02);
  if (broken) {
    // the glass, one pane gone: the dark of the night outside shows through it
    k.box(w / 2, h / 2, 0.04, PAL.glass, -w / 4, h / 4, -0.02).box(w / 2, h / 2, 0.04, PAL.glass, -w / 4, -h / 4, -0.02);
    k.box(w / 2, h / 2, 0.04, PAL.glass, w / 4, -h / 4, -0.02);
    k.box(w / 2, h / 2, 0.02, 0x0c1426, w / 4, h / 4, -0.08);
    k.put(new THREE.ConeGeometry(0.16, 0.34, 3), PAL.glass, w / 2 - 0.14, h / 2 - 0.2, -0.02, 0, 0, Math.PI);
  }
  return k;
}

export function buildWorld(scene, tag) {
  const add = (o, parent = scene) => { parent.add(o); return o; };
  const out = {};

  // --- the valley: snow with soft mounds, hills rising behind, far mountains ---
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 120, 100, 30), toonMat({ color: PAL.snow }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.x = 40;
  const gp = ground.geometry.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i) + 40, y = gp.getY(i);
    // behind (plane y > 12 is world z < -12): rolling hills; in front, the snow rises a little away from the walking line
    if (y > 12) gp.setZ(i, Math.sin(x * 0.07) * 1.2 + Math.cos(x * 0.031 + y) * 1.6 + (y - 12) * 0.08);
    else if (y < -5) gp.setZ(i, Math.max(0, (-y - 5) * 0.05 + Math.sin(x * 0.21) * 0.12));
  }
  ground.geometry.computeVertexNormals();
  ground.receiveShadow = true;
  add(ground);
  // soft drifts along the front, kept off the paths' landmarks
  const mounds = kit();
  for (let i = 0; i < 26; i++) {
    const x = -40 + i * 7 + jit(2.5);
    if ([A.snowPile, A.post, A.pine, A.crate, A.cabin].some((p) => Math.abs(x - p) < 4) || (x > A.lodgeL - 1 && x < A.lodgeR + 1.5)) continue;
    mounds.dome(1, PAL.snowShade, x, -0.02, 3.4 + jit(0.8), 1.6 + rnd() * 1.4, 0.35 + rnd() * 0.35, 0.9 + rnd() * 0.5);
  }
  // (and low ones in front of the house, just in the view's lower edge: the snow there was one flat grey band, "looks
  // unfinished", four of six opening testers, 2026-12-19; low enough not to hide the floor's edge or anyone's feet)
  // (their own dice: the valley's would move every tree placed after them)
  const frontRnd = (k) => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;
  for (let i = 0, x = A.lodgeL - 0.5; x < A.lodgeR + 1.5; i++, x += 2.6 + frontRnd(i) * 0.8) {
    mounds.dome(1, PAL.snowShade, x + (frontRnd(i + 40) - 0.5) * 0.8, -0.02, D / 2 + 1.25 + (frontRnd(i + 80) - 0.5) * 0.7, 2.2 + frontRnd(i + 120) * 1.2, 0.18 + frontRnd(i + 160) * 0.16, 0.7 + frontRnd(i + 200) * 0.35);
  }
  add(mounds.mesh({ outline: 0 }));

  // far mountains: flat cut-outs past the fog, their colour set by the time of day (setNight)
  // (transparent, to fade into a snowstorm's sky: setStorm)
  const mountMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true });
  const mk = kit();
  for (let i = 0; i < 14; i++) {
    const x = -120 + i * 30 + jit(8), h = 26 + rnd() * 26, r = 24 + rnd() * 16;
    mk.cone(r, h, 0x8d9db8, x, h / 2 - 4, -150 - rnd() * 20, 0, rnd() * Math.PI, 0, 5);
    mk.cone(r * 0.32, h * 0.32, 0xeef3fa, x, h - 4 - h * 0.16 + 0.3, -150 - 2, 0, rnd() * Math.PI, 0, 5);
  }
  const mountains = add(mk.mesh({ outline: 0, shadow: false, material: mountMat }));
  // stars, shown at night
  const starGeo = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 260; i++) sp.push(-160 + rnd() * 420, 20 + rnd() * 90, -175);
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, transparent: true, opacity: 0, fog: false })));

  // pines: a back forest merged into one mesh (no outline, it is far), a sparse front row drawn on their own
  const pineMat = toonMat({ vertexColors: true });
  function pine(k, x, z, h) {
    k.cyl(0.15 * h / 6, 0.24 * h / 6, h * 0.3, PAL.bark, x, h * 0.13, z, 0, 0, 0, 6);
    for (let i = 0; i < 3; i++) {
      const r = (1.6 - i * 0.45) * h / 6, y = h * (0.3 + i * 0.2), turn = rnd() * Math.PI;
      k.cone(r, h * 0.36, i % 2 ? PAL.pineDark : PAL.pine, x, y, z, 0, turn, 0, 7);
      k.cone(r * 0.6, h * 0.13, PAL.snow, x, y + h * 0.12, z, 0, turn, 0, 7);
    }
  }
  const forest = kit();
  for (let i = 0; i < 120; i++) {
    const x = -60 + rnd() * 240, z = -9 - rnd() * 45;
    if (Math.abs(x) < 13 && z > -15) continue;
    pine(forest, x, z, 5 + rnd() * 6);
  }
  add(forest.mesh({ outline: 0, material: pineMat }));
  const front = kit();
  for (let i = 0; i < 16; i++) {
    const x = 26 + rnd() * 120;
    if ([A.pine, A.crate, A.snares].some((p) => Math.abs(x - p) < 7)) continue;
    // (low and near the camera, under the line of sight to Luka: taller ones hid him on his trips: player test 2026-12-05d)
    pine(front, x, 14 + rnd() * 3, 1.6 + rnd() * 0.9);
  }
  add(front.mesh({ outline: 0.05, material: pineMat }));

  // --- the lodge ---
  const shell = kit();
  // floor: planks along the lodge on a dark base, a sill log along the open front
  shell.box(W + 0.4, FLOOR - 0.1, D, PAL.logDark, 0, (FLOOR - 0.1) / 2, 0);
  for (let i = 0, z = -D / 2 + 0.25; z < D / 2; i++, z += 0.5) shell.box(W, 0.1, 0.48, i % 2 ? PAL.floorDark : PAL.floor, jit(0.02), FLOOR - 0.05, z);
  shell.log(W + 0.6, 0.17, PAL.logDark, 0, 0.17, D / 2 + 0.05, 'x');
  // walls: logs stacked along the back with three windows, along the left, and along the right round the door
  const winHoles = [{ a: -6.95, b: -5.05, y0: 1.65, y1: 3.15 }, { a: 1.55, b: 3.45, y0: 1.65, y1: 3.15 }, { a: A.window - 1.05, b: A.window + 1.05, y0: 1.55, y1: 3.15 },
    { a: -5.1, b: -3.9, y0: F + 0.62, y1: F + 1.22 }, { a: 3.9, b: 5.1, y0: F + 0.62, y1: F + 1.22 }];
  logWall(shell, 'x', -D / 2, -W / 2, W / 2, winHoles);
  logWall(shell, 'z', A.lodgeL, -D / 2, D / 2, [], 0.2);
  logWall(shell, 'z', A.lodgeR, -D / 2, D / 2, [{ a: 0.4, b: 2.8, y0: 0, y1: 3.3 }], 0.2);
  // sill logs under the end walls, whose rows start half a log up (QA 2026-12-05 WORLD-1: snow showed under them); the
  // door wall's sill stops at the doorway
  shell.log(D + 0.68, 0.12, PAL.logDark, A.lodgeL, FLOOR + 0.1, 0, 'z');
  shell.log(0.4 + D / 2 + 0.34, 0.12, PAL.logDark, A.lodgeR, FLOOR + 0.1, (0.4 - D / 2 - 0.34) / 2, 'z');
  shell.log(D / 2 + 0.34 - 2.8, 0.12, PAL.logDark, A.lodgeR, FLOOR + 0.1, (2.8 + D / 2 + 0.34) / 2, 'z');
  // inner walls of planks, at the back half only (people walk past them in front), a post at their open end
  for (const x of [A.wallA, A.wallB]) {
    for (let z = -D / 2 + 0.17; z < -0.05; z += 0.34) shell.box(0.12, F - FLOOR, 0.33, rnd() < 0.5 ? PAL.plank : PAL.plankDark, x, (F + FLOOR) / 2, z);
    shell.cyl(0.14, 0.14, F - FLOOR, PAL.log, x, (F + FLOOR) / 2, 0, 0, 0, 0, 8);
  }
  // the ceiling: boards on beams, a log framing the open front
  // the attic's floor (the ground floor's ceiling), planks on top, a stairwell left open over the stairs
  // (the floor reaches over the top step, a landing where he turns to walk forward)
  const well = { x0: -7.75, x1: -3.3, z0: -3.4, z1: -2.3 };
  shell.box(W + 0.7, 0.22, D / 2 + 0.35 - well.z1, PAL.roofDark, 0, F + 0.11, (well.z1 + D / 2 + 0.35) / 2);
  shell.box(W / 2 + 0.35 - well.x1, 0.22, well.z1 + D / 2 + 0.35, PAL.roofDark, (well.x1 + W / 2 + 0.35) / 2, F + 0.11, (well.z1 - D / 2 - 0.35) / 2);
  shell.box(well.x0 + W / 2 + 0.35, 0.22, well.z1 + D / 2 + 0.35, PAL.roofDark, (well.x0 - W / 2 - 0.35) / 2, F + 0.11, (well.z1 - D / 2 - 0.35) / 2);
  for (let i = 0, z = -D / 2 + 0.25; z < D / 2; i++, z += 0.5) {
    if (z > well.z0 && z < well.z1) {
      shell.box(W / 2 - well.x1, 0.06, 0.48, i % 2 ? PAL.floorDark : PAL.floor, (well.x1 + W / 2) / 2, F + 0.25, z);
      shell.box(well.x0 + W / 2, 0.06, 0.48, i % 2 ? PAL.floorDark : PAL.floor, (well.x0 - W / 2) / 2, F + 0.25, z);
    } else shell.box(W, 0.06, 0.48, i % 2 ? PAL.floorDark : PAL.floor, jit(0.02), F + 0.25, z);
  }
  for (let x = -W / 2 + 1.5; x < W / 2; x += 3) {
    if (x > well.x0 && x < well.x1) shell.box(0.24, 0.26, D / 2 - well.z1, PAL.logDark, x, F - 0.13, (well.z1 + D / 2) / 2);
    else shell.box(0.24, 0.26, D, PAL.logDark, x, F - 0.13, 0);
  }
  // the stairs up, along the workshop room's back wall: treads on two stringers, a rail on the open side
  {
    const S = CFG.stairs, n = 14, run = (S.top - S.foot) / n, rise = (ATTIC_Y - FLOOR) / n;
    // (a few treads missing while the stairs are broken, two lying at their foot and one hanging askew: shown till Luka mends
    // them, the missing ones after: 2026-12-07, Oleg)
    const GONE = [3, 4, 8], mended = kit(), broken = kit();
    for (let i = 0; i < n; i++) {
      const args = [Math.abs(run) + 0.04, 0.07, 0.9, i % 2 ? PAL.plank : PAL.plankDark, S.foot + run * (i + 0.5), FLOOR + rise * (i + 1) - 0.035, STAIR_Z];
      (GONE.includes(i) ? mended : shell).box(...args);
    }
    broken.box(Math.abs(run) + 0.3, 0.07, 0.85, PAL.plankDark, S.foot + 0.9, FLOOR + 0.05, STAIR_Z + 0.6, 0.1, 0.5, 0.05);
    broken.box(Math.abs(run) + 0.2, 0.07, 0.8, PAL.plank, S.foot + 0.3, FLOOR + 0.1, STAIR_Z + 0.95, 0.25, -0.3, 0.2);
    broken.box(Math.abs(run) + 0.04, 0.07, 0.9, PAL.plank, S.foot + run * 8.5, FLOOR + rise * 8 - 0.2, STAIR_Z + 0.1, 0.5, 0, 0.6);
    out.stairs = { mended: add(mended.mesh({ outline: 0.02 })), broken: add(broken.mesh({ outline: 0.02 })) };
    // (where a tap on the stairs lands: the lower flight, for mending them; right of the workshop's build spot, never under
    // it: 2026-12-22, Oleg)
    const stairsBox = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.4, 1.2), new THREE.MeshBasicMaterial({ visible: false }));
    stairsBox.position.set(S.foot - 1.25, FLOOR + 1.2, STAIR_Z);
    out.stairs.box = add(tag(stairsBox, 'stairs'));
    const len = Math.hypot(S.top - S.foot, ATTIC_Y - FLOOR), ang = Math.atan2(ATTIC_Y - FLOOR, S.top - S.foot);
    for (const dz of [-0.47, 0.47]) shell.box(len, 0.22, 0.07, PAL.frame, (S.foot + S.top) / 2, (FLOOR + ATTIC_Y) / 2 - 0.12, STAIR_Z + dz, 0, 0, ang);
    shell.box(len, 0.06, 0.06, PAL.wood, (S.foot + S.top) / 2, (FLOOR + ATTIC_Y) / 2 + 0.85, STAIR_Z + 0.5, 0, 0, ang);
    for (let i = 0; i <= 4; i++) {
      const x = S.foot + (S.top - S.foot) * (i / 4), y = FLOOR + (ATTIC_Y - FLOOR) * (i / 4);
      shell.box(0.06, 0.9, 0.06, PAL.wood, x, y + 0.45, STAIR_Z + 0.5);
    }
  }
  // the attic's partition between its two rooms (back half, as below), room high with a cap board, open above it under
  // the roof (QA 2026-12-05b WORLD-2: run up to the roof it crossed the round gable window)
  const PH = K + 0.75;
  for (let z = -D / 2 + 0.17; z < -0.05; z += 0.34) shell.box(0.12, PH, 0.33, rnd() < 0.5 ? PAL.plank : PAL.plankDark, 0, ATTIC_Y + PH / 2, z);
  shell.box(0.2, 0.08, D / 2, PAL.frame, 0, ATTIC_Y + PH + 0.04, -D / 4);
  shell.cyl(0.13, 0.13, PH, PAL.log, 0, ATTIC_Y + PH / 2, 0, 0, 0, 0, 8);
  // (its two small back windows are framed below, with the ground floor's)
  shell.log(W + 0.7, 0.2, PAL.log, 0, F - 0.1, D / 2 + 0.05, 'x');
  // the roof: two shingled slopes under a thick snow cover with icicles at the eaves, the attic's back gable of planks
  for (const s of [-1, 1]) {
    const cx = s * (W / 4 + 0.2), cy = F + K + 2.2, ang = -s * 0.42, len = W / 2 + 1.6;
    const c = Math.cos(ang), sn = Math.sin(ang);
    const along = (u, v) => [cx + u * c - v * sn, cy + u * sn + v * c];
    const [bx, by] = along(0, 0);
    shell.box(len, 0.3, D + 1.4, PAL.roofDark, bx, by, 0, 0, 0, ang);
    for (let r = 0; r < 7; r++) {
      const u = -len / 2 + 0.6 + r * (len - 0.9) / 7, [x, y] = along(u * s, 0.2);
      shell.box(0.95, 0.12, D + 1.5, r % 2 ? PAL.roof : PAL.roofDark, x, y, 0, 0, 0, ang + s * 0.06);
    }
    const [sx, sy] = along(0.15 * s, 0.48);
    shell.box(len + 0.1, 0.34, D + 1.6, PAL.snow, sx, sy, 0, 0, 0, ang);
    const [ex, ey] = along(s * (len / 2 + 0.05), 0.48);
    shell.cyl(0.19, 0.19, D + 1.6, PAL.snow, ex, ey, 0, Math.PI / 2, 0, 0, 8);
    for (let z = -D / 2 - 0.5; z < D / 2 + 0.8; z += 0.45 + rnd() * 0.4) shell.cone(0.06, 0.25 + rnd() * 0.35, PAL.ice, ex + s * 0.05, ey - 0.3 - rnd() * 0.1, z, Math.PI, 0, 0, 5);
  }
  // the ridge, under snow, where the two slopes meet (QA 2026-12-05 WORLD-2: a V of sky showed at the peak)
  shell.cyl(0.3, 0.3, D + 1.6, PAL.roofDark, 0, F + K + 4.62, 0, Math.PI / 2, 0, 0, 10).cyl(0.34, 0.34, D + 1.62, PAL.snow, 0, F + K + 4.9, 0, Math.PI / 2, 0, 0, 10);
  // (from just below the back wall's top log: QA 2026-12-05b WORLD-3, a strip of sky showed between them, the ceiling
  // that hid it before is now the attic's floor, lower down)
  for (let i = 0, y = F + K - 0.05; y < F + K + 3.8; i++, y += 0.36) {
    const half = (W / 2 + 0.5) * (1 - (y - F - K) / 4.05);
    if (half > 0.2) shell.box(half * 2, 0.34, 0.12, i % 2 ? PAL.plank : PAL.plankDark, 0, y, -D / 2 - 0.05);
  }
  // a round window in the attic's gable
  shell.put(new THREE.TorusGeometry(0.55, 0.09, 6, 18), PAL.frame, 0, F + K + 1.7, -D / 2 + 0.03);
  shell.cyl(0.5, 0.5, 0.03, PAL.glass, 0, F + K + 1.7, -D / 2 + 0.01, Math.PI / 2, 0, 0, 18);
  shell.box(0.06, 1.0, 0.05, PAL.frame, 0, F + K + 1.7, -D / 2 + 0.04).box(1.0, 0.06, 0.05, PAL.frame, 0, F + K + 1.7, -D / 2 + 0.04);
  // the chimney, stones rising behind the hearth through the roof, snow on its cap
  // (it rises a metre clear of the ridge: QA 2026-12-05b WORLD-1, it stopped below the raised ridge and hid behind it)
  for (let y = 2.4, row = 0; y < F + K + 5.6; y += 0.42, row++) {
    for (let j = 0; j < 3; j++) {
      shell.box(0.52 + jit(0.06), 0.38, 1.25, [PAL.stone, PAL.stoneDark, PAL.stoneLight][(row + j) % 3], A.hearth - 0.55 + j * 0.55 + (row % 2) * 0.12, y, -D / 2 - 0.98, 0, jit(0.04), jit(0.03));
    }
  }
  shell.box(1.95, 0.22, 1.5, PAL.stoneDark, A.hearth + 0.06, F + K + 5.75, -D / 2 - 0.98).box(1.85, 0.16, 1.4, PAL.snow, A.hearth + 0.06, F + K + 5.93, -D / 2 - 0.98);
  // the back windows of the two side rooms
  for (const x of [-6, 2.5]) {
    const wk = kit();
    windowFrame(wk, 1.8, 1.4);
    const m = wk.mesh();
    m.position.set(x, 2.4, -D / 2 + 0.24);
    add(m);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), new THREE.MeshToonMaterial({ gradientMap: TOON, color: PAL.glass, emissive: 0x0a1430 }));
    glass.position.set(x, 2.4, -D / 2 + 0.2);
    add(glass);
  }
  // the attic's two small back windows, one over the stairs and one in the store room
  for (const x of [-4.5, 4.5]) {
    const wk = kit();
    windowFrame(wk, 1.2, 0.7);
    const m = wk.mesh();
    m.position.set(x, F + 0.92, -D / 2 + 0.24);
    add(m);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), new THREE.MeshToonMaterial({ gradientMap: TOON, color: PAL.glass, emissive: 0x0a1430 }));
    glass.position.set(x, F + 0.92, -D / 2 + 0.2);
    add(glass);
  }
  // a rail round the stairwell on the attic floor (the stairs come up onto the landing at its far end)
  for (let i = 0; i <= 4; i++) shell.box(0.07, 0.9, 0.07, PAL.wood, -7.7 + i * 1.1, ATTIC_Y + 0.45, -2.27);
  shell.box(4.45, 0.07, 0.08, PAL.wood, -5.5, ATTIC_Y + 0.92, -2.27).box(0.08, 0.07, 1.1, PAL.wood, -3.3, ATTIC_Y + 0.92, -2.85);
  // a rug before the fire
  shell.cyl(1.62, 1.62, 0.02, PAL.rugBorder, A.hearth - 0.3, FLOOR + 0.01, -0.35, 0, 0, 0, 24);
  shell.cyl(1.45, 1.45, 0.025, PAL.rug, A.hearth - 0.3, FLOOR + 0.015, -0.35, 0, 0, 0, 24);
  const lodgeMesh = shell.mesh();
  // (the rug's two discs are squashed into an oval by scaling... kept round: the floor plan is shallow)
  add(lodgeMesh);

  // the hearth: a stone fireplace, a sooty opening, a wooden mantel, the fire in it and a pot on a chain
  const hearth = new THREE.Group();
  const hk = kit();
  hk.box(3.7, 0.18, 1.9, PAL.stoneDark, 0, FLOOR + 0.09, 0.15);
  for (const sx of [-1, 1]) {
    for (let r = 0; r < 4; r++) {
      hk.box(0.62 + jit(0.06), 0.46, 1.36, [PAL.stone, PAL.stoneLight, PAL.stoneDark][(r + (sx > 0 ? 1 : 0)) % 3], sx * 1.27 + jit(0.03), FLOOR + 0.42 + r * 0.47, 0, 0, jit(0.05), jit(0.03));
    }
  }
  hk.box(1.95, 1.62, 0.2, PAL.soot, 0, FLOOR + 0.9, -0.55).box(1.95, 0.2, 1.1, PAL.soot, 0, FLOOR + 0.12, -0.05);
  hk.box(3.5, 0.26, 1.55, PAL.frame, 0, FLOOR + 2.05, 0.05);
  for (let r = 0; r < 4; r++) {
    for (let j = 0; j < 4; j++) hk.box(0.6 + jit(0.05), 0.4, 1.1, [PAL.stone, PAL.stoneDark, PAL.stoneLight][(r + j) % 3], -0.92 + j * 0.61 + (r % 2) * 0.15 - 0.07, FLOOR + 2.42 + r * 0.42, -0.12, 0, 0, jit(0.03));
  }
  // the iron crane the pot hangs from
  hk.box(0.06, 1.0, 0.06, PAL.iron, -0.85, FLOOR + 1.35, 0.55).box(0.9, 0.05, 0.05, PAL.iron, -0.42, FLOOR + 1.83, 0.55);
  const hearthMesh = hk.mesh();
  hearth.add(hearthMesh);
  hearth.position.set(A.hearth, 0, -D / 2 + 0.9);
  add(tag(hearth, 'hearth'));
  out.hearth = hearth;

  // the fire: crossed logs, glowing embers, flames (bright, not shaded, flickered by the scene)
  const fire = new THREE.Group();
  const fk = kit();
  fk.log(1.1, 0.11, PAL.bark, -0.05, 0.42, 0.02, 'x').log(0.9, 0.1, PAL.bark, 0.05, 0.5, -0.05, 'z');
  fire.add(fk.mesh({ outline: 0.02 }));
  const embers = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.55), new THREE.MeshBasicMaterial({ color: 0xff5a1a }));
  embers.position.set(0, 0.34, 0);
  fire.add(embers);
  out.embers = embers;
  const flameOuter = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.95 }), flameInner = new THREE.MeshBasicMaterial({ color: 0xffd36a });
  out.flames = [];
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.26 - i * 0.03, 0.9 - i * 0.15, 7), flameOuter);
    f.position.set((i - 1) * 0.3, 0.8, 0.02);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.5, 6), flameInner);
    inner.position.set(0, -0.12, 0.05);
    f.add(inner);
    fire.add(f);
    out.flames.push(f);
  }
  // (raised onto the hearth's floor: QA 2026-12-02 WORLD-6, the logs and embers were buried in it)
  fire.position.set(A.hearth, 0.2, -D / 2 + 1.25);
  add(fire);
  out.fire = fire;
  const potK = kit();
  potK.put(new THREE.LatheGeometry([[0, 0], [0.24, 0.02], [0.32, 0.16], [0.31, 0.34], [0.27, 0.42], [0.3, 0.45], [0.26, 0.47]].map(([x, y]) => new THREE.Vector2(x, y)), 12), PAL.iron, 0, -0.24, 0);
  potK.cyl(0.012, 0.012, 0.42, PAL.iron, 0, 0.42, 0);
  const pot = potK.mesh({ outline: 0.02 });
  pot.position.set(A.hearth - 0.42, FLOOR + 1.12, -D / 2 + 1.45);
  add(pot);
  out.pot = pot;
  // the stew in the pot (2026-12-05, food): brown, with bits of carrot and potato, while it cooks and waits for supper
  const stewK = kit();
  stewK.cyl(0.275, 0.275, 0.03, 0x7a4426, 0, 0.12, 0, 0, 0, 0, 14).ball(0.04, 0xd9822b, 0.08, 0.14, 0.05).ball(0.045, 0xe8d39a, -0.07, 0.14, -0.06).ball(0.035, 0xd9822b, -0.04, 0.14, 0.1);
  const stewTop = stewK.mesh({ outline: 0 });
  stewTop.visible = false;
  pot.add(stewTop);
  out.stewTop = stewTop;

  // Ana's rocking chair, built round her sitting pose as measured from her bones (2026-12-05, Oleg: "she looks like she
  // is merged with the chair"): her sitting motion puts her hips 0.66 behind her group, so the seat runs from just behind
  // her hips to just past her knees, its back behind her spine, the cushion under her thighs; a yarn basket beside it
  // (the chair itself is now a build spot's piece, built at the workbench before she can sit in it: 2026-12-05, Oleg,
  // "remove ana initial chair - it needs to be built first before usable"; ROCKER below, its spot in CFG.spots)
  const ck = kit();
  const cx = A.chair + 0.23, cz = -0.86;
  // (the yarn basket goes with her rocking chair now, wherever it's built: ROCKER below)
  void ck; void cx; void cz;

  // the water barrel against the back wall left of the fireplace (2026-12-05, Oleg: water to drink at its own place): staves
  // and two iron hoops, open at the top; the water in it rises and falls with what's in store (scene.js)
  // (an invisible box round each, to catch taps)
  const hitBox = (w2, h2, d2) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, d2), new THREE.MeshBasicMaterial({ visible: false })); m.position.y = h2 / 2; return m; };
  const barrel = new THREE.Group();
  // (staves round an open top, so the water shows inside; a dark bottom)
  const brk = kit();
  for (let i = 0; i < 14; i++) {
    const t = (i / 14) * Math.PI * 2;
    brk.box(0.155, 0.9, 0.05, i % 2 ? PAL.wood : PAL.plank, Math.sin(t) * 0.32, 0.45, Math.cos(t) * 0.32, 0, t, 0);
  }
  brk.cyl(0.31, 0.31, 0.04, PAL.plankDark, 0, 0.04, 0, 0, 0, 0, 14);
  for (const y of [0.2, 0.74]) brk.put(new THREE.TorusGeometry(0.345, 0.025, 4, 18), PAL.iron, 0, y, 0, Math.PI / 2, 0, 0);
  barrel.add(brk.mesh());
  const wtk = kit();
  wtk.cyl(0.3, 0.3, 0.03, 0x4f8fc8, 0, 0, 0, 0, 0, 0, 14);
  const barrelWater = wtk.mesh({ outline: 0.005 });
  barrel.add(barrelWater);
  barrel.add(hitBox(0.9, 1.1, 0.9));
  barrel.position.set(A.barrel, FLOOR, -2.65);
  add(tag(barrel, 'barrel'));
  out.barrel = { group: barrel, water: barrelWater };

  // the table at the far end of the workshop room (2026-12-05, Oleg: meals at their own place), a bench behind it; the
  // food in store stands on it, a bowl for each stew portion and the cans beside (scene.js shows them)
  const table = new THREE.Group();
  const tbk = kit();
  tbk.box(1.0, 0.07, 0.8, PAL.wood, 0, 0.76, 0);
  for (const sx of [-0.42, 0.42]) for (const sz of [-0.32, 0.32]) tbk.box(0.07, 0.74, 0.07, PAL.plankDark, sx, 0.37, sz);
  tbk.box(1.0, 0.06, 0.32, PAL.plank, 0, 0.44, -0.72);
  for (const sx of [-0.4, 0.4]) tbk.box(0.06, 0.42, 0.26, PAL.plankDark, sx, 0.21, -0.72);
  table.add(tbk.mesh());
  const tableBowls = [], tableCans = [];
  for (let i = 0; i < 3; i++) {
    const k = kit();
    k.cyl(0.13, 0.08, 0.08, 0xb58658, 0, 0.04, 0, 0, 0, 0, 10).cyl(0.115, 0.115, 0.012, 0x7a4426, 0, 0.075, 0, 0, 0, 0, 10);
    const m = k.mesh({ outline: 0.01 });
    m.position.set(-0.3 + i * 0.3, 0.8, 0.12);
    m.visible = false;
    table.add(m);
    tableBowls.push(m);
  }
  for (let i = 0; i < 3; i++) {
    const c = kit();
    c.cyl(0.06, 0.06, 0.14, 0xa8b0b8, 0, 0.07, 0, 0, 0, 0, 10).cyl(0.062, 0.062, 0.07, 0xc0503a, 0, 0.07, 0, 0, 0, 0, 10);
    const m = c.mesh({ outline: 0.01 });
    m.position.set(-0.3 + i * 0.16, 0.8, -0.2);
    m.visible = false;
    table.add(m);
    tableCans.push(m);
  }
  table.add(hitBox(1.2, 1.0, 1.4));
  table.position.set(A.table, FLOOR, -0.5);
  add(tag(table, 'table'));
  out.table = { group: table, bowls: tableBowls, cans: tableCans };

  // the woodbox: an open plank box; its logs and split firewood show what's stored (the scene shows and hides them)
  const woodbox = new THREE.Group();
  const wb = kit();
  wb.box(1.44, 0.08, 0.94, PAL.plankDark, 0, 0.04, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) wb.box(1.44, 0.2, 0.06, i % 2 ? PAL.plank : PAL.plankDark, 0, 0.14 + i * 0.21, s * 0.44);
    for (let i = 0; i < 3; i++) wb.box(0.06, 0.2, 0.86, i % 2 ? PAL.plankDark : PAL.plank, s * 0.69, 0.14 + i * 0.21, 0);
    wb.box(0.09, 0.72, 0.09, PAL.frame, s * 0.69, 0.36, 0.44).box(0.09, 0.72, 0.09, PAL.frame, s * 0.69, 0.36, -0.44);
  }
  woodbox.add(wb.mesh());
  woodbox.position.set(A.woodbox, FLOOR, -2.4);
  add(tag(woodbox, 'woodbox'));
  out.woodbox = woodbox;
  const logMesh = (len, r) => { const k = kit(); k.log(len, r, PAL.bark, 0, 0, 0, 'x'); return k.mesh({ outline: 0.02 }); };
  out.storeLogs = [];
  out.storeFirewood = [];
  for (let i = 0; i < 6; i++) {
    const l = logMesh(1.1, 0.13);
    // (each row's top over the rim: QA 2026-12-02 WORLD-3, the bottom row hid under it)
    l.position.set(0, 0.74 + Math.floor(i / 3) * 0.25, -0.25 + (i % 3) * 0.25);
    woodbox.add(l);
    out.storeLogs.push(l);
    const fk2 = kit();
    fk2.box(0.5, 0.16, 0.16, PAL.woodLight, 0, 0, 0).box(0.5, 0.16, 0.05, PAL.bark, 0, 0, -0.09);
    const f = fk2.mesh({ outline: 0.02 });
    // (stacked in front of the box, clear of the inner wall: QA 2026-12-02 WORLD-4, it poked through)
    f.position.set(-0.36 + (i % 3) * 0.36, 0.08 + Math.floor(i / 3) * 0.17, 0.78);
    f.rotation.y = Math.PI / 2;
    woodbox.add(f);
    out.storeFirewood.push(f);
  }

  // the chopping block: a stump with rings on its cut face and an axe left in it
  const block = new THREE.Group();
  const bk = kit();
  bk.cyl(0.47, 0.52, 0.7, PAL.bark, 0, FLOOR + 0.35, 0, 0, 0, 0, 12).cyl(0.42, 0.42, 0.02, PAL.woodLight, 0, FLOOR + 0.71, 0, 0, 0, 0, 12).cyl(0.22, 0.22, 0.025, PAL.wood, 0, FLOOR + 0.715, 0, 0, 0, 0, 10);
  block.add(bk.mesh());
  // the axe left in it: its own mesh, hidden while Luka has an axe in hand (he took it: QA 2026-12-02 PEOPLE-2)
  const ba = kit();
  ba.cyl(0.035, 0.035, 0.75, PAL.wood, 0.12, FLOOR + 1.08, 0, 0, 0, -0.5, 6).box(0.26, 0.15, 0.05, PAL.iron, -0.02, FLOOR + 0.78, 0, 0, 0, -0.5);
  out.blockAxe = ba.mesh({ outline: 0.02 });
  block.add(out.blockAxe);
  // (built on the floor's height from when it stood inside: sunk to the snow outside: QA 2026-12-05c WORLD-1)
  block.position.set(A.block, -FLOOR - 0.04, -1.2);
  add(tag(block, 'block'));
  out.block = block;

  // the broken window (one pane gone), the planks to board it leaning beside it, and the boards once it's done
  const win = new THREE.Group();
  const wkk = kit();
  windowFrame(wkk, 2, 1.6, { broken: true });
  const winMesh = wkk.mesh();
  winMesh.position.set(0, 2.4, 0.06);
  win.add(winMesh);
  out.boards = [0, 1, 2].map((i) => {
    const k = kit();
    k.box(2.35, 0.32, 0.08, i % 2 ? PAL.plankDark : PAL.plank, 0, 0, 0);
    for (const sx of [-1, 1]) k.ball(0.03, PAL.iron, sx * 1.0, 0, 0.05);
    const b = k.mesh({ outline: 0.02 });
    b.position.set(0, 1.85 + i * 0.55, 0.24);
    b.rotation.z = (i - 1) * 0.08;
    win.add(b);
    return b;
  });
  out.leaning = [0, 1, 2].map((i) => {
    const k = kit();
    k.box(0.3, 2.2, 0.08, i % 2 ? PAL.plankDark : PAL.plank, 0, 0, 0);
    const b = k.mesh({ outline: 0.02 });
    // (left of the window: the right corner has the woodbox now)
    b.position.set(-1.45 - i * 0.25, FLOOR + 1.05, 0.5);
    b.rotation.z = -0.22;
    win.add(b);
    return b;
  });
  win.position.set(A.window, 0, -D / 2 + 0.2);
  add(tag(win, 'window'));
  out.win = win;

  // the door: planks on two braces with iron straps and a ring, hinged at the back edge of its opening
  const doorPivot = new THREE.Group();
  doorPivot.position.set(A.lodgeR, 0, 0.4);
  const dk = kit();
  for (let i = 0; i < 5; i++) dk.box(0.12, 3.0, 0.47, i % 2 ? PAL.plankDark : PAL.plank, 0, FLOOR + 1.5, 0.24 + i * 0.48);
  for (const y of [0.7, 2.4]) dk.box(0.16, 0.18, 2.3, PAL.frame, -0.07, FLOOR + y, 1.2).box(0.18, 0.08, 1.4, PAL.iron, 0.02, FLOOR + y, 0.72);
  dk.put(new THREE.TorusGeometry(0.1, 0.02, 5, 10), PAL.iron, 0.09, FLOOR + 1.45, 2.15, 0, Math.PI / 2, 0);
  doorPivot.add(dk.mesh());
  add(tag(doorPivot, 'door'));
  out.doorPivot = doorPivot;
  // its frame
  const fr = kit();
  fr.box(0.5, 3.1, 0.16, PAL.frame, A.lodgeR, FLOOR + 1.55, 0.36).box(0.5, 3.1, 0.16, PAL.frame, A.lodgeR, FLOOR + 1.55, 2.84).box(0.56, 0.2, 2.64, PAL.frame, A.lodgeR, FLOOR + 3.08, 1.6);
  fr.box(1.0, 0.14, 2.5, PAL.stone, A.lodgeR + 0.45, 0.07, 1.6);
  add(fr.mesh());

  // the snowed-in room's drift (one mesh, scaled down by the scene as it's cleared), the shovel leaning by it
  const dr = kit();
  dr.put(roughDome(1, 26, 0.07), PAL.snow);
  const drift = dr.mesh({ outline: 0.03 });
  drift.scale.set(3, 2.6, 3);
  drift.position.set(A.drift, 0.2, -0.6);
  add(tag(drift, 'drift'));
  out.drift = drift;
  const sk = kit();
  sk.cyl(0.035, 0.035, 1.5, PAL.wood, 0, 0.75, 0, 0, 0, 0, 6).box(0.2, 0.06, 0.06, PAL.wood, 0, 1.5, 0).box(0.34, 0.42, 0.03, PAL.iron, 0, -0.18, 0.02);
  const shovel = sk.mesh({ outline: 0.02 });
  // (leaning on the inner wall's post, beside the drift, not buried in it)
  shovel.position.set(A.wallA + 0.42, FLOOR + 0.42, 0.3);
  shovel.rotation.z = 0.24;
  add(tag(shovel, 'drift'));
  out.shovel = shovel;

  // the workbench (2026-12-05, Oleg: "instead of having the workbench broken in the beginning leave an optional build
  // slot"): built on a build spot downstairs, the one the player picks (2026-12-22, Oleg), in pieces, appearing as Luka
  // hammers (the Roblox build reveals a piece per hit), then standing for good; scene.js puts it on its spot
  const gold = new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: 0.9 });
  const benchBuilt = new THREE.Group();
  const piece = (fill) => { const k = kit(); fill(k); const m = k.mesh(); benchBuilt.add(m); return m; };
  out.benchParts = [
    ...[-1.2, 1.2].flatMap((sx) => [-0.45, 0.45].map((sz) => piece((k) => k.box(0.16, 0.95, 0.16, PAL.plank, sx, FLOOR + 0.47, sz)))),
    piece((k) => k.box(2.6, 0.06, 1.0, PAL.plankDark, 0, FLOOR + 0.35, 0)),
    piece((k) => k.box(2.8, 0.18, 1.2, PAL.wood, 0, FLOOR + 0.95, 0)),
    piece((k) => k.box(0.36, 0.22, 0.3, PAL.iron, -1.05, FLOOR + 1.15, 0.38).box(0.08, 0.08, 0.5, PAL.iron, -1.05, FLOOR + 1.13, 0.6)),
    piece((k) => k.box(0.7, 0.12, 0.02, 0xa8b0b8, 0.35, FLOOR + 1.1, 0.1, 0, 0.3, 0).box(0.18, 0.12, 0.06, PAL.frame, 0.75, FLOOR + 1.1, 0.24, 0, 0.3, 0)),
  ];
  // an invisible tap box round the bench, so a tap in a gap still counts (QA 2026-12-05 WORLD-3)
  const tapBox = (w2, h2, d2) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, d2), new THREE.MeshBasicMaterial({ visible: false })); m.position.y = FLOOR + h2 / 2; return m; };
  benchBuilt.add(tapBox(2.9, 1.3, 1.3));
  benchBuilt.position.set(A.workbench, 0, -1.6);
  add(tag(benchBuilt, 'workbench'));
  out.benchBuilt = benchBuilt;

  // the build spots (2026-12-05, Oleg: "expand the house to include more rooms and more building spots"): one in the
  // ground floor's right room, where the chopping block stood, two in the attic's bunk room and two in its store room.
  // Each has a gold plate like the workbench's (shown once the workbench stands: every piece of furniture is made at
  // it) and the three pieces that can go there, each appearing piece by piece as Luka hammers; scene.js shows the one
  // chosen. (The bunk room's beds stand clear of the stairwell; shelves stand back against the wall.)
  out.spots = {};
  // (SPOT_Z: exported, below)
  // Ana's rocking chair, built round her sitting pose as measured from her bones (2026-12-05, Oleg: "she looks like she
  // is merged with the chair"): her sitting motion puts her hips 0.66 behind her group, so the seat runs from just behind
  // her hips to just past her knees, its back behind her spine, the cushion under her thighs; in pieces, as it's built
  const ROCKER = (() => {
    const cx = 0.23, cz = 0, half = 0.32, back = cz - half - 0.04;
    return [
      (k, y) => { for (const sx of [-1, 1]) k.put(new THREE.TorusGeometry(1.4, 0.045, 5, 14, 0.62), PAL.woodLight, cx + sx * 0.45, y + 1.42, cz, 0, Math.PI / 2, -Math.PI / 2 - 0.31); },
      (k, y) => {
        const seat = y + 0.32;
        for (const sx of [-1, 1]) {
          k.box(0.08, seat - y, 0.08, PAL.wood, cx + sx * 0.45, (seat + y) / 2, cz + half - 0.04);
          k.box(0.08, seat - y, 0.08, PAL.wood, cx + sx * 0.45, (seat + y) / 2, back + 0.04);
        }
        k.box(0.98, 0.08, half * 2 + 0.04, PAL.wood, cx, seat - 0.04, cz);
      },
      (k, y) => {
        const seat = y + 0.32;
        for (const sx of [-1, 1]) k.box(0.09, 1.4, 0.09, PAL.wood, cx + sx * 0.45, seat + 0.66, back);
        for (let i = 0; i < 4; i++) k.box(0.07, 1.0, 0.04, PAL.woodLight, cx - 0.27 + i * 0.18, seat + 0.68, back);
        k.box(0.98, 0.1, 0.07, PAL.wood, cx, seat + 1.32, back).box(0.98, 0.08, 0.06, PAL.wood, cx, seat + 0.14, back);
      },
      (k, y) => {
        const seat = y + 0.32;
        for (const sx of [-1, 1]) k.box(0.1, 0.07, half * 2 + 0.08, PAL.woodLight, cx + sx * 0.49, seat + 0.33, cz).box(0.08, 0.3, 0.08, PAL.wood, cx + sx * 0.49, seat + 0.16, cz + half);
        k.box(0.92, 0.06, half * 2 - 0.04, PAL.cushion, cx, seat + 0.03, cz + 0.02);
        // (her yarn basket beside it)
        k.cyl(0.26, 0.21, 0.26, PAL.wood, cx - 0.92, y + 0.13, cz + 0.45, 0, 0, 0, 10);
        k.ball(0.13, PAL.lilac, cx - 0.97, y + 0.3, cz + 0.4).ball(0.11, PAL.cream, cx - 0.83, y + 0.3, cz + 0.52).ball(0.1, 0xb05a5a, cx - 0.99, y + 0.31, cz + 0.56);
      },
    ];
  })();
  const FURNITURE = {
    bed: [
      (k, y) => { for (const sx of [-0.92, 0.92]) for (const sz of [-0.4, 0.4]) k.box(0.12, 0.4, 0.12, PAL.plankDark, sx, y + 0.2, sz); },
      (k, y) => k.box(1.96, 0.06, 0.86, PAL.plankDark, 0, y + 0.36, 0).box(2.0, 0.14, 0.08, PAL.wood, 0, y + 0.36, 0.45).box(2.0, 0.14, 0.08, PAL.wood, 0, y + 0.36, -0.45),
      (k, y) => k.box(0.1, 0.85, 0.98, PAL.wood, -1.02, y + 0.5, 0).box(0.1, 0.55, 0.98, PAL.wood, 1.02, y + 0.35, 0),
      (k, y) => k.box(1.86, 0.16, 0.84, PAL.cream, 0, y + 0.47, 0).box(0.42, 0.12, 0.62, 0xf6f0e2, -0.68, y + 0.6, 0),
      (k, y) => k.box(1.2, 0.07, 0.9, PAL.rug, 0.3, y + 0.58, 0).box(0.16, 0.075, 0.9, PAL.rugBorder, -0.25, y + 0.585, 0),
    ],
  };
  const hidden = () => new THREE.MeshBasicMaterial({ visible: false });
  for (const s of CFG.spots) {
    const y0 = s.floor ? ATTIC_Y : FLOOR;
    const g = new THREE.Group();
    const plateG = new THREE.Group();
    const pm = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.02, 1.1), new THREE.MeshBasicMaterial({ color: 0xc89a6a, transparent: true, opacity: 0.45 }));
    pm.position.y = y0 + 0.012;
    plateG.add(pm);
    for (const [w2, d2, x2, z2] of [[2.3, 0.06, 0, 0.52], [2.3, 0.06, 0, -0.52], [0.06, 1.1, 1.12, 0], [0.06, 1.1, -1.12, 0]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w2, 0.025, d2), gold);
      bar.position.set(x2, y0 + 0.02, z2);
      plateG.add(bar);
    }
    // (short gold pegs at its corners: the attic's floor is seen almost edge on, where a flat plate hardly shows)
    for (const [x2, z2] of [[-1.12, -0.52], [1.12, -0.52], [-1.12, 0.52], [1.12, 0.52]]) {
      const peg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.32, 0.07), gold);
      peg.position.set(x2, y0 + 0.16, z2);
      plateG.add(peg);
    }
    const pbox = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.6, 1.2), hidden());
    pbox.position.y = y0 + 0.8;
    plateG.add(pbox);
    g.add(plateG);
    const items = {};
    // (what can go on this spot: a bed, a chair or Ana's rocking chair; no shelf: Oleg, 2026-12-05)
    for (const item of s.only || ['bed', 'rocker']) {
      const fills = item === 'rocker' ? ROCKER : FURNITURE[item];
      const ig = new THREE.Group();
      const parts = fills.map((fill) => { const k = kit(); fill(k, y0); const m = k.mesh(); ig.add(m); return m; });
      const tb = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.1), hidden());
      tb.position.y = y0 + 0.7;
      ig.add(tb);
      ig.visible = false;
      g.add(ig);
      items[item] = { group: ig, parts };
    }
    g.position.set(s.x, 0, SPOT_Z[s.id]);
    add(tag(g, `spot:${s.id}`));
    out.spots[s.id] = { plate: plateG, items, z: SPOT_Z[s.id] };
  }

  // --- outside ---
  // the snow pile by the door: lumpy, with a few soft heaps on it
  const pk = kit();
  pk.put(roughDome(1, 18, 0.1), PAL.snow, 0, 0, 0, 0, 0, 0, 1.5, 1, 1.2);
  const pile = pk.mesh({ outline: 0.03 });
  pile.position.set(A.snowPile, 0, -0.8);
  add(tag(pile, 'snowPile'));
  out.pile = pile;
  // the lantern post: a wooden post with an arm, the lantern hanging from it (its glass glows at dusk)
  const lp = kit();
  lp.cyl(0.11, 0.13, 2.9, PAL.frame, 0, 1.45, 0, 0, 0, 0, 7).box(0.9, 0.1, 0.1, PAL.frame, 0.4, 2.85, 0).box(0.36, 0.08, 0.08, PAL.frame, 0.2, 2.62, 0, 0, 0, 0.8);
  lp.cyl(0.01, 0.01, 0.2, PAL.iron, 0.78, 2.72, 0).box(0.36, 0.06, 0.36, PAL.iron, 0.78, 2.6, 0).box(0.36, 0.06, 0.36, PAL.iron, 0.78, 2.12, 0);
  lp.cone(0.26, 0.18, PAL.iron, 0.78, 2.7, 0, 0, Math.PI / 4, 0, 4).box(0.3, 0.12, 0.3, PAL.snow, 0.4, 2.95, 0);
  const postMesh = lp.mesh();
  postMesh.position.set(A.post - 0.78, 0, -0.6);
  add(postMesh);
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.28), new THREE.MeshToonMaterial({ gradientMap: TOON, color: 0xffd27a, emissive: 0xffb040, emissiveIntensity: 1.5 }));
  lantern.position.set(A.post, 2.36, -0.6);
  add(lantern);
  out.lantern = lantern;
  // the fallen pine: a long trunk with snow along its top, a broken stump end, a crown of branches, the cut logs stacked
  const fallen = new THREE.Group();
  const tk = kit();
  tk.cyl(0.36, 0.5, 9, PAL.bark, 1.5, 0.45, 0, 0, 0, Math.PI / 2 - 0.08, 10);
  tk.cyl(0.4, 0.4, 0.04, PAL.woodLight, -3.0, 0.27, 0, 0, 0, Math.PI / 2 - 0.08, 10);
  tk.box(8.6, 0.14, 0.5, PAL.snow, 1.7, 0.92, 0, 0, 0, -0.08);
  // (the crown flattened front to back and set back a little, so it ends well short of where people walk past it, the
  // same from the camera: 2026-12-22, Oleg, "luka is merging with the tree", its branches reached out to the path)
  for (let i = 0; i < 4; i++) {
    tk.put(new THREE.ConeGeometry(1.5 - i * 0.18, 3.6 - i * 0.4, 7), i % 2 ? PAL.pineDark : PAL.pine, 6.1 + i * 0.25, 0.9 + jit(0.15), -0.25 + jit(0.1), jit(0.15), jit(0.12), -Math.PI / 2 + jit(0.15), 1, 1, 0.55);
  }
  tk.put(new THREE.ConeGeometry(1.0, 2.4, 7), PAL.snow, 6.4, 1.6, -0.25, 0, 0, -Math.PI / 2 - 0.2, 1, 1, 0.55);
  fallen.add(tk.mesh({ outline: 0.035 }));
  out.woodLogs = [];
  for (let i = 0; i < CFG.wood.stock; i++) {
    const k = kit();
    k.log(0.9, 0.2, PAL.bark, 0, 0, 0, 'z');
    const l = k.mesh({ outline: 0.02 });
    // (stacked off to the side, out of his swing: 2026-12-05, Oleg: he was chopping the wood already cut)
    l.position.set(2.9 + (i % 3) * 0.45, 0.22 + Math.floor(i / 3) * 0.38, 0.75);
    fallen.add(l);
    out.woodLogs.push(l);
  }
  // the section he chops: a length of trunk lying across in front of him, where his axe comes down
  // (behind the path now, ending short of it, with him stepping off the path to chop it (scene.js CHOP_Z): people walking
  // by went through it at the knees: 2026-12-22, Oleg, "luka is merging with the tree")
  const ch = kit();
  ch.log(0.7, 0.24, PAL.bark, 1.1, 0.24, 0.85, 'z');
  ch.box(0.3, 0.06, 0.4, PAL.woodLight, 1.45, 0.03, 0.95, 0, 0.4, 0).box(0.22, 0.05, 0.3, PAL.woodLight, 0.8, 0.03, 1.1, 0, -0.6, 0);
  fallen.add(ch.mesh({ outline: 0.025 }));
  fallen.position.set(A.pine - 1.5, 0, -0.6);
  add(tag(fallen, 'pine'));
  out.fallen = fallen;
  // the salvage crate: boards with iron corners, snow on its lid
  const crate = new THREE.Group();
  const cr = kit();
  for (let i = 0; i < 3; i++) cr.box(1.2, 0.28, 0.9, i % 2 ? PAL.plankDark : PAL.plank, 0, 0.15 + i * 0.29, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cr.box(0.08, 0.92, 0.08, PAL.iron, sx * 0.58, 0.46, sz * 0.43);
  cr.box(1.25, 0.1, 0.95, PAL.iron, 0, 0.78, 0).box(1.15, 0.14, 0.86, PAL.snow, 0, 0.9, 0);
  crate.add(cr.mesh());
  crate.position.set(A.crate, 0, -0.5);
  add(tag(crate, 'crate'));
  out.crate = crate;

  // the snares (2026-12-05, food): three wire loops on stakes in the snow between the lantern post and the pine, a cord
  // along them; before they're set, their bundle of stakes lies there; each dawn's catch lies by the loops
  const snares = new THREE.Group();
  const snk = kit();
  for (const dx of [-0.9, 0, 0.9]) {
    snk.cyl(0.03, 0.035, 0.55, PAL.frame, dx, 0.2, 0, 0, 0, jit(0.1), 6);
    snk.put(new THREE.TorusGeometry(0.13, 0.014, 5, 14), PAL.iron, dx + 0.2, 0.1, 0.06, 0, Math.PI / 2 - 0.3, 0);
  }
  snk.box(1.8, 0.018, 0.018, PAL.wood, 0, 0.4, 0);
  const snaresSet = snk.mesh({ outline: 0.012 });
  snares.add(snaresSet);
  // (the stakes stand leaned together in a little teepee with the wire coiled on them, so they can be seen before
  // they're set: lying flat they were a stick in the snow: player test 2026-12-05d)
  const sbk = kit();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    sbk.cyl(0.035, 0.04, 1.0, PAL.frame, Math.cos(a) * 0.14, 0.45, Math.sin(a) * 0.14, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3, 6);
  }
  sbk.put(new THREE.TorusGeometry(0.12, 0.02, 5, 14), PAL.iron, 0, 0.62, 0, Math.PI / 2, 0, 0);
  sbk.put(new THREE.TorusGeometry(0.1, 0.02, 5, 14), PAL.iron, 0, 0.68, 0, Math.PI / 2, 0, 0);
  const snaresBundle = sbk.mesh({ outline: 0.012 });
  snares.add(snaresBundle);
  const caught = [-0.55, 0.35, 1.15].map((dx, i) => {
    const m = makeHare();
    m.position.set(dx, 0, 0.35);
    m.rotation.y = 0.4 - i * 0.5;
    snares.add(m);
    return m;
  });
  const snaresBox = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 1.4), new THREE.MeshBasicMaterial({ visible: false }));
  snaresBox.position.y = 0.5;
  snares.add(snaresBox);
  snares.position.set(A.snares, 0, -0.6);
  add(tag(snares, 'snares'));
  out.snares = { group: snares, set: snaresSet, bundle: snaresBundle, caught };

  // the hunter's cabin past the wolf (2026-12-05, the wolf gate): a small log cabin under a snowy roof, a stone chimney, a
  // boarded-up window and antlers over its plank door, shut till Luka searches it, then standing open on the dark inside
  const cabin = new THREE.Group();
  const cbk = kit(), CW = 4.4, CD = 3.2, CH = 2.5, R = 0.19, dz = CD / 2;
  // (the dark inside, seen through the open door)
  cbk.box(CW - 0.3, CH - 0.1, 0.05, 0x1a1410, 0, CH / 2, dz - 0.7);
  for (let i = 0, y = R; y < CH; i++, y += 0.36) {
    const col = i % 2 ? PAL.logDark : PAL.log;
    cbk.log(CW + 0.5, R, col, 0, y, -dz, 'x');
    cbk.log(CD + 0.5, R, col, -CW / 2, y + 0.18, 0, 'z').log(CD + 0.5, R, col, CW / 2, y + 0.18, 0, 'z');
    // (the front, round the door, x -0.55..0.55 up to 2.1, and the window, x 0.95..1.85, y 1.0..1.8)
    const L = CW / 2 + 0.25;
    if (y > 2.1) cbk.log(CW + 0.5, R, col, 0, y, dz, 'x');
    else {
      cbk.log(L - 0.55, R, col, (-L - 0.55) / 2, y, dz, 'x');
      if (y > 1.0 && y < 1.8) cbk.log(0.4, R, col, 0.75, y, dz, 'x').log(L - 1.85, R, col, (1.85 + L) / 2, y, dz, 'x');
      else cbk.log(L - 0.55, R, col, (0.55 + L) / 2, y, dz, 'x');
    }
  }
  // the window, boarded across
  cbk.box(0.9, 0.8, 0.05, PAL.glass, 1.4, 1.42, dz - 0.05);
  cbk.box(1.1, 0.14, 0.06, PAL.plank, 1.4, 1.5, dz + 0.22, 0, 0, 0.32).box(1.1, 0.14, 0.06, PAL.plankDark, 1.4, 1.32, dz + 0.24, 0, 0, -0.28);
  // the roof: two slopes meeting over the middle, snow on both, the gables boarded
  const pitch = Math.atan2(1.15, dz + 0.5), slope = Math.hypot(1.15, dz + 0.5) + 0.15;
  for (const s of [1, -1]) {
    const zc = s * (dz + 0.5) / 2, yc = CH + 0.05 + 0.575 + 0.08;
    cbk.box(CW + 1.0, 0.14, slope, s > 0 ? PAL.roof : PAL.roofDark, 0, yc, zc, s * pitch);
    cbk.box(CW + 0.92, 0.12, slope - 0.12, PAL.snow, 0, yc + 0.12 * Math.cos(pitch), zc + s * 0.12 * Math.sin(pitch), s * pitch);
  }
  const gable = new THREE.Shape([new THREE.Vector2(-(dz + 0.2), 0), new THREE.Vector2(dz + 0.2, 0), new THREE.Vector2(0, 1.12)]);
  for (const s of [-1, 1]) cbk.put(new THREE.ExtrudeGeometry(gable, { depth: 0.2, bevelEnabled: false }), PAL.plank, s * CW / 2 - 0.1, CH + 0.02, 0, 0, Math.PI / 2, 0);
  // the chimney, stone, capped with snow
  cbk.box(0.62, 2.1, 0.62, PAL.stone, CW / 2 - 0.85, CH + 1.15, -0.55).box(0.74, 0.12, 0.74, PAL.stoneDark, CW / 2 - 0.85, CH + 2.24, -0.55).box(0.66, 0.1, 0.66, PAL.snow, CW / 2 - 0.85, CH + 2.34, -0.55);
  // antlers over the door, a plank step before it, a woodpile and a drift against the left wall
  cbk.box(0.2, 0.15, 0.06, PAL.cream, 0, 2.38, dz + 0.24);
  for (const s of [-1, 1]) {
    cbk.cyl(0.022, 0.03, 0.42, PAL.woodLight, s * 0.2, 2.55, dz + 0.24, 0, 0, -s * 0.75, 5);
    cbk.cyl(0.018, 0.022, 0.2, PAL.woodLight, s * 0.3, 2.66, dz + 0.24, 0, 0, s * 0.25, 5);
  }
  cbk.box(1.5, 0.12, 0.7, PAL.plankDark, 0, 0.06, dz + 0.4);
  for (const [lx, ly] of [[-0.3, 0.14], [0, 0.14], [0.3, 0.14], [-0.15, 0.4], [0.15, 0.4], [0, 0.66]]) cbk.log(0.8, 0.14, PAL.bark, -CW / 2 - 0.75 + lx, ly, 0.6, 'z');
  cbk.put(roughDome(1, 14, 0.1), PAL.snow, -CW / 2 - 0.2, 0, -0.9, 0, 0, 0, 1.1, 0.7, 1.4);
  cabin.add(cbk.mesh({ outline: 0.03 }));
  // the door, on its hinge at the doorway's left edge: swung open once he's searched it
  const cabinDoor = new THREE.Group();
  const cdk = kit();
  for (let i = 0; i < 4; i++) cdk.box(0.27, 2.0, 0.09, i % 2 ? PAL.plankDark : PAL.plank, 0.15 + i * 0.27, 1.0, 0);
  cdk.box(1.04, 0.12, 0.04, PAL.iron, 0.55, 0.45, 0.06).box(1.04, 0.12, 0.04, PAL.iron, 0.55, 1.6, 0.06).ball(0.05, PAL.iron, 0.92, 1.05, 0.08);
  cabinDoor.add(cdk.mesh({ outline: 0.02 }));
  cabinDoor.position.set(-0.55, 0, dz + 0.02);
  cabin.add(cabinDoor);
  const cabinBox = new THREE.Mesh(new THREE.BoxGeometry(CW + 0.6, 3.8, CD + 0.6), new THREE.MeshBasicMaterial({ visible: false }));
  cabinBox.position.y = 1.9;
  cabin.add(cabinBox);
  cabin.position.set(A.cabin, -0.05, -3.4);
  add(tag(cabin, 'cabin'));
  out.cabin = { group: cabin, door: cabinDoor };

  // the road sign out of the valley, a screen past the deer's meadow: a post with two boards pointing on up the valley, the
  // way over the pass (2026-12-22, Oleg)
  const sign = new THREE.Group(), sgk = kit();
  sgk.box(0.18, 2.9, 0.18, PAL.wood, 0, 1.45, 0);
  sgk.box(1.5, 0.34, 0.08, PAL.woodLight, 0.55, 2.45, 0.1, 0, 0, 0.05).box(0.3, 0.24, 0.08, PAL.woodLight, 1.38, 2.48, 0.1, 0, 0, Math.PI / 4);
  sgk.box(1.2, 0.3, 0.08, PAL.plank, 0.45, 1.95, 0.1, 0, 0, -0.06).box(0.24, 0.2, 0.08, PAL.plank, 1.12, 1.92, 0.1, 0, 0, Math.PI / 4);
  sgk.box(1.52, 0.08, 0.12, PAL.snow, 0.55, 2.64, 0.1).box(0.26, 0.1, 0.26, PAL.snow, 0, 2.95, 0);
  sgk.put(roughDome(1, 12, 0.1), PAL.snow, 0, 0, 0, 0, 0, 0, 0.6, 0.35, 0.6);
  sign.add(sgk.mesh({ outline: 0.03 }));
  const signBox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 1.2), new THREE.MeshBasicMaterial({ visible: false }));
  signBox.position.set(0.4, 1.6, 0);
  sign.add(signBox);
  sign.position.set(A.sign, 0, -0.6);
  add(tag(sign, 'sign'));
  out.sign = sign;

  // the colours of the far things by the time of day: d = 0 day, 1 night
  const day = new THREE.Color(0xffffff), night = new THREE.Color(0x46557a), mDay = new THREE.Color(0xc9d3e2), mNight = new THREE.Color(0x26345a);
  out.setNight = (d) => {
    pineMat.color.copy(day).lerp(night, d * 0.8);
    mountMat.color.copy(mDay).lerp(mNight, d);
    stars.material.opacity = Math.max(0, d * 1.2 - 0.2);
  };
  // a snowstorm (2026-12-06): the far mountains and the stars fade into its sky (after setNight, each frame)
  out.setStorm = (k) => {
    mountMat.opacity = 1 - 0.94 * k;
    stars.material.opacity *= 1 - k;
  };
  void mountains;
  void hearthMesh;
  void lodgeMesh;
  return out;
}
