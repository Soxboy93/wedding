// Small geometry toolkit used by the furniture models.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

export function T(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz);
  g.applyMatrix4(_m.compose(_p, _q, _s));
  return g;
}
export const box = (w, h, d, r = 0) => (r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)) : new THREE.BoxGeometry(w, h, d));
// A box resting on y=0 at (x, z).
export const block = (w, h, d, x = 0, y = 0, z = 0, r = 0) => T(box(w, h, d, r), x, y + h / 2, z);
export const cyl = (rt, rb, h, seg = 24, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const post = (r, h, x = 0, y = 0, z = 0, seg = 10) => T(cyl(r, r, h, seg), x, y + h / 2, z);
export const sphere = (r, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);
export const torus = (R, r, rs = 8, ts = 32, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, rs, ts, arc);
// Lathe from [radius, height] pairs scaled by R and H.
export function lathe(profile, R = 1, H = 1, seg = 32) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r * R, 0.0001), y * H)), seg);
}
export function tube(points, r, seg = 24, rs = 8, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'centripetal');
  return new THREE.TubeGeometry(curve, seg, r, rs, closed);
}
// A straight rod between two points.
export function rod(a, b, r, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
  const g = cyl(r, r, len, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}
// Extrude a 2D shape (in x/z plan, y up) from y0 to y0+h.
export function prism(shape, h, y0 = 0, bevel = 0, curveSegments = 32) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + bevel, 0);
  return g;
}
// Extrude a 2D profile drawn in x/y (elevation), thickness along z, centred.
export function slab(shape, depth, bevel = 0, curveSegments = 24) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments });
  g.translate(0, 0, -depth / 2);
  return g;
}
export function ellipseShape(rx, rz, cx = 0, cz = 0) {
  const s = new THREE.Shape();
  s.absellipse(cx, cz, rx, rz, 0, Math.PI * 2, false);
  return s;
}
export function rrectShape(w, d, r = 0.03) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  r = Math.min(r, w / 2, d / 2);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
// Ring sector between radii rIn..rOut, angles a0..a1 (0 = +z, going round through +x).
export function arcShape(rIn, rOut, a0, a1, seg = 32) {
  const s = new THREE.Shape();
  const P = (r, a) => [Math.sin(a) * r, Math.cos(a) * r];
  // Shape coordinates are (x, y) and prism() maps shape y -> -z, so negate.
  const pts = [];
  for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; const [x, z] = P(rOut, a); pts.push(new THREE.Vector2(x, -z)); }
  for (let i = seg; i >= 0; i--) { const a = a0 + (a1 - a0) * i / seg; const [x, z] = P(rIn, a); pts.push(new THREE.Vector2(x, -z)); }
  s.setFromPoints(pts);
  return s;
}
export function outlineShape(points) { // points: [[x,z],...]
  return new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
}
// Radial fluting on a lathe/cylinder (grooves running vertically).
export function flute(g, n = 24, depth = 0.08) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const a = Math.atan2(z, x), k = 1 - depth * Math.pow(Math.abs(Math.sin(a * n / 2)), 0.6);
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return g;
}
export function flat(g) { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; }

