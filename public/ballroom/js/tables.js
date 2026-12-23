// Table bases, tops and shapes beyond the simple ones in models.js, plus bars, show plates and glassware.
import * as THREE from 'three';
import { T, box, block, cyl, post, sphere, torus, lathe, tube, rod, prism, slab, ellipseShape, rrectShape, arcShape, outlineShape, flute, flat, taper, cushion, rim, sweep, arcPath, linePath, ptsPath, ovalPts, rrPts, resample , mesh } from './geo.js';
import { finish, fabric } from './materials.js';
import { byId, COLORS } from './catalog.js';

const PI = Math.PI, V2 = (a, b) => new THREE.Vector2(a, b);
export const ring = (ro, ri, h, y, zc = 0) => { const s = new THREE.Shape(); s.absellipse(0, 0, ro, ro, 0, 2 * PI, false); const q = new THREE.Path(); q.absellipse(0, 0, ri, ri, 0, 2 * PI, true); s.holes.push(q); return prism(s, h, y, 0.004, 64).translate(0, 0, zc); };
const oval = (w, d, seg = 72) => { const g = cyl(0.5, 0.5, 1, seg); g.scale(w, 1, d); return g; };
// a fluted upright wall round an ellipse or stadium
export function fluted(w, d, h, y = 0, pitch = 0.055, amp = 0.012, square = false) {
  const P = square ? rrPts(w, d, Math.min(w, d) / 2 - 0.001) : ovalPts(w / 2, d / 2, 0, 160);
  let L = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; L += Math.hypot(a[0] - b[0], a[1] - b[1]); }
  const N = Math.max(12, Math.round(L / pitch)), n = N * 5, Q = resample(P, n), pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const [x, z] = Q[i % n], [ax, az] = Q[(i + n - 1) % n], [bx, bz] = Q[(i + 1) % n], tl = Math.hypot(bx - ax, bz - az) || 1, nx = (bz - az) / tl, nz = -(bx - ax) / tl, k = amp * (Math.abs(Math.sin((i / 5) * PI)) - 0.5) * 2; for (const yy of [y, y + h]) { pos.push(x + nx * k, yy, z + nz * k); uv.push((i / n) * L, yy); } }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const p = g.attributes.position, m = g.attributes.normal; if (p.getX(0) * m.getX(0) + p.getZ(0) * m.getZ(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

export function shapeOf(shape, w, d) { // extra plan shapes
  switch (shape) {
    case 'stadium': return new THREE.Shape(rrPts(w, d, d / 2 - 0.001).map(([x, y]) => V2(x, y)));
    case 'arc': { const s = new THREE.Shape(), { r, a, dd } = arcOf(w, d), n = 40; for (let i = 0; i <= n; i++) { const t = -a / 2 + (a * i) / n; const q = [Math.sin(t) * (r + dd / 2), Math.cos(t) * (r + dd / 2) - r]; i ? s.lineTo(...q) : s.moveTo(...q); } for (let i = n; i >= 0; i--) { const t = -a / 2 + (a * i) / n; s.lineTo(Math.sin(t) * (r - dd / 2), Math.cos(t) * (r - dd / 2) - r); } s.closePath(); return s; }
    case 'vee': { const t = 1.0, k = w / 2; const s = new THREE.Shape(); s.moveTo(-k, -k); s.lineTo(-k + t, -k); s.lineTo(-k + t, k - t); s.lineTo(k, k - t); s.lineTo(k, k); s.lineTo(-k, k); s.closePath(); return s; }
    case 'cloud': return outlineShape(resample(ovalPts(w / 2, d / 2, 0, 200), 200).map(([x, y], i) => { const k = 1 + 0.09 * Math.cos((i / 200) * 2 * PI * 5); return [x * k * 0.93, y * k * 0.93]; }));
    case 'beans': return outlineShape(new THREE.CatmullRomCurve3([[-0.5, 0.05], [-0.3, 0.42], [0.02, 0.32], [0.3, 0.44], [0.5, 0.08], [0.32, -0.36], [0, -0.2], [-0.32, -0.38]].map(([x, z]) => new THREE.Vector3(x * w, 0, z * d)), true).getPoints(72).map((p) => [p.x, p.z]));
    case 'pebble': return outlineShape(new THREE.CatmullRomCurve3([[-0.5, 0.0], [-0.32, 0.4], [0.1, 0.5], [0.45, 0.25], [0.48, -0.2], [0.1, -0.5], [-0.35, -0.38]].map(([x, z]) => new THREE.Vector3(x * w, 0, z * d)), true).getPoints(72).map((p) => [p.x, p.z]));
    case 'trunk': { const P = []; for (let i = 0; i < 90; i++) { const a = (i / 90) * 2 * PI, k = 1 + 0.045 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7) + 0.015 * Math.sin(a * 17); if (w > d * 1.5) { const [x, y] = resample(rrPts(w, d, 0.06), 90)[i]; P.push([x * (1 + 0.012 * Math.sin(i * 1.3)), y * (1 + 0.07 * Math.sin(i * 0.9) + 0.03 * Math.sin(i * 2.7))]); } else P.push([Math.cos(a) * k * w / 2, Math.sin(a) * k * d / 2]); } return outlineShape(P); }
  }
  return null;
}
export const arcOf = (w, d) => { const dd = Math.min(d, 1.0), r = w * 0.95; return { dd, r, a: 2 * Math.asin(w / 2 / (r + dd / 2)) }; };

// Stacked faceted diamonds (the "zigzag" mirror-steel pillars).
function facetPillar(r, H, n) {
  const ks = []; for (let i = 0; i <= n * 2; i++) ks.push([i % 2 ? 1 : 0.62, (i / (n * 2)) * H]);
  const pos = [], idx = [], V = (i, j) => { const a = ((j + (i % 2 ? 0.5 : 0)) / 4) * 2 * PI + PI / 4; return [Math.sin(a) * r * ks[i][0] * 1.15, ks[i][1], Math.cos(a) * r * ks[i][0] * 1.15]; };
  for (let i = 0; i < ks.length; i++) for (let j = 0; j < 4; j++) pos.push(...V(i, j));
  for (let i = 0; i < ks.length - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4), c = a + 4, d = b + 4; if (i % 2 === 0) idx.push(a, b, c, b, d, c); else idx.push(a, b, d, a, d, c); }
  return flat(mesh(pos, null, idx));
}
// Returns true when it drew the base.
export function tableBase(p, base, { o, w, d, h: H, peds, F, R, round }) {
  const wood = ['walnut', 'oak', 'whitewood', 'greenwood', 'rattan'].includes(o.finish), low = H < 0.62, high = H > 0.9;
  const small = Math.min(w, d);
  const box4 = (W, D, k = 0) => [[-W / 2 + k, -D / 2 + k], [W / 2 - k, -D / 2 + k], [W / 2 - k, D / 2 - k], [-W / 2 + k, D / 2 - k]];
  const many = o.shape === 'arc' || o.shape === 'vee' || w >= 1.95 || (o.shape === 'rect' && w >= 1.75 && w > d * 1.35), spots = many && !round ? peds : [[0, 0]];
  // turn a base piece to follow an arc-shaped top
  const turn = (x) => (o.shape === 'arc' ? -Math.atan2(x, w * 0.95) : 0);
  switch (base) {
    case 'bamboo': for (const [x, z] of peds) { const r = high ? 0.24 : R * 1.05; p.add(T(lathe([[0.96, 0], [1, 0.02], [0.93, 0.25], [0.9, 0.5], [0.93, 0.75], [1, 0.98], [0.96, 1]], r, H, 48), x, 0, z), o.finish === 'black' ? ['weave', '#1c1916'] : o.finish === 'whitewood' ? ['weave', '#e9e4da'] : o.finish === 'walnut' ? ['weave', '#5a3b22'] : ['wicker', null]); for (const y of [0.012, H * 0.33, H * 0.66, H - 0.014]) p.add(T(torus(r * (y > H * 0.2 && y < H * 0.8 ? 0.93 : 1), 0.011, 6, 48), x, y, z, PI / 2), F); } return true;
    case 'ovalfluted': { const two = w > 3 || (high && w > 1.5), W = o.bw || (two ? Math.min(0.9, w * 0.22) : w * 0.5), D = Math.min(d * 0.5, W * 0.8); for (const x of two ? [-w * 0.29, w * 0.29] : [0]) { p.add(T(fluted(W, two ? D : d * 0.48, H - 0.02, 0.02), x, 0, 0), F); p.add(T(cyl(0.5, 0.5, 1, 48), x, 0.01, 0, 0, 0, 0, W * 0.95, 0.02, (two ? D : d * 0.48) * 0.95), F); } return true; }
    case 'cylfluted': for (const [x, z] of spots) { const r = o.br ? small * o.br : w > 1.3 ? (spots.length > 1 ? Math.min(0.29, d * 0.24) : 0.42) : small * 0.29; p.add(T(fluted(2 * r, 2 * r, H - 0.03, 0.03, high ? 0.04 : 0.05), x, 0, z), F); p.add(T(cyl(r * 0.93, r * 0.93, 0.03, 48), x, 0.015, z), finish('black')); } return true;
    case 'cyl': for (const [x, z] of spots) { const r = o.br ? small * o.br : w > 1.3 ? (spots.length > 1 ? Math.min(0.29, d * 0.26) : 0.42) : small * 0.3; p.add(T(lathe([[0, 0], [0.98, 0], [1, 0.02], [1, 0.98], [0.98, 1], [0, 1]], r, H, 64), x, 0, z), F); } return true;
    case 'cbase': for (const s of w > 1.9 ? [-1, 1] : [1]) { const x = w > 1.9 ? s * w * 0.27 : 0, W = Math.min(0.55, d * 0.5); for (const q of [-1, 1]) p.add(T(sweep(ptsPath([[0.24, -0.02], [0.02, 0], [-0.17, 0.12], [-0.24, H / 2], [-0.17, H - 0.12], [0.02, H], [0.24, H + 0.02]]), { y0: -0.13, y1: 0.13, th: 0.05, r: 0.012, n: 40, cs: 1 }), 0, 0, 0, -PI / 2).applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 0)).rotateY(q > 0 ? 0 : PI).translate(x + q * W * 0.18, 0, 0), F); p.add(T(box(W, 0.02, 0.3, 0.004), x, 0.01, 0), F); } return true;
    case 'boxbase': for (const [x, z] of spots) { // solid wooden or mirrored boxes under the top
      if (round) { const r = o.bw ? w * o.bw / 2 : Math.min(0.42, small * 0.3); p.add(T(cyl(r, r, H, 64), x, H / 2, z), F); continue; }
      const n = spots.length, W = n > 1 ? Math.min(0.5, w * 0.2) : w * (o.bw || 0.42), D = o.shape === 'square' ? d * 0.42 : o.shape === 'vee' ? 0.5 : Math.min(d, 1.2) * (high ? 0.7 : 0.55);
      p.add(T(block(W, H, D, 0, 0, 0, 0.006), x, 0, z, 0, turn(x)), F); } return true;
    case 'full': case 'crushed': { // closed body the size of the top, with a frame of crushed mirror
      const k = 0.06, M = base === 'crushed' ? ['crystal', null] : F, W = w - k, D = d - k;
      if (o.shape === 'half') { p.add(T(new THREE.CylinderGeometry(w / 2 - 0.03, w / 2 - 0.03, H, 64, 1, false, -PI / 2, PI), 0, H / 2, 0.02), F); p.add(block(w - 0.06, H, 0.02, 0, 0, 0.02), F); return true; }
      if (round) { p.add(T(cyl(W / 2, W / 2, H, 64), 0, H / 2, 0), F); if (base === 'crushed') for (const y of [0.03, H - 0.03]) p.add(T(torus(W / 2, 0.02, 6, 72), 0, y, 0, PI / 2), M); }
      else { p.add(block(W, H, D, 0, 0, 0, 0.004), F); if (base === 'crushed') { for (const y of [0.0, H - 0.05]) { for (const s of [-1, 1]) { p.add(block(W + 0.02, 0.05, 0.02, 0, y, s * D / 2, 0.003), M); p.add(block(0.02, 0.05, D + 0.02, s * W / 2, y, 0, 0.003), M); } } for (const [x, z] of box4(W, D)) p.add(block(0.05, H, 0.05, x, 0, z, 0.003), M); } }
      return true; }
    case 'legbox': { // slim steel frame with square legs
      const M = F, t = low ? 0.03 : 0.04, W = w - 0.02, D = d - 0.02; if (round) { for (let i = 0; i < 6; i++) { const a = (i + 0.5) * PI / 3, r = w / 2 - 0.12; p.add(block(t, H, t, Math.sin(a) * r, 0, Math.cos(a) * r, 0.003), M); } p.add(ring(w / 2 - 0.03, w / 2 - 0.09, 0.05, H - 0.05), M); } else { for (const [x, z] of box4(W, D, t / 2)) p.add(block(t, H, t, x, 0, z, 0.003), M); for (const y of o.open ? [H - t] : [0, H - t]) { for (const s of [-1, 1]) { p.add(block(W, t, t, 0, y, s * (D - t) / 2, 0.003), M); p.add(block(t, t, D, s * (W - t) / 2, y, 0, 0.003), M); } } } return true; }
    case 'ovallegs': { const N = 4, P = ovalPts(w / 2 - 0.1, d / 2 - 0.1, 0, 60); for (const s of [-1, 1]) for (const q of [-1, 1]) for (const x of w > 3 ? [0.18, 0.42] : [0.3]) p.add(block(0.05, H, 0.05, s * x * w, 0, q * d * (x > 0.4 ? 0.2 : w > 3 ? 0.38 : 0.33), 0.003), F); p.add(sweep(ptsPath(P.map(([x, y]) => [x, y]), true), { y0: H - 0.06, y1: H, th: 0.04, r: 0.004, closed: true, n: 80, cs: 1 }), F); void N; return true; }
    case 'love': { const W = w * 0.86, L = [[-0.38, 'L'], [-0.13, 'O'], [0.13, 'V'], [0.38, 'E']], hh = H - 0.02, k = W * 0.2, t = k * 0.26, D = Math.min(0.42, d * 0.45); for (const [u, c] of L) { const x = u * W; if (c === 'L') { p.add(block(t, hh, D, x - k / 2 + t / 2, 0, 0, 0.004), F); p.add(block(k, t, D, x, 0, 0, 0.004), F); } if (c === 'E') { p.add(block(t, hh, D, x - k / 2 + t / 2, 0, 0, 0.004), F); for (const y of [0, hh / 2 - t / 2, hh - t]) p.add(block(k, t, D, x, y, 0, 0.004), F); } if (c === 'O') { const s = ellipseShape(k * 0.62, hh / 2); s.holes.push(ellipseShape(k * 0.62 - t, hh / 2 - t)); p.add(T(slab(s, D, 0.004), x, hh / 2, 0), F); } if (c === 'V') { const s = new THREE.Shape(); s.moveTo(-k * 0.62, hh); s.lineTo(-k * 0.62 + t * 1.1, hh); s.lineTo(0, t * 1.4); s.lineTo(k * 0.62 - t * 1.1, hh); s.lineTo(k * 0.62, hh); s.lineTo(t * 0.55, 0); s.lineTo(-t * 0.55, 0); s.closePath(); p.add(T(slab(s, D, 0.004), x, 0, 0), F); } } return true; }
    case 'diamond': for (const [x, z] of peds) { const r = high ? 0.2 : R, N = 8, m = 0.45 * H; for (let i = 0; i < N; i++) { const a = (i / N) * 2 * PI, b = a + PI / N, P = (q, k, y) => [x + Math.sin(q) * k, y, z + Math.cos(q) * k]; for (const [u, v] of [[P(a, r * 0.55, 0), P(b, r, m)], [P(a + 2 * PI / N, r * 0.55, 0), P(b, r, m)], [P(b, r, m), P(a, r * 0.8, H)], [P(b, r, m), P(a + 2 * PI / N, r * 0.8, H)], [P(a, r * 0.55, 0), P(a + 2 * PI / N, r * 0.55, 0)], [P(a, r * 0.8, H), P(a + 2 * PI / N, r * 0.8, H)], [P(b, r, m), P(b + 2 * PI / N, r, m)]]) p.add(rod(u, v, 0.008, 6), F); } } return true;
    case 'zigzag': for (const [x, z] of w > 1.3 && !round && o.shape !== 'square' ? peds : [[0, 0]]) p.add(T(facetPillar(w > 1.3 ? 0.3 : small * 0.34, H, high ? 3 : 2), x, 0, z), F); return true;
    case 'scale': { const W = round && w === d ? R * 2 : w * 0.46, D = round && w === d ? R * 2 : d * 0.45; p.add(T(oval(W, D), 0, H / 2, 0, 0, 0, 0, 0.96, H, 0.96), F); const rows = 7, P = ovalPts(W / 2, D / 2, 0, 80), per = 24, q = resample(P, per * 2); const disc = new THREE.CircleGeometry(H / rows * 0.78, 14); for (let j = 0; j < rows; j++) for (let i = 0; i < per; i++) { const [x, z] = q[i * 2 + (j % 2)], a = Math.atan2(x / (W * W), z / (D * D)); p.add(T(disc.clone(), x, (j + 0.5) * (H / rows), z, 0, a).translate(Math.sin(a) * 0.004, 0, Math.cos(a) * 0.004).applyMatrix4(new THREE.Matrix4()), F); } return true; }
    case 'plexi': for (const [x, z] of peds) { p.add(T(cyl(R * 0.98, R * 0.98, H, 48, true), x, H / 2, z), ['acrylic', null]); for (const y of [0.01, H - 0.01]) p.add(T(cyl(R, R, 0.015, 48), x, y, z), ['acrylic', null]); } return true;
    case 'slats': { // a drum (or box) of upright wooden slats
      const box = !round, W = box ? (w > 1.3 ? w * 0.5 : w * 0.62) : 0, D = box ? d * 0.55 : 0, r = w > 1.3 ? 0.44 : small * 0.34, P = box ? rrPts(W, D, 0.02) : ovalPts(r, r, 0, 60), len = box ? 2 * (W + D) : 2 * PI * r, n = Math.round(len / 0.062), q = resample(P, n), t = high || !box ? 0.024 : 0.034;
      for (let i = 0; i < n; i++) { const [x, z] = q[i]; const a = box ? (Math.abs(Math.abs(z) - D / 2) < 0.02 ? 0 : PI / 2) : Math.atan2(x, z); p.add(T(block(t, H, 0.03, 0, 0, 0, 0.003), x, 0, z, 0, a), F); }
      if (box) p.add(block(W - 0.06, H - 0.01, D - 0.06, 0, 0, 0), ['matte', '#2a1b12']); else for (const y of [0.05, H - 0.05]) p.add(T(torus(r - 0.02, 0.012, 6, 48), 0, y, 0, PI / 2), F);
      return true; }
    case 'pallet': { const W = round ? R * 1.6 : w * 0.96, D = round ? R * 1.6 : d * 0.9, n = Math.max(3, Math.round(H / 0.16)); for (let i = 0; i < n; i++) { const y = (i * H) / n; for (const s of [-1, 1]) { p.add(block(W, (H / n) * 0.68, 0.022, 0, y + 0.01, s * D / 2, 0.003), F); p.add(block(0.022, (H / n) * 0.68, D, s * W / 2, y + 0.01, 0, 0.003), F); } } for (const [x, z] of box4(W, D, 0.05)) p.add(block(0.08, H, 0.08, x, 0, z, 0.004), F); p.add(block(W - 0.06, H - 0.02, D - 0.06, 0, 0, 0), ['matte', '#1a130d']); return true; }
    case 'pyramid': { const g = new THREE.CylinderGeometry(0.36, 0.7071, 1, 4, 1); g.rotateY(PI / 4); const f = o.up ? 1 : -1; if (f < 0) g.rotateX(PI); p.add(flat(T(g, 0, H / 2, 0, 0, 0, 0, w * 0.86, H, d * 0.86)), F); if (o.metal) { const X = w / 2 - 0.03, Z = d / 2 - 0.03, k = finish('black'); for (const [x, z] of box4(w - 0.06, d - 0.06)) p.add(rod([x, 0, z], [x, H, z], 0.01, 6), k); for (const a of [-1, 1]) { p.add(rod([-X, 0.012, a * Z], [X, 0.012, a * Z], 0.01, 6), k); p.add(rod([a * X, 0.012, -Z], [a * X, 0.012, Z], 0.01, 6), k); } } return true; }
    case 'pyrframe': { const a = 0.24 * w, b = 0.46 * w, q = 0.24 * d, e = 0.46 * d; const Lo = [[-b, -e], [b, -e], [b, e], [-b, e]], Hi = [[-a, -q], [a, -q], [a, q], [-a, q]]; for (let i = 0; i < 4; i++) { p.add(rod([Lo[i][0], 0, Lo[i][1]], [Hi[i][0], H, Hi[i][1]], 0.013, 6), F); const j = (i + 1) % 4; p.add(rod([Lo[i][0], 0.012, Lo[i][1]], [Lo[j][0], 0.012, Lo[j][1]], 0.012, 6), F); p.add(rod([Hi[i][0], H - 0.012, Hi[i][1]], [Hi[j][0], H - 0.012, Hi[j][1]], 0.012, 6), F); } return true; }
    case 'tulip': for (const [x, z] of peds.length > 1 && w < 1.3 ? [[0, 0]] : peds) p.add(T(lathe([[0, 0], [1, 0], [1, 0.012], [0.8, 0.03], [0.32, 0.07], [0.14, 0.2], [0.11, 0.5], [0.13, 0.8], [0.3, 0.95], [0.5, 1], [0, 1]], Math.min(w, d) * (high ? 0.3 : 0.34), H, 40), x, 0, z), F); return true;
    case 'martini': p.add(T(lathe([[0, 0], [0.72, 0], [0.72, 0.03], [0.5, 0.1], [0.3, 0.3], [0.26, 0.5], [0.34, 0.7], [0.72, 0.92], [1, 1], [0, 1]], w * 0.5 * 0.96, H, 48), 0, 0, 0), F); return true;
    case 'dome': p.add(T(lathe([[0, 0], [1, 0], [1, 0.3], [0.94, 0.55], [0.76, 0.78], [0.45, 0.9], [0.4, 0.92], [0.4, 1], [0, 1]], w * 0.46, H, 48), 0, 0, 0), F); return true;
    case 'cross': for (const a of [0, PI / 2]) { const s = new THREE.Shape(rrPts((a ? d : w) * 0.86, H, 0.02, H / 2, Math.min(w, d) * 0.1).map(([x, y]) => V2(x, y))); p.add(T(slab(s, 0.1, 0.01), 0, 0, 0, 0, a), F); } return true;
    case 'hourglass': p.add(T(lathe([[0, 0], [0.94, 0], [1, 0.04], [0.9, 0.2], [0.55, 0.45], [0.55, 0.55], [0.9, 0.8], [1, 0.96], [0.94, 1], [0, 1]], w * 0.48, H, 48), 0, 0, 0), F); return true;
    case 'soft': p.add(T(lathe([[0, 0], [0.8, 0], [0.88, 0.03], [0.86, 0.3], [0.7, 0.36], [0.92, 0.42], [1, 0.5], [0.92, 0.6], [0.7, 0.66], [0.86, 0.72], [0.88, 0.97], [0.8, 1], [0, 1]], small * 0.28, H, 56), 0, 0, 0), F); return true;
    case 'dune': { const g = lathe([[0, 0], [0.9, 0], [1, 0.03], [1, 0.97], [0.9, 1], [0, 1]], w * 0.3, H, 72, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), y = a.getY(i), t = Math.atan2(x, z), k = (0.72 + 0.38 * Math.sin(PI * (0.2 + 0.62 * (y / H)))) * (1 + 0.012 * Math.sin(t * 40)); a.setX(i, x * k); a.setZ(i, z * k); } g.computeVertexNormals(); p.add(g, F); return true; }
    case 'turbo': for (let i = 0; i < 9; i++) p.add(T(lathe([[0, 0], [0.9, 0], [1, 0.3], [1, 0.7], [0.9, 1], [0, 1]], w * (0.24 + 0.05 * Math.sin((i / 8) * PI)), H / 9, 48), 0, (i * H) / 9, 0), F); return true;
    case 'boulder': { const g = new THREE.IcosahedronGeometry(1, 4), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + 0.05 * Math.sin(x * 3 + 1) + 0.04 * Math.sin(z * 4 + y * 2); a.setXYZ(i, x * k, Math.sign(y) * Math.pow(Math.abs(y), 0.7) * k, z * k); } g.computeVertexNormals(); p.add(T(g, 0, H / 2, 0, 0, 0, 0, w / 2, H / 2, d / 2), F); return true; }
    case 'blobs': for (const [x, z, r] of [[-0.24, 0.05, 0.2], [0.22, 0.12, 0.17], [0.06, -0.18, 0.15]]) p.add(T(lathe([[0, 0], [0.92, 0], [1, 0.1], [1, 0.9], [0.92, 1], [0, 1]], r * Math.max(w, d) * 0.9, H, 40), x * w, 0, z * d), F); return true;
    case 'hairpin': for (let i = 0; i < (w > 1 ? 4 : 3); i++) { const n = w > 1 ? 4 : 3, a = (i + 0.5) * 2 * PI / n, X = Math.sin(a) * w * 0.36, Z = Math.cos(a) * d * 0.36, tx = Math.cos(a) * 0.07, tz = -Math.sin(a) * 0.07, e = 1.12; p.add(tube([[X + tx, H, Z + tz], [X * e + tx * 0.25, 0.03, Z * e + tz * 0.25], [X * e, 0.004, Z * e], [X * e - tx * 0.25, 0.03, Z * e - tz * 0.25], [X - tx, H, Z - tz]], 0.0065, 34, 6), F); } return true;
    case 'basket': p.add(T(lathe([[0, 0], [0.7, 0], [0.82, 0.3], [0.98, 0.8], [1, 1], [0, 1]], w * 0.48, H, 48), 0, 0, 0), ['wicker', null]); p.add(T(torus(w * 0.48, 0.016, 8, 48), 0, H, 0, PI / 2), ['rattan', null]); return true;
    case 'mushroom': p.add(T(lathe([[0, 0], [0.62, 0], [0.6, 0.1], [0.42, 0.45], [0.4, 0.7], [0.55, 0.82], [0.98, 0.9], [1, 1], [0, 1]], w * 0.5, H, 48), 0, 0, 0), F); return true;
    case 'ghostcloth': { const r = w / 2, n = 96, g = new THREE.CylinderGeometry(r, r * 1.05, H, n, 14, true), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), y = a.getY(i), t = Math.atan2(x, z), v = 0.5 - y / H, k = 1 + 0.13 * v * Math.sin(t * 8) + 0.03 * v; a.setXYZ(i, x * k, y + H / 2 + (v > 0.92 ? 0.02 * Math.cos(t * 8) : 0), z * k); } g.computeVertexNormals(); p.add(g, ['acrylic', null]); return true; }
    case 'nesting': for (const [i, hh, x, z] of [[0, 0.65, -0.18, 0], [1, 0.6, 0.18, 0.08], [2, 0.55, 0.02, 0.3]]) { p.add(T(cyl(0.175, 0.175, 0.02, 40), x, hh, z), F); p.add(T(torus(0.17, 0.008, 6, 40), x, 0.008, z, PI / 2), F); for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; p.add(rod([x + Math.sin(a) * 0.17, 0, z + Math.cos(a) * 0.17], [x + Math.sin(a) * 0.17, hh, z + Math.cos(a) * 0.17], 0.007, 6), F); } } return true;
    case 'grid': for (const [x, z, W, D, hh] of [[0, -0.12, w, d * 0.75, H], [0.18, 0.32, w * 0.5, d * 0.5, H * 0.57]]) { for (let i = 0; i <= 5; i++) p.add(block(0.02, hh - 0.02, D, x - W / 2 + (W * i) / 5, 0, z, 0.002), F); for (let i = 0; i <= 3; i++) p.add(block(W, hh - 0.02, 0.02, x, 0, z - D / 2 + (D * i) / 3, 0.002), F); p.add(block(W + 0.02, 0.02, D + 0.02, x, hh - 0.02, z, 0.004), F); } return true;
    case 'curvelegs': for (const [x, z] of round ? box4(w * 0.68, d * 0.68, 0) : box4(w, d, 0.09)) p.add(tube([[x, H, z], [x * 1.05, H * 0.8, z * 1.05], [x * 0.92, H * 0.35, z * 0.92], [x * 1.08, 0.015, z * 1.08]], 0.02, 22, 8), F); return true;
    case 'floral': { const C = F; p.add(post(0.022, H, 0, 0, 0, 12), C); for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + 0.4, q = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]; p.add(tube([q(0.02, H * 0.62), q(0.1, H * 0.4), q(0.07, H * 0.2), q(0.24, 0.012)], 0.013, 18, 7), C); p.add(T(torus(0.045, 0.007, 5, 18), ...q(0.1, H * 0.24), 0, a + PI / 2), C); p.add(tube([q(0.02, H * 0.68), q(0.12, H * 0.8), q(0.2, H)], 0.01, 12, 6), C); } p.add(ring(w / 2, w / 2 - 0.05, 0.02, H - 0.02), C); for (let i = 0; i < 6; i++) { const a = (i * PI) / 3; p.add(T(torus(w * 0.14, 0.008, 5, 24), Math.sin(a) * w * 0.27, H - 0.008, Math.cos(a) * w * 0.27, PI / 2), C); } return true; }
    case 'barrel': for (const [x, z] of high || low ? [[0, 0]] : peds) { const r = Math.min(w, d) * (high ? 0.38 : 0.44), metal = ['silver', 'gold', 'iron', 'brushedgold'].includes(o.finish), g = lathe([[0, 0], [0.82, 0], [0.93, 0.2], [1, 0.42], [1, 0.58], [0.93, 0.8], [0.82, 1], [0, 1]], r, H, 48); p.add(T(metal ? g : flute(g, 22, 0.012), x, 0, z), F); for (const [y, k] of [[0.06, 0.86], [0.22, 0.95], [0.78, 0.95], [0.94, 0.86]]) p.add(T(cyl(r * k * 1.012, r * k * 1.012, 0.035, 48, true), x, H * y, z), metal ? F : finish('iron')); } return true;
    case 'xiron': { const ends = w > 1.2 ? [-w / 2 + 0.28, w / 2 - 0.28] : [0], q = Math.min(d * 0.4, 0.42), M = finish('iron'); for (const x of ends) { for (const s of [-1, 1]) p.add(T(box(0.05, Math.hypot(H, 2 * q), 0.05, 0.004), x, H / 2, 0, s * Math.atan2(2 * q, H)), o.metal ? M : F); p.add(block(0.05, 0.03, 2 * q + 0.1, x, 0, 0, 0.003), o.metal ? M : F); p.add(block(0.05, 0.03, 2 * q + 0.1, x, H - 0.03, 0, 0.003), o.metal ? M : F); } if (ends.length > 1) p.add(block(ends[1] - ends[0], 0.04, 0.04, 0, H / 2 - 0.02, 0, 0.003), o.metal ? M : F); return true; }
    case 'aframe': for (const x of w > 1.3 ? [-w / 2 + 0.3, w / 2 - 0.3] : [-w * 0.3, w * 0.3]) for (const s of [-1, 1]) p.add(rod([x, H, s * d * 0.16], [x, 0, s * d * 0.42], 0.018, 8), F); return true;
    case 'bull': p.add(T(lathe([[0, 0], [1, 0], [1, 0.02], [0.3, 0.05], [0.12, 0.09], [0.12, 0.92], [0.4, 0.98], [0.4, 1], [0, 1]], Math.min(w, d) * 0.34, H, 40), 0, 0, 0), F); return true;
    case 'wheelcake': { const M = F, r = w / 2 - 0.02; if (o.flat) { p.add(fluted(2 * r, 2 * r, H - 0.08, 0.08, 0.06), M); } else p.add(T(cyl(r, r, H - 0.08, 72), 0, 0.08 + (H - 0.08) / 2, 0), M); for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; p.add(T(cyl(0.035, 0.035, 0.03, 16), Math.sin(a) * r * 0.75, 0.035, Math.cos(a) * r * 0.75, 0, 0, PI / 2), finish('black')); p.add(post(0.012, 0.05, Math.sin(a) * r * 0.75, 0.035, Math.cos(a) * r * 0.75, 8), finish('chrome')); } return true; }
    case 'volcano': p.add(flute(T(lathe([[0, 0], [0.8, 0.02], [0.72, 0.1], [0.5, 0.34], [0.46, 0.5], [0.66, 0.62], [1, 0.72], [1, 0.96], [0.94, 1], [0, 1]], w * 0.5, H, 220), 0, 0, 0), 90, 0.05), fabric(o.finish)); return true;
  }
  return false;
}
// The round base under a donut-shaped table: a wall, legs, fluted drums or folded steel.
export function donutBase(p, o, w, hr, H, F) {
  const mid = (w / 2 + hr) / 2, b = o.base;
  const around = (n, f) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 2 * PI; f(Math.sin(a) * mid, Math.cos(a) * mid, a); } };
  if (b === 'boxbase' || b === 'full') { const t = b === 'full' ? w / 2 - hr - 0.06 : 0.34; p.add(ring(mid + t / 2, mid - t / 2, H, 0), F); }
  else if (b === 'cylfluted') around(6, (x, z) => { p.add(T(fluted(0.42, 0.42, H), x, 0, z), F); });
  else if (b === 'plexi') around(8, (x, z) => p.add(T(cyl(0.2, 0.2, H, 32, true), x, H / 2, z), ['acrylic', null]));
  else if (b === 'zigzag') around(8, (x, z, q) => p.add(T(facetPillar(0.26, H, 2), x, 0, z, 0, q), F));
  else if (b === 'legbox') { around(8, (x, z, q) => p.add(T(block(0.05, H, 0.05, 0, 0, 0, 0.003), x * 1.12, 0, z * 1.12, 0, q), F)); around(8, (x, z, q) => p.add(T(block(0.05, H, 0.05, 0, 0, 0, 0.003), x * 0.86, 0, z * 0.86, 0, q), F)); p.add(ring(w / 2 - 0.02, w / 2 - 0.07, 0.05, H - 0.05), F); p.add(ring(hr + 0.07, hr + 0.02, 0.05, H - 0.05), F); }
  else if (b === 'natural') around(6, (x, z, q) => p.add(T(block(0.5, H, 0.22, 0, 0, 0, 0.01), x, 0, z, 0, q), F));
  else return false;
  return true;
}

