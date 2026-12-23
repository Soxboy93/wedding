// Flowers, foliage and trees. Each bloom is one spiral-petalled surface, shaded darker in its folds by vertex colour.
import * as THREE from 'three';
import { T, cyl, sphere, lathe, tube, rod, mesh } from './geo.js';
import { FLOWER_SETS } from './textures.js';

const PI = Math.PI;
export function rng(seed) { let s = (seed * 9301 + 49297) % 233280 || 1; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

const cache = new Map();
// A bloom is rings of separate curved petals (or, for 'puff', a head of small florets). Radius 1, centred, opening upwards.
// ring: [petals, half-angle, inner radius, outer radius, base height, tip height, twist]
const RINGS = {
  rose: [[2, 1.75, 0.05, 0.15, -0.05, 0.5, 0], [3, 1.2, 0.09, 0.33, -0.1, 0.5, 0.6], [4, 0.98, 0.13, 0.5, -0.16, 0.46, 0.2], [5, 0.84, 0.17, 0.76, -0.24, 0.28, 0.75], [6, 0.72, 0.2, 1.0, -0.36, 0.0, 0.1]],
  peony: [[4, 0.9, 0.04, 0.2, -0.05, 0.5, 0], [6, 0.6, 0.08, 0.38, -0.1, 0.52, 0.4], [7, 0.55, 0.12, 0.6, -0.15, 0.44, 0.1], [8, 0.5, 0.16, 0.82, -0.22, 0.26, 0.5], [8, 0.52, 0.2, 1.02, -0.3, -0.02, 0.2]],
};
function bloom(kind, detail) {
  const k = kind + detail; if (cache.has(k)) return cache.get(k);
  const pos = [], idx = [], sh = [], R = rng(kind.length * 7 + detail);
  const put = (x, y, z, s) => { pos.push(x, y, z); sh.push(s, s, s * 0.985); return pos.length / 3 - 1; };
  if (kind === 'puff') {
    const n = [14, 24, 46][detail];
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 1.45, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, N = new THREE.Vector3(Math.sin(a) * q, y, Math.cos(a) * q), U = new THREE.Vector3(0, 1, 0.01).cross(N).normalize(), V = N.clone().cross(U), s = [0.44, 0.34, 0.25][detail], sp = R() * 1.6, d = 0.6 + 0.38 * R(), c = N.clone().multiplyScalar(0.84 * (0.96 + 0.08 * R()));
      c.y *= 0.72; const o = put(c.x, c.y, c.z, 0.5 * d + 0.2);
      for (let j = 0; j < 4; j++) { const t = sp + (j * PI) / 2, P = (w, r, l) => { const v = c.clone().addScaledVector(U, Math.sin(w) * r * s).addScaledVector(V, Math.cos(w) * r * s).addScaledVector(N, l * s); return put(v.x, v.y, v.z, 0.68 + 0.36 * d); }; const x = P(t - 0.5, 0.75, 0.22), m = P(t, 1, 0.1), z = P(t + 0.5, 0.75, 0.22); idx.push(o, m, x, o, z, m); }
    }
  } else {
    const rings = RINGS[kind].filter((_, i) => (detail === 2 ? true : detail === 1 ? i !== 1 : i === 0 || i === 2 || i === 4)), nv = detail === 2 ? 3 : 2, ruf = kind === 'peony' ? 0.05 : 0.018;
    rings.forEach(([n, da, r0, r1, y0, y1, tw], ri) => {
      const wide = detail === 2 ? 1 : detail === 1 ? 1.12 : 1.22;
      for (let i = 0; i < n; i++) {
        const a = tw + (i / n) * 2 * PI + (R() - 0.5) * 0.16, jr = 0.95 + R() * 0.1, st = pos.length / 3, open = ri / (rings.length - 1);
        for (let v = 0; v <= nv; v++) for (let u = -1; u <= 1; u++) {
          const t = v / nv, w = [0.62, 1, 0.8, 0.5][nv === 3 ? v : v === 0 ? 0 : v], th = a + u * da * wide * (nv === 3 ? w : [0.6, 1, 0.62][v]);
          const rad = (r0 + (r1 - r0) * Math.pow(t, 1.25)) * jr * (1 + (u ? -0.05 : 0.05) * t) + (t === 1 ? ruf * (R() - 0.3) : 0) + (u === 1 ? 0.025 : 0), y = y0 + (y1 - y0) * Math.sin(Math.min(1, t * 1.12) * PI / 2) - (u ? 0.07 * t * (0.4 + open) : 0) - (t === 1 ? 0.07 * open : 0) + (t === 1 ? ruf * (R() - 0.5) : 0);
          put(Math.sin(th) * rad, y, Math.cos(th) * rad, 0.42 + 0.16 * open + (0.62 - 0.16 * open) * Math.pow(t, 0.75));
        }
        for (let v = 0; v < nv; v++) for (let u = 0; u < 2; u++) { const o = st + v * 3 + u; idx.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); }
      }
    });
  }
  const g = mesh(pos, null, idx); g.userData.shade = new Float32Array(sh); cache.set(k, g);
  return g;
}
export function rose(r, kind = 'rose', detail = r < 0.036 ? 0 : r < 0.062 ? 1 : 2) { const b = bloom(kind, detail), g = b.clone(); g.userData = { shade: b.userData.shade }; g.scale(r, r, r); return g; }

