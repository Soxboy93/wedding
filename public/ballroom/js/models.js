// Procedural 3D models for every family in the catalog, plus the venue decor.
// A model is a "prototype": geometry merged per material. Placed items reference prototypes by key,
// and the scene draws all copies of a prototype with one instanced mesh.
import * as THREE from 'three';
import { T, box, block, cyl, post, sphere, torus, lathe, tube, rod, prism, slab, ellipseShape, rrectShape, arcShape, outlineShape, flute, flat, Parts } from './geo.js';
import { finish, fabric } from './materials.js';
import { byId, COLORS } from './catalog.js';
import { FLOWER_SETS } from './textures.js';

const PI = Math.PI;
const protoCache = new Map();
export function proto(key) {
  if (!protoCache.has(key)) {
    const [kind, json] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    const p = new Parts();
    BUILD[kind](p, JSON.parse(json));
    protoCache.set(key, p.build());
  }
  return protoCache.get(key);
}
const K = (kind, o) => kind + ':' + JSON.stringify(o);
function rng(seed) { let s = (seed * 9301 + 49297) % 233280 || 1; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

// ---------------------------------------------------------------- tables
export function tableSize(o) {
  if (o.w) return [o.w, o.d || o.w];
  const cocktail = (o.h || 0.76) > 0.9, coffee = (o.h || 0.76) < 0.6;
  const sizes = cocktail
    ? { round: [0.65, 0.65], console: [1.5, 0.5], half: [1.3, 0.65], rect: [1.4, 0.6], oval: [1.5, 0.6] }
    : coffee
      ? { round: [0.75, 0.75], oval: [1.2, 0.7], rect: [1.2, 0.6], console: [1.2, 0.5], blob: [1.1, 0.75], square: [0.8, 0.8] }
      : { round: [1.8, 1.8], oval: [2.4, 1.3], rect: [2.4, 1.1], long: [3.6, 1.2], square: [1.5, 1.5], half: [1.8, 0.9], serpentine: [3.4, 0.8], console: [1.8, 0.6], blob: [1.6, 1.0] };
  return sizes[o.shape] || sizes.rect || [1.2, 0.6];
}
const isRound = (s) => s === 'round' || s === 'oval' || s === 'blob';
function topShape(shape, w, d) {
  switch (shape) {
    case 'round': case 'oval': return ellipseShape(w / 2, d / 2);
    case 'half': {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0); s.absellipse(0, 0, w / 2, d, PI, 2 * PI, false); s.lineTo(-w / 2, 0);
      return s;
    }
    case 'serpentine': {
      const pts = [], n = 40, A = d * 0.8;
      for (let i = 0; i <= n; i++) { const x = -w / 2 + w * i / n; pts.push([x, A * Math.sin((x / w) * 2 * PI) + d / 2]); }
      for (let i = n; i >= 0; i--) { const x = -w / 2 + w * i / n; pts.push([x, A * Math.sin((x / w) * 2 * PI) - d / 2]); }
      return outlineShape(pts);
    }
    case 'blob': {
      const c = new THREE.CatmullRomCurve3([[0.5, 0.1], [0.3, 0.5], [-0.2, 0.45], [-0.5, 0.05], [-0.3, -0.45], [0.2, -0.4]].map(([x, z]) => new THREE.Vector3(x * w, 0, z * d * 2)), true);
      return outlineShape(c.getPoints(60).map((p) => [p.x, p.z]));
    }
    default: return rrectShape(w, d, 0.03);
  }
}
// Where the table outline is, sampled, for cloths and chairs.
function outline(shape, w, d, n = 96) {
  if (shape === 'round' || shape === 'oval') return Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return [Math.sin(a) * w / 2, Math.cos(a) * d / 2]; });
  const pts = topShape(shape, w, d).getSpacedPoints(n).slice(0, n);
  return pts.map((p) => [p.x, -p.y]);
}

const PROFILES = {
  baluster: [[0, 0], [1, 0], [1, 0.035], [0.86, 0.06], [0.62, 0.1], [0.45, 0.17], [0.42, 0.24], [0.6, 0.36], [0.66, 0.46], [0.56, 0.56], [0.34, 0.66], [0.25, 0.76], [0.24, 0.86], [0.34, 0.9], [0.5, 0.94], [0.62, 0.97], [0.62, 1], [0, 1]],
  cone: [[0, 0], [1, 0], [1, 0.025], [0.16, 0.6], [0.12, 0.64], [0.16, 0.68], [0.62, 0.975], [0.62, 1], [0, 1]],
  drum: [[0, 0], [1, 0], [1, 1], [0, 1]],
  turned: [[0, 0], [0.55, 0], [0.6, 0.06], [0.75, 0.12], [0.6, 0.2], [0.65, 0.45], [0.8, 0.55], [0.7, 0.62], [1, 0.72], [1, 0.82], [0.8, 0.86], [0.8, 1], [0, 1]],
  vase: [[0, 0], [0.5, 0], [0.62, 0.12], [0.88, 0.3], [1, 0.5], [0.94, 0.68], [0.72, 0.84], [0.5, 0.95], [0.5, 1], [0, 1]],
  barrel: [[0, 0], [0.82, 0], [0.94, 0.25], [1, 0.5], [0.94, 0.75], [0.82, 1], [0, 1]],
};

function pedestalPositions(shape, w, d) {
  if (shape === 'round' || shape === 'square' || shape === 'blob') return [[0, 0]];
  if (shape === 'half') return [[-w * 0.22, d * 0.45], [w * 0.22, d * 0.45]];
  if (shape === 'serpentine') return [-0.36, -0.12, 0.12, 0.36].map((t) => [t * w, 0.8 * d * Math.sin(t * 2 * PI)]);
  if (shape === 'long' || w >= 3) return [[-w * 0.34, 0], [0, 0], [w * 0.34, 0]];
  return [[-w * 0.28, 0], [w * 0.28, 0]];
}
function legPositions(shape, w, d, inset = 0.08) {
  if (shape === 'round' || shape === 'blob') { const r = Math.min(w, d) / 2 * 0.72; return [0, 1, 2, 3].map((i) => [Math.sin(PI / 4 + i * PI / 2) * r, Math.cos(PI / 4 + i * PI / 2) * r]); }
  if (shape === 'oval') return [[-w * 0.36, -d * 0.24], [w * 0.36, -d * 0.24], [-w * 0.36, d * 0.24], [w * 0.36, d * 0.24]];
  if (shape === 'half') return [[-w / 2 + inset * 2, d * 0.15], [w / 2 - inset * 2, d * 0.15], [-w * 0.2, d * 0.8], [w * 0.2, d * 0.8]];
  const L = [[-w / 2 + inset, -d / 2 + inset], [w / 2 - inset, -d / 2 + inset], [-w / 2 + inset, d / 2 - inset], [w / 2 - inset, d / 2 - inset]];
  if (w > 2.9) L.push([0, -d / 2 + inset], [0, d / 2 - inset]);
  return L;
}

function tableBuild(p, o) {
  const [w, d] = tableSize(o), h = o.h || 0.76;
  const F = finish(o.finish || 'white');
  const topKey = o.top === 'wood' ? (o.finish === 'oak' ? 'oak' : 'walnut') : o.top || 'white';
  const TOP = finish(topKey === 'gold' ? 'gold' : topKey);
  const glass = o.top === 'glass' || o.top === 'blue';
  const th = glass ? 0.02 : o.h > 0.9 ? 0.035 : 0.045;
  const ty = h - th;
  // top
  if (o.hole) { // a ring table: the middle is open so a tree can stand in it
    const sh = ellipseShape(w / 2, d / 2), hr = Math.min(o.hole, w - 0.7) / 2, hp = new THREE.Path(); hp.absellipse(0, 0, hr, hr, 0, 2 * PI, true); sh.holes.push(hp);
    p.add(prism(sh, 0.06, h - 0.06, 0.006, 48), TOP);
    const rin = new THREE.Shape(); rin.absellipse(0, 0, hr + 0.012, hr + 0.012, 0, 2 * PI, false); const rh = new THREE.Path(); rh.absellipse(0, 0, hr - 0.004, hr - 0.004, 0, 2 * PI, true); rin.holes.push(rh);
    p.add(prism(rin, 0.1, h - 0.1, 0, 48), finish('black'));
    if (o.noBase) return;
    const lr = (w / 2 + hr) / 2 + 0.05;
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * 2 * PI; p.add(T(lathe(PROFILES.turned, 0.05, h - 0.06, 16), Math.sin(a) * lr, 0, Math.cos(a) * lr), F); }
    return;
  }
  if (!o.noTop) {
    p.add(prism(topShape(o.shape, w, d), th, ty, glass ? 0.004 : 0.008), TOP);
    if (o.top === 'mirror' && o.finish !== 'mirror') p.add(prism(topShape(o.shape, w + 0.03, d + 0.03), 0.012, ty - 0.01, 0.003), F);
  }
  if (o.noBase) return;
  const ph = ty; // pedestal height
  const small = Math.min(w, d);
  const R = Math.min(0.34, small * (o.h > 0.9 ? 0.42 : 0.3));
  const base = o.base || 'block';
  const peds = pedestalPositions(o.shape, w, d);
  const legs = legPositions(o.shape, w, d);

  switch (base) {
    case 'baluster': case 'cone': case 'drum': case 'vase': case 'barrel': {
      const r = base === 'drum' ? R * (peds.length > 1 ? 0.9 : 1.05) : R;
      for (const [x, z] of peds) {
        const g = lathe(PROFILES[base], r, ph, 40);
        if (base === 'vase') {
          p.add(T(lathe(PROFILES.vase, r, ph * 0.86, 40), x, ph * 0.07, z), finish('white'));
          p.add(T(lathe([[0, 0], [0.62, 0], [0.62, 1], [0, 1]], r, ph * 0.07, 32), x, 0, z), F);
          p.add(T(lathe([[0, 0], [0.56, 0], [0.56, 1], [0, 1]], r, ph * 0.07, 32), x, ph * 0.93, z), F);
        } else p.add(T(g, x, 0, z), F);
        if (base === 'barrel') for (const yy of [0.15, 0.85]) p.add(T(torus(r * 0.9, 0.012, 6, 32), x, ph * yy, z, PI / 2), finish('iron'));
      }
      break;
    }
    case 'fluted': case 'flutedblock': {
      for (const [x, z] of peds) {
        const r = R * (peds.length > 1 ? 0.95 : 1.05);
        const g = flute(new THREE.CylinderGeometry(r, r, ph, 96, 1), 28, 0.07);
        if (base === 'flutedblock') g.scale(1.3, 1, (d * 0.6) / (2 * r));
        p.add(T(g, x, ph / 2, z), F);
      }
      break;
    }
    case 'block': case 'mirrorbox': case 'slab': {
      const bw = base === 'slab' ? (isRound(o.shape) ? R * 1.4 : 0.12) : Math.min(0.5, w * 0.16), bd = isRound(o.shape) ? R * 1.4 : d * (base === 'slab' ? 0.75 : 0.62);
      const pos = base === 'slab' && !isRound(o.shape) && o.shape !== 'half' && o.shape !== 'serpentine' ? [[-w / 2 + 0.25, 0], [w / 2 - 0.25, 0]] : peds;
      for (const [x, z] of pos) {
        p.add(block(bw, ph, bd, x, 0, z, 0.005), F);
        if (base === 'mirrorbox') { for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(post(0.008, ph, x + sx * bw / 2, 0, z + sz * bd / 2, 6), finish('silver')); }
      }
      if (base === 'slab' && pos.length === 2) p.add(block(w - 0.6, 0.06, 0.1, 0, 0.15, 0), F);
      break;
    }
    case 'cage': case 'bowl': {
      const H = base === 'bowl' ? ph : ph;
      for (const [x, z] of peds) {
        const r0 = R * 1.05, r1 = R * (base === 'bowl' ? 1.2 : 0.95), N = 22, tw = PI * 0.55;
        for (let i = 0; i < N; i++) {
          const a = (i / N) * 2 * PI;
          p.add(rod([x + Math.sin(a) * r0, 0, z + Math.cos(a) * r0], [x + Math.sin(a + tw) * r1, H, z + Math.cos(a + tw) * r1], 0.006, 5), F);
          if (base === 'cage') p.add(rod([x + Math.sin(a) * r0, 0, z + Math.cos(a) * r0], [x + Math.sin(a - tw) * r1, H, z + Math.cos(a - tw) * r1], 0.006, 5), F);
        }
        p.add(T(torus(r0, 0.012, 6, 40), x, 0.012, z, PI / 2), F);
        p.add(T(torus(r1, 0.012, 6, 40), x, H - 0.012, z, PI / 2), F);
      }
      break;
    }
    case 'twist': {
      for (const [x, z] of peds) for (let i = 0; i < 6; i++) {
        const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, a = (i / 6) * 2 * PI + t * PI * 1.2, r = R * (0.95 - 0.55 * Math.sin(t * PI)); pts.push([x + Math.sin(a) * r, t * ph, z + Math.cos(a) * r]); }
        p.add(tube(pts, 0.014, 32, 6), F);
      }
      break;
    }
    case 'lattice': {
      const bw = isRound(o.shape) ? R * 1.6 : Math.min(0.55, d * 0.55);
      for (const [x, z] of peds) {
        const panel = new THREE.Shape(); panel.moveTo(-bw / 2, 0); panel.lineTo(bw / 2, 0); panel.lineTo(bw / 2, ph); panel.lineTo(-bw / 2, ph); panel.lineTo(-bw / 2, 0);
        const n = 3, m = Math.max(3, Math.round(ph / (bw / n))), cw = bw / n, chh = ph / m;
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
          const hole = new THREE.Path(), cx = -bw / 2 + cw * (i + 0.5), cy = chh * (j + 0.5), rr = Math.min(cw, chh) * 0.36;
          hole.absarc(cx, cy, rr, 0, PI * 2, true); panel.holes.push(hole);
        }
        for (let k = 0; k < 4; k++) {
          const g = slab(panel, 0.015, 0, 12);
          const a = k * PI / 2;
          p.add(T(g, x + Math.sin(a) * bw / 2, 0, z + Math.cos(a) * bw / 2, 0, a, 0), F);
        }
      }
      break;
    }
    case 'bowtie': {
      const a = 0.28, c = 0.05;
      const s = new THREE.Shape(); s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(c, ph / 2); s.lineTo(a, ph); s.lineTo(-a, ph); s.lineTo(-c, ph / 2); s.lineTo(-a, 0);
      for (const [x, z] of peds) { p.add(T(slab(s, d * 0.55, 0.004), x, 0, z), F); }
      break;
    }
    case 'faceted': {
      for (const [x, z] of peds) {
        const g = flat(new THREE.DodecahedronGeometry(0.5, 0));
        g.computeBoundingBox(); const bb = g.boundingBox;
        g.translate(0, -bb.min.y, 0); g.scale(R * 1.5 / 1, ph / (bb.max.y - bb.min.y), R * 1.5);
        p.add(T(g, x, 0, z, 0, 0.3), F);
      }
      break;
    }
    case 'ribbon': {
      const pts = [];
      const W = isRound(o.shape) ? R * 2.4 : Math.min(w * 0.7, 1.6);
      for (let i = 0; i < 64; i++) { const t = (i / 64) * 2 * PI; pts.push(new THREE.Vector3(Math.sin(t) * W / 2, ph / 2 + Math.sin(2 * t) * ph * 0.46, 0)); }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const prof = new THREE.Shape(); prof.moveTo(-0.012, -d * 0.18); prof.lineTo(0.012, -d * 0.18); prof.lineTo(0.012, d * 0.18); prof.lineTo(-0.012, d * 0.18);
      const g = new THREE.ExtrudeGeometry(prof, { steps: 160, bevelEnabled: false, extrudePath: curve });
      p.add(g, F);
      break;
    }
    case 'turned': case 'legs': case 'scroll': case 'carved': case 'frame': {
      const legH = ty;
      for (const [x, z] of legs) {
        if (base === 'turned') p.add(T(lathe(PROFILES.turned, 0.045, legH, 16), x, 0, z), F);
        else if (base === 'legs' || base === 'frame') { p.add(post(base === 'frame' ? 0.016 : 0.018, legH, x, 0, z, 8), F); }
        else {
          const sx = Math.sign(x) || 1, sz = Math.sign(z) || 1, out = base === 'scroll' ? 0.14 : 0.06;
          p.add(tube([[x * 0.92, legH, z * 0.92], [x + sx * out * 0.2, legH * 0.65, z + sz * out * 0.2], [x - sx * out * 0.25, legH * 0.3, z - sz * out * 0.25], [x + sx * out, 0.02, z + sz * out * 0.5]], base === 'scroll' ? 0.022 : 0.03, 20, 8), F);
          p.add(T(sphere(0.035, 10, 8), x + sx * out, 0.03, z + sz * out * 0.5, 0, 0, 0, 1, 0.6, 1), F);
        }
      }
      if (base === 'scroll' && legs.length >= 4) { p.add(rod([legs[0][0] * 0.55, ty * 0.25, legs[0][1] * 0.55], [legs[3][0] * 0.55, ty * 0.25, legs[3][1] * 0.55], 0.015), F); p.add(rod([legs[1][0] * 0.55, ty * 0.25, legs[1][1] * 0.55], [legs[2][0] * 0.55, ty * 0.25, legs[2][1] * 0.55], 0.015), F); }
      if (base === 'frame' && !isRound(o.shape)) {
        p.add(block(w - 0.16, 0.025, 0.025, 0, 0.12, -d / 2 + 0.08), F); p.add(block(w - 0.16, 0.025, 0.025, 0, 0.12, d / 2 - 0.08), F);
        p.add(block(0.025, 0.025, d - 0.16, -w / 2 + 0.08, 0.12, 0), F); p.add(block(0.025, 0.025, d - 0.16, w / 2 - 0.08, 0.12, 0), F);
      }
      if (!isRound(o.shape) && o.shape !== 'half') p.add(block(w - 0.1, base === 'carved' ? 0.1 : 0.06, d - 0.1, 0, ty - (base === 'carved' ? 0.1 : 0.06), 0, 0.01), F);
      else p.add(T(lathe([[0.94, 0], [1, 0], [1, 1], [0.94, 1]], small / 2 - 0.05, 0.06, 64), 0, ty - 0.06, 0, 0, 0, 0, 1, 1, 1).scale(1, 1, 1), F);
      break;
    }
    case 'xleg': {
      const ends = isRound(o.shape) ? [[0, 0]] : [[-w / 2 + 0.3, 0], [w / 2 - 0.3, 0]];
      const half = Math.min(d * 0.42, 0.45);
      for (const [x] of ends) { p.add(rod([x, 0, -half], [x, ty, half], 0.03, 8), F); p.add(rod([x, 0, half], [x, ty, -half], 0.03, 8), F); }
      if (ends.length === 2) p.add(rod([ends[0][0], ty * 0.5, 0], [ends[1][0], ty * 0.5, 0], 0.025), F);
      break;
    }
    case 'vleg': {
      for (const x of isRound(o.shape) ? [0] : [-w / 2 + 0.2, w / 2 - 0.2]) { p.add(T(box(0.05, ty * 1.05, d * 0.5, 0.01), x, ty / 2, -d * 0.12, 0.45), F); p.add(T(box(0.05, ty * 1.05, d * 0.5, 0.01), x, ty / 2, d * 0.12, -0.45), F); }
      break;
    }
    case 'rings': {
      const n = Math.max(2, Math.round(w / 0.45)), rr = Math.min(ty / 2, w / (n * 2));
      for (let i = 0; i < n; i++) p.add(T(torus(rr * 0.95, 0.018, 8, 40), -w / 2 + rr + i * (w - 2 * rr) / (n - 1), ty / 2, 0), F);
      p.add(block(w * 0.9, 0.02, d * 0.6, 0, 0, 0), F);
      break;
    }
    case 'stack': {
      let y = 0; const rs = [0.9, 0.7, 0.85, 0.6, 0.8, 0.65];
      const hh = ty / rs.length;
      rs.forEach((r) => { p.add(T(cyl(R * r, R * r, hh * 0.98, 20), 0, y + hh / 2, 0), F); y += hh; });
      break;
    }
    case 'pole': {
      for (const [x, z] of peds) { p.add(T(cyl(R * 0.9, R, 0.03, 40), x, 0.015, z), F); p.add(post(0.025, ty, x, 0, z, 16), F); }
      break;
    }
    case 'bistro': {
      p.add(post(0.03, ty, 0, 0, 0, 12), F);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; p.add(tube([[0, 0.25, 0], [Math.sin(a) * 0.15, 0.12, Math.cos(a) * 0.15], [Math.sin(a) * 0.28, 0.02, Math.cos(a) * 0.28]], 0.016, 12, 6), F); }
      break;
    }
    case 'rattan': p.add(T(flute(lathe([[0, 0], [1, 0], [0.8, 0.5], [1, 1], [0, 1]], R, ty, 64), 40, 0.04), 0, 0, 0), finish('rattan')); break;
    case 'crate': p.add(block(R * 1.4, ty, R * 1.4, 0, 0, 0, 0.005), finish('oak')); for (let i = 1; i < 5; i++) p.add(block(R * 1.45, 0.012, R * 1.45, 0, ty * i / 5, 0), finish('walnut')); break;
    case 'stackstone': break;
    case 'ring': p.add(prism(Object.assign(ellipseShape(w / 2 * 0.9, d / 2 * 0.9), { holes: [ellipseShape(w / 2 * 0.55, d / 2 * 0.45)] }), ty, 0, 0.01), F); break;
    default: p.add(block(0.4, ty, 0.4, 0, 0, 0), F);
  }
}

