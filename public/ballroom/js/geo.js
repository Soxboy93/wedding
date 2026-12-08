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

// Collects geometry by material+colour and merges each set into one geometry.
export class Parts {
  constructor() { this.groups = new Map(); }
  add(geom, mat, color = null, vcolor = null) {
    if (Array.isArray(mat)) [mat, color] = mat;
    const key = mat + '|' + (color || '');
    if (!this.groups.has(key)) this.groups.set(key, { mat, color, list: [] });
    const g = norm(geom);
    if (mat === 'flower') {
      const c = new THREE.Color(vcolor || '#ffffff'), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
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
function norm(g) {
  if (g.index) g = g.toNonIndexed();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.clearGroups();
  g.morphAttributes = {};
  return g;
}
