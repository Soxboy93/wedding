// Lighter copies of a shape for when it is small on screen, and the instanced drawing that picks between them.
import * as THREE from 'three';
import { proto } from './models.js';
import { mat } from './materials.js';

const NO_SHADOW = new Set(['dchiffon', 'cchiffon', 'csatin', 'cled', 'planmark', 'planfill', 'glass', 'tintglass', 'acrylic', 'crystal', 'flame', 'led', 'leaf', 'screen', 'pearl', 'fog', 'murano']);
// Pieces that hang under the ceiling: from above they are swapped for their outline on the floor.
const HANGING = /"model":"(ceildrape|chandelier|flowercloud|hoop|greenery|lanternsky|mirrorball)"/;

function pick(g, tris, P) { // build an indexed geometry from new vertices
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P.pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(P.nor, 3));
  if (P.uv) out.setAttribute('uv', new THREE.Float32BufferAttribute(P.uv, 2));
  if (P.col) out.setAttribute('color', new THREE.Float32BufferAttribute(P.col, 3));
  out.setIndex(tris); out.boundingSphere = g.boundingSphere.clone();
  return out;
}
// Merge vertices that fall in the same cell of a grid.
function cluster(g, cells) {
  const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color, ix = g.index;
  const count = ix ? ix.count : p.count, r = g.boundingSphere.radius, o = g.boundingSphere.center, s = cells / (2 * r);
  const cell = new Map(), vert = new Map(), cp = [], cn = [], idOf = new Int32Array(p.count), cellOf = new Int32Array(p.count);
  const V = { pos: [], nor: [], uv: u ? [] : null, col: c ? [] : null }, w = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.floor((x - o.x + r) * s) + 512 * (Math.floor((y - o.y + r) * s) + 512 * Math.floor((z - o.z + r) * s));
    let a = cell.get(k); if (a === undefined) { a = cn.length; cell.set(k, a); cn.push(0); cp.push(0, 0, 0); }
    cn[a]++; cp[a * 3] += x; cp[a * 3 + 1] += y; cp[a * 3 + 2] += z; cellOf[i] = a;
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), f = ax > ay && ax > az ? (nx > 0 ? 0 : 1) : ay > az ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5, kk = a * 6 + f;
    let b = vert.get(kk); if (b === undefined) { b = w.length; vert.set(kk, b); w.push([a, 0]); V.nor.push(0, 0, 0); if (u) V.uv.push(u.getX(i), u.getY(i)); if (c) V.col.push(0, 0, 0); }
    w[b][1]++; V.nor[b * 3] += nx; V.nor[b * 3 + 1] += ny; V.nor[b * 3 + 2] += nz; if (c) { V.col[b * 3] += c.getX(i); V.col[b * 3 + 1] += c.getY(i); V.col[b * 3 + 2] += c.getZ(i); }
    idOf[i] = b;
  }
  w.forEach(([a, m], b) => { V.pos.push(cp[a * 3] / cn[a], cp[a * 3 + 1] / cn[a], cp[a * 3 + 2] / cn[a]); const l = Math.hypot(V.nor[b * 3], V.nor[b * 3 + 1], V.nor[b * 3 + 2]) || 1; for (let q = 0; q < 3; q++) { V.nor[b * 3 + q] /= l; if (c) V.col[b * 3 + q] /= m; } });
  const tris = [], seen = new Set();
  for (let i = 0; i < count; i += 3) {
    const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, d = ix ? ix.getX(i + 2) : i + 2, A = cellOf[a], B = cellOf[b], C = cellOf[d];
    if (A === B || B === C || A === C) continue;
    const lo = Math.min(A, B, C), hi = Math.max(A, B, C), key = lo + 65536 * (hi + 65536 * ((A + B + C - lo - hi) % 32)) + (idOf[a] % 6) * 1e-3; if (seen.has(key)) continue; seen.add(key);
    tris.push(idOf[a], idOf[b], idOf[d]);
  }
  return pick(g, tris, V);
}
// Petals and leaves: keep every k-th loose piece, drawn larger, so bouquets and trees keep their fullness.
function thin(g, k) {
  const p = g.attributes.position; let ix = g.index;
  if (!ix) { // loose triangles: corners at the same spot belong together
    const at = new Map(), a = new Uint32Array(p.count); for (let i = 0; i < p.count; i++) { const q = p.getX(i).toFixed(5) + p.getY(i).toFixed(5) + p.getZ(i).toFixed(5); if (!at.has(q)) at.set(q, i); a[i] = at.get(q); } ix = new THREE.BufferAttribute(a, 1);
  }
  const count = ix.count;
  const par = new Int32Array(p.count).map((_, i) => i), find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  for (let i = 0; i < count; i += 3) { const a = find(ix.getX(i)); par[find(ix.getX(i + 1))] = a; par[find(ix.getX(i + 2))] = a; }
  const comp = new Map(); for (let i = 0; i < p.count; i++) { const r = find(i); let c = comp.get(r); if (!c) { c = { id: comp.size, n: 0, x: 0, y: 0, z: 0, l: 0 }; comp.set(r, c); } c.n++; c.x += p.getX(i); c.y += p.getY(i); c.z += p.getZ(i); }
  if (comp.size < 150) return cluster(g, k > 2 ? 24 : 56);
  const V = { pos: [], nor: [], uv: g.attributes.uv ? [] : null, col: g.attributes.color ? [] : null }, map = new Int32Array(p.count).fill(-1), S = Math.pow(k, 0.5), n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const q = comp.get(find(i)); if ((q.id * 7919) % k !== 0 && q.n < 400) continue;
    const big = q.n >= 400 ? 0.8 : S, x = q.x / q.n, y = q.y / q.n, z = q.z / q.n; map[i] = V.pos.length / 3;
    V.pos.push(x + (p.getX(i) - x) * big, y + (p.getY(i) - y) * big, z + (p.getZ(i) - z) * big); V.nor.push(n.getX(i), n.getY(i), n.getZ(i)); if (u) V.uv.push(u.getX(i), u.getY(i)); if (c) V.col.push(c.getX(i), c.getY(i), c.getZ(i));
  }
  const tris = []; for (let i = 0; i < count; i += 3) { const a = map[ix.getX(i)], b = map[ix.getX(i + 1)], d = map[ix.getX(i + 2)]; if (a >= 0 && b >= 0 && d >= 0) tris.push(a, b, d); }
  return pick(g, tris, V);
}
// Close-up blooms: every petal is subdivided with rounded edges (Loop's scheme), so it curls like a petal and not like folded paper.
const NEAR = new WeakMap();
function nearOf(geom) {
  let g = NEAR.get(geom); if (g) return g;
  g = geom; for (let i = 0; i < 2 && triCount(g) * 4 < 260000; i++) g = subdivide(g);
  NEAR.set(geom, g); return g;
}
function subdivide(g) {
  const A = ['position', 'normal', 'color'].filter((k) => g.attributes[k]).map((k) => g.attributes[k]), p = A[0], n0 = p.count, w = A.length * 3, ix = g.index, count = ix ? ix.count : n0;
  const id = new Uint32Array(n0); let n = 0; const V = [];
  const push = (i) => { for (const a of A) V.push(a.getX(i), a.getY(i), a.getZ(i)); return n++; };
  if (ix) for (let i = 0; i < n0; i++) id[i] = push(i);
  else { const at = new Map(); for (let i = 0; i < n0; i++) { const q = A.map((a) => `${a.getX(i).toFixed(5)},${a.getY(i).toFixed(5)},${a.getZ(i).toFixed(5)}`).join(); let j = at.get(q); if (j === undefined) at.set(q, (j = push(i))); id[i] = j; } }
  const E = new Map(), F = [], ends = []; // each edge: its two ends, the corners across from it
  for (let i = 0; i < count; i += 3) {
    const t = [0, 1, 2].map((q) => id[ix ? ix.getX(i + q) : i + q]), e = [];
    for (let q = 0; q < 3; q++) { const a = t[q], b = t[(q + 1) % 3], k = a < b ? a * 4194304 + b : b * 4194304 + a; let j = E.get(k); if (j === undefined) { E.set(k, (j = ends.length)); ends.push([a, b, t[(q + 2) % 3], -1, 1]); } else { const d = ends[j]; if (d[4] === 1) d[3] = t[(q + 2) % 3]; d[4]++; } e.push(j); }
    F.push(t, e);
  }
  const out = new Float32Array((n + ends.length) * w), sum = new Float32Array(n * w), deg = new Uint16Array(n), rim = new Float32Array(n * w), rims = new Uint8Array(n);
  for (const [a, b, , , m] of ends) {
    deg[a]++; deg[b]++; for (let q = 0; q < w; q++) { sum[a * w + q] += V[b * w + q]; sum[b * w + q] += V[a * w + q]; }
    if (m === 1) { rims[a]++; rims[b]++; for (let q = 0; q < w; q++) { rim[a * w + q] += V[b * w + q]; rim[b * w + q] += V[a * w + q]; } }
  }
  for (let i = 0; i < n; i++) { const d = deg[i], c = rims[i], b = d === 3 ? 0.1875 : 0.375 / (d || 1); for (let q = 0; q < w; q++) { const o = i * w + q; out[o] = !d || c > 2 ? V[o] : c === 2 ? 0.75 * V[o] + 0.125 * rim[o] : (1 - d * b) * V[o] + b * sum[o]; } }
  ends.forEach(([a, b, c, d, m], i) => { for (let q = 0; q < w; q++) out[(n + i) * w + q] = m === 2 ? 0.375 * (V[a * w + q] + V[b * w + q]) + 0.125 * (V[c * w + q] + V[d * w + q]) : 0.5 * (V[a * w + q] + V[b * w + q]); });
  const tris = new Uint32Array(F.length * 6); let o = 0;
  for (let i = 0; i < F.length; i += 2) { const [a, b, c] = F[i], [x, y, z] = F[i + 1].map((e) => n + e); tris.set([a, x, z, x, b, y, z, y, c, x, y, z], o); o += 12; }
  const r = new THREE.BufferGeometry(), N = n + ends.length;
  ['position', 'normal', 'color'].filter((k) => g.attributes[k]).forEach((k, j) => { const a = new Float32Array(N * 3); for (let i = 0; i < N; i++) for (let q = 0; q < 3; q++) a[i * 3 + q] = out[i * w + j * 3 + q]; r.setAttribute(k, new THREE.BufferAttribute(a, 3)); });
  r.setIndex(new THREE.BufferAttribute(tris, 1)); r.boundingSphere = g.boundingSphere.clone(); r.normalizeNormals(); return r;
}
const LODS = new WeakMap(); // geometry -> [mid, far]
const triCount = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
function lodOf(geom, leafy, level) {
  let a = LODS.get(geom); if (!a) LODS.set(geom, (a = [null, null]));
  if (a[level] === null) { const g = leafy ? thin(geom, level ? 4 : 2) : cluster(geom, level ? 11 : 26); a[level] = triCount(g) < triCount(geom) * 0.72 ? g : false; }
  return a[level];
}