// Draped tablecloth: a top and a skirt that flares and folds as it falls.
function clothBuild(p, o) {
  const { shape, w, d, h, style, color } = o;
  const C = ['linen', COLORS[color] || color];
  const out = outline(shape, w + 0.02, d + 0.02, 160);
  const n = out.length;
  const drop = style === 'floor' ? h - 0.005 : 0.32;
  const top = h + 0.004;
  p.add(prism(topShape(shape, w + 0.02, d + 0.02), 0.004, top - 0.004, 0, 64), C);
  // skirt
  const rows = 8, pos = [], uv = [], idx = [];
  let per = 0; const L = [0];
  for (let i = 1; i <= n; i++) { const a = out[i - 1], b = out[i % n]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); L.push(per); }
  const folds = Math.max(8, Math.round(per / 0.22));
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, y = top - drop * t;
    for (let i = 0; i <= n; i++) {
      const [x, z] = out[i % n], len = Math.hypot(x, z) || 1;
      // outward normal approx: direction from centre
      const nx = x / len, nz = z / len;
      const s = L[i] / per;
      const fold = Math.sin(s * folds * 2 * PI) * 0.022 * Math.pow(t, 1.3);
      const flare = (style === 'floor' ? 0.05 : 0.03) * Math.pow(t, 1.6) + fold + 0.006 * Math.sin(t * PI);
      pos.push(x + nx * flare, y, z + nz * flare); uv.push(s * per, t * drop);
    }
  }
  const W = n + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * W + i, b = a + 1, c = a + W, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  p.add(g, C);
}
function runnerBuild(p, o) {
  const { w, d, h, color, shape } = o;
  const C = ['satin', COLORS[color] || color];
  if (shape === 'round') { p.add(T(cyl(w * 0.32, w * 0.32, 0.004, 64), 0, h + 0.004, 0), C); return; }
  p.add(block(w + 0.5, 0.004, 0.4, 0, h + 0.002, 0), C);
  for (const s of [-1, 1]) p.add(block(0.004, 0.25, 0.4, s * (w / 2 + 0.25), h - 0.25, 0), C);
}

// ---------------------------------------------------------------- chairs
function chairBuild(p, o) {
  const st = o.style || 'louis';
  const stool = !!o.stool;
  const SH = stool ? 0.76 : 0.47;
  const FR = finish(o.frame || 'white');
  const SE = fabric(o.seat || 'white');
  const clear = o.frame === 'clear' || o.frame === 'goldclear' || o.frame === 'smoke';
  const BK = o.back === 'cane' ? finish('rattan') : SE;
  const legs = (r = 0.018, splay = 0, h = SH - 0.06, shape = 'post') => {
    for (const [x, z] of [[-0.19, 0.18], [0.19, 0.18], [-0.19, -0.18], [0.19, -0.18]]) {
      if (shape === 'turned') p.add(T(lathe(PROFILES.turned, 0.032, h, 12), x, 0, z), FR);
      else if (shape === 'cabriole') p.add(tube([[x * 0.95, h, z * 0.95], [x * 1.02, h * 0.55, z * 1.02], [x * 0.9, h * 0.2, z * 0.9], [x * 1.08, 0.01, z * 1.08]], r * 1.4, 12, 8), FR);
      else p.add(rod([x * (1 - splay), h, z * (1 - splay)], [x * (1 + splay), 0, z * (1 + splay)], r, 8), FR);
    }
    if (stool) p.add(T(torus(0.22, 0.012, 6, 32), 0, 0.3, 0, PI / 2), FR);
  };
  const seat = (thick = 0.08, w = 0.46, dd = 0.44, round = false) => {
    if (round) p.add(T(cyl(w / 2, w / 2 - 0.01, thick, 32), 0, SH - thick / 2, 0.01), SE);
    else p.add(T(box(w, thick, dd, 0.03), 0, SH - thick / 2, 0.01), SE);
  };
  const ovalBack = (rx, ry, y, z, ring = true, tilt = -0.12) => {
    p.add(T(cyl(1, 1, 0.045, 40), 0, y, z, PI / 2 + tilt, 0, 0, rx, 1, ry), BK);
    if (ring) p.add(T(torus(1, 0.02 / rx, 8, 48), 0, y, z, tilt, 0, 0, rx + 0.01, ry + 0.01, 1), FR);
  };
  const arcBack = (rIn, thick, a, y0, hgt, z0 = 0.02, M = BK) => p.add(T(prism(arcShape(rIn, rIn + thick, PI - a / 2, PI + a / 2, 24), hgt, 0, 0.02), 0, y0, z0), M);
  const channels = (n, r, a, y0, hgt, fan = false) => {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, ang = PI - a / 2 + a * t, hh = fan ? hgt * (0.75 + 0.25 * Math.sin(t * PI)) : hgt;
      p.add(T(box((r * a) / n * 1.02, hh, 0.07, 0.03), Math.sin(ang) * r, y0 + hh / 2, Math.cos(ang) * r + 0.02, 0, ang), BK);
    }
  };
  switch (st) {
    case 'louis': case 'ghostarm': {
      if (clear) {
        legs(0.02, 0.05, SH - 0.05, 'cabriole'); p.add(T(box(0.46, 0.05, 0.44, 0.03), 0, SH - 0.025, 0.01), FR);
        p.add(T(cyl(1, 1, 0.03, 40), 0, SH + 0.33, -0.2, PI / 2 - 0.12, 0, 0, 0.21, 1, 0.27), FR);
        p.add(block(0.04, 0.12, 0.03, -0.12, SH - 0.02, -0.2), FR); p.add(block(0.04, 0.12, 0.03, 0.12, SH - 0.02, -0.2), FR);
        if (st === 'ghostarm') for (const s of [-1, 1]) p.add(tube([[s * 0.22, SH, 0.18], [s * 0.24, SH + 0.2, 0.1], [s * 0.23, SH + 0.24, -0.1], [s * 0.2, SH + 0.3, -0.2]], 0.02, 12, 6), FR);
        break;
      }
      legs(0.02, 0.04, SH - 0.08, 'cabriole'); seat(0.1);
      p.add(block(0.48, 0.05, 0.46, 0, SH - 0.13, 0.01, 0.01), FR);
      ovalBack(0.2, stool ? 0.18 : 0.26, SH + (stool ? 0.25 : 0.33), -0.2);
      p.add(rod([-0.13, SH - 0.05, -0.2], [-0.12, SH + 0.12, -0.21], 0.02), FR); p.add(rod([0.13, SH - 0.05, -0.2], [0.12, SH + 0.12, -0.21], 0.02), FR);
      break;
    }
    case 'medallion': {
      legs(0.012, 0.1); seat(0.08);
      ovalBack(0.19, 0.24, SH + 0.32, -0.21, true, -0.08);
      p.add(rod([-0.17, SH - 0.06, -0.19], [-0.12, SH + 0.13, -0.22], 0.01), FR); p.add(rod([0.17, SH - 0.06, -0.19], [0.12, SH + 0.13, -0.22], 0.01), FR);
      break;
    }
    case 'tufted': {
      legs(0.02, 0, SH - 0.08, 'turned'); seat(0.1); p.add(block(0.48, 0.04, 0.46, 0, SH - 0.12, 0.01, 0.01), FR);
      p.add(T(box(0.46, stool ? 0.42 : 0.6, 0.08, 0.035), 0, SH + (stool ? 0.21 : 0.3), -0.2, -0.1), BK);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) p.add(T(sphere(0.012, 6, 4), -0.12 + i * 0.12, SH + 0.18 + j * 0.14, -0.15 + j * 0.0, -0.1), FR);
      break;
    }
    case 'channel': case 'shell': {
      legs(0.012, 0.06); seat(0.09);
      channels(st === 'shell' ? 7 : 6, 0.26, 1.9, SH - 0.02, stool ? 0.3 : 0.42, st === 'shell');
      break;
    }
    case 'scoop': {
      legs(0.013, 0.08); seat(0.09);
      arcBack(0.22, 0.05, 2.3, SH + 0.05, stool ? 0.22 : 0.3);
      break;
    }
    case 'tub': case 'barrel': case 'rattan': {
      const big = st !== 'tub';
      legs(0.02, 0.08, big ? 0.22 : SH - 0.08);
      if (st === 'rattan') { arcBack(0.22, 0.05, 3.6, 0.22, SH + 0.3 - 0.22, 0.02, finish('rattan')); p.add(T(cyl(0.26, 0.26, 0.12, 32), 0, SH - 0.06, 0.02), finish('rattan')); seat(0.08, 0.44, 0.42, true); break; }
      if (big) p.add(T(cyl(0.28, 0.28, SH - 0.22, 40), 0, 0.22 + (SH - 0.22) / 2, 0.02), SE);
      seat(0.1, 0.48, 0.46, true);
      arcBack(0.22, big ? 0.09 : 0.06, big ? 4 : 3.4, big ? 0.22 : SH - 0.06, big ? SH + 0.32 - 0.22 : 0.36);
      break;
    }
    case 'keyhole': {
      legs(0.016, 0.05); seat(0.1);
      const s = new THREE.Shape(); const w = 0.44, hh = stool ? 0.38 : 0.5;
      s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, hh - 0.15); s.quadraticCurveTo(w / 2, hh, 0, hh); s.quadraticCurveTo(-w / 2, hh, -w / 2, hh - 0.15); s.lineTo(-w / 2, 0);
      const hole = new THREE.Path(); hole.absellipse(0, 0.12, 0.11, 0.07, 0, PI * 2, true); s.holes.push(hole);
      p.add(T(slab(s, 0.07, 0.02, 16), 0, SH, -0.2, -0.1), BK);
      break;
    }
    case 'open': case 'stoolback': case 'cane': case 'crossback': case 'chiavari': case 'fan': case 'ladder': case 'spindle': {
      const wood = ['open', 'cane', 'crossback', 'fan', 'spindle', 'ladder'].includes(st);
      legs(0.02, 0.03, SH - 0.06, st === 'chiavari' ? 'post' : 'post');
      seat(0.07);
      const top = SH + (st === 'stoolback' ? 0.25 : stool ? 0.38 : 0.48);
      p.add(rod([-0.19, SH - 0.06, -0.18], [-0.18, top, -0.23], 0.02), FR); p.add(rod([0.19, SH - 0.06, -0.18], [0.18, top, -0.23], 0.02), FR);
      if (st === 'open') p.add(T(box(0.44, 0.15, 0.05, 0.02), 0, top - 0.06, -0.23, -0.1), SE);
      if (st === 'stoolback') arcBack(0.2, 0.04, 2.2, top - 0.12, 0.12, 0.0, SE);
      if (st === 'cane') { p.add(T(box(0.34, top - SH - 0.12, 0.015, 0.005), 0, (top + SH) / 2, -0.21, -0.1), finish('rattan')); p.add(T(box(0.4, 0.05, 0.03, 0.01), 0, top - 0.02, -0.23, -0.1), FR); }
      if (st === 'crossback') { p.add(rod([-0.17, SH + 0.05, -0.2], [0.17, top - 0.08, -0.22], 0.012), FR); p.add(rod([0.17, SH + 0.05, -0.2], [-0.17, top - 0.08, -0.22], 0.012), FR); p.add(T(box(0.4, 0.06, 0.03, 0.01), 0, top - 0.04, -0.225), FR); }
      if (st === 'chiavari' || st === 'ladder') for (let i = 1; i <= 3; i++) p.add(rod([-0.18, SH + (top - SH) * i / 3.2, -0.21], [0.18, SH + (top - SH) * i / 3.2, -0.21], 0.01), FR);
      if (st === 'chiavari') for (const x of [-0.07, 0.07]) p.add(rod([x, SH, -0.2], [x, top - 0.02, -0.22], 0.008), FR);
      if (st === 'fan' || st === 'spindle') { for (let i = 0; i < 5; i++) { const x = -0.12 + i * 0.06; p.add(rod([x * 0.5, SH, -0.2], [x * 1.4, top - 0.05, -0.23], 0.008), FR); } p.add(T(torus(0.2, 0.018, 6, 24, PI * 0.7), 0, top - 0.25, -0.23, 0, 0, PI * 0.15), FR); }
      if (!wood && st === 'chiavari') { /* metal */ }
      break;
    }
    case 'bentwood': {
      legs(0.016, 0.1); p.add(T(cyl(0.22, 0.22, 0.04, 32), 0, SH - 0.02, 0), fabric(o.seat || 'natural'));
      p.add(T(torus(0.2, 0.016, 8, 36), 0, SH + 0.26, -0.2, -0.12, 0, 0, 1, 1.15, 1), FR);
      p.add(T(torus(0.12, 0.012, 8, 30), 0, SH + 0.2, -0.2, -0.12), FR);
      p.add(T(torus(0.2, 0.012, 6, 32), 0, SH * 0.4, 0, PI / 2), FR);
      break;
    }
    case 'disc': {
      legs(0.012, 0.03); seat(0.06, 0.42, 0.42, true);
      p.add(rod([0, SH - 0.03, -0.18], [0, SH + 0.22, -0.2], 0.012), FR);
      p.add(T(cyl(0.18, 0.18, 0.03, 40), 0, SH + 0.36, -0.21, PI / 2 - 0.08), SE);
      break;
    }
    case 'sculpt': {
      p.add(block(0.08, SH - 0.08, 0.44, -0.19, 0, 0.01, 0.02), FR); p.add(block(0.08, SH - 0.08, 0.44, 0.19, 0, 0.01, 0.02), FR);
      seat(0.12, 0.48, 0.46);
      p.add(T(box(0.48, 0.48, 0.1, 0.045), 0, SH + 0.24, -0.2, -0.18), SE);
      break;
    }
    default: legs(); seat(); p.add(T(box(0.44, 0.45, 0.06, 0.02), 0, SH + 0.24, -0.2), BK);
  }
}

