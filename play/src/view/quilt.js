// The quilt over someone asleep in a bed (2026-12-12, Oleg: "can you make better animation for the blanket ... right now
// looks like a red cylinder"). It's the bed's own red blanket, folded at its foot while nobody sleeps there: a patchwork
// quilt with a sheet turned down at the chin, a little thick, with an outline like everything else in the house.
// - It drapes over the sleeper's body as it lies there: the posed model is sampled into a height map, and the quilt
//   falls from its high points (shoulder, hip, knees) onto the mattress, then over the bed's front edge.
// - Lying down, it's pulled up from the foot of the bed to the chin, the part not yet pulled up bunched in a roll.
// - Asleep, it rises and falls a little over the chest with their breathing.
// Bed-local coordinates: x along the bed (the pillow at -0.68, the foot at +0.93), y up from the mattress's top, z across
// it (back -0.42, front +0.42, the room and the camera beyond the front).
import * as THREE from 'three';
import { toonMat, outlineMat } from './lodge.js';

const NX = 34, NZ = 18;
const TH = 0.035; // the quilt's thickness
const FOOT = 0.95; // where it ends at the foot of the bed, or past it over a tall sleeper's feet
const PULL = 0.9; // seconds to pull it up from the foot
const BREATH = 3.6, BREATH_K = 0.07; // a breath's length, and how much the chest rises with it
const SLOPE = 0.85; // how steeply it falls away from a high point of the body (a stiff, quilted fall, not a sheet's)
const MARGIN = 0.045; // over the body's skin and clothes

// across the bed, back to front: tucked down at the wall, flat over the mattress (just over the folded blanket at its
// foot), round over the front edge and hanging down its side, over the bed's rail
// (hanging clear of the bed's rail and posts, the footboard's corner came through it: z 0.49 at most)
// (and over the footboard's top, 0.075 over the mattress, and the blanket folded at the foot by day)
const H0 = 0.1;
// (rounding over the front edge above the footboard's corner, z 0.49 and 0.075 up)
const PROFILE = [[-0.47, -0.1], [-0.455, -0.02], [-0.42, H0 - 0.005], [0.0, H0], [0.45, H0 - 0.003], [0.505, 0.085],
  [0.535, 0.03], [0.545, -0.09], [0.55, -0.19]];
const TOP_FROM = 2, TOP_TO = 4; // the profile's flat top, between these points
function profileAt(n) {
  // the profile resampled evenly along its length: [z, y, top] for n + 1 points, top: 1 over the mattress, falling to 0 at
  // its edges (how much the body under it lifts it)
  const len = [0];
  for (let i = 1; i < PROFILE.length; i++) len.push(len[i - 1] + Math.hypot(PROFILE[i][0] - PROFILE[i - 1][0], PROFILE[i][1] - PROFILE[i - 1][1]));
  const total = len[len.length - 1], out = [];
  for (let j = 0; j <= n; j++) {
    const d = (total * j) / n;
    let i = 1;
    while (i < len.length - 1 && len[i] < d) i++;
    const k = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
    const z = PROFILE[i - 1][0] + (PROFILE[i][0] - PROFILE[i - 1][0]) * k, y = PROFILE[i - 1][1] + (PROFILE[i][1] - PROFILE[i - 1][1]) * k;
    const seg = i - 1 + k;
    const top = seg < TOP_FROM ? Math.max(0, seg - (TOP_FROM - 1)) : seg <= TOP_TO ? 1 : Math.max(0, 1 - (seg - TOP_TO) / 2.5);
    out.push([z, y, top]);
  }
  return out;
}
const ACROSS = profileAt(NZ);