// ---------------------------------------------------------------- upholstery
// Indexed mesh from flat position/uv arrays.
export function mesh(pos, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// A rod that tapers from radius ra at a to rb at b.
export function taper(a, b, ra, rb, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = cyl(rb, ra, A.distanceTo(B), seg);
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1)));
  return g;
}
// Even samples of a closed outline [[x, y], …].
export function resample(pts, n) {
  const L = [0]; for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const out = []; let k = 0;
  for (let i = 0; i < n; i++) { const s = (i / n) * L[pts.length]; while (L[k + 1] < s) k++; const t = (s - L[k]) / (L[k + 1] - L[k] || 1), a = pts[k], b = pts[(k + 1) % pts.length]; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  return out;
}
export const ovalPts = (rx, ry, cy = 0, n = 48) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
export function rrPts(w, h, r, cy = 0, top = r) { // rounded rectangle, bottom corners r, top corners `top`
  const out = [], q = (cx, y, rr, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI / 2; out.push([cx + Math.cos(a) * rr, cy + y + Math.sin(a) * rr]); } };
  r = Math.min(r, w / 2, h / 2); top = Math.min(top, w / 2, h - r);
  q(w / 2 - top, h / 2 - top, top, 0); q(-w / 2 + top, h / 2 - top, top, Math.PI / 2); q(-w / 2 + r, -h / 2 + r, r, Math.PI); q(w / 2 - r, -h / 2 + r, r, Math.PI * 1.5);
  return out;
}
// A stuffed cushion with the given star-shaped outline (drawn in x/y, thickness along z). `front` and `back` are how far
// each face swells; `bend` wraps it round a vertical axis of that radius, `tilt` leans it back.
export function cushion(pts, front, { back = front, n = 40, rings = 6, power = 3, bend = 0, tilt = 0, dimple = null } = {}) {
  const P = resample(pts, n), pos = [], uv = [], idx = [];
  let cx = 0, cy = 0; for (const q of P) { cx += q[0] / n; cy += q[1] / n; }
  const put = (x, y, z) => {
    if (dimple && z > 0) z -= dimple(x, y);
    if (bend) { const a = x / bend; x = Math.sin(a) * (bend - z); z = bend - Math.cos(a) * (bend - z); }
    pos.push(x, y, z); uv.push(x, y);
  };
  const prof = (t, T) => T * Math.pow(Math.max(0, 1 - Math.pow(t, power)), 1 / 2.2);
  const R = Array.from({ length: rings }, (_, i) => Math.sin(((i + 1) / rings) * Math.PI / 2)); // denser near the rim
  put(cx, cy, prof(0, front));
  for (const t of R) for (const q of P) put(cx + (q[0] - cx) * t, cy + (q[1] - cy) * t, prof(t, front));
  for (let k = rings - 2; k >= 0; k -= 2) for (const q of P) put(cx + (q[0] - cx) * R[k], cy + (q[1] - cy) * R[k], -prof(R[k], back));
  const last = pos.length / 3; put(cx, cy, -prof(0, back));
  const loops = (last - 1) / n;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + i, 1 + j); idx.push(last, last - n + j, last - n + i); }
  for (let r = 0; r < loops - 1; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = 1 + r * n + i, b = 1 + r * n + j, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
  const g = mesh(pos, uv, idx);
  if (tilt) g.rotateX(tilt);
  return g;
}
// The same outline as a tube: the wooden or metal rim round a cushion.
export function rim(pts, r, { n = 48, bend = 0, tilt = 0, rs = 6, open = false } = {}) {
  const P = open ? pts : resample(pts, n);
  const g = tube(P.map(([x, y]) => (bend ? [Math.sin(x / bend) * bend, y, bend - Math.cos(x / bend) * bend] : [x, y, 0])), r, n, rs, !open);
  if (tilt) g.rotateX(tilt);
  return g;
}
// Paths for `sweep`: t in 0..1 -> [x, z, outward x, outward z]
export const arcPath = (r, a0, a1, cx = 0, cz = 0) => Object.assign((t) => { const a = a0 + (a1 - a0) * t; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r, Math.sin(a), Math.cos(a)]; }, { len: Math.abs(a1 - a0) * r });
export const linePath = (x0, z0, x1, z1) => { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); return Object.assign((t) => [x0 + dx * t, z0 + dz * t, dz / L, -dx / L], { len: L }); };
export function ptsPath(points, closed = false) { // smooth path through [[x, z], …]; outward = right-hand side
  const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal'), v = new THREE.Vector3(), d = new THREE.Vector3();
  return Object.assign((t) => { c.getPointAt(Math.min(1, Math.max(0, t)), v); c.getTangentAt(Math.min(1, Math.max(0, t)), d); return [v.x, v.z, d.z, -d.x]; }, { len: c.getLength() });
}
// An upholstered band swept along a path: sofa seats and backs, tub chairs, round banquettes. y0/y1/th may vary along the
// path (functions of t). `seams` presses channels into it, `lean` tips it outwards with height, ends are rounded off.
export function sweep(path, { y0 = 0, y1 = 0.5, th = 0.15, n = 24, r = 0.06, closed = false, lean = 0, seams = 0, depth = 0.018, cs = 3, puff = 0 } = {}) {
  const f = (v) => (typeof v === 'function' ? v : () => v), Y0 = f(y0), Y1 = f(y1), TH = f(th), L = path.len || 1;
  const st = []; // stations: t and how far the section is drawn in
  if (seams) n = Math.max(n, seams * 6);
  const groove = (t) => (seams ? depth * Math.pow(1 - Math.abs(Math.sin(Math.PI * seams * t)), 3) : 0);
  if (closed) for (let i = 0; i < n; i++) st.push([i / n, groove(i / n)]);
  else {
    const e = Math.min(0.2, r / L);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI / 2; st.push([e * (1 - Math.cos(a)), r * (1 - Math.sin(a))]); } // a quarter-round at each end
    for (let i = 0; i <= n; i++) { const t = e + (1 - 2 * e) * (i / n); st.push([t, groove((t - e) / (1 - 2 * e))]); }
    for (let k = 3; k >= 0; k--) st.push([1 - st[k][0], st[k][1]]);
  }
  const pos = [], uv = [], idx = [], m = 4 * (cs + 1) + (puff ? 2 : 0);
  for (const [t, inset] of st) {
    const [x, z, nx, nz] = path(t), a = Y0(t), b = Y1(t), w = TH(t), hw = w / 2, hh = (b - a) / 2, rc = Math.min(r, hw * 0.98, hh * 0.98);
    const sec = [];
    for (let k = 0; k < 4; k++) { const su = k === 0 || k === 3 ? 1 : -1, sv = k < 2 ? 1 : -1; for (let i = 0; i <= cs; i++) { const g = (k + i / cs) * Math.PI / 2; sec.push([su * (hw - rc) + Math.cos(g) * rc, sv * (hh - rc) + Math.sin(g) * rc]); } if (puff && k === 0) sec.push([0, hh + puff]); if (puff && k === 1) sec.push([-hw - puff * 0.6, 0]); }
    let vv = 0, q0 = null;
    for (let [u, v] of sec) {
      if (inset) { u -= Math.sign(u) * Math.min(Math.abs(u), inset); v -= Math.sign(v) * Math.min(Math.abs(v), inset); }
      if (q0) vv += Math.hypot(u - q0[0], v - q0[1]); q0 = [u, v];
      const y = a + hh + v, o = u + lean * (y - a);
      pos.push(x + nx * o, y, z + nz * o); uv.push(t * L, vv);
    }
  }
  const S = st.length;
  for (let i = 0; i < (closed ? S : S - 1); i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = ((i + 1) % S) * m + j, d = ((i + 1) % S) * m + (j + 1) % m; idx.push(a, b, c, b, d, c); }
  if (!closed) for (const [k, fl] of [[0, 0], [S - 1, 1]]) {
    let cx = 0, cy = 0, cz = 0; for (let j = 0; j < m; j++) { cx += pos[(k * m + j) * 3] / m; cy += pos[(k * m + j) * 3 + 1] / m; cz += pos[(k * m + j) * 3 + 2] / m; }
    const ci = pos.length / 3; pos.push(cx, cy, cz); uv.push(0, 0);
    for (let j = 0; j < m; j++) { const a = k * m + j, b = k * m + (j + 1) % m; fl ? idx.push(ci, a, b) : idx.push(ci, b, a); }
  }
  // make sure it faces outwards whichever way the path runs
  const g = mesh(pos, uv, idx); g.computeBoundingSphere();
  let vol = 0; for (let i = 0; i < idx.length; i += 3) { const A = idx[i] * 3, B = idx[i + 1] * 3, C = idx[i + 2] * 3; vol += pos[A] * (pos[B + 1] * pos[C + 2] - pos[B + 2] * pos[C + 1]) - pos[A + 1] * (pos[B] * pos[C + 2] - pos[B + 2] * pos[C]) + pos[A + 2] * (pos[B] * pos[C + 1] - pos[B + 1] * pos[C]); }
  if (vol < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

// Collects geometry by material+colour and merges each set into one geometry.
// Fabric, cane and wood get their texture projected from the piece's real size, so the weave has the same scale everywhere.
const BOX_UV = { velvet: 3, dvelvet: 3, boucle: 4, leather: 3, linen: 2, weave: 6, cane: 9, wicker: 7, walnut: 0.9, oak: 0.9, whitewood: 0.9, greenwood: 0.9, burlap: 5, tiger: 2.4, kilim: 1.6, marble: 0.6, darkmarble: 0.6, travertine: 1, stone: 0.8, greystone: 0.8 };
export class Parts {
  constructor() { this.groups = new Map(); }
  add(geom, mat, color = null, vcolor = null) {
    if (Array.isArray(mat)) [mat, color] = mat;
    const key = mat + '|' + (color || '');
    if (!this.groups.has(key)) this.groups.set(key, { mat, color, list: [] });
    const g = norm(geom);
    if (mat === 'flower' || mat === 'foliage' || mat === 'people') {
      const c = new THREE.Color(vcolor || (mat === 'foliage' ? '#66774a' : '#ffffff')), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      if (geom.userData.shade) { const s = geom.userData.shade; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 3 + k] *= s[i * 3 + k]; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    if (BOX_UV[mat]) boxUv(g, BOX_UV[mat], ['walnut', 'oak', 'whitewood', 'greenwood'].includes(mat));
    this.groups.get(key).list.push(g);
    return this;
  }
  build() {
    const out = [];
    for (const { mat, color, list } of this.groups.values()) {
      const g = list.length === 1 ? list[0] : mergeGeometries(list, false);
      g.computeBoundingSphere(); g.computeBoundingBox();
      out.push({ geom: g, mat, color });
    }
    return out;
  }
}
// Project a texture from the side each corner faces. Wood runs its grain along the longest side of the part.
function boxUv(g, k, grain) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  let along = 0;
  if (grain) { g.computeBoundingBox(); const s = g.boundingBox.max.clone().sub(g.boundingBox.min); along = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2; }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v; if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; }
    if (grain) { const q = [x, y, z], o = [0, 1, 2].filter((t) => t !== along); u = q[along]; v = q[o[0]] + q[o[1]]; }
    uv[i * 2] = u * k; uv[i * 2 + 1] = v * k;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
// Every part keeps (or gets) an index: shared corners are then lit once instead of three times or more.
function norm(g) {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.index) { const n = g.attributes.position.count, a = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
  g.clearGroups();
  g.morphAttributes = {};
  return g;
}