const EMIT = { flame: [new THREE.Color('#ffa040'), 900], led: [new THREE.Color('#ffffff'), 5], cled: [new THREE.Color('#ffd9a0'), 10], paperlamp: [new THREE.Color('#ffd09a'), 1.2], crystal: [new THREE.Color('#ffe2b8'), 0.06] };
// A few points spread over a glowing shape, each carrying its share of the surface.
function sample(g) {
  const p = g.attributes.position, ix = g.index, n = (ix ? ix.count : p.count) / 3, cells = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), s = Math.max(0.25, g.boundingSphere.radius / 8);
  for (let t = 0; t < n; t++) {
    const [i, j, k] = [0, 1, 2].map((q) => (ix ? ix.getX(t * 3 + q) : t * 3 + q)); a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j); c.fromBufferAttribute(p, k);
    const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3, L = Math.max(a.distanceTo(b), b.distanceTo(c)), area = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2, m = Math.max(1, Math.min(40, Math.ceil(L / s)));
    for (let q = 0; q < m; q++) { const w = (q + 0.5) / m, far = a.distanceTo(b) > b.distanceTo(c) ? [a, b] : [b, c], X = m > 1 ? far[0].x + (far[1].x - far[0].x) * w : x, Z = m > 1 ? far[0].z + (far[1].z - far[0].z) * w : z, key = Math.round(X / s) + ',' + Math.round(Z / s); let e = cells.get(key); if (!e) cells.set(key, (e = [0, 0, 0, 0])); const u = area / m; e[0] += X * u; e[1] += y * u; e[2] += Z * u; e[3] += u; }
  }
  return [...cells.values()].filter((e) => e[3] > 0).map(([x, y, z, u]) => [x / u, y / u, z / u, u]);
}