// ---------------------------------------------------------------- sofas, poufs, bars
function sofaBuild(p, o) {
  const C = fabric(o.color || 'cream');
  const legsMat = finish(o.legs || 'gold');
  const SH = 0.43;
  const cushionArc = (r, a, depth, y0 = 0.1, n = 4) => {
    p.add(T(prism(arcShape(r - depth, r, PI - a / 2, PI + a / 2, 48), SH - y0, y0, 0.03), 0, 0, 0), C);
    for (let i = 0; i < n; i++) { /* seams */ }
  };
  const backArc = (r, a, h, thick = 0.2, channels = 0, y0 = 0.1) => {
    if (!channels) { p.add(prism(arcShape(r, r + thick, PI - a / 2, PI + a / 2, 48), h - y0, y0, 0.05), C); return; }
    for (let i = 0; i < channels; i++) {
      const t0 = PI - a / 2 + (a * i) / channels, t1 = t0 + a / channels;
      p.add(prism(arcShape(r, r + thick, t0 + 0.004, t1 - 0.004, 6), h - y0, y0, 0.045, 12), C);
    }
  };
  const straight = (w, d = 0.85, backH = 0.82, arms = true, channels = 0, legs = true) => {
    if (legs) for (const [x, z] of [[-w / 2 + 0.1, -d / 2 + 0.1], [w / 2 - 0.1, -d / 2 + 0.1], [-w / 2 + 0.1, d / 2 - 0.1], [w / 2 - 0.1, d / 2 - 0.1]]) p.add(T(cyl(0.02, 0.012, 0.12, 8), x, 0.06, z), legsMat);
    const y0 = legs ? 0.12 : 0;
    p.add(block(w, SH - y0 - 0.12, d, 0, y0, 0, 0.04), C);
    const nSeat = Math.max(1, Math.round(w / 0.7));
    for (let i = 0; i < nSeat; i++) p.add(block((w - (arms ? 0.36 : 0.04)) / nSeat - 0.01, 0.13, d - 0.25, -w / 2 + (arms ? 0.18 : 0.02) + ((w - (arms ? 0.36 : 0.04)) / nSeat) * (i + 0.5), SH - 0.13, 0.08, 0.05), C);
    if (channels) for (let i = 0; i < channels; i++) p.add(block(w / channels - 0.01, backH - SH + 0.1, 0.2, -w / 2 + (w / channels) * (i + 0.5), SH - 0.1, -d / 2 + 0.1, 0.06), C);
    else p.add(block(w, backH - y0, 0.2, 0, y0, -d / 2 + 0.1, 0.06), C);
    if (arms) for (const s of [-1, 1]) p.add(block(0.18, 0.64 - y0, d, s * (w / 2 - 0.09), y0, 0, 0.07), C);
  };
  const armchair = (x, z, ry) => {
    const g = new Parts(); chairBuild(g, { style: 'barrel', frame: o.legs || 'gold', seat: o.color });
    for (const part of g.build()) p.add(T(part.geom.clone(), x, 0, z, 0, ry, 0, 1.25), part.mat, part.color);
  };
  const coffee = (x, z, base = 'drum', fin = 'white') => { const g = new Parts(); tableBuild(g, { model: 'table', shape: 'oval', w: 1.1, d: 0.6, h: 0.42, base, finish: fin, top: fin === 'gold' ? 'glass' : 'white' }); for (const part of g.build()) p.add(T(part.geom.clone(), x, 0, z), part.mat, part.color); };
  switch (o.style) {
    case 'round': {
      p.add(T(flute(cyl(1.15, 1.1, SH, 64), 18, 0.03), 0, SH / 2, 0), C);
      p.add(T(flute(cyl(0.45, 0.5, 0.95, 48), 14, 0.05), 0, 0.475, 0), C);
      break;
    }
    case 'pod': {
      const outer = rrectShape(2.8, 1.5, 0.75), inner = rrectShape(2.4, 1.1, 0.55);
      const ring = Object.assign(outer, { holes: [inner] });
      p.add(prism(ring, 0.78, 0, 0.06), C);
      p.add(prism(rrectShape(2.4, 1.1, 0.55), SH, 0, 0.04), C);
      for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; p.add(T(box(0.04, 0.6, 0.06, 0.02), Math.sin(a) * 1.38, 0.42, Math.cos(a) * 0.73, 0, a), C); }
      break;
    }
    case 'curve': case 'longcurve': case 'scallop': {
      const r = o.style === 'longcurve' ? 3.6 : 1.9, a = o.style === 'longcurve' ? 1.1 : 1.3;
      // build around centre (0,0,r) so the sofa sits at the origin
      const zc = r - 0.4;
      p.add(T(prism(arcShape(r - 0.85, r, PI - a / 2, PI + a / 2, 48), SH - 0.08, 0.08, 0.04), 0, 0, zc), C);
      const n = o.style === 'scallop' ? 5 : Math.round(r * a / 0.32);
      for (let i = 0; i < n; i++) {
        const t0 = PI - a / 2 + (a * i) / n, t1 = t0 + a / n, hh = o.style === 'scallop' ? 0.78 + 0.12 * Math.sin(((i + 0.5) / n) * PI) : 0.8;
        p.add(T(prism(arcShape(r - 0.22, r, t0 + 0.005, t1 - 0.005, 8), hh - 0.08, 0.08, 0.05, 12), 0, 0, zc), C);
      }
      p.add(T(prism(arcShape(r - 0.84, r - 0.01, PI - a / 2, PI + a / 2, 48), 0.08, 0, 0), 0, 0, zc), finish(o.legs === 'gold' ? 'black' : 'black'));
      break;
    }
    case 'channel': straight(2.2, 0.9, 0.85, true, 7); break;
    case 'classic': straight(2.1, 0.9, 0.85, true, 0); for (const s of [-1, 1]) p.add(T(cyl(0.14, 0.14, 0.9, 20), s * 1.0, 0.62, 0, PI / 2), C); break;
    case 'modular': for (let i = 0; i < 3; i++) { p.add(block(0.9, SH, 0.95, -0.92 + i * 0.92, 0, 0, 0.12), C); p.add(block(0.9, 0.42, 0.25, -0.92 + i * 0.92, SH, -0.35, 0.1), C); } break;
    case 'cloud': p.add(block(2.1, SH, 1.0, 0, 0, 0, 0.2), C); p.add(block(2.1, 0.45, 0.32, 0, SH - 0.05, -0.34, 0.16), C); for (const s of [-1, 1]) p.add(block(0.32, 0.3, 1.0, s * 0.89, SH - 0.05, 0, 0.15), C); break;
    case 'chaise': case 'daybed': {
      straight(2.0, 0.85, o.style === 'daybed' ? 0.55 : 0.88, o.style !== 'daybed', 0, false);
      for (const s of [-1, 1]) p.add(T(box(0.06, 0.35, 0.06), s * 0.85, 0.06, 0.3, 0, 0, s * 0.5), finish('gold'));
      break;
    }
    case 'louis': case 'sculpt': {
      p.add(block(1.9, SH - 0.2, 0.8, 0, 0.2, 0, 0.05), C);
      p.add(block(1.75, 0.12, 0.62, 0, SH - 0.12, 0.06, 0.05), C);
      const bs = new THREE.Shape(); bs.moveTo(-0.95, 0); bs.lineTo(0.95, 0); bs.bezierCurveTo(0.95, 0.4, 0.5, 0.65, 0, 0.6); bs.bezierCurveTo(-0.5, 0.65, -0.95, 0.4, -0.95, 0);
      p.add(T(slab(bs, 0.15, 0.04, 24), 0, SH, -0.33), C);
      if (o.style === 'louis') { p.add(T(slab(bs, 0.04, 0.01, 24), 0, SH, -0.42, 0, 0, 0, 1.04, 1.05, 1), finish('white')); for (const [x, z] of [[-0.85, 0.32], [0.85, 0.32], [-0.85, -0.32], [0.85, -0.32]]) p.add(T(lathe(PROFILES.turned, 0.04, 0.22, 12), x, 0, z), finish('white')); }
      else for (const s of [-1, 1]) p.add(block(0.2, 0.55, 0.8, s * 0.88, 0.2, 0, 0.09), C);
      for (const s of [-1, 1]) p.add(T(cyl(0.12, 0.12, 0.7, 18), s * 0.88, SH + 0.12, 0, PI / 2), C);
      break;
    }
    case 'set': case 'louisset': case 'woodset': case 'rattanset': {
      if (o.style === 'set') { p.add(block(2.1, SH, 0.9, 0, 0, 0, 0.1), C); channelsBack(p, C, 2.1, 0.9); }
      else straight(2.0, 0.85, 0.9, true, 0, true);
      if (o.style === 'woodset' || o.style === 'rattanset') { const W = finish(o.style === 'rattanset' ? 'rattan' : 'oak'); p.add(block(2.1, 0.1, 0.95, 0, 0.08, 0, 0.01), W); for (const s of [-1, 1]) p.add(block(0.08, 0.62, 0.95, s * 1.05, 0.08, 0, 0.01), W); }
      armchair(-1.75, 1.0, PI / 2.6); armchair(1.75, 1.0, -PI / 2.6);
      coffee(0, 1.2, o.style === 'louisset' ? 'carved' : o.style === 'set' ? 'drum' : 'slab', o.style === 'woodset' ? 'oak' : o.style === 'rattanset' ? 'rattan' : 'white');
      break;
    }
    default: straight(2.0);
  }
}
function channelsBack(p, C, w, d) { for (let i = 0; i < 8; i++) p.add(block(w / 8 - 0.01, 0.48, 0.22, -w / 2 + (w / 8) * (i + 0.5), 0.4, -d / 2 + 0.11, 0.08), C); for (const s of [-1, 1]) p.add(T(flute(cyl(0.3, 0.3, 0.75, 32), 12, 0.06), s * (w / 2 - 0.1), 0.375, 0), C); }

function poufBuild(p, o) {
  const C = fabric(o.color || 'cream');
  switch (o.style) {
    case 'cube': p.add(block(0.45, 0.45, 0.45, 0, 0, 0, 0.06), C); break;
    case 'stacked': for (let i = 0; i < 4; i++) p.add(T(torus(0.17, 0.065, 12, 32), 0, 0.065 + i * 0.115, 0, PI / 2), C); p.add(T(cyl(0.2, 0.2, 0.44, 24), 0, 0.22, 0), C); break;
    case 'tassel': p.add(T(lathe([[0, 0], [1, 0], [1.02, 0.5], [1, 1], [0, 1]], 0.22, 0.42, 32), 0, 0, 0), C); p.add(T(flute(cyl(0.235, 0.24, 0.12, 64), 60, 0.12), 0, 0.06, 0), C); break;
    case 'goldbase': p.add(T(lathe([[0, 0], [1, 0], [1.03, 0.5], [1, 1], [0, 1]], 0.22, 0.34, 32), 0, 0.12, 0), C); p.add(T(cyl(0.2, 0.22, 0.12, 32), 0, 0.06, 0), finish('gold')); break;
    case 'chair': { const g = new Parts(); chairBuild(g, { style: 'tub', frame: 'gold', seat: o.color }); for (const x of g.build()) p.add(x.geom, x.mat, x.color); break; }
    default: p.add(T(lathe([[0, 0], [1, 0], [1.03, 0.1], [1.04, 0.5], [1.03, 0.9], [0.95, 1], [0, 1]], 0.22, 0.44, 36), 0, 0, 0), C);
  }
}
function barBuild(p, o) {
  const C = finish(o.color || 'white'), H = 1.1;
  const top = finish(o.color === 'black' ? 'black' : o.color === 'walnut' ? 'walnut' : 'marble');
  switch (o.style) {
    case 'curved': {
      const r = 2.2, a = 1.4, zc = r - 0.3;
      p.add(T(prism(arcShape(r - 0.6, r, PI - a / 2, PI + a / 2, 48), H - 0.05, 0, 0.01), 0, 0, zc), C);
      p.add(T(prism(arcShape(r - 0.62, r + 0.05, PI - a / 2 - 0.02, PI + a / 2 + 0.02, 48), 0.05, H - 0.05, 0.01), 0, 0, zc), top);
      for (let i = 0; i < 9; i++) { const t = PI - a / 2 + a * (i + 0.5) / 9; p.add(T(box(0.04, H - 0.2, 0.03), Math.sin(t) * (r + 0.005), H / 2, Math.cos(t) * (r + 0.005) + zc, 0, t), C); }
      break;
    }
    case 'grid': {
      p.add(block(2.4, H - 0.05, 0.7, 0, 0, 0, 0.01), finish('glass'));
      for (let i = 0; i <= 6; i++) { p.add(block(0.05, H - 0.05, 0.72, -1.2 + i * 0.4, 0, 0), C); }
      for (let j = 0; j <= 3; j++) p.add(block(2.45, 0.05, 0.72, 0, j * (H - 0.1) / 3, 0), C);
      p.add(block(2.5, 0.05, 0.8, 0, H - 0.05, 0, 0.01), finish('white'));
      break;
    }
    case 'wood': p.add(block(2.2, H - 0.05, 0.7, 0, 0, 0, 0.01), finish('walnut')); for (let i = 0; i < 10; i++) p.add(block(0.2, H - 0.25, 0.02, -0.98 + i * 0.218, 0.1, 0.36), finish('walnut')); p.add(block(2.3, 0.05, 0.8, 0, H - 0.05, 0, 0.01), finish('walnut')); break;
    default: { // panel
      p.add(block(3.0, H - 0.05, 0.7, 0, 0, 0, 0.01), C);
      for (let i = 0; i < 4; i++) p.add(block(0.62, 0.65, 0.02, -1.1 + i * 0.73, 0.2, 0.355, 0.01), C);
      for (const s of [-1, 1]) p.add(block(0.2, H + 0.05, 0.8, s * 1.5, 0, 0, 0.01), C);
      p.add(block(3.1, 0.05, 0.8, 0, H - 0.05, 0, 0.01), top);
    }
  }
}