// ---------------------------------------------------------------- bars and DJ booths
export const BAR_FOOT = { curved: [2.6, 1.1], grid: [2.5, 0.85], wood: [2.4, 0.85], panel: [3.2, 0.85], ovalbar: [5.85, 3.85, 'round'], roundbar: [3.45, 3.45, 'round'], longcurve: [7.4, 2.6], pallet: [2.1, 0.75], mirrorbar: [1.9, 0.7], modular: [4.6, 1.6], djfluted: [2.7, 1.1] };
const BOT = [['#2f5a34', 0.3, 0.036], ['#c98a2e', 0.27, 0.04], ['#e8efe9', 0.31, 0.037], ['#5a1626', 0.31, 0.036], ['#1d3f6e', 0.26, 0.042]];
export function bottle(p, x, y, z, i) { const [c, h, r] = BOT[i % BOT.length]; p.add(T(lathe([[0, 0], [1, 0], [1, 0.62], [0.9, 0.7], [0.36, 0.78], [0.34, 0.97], [0, 0.97]], r, h, 14), x, y, z), ['tintglass', c]); p.add(T(cyl(r * 0.4, r * 0.4, 0.03, 10), x, y + h, z), finish(i % 2 ? 'gold' : 'black')); p.add(T(cyl(r * 1.02, r * 1.02, h * 0.22, 14, true), x, y + h * 0.33, z), ['ceramic', '#f1e9d6']); }
export function barBuild(p, o) {
  const col = o.color || 'white', C = finish(col), H = 1.1, dark = /black|walnut|teal|emerald/.test(col);
  const topM = finish(o.top || (col === 'black' ? 'darkmarble' : col === 'walnut' ? 'walnut' : 'marble')), kick = finish('black'), brass = finish('gold');
  // counter body wrapped along a path (guests stand on the outside); fluted or panelled front, stone top, brass foot rail
  const run = (path, { depth = 0.62, closed = false, n = 64, fl = o.fluted, rail = true } = {}) => {
    const off = (k) => Object.assign((t) => { const [x, z, a, b] = path(t); return [x + a * k, z + b * k, a, b]; }, { len: path.len });
    const N = fl ? Math.round(path.len / 0.07) : 0;
    p.add(sweep(off(-0.06), { y0: 0, y1: 0.1, th: 0.05, r: 0.004, n, closed, cs: 1 }), kick);
    p.add(sweep(path, { y0: 0.09, y1: H - 0.05, th: 0.07, r: fl ? 0.02 : 0.006, n, closed, seams: N, depth: 0.02, cs: 1 }), C);
    p.add(sweep(off(-0.2), { y0: H - 0.05, y1: H, th: 0.62, r: 0.014, n, closed, cs: 2 }), topM);
    p.add(sweep(off(-depth + 0.06), { y0: 0.82, y1: 0.86, th: 0.36, r: 0.006, n, closed, cs: 1 }), C); // work shelf behind
    if (rail) { p.add(sweep(off(0.16), { y0: 0.185, y1: 0.215, th: 0.03, r: 0.0145, n, closed, cs: 2 }), brass); const m = Math.max(2, Math.round(path.len / 1.1)); for (let i = 0; i < m; i++) { const [x, z, a, b] = path((i + 0.5) / m); p.add(rod([x, 0.2, z], [x + a * 0.16, 0.2, z + b * 0.16], 0.009, 6), brass); } }
  };
  const drinks = (pts) => pts.forEach(([x, z], i) => bottle(p, x, H, z, i));
  switch (o.style) {
    case 'curved': { const r = 2.2, a = 1.25; run(Object.assign(arcPath(r, -a / 2, a / 2, 0, 0.45 - r), { len: r * a }), { n: 40 }); drinks([[-0.7, -0.05], [-0.6, -0.12], [0.62, -0.02], [0.72, -0.1]]); break; }
    case 'longcurve': run(arcPath(5.4, -0.72, 0.72, 0, 1.1 - 5.4), { n: 90 }); break;
    case 'roundbar': case 'ovalbar': { const big = o.style === 'ovalbar', W = o.w || (big ? 5.85 : 3.45), D = o.d || (big ? 3.85 : 3.45); const P = big ? rrPts(W - 0.36, D - 0.36, (D - 0.36) / 2 - 0.001) : ovalPts(W / 2 - 0.18, D / 2 - 0.18, 0, 48); const ent = ptsPath(P.map(([x, y]) => [x, -y]), true), t0 = big ? 0.75 : 0.75; void t0; run(ent, { closed: true, n: 110 });
      const s = big ? 1.4 : 0.7; for (const y of [0.55, 1.0, 1.45, 1.9]) p.add(block(s, 0.03, 0.34, 0, y, 0, 0.004), C); for (const x of [-1, 1]) p.add(block(0.04, 1.95, 0.34, x * s / 2, 0, 0, 0.004), C); for (let i = 0; i < (big ? 12 : 6); i++) for (const y of [1.03, 1.48]) bottle(p, -s / 2 + 0.1 + ((s - 0.2) * i) / (big ? 11 : 5), y, 0.05, i + (y > 1.2 ? 2 : 0)); break; }
    case 'modular': run(ptsPath([[-2.1, -0.9], [-2.1, -0.2], [-1.95, 0.25], [-1.5, 0.45], [0, 0.45], [1.5, 0.45], [1.95, 0.25], [2.1, -0.2], [2.1, -0.9]].reverse()), { n: 90 }); for (const x of [-1.5, -0.5, 0.5, 1.5]) p.add(block(0.1, H, 0.1, x, 0, 0.46, 0.006), C); break;
    case 'grid': p.add(block(2.36, H - 0.1, 0.6, 0, 0.02, 0, 0.01), ['led', null]); for (let i = 0; i <= 6; i++) p.add(block(0.045, H - 0.05, 0.7, -1.2 + i * 0.4, 0, 0, 0.004), C); for (let j = 0; j <= 3; j++) p.add(block(2.445, 0.045, 0.7, 0, (j * (H - 0.1)) / 3, 0, 0.004), C); p.add(block(2.36, H - 0.12, 0.62, 0, 0.03, 0), finish('glass')); p.add(block(2.5, 0.05, 0.8, 0, H - 0.05, 0, 0.01), topM); drinks([[-0.9, 0], [-0.8, 0.08], [0.9, 0.02]]); break;
    case 'wood': p.add(block(2.2, H - 0.05, 0.66, 0, 0, 0, 0.01), C); for (let i = 0; i < 11; i++) p.add(block(0.185, H - 0.17, 0.022, -1.0 + i * 0.2, 0.08, 0.335, 0.006), C); p.add(block(2.34, 0.06, 0.84, 0, H - 0.06, 0, 0.012), C); p.add(T(cyl(0.018, 0.018, 2.2, 12), 0, 0.2, 0.46, 0, 0, PI / 2), brass); drinks([[-0.8, 0], [-0.7, 0.07], [0.8, 0.02]]); break;
    case 'pallet': for (let i = 0; i < 7; i++) { for (const s of [-1, 1]) p.add(block(2, 0.115, 0.022, 0, 0.02 + i * 0.148, s * 0.32, 0.003), C); for (const s of [-1, 1]) p.add(block(0.022, 0.115, 0.6, s * 0.99, 0.02 + i * 0.148, 0, 0.003), C); } for (const x of [-0.9, 0, 0.9]) p.add(block(0.09, H - 0.06, 0.09, x, 0, 0.26, 0.004), C); p.add(block(1.94, H - 0.08, 0.58, 0, 0, 0), ['matte', '#1b140e']); for (let i = 0; i < 5; i++) p.add(block(2.1, 0.03, 0.135, 0, H - 0.03, -0.3 + i * 0.15, 0.004), C); break;
    case 'mirrorbar': p.add(block(1.76, 0.94, 0.56, 0, 0, 0, 0.004), finish('mirror')); p.add(block(1.8, 0.03, 0.6, 0, 0.97, 0, 0.004), finish('mirror')); for (const s of [-1, 1]) for (const z of [-1, 1]) p.add(block(0.03, 0.97, 0.03, s * 0.885, 0, z * 0.285, 0.002), ['crystal', null]); break;
    case 'djfluted': { const P = arcPath(1.75, -0.8, 0.8, 0, 0.45 - 1.75); p.add(sweep(P, { y0: 0.03, y1: 1.02, th: 0.08, r: 0.02, n: 60, seams: 40, depth: 0.022, cs: 1 }), C); p.add(sweep(Object.assign((t) => { const [x, z, a, b] = P(t); return [x - a * 0.22, z - b * 0.22, a, b]; }, { len: P.len }), { y0: 1.02, y1: 1.06, th: 0.6, r: 0.01, n: 40, cs: 1 }), C); decks(p, 0, 1.06, 0.12); break; }
    default: { run(linePath(1.5, 0.3, -1.5, 0.3), { n: 20, rail: true }); for (let i = 0; i < 4; i++) { const x = -1.1 + i * 0.733; p.add(rim(rrPts(0.6, 0.66, 0.02, 0.56), 0.012, { n: 40, rs: 4 }).translate(x, 0, 0.342), C); p.add(rim(rrPts(0.48, 0.54, 0.02, 0.56), 0.006, { n: 40, rs: 4 }).translate(x, 0, 0.34), dark ? brass : C); } for (const s of [-1, 1]) p.add(block(0.2, H + 0.02, 0.82, s * 1.52, 0, 0, 0.012), C); drinks([[-1.1, 0.05], [-1.0, 0.0], [-0.9, 0.07], [1.05, 0.03]]); }
  }
}
export function decks(p, x, y, z) { // two players and a mixer
  const B = finish('black'), S = finish('silver');
  for (const s of [-1, 1]) { p.add(block(0.33, 0.07, 0.4, x + s * 0.34, y, z - 0.02, 0.008), B); p.add(T(cyl(0.12, 0.12, 0.016, 36), x + s * 0.34, y + 0.078, z + 0.03), S); p.add(T(cyl(0.045, 0.045, 0.018, 24), x + s * 0.34, y + 0.082, z + 0.03), 'led'); p.add(T(box(0.2, 0.006, 0.09), x + s * 0.34, y + 0.085, z - 0.15, 0.2), 'led'); }
  p.add(block(0.3, 0.09, 0.38, x, y, z - 0.02, 0.008), B); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) p.add(T(cyl(0.011, 0.011, 0.018, 8), x - 0.1 + i * 0.067, y + 0.098, z - 0.15 + j * 0.06), S);
  for (let i = 0; i < 4; i++) p.add(T(box(0.02, 0.012, 0.03), x - 0.1 + i * 0.067, y + 0.097, z + 0.12), S);
}