// the patchwork: squares of the bed blanket's reds with a pale stitch line between them, its cream border along the
// front and the foot, the white sheet turned down at the chin
function patchwork() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  const reds = ['#a5473b', '#923d33', '#b65a49', '#9c4a3d', '#ab5040'];
  const cols = 8, rows = 4;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    g.fillStyle = reds[(i * 3 + j * 2 + (i * j) % 3) % reds.length];
    g.fillRect((i * c.width) / cols, (j * c.height) / rows, c.width / cols + 1, c.height / rows + 1);
    // (a small diamond in the middle of every other patch)
    if ((i + j) % 2 === 0) {
      const x = ((i + 0.5) * c.width) / cols, y = ((j + 0.5) * c.height) / rows, r = 9;
      g.fillStyle = 'rgba(233,211,161,0.55)';
      g.beginPath();
      g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath();
      g.fill();
    }
  }
  // the stitches between the patches
  g.strokeStyle = 'rgba(240,222,180,0.7)';
  g.lineWidth = 2;
  g.setLineDash([7, 5]);
  for (let i = 1; i < cols; i++) { g.beginPath(); g.moveTo((i * c.width) / cols, 0); g.lineTo((i * c.width) / cols, c.height); g.stroke(); }
  for (let j = 1; j < rows; j++) { g.beginPath(); g.moveTo(0, (j * c.height) / rows); g.lineTo(c.width, (j * c.height) / rows); g.stroke(); }
  g.setLineDash([]);
  // the cream border: along the foot (u near 1, the canvas's right) and the front's hem (v near 1, the bottom)
  g.fillStyle = '#e9d3a1';
  g.fillRect(c.width - 22, 0, 22, c.height);
  g.fillRect(0, c.height - 20, c.width, 20);
  g.fillStyle = '#c9ae78';
  g.fillRect(c.width - 25, 0, 3, c.height - 20);
  g.fillRect(0, c.height - 23, c.width - 22, 3);
  // the sheet turned down at the chin (u near 0, the left)
  g.fillStyle = '#f6f0e2';
  g.fillRect(0, 0, 26, c.height);
  g.fillStyle = '#d9cfbd';
  g.fillRect(26, 0, 3, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
let TEX = null;

// one quilt, for one sleeper: its mesh (add it to the scene), and lay(g, bed, from, dt) each frame they're asleep
export function makeQuilt() {
  const nTop = (NX + 1) * (NZ + 1);
  const pos = new Float32Array(nTop * 2 * 3), uv = new Float32Array(nTop * 2 * 2);
  const idx = (i, j) => i * (NZ + 1) + j;
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
    const a = idx(i, j);
    for (const b of [a, a + nTop]) { uv[2 * b] = i / NX; uv[2 * b + 1] = 1 - j / NZ; }
  }
  const index = [];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const a = idx(i, j), b = idx(i + 1, j), c = idx(i + 1, j + 1), d = idx(i, j + 1);
    // (the top seen from above and the front; the underside the other way round)
    index.push(a, d, b, b, d, c);
    index.push(a + nTop, b + nTop, d + nTop, b + nTop, c + nTop, d + nTop);
  }
  // the edges: the top's rim down to the underside's
  const rim = (a, b) => index.push(a, b, a + nTop, b, b + nTop, a + nTop);
  for (let i = 0; i < NX; i++) { rim(idx(i, 0), idx(i + 1, 0)); rim(idx(i + 1, NZ), idx(i, NZ)); }
  for (let j = 0; j < NZ; j++) { rim(idx(0, j + 1), idx(0, j)); rim(idx(NX, j), idx(NX, j + 1)); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.setAttribute('hullNormal', geo.attributes.normal);
  if (!TEX) TEX = patchwork();
  const mesh = new THREE.Mesh(geo, toonMat({ map: TEX }));
  // (casting a shadow, not taking one: the body under it striped it with shadow-map smudges)
  mesh.castShadow = true;
  const line = new THREE.Mesh(geo, outlineMat(0.016));
  line.raycast = () => {};
  mesh.add(line);
  mesh.raycast = () => {};
  mesh.visible = false;
  mesh.frustumCulled = false;

  // the body under it: the highest point of the sleeper's model in each cell of a grid over the bed
  const BX = 46, BZ = 14, BX0 = -1.0, BX1 = 1.3, BZ0 = -0.45, BZ1 = 0.45;
  const body = new Float32Array(BX * BZ), front = new Float32Array(BX);
  const v = new THREE.Vector3(), inv = new THREE.Matrix4();
  function sample(g) {
    body.fill(-1);
    front.fill(-1);
    g.updateMatrixWorld(true);
    inv.copy(mesh.matrixWorld).invert();
    let any = false;
    g.traverse((o) => {
      // (the body only: the model, or its stand-in before it's loaded; not what they hold or carry, nor the outline shells)
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!(o.isSkinnedMesh || o.userData.grey) || !o.geometry || !o.geometry.attributes.position || !m || m.side === THREE.BackSide) return;
      for (let p = o; p; p = p.parent) if (!p.visible) return;
      const P = o.geometry.attributes.position, step = Math.max(1, Math.floor(P.count / 6000));
      for (let k = 0; k < P.count; k += step) {
        o.getVertexPosition(k, v).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        // (how far forward the body comes at each point along the bed: a boot's toe over the front edge)
        if (v.y > -0.15 && v.x >= BX0 && v.x < BX1 && v.z > 0.3) {
          const a = Math.floor(((v.x - BX0) / (BX1 - BX0)) * BX);
          if (v.z > front[a]) front[a] = v.z;
        }
        if (v.y <= 0 || v.x < BX0 || v.x >= BX1 || v.z < BZ0 || v.z >= BZ1) continue;
        const c = Math.floor(((v.x - BX0) / (BX1 - BX0)) * BX) * BZ + Math.floor(((v.z - BZ0) / (BZ1 - BZ0)) * BZ);
        if (v.y > body[c]) { body[c] = v.y; any = true; }
      }
    });
    return any;
  }
  // (no model to sample, as before the people's models are in: a body lying on its side, by its size)
  function roughBody(len, half) {
    body.fill(-1);
    front.fill(-1);
    for (let a = 0; a < BX; a++) for (let b = 0; b < BZ; b++) {
      const x = BX0 + ((a + 0.5) / BX) * (BX1 - BX0), z = BZ0 + ((b + 0.5) / BZ) * (BZ1 - BZ0);
      const u = (x + 0.68) / len;
      if (u < 0.12 || u > 1) continue;
      const r = half * (u < 0.55 ? 1 : 1 - (u - 0.55) * 0.9);
      const dz = Math.abs(z + 0.1);
      if (dz < r * 1.3) body[a * BZ + b] = 2 * r * Math.sqrt(1 - Math.min(1, (dz / (r * 1.3)) ** 2));
    }
  }

  // the height the body lifts the quilt to over (x, z): from the body's high points, falling away at SLOPE
  const lift = new Float32Array(nTop), lift2 = new Float32Array(nTop);
  const cells = [];
  function shape(x0) {
    cells.length = 0;
    // (only what's under it: the head and neck above its edge at the chin raised that edge into a wall before the face)
    for (let a = 0; a < BX; a++) for (let b = 0; b < BZ; b++) {
      const y = body[a * BZ + b], cx = BX0 + ((a + 0.5) / BX) * (BX1 - BX0);
      if (y > 0 && cx > x0 + 0.03) cells.push(cx, BZ0 + ((b + 0.5) / BZ) * (BZ1 - BZ0), y);
    }
    for (let i = 0; i <= NX; i++) {
      const x = x0 + ((st.foot - x0) * i) / NX;
      for (let j = 0; j <= NZ; j++) {
        const z = Math.min(0.42, Math.max(-0.42, ACROSS[j][0]));
        let h = 0;
        for (let c = 0; c < cells.length; c += 3) {
          const t = cells[c + 2] + MARGIN - SLOPE * Math.hypot(x - cells[c], z - cells[c + 1]);
          if (t > h) h = t;
        }
        lift[idx(i, j)] = h;
      }
    }
    // (softened: a quilt doesn't follow every fold of the clothes under it, it bridges the hollows; never lower than the
    // body, or an arm comes through it)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
        let s = 0, n = 0;
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const a = i + di, b = j + dj;
          if (a < 0 || a > NX || b < 0 || b > NZ) continue;
          s += lift[idx(a, b)];
          n++;
        }
        lift2[idx(i, j)] = Math.max(lift[idx(i, j)], s / n);
      }
      lift.set(lift2);
    }
  }

  const st = { who: null, bed: null, x0: 0, foot: FOOT, t: 0, cover: 0, sampled: 0, next: 0, built: -1 };
  const nrm = new Float32Array(nTop * 3);
  function build() {
    const { x0 } = st, c = st.cover, breath = 1 + BREATH_K * Math.sin((st.t * Math.PI * 2) / BREATH);
    // how far up it's pulled: the whole quilt slid down the bed by shift, its sheet's edge at the chin once it's up; what
    // slides past the bed's end hangs down over it (a roll of it bunched at the edge read as a wall across the body)
    const ease = c < 1 ? 1 - (1 - c) ** 3 : 1, span = st.foot - x0, shift = span * (1 - ease);
    // (the body's lift where a point of the quilt is now, between the columns it was worked out for)
    const liftAt = (f, j) => {
      const a = Math.max(0, Math.min(NX, Math.floor(f))), b = Math.min(NX, a + 1), k = Math.max(0, Math.min(1, f - a));
      return lift[idx(a, j)] * (1 - k) + lift[idx(b, j)] * k;
    };
    for (let i = 0; i <= NX; i++) {
      const u = i / NX, xs = x0 + span * u + shift, over = Math.max(0, xs - st.foot), x = Math.min(xs, st.foot);
      // (the chest rises and falls: most at the chin's end, none past the hips)
      const chest = Math.max(0, 1 - (x - x0) / span / 0.55);
      for (let j = 0; j <= NZ; j++) {
        const [z, y0, top] = ACROSS[j];
        let y = y0;
        // over the body: lifted, and the drape over the front edge carried down from the lifted edge
        const l = liftAt(((x - x0) / span) * NX, j) * (1 + (breath - 1) * chest);
        if (top > 0) y = y0 + Math.max(0, l - H0) * top;
        // (the foot's end curls down over the end of the mattress; what's slid past it hangs down there)
        if (i === NX || over > 0) y -= 0.05;
        let xx = x;
        if (over > 0) {
          xx = st.foot + 0.04 * Math.min(1, over / 0.06);
          y -= Math.min(over, 0.32);
        }
        // (soft folds in what hangs over the front edge, and a wavy hem)
        const hang = Math.max(0, (j / NZ - 0.62) / 0.38);
        let zz = z + hang * 0.008 * (1 + Math.sin((x0 + span * u) * 17 + 0.7));
        // (bulging out over whatever of the body comes over the front edge there)
        if (z > 0.4) {
          const fa = Math.floor(((x - BX0) / (BX1 - BX0)) * BX);
          let fz = -1;
          for (let d = -2; d <= 2; d++) if (fa + d >= 0 && fa + d < BX) fz = Math.max(fz, front[fa + d]);
          if (fz + 0.05 > zz) zz = fz + 0.05;
        }
        y += hang * hang * 0.018 * Math.sin((x0 + span * u) * 11 + 1.9);
        const a = idx(i, j);
        pos[3 * a] = xx;
        pos[3 * a + 1] = y;
        pos[3 * a + 2] = zz;
      }
    }
    // the underside: the top pushed in along its normals by the quilt's thickness
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
      const a = idx(i, j), L = idx(Math.max(0, i - 1), j), R = idx(Math.min(NX, i + 1), j), B = idx(i, Math.max(0, j - 1)), F = idx(i, Math.min(NZ, j + 1));
      const ux = pos[3 * R] - pos[3 * L], uy = pos[3 * R + 1] - pos[3 * L + 1], uz = pos[3 * R + 2] - pos[3 * L + 2];
      const vx = pos[3 * F] - pos[3 * B], vy = pos[3 * F + 1] - pos[3 * B + 1], vz = pos[3 * F + 2] - pos[3 * B + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const n = Math.hypot(nx, ny, nz) || 1;
      nx /= n; ny /= n; nz /= n;
      if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      nrm[3 * a] = nx; nrm[3 * a + 1] = ny; nrm[3 * a + 2] = nz;
      const b = a + nTop;
      pos[3 * b] = pos[3 * a] - nx * TH;
      pos[3 * b + 1] = pos[3 * a + 1] - ny * TH;
      pos[3 * b + 2] = pos[3 * a + 2] - nz * TH;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    st.built = st.t;
  }

  // each frame someone's asleep in a bed: g their model (posed in the bed), at = { x, y, z } the bed's middle at the
  // mattress's top, from: where the quilt starts (under the chin, from the bed's middle), len/half the body's size
  function lay(g, at, from, size, dt) {
    const bed = `${at.x},${at.y},${at.z}`;
    const fresh = !mesh.visible || st.bed !== bed;
    mesh.visible = true;
    mesh.position.set(at.x, at.y, at.z);
    if (fresh) {
      Object.assign(st, { bed, x0: from, foot: Math.max(FOOT, size.feet + 0.1), t: 0, cover: 0, sampled: 0, next: 0, built: -1 });
      mesh.updateMatrixWorld(true);
    } else {
      st.t += dt;
      st.cover = Math.min(1, st.cover + dt / PULL);
    }
    // the body under it: sampled a few times as they settle into the bed (their pose easing in), then kept: asleep, they
    // lie still (it cost a millisecond and more a frame to keep sampling it)
    if (st.t >= st.next) {
      mesh.updateMatrixWorld(true);
      if (!sample(g)) roughBody(size.len, size.half);
      shape(st.x0);
      st.sampled++;
      st.next = st.sampled < 4 ? st.t + 0.35 : st.sampled < 5 ? st.t + 2 : Infinity;
      st.built = -1;
    }
    // (every frame while it's pulled up; then a dozen times a second is enough for a slow breath: it cost nearly a
    // millisecond a frame)
    if (st.cover < 1 || st.built < 0 || st.t - st.built >= 1 / 12) build();
  }
  function hide() { mesh.visible = false; }
  return { mesh, lay, hide };
}