// ---------------------------------------------------------------- table settings
function chargerBuild(p, o) {
  const it = byId[o.id] || {}, s = it.opts || {};
  const R = 0.165;
  const n = 160, rings = 6, style = s.style || 'rim';
  const edge = (a) => {
    switch (style) {
      case 'scallop': case 'petal': return 1 + 0.04 * Math.cos(a * (style === 'petal' ? 14 : 18));
      case 'ruffle': case 'flower': return 1 + 0.03 * Math.sin(a * 36);
      case 'sunburst': case 'swirl': case 'baroque': return 1 + 0.02 * Math.sin(a * 48);
      default: return 1;
    }
  };
  const relief = (r, a) => {
    if (r < 0.62) return 0;
    switch (style) {
      case 'beaded': return 0.003 * Math.max(0, Math.sin(a * 60)) * Math.sin(Math.min(1, (r - 0.62) / 0.38) * PI);
      case 'sunburst': return 0.004 * Math.abs(Math.sin(a * 48)) * (r - 0.62);
      case 'swirl': return 0.004 * Math.abs(Math.sin(a * 24 + r * 12));
      case 'baroque': case 'lace': return 0.003 * Math.abs(Math.sin(a * 30) * Math.sin(r * 30));
      default: return 0.006 * Math.sin(((r - 0.62) / 0.38) * PI);
    }
  };
  const pos = [], idx = [];
  pos.push(0, 0.004, 0);
  for (let j = 1; j <= rings; j++) {
    const t = j / rings;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI, r = t * R * edge(a);
      pos.push(Math.sin(a) * r, 0.004 + (t > 0.62 ? (t - 0.62) * 0.025 : 0) + relief(t, a), Math.cos(a) * r);
    }
  }
  for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
  for (let j = 1; j < rings; j++) for (let i = 0; i < n; i++) { const a = 1 + (j - 1) * n + i, b = 1 + (j - 1) * n + ((i + 1) % n), c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const col = s.color || 'gold';
  const M = ['gold', 'silver', 'champagne', 'mirror'].includes(col) ? finish(col) : col === 'clear' ? ['glass', null] : col === 'pearl' ? finish('pearl') : col === 'natural' ? finish('rattan') : ['white', 'ivory', 'black'].includes(col) || style === 'china' ? ['ceramic', col === 'black' ? '#151515' : col === 'blue' ? '#e8eef7' : COLORS[col] || '#f6f2ea'] : ['blue', 'navy'].includes(col) && style !== 'china' ? ['ceramic', col === 'navy' ? '#16245c' : '#1f3f9c'] : ['tintglass', COLORS[col] || col];
  p.add(g, M);
  if (s.rim) p.add(T(torus(R * 0.98, 0.003, 4, 64), 0, 0.012, 0, PI / 2), finish(s.rim));
  if (style === 'china') p.add(T(torus(R * 0.8, 0.012, 3, 48), 0, 0.009, 0, PI / 2, 0, 0, 1, 1, 0.2), ['ceramic', '#2f4f8a']);
  // dinner plate + folded napkin + cutlery
  p.add(T(lathe([[0, 0], [0.75, 0], [0.82, 0.25], [1, 1], [0.98, 1.1], [0.72, 0.35], [0, 0.35]], 0.135, 0.02, 48), 0, 0.012, 0), ['ceramic', '#fbf9f4']);
  p.add(T(box(0.11, 0.025, 0.16, 0.01), 0, 0.044, 0, 0, 0.6), ['linen', COLORS[o.napkin] || o.napkin || '#f3efe7']);
  const cut = finish(o.cutlery || 'gold');
  p.add(block(0.012, 0.004, 0.2, 0.2, 0.002, 0.0), cut); p.add(block(0.012, 0.004, 0.2, 0.225, 0.002, 0.0), cut);
  p.add(block(0.014, 0.004, 0.21, -0.2, 0.002, 0.0), cut);
}
function glassBuild(p, o) {
  const it = byId[o.id] || {}, s = it.opts || {};
  const col = s.color || 'clear';
  const M = col === 'clear' || col === 'white' ? ['glass', null] : ['tintglass', col === 'amber' ? '#d6a75a' : COLORS[col] || col];
  const stem = s.style === 'gold' ? finish('gold') : M;
  const prof = s.style === 'crystal' ? [[0.32, 0], [0.04, 0.03], [0.04, 0.45], [0.5, 0.6], [0.55, 0.8], [0.52, 1]] : [[0.35, 0], [0.05, 0.03], [0.05, 0.42], [0.55, 0.55], [0.62, 0.78], [0.52, 1]];
  const g = (x, z, sc) => {
    p.add(T(lathe(prof.slice(0, 3), 0.07, 0.2, 16), x, 0, z, 0, 0, 0, sc), stem);
    p.add(T(lathe(prof.slice(2), 0.07, 0.2, s.style === 'faceted' || s.style === 'crystal' ? 10 : 20), x, 0, z, 0, 0, 0, sc), M);
  };
  g(0, 0, 1); g(0.08, 0.07, 0.85);
}
// Flowers: rose heads as little lathe cups, coloured per vertex, merged with leaves.
function rose(r) {
  const g = lathe([[0, -0.6], [0.55, -0.45], [0.95, -0.05], [1, 0.35], [0.8, 0.5], [0.45, 0.25], [0.3, 0.45], [0, 0.3]], r, r, 9);
  return flute(g, 5, 0.15);
}
function bouquet(p, set, n, rx, ry, rz, cx, cy, cz, seed, leaves = true, hemisphere = true) {
  const cols = FLOWER_SETS[set] || FLOWER_SETS.white, R = rng(seed);
  for (let i = 0; i < n; i++) {
    let x, y, z;
    do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; } while (x * x + y * y + z * z > 1);
    if (hemisphere) y = Math.abs(y);
    const len = Math.hypot(x, y, z) || 1;
    const px = cx + (x / len) * rx * (0.75 + 0.25 * R()), py = cy + (y / len) * ry * (0.75 + 0.25 * R()), pz = cz + (z / len) * rz * (0.75 + 0.25 * R());
    const size = 0.035 + R() * 0.03;
    const g = rose(size);
    const dir = new THREE.Vector3(px - cx, py - cy + ry * 0.2, pz - cz).normalize();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    g.translate(px, py, pz);
    p.add(g, 'flower', null, cols[Math.floor(R() * cols.length)]);
    if (leaves && i % 3 === 0) {
      const lf = new THREE.PlaneGeometry(0.05, 0.11, 1, 2);
      lf.rotateX(-0.9); lf.rotateY(R() * PI * 2); lf.translate(px * 1.02, py - size, pz * 1.02);
      p.add(lf, 'leaf');
    }
  }
}
function centerpieceBuild(p, o) {
  const set = o.flower || 'white';
  switch (o.style) {
    case 'high': {
      p.add(T(lathe([[0, 0], [1, 0], [1, 0.02], [0.18, 0.08], [0.12, 0.5], [0.18, 0.92], [0.9, 0.98], [0.9, 1], [0, 1]], 0.16, 0.75, 24), 0, 0, 0), finish(o.stand || 'gold'));
      bouquet(p, set, 90, 0.32, 0.26, 0.32, 0, 0.82, 0, 5, true, false);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; p.add(tube([[Math.sin(a) * 0.2, 0.8, Math.cos(a) * 0.2], [Math.sin(a) * 0.38, 0.62, Math.cos(a) * 0.38], [Math.sin(a) * 0.42, 0.45, Math.cos(a) * 0.42]], 0.008, 8, 4), 'leaf'); }
      break;
    }
    case 'lamp': { // a small cordless table lamp
      const M = finish(o.stand || 'gold');
      p.add(T(cyl(0.07, 0.08, 0.015, 24), 0, 0.0075, 0), M); p.add(T(cyl(0.012, 0.012, 0.2, 10), 0, 0.115, 0), M);
      p.add(T(cyl(0.07, 0.11, 0.13, 24, true), 0, 0.27, 0), 'led'); p.add(T(cyl(0.07, 0.07, 0.004, 24), 0, 0.336, 0), M);
      bouquet(p, set, 14, 0.2, 0.04, 0.2, 0, 0, 0, 6);
      break;
    }
    case 'candles': {
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * 2 * PI + 0.3, r = i ? 0.17 : 0, h = [0.32, 0.2, 0.25, 0.15, 0.22][i];
        const x = i ? Math.sin(a) * r : 0, z = i ? Math.cos(a) * r : 0;
        p.add(T(cyl(0.05, 0.05, h, 20, true), x, h / 2, z), ['glass', null]);
        p.add(T(cyl(0.03, 0.03, h * 0.5, 16), x, h * 0.25, z), 'wax');
        p.add(T(sphere(0.008, 6, 6), x, h * 0.5 + 0.012, z, 0, 0, 0, 1, 2, 1), 'flame');
      }
      bouquet(p, set, 22, 0.3, 0.05, 0.3, 0, 0, 0, 9);
      break;
    }
    case 'candelabra': {
      const M = finish(o.stand || 'silver');
      p.add(T(lathe(PROFILES.baluster, 0.08, 0.5, 20), 0, 0, 0), M);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2; p.add(tube([[0, 0.45, 0], [Math.sin(a) * 0.12, 0.42, Math.cos(a) * 0.12], [Math.sin(a) * 0.2, 0.52, Math.cos(a) * 0.2]], 0.01, 10, 6), M); p.add(T(cyl(0.012, 0.012, 0.18, 10), Math.sin(a) * 0.2, 0.61, Math.cos(a) * 0.2), 'wax'); p.add(T(sphere(0.008, 6, 6), Math.sin(a) * 0.2, 0.715, Math.cos(a) * 0.2, 0, 0, 0, 1, 2, 1), 'flame'); }
      p.add(T(cyl(0.012, 0.012, 0.2, 10), 0, 0.6, 0), 'wax'); p.add(T(sphere(0.008, 6, 6), 0, 0.715, 0, 0, 0, 0, 1, 2, 1), 'flame');
      bouquet(p, set, 30, 0.22, 0.08, 0.22, 0, 0.02, 0, 4);
      break;
    }
    case 'garland': { // one 1.3 m length of a flower garland with candles in glass, laid end to end down a long table
      const L = o.len || 1.3;
      for (let i = 0; i < 5; i++) bouquet(p, set, 26, L * 0.13, 0.1, 0.15, L * ((i + 0.5) / 5 - 0.5), 0.01, Math.sin(i * 2.1) * 0.03, 11 + i);
      for (const [x, z, h] of [[-0.42, 0.2, 0.26], [-0.12, -0.21, 0.32], [0.16, 0.21, 0.22], [0.44, -0.2, 0.28]]) {
        const X = x * L / 1.3;
        p.add(T(cyl(0.045, 0.045, h, 20, true), X, h / 2, z), ['glass', null]);
        p.add(T(cyl(0.028, 0.028, h * 0.55, 16), X, h * 0.275, z), 'wax');
        p.add(T(sphere(0.008, 6, 6), X, h * 0.55 + 0.012, z, 0, 0, 0, 1, 2, 1), 'flame');
      }
      break;
    }
    default: { // low
      p.add(T(lathe([[0, 0], [0.6, 0], [0.7, 0.1], [1, 0.7], [1, 1], [0.92, 1], [0, 0.4]], 0.14, 0.1, 24), 0, 0, 0), finish(o.stand || 'gold'));
      bouquet(p, set, 46, 0.3, 0.18, 0.3, 0, 0.08, 0, 3);
    }
  }
}