// ---------------------------------------------------------------- show plates, glasses, cutlery
export function chargerMaterial(col, style) {
  if (['gold', 'silver', 'champagne', 'mirror', 'brushedgold', 'brushedsilver', 'walnut', 'oak', 'pearl'].includes(col)) return finish(col);
  if (col === 'clear') return ['glass', null];
  if (col === 'natural') return ['wicker', null];
  if (style === 'alabaster' || style === 'ocean') return ['alabaster', COLORS[col] || col];
  if (['white', 'ivory', 'black', 'navy', 'blue', 'pink', 'green', 'purple'].includes(col) || style === 'china') return ['ceramic', style === 'china' ? '#eef1f5' : { black: '#121212', navy: '#142052', blue: '#1f3f9c', white: '#f7f4ee' }[col] || COLORS[col] || col];
  return ['tintglass', COLORS[col] || col];
}
const PLATE = {}; // per style: [edge(a), relief(r, a), segments]
const ripple = (n, k) => (a) => 1 + k * Math.cos(a * n);
Object.assign(PLATE, {
  scallop: [ripple(18, 0.03), (r, a) => 0.003 * Math.cos(a * 18), 144], petal: [ripple(12, 0.05), (r, a) => 0.005 * Math.cos(a * 12), 144], wavy: [ripple(16, 0.035), (r, a) => 0.007 * Math.cos(a * 16), 144],
  ruffle: [ripple(36, 0.02), (r, a) => 0.004 * Math.cos(a * 36), 216], flower: [ripple(8, 0.09), (r, a) => 0.004 * Math.cos(a * 8), 144], star: [(a) => 0.93 + 0.09 * Math.pow(Math.abs(Math.cos(a * 6)), 3), (r, a) => 0.004 * Math.cos(a * 12), 144],
  sun: [(a) => 0.9 + 0.12 * Math.abs(Math.cos(a * 18)), (r, a) => 0.005 * Math.abs(Math.cos(a * 18)), 180], sunburst: [ripple(48, 0.012), (r, a) => 0.0045 * Math.abs(Math.sin(a * 24)), 192], embossed: [() => 1, (r, a) => 0.004 * Math.sin(a * 20) * Math.sin(r * 26), 160],
  swirl: [ripple(24, 0.012), (r, a) => 0.0045 * Math.sin(a * 24 + r * 12), 192], beaded: [() => 1, () => 0, 96], lace: [ripple(30, 0.016), (r, a) => 0.0035 * Math.abs(Math.sin(a * 30) * Math.sin(r * 30)), 180], baroque: [ripple(20, 0.022), (r, a) => 0.005 * Math.abs(Math.sin(a * 10) * Math.sin(r * 22)), 160],
  chevron: [() => 1, (r, a) => 0.004 * Math.abs(Math.sin(a * 20 + Math.abs(((r * 10) % 2) - 1) * 2)), 160], diamond: [() => 1, (r, a) => 0.004 * Math.abs(Math.sin(a * 30 + r * 14)), 180], rattan: [() => 1, (r) => 0.0025 * Math.sin(r * 90), 72], bubble: [ripple(22, 0.02), (r, a) => 0.005 * Math.max(0, Math.sin(a * 22)) * Math.sin(r * 24), 176], ocean: [(a) => 1 + 0.02 * Math.sin(a * 5) + 0.015 * Math.sin(a * 11), (r, a) => 0.005 * Math.sin(a * 5 + r * 8), 120],
});
export function chargerBuild(p, o) {
  const s = (byId[o.id] || {}).opts || {}, style = s.style || 'rim', R = 0.165, col = s.color || 'gold', M = chargerMaterial(col, style);
  if (style === 'platter') p.add(prism(rrectShape(0.42, 0.24, 0.02), 0.018, 0.0, 0.005), M);
  else {
    const [edge, relief, n] = PLATE[style] || [() => 1, () => 0, 72], radii = [0.35, 0.6, 0.66, 0.74, 0.83, 0.92, 0.985, 1], pos = [0, 0.005, 0], idx = [], uv = [0, 0];
    radii.forEach((t, j) => { const q = Math.max(0, (t - 0.64) / 0.36), k = Math.min(1, q * 2.2); for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, r = t * R * (1 + (edge(a) - 1) * k); pos.push(Math.sin(a) * r, 0.005 + 0.012 * q * q * (3 - 2 * q) + relief(t, a) * k * (j === 7 ? 0.6 : 1) - (j === 7 ? 0.003 : 0), Math.cos(a) * r); uv.push(pos[pos.length - 3] * 6, pos[pos.length - 1] * 6); } });
    for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
    for (let j = 0; j < radii.length - 1; j++) for (let i = 0; i < n; i++) { const a = 1 + j * n + i, b = 1 + j * n + ((i + 1) % n); idx.push(a, a + n, b, b, a + n, b + n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); p.add(g, M);
    if (style === 'beaded') { const B = s.rim ? finish(s.rim) : M, one = new THREE.OctahedronGeometry(0.0036, 1); for (let i = 0; i < 72; i++) { const a = (i / 72) * 2 * PI; p.add(T(one.clone(), Math.sin(a) * R * 0.985, 0.0165, Math.cos(a) * R * 0.985), B); } }
    else if (s.rim) p.add(T(torus(R * (s.wide ? 0.95 : 0.985), s.wide ? 0.011 : 0.003, 5, 72), 0, 0.0155, 0, PI / 2, 0, 0, 1, 1, s.wide ? 0.25 : 1), finish(s.rim));
    if (style === 'china') { for (const [r, w] of [[0.93, 0.004], [0.72, 0.003]]) p.add(T(torus(R * r, w, 4, 64), 0, 0.0145 - (0.93 - r) * 0.02, 0, PI / 2, 0, 0, 1, 1, 0.4), ['ceramic', '#24468c']); for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * PI; p.add(T(sphere(0.0085, 8, 6), Math.sin(a) * R * 0.82, 0.0145, Math.cos(a) * R * 0.82, 0, a, 0, 1.3, 0.25, 0.8), ['ceramic', i % 2 ? '#24468c' : '#5b7fc0']); } }
  }
  // dinner plate with a gilt line, knotted napkin and cutlery
  p.add(T(lathe([[0, 0], [0.62, 0], [0.7, 0.3], [0.97, 0.85], [1, 1], [0.97, 1.05], [0.7, 0.5], [0.62, 0.3], [0, 0.3]], 0.132, 0.02, 40), 0, 0.012, 0), ['ceramic', '#fbf9f4']);
  const cut = finish(o.cutlery || 'gold'), N = ['linen', COLORS[o.napkin] || o.napkin || '#f3efe7'];
  p.add(T(torus(0.129, 0.0012, 3, 48), 0, 0.0325, 0, PI / 2), cut);
  for (const s2 of [-1, 1]) { const g = new THREE.PlaneGeometry(1, 0.125, 8, 6), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const u = a.getX(i) + 0.5, v = a.getY(i) / 0.0625, w = 0.16 + 0.84 * Math.pow(u, 0.75); a.setXYZ(i, s2 * u * 0.115, 0.027 + 0.011 * Math.sin(v * 7) * w + 0.012 * (1 - u), v * 0.05 * w); } g.setIndex(s2 > 0 ? [...g.index.array].reverse() : [...g.index.array]); g.computeVertexNormals(); const f = a.count; if (g.attributes.normal.getY((f / 2) | 0) < 0) { g.setIndex([...g.index.array].reverse()); g.computeVertexNormals(); } p.add(g, N); }
  p.add(T(torus(0.013, 0.005, 6, 18), 0, 0.038, 0, 0, PI / 2), cut);
  const hand = (x) => p.add(T(prism(new THREE.Shape(rrPts(0.009, 0.115, 0.004, -0.05).map(([a, b]) => V2(a, -b))), 0.003, 0.002, 0.001, 3), x, 0, 0), cut);
  for (const [x, k] of [[0.192, 'knife'], [0.215, 'spoon'], [-0.195, 'fork']]) {
    hand(x);
    const s3 = new THREE.Shape(); if (k === 'knife') { s3.moveTo(-0.0045, 0); s3.lineTo(-0.0055, 0.085); s3.quadraticCurveTo(0.004, 0.105, 0.0062, 0.075); s3.lineTo(0.004, 0); } else if (k === 'fork') { s3.moveTo(-0.003, 0); s3.lineTo(-0.003, 0.04); s3.lineTo(-0.0105, 0.055); s3.lineTo(-0.0105, 0.1); s3.lineTo(-0.007, 0.1); s3.lineTo(-0.006, 0.066); s3.lineTo(-0.002, 0.066); s3.lineTo(-0.002, 0.1); s3.lineTo(0.002, 0.1); s3.lineTo(0.002, 0.066); s3.lineTo(0.006, 0.066); s3.lineTo(0.007, 0.1); s3.lineTo(0.0105, 0.1); s3.lineTo(0.0105, 0.055); s3.lineTo(0.003, 0.04); s3.lineTo(0.003, 0); } else { s3.moveTo(-0.003, 0); s3.lineTo(-0.003, 0.05); s3.absellipse(0, 0.078, 0.0135, 0.022, PI * 1.35, PI * 1.65, true); s3.lineTo(0.003, 0.05); s3.lineTo(0.003, 0); }
    p.add(T(prism(s3, 0.002, 0.003, 0, 6), x, 0, 0.005), cut);
  }
}
// Silhouettes: [radius, height] in units of [half width, full height]; `stem` = index where the bowl starts.
const GLASS = {
  goblet: [0.042, 0.165, [[0.85, 0], [0.8, 0.02], [0.2, 0.06], [0.14, 0.3], [0.3, 0.38], [0.86, 0.48], [1, 0.66], [0.98, 1]], 4], wine: [0.04, 0.2, [[0.85, 0], [0.8, 0.012], [0.12, 0.04], [0.09, 0.46], [0.3, 0.5], [0.9, 0.62], [1, 0.75], [0.8, 1]], 4], redwine: [0.05, 0.23, [[0.74, 0], [0.7, 0.012], [0.1, 0.04], [0.07, 0.42], [0.35, 0.46], [0.95, 0.6], [1, 0.7], [0.72, 1]], 4],
  flute: [0.03, 0.235, [[1.05, 0], [1, 0.012], [0.15, 0.04], [0.12, 0.38], [0.4, 0.45], [0.85, 0.6], [1, 0.75], [0.85, 1]], 4], crystal: [0.042, 0.2, [[0.85, 0], [0.8, 0.015], [0.2, 0.05], [0.14, 0.2], [0.26, 0.28], [0.14, 0.38], [0.5, 0.47], [0.95, 0.58], [1, 0.8], [1.02, 1]], 5], coupe: [0.05, 0.16, [[0.7, 0], [0.65, 0.02], [0.1, 0.06], [0.08, 0.55], [0.5, 0.64], [0.95, 0.8], [1, 1]], 4],
  tumbler: [0.04, 0.095, [[0.82, 0], [0.86, 0.02], [0.94, 0.3], [1, 1]], 0], highball: [0.034, 0.15, [[0.88, 0], [0.92, 0.02], [1, 1]], 0], stemless: [0.045, 0.11, [[0.5, 0], [0.7, 0.03], [0.98, 0.3], [1, 0.5], [0.82, 1]], 0], vintage: [0.043, 0.165, [[0.88, 0], [0.84, 0.03], [0.3, 0.08], [0.2, 0.2], [0.34, 0.28], [0.8, 0.38], [0.98, 0.55], [1.02, 1]], 4],
};
export function glassBuild(p, o) {
  const s = (byId[o.id] || {}).opts || {}, col = s.color || 'clear', metal = ['gold', 'silver', 'titanium'].includes(col) ? finish(col === 'titanium' ? 'pewter' : col) : null;
  const M = metal || (col === 'clear' ? ['glass', null] : ['tintglass', { white: '#e9e6ee', amber: '#c98a3a', black: '#2a282c' }[col] || COLORS[col] || col]);
  const style = GLASS[s.style] ? s.style : { gold: 'wine', faceted: 'goblet', ribbed: 'vintage', diamond: 'vintage', shell: 'vintage' }[s.style] || 'goblet', cut = s.cut || { crystal: 12, faceted: 10, vintage: 14, ribbed: 24, diamond: 10, shell: 9 }[s.style] || 0;
  const one = (kind, x, z, k = 1, m = M) => { const [r, h, P, b] = GLASS[kind], seg = cut ? cut * 4 : 24, g = lathe(P.slice(b), r * k, h * k, seg, 1); p.add(T(cut ? flute(g, cut, 0.05) : g, x, 0, z), m); if (b) p.add(T(lathe(P.slice(0, b + 1), r * k, h * k, 20), x, 0, z), s.style === 'gold' ? finish('gold') : m); if (s.rim) p.add(T(torus(r * k * P[P.length - 1][0], 0.0014, 4, 28), x, h * k, z, PI / 2), finish(s.rim)); };
  one(style, 0, 0);
  if (s.set) one('tumbler', 0.085, 0.05); else if (style === 'tumbler' || style === 'stemless' || style === 'highball') one('wine', -0.03, -0.09, 1, ['glass', null]); else one('flute', 0.075, 0.06, 1, ['glass', null]);
}
