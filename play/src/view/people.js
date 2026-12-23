// The household's real figures (2026-12-01): Luka, Ana and Pip made with Meshy Pro (smooth, A-pose, about 15,000 triangles,
// rigged, their first motions in one file each: assets/people/<who>.glb), painted the game's way so they match the style
// sheet (docs/style/people-style.md):
//   - each triangle takes the colour most of it shows in Meshy's picture, swapped for the style sheet's colour (Meshy's own
//     colours per model were measured with tools/meshy/colours.py);
//   - Meshy's painted face is wiped and each person's own face is drawn on (eyes, brows, nose, cheeks, mouth, freckles),
//     riding on the head bone;
//   - two-tone shading (one shadow step) and a dark outline shell that bends with the skeleton.
// Worked out step by step in tools/style-board.js (the "household" direction); this is the game's copy.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const HEIGHT = 2.35; // a person's height inside their group (the greybox's hat top); the groups scale Ana and Pip down
const TOON = new THREE.DataTexture(new Uint8Array([120, 255]), 2, 1, THREE.RedFormat);
TOON.minFilter = TOON.magFilter = THREE.NearestFilter;
TOON.needsUpdate = true;
const toon = (o) => new THREE.MeshToonMaterial({ gradientMap: TOON, ...o });

// the outline: the body again, pushed out along its normals and drawn inside out in the dark outline colour, and pushed
// back from the eye a little so it shows round the outside edge only, not round small bumps on the face
const SHELL = new THREE.ShaderMaterial({
  uniforms: { thick: { value: 0.03 }, back: { value: 0 }, color: { value: new THREE.Color(0x1d1a24) } },
  vertexShader: `#include <common>
    #include <skinning_pars_vertex>
    uniform float thick; uniform float back;
    void main() {
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      transformed += normalize(objectNormal) * thick;
      vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
      mv.xyz += normalize(mv.xyz) * back * length(modelMatrix[0].xyz);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: 'uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0); \n#include <colorspace_fragment>\n }',
  side: THREE.BackSide,
});

// --- each triangle one flat colour, from Meshy's picture ---
const hex3 = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
function nearest(r, g, b, pal) {
  let bd = Infinity, best = 0;
  pal.forEach(([pr, pg, pb], j) => {
    const rm = (r + pr) / 2, dr = r - pr, dg = g - pg, db = b - pb;
    const dd = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
    if (dd < bd) { bd = dd; best = j; }
  });
  return best;
}
function pixels(map) {
  const img = map.image, c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  return { p: x.getImageData(0, 0, c.width, c.height).data, W: c.width, H: c.height };
}
const BARY = [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6], [0.45, 0.45, 0.1], [0.45, 0.1, 0.45], [0.1, 0.45, 0.45]];
// swap: [Meshy's colour, ours] pairs; ours may be 'cheek' (painted skin, remembered to place the face) or
// { split, above, below } for one Meshy colour on two parts told apart by height (Ana's silver hair and cream trim).
// The new geometry keeps the triangles in order (triangle t is corners 3t..3t+2); cheekTris lists the cheek triangles.
function flatPaint(geo, map, { swap, skin }) {
  const tex = pixels(map), pos = geo.attributes.position, uv = geo.attributes.uv;
  const index = geo.index ? geo.index.array : [...Array(pos.count).keys()];
  geo.computeBoundingBox();
  const bb = geo.boundingBox, tall = bb.max.y - bb.min.y;
  const src = swap.map(([s]) => hex3(s));
  const nTri = index.length / 3, colour = new Array(nTri), cheekTris = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // (the texture's coordinates read once, and each colour matched once: a third of the paint's time on a phone's first
  // load: 2026-12-22, Oleg, "on the phone game is loading 10s")
  const UV = new Float64Array(2 * uv.count);
  for (let i = 0; i < uv.count; i++) { UV[2 * i] = uv.getX(i); UV[2 * i + 1] = uv.getY(i); }
  const matched = new Map(), votes = new Int32Array(src.length);
  for (let t = 0; t < nTri; t++) {
    const ids = [index[3 * t], index[3 * t + 1], index[3 * t + 2]];
    votes.fill(0);
    for (const [a, b, c] of BARY) {
      const u = a * UV[2 * ids[0]] + b * UV[2 * ids[1]] + c * UV[2 * ids[2]];
      const w = a * UV[2 * ids[0] + 1] + b * UV[2 * ids[1] + 1] + c * UV[2 * ids[2] + 1];
      const px = Math.min(tex.W - 1, Math.max(0, Math.floor(u * tex.W))), py = Math.min(tex.H - 1, Math.max(0, Math.floor(w * tex.H)));
      const o = 4 * (py * tex.W + px), r = tex.p[o], g = tex.p[o + 1], bl = tex.p[o + 2];
      if (Math.max(r, g, bl) < 45) continue; // (the black between the picture's islands)
      const rgb = (r << 16) | (g << 8) | bl;
      let j = matched.get(rgb);
      if (j === undefined) matched.set(rgb, (j = nearest(r, g, bl, src)));
      votes[j]++;
    }
    let top = 0;
    for (let j = 1; j < votes.length; j++) if (votes[j] > votes[top]) top = j;
    let ours = swap[top][1];
    if (ours && typeof ours === 'object') {
      ids.forEach((id, k) => v[k].fromBufferAttribute(pos, id));
      ours = ((v[0].y + v[1].y + v[2].y) / 3 - bb.min.y) / tall > ours.split ? ours.above : ours.below;
    }
    if (ours === 'cheek') {
      cheekTris.push(t);
      colour[t] = skin;
    } else colour[t] = ours;
  }
  // (each corner's place, welded by its position to the 1/10000, worked out once as a number: the string keys built three
  // times a corner took 1.4 s a person, most of the first load's wait: 2026-12-22, Oleg, the phone took 30 s to start)
  const key = (p) => `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)},${Math.round(p.z * 1e4)}`;
  const weld = new Map(), wid = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = key(v[0].fromBufferAttribute(pos, i));
    let id = weld.get(k);
    if (id === undefined) weld.set(k, (id = weld.size));
    wid[i] = id;
  }
  const W = weld.size;
  // a stray triangle (a zigzag of trim, a speck) takes the colour two of its three neighbours share; three times over
  const edges = new Map(), keys = [];
  const edgeKey = (a, b) => (a < b ? a * W + b : b * W + a);
  for (let t = 0; t < nTri; t++) {
    const k3 = [wid[index[3 * t]], wid[index[3 * t + 1]], wid[index[3 * t + 2]]];
    keys.push(k3);
    for (let k = 0; k < 3; k++) {
      const e = edgeKey(k3[k], k3[(k + 1) % 3]);
      (edges.get(e) || edges.set(e, []).get(e)).push(t);
    }
  }
  const near = keys.map((k3, t) => [0, 1, 2].map((k) => (edges.get(edgeKey(k3[k], k3[(k + 1) % 3])) || []).find((o) => o !== t)).filter((o) => o !== undefined));
  for (let pass = 0; pass < 3; pass++) {
    const was = colour.slice();
    near.forEach((ns, t) => {
      const c = ns.map((o) => was[o]);
      for (const x of c) if (x !== was[t] && c.filter((y) => y === x).length >= 2) { colour[t] = x; break; }
    });
  }
  // smooth normals over the whole body (the two-tone paint falls in broad patches), a colour per corner, the skin weights kept
  const acc = new Float64Array(3 * W), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3();
  for (let t = 0; t < nTri; t++) {
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, index[3 * t + k]);
    fn.crossVectors(e1.subVectors(v[1], v[0]), e2.subVectors(v[2], v[0]));
    for (let k = 0; k < 3; k++) { const o = 3 * keys[t][k]; acc[o] += fn.x; acc[o + 1] += fn.y; acc[o + 2] += fn.z; }
  }
  for (let i = 0; i < W; i++) {
    const o = 3 * i, l = Math.hypot(acc[o], acc[o + 1], acc[o + 2]) || 1;
    acc[o] /= l; acc[o + 1] /= l; acc[o + 2] /= l;
  }
  const P = new Float32Array(nTri * 9), N = new Float32Array(nTri * 9), C = new Float32Array(nTri * 9), col = new THREE.Color();
  const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const J = SI && new Uint16Array(nTri * 12), Wt = SW && new Float32Array(nTri * 12);
  // (each vertex's skin read once, not at each of its corners)
  const SIv = SI && new Float64Array(4 * pos.count), SWv = SI && new Float64Array(4 * pos.count);
  if (SI) for (let i = 0; i < pos.count; i++) for (let c = 0; c < 4; c++) { SIv[4 * i + c] = SI.getComponent(i, c); SWv[4 * i + c] = SW.getComponent(i, c); }
  const from = new Int32Array(nTri * 3);
  for (let t = 0; t < nTri; t++) {
    col.setHex(colour[t]);
    for (let k = 0; k < 3; k++) {
      const vi = index[3 * t + k], o = 9 * t + 3 * k, n = 3 * keys[t][k];
      P[o] = pos.getX(vi); P[o + 1] = pos.getY(vi); P[o + 2] = pos.getZ(vi);
      N[o] = acc[n]; N[o + 1] = acc[n + 1]; N[o + 2] = acc[n + 2];
      C[o] = col.r; C[o + 1] = col.g; C[o + 2] = col.b;
      if (SI) for (let c = 0; c < 4; c++) { J[12 * t + 4 * k + c] = SIv[4 * vi + c]; Wt[12 * t + 4 * k + c] = SWv[4 * vi + c]; }
      from[3 * t + k] = vi;
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  if (SI) { out.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(Wt, 4)); }
  return { geometry: out, cheekTris, from };
}

// where the skeleton draws each corner, in the mesh's own space: the game's files are quantized (the raw numbers are
// shifted and scaled into -1..1), and Meshy's armature draws the body about 100 times the raw numbers, so the face and
// the outline are laid out from these, never from the raw positions
// (from: the vertex of the file each corner came from, so each is posed once and copied to its other corners)
function drawnCorners(mesh, from = null) {
  const P = mesh.geometry.attributes.position, S = new Float32Array(P.count * 3), v = new THREE.Vector3(), box = new THREE.Box3();
  mesh.updateMatrixWorld(true);
  const first = from && new Map();
  for (let i = 0; i < P.count; i++) {
    const was = first && first.get(from[i]);
    if (was !== undefined) { S.copyWithin(3 * i, 3 * was, 3 * was + 3); continue; }
    if (first) first.set(from[i], i);
    mesh.getVertexPosition(i, v);
    S.set([v.x, v.y, v.z], 3 * i);
    box.expandByPoint(v);
  }
  return { S, box, top: box.max.y, tall: box.max.y - box.min.y };
}

// --- the face, drawn on ---
const RAY = new THREE.Raycaster();
// a thin tube along points in the parent's x-y plane, each put on the surface by a ray from in front (+z)
function drawOn(surface, parent, pts, r, color, zf = 50, zb = -50) {
  parent.updateMatrixWorld(true);
  const on = [];
  for (const [x, y] of pts) {
    const from = parent.localToWorld(new THREE.Vector3(x, y, zf)), to = parent.localToWorld(new THREE.Vector3(x, y, zb));
    RAY.set(from, to.sub(from).normalize());
    if (surface.userData.cell) surface.userData.cell(x, y);
    const hit = RAY.intersectObject(surface, false)[0];
    if (!hit) continue;
    const n = hit.face.normal.clone().transformDirection(surface.matrixWorld);
    const at = parent.worldToLocal(hit.point.clone()), dir = parent.worldToLocal(hit.point.clone().add(n)).sub(at).normalize();
    on.push(at.addScaledVector(dir, r * 0.5));
  }
  if (on.length < 2) return null;
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(on), on.length * 4, r, 5), toon({ color }));
  parent.add(m);
  return m;
}
const arc = (cx, cy, w, bend, n = 9) => Array.from({ length: n }, (_, i) => { const t = (i / (n - 1)) * 2 - 1; return [cx + (t * w) / 2, cy + bend * (1 - t * t)]; });
const browPts = (bx, by, w, bend, lift, s) => arc(bx, by, w, bend).map(([x, y]) => [x, y + lift * ((bx - x) / (w / 2)) * s]);
const SMILE = 0x8a4a48;
const browOf = (hair) => new THREE.Color(hair).multiplyScalar(0.65).getHex();

// The face, laid out from Meshy's cheek marks (or, layout 'skin', from the skin on the front of the head), in the space the
// model is drawn in (drawnCorners: where the skeleton draws each corner). look: eyes 'dot' | 'big', eyeUp / eyeSide /
// noseUp (head radii), brows 'soft' | 'thick' | false, mouth 'smile' | 'grin' | 'smirk', cheekR / cheekColor, freckles, erase (wipe Meshy's own face; keep: colours, or
// { c, above, below } in head radii from the cheek line, that stay, e.g. Luka's beard, Pip's fringe)
function paintFace(mesh, cheekTris, { S, top, tall, box: drawnBox }, { eyes, cheeks, nose, skin, hair, look = {} }) {
  const { eyeUp = 0.33, eyeSide = 0.36, eyes: eyeKind = 'dot', brows = false, mouth = false, cheekR = 0.17, cheekColor = cheeks,
    freckles = null, layout = 'cheeks', erase = false, keep = [], noseUp = 0.19 } = look;
  const mean = (a) => a.reduce((s, p) => [s[0] + p[0] / a.length, s[1] + p[1] / a.length, s[2] + p[2] / a.length], [0, 0, 0]);
  const C = mesh.geometry.attributes.color, sk = new THREE.Color(skin), P = mesh.geometry.attributes.position;
  const at = (i) => new THREE.Vector3(S[3 * i], S[3 * i + 1], S[3 * i + 2]);
  const centre3 = (t) => at(3 * t).add(at(3 * t + 1)).add(at(3 * t + 2)).divideScalar(3);
  const onHead = cheekTris.map((t) => centre3(t).toArray()).filter((p) => p[1] > top - 0.32 * tall && p[2] > 0);
  const L = onHead.filter((p) => p[0] < 0), R = onHead.filter((p) => p[0] >= 0), parts = [];
  if (!L.length || !R.length) return parts;
  let lc = mean(L), rc = mean(R), mid = (lc[0] + rc[0]) / 2, cy = (lc[1] + rc[1]) / 2, head = (rc[0] - lc[0]) / 2 / 0.52;
  const isCol = (t, c) => Math.abs(C.getX(3 * t) - c.r) < 0.01 && Math.abs(C.getY(3 * t) - c.g) < 0.01 && Math.abs(C.getZ(3 * t) - c.b) < 0.01;
  if (layout === 'skin') {
    const box = new THREE.Box3();
    for (let t = 0; t < P.count / 3; t++) if (isCol(t, sk)) { const c = centre3(t); if (c.y > top - 0.4 * tall && c.z > 0) box.expandByPoint(c); }
    mid = (box.min.x + box.max.x) / 2; head = (box.max.x - box.min.x) / 2 * 0.9; cy = box.min.y + (box.max.y - box.min.y) * 0.33;
    lc = [mid - head * 0.52, cy, box.max.z]; rc = [mid + head * 0.52, cy, box.max.z];
  }
  if (erase) {
    const keepC = keep.map((h) => (typeof h === 'number' ? { c: new THREE.Color(h), above: -Infinity, below: Infinity } : { c: new THREE.Color(h.c), above: h.above ?? -Infinity, below: h.below ?? Infinity }));
    const a = new THREE.Vector3(), nrm = new THREE.Vector3();
    for (let t = 0; t < P.count / 3; t++) {
      if (isCol(t, sk)) continue;
      const c = centre3(t);
      if (keepC.some((q) => isCol(t, q.c) && c.y > cy + head * q.above && c.y < cy + head * q.below)) continue;
      const ex = (c.x - mid) / (head * 0.78), ey = (c.y - (cy + head * 0.12)) / (head * 0.9);
      if (ex * ex + ey * ey > 1) continue;
      a.copy(at(3 * t + 1)).sub(at(3 * t));
      nrm.crossVectors(a, at(3 * t + 2).sub(at(3 * t))).normalize();
      if (nrm.z < 0.25) continue;
      for (let q = 0; q < 3; q++) C.setXYZ(3 * t + q, sk.r, sk.g, sk.b);
    }
    C.needsUpdate = true;
  }
  // the head shaded as one smooth ball (its own bumps made blotches of light and shadow)
  const centre = new THREE.Vector3(mid, cy + head * 0.24, (lc[2] + rc[2]) / 2 - head * 0.82);
  const N = mesh.geometry.attributes.normal, p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    p.copy(at(i));
    if (p.y < cy - head * 0.88 || p.distanceTo(centre) > head * 1.8) continue;
    n.fromBufferAttribute(N, i).lerp(p.clone().sub(centre).normalize(), 0.85).normalize();
    N.setXYZ(i, n.x, n.y, n.z);
  }
  N.needsUpdate = true;
  mesh.updateMatrixWorld(true);
  const zf = drawnBox.max.z + tall, zb = drawnBox.min.z - tall;
  // (the rays find the face on a plain copy of the head where the skeleton draws it, not on the skinned body: a skinned
  // mesh's raycast poses every corner of the whole body for each ray, about a second a person of the first load: 2026-12-22,
  // Oleg, "loads incredibly slow first time like 30s on my iphone")
  const surf = (() => {
    // (only the head's: a ray hits only what lies across its line, and every one is cast within a head's width or two of
    // the cheeks: 2026-12-22, Oleg, "on the phone game is loading 10s")
    // (and laid out by cells of a grid over x-y, each cell's triangles together, in their order, so a ray tests only its
    // cell's: three's raycast still finds the hit, over a part of the buffer; the big heads have thousands)
    const x0 = mid - 2.5 * head, x1 = mid + 2.5 * head, y0 = cy - 2.5 * head, y1 = cy + 2.5 * head, N = 24;
    const cw = (x1 - x0) / N, ch = (y1 - y0) / N, cells = Array.from({ length: N * N }, () => []);
    const col = (x) => Math.floor((x - x0) / cw), row = (y) => Math.floor((y - y0) / ch);
    for (let t = 0; t < P.count / 3; t++) {
      const ax = S[9 * t], bx = S[9 * t + 3], cx = S[9 * t + 6], ay = S[9 * t + 1], by = S[9 * t + 4], cY = S[9 * t + 7];
      const lx = Math.min(ax, bx, cx), hx = Math.max(ax, bx, cx), ly = Math.min(ay, by, cY), hy = Math.max(ay, by, cY);
      if (hx < x0 || lx > x1 || hy < y0 || ly > y1) continue;
      for (let j = Math.max(0, row(ly)); j <= Math.min(N - 1, row(hy)); j++) for (let i = Math.max(0, col(lx)); i <= Math.min(N - 1, col(hx)); i++) cells[j * N + i].push(t);
    }
    const start = new Int32Array(N * N + 1);
    cells.forEach((c, k) => { start[k + 1] = start[k] + c.length; });
    const pos = new Float32Array(start[N * N] * 9);
    cells.forEach((c, k) => c.forEach((t, i) => pos.set(S.subarray(9 * t, 9 * t + 9), 9 * (start[k] + i))));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.Mesh(g);
    m.matrixAutoUpdate = false;
    m.matrixWorld.copy(mesh.matrixWorld);
    // (the cell under a ray at x, y: outside the grid, all of it)
    m.userData.cell = (x, y) => {
      const i = col(x), j = row(y);
      if (i < 0 || j < 0 || i >= N || j >= N) return g.setDrawRange(0, Infinity);
      const k = j * N + i;
      g.setDrawRange(3 * start[k], 3 * (start[k + 1] - start[k]));
    };
    return m;
  })();
  const dot = (r, color, x, y, flat = 1) => {
    const from = mesh.localToWorld(new THREE.Vector3(x, y, zf)), to = mesh.localToWorld(new THREE.Vector3(x, y, zb));
    RAY.set(from, to.sub(from).normalize());
    surf.userData.cell(x, y);
    const hit = RAY.intersectObject(surf, false)[0];
    if (!hit) return null;
    const at = mesh.worldToLocal(hit.point.clone());
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), toon({ color }));
    m.position.copy(at);
    m.lookAt(at.clone().add(hit.face.normal));
    m.scale.set(1, 1, flat);
    // (flat marks, cheeks and freckles, sunk mostly into the skin so they don't stand out from the side of the head)
    if (flat < 1) m.position.addScaledVector(hit.face.normal.clone().normalize(), -r * flat * 0.7);
    mesh.add(m);
    parts.push(m);
    return m;
  };
  const line = (pts, r, color) => { const m = drawOn(surf, mesh, pts, r, color, zf, zb); if (m) parts.push(m); };
  const ey = cy + head * eyeUp, er = Math.max(head * 0.11, 0.012) * (eyeKind === 'big' ? 1.35 : 1);
  for (const s of [-1, 1]) {
    const e = dot(er, eyes, mid + s * head * eyeSide, ey);
    if (e) e.userData.eye = true;
    if (eyeKind === 'big') { const m = dot(er * 0.38, 0xffffff, mid + s * head * eyeSide + er * 0.35, ey + er * 0.35); if (m) { m.position.z += er * 0.9; m.userData.eye = true; } }
    // (and shut, for sleeping: a soft curve down where the eye is, hidden till they sleep: 2026-12-20, Oleg, "characters are
    // sleeping with opened eyes")
    const lid = drawOn(surf, mesh, arc(mid + s * head * eyeSide, ey + er * 0.25, er * 2.6, -er * 0.75), Math.max(er * 0.28, 0.004), eyes, zf, zb);
    if (lid) { lid.userData.lid = true; lid.visible = false; parts.push(lid); }
  }
  for (const s of [-1, 1]) dot(head * cheekR, cheekColor, mid + s * head * 0.52, cy, 0.4);
  if (freckles) for (const s of [-1, 1]) for (const [dx, dy] of [[-0.1, 0.09], [0.07, 0.11], [0.02, -0.05]]) dot(head * 0.035, freckles, mid + s * head * (0.52 + dx * s), cy + head * dy);
  dot(head * 0.13, nose, mid, cy + head * noseUp);
  if (brows === 'soft') for (const s of [-1, 1]) line(browPts(mid + s * head * eyeSide, ey + head * 0.24, head * 0.3, head * 0.05, head * 0.04, s), head * 0.028, browOf(hair));
  if (brows === 'thick') for (const s of [-1, 1]) line(browPts(mid + s * head * eyeSide, ey + head * 0.22, head * 0.34, head * 0.01, -head * 0.015, s), head * 0.045, browOf(hair));
  if (mouth === 'smile') line(arc(mid, cy - head * 0.26, head * 0.34, -head * 0.07), head * 0.025, SMILE);
  if (mouth === 'grin') line(arc(mid, cy - head * 0.24, head * 0.46, -head * 0.13), head * 0.034, SMILE);
  if (mouth === 'smirk') line(arc(mid, cy - head * 0.26, head * 0.3, -head * 0.03).map(([x, y]) => [x, y + head * 0.05 * ((x - mid) / (head * 0.15))]), head * 0.028, SMILE);
  return parts;
}

// --- who they are ---
// Meshy's colours on each model (tools/meshy/colours.py) and the style sheet's for each; each person's face (Oleg's picks:
// Luka steady with a beard, Ana the kind face, Pip bright with big eyes; softer cheeks on Luka and Ana)
const FACE = { eyes: 0x1b1b22, cheeks: 0xe0786e, nose: 0xd8946e, skin: 0xe8b48e };
export const HOUSEHOLD = {
  hero: { name: 'Luka', file: 'assets/people/luka.glb', paint: { ...FACE, hair: 0x4a3326,
    swap: [[0xedcab5, 0xe8b48e], [0xedebda, 0xf2e2b0], [0xc01410, 0xb4372b], [0x1573bb, 0x2f5fa8], [0x331d11, 0x4a3326],
      [0x1c2239, 0x3a3540], [0xd69e93, 'cheek'], [0x6c585e, 0xe8b48e], [0x889cab, 0x2f5fa8], [0xc3554c, 0xb4372b]],
    look: { eyeSide: 0.34, brows: 'thick', mouth: 'smirk', cheekR: 0.12, cheekColor: 0xdc9a80, erase: true, keep: [{ c: 0x4a3326, below: -0.2 }] } } },
  ana: { name: 'Ana', file: 'assets/people/ana.glb', paint: { ...FACE, hair: 0xd8d8de,
    swap: [[0xe6e3de, { split: 0.77, above: 0xd8d8de, below: 0xe8d8b0 }], [0x21103c, 0x4a3b5a], [0x5e2c47, 0x6b4f8a],
      [0xab83c2, 0x9a78a8], [0xad88c5, 0x9a78a8], [0xf0d0bb, 0xe8b48e], [0xa47bb5, 0x9a78a8], [0x664061, 0x6b4f8a],
      [0x422346, 0x4a3b5a], [0x957393, 0x9a78a8], [0xc9b5c1, 0x9a78a8], [0x7e5a76, 0x6b4f8a], [0xd79e94, 'cheek'], [0xebb6a3, 'cheek']],
    look: { brows: 'soft', mouth: 'smile', cheekR: 0.13, cheekColor: 0xe2957f, erase: true } } },
  pip: { name: 'Pip', file: 'assets/people/pip.glb', paint: { ...FACE, hair: 0xc2622d,
    swap: [[0x387640, 0x3f8f4f], [0xf7beaa, 0xe8b48e], [0xf3e9ce, 0xfff2d0], [0xc66718, 0xc2622d], [0xdcb82e, 0xe2b23a],
      [0x152e2c, 0x3a3540], [0xeaa981, 'cheek'], [0x767342, 0x3f8f4f], [0xc88546, 0xc2622d], [0xa9a288, 0xfff2d0]],
    look: { eyes: 'big', eyeUp: 0.24, eyeSide: 0.37, noseUp: 0.02, mouth: 'grin', cheekR: 0.17, cheekColor: 0xe0786e, freckles: 0xa8643c,
      layout: 'skin', erase: true, keep: [{ c: 0xc2622d, above: 0.5 }] } } },
};
// the motions in each file, by what the game asks for (Meshy's clip names)
// (chop, hammer and shovel: Luka's own motions made with Text to Motion; run: the jog Meshy made with his rig; idle:
// Meshy's library 'Idle 4' (action 244), calm and facing forward, in place of the default 'Idle', which looks around with
// the whole body swinging about 150 degrees; all merged into the files by tools/meshy/merge-clips.mjs)
const CLIPS = { idle: /^idle/i, walk: /casual_walk|elderly|walking/i, run: /^run/i, carry: /carry/i, chop: /^chop$/i, hammer: /^hammer$/i,
  shovel: /^shovel$/i, tend: /^tend$/i, push: /^push$/i, sit: /sit/i, wave: /wave/i, knit: /^knit$/i, cheer: /cheer/i,
  // (eating from a bowl, drinking from a cup, stirring the pot, Pip scooping snow: 2026-12-05, Meshy, for all three)
  eat: /^eat$/i, drink: /^drink$/i, stir: /^stir$/i, scoop: /^scoop$/i,
  // (pulling the door shut: 2026-12-05, Meshy, for all three; pushing it open is 'push')
  pull: /^pull$/i,
  // (the wave alone, standing: Ana with no chair to sit in, 2026-12-05)
  waveStand: /wave/i,
  // (Luka bringing the shotgun up to his shoulder and aiming: Meshy's library 'Rifle Aim Turn Right' (action 585), merged as
  // 'GunAim'; 2026-12-05, the wolf gate: the Text to Motion 'shoot' only held both hands at his chest)
  shoot: /^gunaim$/i,
  // (startled at the sight of the wolf, and wary while it stays in sight: Meshy's library 'Crouch and Step Back' (action 404),
  // merged as 'Recoil': the startle plays its crouch back, the wary stance holds its crouch; 2026-12-06, Oleg, "make luka
  // scared when wolf get in his eyesight"; Text to Motion's 'scared' and the library's 'Alert' barely moved)
  startle: /^recoil$/i, wary: /^recoil$/i,
  // (freezing: hugging themselves, shoulders up, shivering; Meshy's Text to Motion, the same motion on all three: 2026-12-08,
  // Oleg, "add a shiver animation when freezing")
  shiver: /^shiver$/i };
// motions played as two halves: the legs (and hips) of the first under the arms, back and head of the second. Carrying:
// the jog's legs, or standing still, under the carry walk's arms; Ana's knitting and waving over her sitting legs (so she
// stays on her chair whatever the arms do)
// (freezing on the move: the jog's or the walk's legs under the shivering arms, hugging themselves on the way to the fire)
const LAYERED = { carry: ['run', 'carry'], hold: ['idle', 'carry'], knit: ['sit', 'knit'], wave: ['sit', 'wave'], shiverRun: ['run', 'shiver'],
  shiverWalk: ['walk', 'shiver'] };
// walks keep their bob but not their drift forward: the game moves the people itself; other motions lose only their slow
// drift, so they loop without a jump
const IN_PLACE = /walk|run|carry/i;
// the legs' bones, for carrying: the jog's legs under the carry motion's arms (Meshy's carry walk is a slow trudge, a
// tenth of the game's pace)
const LEGS = /^(Hips|\w*UpLeg|\w*Leg|\w*Foot|\w*Toe\w*)\./;
// the arms' bones: Pip's shiver on the run is only the hugging arms, over the whole of the run
const ARMS = /^(\w*Shoulder|\w*Arm|\w*ForeArm|\w*Hand)\./;

// how fast the ground passes under the feet in a walk or run, in the person's own units a second: the lower foot's
// speed backward while it is down. The game plays the motion faster or slower to match how fast the person really
// moves, so the feet stay put on the ground instead of skating.
function paceOf(root, clip, bones) {
  const feet = [bones.LeftFoot, bones.RightFoot];
  if (!feet[0] || !feet[1] || !bones.Hips) return 0;
  const mx = new THREE.AnimationMixer(root);
  mx.clipAction(clip).play();
  const N = 120, dt = clip.duration / N, v = new THREE.Vector3(), rows = [];
  for (let i = 0; i <= N; i++) {
    mx.setTime(i * dt);
    root.updateMatrixWorld(true);
    const hz = bones.Hips.getWorldPosition(v).z;
    rows.push(feet.map((f) => { f.getWorldPosition(v); return [v.y, v.z - hz]; }));
  }
  mx.stopAllAction();
  mx.uncacheRoot(root);
  const speeds = [];
  for (let f = 0; f < 2; f++) {
    const ys = rows.map((r) => r[f][0]), lo = Math.min(...ys), hi = Math.max(...ys);
    for (let i = 1; i <= N; i++) if (ys[i] < lo + 0.15 * (hi - lo)) speeds.push((rows[i - 1][f][1] - rows[i][f][1]) / dt);
  }
  speeds.sort((a, b) => a - b);
  return speeds.length ? Math.max(0, speeds[Math.floor(speeds.length / 2)]) : 0;
}

// The beats of a motion, for its sounds (src/view/sound.js): the times in the clip when a foot lands (a walk or run) or
// the right hand reaches the bottom of a swing (an axe, a shovel, a log put on the fire, a shove)
function beatsOf(root, clip, bones, kind) {
  const parts = kind === 'feet' ? [bones.LeftFoot, bones.RightFoot] : [bones.RightHand];
  if (parts.some((b) => !b)) return [];
  const mx = new THREE.AnimationMixer(root);
  mx.clipAction(clip).play();
  const N = 96, dt = clip.duration / N, v = new THREE.Vector3(), ys = parts.map(() => []);
  for (let i = 0; i < N; i++) {
    mx.setTime(i * dt);
    root.updateMatrixWorld(true);
    parts.forEach((b, k) => ys[k].push(b.getWorldPosition(v).y));
  }
  mx.stopAllAction();
  mx.uncacheRoot(root);
  const beats = [];
  for (const y of ys) {
    const lo = Math.min(...y), hi = Math.max(...y), line = lo + (kind === 'feet' ? 0.12 : 0.15) * (hi - lo);
    if (kind === 'feet') {
      // a foot landing: going down through the line
      for (let i = 0; i < N; i++) if (y[(i + N - 1) % N] > line && y[i] <= line && !beats.some((t) => Math.abs(t - i * dt) < 0.22)) beats.push(i * dt);
    } else {
      // a swing's bottom: the lowest point of each dip under the line (one beat a dip, however the hand wobbles in it)
      const start = y.findIndex((v) => v >= line);
      if (start < 0) continue;
      let low = -1;
      for (let j = 1; j <= N; j++) {
        const i = (start + j) % N;
        if (y[i] < line) { if (low < 0 || y[i] < y[low]) low = i; } else if (low >= 0) { beats.push(low * dt); low = -1; }
      }
    }
  }
  return beats.sort((a, b) => a - b);
}

// Some of Meshy's motions stand turned to one side (the default idle turned the shoulders about 20 degrees, the calm one
// stands with its hips turned, the shovel about 10), so a person facing one way showed the camera the side or back of
// their head. Each motion is turned back, at the hips, by the mean turn of what you see, the shoulders and the face
// (the head's 'headfront' bone), so the person faces the way the game turns them.
function faceForward(root, clips, bones, toRest) {
  const { LeftArm: LA, RightArm: RA, Head, headfront: HF, Hips } = bones;
  if (!LA || !RA || !Hips) return;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  // (turns about the upright: of the line from the left shoulder to the right one, and of the face's forward)
  const turns = () => {
    LA.getWorldPosition(a); RA.getWorldPosition(b);
    const t = [Math.atan2(-(b.z - a.z), b.x - a.x)];
    if (Head && HF) { Head.getWorldPosition(a); HF.getWorldPosition(b); t.push(Math.atan2(b.x - a.x, b.z - a.z)); }
    return t;
  };
  toRest();
  const rest = turns();
  const parent = Hips.parent.getWorldQuaternion(new THREE.Quaternion()), inv = parent.clone().invert();
  const up = new THREE.Vector3(0, 1, 0), fix = new THREE.Quaternion(), q = new THREE.Quaternion();
  for (const clip of clips) {
    const track = clip.tracks.find((t) => t.name === `${Hips.name}.quaternion`);
    if (!track) continue;
    const mx = new THREE.AnimationMixer(root);
    mx.clipAction(clip).play();
    let s = 0, c = 0;
    for (let i = 0; i < 24; i++) {
      mx.setTime((clip.duration * i) / 24);
      root.updateMatrixWorld(true);
      turns().forEach((t, k) => { s += Math.sin(t - rest[k]); c += Math.cos(t - rest[k]); });
    }
    mx.stopAllAction();
    mx.uncacheRoot(root);
    const turn = Math.atan2(s, c);
    if (Math.abs(turn) < 0.08) continue;
    // the hips' keys in their parent's space: q' = parent^-1 * turn back * parent * q
    fix.setFromAxisAngle(up, -turn).premultiply(inv).multiply(parent);
    for (let i = 0; i < track.values.length; i += 4) {
      q.fromArray(track.values, i).premultiply(fix).normalize().toArray(track.values, i);
    }
  }
  toRest();
}

// (the models packed with meshopt, their motions thinned: a third of the bytes, for the first load: 2026-12-22, Oleg, the
// phone took 30 s; npm run models packs them again from assets/models-src)
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// a file's bytes, saying how far it has come (0-1); a file the server zipped says its zipped length, and meshopt files
// unzip to about one and a half times it
async function fetchBytes(url, onFrac) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0, zipped = !!res.headers.get('content-encoding');
  if (!res.body || !total) return res.arrayBuffer();
  const reader = res.body.getReader(), chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onFrac(Math.min(0.99, got / (zipped ? total * 1.5 : total)));
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out.buffer;
}
// (a breath between the steps of making someone ready, so the loading bar can move: it stood at 5% on a phone, then jumped
// to 100%: 2026-12-22, Oleg)
const breath = () => new Promise((r) => setTimeout(r, 0));
// report(who, how far 0-1, the step): the file's share is the first 0.4
async function loadPerson(who, report = () => {}) {
  const H = HOUSEHOLD[who];
  const bytes = await fetchBytes(H.file, (f) => report(who, 0.4 * f));
  report(who, 0.4, 'got');
  const g = await loader.parseAsync(bytes, ''), root = g.scene;
  report(who, 0.5, 'parsed');
  await breath();
  root.updateMatrixWorld(true);
  const meshes = [], bones = {};
  root.traverse((o) => {
    if (o.isSkinnedMesh) meshes.push(o);
    if (o.isBone) bones[o.name] = o;
  });
  const head = bones.Head || null, hand = bones.RightHand || null;
  // the skeleton as loaded (the A-pose), put back after the motions are measured: the tools are fitted to the hand in it.
  // (Not three's skeleton.pose(): the files are quantized, so their bind matrices carry the quantizing scale, and pose()
  // left the hips scaled about 1/9000, so the axe and hammer fitted then came out thousands of times too big: a huge
  // spinning 'log' when Luka chopped or boarded the window)
  const asLoaded = Object.values(bones).map((b) => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
  const toRest = () => {
    for (const [b, p, q, sc] of asLoaded) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(sc); }
    root.updateMatrixWorld(true);
  };
  const mats = [], eyes = [], lids = [];
  for (const m of meshes) {
    const res = flatPaint(m.geometry, m.material.map, H.paint);
    report(who, 0.6);
    await breath();
    m.material.map && m.material.map.dispose();
    m.geometry = res.geometry;
    m.material = toon({ vertexColors: true });
    mats.push(m.material);
    root.updateMatrixWorld(true);
    const drawn = drawnCorners(m, res.from);
    const parts = paintFace(m, res.cheekTris, drawn, H.paint);
    root.updateMatrixWorld(true);
    report(who, 0.7);
    await breath();
    if (head) for (const part of parts) head.attach(part);
    for (const part of parts) (part.userData.lid ? lids : part.userData.eye ? eyes : []).push(part);
    const shell = new THREE.SkinnedMesh(m.geometry, SHELL.clone());
    shell.material.uniforms.thick.value = 0.015 * drawn.tall;
    shell.material.uniforms.back.value = 0.05 * drawn.tall;
    shell.position.copy(m.position); shell.quaternion.copy(m.quaternion); shell.scale.copy(m.scale);
    m.parent.add(shell);
    shell.bind(m.skeleton, m.bindMatrix);
    shell.frustumCulled = m.frustumCulled = false;
    // (their box, where the skeleton draws them: the corners just worked out, not posed again for the household height)
    m.boundingBox = drawn.box.clone();
    shell.boundingBox = drawn.box.clone();
    m.castShadow = true;
  }
  for (const clip of g.animations) {
    for (const t of clip.tracks) if (/hips\.position$/i.test(t.name)) {
      const n = t.times.length, x0 = t.values[0], z0 = t.values[2], span = t.times[n - 1] - t.times[0] || 1;
      const dx = t.values[3 * (n - 1)] - x0, dz = t.values[3 * (n - 1) + 2] - z0, still = IN_PLACE.test(clip.name);
      for (let i = 0; i < n; i++) {
        const f = (t.times[i] - t.times[0]) / span;
        if (still) { t.values[3 * i] = x0; t.values[3 * i + 2] = z0; } else { t.values[3 * i] -= dx * f; t.values[3 * i + 2] -= dz * f; }
      }
    }
  }
  // to the household height, feet on the ground, centred
  const model = new THREE.Group();
  model.add(root);
  const b = new THREE.Box3().setFromObject(model), s = HEIGHT / (b.max.y - b.min.y);
  model.scale.setScalar(s);
  model.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(model);
  model.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2);
  model.updateMatrixWorld(true);
  report(who, 0.75);
  await breath();
  faceForward(root, g.animations, bones, toRest);
  report(who, 0.85);
  await breath();
  // (a clip named just so wins: Pip's file has Meshy's upright 'Run' besides the diving 'RunFast')
  const clipOf = (what) => g.animations.find((c) => c.name.toLowerCase() === what) || g.animations.find((c) => CLIPS[what] && CLIPS[what].test(c.name));
  // the motions the game asks for: one clip, or clips played together on different bones; the first clip of a walk or
  // run is the one whose pace the game matches. Carrying: the jog's legs, or standing still, under the carry's arms.
  const plays = {}, halves = new Map();
  const half = (c, legs) => {
    const key = `${c.name}-${legs ? 'legs' : 'arms'}`;
    if (!halves.has(key)) halves.set(key, new THREE.AnimationClip(key, c.duration, c.tracks.filter((t) => LEGS.test(t.name) === legs)));
    return halves.get(key);
  };
  for (const [what, [below, above]] of Object.entries(LAYERED)) {
    const b = clipOf(below), a = clipOf(above);
    if (b && a) plays[what] = [half(b, true), half(a, false)];
  }
  // (Pip on the run, freezing: only the shiver's arms, hugging himself; with its hunch too, his big head went down to the
  // snow: 2026-12-08)
  if (who === 'pip' && clipOf('shiver')) {
    const sh = clipOf('shiver'), arms = new THREE.AnimationClip(`${sh.name}-arms`, sh.duration, sh.tracks.filter((t) => ARMS.test(t.name)));
    const noArms = (c) => new THREE.AnimationClip(`${c.name}-noarms`, c.duration, c.tracks.filter((t) => !ARMS.test(t.name)));
    if (clipOf('run')) plays.shiverRun = [noArms(clipOf('run')), arms];
    if (clipOf('walk')) plays.shiverWalk = [noArms(clipOf('walk')), arms];
  }
  const run = clipOf('run');
  const paces = new Map();
  for (const what of ['run', 'walk']) { const c = clipOf(what); if (c) paces.set(c, paceOf(root, c, bones)); }
  toRest();
  if (plays.carry) paces.set(plays.carry[0], paces.get(run));
  if (plays.shiverRun) paces.set(plays.shiverRun[0], paces.get(run));
  if (plays.shiverWalk) paces.set(plays.shiverWalk[0], paces.get(clipOf('walk')));
  const beats = new Map();
  // (the shove at the door has no dip: the rules' moment sounds it)
  for (const what of ['run', 'walk', 'chop', 'shovel', 'tend', 'hammer']) {
    const c = plays[what] ? plays[what][0] : clipOf(what);
    if (c) beats.set(what, beatsOf(root, c, bones, what === 'run' || what === 'walk' ? 'feet' : 'hand'));
  }
  if (plays.carry && beats.has('run')) beats.set('carry', beats.get('run'));
  if (plays.shiverRun && beats.has('run')) beats.set('shiverRun', beats.get('run'));
  if (plays.shiverWalk && beats.has('walk')) beats.set('shiverWalk', beats.get('walk'));
  toRest();
  const mixer = new THREE.AnimationMixer(root);
  let current = null;
  // play a motion by what the game asks for ('idle', 'run', 'carry', 'chop', ...), fading from the last one
  // (from: where in the clip to start, in seconds: the startle starts at the flinch, the wary stance at the crouch)
  const ONCE = new Set(['cheer']);
  function act(what, fade = 0.25, from = 0) {
    if (current && current.what === what) return;
    // (snow eaten from the hand: the eating motion, its own name so the snowball shows only then: 2026-12-22)
    const clips = plays[what] || [clipOf(what === 'snowEat' ? 'eat' : what) || clipOf('idle') || g.animations[0]];
    const next = clips.map((c) => mixer.clipAction(c));
    for (const a of next) {
      a.setEffectiveTimeScale(1);
      if (current && current.actions.includes(a)) continue; // (the carrying arms, from walking to standing: not restarted)
      // (the cheer once, its last pose held: the 1.9 s clip looped in a 2.6 s cheer, the hands went up twice: 2026-12-13,
      // Oleg, "cheering action when fire is lit can be just 1 time hands rise not two")
      if (ONCE.has(what)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(THREE.LoopRepeat, Infinity);
      a.reset();
      if (from) a.time = from;
      a.setEffectiveWeight(1);
      a.fadeIn(fade).play();
    }
    if (current) for (const a of current.actions) if (!next.includes(a)) a.fadeOut(fade);
    current = { what, actions: next, pace: paces.get(clips[0]) || 0, beats: beats.get(what) || [], lastT: null };
  }
  // how many of the motion's beats went by since the last call (after the mixer's update, once a frame)
  function beat() {
    if (!current || !current.beats.length) return 0;
    const a = current.actions[0], d = a.getClip().duration, t = a.time % d, prev = current.lastT;
    current.lastT = t;
    if (prev === null) return 0;
    let n = 0;
    for (const b of current.beats) if (prev <= t ? b > prev && b <= t : b > prev || b <= t) n++;
    return n;
  }
  // a motion played faster or slower (not a walk: those follow pace)
  function rate(k) {
    if (current && !current.pace) for (const a of current.actions) a.setEffectiveTimeScale(k);
  }
  // how fast the person is moving (their own units a second): a walk or run is played at that pace
  function pace(speed) {
    if (!current || !current.pace) return;
    const k = speed > 0.05 ? THREE.MathUtils.clamp(speed / current.pace, 0.4, 2.4) : 1;
    for (const a of current.actions) a.setEffectiveTimeScale(k);
  }
  // a motion held still at one moment of it: asleep, they lie still (they played their standing idle in bed, and Ana's,
  // a lively 4 s loop, looked restless: 2026-12-13, Oleg, "ana is moving too much when she is sleeping")
  function hold(what, at = 0) {
    if (current && current.what === `hold:${what}:${at}`) return;
    const c = plays[what] ? plays[what][0] : clipOf(what) || clipOf('idle') || g.animations[0];
    const a = mixer.clipAction(c);
    mixer.stopAllAction();
    a.reset();
    a.time = at;
    a.setEffectiveWeight(1);
    a.setEffectiveTimeScale(0);
    a.play();
    current = { what: `hold:${what}:${at}`, actions: [a], pace: 0, beats: [], lastT: null };
    mixer.update(0);
  }
  act('idle', 0);
  const doing = () => current && current.what;
  // (whether the file has a motion: the shiver, before all three had it)
  const has = (what) => !!plays[what] || !!clipOf(what);
  // (the motion's length in seconds, to fit it to the job's)
  const length = () => (current ? current.actions[0].getClip().duration : 1);
  // (time: where the motion is, in seconds into its clip)
  const time = () => (current ? current.actions[0].time : 0);
  // (which way the gun points in the aiming motion, from the right hand on the grip to the left under the barrels, turned
  // from the way he faces, over the steady aim at its end: the game turns him by it so the gun points at what he shoots)
  let aim = 0;
  const aimClip = clipOf('shoot');
  if (aimClip && hand && bones.LeftHand) {
    const mx = new THREE.AnimationMixer(root), a = mx.clipAction(aimClip), r = new THREE.Vector3(), l = new THREE.Vector3();
    a.play();
    let sx = 0, sz = 0;
    for (let i = 0; i <= 6; i++) {
      mx.setTime(aimClip.duration * (0.55 + 0.4 * (i / 6)));
      root.updateMatrixWorld(true);
      model.worldToLocal(hand.getWorldPosition(r));
      model.worldToLocal(bones.LeftHand.getWorldPosition(l));
      sx += l.x - r.x;
      sz += l.z - r.z;
    }
    mx.stopAllAction();
    mx.uncacheRoot(root);
    toRest();
    aim = Math.atan2(sx, sz);
  }
  // (eyes shut while asleep)
  let shut = false;
  const sleepEyes = (on) => {
    if (on === shut) return;
    shut = on;
    for (const e of eyes) e.visible = !on;
    for (const l of lids) l.visible = on;
  };
  report(who, 1, 'ready');
  return { model, mixer, act, hold, pace, rate, beat, doing, has, length, time, aim, mats, hand, lhand: bones.LeftHand || null, head, spine: bones.Spine02 || bones.Spine01 || null, name: H.name, paces: [...paces.values()], sleepEyes, meshes, bones };
}

// a colour of a person's paint swapped for another (Luka's coat for Ana's jacket: 2026-12-20, Oleg); the colours as the
// paint wrote them (linear, from sRGB hex)
export function repaint(person, from, to) {
  if (!person || !person.meshes) return;
  const a = new THREE.Color().setHex(from), b = new THREE.Color().setHex(to);
  for (const m of person.meshes) {
    const C = m.geometry.attributes.color;
    if (!C) continue;
    let n = 0;
    for (let i = 0; i < C.count; i++) {
      if (Math.abs(C.getX(i) - a.r) < 0.004 && Math.abs(C.getY(i) - a.g) < 0.004 && Math.abs(C.getZ(i) - a.b) < 0.004) { C.setXYZ(i, b.r, b.g, b.b); n++; }
    }
    if (n) C.needsUpdate = true;
  }
}

// a held tool, built small in flat colours, put into a hand: the handle across the fist (TOOL_TURN: the turn from the hand
// bone's own axes to the tool's, handle up its y axis)
// (the axe and hammer turned 45 degrees the other way, measured over a real split: raised, the head stands up; at the
// strike it comes down in front of him onto the block; QA 2026-12-02 PEOPLE-1, it was held back to front)
const TOOL_TURN = { axe: [0, 0, -Math.PI / 4], hammer: [0, 0, -Math.PI / 4], log: [0, 0, Math.PI / 2], needle: [0, 0, Math.PI / 2], cup: [0, 0, 0], spoon: [0, 0, 0], knife: [0, 0, -Math.PI / 4], snowball: [0, 0, 0] };
// the hunting knife: a wooden grip, a dark guard and a steel blade with a light edge, along y from the fist up
function knifeParts() {
  const k = new THREE.Group(), add = (geo, color, y, x = 0) => { const m = new THREE.Mesh(geo, toon({ color })); m.position.set(x, y, 0); k.add(m); return m; };
  add(new THREE.CylinderGeometry(0.032, 0.036, 0.2, 7), 0x6b4428, 0.02);
  add(new THREE.BoxGeometry(0.1, 0.025, 0.05), 0x3a393d, 0.13);
  add(new THREE.BoxGeometry(0.05, 0.3, 0.016), 0xb9c1c9, 0.29);
  add(new THREE.BoxGeometry(0.016, 0.28, 0.018), 0xeef2f5, 0.29, 0.026);
  return k;
}
function tool(kind) {
  const g = new THREE.Group(), wood = toon({ color: 0x8a5a34 }), metal = toon({ color: 0x9aa3ad });
  // (sizes in the person's own units: a person is 2.35 tall)
  if (kind === 'log') {
    // a log for the fire, held across the fist
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.55, 8), toon({ color: 0x6b4a33 }));
    log.rotation.z = Math.PI / 2;
    log.position.y = 0.06;
    g.add(log);
  } else if (kind === 'needle') {
    // a knitting needle, pointing up out of the fist
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5), toon({ color: 0xd9c7a0 }));
    n.position.y = 0.12;
    g.add(n);
  } else if (kind === 'cup') {
    // a tin cup in the fist, its open top up
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.2, 10), toon({ color: 0xa8b0b8 }));
    cup.position.set(0, 0.06, 0.06);
    g.add(cup);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 10), toon({ color: 0x5aa7e8 }));
    water.position.set(0, 0.15, 0.06);
    g.add(water);
  } else if (kind === 'knife') {
    // a hunting knife, its blade up out of the fist (2026-12-22)
    g.add(knifeParts());
  } else if (kind === 'snowball') {
    // a handful of snow, packed in the fist, very thirsty outside (2026-12-22, Oleg)
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), toon({ color: 0xf4f8ff }));
    ball.scale.set(1, 0.85, 1);
    ball.position.set(0, 0.05, 0.06);
    g.add(ball);
  } else if (kind === 'spoon') {
    // a long wooden spoon for the pot, its bowl down out of the fist
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.9, 6), wood);
    stick.position.y = -0.25;
    g.add(stick);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 5), wood);
    bowl.scale.set(1, 0.5, 1.3);
    bowl.position.y = -0.7;
    g.add(bowl);
  }
  if (kind === 'log' || kind === 'needle' || kind === 'cup' || kind === 'spoon' || kind === 'knife' || kind === 'snowball') { g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g; }
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, kind === 'axe' ? 0.85 : 0.65, 8), wood);
  handle.position.y = kind === 'axe' ? 0.3 : 0.24;
  g.add(handle);
  const headM = kind === 'axe' ? new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.05), metal) : new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.12), metal);
  // (the axe's head on the side that leads the swing, with a light edge: measured over a chop, the edge faced backwards;
  // 2026-12-05, Oleg: "his axe is pointing the wrong direction")
  headM.position.set(kind === 'axe' ? -0.08 : 0, kind === 'axe' ? 0.66 : 0.56, 0);
  g.add(headM);
  if (kind === 'axe') {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.055), toon({ color: 0xdfe5ea }));
    edge.position.set(-0.22, 0.66, 0);
    g.add(edge);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function giveTool(person, kind, hand = person.hand) {
  if (!hand) return null;
  const t = tool(kind);
  // (made at the hand in the person's own space, at the person's size, then handed to the hand bone keeping where it is)
  person.model.updateMatrixWorld(true);
  t.position.copy(hand.getWorldPosition(new THREE.Vector3()));
  t.quaternion.copy(hand.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...TOOL_TURN[kind])));
  // (Ana and Pip are drawn smaller: their groups are scaled)
  if (person.model.parent) t.scale.setScalar(person.model.parent.getWorldScale(new THREE.Vector3()).x);
  hand.attach(t);
  t.visible = false;
  return t;
}

// the shovel, held in both hands: set each frame from where the hands are (the shaft runs from above the left hand down
// through the right hand to the blade), so it stays in the grip whatever the motion does with the arms
export function giveShovel(person) {
  if (!person.hand || !person.lhand) return null;
  const g = new THREE.Group(), wood = toon({ color: 0x8a5a34 }), metal = toon({ color: 0x9aa3ad });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), wood);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.06), wood);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.03), metal);
  g.add(shaft, grip, blade);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = { shaft, grip, blade };
  person.model.add(g);
  g.visible = false;
  return g;
}
const _l = new THREE.Vector3(), _r = new THREE.Vector3(), _ax = new THREE.Vector3(), _side = new THREE.Vector3(), _tmp = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), SHAFT = 1.25;
export function gripShovel(person, g) {
  // (worked out in the person's own units, 2.35 tall; the shovel's group is scaled back to the model's)
  const m = person.model, s = m.scale.x;
  m.worldToLocal(person.lhand.getWorldPosition(_l)).multiplyScalar(s);
  m.worldToLocal(person.hand.getWorldPosition(_r)).multiplyScalar(s);
  // (the T-grip goes in the higher hand, the blade past the lower one: in the Shovel motion that's mostly the right hand;
  // switched only when the other hand is clearly higher, so it doesn't flicker: QA 2026-12-05c PEOPLE-4, upside down)
  const u = g.userData;
  if (u.topRight === undefined) u.topRight = _r.y > _l.y;
  else if (u.topRight && _l.y > _r.y + 0.15) u.topRight = false;
  else if (!u.topRight && _r.y > _l.y + 0.15) u.topRight = true;
  if (u.topRight) _tmp.copy(_l), _l.copy(_r), _r.copy(_tmp);
  _ax.subVectors(_r, _l);
  const between = _ax.length();
  if (between < 1e-4) return;
  _ax.divideScalar(between);
  // (a shaft of fixed length, held 0.14 below its top by the top hand; the other hand slides along it: QA 2026-12-02
  // PEOPLE-3, it stretched with the gap between the hands)
  const top = _l.clone().addScaledVector(_ax, -0.14), end = top.clone().addScaledVector(_ax, SHAFT);
  const { shaft, grip, blade } = g.userData;
  g.scale.setScalar(1 / s);
  shaft.position.copy(top).add(end).multiplyScalar(0.5);
  shaft.quaternion.setFromUnitVectors(_up, _ax);
  shaft.scale.set(1, top.distanceTo(end), 1);
  _side.crossVectors(_ax, _up);
  if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
  _side.normalize();
  _n.crossVectors(_side, _ax);
  _m.makeBasis(_side, _ax, _n);
  grip.position.copy(top);
  grip.quaternion.setFromRotationMatrix(_m);
  blade.position.copy(end).addScaledVector(_ax, 0.17);
  blade.quaternion.setFromRotationMatrix(_m);
}

// the shotgun (2026-12-05, the wolf gate), built small in flat colours along its own y axis, its top along z: the stock's
// heel at about -0.45, the grip and trigger at 0 (in the right hand), the forend at 0.3 (the left hand) and the muzzle at
// MUZZLE; in the person's own units (a person is 2.35 tall)
// (a hunting rifle in the shotgun's place: one long thin barrel, a scope, a bolt, a long wooden fore-end: 2026-12-08, Oleg)
const MUZZLE = 1.05;
function shotgun() {
  const g = new THREE.Group(), body = new THREE.Group(), wood = toon({ color: 0x8a5a34 }), dark = toon({ color: 0x3a393d }), steel = toon({ color: 0x5d646c });
  const part = (geo, mat, y, z = 0, x = 0, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; body.add(m); return m; };
  part(new THREE.CylinderGeometry(0.017, 0.021, MUZZLE - 0.06, 8), steel, (MUZZLE + 0.06) / 2, 0.055);
  part(new THREE.BoxGeometry(0.075, 0.2, 0.095), dark, 0.0, 0.03);
  part(new THREE.BoxGeometry(0.07, 0.56, 0.07), wood, 0.32, 0.015);
  part(new THREE.CylinderGeometry(0.024, 0.024, 0.3, 8), dark, 0.07, 0.125);
  part(new THREE.BoxGeometry(0.075, 0.02, 0.02), steel, 0.02, 0.06, 0.05);
  part(new THREE.BoxGeometry(0.065, 0.46, 0.11), wood, -0.3, -0.035, 0, 0.14);
  part(new THREE.BoxGeometry(0.02, 0.07, 0.05), dark, -0.04, -0.045);
  g.add(body);
  g.userData.body = body;
  return g;
}
// in his hands while he shoots: set each frame from where his hands are (the right hand on the grip, the left under the
// barrels), like the shovel, so it stays in the grip whatever the motion does with his arms
export function giveGun(person) {
  if (!person.hand || !person.lhand) return null;
  const g = shotgun();
  person.model.add(g);
  g.visible = false;
  return g;
}
export function gripGun(person, g) {
  const m = person.model, s = m.scale.x;
  m.worldToLocal(person.hand.getWorldPosition(_r)).multiplyScalar(s);
  m.worldToLocal(person.lhand.getWorldPosition(_l)).multiplyScalar(s);
  _ax.subVectors(_l, _r);
  if (_ax.lengthSq() < 1e-4) return;
  _ax.normalize();
  _side.crossVectors(_ax, _up);
  if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
  _side.normalize();
  _n.crossVectors(_side, _ax);
  _m.makeBasis(_side, _ax, _n);
  g.scale.setScalar(1 / s);
  g.userData.body.position.copy(_r);
  g.userData.body.quaternion.setFromRotationMatrix(_m);
}
// A hunter's hold while he aims (2026-12-21, Oleg, "luka is hugging the rifle rather than holding it like a huner": the
// aiming motion held it low across his chest, barrels up): each arm reached by a two-bone IK over the motion, the right
// hand just ahead of the right shoulder, the stock in its pocket, the left hand out along the forend, the rifle level at
// shoulder height and pointing at what he shoots (fwd: that way, in the world); weight 0-1 blends it over the motion.
const _S = new THREE.Vector3(), _E = new THREE.Vector3(), _H = new THREE.Vector3(), _T = new THREE.Vector3(), _P = new THREE.Vector3();
const _d = new THREE.Vector3(), _pd = new THREE.Vector3(), _a1 = new THREE.Vector3(), _a2 = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pw = new THREE.Quaternion(), _one = new THREE.Quaternion();
// (turns a bone, in the world, so its from direction becomes to; by weight)
function turnBone(bone, from, to, weight) {
  if (from.lengthSq() < 1e-10 || to.lengthSq() < 1e-10) return;
  _q.setFromUnitVectors(from.normalize(), to.normalize());
  // (partly: from no turn towards the full one; slerping _q into itself left it at none, so the rifle came up all at once)
  if (weight < 1) _q.slerpQuaternions(_one, _q2.copy(_q), weight);
  bone.parent.getWorldQuaternion(_pw);
  bone.quaternion.premultiply(_pw.clone().invert().multiply(_q).multiply(_pw));
  bone.updateMatrixWorld(true);
}
function reachArm(upper, fore, hand, target, pole, weight) {
  upper.getWorldPosition(_S);
  fore.getWorldPosition(_E);
  hand.getWorldPosition(_H);
  const a = _S.distanceTo(_E), b = _E.distanceTo(_H);
  _d.subVectors(target, _S);
  const dist = THREE.MathUtils.clamp(_d.length(), Math.abs(a - b) + 1e-4, (a + b) * 0.999);
  _d.normalize();
  _T.copy(_S).addScaledVector(_d, dist);
  const cos = THREE.MathUtils.clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1), sin = Math.sqrt(1 - cos * cos);
  _pd.subVectors(pole, _S);
  _pd.addScaledVector(_d, -_pd.dot(_d));
  if (_pd.lengthSq() < 1e-8) return;
  _pd.normalize();
  _P.copy(_S).addScaledVector(_d, a * cos).addScaledVector(_pd, a * sin);
  turnBone(upper, _a1.subVectors(_E, _S), _a2.subVectors(_P, _S), weight);
  fore.getWorldPosition(_E);
  hand.getWorldPosition(_H);
  turnBone(fore, _a1.subVectors(_H, _E), _a2.subVectors(_T, _E), weight);
}
const _R = new THREE.Vector3(), _L = new THREE.Vector3(), _mid = new THREE.Vector3(), _out = new THREE.Vector3(), _rt = new THREE.Vector3(), _lt = new THREE.Vector3();
const _pr = new THREE.Vector3(), _pl = new THREE.Vector3(), _f = new THREE.Vector3();
export function aimArms(person, fwd, weight) {
  const B = person.bones;
  if (!B || !B.RightArm || !B.RightForeArm || !B.RightHand || !B.LeftArm || !B.LeftForeArm || !B.LeftHand || weight <= 0) return;
  person.model.updateMatrixWorld(true);
  B.RightArm.getWorldPosition(_R);
  B.LeftArm.getWorldPosition(_L);
  B.RightHand.getWorldPosition(_H);
  B.RightForeArm.getWorldPosition(_E);
  const reachLen = _R.distanceTo(_E) + _E.distanceTo(_H);
  _mid.addVectors(_R, _L).multiplyScalar(0.5);
  _f.copy(fwd).setY(0).normalize();
  // (the trigger hand ahead of the right shoulder, a little in towards the chest and down; the forend hand out along the
  // barrel)
  _rt.copy(_R).addScaledVector(_f, 0.42 * reachLen).lerp(_mid, 0.25).add(_out.set(0, -0.1 * reachLen, 0));
  _lt.copy(_rt).addScaledVector(_f, 0.5 * reachLen).add(_out.set(0, 0.02 * reachLen, 0));
  // (the right elbow out and down, the left one down under the rifle)
  _out.subVectors(_R, _mid).setY(0).normalize();
  _pr.copy(_R).addScaledVector(_out, 0.6 * reachLen).add(_P.set(0, -0.6 * reachLen, 0));
  _pl.copy(_L).addScaledVector(_f, 0.3 * reachLen).add(_P.set(0, -1.0 * reachLen, 0));
  reachArm(B.RightArm, B.RightForeArm, B.RightHand, _rt, _pr, weight);
  reachArm(B.LeftArm, B.LeftForeArm, B.LeftHand, _lt, _pl, weight);
}
// the muzzle's place in the world (the flash and the smoke of the shot)
export const muzzleOf = (g, out = new THREE.Vector3()) => g.userData.body.localToWorld(out.set(0, MUZZLE + 0.05, 0.055));
// the hunting knife in its sheath on his right hip, once he's made it (2026-12-22, Oleg, "make the knife visible in his body
// same as rifle"): riding on his hips
export function giveBeltKnife(person) {
  const hips = person.bones && (person.bones.Hips || person.bones.hips);
  if (!hips) return null;
  const body = person.model.parent || person.model, g = new THREE.Group();
  const sheath = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.05), toon({ color: 0x4a2f1c }));
  sheath.position.y = -0.1;
  g.add(sheath);
  const grip = knifeParts();
  grip.children.slice(2).forEach((m) => { m.visible = false; });
  grip.position.y = 0.06;
  g.add(grip);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  body.updateMatrixWorld(true);
  g.position.copy(body.localToWorld(new THREE.Vector3(-0.3, 0.9, 0.06)));
  g.quaternion.copy(body.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.25)));
  g.scale.setScalar(body.getWorldScale(new THREE.Vector3()).x);
  hips.attach(g);
  g.visible = false;
  return g;
}
// across his back the rest of the time, the barrels up over his left shoulder, riding on his spine
export function giveBackGun(person) {
  if (!person.spine) return null;
  const g = shotgun(), body = person.model.parent || person.model;
  body.updateMatrixWorld(true);
  const ax = new THREE.Vector3(-0.55, 1, 0).normalize(), n = new THREE.Vector3(0, 0, -1), side = new THREE.Vector3().crossVectors(ax, n).normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, ax, n));
  g.position.copy(body.localToWorld(new THREE.Vector3(0.12, 1.12, -0.36)));
  g.quaternion.copy(body.getWorldQuaternion(new THREE.Quaternion())).multiply(q);
  g.scale.setScalar(body.getWorldScale(new THREE.Vector3()).x);
  person.spine.attach(g);
  g.visible = false;
  return g;
}

// --- the animals past the crate (2026-12-05, the wolf gate) ---
// Meshy models (a wolf, a deer: tools/meshy, rigged as four-legged and given Meshy's animal motions), their own painted
// colours kept, shaded in two tones and outlined like the household. height: how tall they stand in the game's units (a
// person is 2.35). Motions by what the game asks for: idle, alert (standing, watching), walk, run, and the wolf's howl, its
// snarling stance, backing off and the leap that starts its flight from a shot (2026-12-06, the big wolf); dead and leap are
// played once and held
// (and the wolf's stalk, head low, its feeding and its sniff about: Meshy's library wolf 'Walk01' (walk_fight_forward), the
// dog's 'Eat' and the fox's 'Sniff with Head Down' on the wolf's rig, merged as wolf_stalk, wolf_eat, wolf_sniff: 2026-12-07)
const BEAST = { idle: /_idle$/i, alert: /alert/i, walk: /walk_forward$|_walk$/i, run: /run/i, dead: /dead/i, howl: /_idle1$/i,
  snarl: /idle_fight$/i, back: /fight_back$/i, leap: /jump_start/i, stalk: /_stalk$/i, eat: /_eat$/i, sniff: /_sniff$/i,
  // (and crouched low growling at the house: the crouch before its howl, 0.6-2.4 s of the howl, cut out as wolf_growl and
  // played back and forth: 2026-12-07, Oleg, the jump at the door "is not good", "there is animation when he crouches a bit
  // before howling - use that instead")
  growl: /_growl$/i };
const GROWL_FROM = /_idle1$/i, GROWL_SPAN = [0.6, 2.4];
// how fast the ground passes under an animal's feet in a walk or run, in metres a second at its size: the planted toe's
// speed backward against its hips, the middle of it over the motion (2026-12-07, Oleg: "wolf running speed seem like
// should be a lot faster given how his feet move": the wolf's run goes 21.9 m/s at its own pace, its walk 4.35)
function groundPace(model, root, clip, toes, hips) {
  const mx = new THREE.AnimationMixer(root);
  mx.clipAction(clip).play();
  const N = 120, dt = clip.duration / N, v = new THREE.Vector3(), h = new THREE.Vector3(), rows = [];
  for (let i = 0; i <= N; i++) {
    mx.setTime(i * dt);
    model.updateMatrixWorld(true);
    model.worldToLocal(hips.getWorldPosition(h));
    rows.push(toes.map((t) => { model.worldToLocal(t.getWorldPosition(v)); return [v.y, v.x - h.x, v.z - h.z]; }));
  }
  mx.stopAllAction();
  mx.uncacheRoot(root);
  const speeds = [];
  toes.forEach((t, f) => {
    const ys = rows.map((r) => r[f][0]), lo = Math.min(...ys), down = lo + (Math.max(...ys) - lo) * 0.12;
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][f][0] < down && rows[i - 1][f][0] < down) speeds.push(Math.hypot(rows[i][f][1] - rows[i - 1][f][1], rows[i][f][2] - rows[i - 1][f][2]) / dt);
    }
  });
  speeds.sort((a, b) => a - b);
  return speeds.length ? speeds[Math.floor(speeds.length / 2)] * model.scale.x : 0;
}
const ONCE = new Set(['dead', 'leap']);
export async function loadAnimal(file, height) {
  const g = await loader.loadAsync(file), root = g.scene;
  // (the wolf's growl: the crouch of its howl)
  const howlClip = g.animations.find((c) => GROWL_FROM.test(c.name) && /^wolf/i.test(c.name));
  if (howlClip) g.animations.push(THREE.AnimationUtils.subclip(howlClip, 'wolf_growl', Math.round(GROWL_SPAN[0] * 30), Math.round(GROWL_SPAN[1] * 30), 30));
  root.updateMatrixWorld(true);
  const meshes = [], mats = [];
  root.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  for (const m of meshes) {
    m.material = toon({ map: m.material.map });
    mats.push(m.material);
    const drawn = drawnCorners(m);
    const shell = new THREE.SkinnedMesh(m.geometry, SHELL.clone());
    shell.material.uniforms.thick.value = 0.012 * drawn.tall;
    shell.material.uniforms.back.value = 0.04 * drawn.tall;
    shell.position.copy(m.position); shell.quaternion.copy(m.quaternion); shell.scale.copy(m.scale);
    m.parent.add(shell);
    shell.bind(m.skeleton, m.bindMatrix);
    shell.frustumCulled = m.frustumCulled = false;
    m.castShadow = true;
  }
  const model = new THREE.Group();
  model.add(root);
  const mixer = new THREE.AnimationMixer(root);
  let current = null;
  function act(what, fade = 0.3) {
    if (current && current.what === what) return;
    const clip = g.animations.find((c) => BEAST[what] && BEAST[what].test(c.name)) || g.animations.find((c) => BEAST.idle.test(c.name)) || g.animations[0];
    const a = mixer.clipAction(clip);
    a.reset();
    a.setEffectiveTimeScale(1);
    a.setEffectiveWeight(1);
    if (ONCE.has(what)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(what === 'growl' ? THREE.LoopPingPong : THREE.LoopRepeat, Infinity);
    a.fadeIn(fade).play();
    if (current && current.action !== a) current.action.fadeOut(fade);
    current = { what, action: a };
  }
  act('idle', 0);
  // (sized and stood on the snow as it really stands, in its idle motion: the big wolf's rest pose was about twice its size
  // in motion, so it came out half as big as meant, floating 0.7 over the snow: 2026-12-06)
  mixer.update(0.01);
  const posed = () => {
    model.updateMatrixWorld(true);
    const box = new THREE.Box3(), v = new THREE.Vector3();
    for (const m of meshes) {
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3) box.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld));
    }
    return box;
  };
  const b = posed();
  model.scale.setScalar(height / (b.max.y - b.min.y));
  const b2 = posed();
  model.position.set(-(b2.min.x + b2.max.x) / 2, -b2.min.y, -(b2.min.z + b2.max.z) / 2);
  // (each walk and run's pace, to play it at the speed the animal really goes)
  const bones = [];
  root.traverse((o) => { if (o.isBone) bones.push(o); });
  const toes = bones.filter((o) => /toe/i.test(o.name)), hips = bones.find((o) => /^hips$/i.test(o.name)) || bones[0];
  const paces = new Map();
  if (toes.length && hips) for (const what of ['walk', 'run', 'stalk', 'back']) {
    const clip = g.animations.find((c) => BEAST[what].test(c.name));
    if (clip) paces.set(clip, groundPace(model, root, clip, toes, hips));
  }
  mixer.update(0);
  return { model, mixer, act, mats, doing: () => current && current.what, rate: (k) => current && current.action.setEffectiveTimeScale(k),
    // (a walk or run played at the speed it goes, metres a second: its feet keep to the ground)
    pace: (speed) => {
      const p = current && paces.get(current.action.getClip());
      if (p) current.action.setEffectiveTimeScale(speed > 0.05 ? THREE.MathUtils.clamp(speed / p, 0.15, 2.5) : 0.5);
    },
    paces: () => Object.fromEntries([...paces].map(([c, p]) => [c.name, +p.toFixed(2)])),
    // (straight to the end of the motion: a wolf shot before the game was loaded lies still)
    end: () => { if (current) { current.action.time = current.action.getClip().duration; mixer.update(0); } } };
}

// the three of them; each person's model goes into their group's body in place of the greybox shapes
// (each loads on its own: one file failing leaves only that person a greybox figure; QA 2026-12-05 robust note)
export async function loadHousehold(report) {
  const got = await Promise.allSettled(['hero', 'ana', 'pip'].map((k) => loadPerson(k, report)));
  const out = {};
  ['hero', 'ana', 'pip'].forEach((k, i) => {
    if (got[i].status === 'fulfilled') out[k] = got[i].value;
    else console.warn(`people: ${k} stays a greybox figure`, got[i].reason);
  });
  return out;
}