// ---------------------------------------------------------------- draping
const DRAPE_MAT = { satin: 'dsatin', velvet: 'dvelvet', chiffon: 'dchiffon' };
const colorOf = (c, def) => COLORS[c] || c || def;
const hash = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// A pleated fabric panel from the floor (or a hem line) up to y = h. Each fold has its own depth, the folds open up
// towards the floor and the hem pools a little. o.pinch(v) narrows it towards o.anchor (tie-backs); o.hem(u) lifts the hem.
function pleatPanel(w, h, folds, amp, o = {}) {
  const nx = Math.max(24, Math.round(folds * 10)), g = new THREE.PlaneGeometry(w, h, nx, 30), a = g.attributes.position, seed = o.seed || 1;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), u = (x + w / 2) / w, v = (y + h / 2) / h;
    const ph = u * folds, k = Math.floor(ph), f = ph - k, depth = 0.65 + 0.7 * hash(k + seed * 17);
    let X = x, Z = amp * depth * Math.sin(f * PI * 2) * (0.5 + 0.5 * (1 - v)) + amp * 0.25 * Math.sin(u * folds * 0.37 * PI * 2 + seed);
    if (o.pinch) { const kk = o.pinch(v); X = o.anchor + (x - o.anchor) * kk; Z *= 1 + (1 - kk) * 1.8; }
    const y0 = o.hem ? o.hem(u) : 0;
    let Y = y0 + v * (h - y0);
    if (!o.hem && o.puddle !== false && v < 0.05) { const t = (0.05 - v) / 0.05; Z += t * t * 0.22; Y = Math.max(0.004, Y - t * 0.06); }
    a.setXYZ(i, X, Y, Z);
  }
  g.computeVertexNormals(); return g;
}
// Austrian / festoon: rows of soft puffs gathered on vertical cords, with a scalloped hem.
function austrianPanel(w, h, cols, rows, amp) {
  const g = new THREE.PlaneGeometry(w, h, cols * 16, rows * 14), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), u = Math.min(1, Math.max(0, (x + w / 2) / w)), v = Math.min(1, Math.max(0, (y + h / 2) / h)), cu = (u * cols) % 1, s = Math.max(0, Math.sin(PI * cu));
    const row = (1 - v) * rows, rf = row % 1;
    const Y = 0.45 + v * (h - 0.45) - 0.38 * s * Math.pow(1 - v, 0.8) - 0.1 * s * Math.sin(PI * rf);
    const Z = amp * Math.pow(s, 0.7) * (0.35 + 0.65 * Math.sin(PI * rf)) * (0.6 + 0.4 * (1 - v)) + 0.012 * Math.sin(u * w / 0.07 * PI * 2);
    a.setXYZ(i, x, Y, Z);
  }
  g.computeVertexNormals(); return g;
}
// A hanging fabric band from (x0,z0) to (x1,z1) at height y, sagging in the middle, wide in the middle and gathered at the ends.
function swagBand(x0, z0, x1, z1, y, sag, width, gather = 0.2, fan = false) {
  const L = Math.hypot(x1 - x0, z1 - z0), g = new THREE.PlaneGeometry(1, 1, 40, 6), a = g.attributes.position;
  const dx = (x1 - x0) / L, dz = (z1 - z0) / L;
  for (let i = 0; i < a.count; i++) {
    const u = a.getX(i) + 0.5, t = a.getY(i), s = Math.sin(PI * u);
    const wd = width * (fan ? gather + (1 - gather) * u : gather + (1 - gather) * s), off = t * wd;
    const yy = y - sag * s - 0.12 * s * (1 - 4 * t * t) + 0.03 * Math.sin(u * 37 + t * 9) * s;
    a.setXYZ(i, x0 + dx * L * u - dz * off, yy, z0 + dz * L * u + dx * off);
  }
  g.computeVertexNormals(); return g;
}
// A vertical swag on a wall: from (x0, y0) to (x1, y1), hanging in front of it at z, dipping by sag.
function wallSwag(x0, y0, x1, y1, z, sag, width, gather = 0.3) {
  const g = new THREE.PlaneGeometry(1, 1, 36, 6), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const u = a.getX(i) + 0.5, t = a.getY(i), s = Math.sin(PI * u), wd = width * (gather + (1 - gather) * s);
    const X = x0 + (x1 - x0) * u, Y = y0 + (y1 - y0) * u - sag * s + t * wd - 0.05 * s * (1 - 4 * t * t);
    a.setXYZ(i, X, Y, z + 0.1 * s + 0.06 * s * (1 - 4 * t * t) + 0.02 * Math.sin(u * 31 + t * 7));
  }
  g.computeVertexNormals(); return g;
}
// A diagonal sash across a backdrop, from (ax,ay) to (bx,by), billowing out from the wall.
function sash(ax, ay, bx, by, z, width) {
  const L = Math.hypot(bx - ax, by - ay), px = -(by - ay) / L, py = (bx - ax) / L;
  const g = new THREE.PlaneGeometry(1, 1, 40, 6), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const u = a.getX(i) + 0.5, t = a.getY(i), s = Math.sin(PI * u), wd = width * (0.25 + 0.75 * s);
    a.setXYZ(i, ax + (bx - ax) * u + px * t * wd, ay + (by - ay) * u + py * t * wd, z + 0.18 * s + 0.05 * s * (1 - 4 * t * t) + 0.02 * Math.sin(u * 29 + t * 5));
  }
  g.computeVertexNormals(); return g;
}
function fairyDots(p, pts) { for (const [x, y, z] of pts) p.add(T(sphere(0.018, 6, 4), x, y, z), 'cled'); }
function curtainLights(p, w, h, z, x0 = -w / 2) {
  const pts = [];
  for (let x = x0 + 0.2; x < x0 + w; x += 0.35) for (let y = h - 0.3; y > 0.4; y -= 0.38) pts.push([x + Math.sin(y * 5) * 0.03, y, z]);
  fairyDots(p, pts);
}
export function drapeDepth(o) { const span = ((o.arc || 140) * PI) / 180; return o.style === 'curved' ? (o.w || 6) / (2 * Math.sin(span / 2)) * (1 - Math.cos(span / 2)) : 0.4; }
function drapeBuild(p, o) {
  const w = o.w || 6, h = o.h || 5, col = colorOf(o.color, COLORS.navy), col2 = colorOf(o.color2, '#f4f1ea'), M = DRAPE_MAT[o.fabric] || 'dsatin';
  const pitch = o.fabric === 'velvet' ? 0.3 : o.fabric === 'chiffon' ? 0.2 : 0.24, folds = Math.max(4, Math.round(w / pitch));
  const amp = o.fabric === 'chiffon' ? 0.04 : 0.055, st = o.style || 'straight';
  const rod = finish(o.rod || 'gold');
  const valance = (z, c = col, mt = M) => { const n = Math.max(2, Math.round(w / 1.8)); for (let i = 0; i < n; i++) { const x0 = -w / 2 + i * w / n; p.add(wallSwag(x0, h - 0.05, x0 + w / n, h - 0.05, z, 0.5, 0.45), [mt, c]); } };
  switch (st) {
    case 'tieback': {
      // a sheer layer behind and two heavy panels tied back to the sides
      p.add(T(pleatPanel(w, h, folds * 1.3, 0.035, { seed: 3 }), 0, 0, -0.1), ['dchiffon', col2]);
      for (const s of [-1, 1]) {
        const pin = (v) => (v < 0.34 ? 0.4 + (0.34 - v) * 1.2 : 0.4 + (v - 0.34) / 0.66 * 0.6);
        p.add(T(pleatPanel(w / 2, h, folds / 2, amp, { anchor: s * w / 4, pinch: pin, seed: s + 5 }), s * w / 4, 0, 0.02), [M, col]);
        p.add(T(torus(0.09, 0.025, 6, 16), s * (w / 2 - w * 0.2), h * 0.34, 0.14, 0, PI / 2, 0, 1.6, 1, 1), finish('gold'));
      }
      valance(0.16);
      break;
    }
    case 'austrian': p.add(austrianPanel(w, h, Math.max(2, Math.round(w / 1.1)), Math.max(4, Math.round(h / 0.75)), 0.11), [M, col]); break;
    case 'crisscross': {
      p.add(pleatPanel(w, h, folds, amp), [M, col]);
      const z = 0.12;
      p.add(sash(-w / 2 + 0.1, h - 0.1, w / 2 - 0.2, h * 0.08, z, Math.min(1.4, w * 0.22)), ['dchiffon', col2]);
      p.add(sash(w / 2 - 0.1, h - 0.1, -w / 2 + 0.2, h * 0.08, z + 0.05, Math.min(1.4, w * 0.22)), ['dchiffon', col2]);
      const cx = 0, cy = h - 0.1 + (h * 0.08 - h + 0.1) * 0.5;
      p.add(T(torus(0.16, 0.035, 8, 24), cx, cy, z + 0.32), finish('gold'));
      valance(0.18, col2, 'dchiffon');
      break;
    }
    case 'layered': {
      // solid fabric behind, a sheer layer in front gathered into panels, swags on top
      p.add(pleatPanel(w, h, folds, amp, { seed: 2 }), [M, col]);
      const n = Math.max(2, Math.round(w / 1.6)), pw = w / n;
      for (let i = 0; i < n; i++) {
        const cx = -w / 2 + pw * (i + 0.5), pin = (v) => (v < 0.45 ? 0.55 + (0.45 - v) * 0.9 : 0.55 + (v - 0.45) / 0.55 * 0.45);
        p.add(T(pleatPanel(pw, h, Math.round(pw / 0.12), 0.035, { anchor: 0, pinch: pin, seed: i + 9 }), cx, 0, 0.12), ['dchiffon', col2]);
      }
      valance(0.2, col);
      break;
    }
    case 'waterfall': {
      // cascading tails (jabots) at the sides and between them deep swags in the second colour
      p.add(pleatPanel(w, h, folds, amp, { seed: 4 }), [M, col]);
      const jw = Math.min(1.1, w * 0.16), jh = h * 0.62, n = Math.max(1, Math.round(w / 3));
      const xs = Array.from({ length: n + 1 }, (_, i) => -w / 2 + jw / 2 + i * (w - jw) / n);
      for (let i = 0; i < n; i++) p.add(wallSwag(xs[i], h - 0.1, xs[i + 1], h - 0.1, 0.18, 0.9, 0.8, 0.25), ['dsatin', col2]);
      for (const x of xs) p.add(T(pleatPanel(jw, jh, 5, 0.07, { hem: (u) => jh * 0.45 * Math.abs(u - 0.5) * 2, seed: x }), x, h - jh, 0.24), ['dsatin', col2]);
      break;
    }
    case 'curved': {
      // a curved backdrop that wraps around the couple / the stage
      const span = ((o.arc || 140) * PI) / 180, R = w / (2 * Math.sin(span / 2)), L = R * span;
      const g = pleatPanel(L, h, Math.round(L / pitch), amp, { seed: 6 }), a = g.attributes.position;
      for (let i = 0; i < a.count; i++) { // bend along a circle whose centre is in front: the middle at the back, the ends forward
        const th = a.getX(i) / R, zz = a.getZ(i);
        a.setXYZ(i, (R - zz) * Math.sin(th), a.getY(i), R * (1 - Math.cos(th)) + zz * Math.cos(th));
      }
      g.computeVertexNormals();
      p.add(g, [M, col]);
      const pts = []; for (let k = 0; k <= 24; k++) { const th = -span / 2 + span * k / 24; pts.push([R * Math.sin(th), h, R * (1 - Math.cos(th))]); }
      p.add(tube(pts, 0.03, 48, 6), rod);
      if (o.lights === true || o.lights === 'on') { const d = []; for (let k = 1; k < 30; k++) { const th = -span / 2 + span * k / 30; for (let y = h - 0.3; y > 0.4; y -= 0.38) d.push([(R - 0.12) * Math.sin(th), y, R * (1 - Math.cos(th)) + 0.12 * Math.cos(th)]); } fairyDots(p, d); }
      return;
    }
    case 'swag': p.add(pleatPanel(w, h, folds, amp), [M, col]); valance(0.15); break;
    default: p.add(pleatPanel(w, h, folds, amp), [M, col]);
  }
  p.add(block(w + 0.1, 0.06, 0.06, 0, h - 0.03, 0), rod);
  if (o.lights === true || o.lights === 'on') curtainLights(p, w, h, st === 'tieback' ? -0.02 : 0.16);
}
// A pillar wrapped in pleated fabric with a spiral sash and a crown of flowers.
function drapeColBuild(p, o) {
  const h = o.h || 3, r = 0.32, col = colorOf(o.color, COLORS.navy), col2 = colorOf(o.color2, COLORS.white), M = DRAPE_MAT[o.fabric] || 'dsatin';
  const g = new THREE.CylinderGeometry(r, r, h, 96, 20, true), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i), ang = Math.atan2(z, x), v = (y + h / 2) / h;
    const rr = r + 0.03 * Math.sin(ang * 14) * (0.6 + 0.4 * (1 - v)) + (v < 0.06 ? (0.06 - v) * 2.5 : 0);
    a.setXYZ(i, Math.cos(ang) * rr, y + h / 2, Math.sin(ang) * rr);
  }
  g.computeVertexNormals(); p.add(g, [M, col]);
  if (o.sash !== 'none') { // a wide ribbon of fabric spiralling down the pillar
    const rg = new THREE.PlaneGeometry(1, 1, 160, 6), ra = rg.attributes.position;
    for (let i = 0; i < ra.count; i++) {
      const t = ra.getX(i) + 0.5, sv = ra.getY(i), ang = t * PI * 4.5, rr = r + 0.05 + 0.05 * Math.cos(PI * sv) + 0.015 * Math.sin(t * 60);
      ra.setXYZ(i, Math.cos(ang) * rr, h * (0.92 - t * 0.8) + sv * 0.34, Math.sin(ang) * rr);
    }
    rg.computeVertexNormals(); p.add(rg, ['dsatin', col2]);
  }
  p.add(T(torus(r + 0.04, 0.03, 8, 40), 0, h, 0, PI / 2), finish('gold'));
  p.add(T(cyl(r + 0.06, r + 0.06, 0.06, 40), 0, 0.03, 0), finish('gold'));
  if (o.flower && o.flower !== 'none') bouquet(p, o.flower, 40, 0.45, 0.3, 0.45, 0, h, 0, 31, true, false);
}
function ceilDrapeBuild(p, o) {
  const w = o.w || 12, d = o.d || 8, h = o.h || 5.4, col = colorOf(o.color, COLORS.blue);
  const M = 'cdrape:' + (o.fabric === 'satin' ? 'satin' : 'chiffon') + ':' + col, dots = [], lights = o.lights === true || o.lights === 'on';
  const sheet = (fn, nx, nz) => { const g = new THREE.PlaneGeometry(w, d, nx, nz), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = -a.getY(i); a.setXYZ(i, x, fn((x + w / 2) / w, (z + d / 2) / d), z); } g.computeVertexNormals(); return g; };
  switch (o.style) {
    case 'canopy': {
      // panels from a centre ring out to the edges, like a tent (a big ring frames a chandelier)
      const n = 16, per = 2 * (w + d), ring = o.ring || 0.6;
      for (let i = 0; i < n; i++) {
        let s = (i + 0.5) / n * per, x, z;
        if (s < w) { x = -w / 2 + s; z = -d / 2; } else if ((s -= w) < d) { x = w / 2; z = -d / 2 + s; } else if ((s -= d) < w) { x = w / 2 - s; z = d / 2; } else { s -= w; x = -w / 2; z = d / 2 - s; }
        const L = Math.hypot(x, z), cx = x / L * ring, cz = z / L * ring, sag = Math.min(1.2, L * 0.18);
        p.add(swagBand(cx, cz, x, z, h, sag, per / n * 1.02, 0.05, true), M);
        if (lights) for (let k = 1; k < 10; k++) { const u = k / 10; dots.push([cx + (x - cx) * u, h - sag * Math.sin(PI * u) - 0.1, cz + (z - cz) * u]); }
      }
      p.add(T(torus(ring, 0.05, 8, 48), 0, h, 0, PI / 2), finish('gold'));
      if (ring < 1) for (let k = 0; k < 24; k++) { const a = k / 24 * PI * 2; p.add(post(0.006, 0.5 + (k % 3) * 0.2, Math.cos(a) * ring * 0.8, h - 0.5 - (k % 3) * 0.2, Math.sin(a) * ring * 0.8, 6), 'crystal'); }
      break;
    }
    case 'billow': {
      // soft clouds: one sheet held up on a grid, puffing down between the points
      const cx = Math.max(1, Math.round(w / 3)), cz = Math.max(1, Math.round(d / 3)), sag = 0.7;
      p.add(sheet((u, v) => h - sag * Math.pow(Math.abs(Math.sin(PI * u * cx) * Math.sin(PI * v * cz)), 0.8), cx * 14, cz * 14), M);
      if (lights) for (let i = 0; i <= cx; i++) for (let j = 0; j <= cz; j++) { dots.push([-w / 2 + i * w / cx, h - 0.06, -d / 2 + j * d / cz]); for (let k = 1; k < 6; k++) dots.push([-w / 2 + i * w / cx, h - 0.06 - k * 0.2, -d / 2 + j * d / cz]); }
      break;
    }
    case 'waves': {
      // long ripples down the length of the room, held up every 2.5 m
      const n = Math.max(2, Math.round(d / 3)), sag = 1.3;
      p.add(sheet((u, v) => h - sag * Math.pow(Math.abs(Math.sin(PI * v * n)), 0.9) * (0.75 + 0.25 * Math.sin(PI * u)) + 0.04 * Math.sin(u * 23), 60, n * 12), M);
      if (lights) for (let j = 0; j <= n; j++) for (let k = 0; k <= 30; k++) dots.push([-w / 2 + w * k / 30, h - 0.05, -d / 2 + j * d / n]);
      break;
    }
    case 'border': {
      // festoon swags right round the edge of the ceiling with long tails at the corners
      const seg = 3;
      const edge = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / seg)); for (let i = 0; i < n; i++) { const a0 = i / n, a1 = (i + 1) / n; p.add(swagBand(x0 + (x1 - x0) * a0, z0 + (z1 - z0) * a0, x0 + (x1 - x0) * a1, z0 + (z1 - z0) * a1, h, 1.0, 0.95, 0.2), M); if (lights) for (let k = 1; k < 8; k++) { const u = k / 8; dots.push([x0 + (x1 - x0) * (a0 + (a1 - a0) * u), h - 1.0 * Math.sin(PI * u) - 0.12, z0 + (z1 - z0) * (a0 + (a1 - a0) * u)]); } } };
      edge(-w / 2, -d / 2, w / 2, -d / 2); edge(w / 2, -d / 2, w / 2, d / 2); edge(w / 2, d / 2, -w / 2, d / 2); edge(-w / 2, d / 2, -w / 2, -d / 2);
      for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) p.add(T(pleatPanel(1.0, 2.6, 6, 0.07, { hem: (u) => 0.5 * Math.abs(u - 0.5) * 2, puddle: false }), x, h - 2.6, z, 0, Math.atan2(-x, -z)), M);
      break;
    }
    default: {
      // parallel swags across the width of the room
      const n = Math.max(2, Math.round(d / 1.5));
      for (let i = 0; i < n; i++) {
        const z = -d / 2 + (i + 0.5) * d / n, sag = Math.min(1.4, w * 0.1);
        p.add(swagBand(-w / 2, z, w / 2, z, h, sag, d / n * 0.8, 0.25), M);
        if (lights) for (let k = 1; k < 24; k++) { const u = k / 24; dots.push([-w / 2 + w * u, h - sag * Math.sin(PI * u) - 0.1, z]); }
      }
    }
  }
  if (dots.length) fairyDots(p, dots);
  // outline on the floor, shown only in the plan and when looking down through the ceiling
  p.add(T(new THREE.PlaneGeometry(w, d), 0, 0.015, 0, -PI / 2), ['planfill', '#f6e7c8']);
  for (const [bw, bd, x, z] of [[w, 0.08, 0, -d / 2], [w, 0.08, 0, d / 2], [0.08, d, -w / 2, 0], [0.08, d, w / 2, 0]]) p.add(T(new THREE.PlaneGeometry(bw, bd), x, 0.02, z, -PI / 2), ['planmark', '#f6e7c8']);
}
// ---------------------------------------------------------------- decor & extras

// ---------------------------------------------------------------- made-to-order pieces
// Anything the catalog does not have is described as a list of simple solids (see customSpec in catalog.js):
// {s: shape, a, b, c: sizes in metres, x, y, z: centre, rx, ry, rz: degrees, m: material, k: colour}.
const CUSTOM_MAT = {
  matte: 'matte', gloss: 'lacquer', plastic: 'plastic', ceramic: 'ceramic', velvet: 'velvet', satin: 'satin', tinted_glass: 'tintglass',
  gold: 'gold', silver: 'silver', chrome: 'chrome', mirror: 'mirror', copper: 'copper', champagne_metal: 'champagne', black_iron: 'iron',
  glass: 'glass', acrylic: 'acrylic', crystal: 'crystal', dark_wood: 'walnut', light_wood: 'oak', marble: 'marble', pearl: 'pearl',
  glow: 'led', flame: 'flame', candle_wax: 'wax', leaves: 'foliage', chocolate: 'lacquer', water: 'tintglass',
};
const TINTED = new Set(['matte', 'gloss', 'plastic', 'ceramic', 'velvet', 'satin', 'tinted_glass', 'chocolate', 'water']);
function customBuild(p, o) {
  const D = PI / 180;
  (o.parts || []).forEach((q, i) => {
    const a = Math.max(0.004, q.a || 0.1), b = Math.max(0.004, q.b || 0.1), c = Math.max(0, q.c ?? a);
    const rx = (q.rx || 0) * D, ry = (q.ry || 0) * D, rz = (q.rz || 0) * D;
    if (q.s === 'flowers') { bouquet(p, FLOWER_SETS[q.k] ? q.k : 'white', Math.min(260, Math.max(12, Math.round(a * b * Math.max(c, 0.05) * 900 + (a + b + c) * 60))), a, b, Math.max(c, 0.03), q.x || 0, q.y || 0, q.z || 0, i + 7, true, false); return; }
    let g;
    if (q.s === 'box') g = box(a, b, Math.max(0.004, c), Math.min(a, b, c || a) > 0.12 ? 0.012 : 0);
    else if (q.s === 'cylinder') g = cyl(a, c, b, 32);
    else if (q.s === 'sphere') { g = sphere(1, 24, 16); g.scale(a, b, Math.max(0.004, c)); }
    else if (q.s === 'torus') { g = torus(a, Math.min(b, a), 10, 40); g.rotateX(PI / 2); }
    else return;
    const col = q.m === 'chocolate' ? '#4a2a18' : q.m === 'water' ? '#9fd0e8' : (COLORS[q.k] || (/^#[0-9a-f]{6}$/i.test(q.k || '') ? q.k : '#f3efe7'));
    p.add(T(g, q.x || 0, q.y || 0, q.z || 0, rx, ry, rz), [CUSTOM_MAT[q.m] || 'matte', TINTED.has(q.m) || !CUSTOM_MAT[q.m] ? col : null]);
  });
}

// ---------------------------------------------------------------- sound and moving lights
// Speakers: a small box on a tripod, a slim column on its own bass box (fills and delays), or the main stack:
// a short line array standing on two subwoofers. All face +z.
function speakerBuild(p, o) {
  const blk = finish('black'), gr = ['matte', '#2a2a2d'];
  if (o.type === 'array') {
    for (const y of [0, 0.57]) { p.add(block(1.1, 0.55, 0.78, 0, y, 0, 0.02), blk); p.add(block(1.0, 0.45, 0.02, 0, y + 0.05, 0.385), gr); }
    p.add(block(0.5, 0.06, 0.5, 0, 1.12, 0), blk);
    let y = 1.2, z = 0;
    for (let i = 0; i < 4; i++) {
      const a = (3 - i) * 0.09; // the top box looks furthest, the lowest tips down to the near tables
      p.add(T(box(0.78, 0.29, 0.44, 0.015), 0, y + 0.15, z, -a + 0.14), blk);
      p.add(T(box(0.7, 0.23, 0.02), 0, y + 0.15 + Math.sin(a - 0.14) * 0.22, z + 0.225, -a + 0.14), gr);
      y += 0.3; z += (1.5 - i) * 0.03;
    }
  } else if (o.type === 'column') {
    p.add(block(0.46, 0.52, 0.5, 0, 0, 0, 0.02), blk); p.add(block(0.38, 0.4, 0.02, 0, 0.06, 0.245), gr);
    p.add(post(0.018, 0.5, 0, 0.52, 0), blk);
    p.add(block(0.13, 1.05, 0.15, 0, 1.0, 0, 0.015), blk); p.add(block(0.09, 0.98, 0.012, 0, 1.035, 0.073), gr);
  } else {
    for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3; p.add(rod([0, 1.2, 0], [Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4], 0.012), blk); }
    p.add(post(0.02, 0.6, 0, 1.2, 0), blk); p.add(block(0.35, 0.55, 0.3, 0, 1.7, 0, 0.02), blk); p.add(block(0.29, 0.47, 0.012, 0, 1.74, 0.15), gr);
  }
}
// The architectural backdrop piece: an open black frame of shelves filled with candles in glass, greenery at its foot.
function candleWallBuild(p, o) {
  const w = o.w || 2.4, h = o.h || 4, dp = 0.5, blk = finish('black'), R = rng(Math.round(w * 10 + h));
  const cols = Math.max(2, Math.round(w / 0.8)), rows = Math.max(3, Math.round(h / 0.75));
  for (let i = 0; i <= cols; i++) for (const z of [-dp / 2, dp / 2]) p.add(post(0.016, h, -w / 2 + (w * i) / cols, 0, z, 6), blk);
  for (let j = 0; j <= rows; j++) {
    const y = (h * j) / rows;
    for (const z of [-dp / 2, dp / 2]) p.add(rod([-w / 2, y, z], [w / 2, y, z], 0.014, 6), blk);
    for (let i = 0; i <= cols; i++) { const x = -w / 2 + (w * i) / cols; p.add(rod([x, y, -dp / 2], [x, y, dp / 2], 0.012, 6), blk); }
    if (j === rows) break;
    if (j) p.add(block(w - 0.02, 0.012, dp - 0.02, 0, y, 0), ['glass', null]);
    for (let i = 0; i < cols; i++) {
      const cx = -w / 2 + (w * (i + 0.5)) / cols, n = 2 + Math.floor(R() * 3);
      for (let k = 0; k < n; k++) {
        const x = cx + (R() - 0.5) * (w / cols - 0.24), z = (R() - 0.5) * (dp - 0.2), ch = 0.16 + R() * 0.3;
        p.add(T(cyl(0.055, 0.055, ch, 16, true), x, y + 0.012 + ch / 2, z), ['glass', null]);
        p.add(T(cyl(0.034, 0.034, ch * 0.55, 12), x, y + 0.012 + ch * 0.275, z), 'wax');
        p.add(T(sphere(0.011, 6, 6), x, y + 0.012 + ch * 0.55 + 0.016, z, 0, 0, 0, 1, 2, 1), 'flame');
      }
    }
  }
  bouquet(p, o.flower || 'bluewhite', Math.round(26 * w), w * 0.5, 0.16, 0.3, 0, 0.05, dp / 2 + 0.12, 8);
}
// A moving-head light on a short truss totem. headAim gives where its lens is and which way it points.
export function headAim(o) {
  const h = o.h || 2, t = (o.tilt ?? 40) * PI / 180;
  return { from: [0, h + 0.3, 0], dir: [0, Math.cos(t), Math.sin(t)] };
}
function movingHeadBuild(p, o) {
  const h = o.h || 2, al = finish(o.finish === 'black' ? 'black' : 'silver'), blk = finish('black'), s = 0.145;
  p.add(block(0.6, 0.025, 0.6, 0, 0, 0), blk);
  for (const [a, b] of [[-s, -s], [s, -s], [s, s], [-s, s]]) p.add(post(0.022, h, a, 0, b, 8), al);
  for (let y = 0; y < h - 0.25; y += 0.5) for (const [a0, b0, a1, b1] of [[-s, -s, s, -s], [s, -s, s, s], [s, s, -s, s], [-s, s, -s, -s]]) p.add(rod([a0, y, b0], [a1, Math.min(h, y + 0.5), b1], 0.01, 6), al);
  p.add(block(0.4, 0.025, 0.4, 0, h, 0), blk);
  p.add(block(0.3, 0.1, 0.3, 0, h + 0.025, 0, 0.02), blk);
  for (const x of [-0.16, 0.16]) p.add(block(0.035, 0.3, 0.1, x, h + 0.12, 0, 0.01), blk);
  const { from, dir } = headAim(o), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir));
  const body = cyl(0.12, 0.105, 0.34, 18); body.applyQuaternion(q); body.translate(...from); p.add(body, blk);
  const lens = cyl(0.1, 0.1, 0.014, 18); lens.translate(0, 0.175, 0); lens.applyQuaternion(q); lens.translate(...from); p.add(lens, 'led');
}