export class Instancer {
  constructor(root, filled) { this.root = root; this.filled = filled; this.pools = new Map(); this.dirty = false; this.above = false; this.pending = 0; this.sphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 60); }
  pool(key, i, part) {
    const k = key + '#' + i;
    let p = this.pools.get(k);
    if (!p) {
      const m = mat(part.mat), bs = part.geom.boundingSphere || (part.geom.computeBoundingSphere(), part.geom.boundingSphere), hang = HANGING.test(key);
      p = {
        key: k, mat: part.mat, over: hang ? (part.mat.startsWith('plan') ? 'mark' : 'over') : null, cap: 0, count: 0, owners: [], color: new THREE.Color(part.color || '#ffffff'), geom: part.geom, material: m, bs, tris: triCount(part.geom),
        leafy: part.mat === 'flower' || part.mat === 'foliage' || part.mat === 'leaf', soft: m.transparent && !m.depthWrite,
        cast: !NO_SHADOW.has(part.mat) && !part.mat.startsWith('cdrape') && !m.transparent && bs.radius > 0.05, M: null, S: null, lods: [null, null, null, null],
      };
      this.grow(p, 8);
      this.pools.set(k, p);
    }
    return p;
  }
  grow(p, cap) {
    const M = new Float32Array(cap * 16), S = new Float32Array(cap * 4);
    if (p.M) { M.set(p.M.subarray(0, p.count * 16)); S.set(p.S.subarray(0, p.count * 4)); }
    p.M = M; p.S = S; p.cap = cap;
  }
  mesh(p, level, geom) {
    let m = p.lods[level];
    if (m && m.userData.cap >= p.count) return m;
    if (m) { this.root.remove(m); m.dispose(); }
    m = new THREE.InstancedMesh(geom, p.material, p.cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const c = new Float32Array(p.cap * 3); for (let i = 0; i < p.cap; i++) { c[i * 3] = p.color.r; c[i * 3 + 1] = p.color.g; c[i * 3 + 2] = p.color.b; }
    m.instanceColor = new THREE.InstancedBufferAttribute(c, 3);
    m.castShadow = p.cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.boundingSphere = this.sphere; m.userData.cap = p.cap; m.userData.pool = p; m.count = 0;
    p.lods[level] = m; this.root.add(m);
    return m;
  }
  add(key, owner, local) {
    return proto(key).map((part, i) => {
      const p = this.pool(key, i, part);
      if (p.count >= p.cap) this.grow(p, p.cap * 2);
      const slot = { p, i: p.count++, owner, local };
      p.owners[slot.i] = slot; this.dirty = true;
      return slot;
    });
  }
  set(slot, world) {
    const p = slot.p, e = world.elements, b = p.bs, c = b.center, o = slot.i * 4;
    world.toArray(p.M, slot.i * 16);
    p.S[o] = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12]; p.S[o + 1] = e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13]; p.S[o + 2] = e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14];
    p.S[o + 3] = b.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
    this.dirty = true;
  }
  remove(slot) {
    const p = slot.p, last = p.count - 1;
    if (slot.i !== last) {
      const moved = p.owners[last];
      p.M.copyWithin(slot.i * 16, last * 16, last * 16 + 16); p.S.copyWithin(slot.i * 4, last * 4, last * 4 + 4);
      moved.i = slot.i; p.owners[slot.i] = moved;
    }
    p.owners.length = last; p.count = last; this.dirty = true;
  }
  shown(p) { return !p.over || (p.over === 'mark') === this.above; }
  overhead(above) { if (above !== this.above) { this.above = above; this.dirty = true; } }
  // Choose what to draw for one camera. px(distance) = pixels per metre at that distance; mode 'shadow' keeps only shadow casters.
  fill({ planes = null, eye = null, px, min = 2, shadow = false, budget = 6, near = false }) {
    const t0 = performance.now(); this.pending = 0;
    let tris = 0, fine = 1.6e6, made = 0; // at most this many extra triangles for close-up petals
    for (const p of this.pools.values()) {
      const n = p.count, use = n && this.shown(p) && (!shadow || p.cast), cnt = [0, 0, 0, 0], out = [null, null, null, null];
      if (use) {
        const S = p.S, M = p.M, simple = p.tris < 90;
        for (let i = 0; i < n; i++) {
          const o = i * 4, x = S[o], y = S[o + 1], z = S[o + 2], r = S[o + 3];
          if (r <= 0) continue;
          if (planes) { let hit = true; for (let k = 0; k < 24; k += 4) if (planes[k] * x + planes[k + 1] * y + planes[k + 2] * z + planes[k + 3] < -r) { hit = false; break; } if (!hit) continue; }
          let size = 2 * r * px;
          if (eye) size /= Math.max(0.05, Math.hypot(x - eye.x, y - eye.y, z - eye.z) - r * 0.6);
          if (size < min) continue;
          let L = simple ? 0 : size < 44 ? 2 : size < 130 ? 1 : 0;
          if (L) {
            const have = LODS.get(p.geom), g = have && have[L - 1];
            if (g === false) L = L === 2 && have[0] ? 1 : 0;
            else if (!g) { if (performance.now() - t0 < budget) { if (!lodOf(p.geom, p.leafy, L - 1)) L = 0; } else { this.pending++; L = 0; } }
          }
          if (near && !L && size > 420 && p.mat === 'flower' && fine > 0) {
            if (!NEAR.has(p.geom) && made && performance.now() - t0 > 60) this.pending++; else { if (!NEAR.has(p.geom)) made++; const g = nearOf(p.geom); if (g !== p.geom) { L = 3; fine -= triCount(g); } }
          }
          if (!out[L]) { const m = this.mesh(p, L, L === 3 ? nearOf(p.geom) : L ? LODS.get(p.geom)[L - 1] : p.geom); out[L] = m.instanceMatrix.array; }
          const A = out[L], a = cnt[L]++ * 16, b = i * 16; for (let k = 0; k < 16; k++) A[a + k] = M[b + k];
        }
      }
      for (let L = 0; L < 4; L++) {
        const m = p.lods[L]; if (!m) continue;
        m.count = cnt[L]; m.visible = cnt[L] > 0;
        if (cnt[L]) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, cnt[L] * 16); m.instanceMatrix.needsUpdate = true; tris += cnt[L] * triCount(m.geometry); }
      }
    }
    this.tris = tris; this.filled?.();
  }
  // The piece under a ray, tested against its real shape.
  pick(ray) {
    const list = [], s = new THREE.Sphere(), hit = new THREE.Vector3(), m = new THREE.Mesh();
    for (const p of this.pools.values()) {
      if (!p.count || !this.shown(p) || p.mat === 'fog') continue;
      for (let i = 0; i < p.count; i++) { s.center.fromArray(p.S, i * 4); s.radius = p.S[i * 4 + 3]; if (s.radius > 0 && ray.ray.intersectSphere(s, hit)) list.push([s.containsPoint(ray.ray.origin) ? 0 : hit.distanceTo(ray.ray.origin), p, i]); }
    }
    list.sort((a, b) => a[0] - b[0]);
    let best = null;
    for (const [d, p, i] of list) {
      if (best && d > best.distance) break;
      m.geometry = p.geom; m.material = p.material; m.matrixWorld.fromArray(p.M, i * 16);
      const r = []; m.raycast(ray, r);
      for (const h of r) if (!best || h.distance < best.distance) best = { distance: h.distance, owner: p.owners[i].owner, point: h.point.clone() };
    }
    return best;
  }
  // Every glowing part (candle flames, bulbs, LED edges) as light sources for the floor-plan light map.
  emitters(out) {
    for (const p of this.pools.values()) {
      const E = p.mat.startsWith('neon:') ? [new THREE.Color(p.mat.split(':')[1]), 0.8] : EMIT[p.mat]; if (!E || !p.count || p.mat === 'planmark') continue;
      if (!p.pts) p.pts = sample(p.geom);
      const [c, k] = E, m = new THREE.Matrix4(), v = new THREE.Vector3(), col = [c.r, c.g, c.b], hang = !!p.over;
      for (let i = 0; i < p.count; i++) { if (p.S[i * 4 + 3] <= 0) continue; m.fromArray(p.M, i * 16); for (const [x, y, z, a] of p.pts) { v.set(x, y, z).applyMatrix4(m); const h = Math.max(0, v.y - 0.9); out.push({ x: v.x, z: v.z, c: col, k: k * a / (1 + h * h * 0.5), s: 0.3 + h * 0.8 + (hang ? 0.3 : 0) }); } }
    }
  }
  stats() { let n = 0, draws = 0; for (const p of this.pools.values()) if (p.count) { n += p.count; for (const m of p.lods) if (m && m.visible) draws++; } return { instances: n, draws, tris: this.tris }; }
}