// A pointed, slightly folded leaf of length L.
export function leaf(L, w = L * 0.36, bend = 0.25) {
  return mesh([0, 0, 0, -w / 2, -0.02 * L, L * 0.45, 0, 0.03 * L, L * 0.45, w / 2, -0.02 * L, L * 0.45, 0, -bend * L * 0.4, L], null, [0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]);
}
const GREENS = ['#4f6b3a', '#5f7d45', '#43592f', '#6e8a55', '#557048'];
const EUC = ['#7f9a86', '#93ab98', '#6b8674', '#87a08f'];
const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), FW = new THREE.Vector3(0, 0, 1);
function aim(g, from, dx, dy, dz, x, y, z, spin = 0) { if (spin) g.rotateY(spin); g.applyQuaternion(Q.setFromUnitVectors(from, new THREE.Vector3(dx, dy, dz).normalize())); g.translate(x, y, z); return g; }

export function bouquet(p, set, n, rx, ry, rz, cx, cy, cz, seed, leaves = true, hemisphere = true, size = 0) {
  const cols = FLOWER_SETS[set] || FLOWER_SETS.white, R = rng(seed);
  p.add(T(sphere(1, 12, 8), cx, cy + (hemisphere ? ry * 0.12 : 0), cz, 0, 0, 0, rx * 0.6, ry * 0.58, rz * 0.6), 'foliage', null, '#36472c'); // greenery behind the heads, so no gap shows through
  // enough heads to cover the shape: more of them, and slightly larger ones when it is big
  if (Math.min(rx, rz) > 0.1) { const s0 = (size || 0.052) * 1.12, area = (4 / 3) * (rx * ry + ry * rz + rx * rz) * (hemisphere ? 0.55 : 1) * 0.95 / (s0 * s0), m = Math.min(n * 2.2, Math.max(n, area)); size = (size || 0.052) * Math.min(1.35, Math.max(1, Math.sqrt(area / m))); n = Math.round(m); }
  // an inner layer of round heads closes the gaps between the outer blooms
  if (Math.min(rx, rz) > 0.18 && ry > 0.12) {
    const r0 = Math.min(rx, ry, rz) * 0.36, m = Math.round(Math.min(48, 3.4 * (rx * ry + ry * rz + rx * rz) / 3 / (r0 * r0) * (hemisphere ? 0.6 : 1) * 1.5));
    for (let i = 0; i < m; i++) { const y = hemisphere ? 1 - (i + 0.5) / m : 1 - 2 * (i + 0.5) / m, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + 1.1, x = Math.sin(a) * q, z = Math.cos(a) * q; p.add(aim(rose(r0, 'puff', 1), UP, x * ry + 1e-4, y * rx, z * ry, cx + x * rx * 0.68, cy + y * ry * 0.68, cz + z * rz * 0.68, i), 'flower', null, cols[i % cols.length]); }
  }
  for (let i = 0; i < n; i++) {
    // spread the heads evenly over the dome, then jitter them
    const u = (i + 0.5) / n, a = i * 2.39996 + R() * 0.5, y = hemisphere ? 1 - u * 1.02 : 1 - 2 * u, q = Math.sqrt(Math.max(0, 1 - y * y));
    const x = Math.sin(a) * q, z = Math.cos(a) * q, k = 0.86 + 0.18 * R();
    const px = cx + x * rx * k, py = cy + Math.max(hemisphere ? 0 : -1, y) * ry * k, pz = cz + z * rz * k, dx = x * ry + 1e-4, dy = y * rx + 0.35 * rx, dz = z * ry;
    const t = R(), kind = t < 0.6 ? 'rose' : t < 0.8 ? 'peony' : 'puff', s = (size || 0.052) * (0.82 + R() * 0.6) * (kind === 'puff' ? 1.15 : 1);
    const g = rose(s, kind, n > 40 && s < 0.08 ? 1 : undefined);
    p.add(aim(g, UP, dx, dy, dz, px, py, pz, R() * 6.3), 'flower', null, cols[Math.floor(R() * cols.length)]);
    if (leaves && i % 2 === 0) for (let j = 0; j < 2; j++) { const b = a + (j - 0.5) * 1.3 + R(), L = 0.07 + R() * 0.06; p.add(aim(leaf(L), FW, Math.sin(b) * 0.9, 0.1 + 0.6 * (R() - 0.5), Math.cos(b) * 0.9, px + Math.sin(b) * s * 0.5, py - s * 0.45, pz + Math.cos(b) * s * 0.5), 'foliage', null, (i % 3 ? GREENS : EUC)[Math.floor(R() * 4)]); }
  }
}
// A flat wall of real blooms, packed so close that only a little green shows between them.
export function flowerPanel(p, set, w, h, y0, z, seed = 31) {
  const cols = FLOWER_SETS[set] || FLOWER_SETS.white, R = rng(seed), s0 = Math.min(0.1, Math.max(0.07, 0.05 + 0.0021 * w * h)), step = s0 * 1.62, nx = Math.max(2, Math.round(w / step)), ny = Math.max(2, Math.round(h / (step * 0.87)));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = ((i + 0.5 + (j % 2 ? 0.25 : -0.25) + (R() - 0.5) * 0.35) / nx - 0.5) * w, y = y0 + ((j + 0.5 + (R() - 0.5) * 0.35) / ny) * h, t = R(), kind = t < 0.55 ? 'rose' : t < 0.78 ? 'peony' : 'puff', s = s0 * (0.82 + R() * 0.5);
    p.add(aim(rose(s, kind, 1), UP, (R() - 0.5) * 0.7, (R() - 0.35) * 0.7, 1, x, y, z + R() * 0.05, R() * 6.3), 'flower', null, cols[Math.floor(R() * cols.length)]);
    if ((i + j) % 3 === 0) { const b = R() * 6.3; p.add(aim(leaf(0.09 + R() * 0.05), FW, Math.cos(b), Math.sin(b), 0.75, x + Math.cos(b) * s * 0.7, y + Math.sin(b) * s * 0.7, z + 0.05), 'foliage', null, (i % 2 ? GREENS : EUC)[Math.floor(R() * 4)]); }
  }
}
// A trailing stem of paired leaves through the given points.
export function trail(p, pts, { every = 0.055, L = 0.07, euc = true, seed = 1, stem = 0.004 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v))), len = c.getLength(), n = Math.max(3, Math.round(len / every)), R = rng(seed), P = new THREE.Vector3(), D = new THREE.Vector3();
  p.add(tube(pts, stem, Math.max(6, Math.round(n / 2)), 4), 'foliage', null, '#5b6b45');
  for (let i = 1; i <= n; i++) { c.getPointAt(i / n, P); c.getTangentAt(i / n, D); for (const s of [-1, 1]) { const a = i * 1.9 + (s > 0 ? PI : 0); p.add(aim(leaf(L * (0.7 + R() * 0.6), L * (euc ? 0.6 : 0.34)), FW, D.x + Math.cos(a) * 1.1, D.y + 0.2, D.z + Math.sin(a) * 1.1, P.x, P.y, P.z), 'foliage', null, (euc ? EUC : GREENS)[Math.floor(R() * 4)]); } }
}
// An olive tree with real leaves: trunk, branches and twigs carrying a few thousand narrow leaves.
export function oliveTree(p, { x = 0, z = 0, y0 = 0.45, h = 2.5, spread = 0.7, seed = 12, trunk = 0.05, leaves = 1300 } = {}) {
  const R = rng(seed), th = h * 0.52, top = [x + 0.04, y0 + th, z + 0.02];
  p.add(tube([[x, y0, z], [x + 0.06, y0 + th * 0.35, z + 0.02], [x - 0.04, y0 + th * 0.7, z - 0.02], top], trunk, 18, 9), 'bark');
  p.add(tube([[x + 0.02, y0, z + 0.02], [x - 0.05, y0 + th * 0.4, z + 0.03], [x + 0.05, y0 + th * 0.8, z], [x + 0.16, y0 + th * 1.15, z + 0.05]], trunk * 0.62, 16, 8), 'bark');
  const twigs = [], N = 9;
  for (let i = 0; i < N; i++) { const a = (i / N) * 2 * PI + R() * 0.5, q = spread * (0.55 + 0.4 * R()), e = [x + Math.sin(a) * q, y0 + h * (0.72 + 0.24 * R()), z + Math.cos(a) * q], m = [x + Math.sin(a) * q * 0.45, y0 + th * (1.12 + 0.15 * R()), z + Math.cos(a) * q * 0.45]; p.add(tube([top, m, e], trunk * 0.3, 10, 6), 'bark'); twigs.push(e, m, [(e[0] + m[0]) / 2, (e[1] + m[1]) / 2 + 0.08, (e[2] + m[2]) / 2]); }
  twigs.push([x, y0 + h * 0.95, z], [x + 0.1, y0 + h * 0.85, z - 0.1]);
  const cols = ['#76825c', '#8a9672', '#5f6d47', '#a2ac92', '#6b7850'], per = Math.round(leaves / twigs.length), rr = spread * 0.46;
  for (const t of twigs) for (let i = 0; i < per; i++) {
    const a = R() * 2 * PI, b = Math.acos(2 * R() - 1), k = rr * Math.pow(R(), 0.42), dx = Math.sin(b) * Math.sin(a), dy = Math.cos(b) * 0.72, dz = Math.sin(b) * Math.cos(a), L = 0.06 + R() * 0.04, w = L * 0.17;
    const g = mesh([0, 0, 0, -w, 0.004, L * 0.5, w, 0.004, L * 0.5, 0, -0.1 * L, L], null, [0, 2, 1, 1, 2, 3]);
    p.add(aim(g, FW, dx + (R() - 0.5) * 1.1, dy + (R() - 0.4) * 1.1, dz + (R() - 0.5) * 1.1, t[0] + dx * k, t[1] + dy * k, t[2] + dz * k), 'foliage', null, cols[(R() * 5) | 0]);
  }
}
export function pot(p, r, h, M, soil = true) { p.add(lathe([[0, 0], [0.7, 0], [0.78, 0.04], [0.96, 0.84], [1.05, 0.86], [1.05, 1], [0.95, 1], [0.92, 0.9], [0, 0.88]], r, h, 40), M); if (soil) p.add(T(cyl(r * 0.92, r * 0.92, 0.01, 28), 0, h * 0.9, 0), ['matte', '#33271d']); }
// a pillar candle in a clear hurricane
export function hurricane(p, x, y, z, h, r = 0.05) { p.add(T(lathe([[1, 0], [1, 1]], r, h, 28, 1), x, y, z), ['glass', null]); p.add(T(cyl(r, r, 0.006, 24), x, y + 0.003, z), ['glass', null]); p.add(T(lathe([[0, 0], [1, 0], [1, 0.97], [0.85, 1], [0.6, 0.97], [0, 0.95]], r * 0.62, h * 0.55, 18), x, y + 0.006, z), 'wax'); p.add(T(sphere(0.009, 8, 8), x, y + h * 0.55 + 0.02, z, 0, 0, 0, 1, 2.1, 1), 'flame'); }