// ---------------------------------------------------------------- dance-floor truss canopy
// A box-truss frame that stands around the dance floor: four towers, a ring of beams and a cross on top,
// moving-head lights on the beams, and a cloud of flowers with hanging strands and fairy lights over the middle.
export function trussHeads(o) {
  const w = o.w || 9, d = o.d || 9, h = o.h || 4.4, out = [];
  if (o.lights === 'off') return out;
  if (o.lights === 'few') { for (const [x, z] of [[0, -d / 2], [0, d / 2], [-w / 2, 0], [w / 2, 0]]) out.push([x * 0.999, h - 0.2, z * 0.999]); return out; } // one on the middle of each side
  const nx = Math.max(2, Math.round(w / 2.2)), nz = Math.max(2, Math.round(d / 2.2));
  for (let i = 0; i < nx; i++) { const x = -w / 2 + (w * (i + 0.5)) / nx; out.push([x, h - 0.2, -d / 2], [x, h - 0.2, d / 2]); }
  for (let i = 0; i < nz; i++) { const z = -d / 2 + (d * (i + 0.5)) / nz; out.push([-w / 2, h - 0.2, z], [w / 2, h - 0.2, z]); }
  return out; // [x, y, z] of each light; every one aims at the floor a third of the way to the centre
}
function bigBlooms(p, set, n, rx, ry, rz, cx, cy, cz, seed, size = 0.11) {
  const cols = FLOWER_SETS[set] || FLOWER_SETS.white, R = rng(seed);
  for (let i = 0; i < n; i++) {
    let x, y, z;
    do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; } while (x * x + y * y + z * z > 1 || x * x + y * y + z * z < 0.05);
    const len = Math.hypot(x, y, z), k = 0.8 + 0.2 * R();
    const px = cx + (x / len) * rx * k, py = cy + (y / len) * ry * k, pz = cz + (z / len) * rz * k;
    const g = rose(size * (0.7 + R() * 0.6));
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x / len, y / len - 0.25, z / len).normalize()));
    g.translate(px, py, pz);
    p.add(g, 'flower', null, cols[Math.floor(R() * cols.length)]);
    if (i % 4 === 0) { const lf = new THREE.PlaneGeometry(size * 1.3, size * 2.6, 1, 2); lf.rotateX(R() * PI); lf.rotateY(R() * PI * 2); lf.translate(px, py + size * 0.4, pz); p.add(lf, 'leaf'); }
  }
}
function danceTrussBuild(p, o) {
  const w = o.w || 9, d = o.d || 9, h = o.h || 4.4, al = finish(o.finish === 'black' ? 'black' : 'silver'), blk = finish('black'), s = 0.145;
  const beam = (a, b) => { // a box truss between two points at the same height
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    const P = (t, side, up) => [a[0] + ux * t + nx * side, a[1] + up, a[2] + uz * t + nz * side];
    for (const [sd, up] of [[-s, -s], [s, -s], [s, s], [-s, s]]) p.add(rod(P(0, sd, up), P(L, sd, up), 0.022, 8), al);
    const n = Math.max(1, Math.round(L / 0.5));
    for (let i = 0; i < n; i++) { const t0 = (L * i) / n, t1 = (L * (i + 1)) / n; for (const [s0, u0, s1, u1] of [[-s, -s, s, -s], [-s, s, s, s], [-s, -s, -s, s], [s, -s, s, s]]) p.add(rod(P(t0, s0, u0), P(t1, s1, u1), 0.01, 6), al); }
  };
  const X = w / 2, Z = d / 2;
  for (const [x, z] of [[-X, -Z], [X, -Z], [X, Z], [-X, Z]]) {
    for (const [a, b] of [[-s, -s], [s, -s], [s, s], [-s, s]]) p.add(post(0.022, h + s, x + a, 0, z + b, 8), al);
    for (let y = 0; y < h - 0.25; y += 0.5) for (const [a0, b0, a1, b1] of [[-s, -s, s, -s], [s, -s, s, s], [s, s, -s, s], [-s, s, -s, -s]]) p.add(rod([x + a0, y, z + b0], [x + a1, y + 0.5, z + b1], 0.01, 6), al);
    p.add(block(0.7, 0.025, 0.7, x, 0, z), blk);
  }
  beam([-X, h, -Z], [X, h, -Z]); beam([X, h, -Z], [X, h, Z]); beam([X, h, Z], [-X, h, Z]); beam([-X, h, Z], [-X, h, -Z]);
  beam([-X, h, 0], [X, h, 0]); beam([0, h, -Z], [0, h, Z]);
  // moving-head lights under the beams
  for (const [x, y, z] of trussHeads(o)) {
    const tx = x * 0.35, tz = z * 0.35, dir = new THREE.Vector3(tx - x, -y, tz - z).normalize();
    p.add(block(0.2, 0.1, 0.2, x, y - 0.02, z, 0.02), blk);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    const body = cyl(0.085, 0.1, 0.26, 16); body.translate(0, -0.13, 0); body.applyQuaternion(q); body.translate(x, y - 0.05, z); p.add(body, blk);
    const lens = cyl(0.075, 0.075, 0.012, 16); lens.translate(0, -0.265, 0); lens.applyQuaternion(q); lens.translate(x, y - 0.05, z); p.add(lens, 'led');
  }
  const fl = o.flowers && o.flowers !== 'none' ? o.flowers : null;
  if (fl) {
    const cols = FLOWER_SETS[fl] || FLOWER_SETS.white, cloud = (o.style || 'cloud') === 'cloud', dens = Math.max(1, Math.min(3, o.hang || 1));
    // two-colour sets hang as whole strands of one colour or the other, which reads cleaner than a speckle
    const fam = fl === 'bluewhite' ? [cols.slice(0, 3), cols.slice(3)] : [cols];
    const rx = w * (cloud ? 0.3 : 0.43), rz = d * (cloud ? 0.3 : 0.43), cy = h - 0.62, y0 = cloud ? cy - 0.3 : h - s - 0.02;
    if (cloud) {
      // a cloud of flowers under the cross in the middle
      bigBlooms(p, fl, Math.round(Math.min(700, 34 * (rx * rz * 3.2 + (rx + rz) * 1.2))), rx, 0.42, rz, 0, cy, 0, 5, 0.12);
      for (const x of [-rx * 0.5, rx * 0.5]) for (const z of [-rz * 0.5, rz * 0.5]) p.add(rod([x, cy + 0.2, z], [x, h - s, z], 0.006, 5), blk);
    } else {
      // the light version: fine wires across the frame, and everything hangs from them
      const k = Math.max(3, Math.round(d / 1.3));
      for (let i = 1; i < k; i++) { const z = -Z + (d * i) / k; if (Math.abs(z) > 0.2) p.add(rod([-X, h - s, z], [X, h - s, z], 0.004, 4), blk); }
    }
    // strands of blossom and warm fairy lights, longest in the middle like a chandelier
    const R = rng(23), n = Math.round((cloud ? 26 + w * d * 0.35 : w * d * 0.95) * (cloud ? 0.6 + dens * 0.4 : 0.45 + dens * 0.55)), dots = [], maxLen = Math.max(0.6, h - 2.45 - (h - y0));
    for (let i = 0; i < n; i++) {
      const a = R() * PI * 2, r = Math.sqrt(R()) * 0.96, x = Math.cos(a) * rx * r, z = Math.sin(a) * rz * r;
      const len = cloud ? Math.min(maxLen, (0.5 + R() * 1.1) * (1.15 - r * 0.6)) : maxLen * (0.5 + R() * 0.2 + 0.3 * (1 - r * r));
      p.add(rod([x, y0, z], [x, y0 - len, z], 0.004, 4), 'leaf');
      if (i % 3 === 1) { for (let y = y0 - 0.1; y > y0 - len; y -= 0.15) dots.push([x, y, z]); continue; }
      const mine = fam[Math.floor(R() * fam.length)];
      // little clusters of blossom down the strand, each facing outwards, with a leaf here and there
      for (let y = y0 - 0.1, q = 0; y > y0 - len; y -= 0.15, q++) {
        for (let t = 0; t < 2; t++) {
          const ang = q * 2.4 + t * PI + R() * 0.6, g = rose(0.036 + R() * 0.018);
          g.rotateX(PI / 2 - 0.35); g.rotateY(ang); g.translate(x + Math.sin(ang) * 0.03, y + (R() - 0.5) * 0.03, z + Math.cos(ang) * 0.03);
          p.add(g, 'flower', null, mine[Math.floor(R() * mine.length)]);
        }
        if (q % 3 === 1) { const lf = new THREE.PlaneGeometry(0.035, 0.09, 1, 2); lf.rotateX(0.9); lf.rotateY(q * 1.7); lf.translate(x, y + 0.07, z); p.add(lf, 'leaf'); }
      }
      const tip = rose(0.06); tip.rotateX(PI); tip.translate(x, y0 - len - 0.02, z); p.add(tip, 'flower', null, mine[0]); // a fuller bloom ends each strand
    }
    fairyDots(p, dots);
    if (cloud) {
      // garlands along the ring of beams and collars where the towers meet it
      for (const [x0, z0, x1, z1] of [[-X, -Z, X, -Z], [X, -Z, X, Z], [X, Z, -X, Z], [-X, Z, -X, -Z]]) {
        const L = Math.hypot(x1 - x0, z1 - z0), k = Math.max(3, Math.round(L / 1.1));
        for (let i = 0; i < k; i++) { const t = (i + 0.5) / k; bigBlooms(p, fl, 9, x1 === x0 ? 0.2 : L / k / 2.1, 0.2, z1 === z0 ? 0.2 : L / k / 2.1, x0 + (x1 - x0) * t, h - 0.02, z0 + (z1 - z0) * t, 40 + i + Math.round(x0 * 3 + z0 * 7), 0.085); }
      }
      for (const [x, z] of [[-X, -Z], [X, -Z], [X, Z], [-X, Z]]) { bigBlooms(p, fl, 26, 0.38, 0.5, 0.38, x, h - 0.45, z, 71 + Math.round(x + z * 2), 0.1); bigBlooms(p, fl, 20, 0.34, 0.3, 0.34, x, 0.3, z, 90 + Math.round(x * 2 + z), 0.1); }
    } else {
      // one small posy at the foot of each tower, nothing more
      for (const [x, z] of [[-X, -Z], [X, -Z], [X, Z], [-X, Z]]) bigBlooms(p, fl, 14, 0.3, 0.26, 0.3, x, 0.28, z, 90 + Math.round(x * 2 + z), 0.09);
    }
  }
  // sheer drapes tied to each tower
  if (o.drape && o.drape !== 'none') {
    const col = COLORS[o.drape] || o.drape;
    for (const [x, z] of [[-X, -Z], [X, -Z], [X, Z], [-X, Z]]) {
      p.add(T(lathe([[0.3, 0], [1, 0.02], [0.75, 0.3], [0.38, 0.42], [0.55, 0.6], [0.9, 1]], 0.34, h - 0.3, 20), x, 0.05, z), ['dchiffon', col]);
      p.add(T(torus(0.15, 0.025, 8, 20), x, 0.05 + (h - 0.3) * 0.42, z, PI / 2), finish('gold'));
    }
  }
}
function decorBuild(p, o) {
  switch (o.model) {
    case 'dancetruss': danceTrussBuild(p, o); break;
    case 'custom': customBuild(p, o); break;
    case 'drape': drapeBuild(p, o); break;
    case 'drapecol': drapeColBuild(p, o); break;
    case 'ceildrape': ceilDrapeBuild(p, o); break;
    case 'riser': case 'runway': case 'kosha': {
      const { w, d, h } = o;
      const top = o.style === 'mirror' ? finish('mirror') : o.style === 'white' ? finish('white') : o.style === 'gloss' ? finish('black') : ['velvet', o.carpet || '#e9e1d2'];
      p.add(block(w, h - 0.02, d, 0, 0, 0), finish(o.skirt || 'white'));
      p.add(block(w + 0.02, 0.02, d + 0.02, 0, h - 0.02, 0), top);
      if (o.model === 'runway') for (const s of [-1, 1]) p.add(block(0.03, 0.02, d, s * (w / 2 - 0.02), h, 0), 'led');
      if (o.model === 'runway' || o.model === 'kosha') p.add(block(w, 0.03, 0.03, 0, h - 0.06, d / 2 + 0.005), 'led');
      if (o.model === 'kosha' || o.model === 'riser') { // two steps at the front
        const sw = Math.min(2.4, w * 0.4);
        for (let i = 1; i <= 2; i++) p.add(block(sw, h * (3 - i) / 3, 0.32, 0, 0, d / 2 + 0.32 * (i - 0.5)), finish(o.skirt || 'white'));
      }
      break;
    }
    case 'dancefloor': {
      const { w, d } = o, h = Math.max(0.03, o.h || 0.03), S = finish('silver');
      if (h > 0.1) { // a raised floor: white skirt, a line of light under the edge, steps at both sides
        p.add(block(w, h - 0.03, d, 0, 0, 0), finish('white'));
        for (const s of [-1, 1]) {
          p.add(block(w, 0.03, 0.02, 0, h - 0.08, s * (d / 2 + 0.005)), 'led'); p.add(block(0.02, 0.03, d, s * (w / 2 + 0.005), h - 0.08, 0), 'led');
          const n = Math.max(1, Math.ceil(h / 0.17) - 1), sw = Math.min(2.4, d * 0.4);
          for (let i = 1; i <= n; i++) { const sh = h * (n + 1 - i) / (n + 1), x = s * (w / 2 + 0.3 * (i - 0.5)); p.add(block(0.3, sh, sw, x, 0, 0), finish('white')); p.add(block(0.015, 0.02, sw, s * (w / 2 + 0.3 * i), sh - 0.035, 0), 'led'); }
        }
      }
      p.add(block(w, 0.03, d, 0, h - 0.03, 0), ['tiles:' + (o.style || 'whitegloss'), null]);
      for (const s of [-1, 1]) { p.add(block(w + 0.06, 0.015, 0.03, 0, h - 0.03, s * (d / 2 + 0.015)), S); p.add(block(0.03, 0.015, d, s * (w / 2 + 0.015), h - 0.03, 0), S); }
      break;
    }
    case 'arch': {
      const { w = 3.2, h = 3.2 } = o, r = w / 2;
      const M = finish(o.frame || 'gold');
      for (const s of [-1, 1]) p.add(post(0.03, h - r, s * r, 0, 0, 10), M);
      p.add(T(torus(r, 0.03, 8, 48, PI), 0, h - r, 0), M);
      for (const s of [-1, 1]) p.add(block(0.4, 0.05, 0.4, s * r, 0, 0, 0.01), M);
      // flowers climbing one side and over the top
      const R = rng(7);
      for (let i = 0; i < 26; i++) {
        const t = i / 25, a = PI * (0.15 + t * 0.6);
        const x = -Math.cos(a) * r, y = h - r + Math.sin(a) * r;
        bouquet(p, o.flower || 'white', 9, 0.22, 0.2, 0.18, x, y, 0, 100 + i, true, false);
      }
      bouquet(p, o.flower || 'white', 30, 0.45, 0.4, 0.35, -r, 0.35, 0, 51, true, true);
      bouquet(p, o.flower || 'white', 22, 0.35, 0.3, 0.3, r, 0.3, 0, 52, true, true);
      break;
    }
    case 'column': {
      const h = o.h || 1.4;
      p.add(T(lathe([[0, 0], [1, 0], [1, 0.05], [0.7, 0.08], [0.6, 0.15], [0.6, 0.85], [0.7, 0.92], [1, 0.95], [1, 1], [0, 1]], 0.2, h, 32), 0, 0, 0), finish(o.finish || 'white'));
      bouquet(p, o.flower || 'white', 60, 0.36, 0.3, 0.36, 0, h, 0, 11, true, false);
      break;
    }
    case 'flowerwall': {
      const { w = 4, h = 3 } = o;
      p.add(block(w + 0.1, h + 0.1, 0.12, 0, 0, 0), finish('white'));
      p.add(T(new THREE.PlaneGeometry(w, h), 0, h / 2 + 0.05, 0.065), ['fwall:' + (o.flower || 'white'), null]);
      bouquet(p, o.flower || 'white', 40, w / 2, 0.25, 0.2, 0, 0.0, 0.2, 21, true, true);
      break;
    }
    case 'cake': {
      const g = new Parts(); tableBuild(g, { shape: 'round', w: 1.0, base: 'drum', finish: 'white', top: 'white', noBase: true }); for (const x of g.build()) p.add(x.geom, x.mat, x.color);
      clothBuild(p, { shape: 'round', w: 1.0, d: 1.0, h: 0.76, style: 'floor', color: o.cloth || 'ivory' });
      let y = 0.8; const tiers = o.tiers || 5;
      p.add(T(lathe(PROFILES.baluster, 0.2, 0.12, 32), 0, 0.76, 0), finish('gold'));
      y = 0.88;
      for (let i = 0; i < tiers; i++) { const r = 0.25 - i * 0.035, hh = 0.16; p.add(T(cyl(r, r, hh, 48), 0, y + hh / 2, 0), 'fondant'); p.add(T(torus(r, 0.008, 6, 48), 0, y + 0.01, 0, PI / 2), finish('gold')); y += hh; }
      bouquet(p, o.flower || 'white', 14, 0.1, 0.06, 0.1, 0, y, 0, 77);
      bouquet(p, o.flower || 'white', 10, 0.14, 0.05, 0.08, 0.15, 1.0, 0.2, 78);
      break;
    }
    case 'buffet': {
      const w = o.w || 6;
      const g = new Parts(); tableBuild(g, { shape: 'rect', w, d: 0.8, base: 'legs', finish: 'silver', top: 'white', noBase: true }); for (const x of g.build()) p.add(x.geom, x.mat, x.color);
      clothBuild(p, { shape: 'rect', w, d: 0.8, h: 0.76, style: 'floor', color: o.cloth || 'ivory' });
      const n = Math.floor(w / 0.75);
      for (let i = 0; i < n; i++) { const x = -w / 2 + 0.4 + i * (w - 0.8) / Math.max(1, n - 1); p.add(T(cyl(0.2, 0.18, 0.12, 32), x, 0.84, 0, 0, 0, 0, 1, 1, 0.75), finish('silver')); p.add(T(new THREE.SphereGeometry(0.2, 24, 8, 0, PI * 2, 0, PI / 2), x, 0.9, 0, 0, 0, 0, 1, 0.5, 0.75), finish('silver')); for (const s of [-1, 1]) p.add(post(0.008, 0.1, x + s * 0.18, 0.76, 0.1), finish('silver')); }
      break;
    }
    case 'dj': {
      p.add(block(2.0, 1.05, 0.7, 0, 0, 0, 0.01), finish(o.finish || 'white'));
      p.add(block(2.1, 0.04, 0.8, 0, 1.05, 0, 0.01), finish('black'));
      p.add(block(0.5, 0.08, 0.35, -0.4, 1.09, -0.05, 0.01), finish('black'));
      p.add(block(0.5, 0.08, 0.35, 0.4, 1.09, -0.05, 0.01), finish('black'));
      p.add(block(1.9, 0.02, 0.02, 0, 0.9, 0.36), 'led');
      break;
    }
    case 'ledscreen': {
      // An LED wall of 0.5 m cabinets: w × h metres, its bottom edge `lift` above the floor, on a floor stand,
      // a truss goal-post, hung from the ceiling, or flat on a wall or stage.
      const { w = 5, h = 3 } = o, lift = o.lift ?? 0.6, mount = o.mount || 'stand', top = lift + h;
      const blk = finish('black'), al = finish('silver');
      p.add(block(w + 0.06, h + 0.06, 0.1, 0, lift - 0.03, -0.02), blk);
      p.add(T(new THREE.PlaneGeometry(w, h), 0, lift + h / 2, 0.035), 'screen');
      const tower = (x, z, hh) => {
        const s = 0.145;
        for (const [a, b] of [[-s, -s], [s, -s], [s, s], [-s, s]]) p.add(post(0.022, hh, x + a, 0, z + b, 8), al);
        for (let y = 0; y < hh - 0.25; y += 0.5) for (const [a0, b0, a1, b1] of [[-s, -s, s, -s], [s, -s, s, s], [s, s, -s, s], [-s, s, -s, -s]]) p.add(rod([x + a0, y, z + b0], [x + a1, y + 0.5, z + b1], 0.01, 6), al);
        p.add(block(0.6, 0.02, 0.6, x, 0, z), blk);
      };
      const beam = (x0, x1, y, z) => {
        const s = 0.145;
        for (const [a, b] of [[-s, -s], [s, -s], [s, s], [-s, s]]) p.add(rod([x0, y + a, z + b], [x1, y + a, z + b], 0.022, 8), al);
        for (let x = x0; x < x1 - 0.25; x += 0.5) for (const [a0, b0, a1, b1] of [[-s, -s, s, -s], [-s, s, s, s], [-s, -s, -s, s], [s, -s, s, s]]) p.add(rod([x, y + a0, z + b0], [x + 0.5, y + a1, z + b1], 0.01, 6), al);
      };
      if (mount === 'truss') {
        const tx = w / 2 + 0.25, th = top + 0.45;
        tower(-tx, -0.05, th); tower(tx, -0.05, th); beam(-tx - 0.15, tx + 0.15, th + 0.145, -0.05);
        for (const s of [-1, 1]) p.add(rod([s * w * 0.3, top + 0.03, -0.05], [s * w * 0.3, th, -0.05], 0.008, 6), blk);
      } else if (mount === 'hang') {
        p.add(block(w + 0.2, 0.08, 0.1, 0, top + 0.03, -0.02), al);
        const ceil = Math.max(top + 0.3, o.ceil || 6);
        for (const x of [-w * 0.4, -w * 0.13, w * 0.13, w * 0.4]) p.add(rod([x, top + 0.1, -0.02], [x, ceil, -0.02], 0.006, 5), blk);
      } else if (mount === 'stand') {
        // a ground stack: black rear frame with feet
        const legs = Math.max(2, Math.ceil(w / 2.5) + 1);
        for (let i = 0; i < legs; i++) {
          const x = -w / 2 + 0.25 + (w - 0.5) * i / (legs - 1);
          p.add(block(0.08, top - 0.1, 0.08, x, 0, -0.15), blk);
          p.add(rod([x, Math.min(top - 0.3, lift + h * 0.6), -0.15], [x, 0, -0.9], 0.025, 6), blk);
          p.add(block(0.12, 0.04, 1.0, x, 0, -0.5), blk);
        }
      }
      break;
    }
    case 'speaker': speakerBuild(p, o); break;
    case 'candlewall': candleWallBuild(p, o); break;
    case 'movinghead': movingHeadBuild(p, o); break;
    case 'uplight': p.add(block(0.22, 0.12, 0.22, 0, 0, 0, 0.02), finish('black')); p.add(T(cyl(0.07, 0.07, 0.01, 20), 0, 0.125, 0), 'led'); break;
    case 'candles': for (let i = 0; i < 7; i++) { const R = rng(i + 3), a = i * 2.3, r = i ? 0.15 + R() * 0.12 : 0, h = 0.15 + R() * 0.45; p.add(T(cyl(0.045, 0.045, h, 20), Math.sin(a) * r, h / 2, Math.cos(a) * r), 'wax'); p.add(T(sphere(0.01, 6, 6), Math.sin(a) * r, h + 0.015, Math.cos(a) * r, 0, 0, 0, 1, 2, 1), 'flame'); } break;
    case 'tree': if (o.big) { // an olive tree standing through the opening of a ring table
      p.add(T(lathe([[0, 0], [0.75, 0], [1, 0.85], [1.05, 0.9], [1.05, 1], [0, 1]], 0.26, 0.5, 24), 0, 0, 0), finish('white'));
      p.add(tube([[0, 0.45, 0], [0.06, 1.0, 0.03], [-0.05, 1.5, 0.0], [0.03, 1.95, 0.04]], 0.055, 16, 8), 'bark');
      const R = rng(31);
      for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI + R(); p.add(tube([[0.02, 1.8, 0.03], [Math.sin(a) * 0.35, 2.15, Math.cos(a) * 0.35], [Math.sin(a) * 0.75, 2.45 + R() * 0.2, Math.cos(a) * 0.75]], 0.022, 10, 6), 'bark'); }
      for (let i = 0; i < 64; i++) { const a = R() * 2 * PI, r = Math.sqrt(R()) * 1.05, y = 2.15 + R() * 0.95 - r * 0.25; const g = flat(new THREE.IcosahedronGeometry(0.17 + R() * 0.12, 0)); p.add(T(g, Math.sin(a) * r, y, Math.cos(a) * r, R(), R(), R(), 1, 0.7, 1), 'foliage'); }
      break;
    } else {
      p.add(T(lathe([[0, 0], [0.75, 0], [1, 0.85], [1.05, 0.9], [1.05, 1], [0, 1]], 0.32, 0.55, 28), 0, 0, 0), 'terracotta');
      p.add(tube([[0, 0.5, 0], [0.05, 1.0, 0.02], [-0.04, 1.4, 0.0], [0.02, 1.7, 0.03]], 0.045, 16, 8), 'bark');
      const R = rng(12);
      for (let i = 0; i < 26; i++) { const g = flat(new THREE.IcosahedronGeometry(0.22 + R() * 0.12, 0)); p.add(T(g, (R() - 0.5) * 0.9, 1.6 + R() * 0.8, (R() - 0.5) * 0.9, R(), R(), R()), 'foliage'); }
      break;
    }
    case 'easel': {
      const M = finish(o.finish || 'gold');
      p.add(rod([-0.3, 0, 0.15], [0, 1.75, 0], 0.015), M); p.add(rod([0.3, 0, 0.15], [0, 1.75, 0], 0.015), M); p.add(rod([0, 0, -0.35], [0, 1.6, 0], 0.012), M);
      p.add(block(0.7, 0.03, 0.06, 0, 0.75, 0.1), M);
      p.add(T(box(0.6, 0.85, 0.02), 0, 1.2, 0.12, -0.12), finish('white'));
      break;
    }
    case 'sweetheart': {
      const g = new Parts(); tableBuild(g, { shape: 'rect', w: 1.6, d: 0.7, base: 'legs', finish: 'gold', top: 'white', noBase: true }); for (const x of g.build()) p.add(x.geom, x.mat, x.color);
      clothBuild(p, { shape: 'rect', w: 1.6, d: 0.7, h: 0.76, style: 'floor', color: o.cloth || 'ivory' });
      bouquet(p, o.flower || 'white', 40, 0.8, 0.12, 0.12, 0, 0.78, 0.25, 31, true, true);
      break;
    }
    case 'heater': {
      if (o.style === 'box') { p.add(block(0.5, 1.0, 0.5, 0, 0, 0, 0.02), finish('black')); p.add(T(box(0.3, 0.08, 0.3), 0, 1.02, 0), 'flame'); }
      else if (o.style === 'pyramid') { p.add(T(cyl(0.18, 0.28, 2.1, 4), 0, 1.05, 0, 0, PI / 4), finish('glass')); p.add(T(cyl(0.05, 0.05, 1.6, 12), 0, 1.0, 0), 'flame'); for (const s of [-1, 1]) for (const t of [-1, 1]) p.add(rod([s * 0.2, 0, t * 0.2], [s * 0.13, 2.1, t * 0.13], 0.015), finish('pewter')); }
      else { p.add(T(lathe([[0, 0], [1, 0], [1, 0.05], [0.4, 0.08], [0.4, 0.3], [0.12, 0.32], [0.12, 0.95], [0.3, 0.96], [2.2, 1], [0, 1]], 0.2, 2.2, 32), 0, 0, 0), finish('pewter')); }
      break;
    }
    case 'garden': {
      const g = new Parts(); tableBuild(g, { shape: 'round', w: 0.8, h: 0.74, base: 'bistro', finish: o.finish, top: o.finish }); for (const x of g.build()) p.add(x.geom, x.mat, x.color);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2, c = new Parts(); chairBuild(c, { style: 'fan', frame: o.finish, seat: 'white' }); for (const x of c.build()) p.add(T(x.geom.clone(), Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7, 0, a + PI), x.mat, x.color); }
      break;
    }
    case 'extra': {
      if (o.style === 'cart') { p.add(block(1.5, 0.9, 0.7, 0, 0.25, 0, 0.01), finish('walnut')); for (const s of [-1, 1]) p.add(T(cyl(0.25, 0.25, 0.05, 20), s * 0.6, 0.25, 0.37, PI / 2), finish('walnut')); for (const [x, z] of [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]]) p.add(post(0.03, 1.2, x, 1.15, z), finish('walnut')); p.add(T(cyl(0.01, 1.05, 0.4, 4), 0, 2.55, 0, 0, PI / 4, 0, 1.2, 1, 0.75), finish('walnut')); }
      else if (o.style === 'screen') { for (let i = 0; i < 12; i++) p.add(block(1.0, 0.1, 0.03, 0, 0.1 + i * 0.15, 0), finish('walnut')); for (const s of [-1, 1]) p.add(block(0.05, 1.95, 0.05, s * 0.5, 0, 0), finish('walnut')); }
      else if (o.style === 'cooler') { p.add(block(0.6, 1.2, 0.45, 0, 0.08, 0, 0.04), ['plastic', '#e9e5dc']); p.add(T(box(0.45, 0.45, 0.02), 0, 0.85, 0.23), finish('iron')); }
      else if (o.style === 'fan') { p.add(post(0.03, 1.4, 0, 0, 0), finish('black')); p.add(T(cyl(0.35, 0.35, 0.15, 32), 0, 1.6, 0.1, PI / 2), finish('black')); p.add(T(cyl(0.3, 0.3, 0.02, 16), 0, 0, 0), finish('black')); }
      else { p.add(T(sphere(0.45, 24, 16), 0, 0.3, 0, 0, 0, 0, 1, 0.75, 1), ['lacquer', COLORS[o.color] || o.color]); }
      break;
    }
    case 'majlis': {
      p.add(block(3.0, 0.02, 2.2, 0, 0, 0.3), 'sadu');
      p.add(block(2.6, 0.3, 0.8, 0, 0.02, 0), ['velvet', '#7a1d1d']);
      p.add(block(2.6, 0.5, 0.22, 0, 0.32, -0.3, 0.05), 'sadu');
      for (let i = 0; i < 4; i++) p.add(T(box(0.5, 0.4, 0.14, 0.06), -0.9 + i * 0.6, 0.55, -0.12, -0.3), 'sadu');
      break;
    }
  }
}

// ---------------------------------------------------------------- composition
// An item placed in the hall -> list of prototype placements in the item's local space.
const M4 = (x = 0, y = 0, z = 0, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));

export const STOOL_DEFAULT = 'p44-02'; // the bar stool a high table gets until another one is picked
export const DINING_DEFAULTS = { chair: 'p34-04', cloth: 'none', clothColor: 'ivory', runner: 'none', runnerColor: 'champagne', charger: 'p62-01', glass: 'p66-01', centerpiece: 'low', flower: 'white', napkin: 'ivory', cutlery: 'gold' };
export function defaultSeats(o) {
  const [w, d] = tableSize(o);
  switch (o.shape) {
    case 'round': return w >= 1.95 ? 12 : w >= 1.65 ? 10 : w >= 1.4 ? 8 : 6;
    case 'oval': return Math.max(6, 2 * Math.floor((w * 0.9) / 0.62) + 2);
    case 'square': return Math.max(4, 4 * Math.floor(w / 0.68));
    case 'half': return Math.max(3, Math.floor((PI * (w + d) / 4) / 0.62));
    case 'serpentine': return 2 * Math.floor(w / 0.62);
    case 'console': case 'blob': return 0;
    default: return 2 * Math.floor((w - 0.1) / 0.62) + (d >= 0.9 ? 2 : 0);
  }
}
// Chair spots around a table: [x, z, facing angle].
export function seatSpots(o, n) {
  const [w, d] = tableSize(o);
  const spots = [];
  if (!n) return spots;
  const gap = 0.3;
  if (o.shape === 'round' || o.shape === 'oval') {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI + (n % 2 ? 0 : PI / n);
      const x = Math.sin(a) * (w / 2 + gap), z = Math.cos(a) * (d / 2 + gap);
      const nx = Math.sin(a) / (w / 2), nz = Math.cos(a) / (d / 2); // ellipse normal
      spots.push([x, z, Math.atan2(nx, nz) + PI]);
    }
    return spots;
  }
  if (o.shape === 'half') {
    for (let i = 0; i < n; i++) { const a = (PI * (i + 0.5)) / n, x = Math.cos(a) * (w / 2 + gap), z = Math.sin(a) * (d + gap); spots.push([x, z, Math.atan2(-x, -z)]); }
    return spots;
  }
  if (o.shape === 'serpentine') {
    const per = Math.ceil(n / 2), A = d * 0.8;
    for (let s = 0; s < 2; s++) for (let i = 0; i < (s ? n - per : per); i++) {
      const x = -w / 2 + w * (i + 0.5) / (s ? n - per : per), zc = A * Math.sin((x / w) * 2 * PI), slope = A * 2 * PI / w * Math.cos((x / w) * 2 * PI);
      const nrm = new THREE.Vector2(-slope, 1).normalize().multiplyScalar(s ? -1 : 1);
      spots.push([x + nrm.x * (d / 2 + gap), zc + nrm.y * (d / 2 + gap), Math.atan2(nrm.x, nrm.y) + PI]);
    }
    return spots;
  }
  const ends = d >= 0.9 && n > 2 * Math.floor((w - 0.1) / 0.62) ? Math.min(2 * Math.max(1, Math.floor(d / 0.65)), n - 2) : 0;
  const sides = n - ends, front = Math.ceil(sides / 2), back = sides - front;
  for (let i = 0; i < front; i++) spots.push([-w / 2 + w * (i + 0.5) / front, d / 2 + gap, PI]);
  for (let i = 0; i < back; i++) spots.push([-w / 2 + w * (i + 0.5) / back, -d / 2 - gap, 0]);
  const pe = Math.ceil(ends / 2);
  for (let i = 0; i < pe; i++) spots.push([w / 2 + gap, -d / 2 + d * (i + 0.5) / pe, -PI / 2]);
  for (let i = 0; i < ends - pe; i++) spots.push([-w / 2 - gap, -d / 2 + d * (i + 0.5) / (ends - pe), PI / 2]);
  return spots;
}

export function compose(o) {
  const out = []; // {key, m}
  const add = (kind, opts, m = M4()) => out.push({ key: K(kind, opts), m });
  let foot = { shape: 'rect', w: 1, d: 1 }, top = 0;
  switch (o.model) {
    case 'table': {
      const [w, d] = tableSize(o), h = o.h || 0.76;
      foot = { shape: isRound(o.shape) ? 'round' : 'rect', w, d }; top = h;
      const dressed = o.dining || o.cloth && o.cloth !== 'none';
      const floor = o.cloth === 'floor';
      const t = { shape: o.shape, base: o.base, finish: o.finish, top: o.top, h: o.h, w: o.w, d: o.d, hole: o.hole };
      if (floor) t.noBase = true;
      add('table', t);
      if (dressed && o.cloth && o.cloth !== 'none') add('cloth', { shape: o.shape, w, d, h, style: o.cloth, color: o.clothColor || 'ivory' });
      if (o.runner && o.runner !== 'none') add('runner', { shape: o.shape, w, d, h: h + (o.cloth && o.cloth !== 'none' ? 0.006 : 0), color: o.runnerColor || 'champagne' });
      if (o.dining) {
        const n = o.seats ?? defaultSeats(o);
        const spots = seatSpots(o, n);
        const ch = byId[o.chair || DINING_DEFAULTS.chair];
        const cOpts = ch ? { ...ch.opts } : { style: 'louis', frame: 'gold', seat: 'white' };
        const yTop = h + (o.cloth && o.cloth !== 'none' ? 0.008 : 0);
        for (const [x, z, a] of spots) {
          add('chair', { style: cOpts.style, frame: cOpts.frame, seat: o.chairSeat || cOpts.seat, back: cOpts.back, ...(cOpts.model === 'stool' ? { stool: 1 } : {}) }, M4(x, 0, z, a));
          if (h < 0.9 && o.charger !== 'none') {
            const inward = 0.3 + 0.2; // from chair spot to place setting
            const px = x + Math.sin(a) * inward, pz = z + Math.cos(a) * inward;
            add('charger', { id: o.charger || DINING_DEFAULTS.charger, napkin: o.napkin || 'ivory', cutlery: o.cutlery || 'gold' }, M4(px, yTop, pz, a));
            if (o.glass !== 'none') add('glass', { id: o.glass || DINING_DEFAULTS.glass }, M4(px + Math.sin(a) * 0.17 - Math.cos(a) * 0.14, yTop, pz + Math.cos(a) * 0.17 + Math.sin(a) * 0.14, a));
          }
        }
        if (o.centerpiece && o.centerpiece !== 'none') {
          const cp = { style: o.centerpiece, flower: o.flower || 'white', stand: o.stand || (o.cutlery === 'silver' ? 'silver' : 'gold') };
          if (o.hole) { // the signature tree in the opening, candles and small flowers round the ring
            add('decor', { model: 'tree', big: 1 });
            const rr = o.hole / 2 + 0.17;
            for (let i = 0; i < 4; i++) { const a = (i + 0.5) * PI / 2; add('centerpiece', i % 2 ? { ...cp, style: 'lamp' } : { ...cp, style: cp.style === 'high' ? 'candles' : cp.style }, M4(Math.sin(a) * rr, yTop, Math.cos(a) * rr, a, 0.62)); }
          } else if (isRound(o.shape) && w < 2.6 || o.shape === 'square') add('centerpiece', cp, M4(0, yTop, 0));
          else if (cp.style === 'garland') { // flowers the whole length, with tall arrangements rising out of them
            const L = w - 0.5, k = Math.max(1, Math.round(L / 1.3)), tall = Math.max(1, Math.round(w / 2));
            for (let i = 0; i < k; i++) add('centerpiece', { ...cp, len: +(L / k).toFixed(3) }, M4(-L / 2 + L * (i + 0.5) / k, yTop, 0));
            for (let i = 0; i < tall; i++) add('centerpiece', { ...cp, style: 'high' }, M4(-w / 2 + w * (i + 0.5) / tall, yTop, 0));
          } else { const k = Math.max(1, Math.round(w / 1.3)); for (let i = 0; i < k; i++) add('centerpiece', cp, M4(-w / 2 + w * (i + 0.5) / k, yTop, o.shape === 'half' ? d * 0.25 : 0)); }
        }
        foot = { shape: foot.shape, w: w + 1.1, d: d + 1.1 };
      } else if (o.stools > 0) {
        // a high table that carries its own bar stools (a friends' area, a bar corner)
        const st = (byId[o.stool] && byId[o.stool].opts.model === 'stool' ? byId[o.stool] : byId[STOOL_DEFAULT]).opts;
        for (const [x, z, a] of seatSpots(o, Math.min(12, Math.round(o.stools)))) add('chair', { style: st.style, frame: st.frame, seat: o.stoolSeat || st.seat, stool: 1 }, M4(x, 0, z, a));
        foot = { shape: foot.shape, w: w + 1.1, d: d + 1.1 };
      }
      if (!o.dining && o.centerpiece && o.centerpiece !== 'none') add('centerpiece', { style: o.centerpiece, flower: o.flower || 'white', stand: 'gold' }, M4(0, h, 0, 0, h > 0.9 ? 0.7 : 0.9)); // a lamp, candles or flowers on a coffee or high table
      break;
    }
    case 'chair': add('chair', { style: o.style, frame: o.frame, seat: o.seat, back: o.back }); foot = { shape: 'rect', w: 0.5, d: 0.5 }; break;
    case 'stool': add('chair', { style: o.style, frame: o.frame, seat: o.seat, stool: 1 }); foot = { shape: 'round', w: 0.5, d: 0.5 }; break;
    case 'sofa': {
      add('sofa', { style: o.style, color: o.color, legs: o.legs });
      const S = { round: [2.3, 2.3, 'round'], pod: [2.8, 1.5, 'round'], curve: [3.3, 1.5], longcurve: [3.9, 1.4], scallop: [3.3, 1.5], set: [4.4, 2.6], louisset: [4.4, 2.6], woodset: [4.4, 2.6], rattanset: [4.4, 2.6] }[o.style] || [2.2, 1.0];
      foot = { shape: S[2] || 'rect', w: S[0], d: S[1] };
      if (['set', 'louisset', 'woodset', 'rattanset'].includes(o.style)) foot.cz = 0.7;
      break;
    }
    case 'pouf': add('pouf', { style: o.style, color: o.color }); foot = { shape: 'round', w: 0.5, d: 0.5 }; break;
    case 'bar': add('bar', { style: o.style, color: o.color }); foot = { shape: 'rect', w: o.style === 'panel' ? 3.2 : 2.5, d: o.style === 'curved' ? 1.1 : 0.85 }; break;
    case 'charger': add('charger', { id: o.id }); foot = { shape: 'round', w: 0.35, d: 0.35 }; break;
    case 'glass': add('glass', { id: o.id }); foot = { shape: 'round', w: 0.2, d: 0.2 }; break;
    case 'kosha': {
      const { w = 8, d = 4, h = 0.6 } = o;
      add('decor', { model: 'kosha', w, d, h, style: o.style || 'carpet', carpet: o.carpet });
      if (o.backdrop === 'arch') add('decor', { model: 'arch', w: Math.min(w * 0.55, 4.4), h: 3.4, flower: o.flower }, M4(0, h, -d / 2 + 0.6));
      else if (o.backdrop === 'screen') add('decor', { model: 'ledscreen', w: Math.min(w * 0.8, 6), h: 3, mount: 'wall' }, M4(0, h - 0.6, -d / 2 + 0.2));
      else if (o.backdrop !== 'none') add('decor', { model: 'flowerwall', w: Math.min(w * 0.85, 7), h: 3.2, flower: o.flower }, M4(0, h, -d / 2 + 0.2));
      const s = byId[o.sofa || 'p56-01'];
      if (s) add('sofa', { style: s.opts.style, color: s.opts.color, legs: s.opts.legs }, M4(0, h, -d / 2 + 1.5));
      for (const sx of [-1, 1]) add('decor', { model: 'column', h: 1.2, flower: o.flower }, M4(sx * (w / 2 - 0.45), h, d / 2 - 0.45));
      add('centerpiece', { style: 'low', flower: o.flower || 'white', stand: 'gold' }, M4(0, h, -d / 2 + 3.0));
      foot = { shape: 'rect', w, d: d + 0.64 , cz: 0.32 }; top = h;
      break;
    }
    case 'dancefloor': add('decor', { model: 'dancefloor', w: o.w, d: o.d, h: o.h, style: o.style }); foot = { shape: 'rect', w: o.w, d: o.d }; top = Math.max(0.03, o.h || 0.03); break;
    case 'runway': add('decor', { model: 'runway', w: o.w, d: o.d, h: o.h, style: o.style }); foot = { shape: 'rect', w: o.w, d: o.d }; top = o.h; break;
    case 'riser': add('decor', { model: 'riser', w: o.w, d: o.d, h: o.h, style: o.style }); foot = { shape: 'rect', w: o.w, d: o.d + 0.64, cz: 0.32 }; top = o.h; break;
    case 'arch': add('decor', { model: 'arch', w: o.w, h: o.h, flower: o.flower, frame: o.frame }); foot = { shape: 'rect', w: o.w + 0.5, d: 0.6 }; break;
    case 'column': add('decor', { model: 'column', h: o.h, flower: o.flower, finish: o.finish }); foot = { shape: 'round', w: 0.6, d: 0.6 }; break;
    case 'flowerwall': add('decor', { model: 'flowerwall', w: o.w, h: o.h, flower: o.flower }); foot = { shape: 'rect', w: o.w, d: 0.5 }; break;
    case 'drape': {
      const curved = o.style === 'curved', dd = drapeDepth(o);
      add('decor', { model: 'drape', w: o.w, h: o.h, color: o.color, color2: o.color2, fabric: o.fabric, style: o.style, arc: curved ? o.arc || 140 : undefined, lights: o.lights === true || o.lights === 'on' });
      foot = curved ? { shape: 'rect', w: o.w + 0.2, d: dd + 0.4, cz: dd / 2 } : { shape: 'rect', w: o.w, d: 0.4 };
      break;
    }
    case 'drapecol': add('decor', { model: 'drapecol', h: o.h, color: o.color, color2: o.color2, fabric: o.fabric, sash: o.sash, flower: o.flower }); foot = { shape: 'round', w: 0.8, d: 0.8 }; break;
    case 'ceildrape': add('decor', { model: 'ceildrape', w: o.w, d: o.d, h: o.h, color: o.color, fabric: o.fabric, style: o.style, ring: o.ring, lights: o.lights === true || o.lights === 'on' }); foot = { shape: 'rect', w: o.w, d: o.d }; break;
    case 'cake': add('decor', { model: 'cake', tiers: o.tiers, flower: o.flower, cloth: o.clothColor }); foot = { shape: 'round', w: 1.1, d: 1.1 }; break;
    case 'sweetheart': {
      add('decor', { model: 'sweetheart', flower: o.flower, cloth: o.clothColor });
      const ch = byId[o.chair || 'p35-03'];
      for (const x of [-0.4, 0.4]) add('chair', { style: ch.opts.style, frame: ch.opts.frame, seat: ch.opts.seat }, M4(x, 0, -0.65, 0));
      foot = { shape: 'rect', w: 1.8, d: 1.6, cz: -0.3 };
      break;
    }
    case 'buffet': add('decor', { model: 'buffet', w: o.w, cloth: o.clothColor }); foot = { shape: 'rect', w: o.w, d: 0.9 }; break;
    case 'dj': add('decor', { model: 'dj', finish: o.finish }); foot = { shape: 'rect', w: 2.1, d: 0.8 }; break;
    case 'ledscreen': add('decor', { model: 'ledscreen', w: o.w, h: o.h, lift: o.lift, mount: o.mount, ceil: o.mount === 'hang' ? o.ceil : undefined }); foot = o.mount === 'truss' ? { shape: 'rect', w: o.w + 1.1, d: 0.7 } : o.mount === 'stand' ? { shape: 'rect', w: o.w + 0.1, d: 1.1, cz: -0.45 } : { shape: 'rect', w: o.w + 0.1, d: 0.3 }; break;
    case 'speaker': add('decor', { model: 'speaker', type: o.type }); foot = o.type === 'array' ? { shape: 'rect', w: 1.2, d: 0.9 } : o.type === 'column' ? { shape: 'rect', w: 0.55, d: 0.6 } : { shape: 'round', w: 0.8, d: 0.8 }; top = o.type === 'array' ? 2.4 : 2.05; break;
    case 'movinghead': add('decor', { model: 'movinghead', h: o.h, tilt: o.tilt, finish: o.finish }); foot = { shape: 'rect', w: 0.65, d: 0.65 }; top = (o.h || 2) + 0.5; break;
    case 'uplight': add('decor', { model: 'uplight' }); foot = { shape: 'rect', w: 0.3, d: 0.3 }; break;
    case 'candles': add('decor', { model: 'candles' }); foot = { shape: 'round', w: 0.6, d: 0.6 }; break;
    case 'candlewall': add('decor', { model: 'candlewall', w: o.w, h: o.h, flower: o.flower }); foot = { shape: 'rect', w: (o.w || 2.4) + 0.1, d: 0.7 }; top = o.h || 4; break;
    case 'tree': add('decor', { model: 'tree' }); foot = { shape: 'round', w: 1.0, d: 1.0 }; break;
    case 'easel': add('decor', { model: 'easel', finish: o.finish }); foot = { shape: 'rect', w: 0.8, d: 0.7 }; break;
    case 'heater': add('decor', { model: 'heater', style: o.style }); foot = { shape: 'round', w: 0.7, d: 0.7 }; break;
    case 'garden': add('decor', { model: 'garden', finish: o.finish }); foot = { shape: 'round', w: 2.0, d: 2.0 }; break;
    case 'extra': add('decor', { model: 'extra', style: o.style, color: o.color }); foot = { shape: 'rect', w: o.style === 'cart' ? 1.6 : 1.0, d: 0.9 }; break;
    case 'majlis': add('decor', { model: 'majlis' }); foot = { shape: 'rect', w: 3.0, d: 2.2, cz: 0.3 }; break;
    case 'dancetruss': add('decor', { model: 'dancetruss', w: o.w, d: o.d, h: o.h, finish: o.finish, lights: o.lights, flowers: o.flowers, drape: o.drape, style: o.style, hang: o.hang }); foot = { shape: 'rect', w: (o.w || 9) + 0.7, d: (o.d || 9) + 0.7 }; break;
    case 'custom': add('decor', { model: 'custom', parts: o.parts }); foot = { shape: 'rect', w: Math.max(0.3, o.w || 1), d: Math.max(0.3, o.d || 1) }; top = o.h || 0; break;
  }
  return { placements: out, foot, top };
}

const BUILD = {
  table: tableBuild, cloth: clothBuild, runner: runnerBuild, chair: chairBuild, sofa: sofaBuild, pouf: poufBuild, bar: barBuild,
  charger: chargerBuild, glass: glassBuild, centerpiece: centerpieceBuild, decor: decorBuild,
};
