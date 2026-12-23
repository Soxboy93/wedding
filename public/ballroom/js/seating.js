// Chairs, bar stools, sofas and poufs. Seats and backs are stuffed cushions (see geo.js), not boxes.
import * as THREE from 'three';
import { T, box, block, cyl, post, sphere, torus, lathe, tube, rod, prism, slab, rrectShape, flute, taper, cushion, rim, sweep, arcPath, linePath, ptsPath, ovalPts, rrPts, resample } from './geo.js';
import { finish, fabric } from './materials.js';

const PI = Math.PI;
const TURNED = [[0, 0], [0.55, 0], [0.6, 0.06], [0.75, 0.12], [0.6, 0.2], [0.65, 0.45], [0.8, 0.55], [0.7, 0.62], [1, 0.72], [1, 0.82], [0.8, 0.86], [0.8, 1], [0, 1]];
const mirror = (half) => [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; // right half, bottom to top
const smooth = (pts, n = 40) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(n).slice(0, n).map((v) => [v.x, v.y]);

const OUTLINE = {
  heart: () => smooth(mirror([[0, 0], [0.16, 0.05], [0.24, 0.2], [0.24, 0.33], [0.14, 0.4], [0.05, 0.385], [0, 0.365]])),
  fan: () => smooth(mirror([[0, 0], [0.13, 0], [0.18, 0.12], [0.23, 0.32], [0.17, 0.42], [0, 0.45]])),
  camel: (w, h) => smooth(mirror([[0, 0], [w * 0.44, 0.01], [w * 0.5, h * 0.3], [w * 0.5, h * 0.72], [w * 0.4, h * 0.88], [w * 0.2, h * 0.93], [0, h]])),
  shield: (w, h) => smooth(mirror([[0, 0], [w * 0.36, 0.01], [w * 0.42, h * 0.28], [w * 0.5, h * 0.62], [w * 0.48, h * 0.85], [w * 0.28, h * 0.96], [0, h]])),
};

export function chairBuild(p, o) {
  const st = o.style || 'louis', stool = !!o.stool, SH = stool ? 0.74 : 0.47, bh = stool ? 0.74 : 1; // stool backs are shorter
  const FR = finish(o.frame || 'white'), SE = fabric(o.seat || 'white'), BK = o.back === 'cane' ? ['cane', null] : o.back ? fabric(o.back) : SE;
  const F = (g) => p.add(g, FR), S = (g) => p.add(g, SE), B = (g) => p.add(g, BK);
  const tip = o.tip ? finish(o.tip) : null;
  const corners = (w, zf, zb, wb = w) => [[-w, zf], [w, zf], [-wb, zb], [wb, zb]];
  // four legs: `r0` at the seat, `r1` at the floor, splayed out by `k`
  const legs = ({ w = 0.19, zf = 0.19, zb = -0.18, wb = w, r0 = 0.018, r1 = 0.012, k = 0.12, h = SH - 0.07, kind = 'taper', M = FR } = {}) => {
    for (const [x, z] of corners(w, zf, zb, wb)) {
      const ex = x * (1 + k), ez = z * (1 + k);
      if (kind === 'turned') p.add(T(lathe(TURNED, 0.03, h, 14), x, 0, z), M);
      else if (kind === 'cabriole') { p.add(tube([[x, h, z], [x * 1.12, h * 0.8, z * 1.12], [x * 1.0, h * 0.35, z * 1.0], [x * 0.96, h * 0.12, z * 0.98], [x * 1.12, 0.012, z * 1.12]], 0.019, 14, 8), M); p.add(T(sphere(0.024, 8, 6), x * 1.12, 0.014, z * 1.12, 0, 0, 0, 1, 0.6, 1), M); }
      else if (kind === 'square') p.add(taper([x, h, z], [ex, 0, ez], r0 * 1.35, r1 * 1.35, 4), M);
      else p.add(taper([x, h, z], [ex, 0, ez], r0, r1, 10), M);
      if (tip) p.add(taper([x + (ex - x) * 0.8, h * 0.2, z + (ez - z) * 0.8], [ex, 0, ez], r1 * 1.18, r1 * 1.12, 10), tip);
    }
    if (stool) { // foot rail
      const y = 0.26, q = 1 + k * (1 - y / h), rr = Math.min(0.012, r1);
      for (const [a, b] of [[0, 1], [2, 3], [0, 2], [1, 3]]) { const C = corners(w, zf, zb, wb); p.add(rod([C[a][0] * q, y, C[a][1] * q], [C[b][0] * q, y, C[b][1] * q], rr, 8), M); }
    }
  };
  const pad = (w = 0.48, d = 0.46, th = 0.09, r = 0.06, y = SH, z = 0.01, M = SE, back = 0.03) => p.add(T(cushion(rrPts(w, d, r), th - back, { back, n: 40, rings: 5, power: 5 }), 0, y - th + back, z, -PI / 2), M);
  const round = (R = 0.23, th = 0.09, y = SH, z = 0.01, M = SE) => p.add(T(cushion(ovalPts(R, R), th * 0.65, { back: th * 0.35, n: 40, rings: 5, power: 5 }), 0, y - th * 0.65, z, -PI / 2), M);
  const apron = (w = 0.48, d = 0.46, hh = 0.05, y = SH - 0.115, z = 0.01) => p.add(prism(rrectShape(w, d, 0.05), hh, y, 0.006, 6).translate(0, 0, z), FR);
  // a back cushion standing on the seat, with an optional rim in the frame finish
  const back = (pts, { y = SH, z = -0.2, th = 0.045, tilt = -0.14, bend = 0, r = 0, rear = null, dimple = null, M = BK, power = 4 } = {}) => {
    p.add(T(cushion(pts, th * 0.62, { back: th * 0.38, n: 44, rings: dimple ? 9 : 5, power, bend, tilt, dimple }), 0, y, z), M);
    if (r) p.add(T(rim(pts, r, { bend, tilt }), 0, y, z), FR);
    if (rear) p.add(T(cushion(pts, 0.004, { n: 40, rings: 2, bend, tilt }), 0, y, z - th * 0.4), rear);
  };
  const posts = (x0, x1, y1, { z = -0.19, z1 = -0.235, r = 0.014 } = {}) => { for (const s of [-1, 1]) F(taper([s * x0, SH - 0.08, z], [s * x1, y1, z1], r, r * 0.9, 8)); };
  const wrap = (a, y0, y1, { r = 0.225, th = 0.05, z = 0.015, M = BK, lean = 0.1, seams = 0, n = 26, rc = 0.02 } = {}) => p.add(sweep(arcPath(r, PI - a / 2, PI + a / 2, 0, z), { y0, y1, th, n, r: rc, lean, seams, depth: 0.014, cs: 2 }), M);
  const tufts = (cx, cy, dx, dy, nx, ny, dep = 0.016) => (x, y) => { let v = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx - (j % 2); i++) { const X = cx + (i - (nx - 1 - (j % 2)) / 2) * dx, Y = cy + j * dy, q = (x - X) ** 2 + (y - Y) ** 2; v += dep * Math.exp(-q / (dx * dx * 0.055)); } return Math.min(dep, v); };

  switch (st) {
    // ---- round, oval and shaped backs
    case 'medallion': legs({ w: 0.15, zf: 0.165, zb: -0.145, r0: 0.012, r1: 0.008, k: 0.14 }); round(0.23, 0.075); posts(0.17, 0.11, SH + 0.14, { r: 0.009 }); back(ovalPts(0.2, 0.215 * bh, 0.33 * bh), { r: 0.009, th: 0.05, tilt: -0.1 }); break;
    case 'disc': legs({ w: 0.15, zf: 0.165, zb: -0.145, r0: 0.02, r1: 0.014, k: 0.1, kind: 'square' }); round(0.225, 0.075); F(taper([0, SH - 0.05, -0.17], [0, SH + 0.2, -0.215], 0.016, 0.012)); back(ovalPts(0.2, 0.2, 0.36), { th: 0.05, tilt: -0.1 }); break;
    case 'louis': case 'ghostarm': case 'king': {
      const clear = /clear|smoke|plexi|goldclear/.test(o.frame || '');
      if (clear) {
        legs({ kind: 'taper', r0: 0.026, r1: 0.017, k: 0.12 }); p.add(prism(rrectShape(0.46, 0.44, 0.09), 0.035, SH - 0.045, 0.012, 8), FR);
        back(ovalPts(0.2, 0.26 * bh, 0.34 * bh), { M: FR, th: 0.03, r: 0.014, tilt: -0.12, power: 8 }); posts(0.17, 0.13, SH + 0.16, { r: 0.017 });
        if (st === 'ghostarm') for (const s of [-1, 1]) F(tube([[s * 0.22, SH - 0.03, 0.15], [s * 0.255, SH + 0.13, 0.13], [s * 0.255, SH + 0.215, 0.05], [s * 0.225, SH + 0.24, -0.08], [s * 0.17, SH + 0.28, -0.2]], 0.017, 18, 8));
        if (o.pad) pad(0.4, 0.38, 0.05, 0.08, SH + 0.03);
        break;
      }
      legs({ kind: st === 'king' ? 'taper' : 'cabriole', zb: -0.19 }); apron(); pad(0.45, 0.43, 0.085, 0.07);
      posts(0.15, 0.13, SH + 0.13 * bh, { r: 0.017 });
      const tuft = o.tuft ? tufts(0, 0.2, 0.1, 0.085, 3, 4) : null;
      back(ovalPts(0.185, 0.245 * bh, 0.35 * bh), { r: 0.021, th: 0.055, tilt: -0.13, dimple: tuft, rear: o.back === 'cane' ? null : SE });
      break;
    }
    case 'baroque': { // carved gilt frame with a crest
      legs({ kind: 'cabriole' }); apron(0.5, 0.48, 0.07, SH - 0.13); pad(0.46, 0.44, 0.09, 0.06);
      const P = OUTLINE.shield(0.44, 0.52); back(P, { r: 0.026, th: 0.06, y: SH + 0.04, dimple: tufts(0, 0.14, 0.1, 0.09, 3, 4) });
      posts(0.16, 0.15, SH + 0.1, { r: 0.02 });
      for (let i = 0; i < 22; i++) { const [x, y] = resample(P, 22)[i]; F(T(sphere(0.02 + 0.007 * (i % 2), 8, 6), x * 1.05, SH + 0.04 + y * Math.cos(0.14) + 0.004, -0.2 - y * Math.sin(0.14) + 0.012)); }
      for (const [x, y, r] of [[0, 0.555, 0.045], [-0.055, 0.535, 0.03], [0.055, 0.535, 0.03], [0, 0.605, 0.022]]) F(T(sphere(r, 10, 8), x, SH + 0.04 + y, -0.275, 0, 0, 0, 1, 1, 0.5));
      for (const s of [-1, 1]) F(T(torus(0.035, 0.01, 6, 16), s * 0.1, SH - 0.1, 0.245));
      F(T(sphere(0.03, 10, 6), 0, SH - 0.1, 0.245, 0, 0, 0, 1.5, 1, 0.5));
      break;
    }
    case 'tufted': legs({ kind: 'square', r0: 0.022, r1: 0.015, k: 0.08 }); if (o.apron !== 0) apron(0.47, 0.45, 0.03, SH - 0.1); pad(0.48, 0.46, 0.09, 0.05); back(OUTLINE.camel(0.48, 0.52 * bh), { y: SH - 0.04, th: 0.085, tilt: -0.16, bend: 0.9, dimple: tufts(0, 0.16, 0.125, 0.095, 4, 4) }); break;
    case 'bergere': legs({ kind: 'cabriole' }); apron(); pad(0.46, 0.44, 0.09, 0.05); posts(0.18, 0.18, SH + 0.1, { r: 0.017 }); back(OUTLINE.camel(0.44, 0.5 * bh), { y: SH + 0.05, th: 0.06, r: 0.018, dimple: o.back ? null : tufts(0, 0.12, 0.11, 0.09, 4, 4), rear: o.back === 'cane' ? null : SE }); break;
    case 'heart': legs({ w: 0.17, zf: 0.17, zb: -0.15, r0: 0.017, r1: 0.011, k: 0.14 }); round(0.25, 0.085); back(OUTLINE.heart().map(([x, y]) => [x * 1.24, y * 0.88]), { y: SH + 0.1, z: -0.17, th: 0.055, bend: 0.5, tilt: -0.16 }); posts(0.13, 0.14, SH + 0.22, { z: -0.15, z1: -0.215, r: 0.014 }); break;
    case 'lady': legs({ r0: 0.024, r1: 0.017, k: 0.08, M: SE }); pad(0.46, 0.45, 0.1, 0.1); { const g = sweep(ptsPath([[0, 0], [0.17, 0.02], [0.21, 0.14], [0.13, 0.24], [0.17, 0.36], [0.12, 0.44], [0, 0.46], [-0.12, 0.44], [-0.17, 0.36], [-0.13, 0.24], [-0.21, 0.14], [-0.17, 0.02]], true), { y0: -0.035, y1: 0.035, th: 0.075, r: 0.033, n: 56, closed: true, cs: 2 }); g.rotateX(-PI / 2 - 0.14); g.scale(1, 1, 1); p.add(T(g, 0, SH, -0.18), BK); } back(ovalPts(0.1, 0.09, 0.335), { th: 0.06, tilt: -0.14, z: -0.18 }); break;
    case 'keyhole': { // a full back with a round opening above the seat
      legs({ r0: 0.018, r1: 0.011, k: 0.14 }); pad(0.47, 0.45, 0.095, 0.08);
      const hh = 0.47 * bh, g = sweep(ptsPath([[0, 0.02], [0.16, 0.03], [0.215, 0.14], [0.2, 0.3], [0.13, hh * 0.86], [0, hh * 0.9], [-0.13, hh * 0.86], [-0.2, 0.3], [-0.215, 0.14], [-0.16, 0.03]], true), { y0: -0.03, y1: 0.03, th: (t) => 0.05 + 0.09 * Math.pow(Math.sin(PI * t), 4), r: 0.028, n: 56, closed: true, cs: 2 });
      g.rotateX(-PI / 2 - 0.14); p.add(T(g, 0, SH, -0.18), BK); break;
    }
    case 'butterfly': legs({ w: 0.15, zf: 0.165, zb: -0.145, r0: 0.024, r1: 0.018, k: 0.05, M: SE }); round(0.25, 0.13); for (const s of [-1, 1]) S(taper([s * 0.13, SH - 0.04, -0.18], [s * 0.13, SH + 0.14, -0.2], 0.03, 0.03, 12)); B(T(sweep(ptsPath([[-0.24, 0.1], [-0.17, 0.18], [0, 0.17], [0.17, 0.18], [0.24, 0.1], [0.17, 0.02], [0, 0.03], [-0.17, 0.02]], true), { y0: -0.04, y1: 0.04, th: 0.085, r: 0.038, n: 48, closed: true, cs: 2 }).rotateX(-PI / 2 - 0.1), 0, SH + 0.14, -0.19)); B(T(sphere(0.045, 14, 10), 0, SH + 0.24, -0.21, 0, 0, 0, 1, 1.5, 0.85)); break;
    // ---- low rolled and pill backs
    case 'fat': legs({ w: 0.15, zf: 0.15, zb: -0.15, r0: 0.03, r1: 0.027, k: 0.12, h: SH - 0.1, M: o.frame && o.frame !== o.seat ? FR : SE }); round(0.25, 0.14); for (const s of [-1, 1]) S(taper([s * 0.13, SH - 0.05, -0.18], [s * 0.13, SH + 0.24, -0.2], 0.027, 0.025, 12)); B(T(sweep(arcPath(0.34, PI - 0.72, PI + 0.72, 0, 0.13), { y0: SH + 0.21, y1: SH + 0.34, th: 0.12, r: 0.058, n: 20, cs: 3 }), 0, 0, 0)); break;
    case 'pill': { // rounded pad on two posts (or one broad centre post)
      legs({ kind: 'square', r0: 0.02, r1: 0.014, k: 0.08 }); if (o.round) round(0.24, 0.09); else pad(0.47, 0.45, 0.08, 0.09);
      const y0 = SH + (stool ? 0.17 : 0.24), bk = o.back === 'cane';
      if (o.post === 'centre') F(T(box(0.13, 0.3, 0.02, 0.006), 0, SH + 0.1, -0.215, -0.1)); else posts(0.17, 0.17, y0 + 0.12, { r: 0.015, z1: -0.22 });
      back(rrPts(0.46, bk ? 0.17 : 0.22, bk ? 0.08 : 0.1, y0 + 0.1 - SH), { th: bk ? 0.012 : 0.07, bend: 0.42, tilt: -0.1, r: bk ? 0.016 : 0, z: -0.19 });
      break;
    }
    case 'stoolback': legs({ w: 0.15, zf: 0.165, zb: -0.145, r0: 0.02, r1: 0.014, k: 0.08 }); round(0.235, 0.09); posts(0.17, 0.18, SH + 0.24, { z1: -0.2, r: 0.013 }); wrap(2.1, SH + (stool ? 0.16 : 0.22), SH + (stool ? 0.27 : 0.35), { r: 0.23, th: 0.045 }); break;
    case 'soft': legs({ r0: 0.014, r1: 0.009, k: 0.14 }); pad(0.47, 0.46, 0.1, 0.09); B(sweep(arcPath(0.23, PI - 1.35, PI + 1.35, 0, 0.0), { y0: (t) => SH - 0.09 + 0 * t, y1: (t) => SH + 0.02 + 0.44 * bh * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.55), th: 0.055, r: 0.026, n: 30, lean: 0.12, cs: 2, seams: o.seams || 0 })); break;
    case 'channel': legs({ w: 0.15, zf: 0.165, zb: -0.145, r0: 0.014, r1: 0.009, k: 0.14 }); round(0.245, 0.1); wrap(2.5, SH - 0.06, SH + 0.36 * bh, { th: 0.06, r: 0.235, seams: 8, lean: 0.12, rc: 0.026 }); break;
    case 'shell': legs({ r0: 0.014, r1: 0.009, k: 0.14 }); pad(0.46, 0.45, 0.095, 0.1); B(sweep(arcPath(0.235, PI - 1.2, PI + 1.2, 0, 0.01), { y0: SH - 0.05, y1: (t) => SH + 0.18 + 0.26 * bh * Math.sin(PI * (0.08 + 0.84 * t)) + 0.012 * Math.abs(Math.sin(PI * 7 * t)), th: 0.055, r: 0.026, lean: 0.2, seams: 7, depth: 0.018, cs: 2 })); break;
    case 'scoop': legs({ w: 0.15, zf: 0.165, zb: -0.145, r0: 0.014, r1: 0.009, k: 0.14 }); round(0.24, 0.095); B(sweep(arcPath(0.232, PI - 1.45, PI + 1.45, 0, 0.01), { y0: (t) => SH + 0.19 * Math.pow(Math.max(0, Math.sin(PI * t)), 0.8) - 0.075, y1: (t) => SH + 0.07 + 0.24 * bh * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.7), th: 0.045, r: 0.021, lean: 0.09, n: 30, cs: 2 })); break;
    case 'arch': legs({ w: 0.15, zf: 0.165, zb: -0.145, r0: 0.014, r1: 0.009, k: 0.12 }); round(0.245, 0.095); B(sweep(arcPath(0.24, PI - 1.45, PI + 1.45, 0, 0.0), { y0: (t) => SH - 0.05 + 0.16 * Math.pow(Math.max(0, Math.sin(PI * (t - 0.12) / 0.76)), 0.8), y1: (t) => SH + 0.05 + 0.32 * bh * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.7), th: 0.05, r: 0.023, lean: 0.1, n: 34, cs: 2 })); break;
    case 'tub': legs({ w: 0.15, zf: 0.165, zb: -0.145, r0: 0.016, r1: 0.01, k: 0.12 }); round(0.245, 0.1); wrap(3.3, SH - 0.09, SH + 0.3 * bh, { th: 0.055, r: 0.24, lean: 0.06, rc: 0.026 }); break;
    case 'barrel': legs({ r0: 0.024, r1: 0.018, k: 0.02, w: 0.2, h: 0.24 }); round(0.25, 0.12); p.add(T(cyl(0.24, 0.24, SH - 0.3, 36), 0, 0.23 + (SH - 0.3) / 2, 0.01), SE); B(sweep(arcPath(0.265, PI - 1.9, PI + 1.9, 0, 0.01), { y0: 0.24, y1: (t) => SH + 0.17 + 0.12 * Math.sin(PI * t), th: 0.08, r: 0.036, n: 34, cs: 2 })); break;
    case 'dudet': { round(0.24, 0.13); S(T(cyl(0.21, 0.2, SH - 0.1, 32), 0, (SH - 0.1) / 2, 0)); B(sweep(arcPath(0.255, PI - 1.35, PI + 1.35, 0, 0.0), { y0: 0.0, y1: (t) => SH + 0.09 + 0.27 * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.6), th: 0.09, r: 0.04, n: 30, cs: 2 })); for (const s of [-1, 1]) S(tube([[s * 0.255, 0.05, 0.17], [s * 0.265, SH - 0.05, 0.17], [s * 0.265, SH + 0.13, 0.11], [s * 0.255, SH + 0.15, -0.04]], 0.047, 20, 12)); break; }
    // ---- open sculptural frames
    case 'elsie': case 'squareopen': { // upholstered window-frame back
      const fat = st === 'elsie' ? 0.058 : 0.07; legs({ kind: 'square', r0: 0.024, r1: 0.017, k: 0.04, M: o.frame === 'seat' ? SE : FR }); pad(0.49, 0.47, 0.11, 0.04);
      const w = 0.2, h0 = 0.05, h1 = 0.42 * bh; B(T(sweep(ptsPath(rrPts(2 * w, h1 - h0, 0.05, (h0 + h1) / 2), true), { y0: -0.03, y1: 0.03, th: fat, r: 0.022, n: 52, closed: true, cs: 2 }).rotateX(-PI / 2 - 0.12), 0, SH, -0.2)); for (const s of [-1, 1]) B(block(0.05, 0.12, 0.05, s * 0.17, SH - 0.06, -0.21, 0.02)); break;
    }
    case 'open': case 'hazal': { // rounded slab back with a gap over the seat
      const h = st === 'hazal'; legs({ kind: 'square', r0: h ? 0.032 : 0.02, r1: h ? 0.026 : 0.014, k: 0.05, M: h ? SE : FR }); pad(0.48, 0.46, h ? 0.13 : 0.08, 0.09);
      for (const s of [-1, 1]) p.add(taper([s * 0.18, SH - 0.06, -0.19], [s * 0.185, SH + 0.34 * bh, -0.23], h ? 0.032 : 0.016, h ? 0.034 : 0.015, 12), h ? SE : FR);
      B(sweep(arcPath(0.5, PI - 0.46, PI + 0.46, 0, 0.265), { y0: SH + (stool ? 0.14 : 0.23), y1: SH + (stool ? 0.3 : 0.42), th: h ? 0.085 : 0.05, r: h ? 0.04 : 0.023, n: 18, cs: 2 })); break;
    }
    case 'tiffany': case 'sculpt': { // one angular ribbon forms back and arms
      const sc = st === 'sculpt'; legs({ kind: 'square', r0: 0.026, r1: 0.015, k: 0.1, M: sc && o.frame === o.seat ? SE : FR }); pad(0.48, 0.47, 0.12, 0.05);
      B(sweep(ptsPath([[0.27, 0.16], [0.275, 0.02], [0.26, -0.16], [0.16, -0.25], [0, -0.265], [-0.16, -0.25], [-0.26, -0.16], [-0.275, 0.02], [-0.27, 0.16]]), { y0: (t) => SH + 0.1 + (sc ? 0.05 : 0.1) * Math.sin(PI * t), y1: (t) => SH + 0.2 + (sc ? 0.26 : 0.2) * Math.pow(Math.sin(PI * t), 1.4), th: 0.055, r: 0.022, n: 34, cs: 2 }));
      for (const s of [-1, 1]) { B(sweep(linePath(s * 0.255, 0.17, s * 0.262, 0.06), { y0: SH - 0.1, y1: SH + 0.2, th: 0.05, r: 0.02, n: 4, cs: 2 })); B(sweep(linePath(s * 0.2, -0.225, s * 0.11, -0.25), { y0: SH - 0.09, y1: SH + 0.26, th: 0.05, r: 0.02, n: 4, cs: 2 })); } break;
    }
    case 'viva': legs({ r0: 0.038, r1: 0.034, k: 0.06, w: 0.15, zf: 0.16, h: SH - 0.1, M: SE }); pad(0.5, 0.47, 0.14, 0.12); B(T(cushion(smooth(mirror([[0, 0], [0.09, 0.02], [0.13, 0.18], [0.25, 0.34], [0.25, 0.44], [0.12, 0.43], [0, 0.37]])), 0.055, { back: 0.045, n: 48, rings: 6, power: 4, bend: 0.6, tilt: -0.12 }), 0, SH - 0.02, -0.19)); break;
    // ---- timber
    case 'crossback': case 'chiavari': case 'napoleon': case 'ladder': case 'spindle': case 'cafe': case 'fan': case 'pipe': {
      const w = 0.19, top = SH + (stool ? 0.34 : 0.45), z1 = -0.24, thin = st === 'pipe';
      legs({ r0: thin ? 0.01 : 0.017, r1: thin ? 0.008 : 0.013, k: st === 'chiavari' || st === 'napoleon' ? 0.03 : 0.1, kind: st === 'napoleon' ? 'turned' : 'taper' });
      if (o.seat === 'natural' || o.seat === 'cane' || o.round) round(0.22, 0.05); else pad(0.42, 0.41, 0.06, 0.05); apron(0.43, 0.42, 0.025, SH - 0.075);
      const at = (y) => -0.185 + (z1 + 0.185) * ((y - SH) / (top - SH));
      if (st === 'crossback' || st === 'cafe') { // bentwood hoop
        F(tube([[-w, SH - 0.05, -0.18], [-w * 1.02, SH + 0.2, at(SH + 0.2)], [-w * 0.92, top - 0.05, at(top - 0.05)], [-w * 0.45, top, z1 - 0.012], [w * 0.45, top, z1 - 0.012], [w * 0.92, top - 0.05, at(top - 0.05)], [w * 1.02, SH + 0.2, at(SH + 0.2)], [w, SH - 0.05, -0.18]], 0.0145, 40, 8));
        if (st === 'crossback') { F(tube([[-w, SH + 0.02, -0.18], [-0.03, SH + 0.2, at(SH + 0.2) - 0.012], [w * 0.75, top - 0.03, z1]], 0.0085, 16, 6)); F(tube([[w, SH + 0.02, -0.18], [0.03, SH + 0.2, at(SH + 0.2) + 0.006], [-w * 0.75, top - 0.03, z1]], 0.0085, 16, 6)); F(T(torus(0.018, 0.006, 6, 14), 0, SH + 0.21, at(SH + 0.21))); }
        else for (let i = -2; i <= 2; i++) F(rod([i * 0.055, SH - 0.02, -0.18], [i * 0.062, top - 0.02, z1 - 0.006], 0.007, 6));
        F(T(torus(0.17, 0.008, 6, 28), 0, SH * 0.45, 0.0, PI / 2)); break;
      }
      for (const s of [-1, 1]) { F(taper([s * w, SH - 0.05, -0.185], [s * w, top, z1], thin ? 0.009 : 0.0145, thin ? 0.008 : 0.012, 8)); if (!thin) F(T(sphere(0.016, 8, 6), s * w, top + 0.008, z1)); }
      const bar = (y, r = 0.009, q = w) => F(rod([-q, y, at(y)], [q, y, at(y)], r, 8)), bars = (n, a, b, r = 0.007, q = 0.14) => { for (let i = 0; i < n; i++) { const x = -q + (2 * q * i) / (n - 1); F(rod([x, a, at(a)], [x, b, at(b)], r, 6)); } };
      if (st === 'chiavari') { bar(top - 0.015, 0.01); bar(top - 0.055, 0.007); bar(top - 0.1, 0.007); bar(SH + 0.1, 0.009); bars(5, SH + 0.1, top - 0.1, 0.0075, 0.12); for (const y of [0.13, 0.25]) for (const [a, b, c, d] of [[-w, 0.19, w, 0.19], [-w, -0.18, -w, 0.19], [w, -0.18, w, 0.19]]) F(rod([a, y, b], [c, y, d], 0.0075, 6)); }
      else if (st === 'napoleon') { F(T(box(0.4, 0.07, 0.024, 0.01), 0, top - 0.02, z1 + 0.004, -0.1)); bar(SH + 0.09, 0.011); bars(7, SH + 0.09, top - 0.05, 0.0085, 0.13); for (let i = -1; i <= 1; i++) F(T(sphere(0.017, 8, 6), i * 0.087, SH + 0.24, at(SH + 0.24))); }
      else if (st === 'ladder') for (const y of [0.1, 0.2, 0.3]) F(T(box(0.37, 0.045, 0.016, 0.006), 0, SH + y * (stool ? 0.95 : 1.25), at(SH + y * (stool ? 0.95 : 1.25)), -0.1));
      else if (thin) { F(tube([[-w, top - 0.03, at(top - 0.03)], [-w * 0.6, top, z1], [w * 0.6, top, z1], [w, top - 0.03, at(top - 0.03)]], 0.009, 14, 6)); bars(7, SH - 0.02, top - 0.006, 0.0055, 0.15); if (!stool) break; F(T(torus(0.21, 0.008, 6, 32), 0, 0.27, 0, PI / 2)); }
      else { F(sweep(arcPath(0.45, PI - 0.46, PI + 0.46, 0, 0.21), { y0: top - 0.07, y1: top + 0.005, th: 0.022, r: 0.01, n: 14, cs: 1 })); bars(st === 'fan' ? 5 : 6, SH - 0.01, top - 0.05, 0.008, st === 'fan' ? 0.07 : 0.14); if (st === 'fan') for (const s of [-1, 1]) F(rod([s * 0.03, SH - 0.01, -0.185], [s * 0.15, top - 0.05, z1], 0.007, 6)); }
      break;
    }
    case 'bentwood': { legs({ w: 0.15, zf: 0.165, zb: -0.145, r0: 0.016, r1: 0.012, k: 0.14 }); round(0.215, 0.045); F(T(torus(0.215, 0.014, 8, 40), 0, SH - 0.032, 0.01, PI / 2)); const hoop = (w, h, r) => F(tube([[-w, SH - 0.04, -0.17], [-w * 1.03, SH + h * 0.45, -0.205], [-w * 0.75, SH + h * 0.88, -0.235], [0, SH + h, -0.245], [w * 0.75, SH + h * 0.88, -0.235], [w * 1.03, SH + h * 0.45, -0.205], [w, SH - 0.04, -0.17]], r, 40, 8)); hoop(0.19, stool ? 0.34 : 0.45, 0.0145); hoop(0.115, stool ? 0.25 : 0.34, 0.0105); F(T(torus(0.175, 0.0095, 6, 32), 0, SH * 0.5, 0, PI / 2)); break; }
    case 'cane': case 'caneback': case 'riviera': case 'verona': case 'flare': { // cane panel in a timber frame
      const h = (stool ? 0.32 : 0.46), rv = st === 'riviera', P = st === 'flare' ? smooth(mirror([[0, 0], [0.13, 0], [0.15, 0.2], [0.2, 0.44], [0.21, 0.5], [0.1, 0.505], [0, 0.52]])) : rv ? rrPts(0.4, h - 0.06, 0.06, (h + 0.06) / 2, 0.16) : st === 'verona' ? rrPts(0.46, h - 0.02, 0.04, (h + 0.02) / 2) : rrPts(0.4, h - 0.15, 0.03, (h + 0.15) / 2);
      legs({ kind: rv ? 'taper' : 'square', r0: 0.021, r1: 0.015, k: 0.06 }); if (o.seat === 'natural' || o.seat === 'cane') { apron(0.45, 0.44, 0.035, SH - 0.055); p.add(prism(rrectShape(0.39, 0.38, 0.05), 0.012, SH - 0.02, 0.003, 6), ['cane', null]); } else { apron(0.46, 0.45, 0.03, SH - 0.1); pad(0.46, 0.45, 0.075, rv ? 0.12 : 0.05); }
      posts(0.185, 0.19, SH + (st === 'flare' ? 0.12 : h * 0.7), { r: 0.016, z1: -0.225 });
      const pd = !!(o.back && o.back !== 'cane'); back(P, { th: pd ? 0.045 : 0.012, r: 0.0165, bend: st === 'verona' ? 0.33 : 0.8, tilt: -0.12, M: pd ? BK : ['cane', null], z: -0.195 });
      if (st === 'verona') for (const s of [-1, 1]) F(tube([[s * 0.225, SH - 0.02, 0.17], [s * 0.235, SH + 0.14, 0.05], [s * 0.225, SH + 0.3, -0.12]], 0.015, 14, 8)); break;
    }
    case 'wishbone': legs({ r0: 0.017, r1: 0.013, k: 0.02, zb: -0.17 }); apron(0.46, 0.43, 0.03, SH - 0.05); p.add(prism(rrectShape(0.43, 0.4, 0.05), 0.022, SH - 0.02, 0.006, 6), o.seat === 'black' ? ['wicker', null] : ['wicker', null]); F(tube([[-0.29, SH + 0.24, 0.1], [-0.275, SH + 0.255, -0.05], [-0.18, SH + 0.275, -0.2], [0, SH + 0.285, -0.25], [0.18, SH + 0.275, -0.2], [0.275, SH + 0.255, -0.05], [0.29, SH + 0.24, 0.1]], 0.0155, 40, 8)); for (const s of [-1, 1]) { F(tube([[s * 0.19, SH - 0.04, -0.17], [s * 0.21, SH + 0.12, -0.16], [s * 0.265, SH + 0.25, -0.06]], 0.0155, 16, 8)); F(tube([[0, SH + 0.09, -0.2], [s * 0.02, SH + 0.15, -0.215], [s * 0.07, SH + 0.275, -0.245]], 0.011, 12, 6)); } F(taper([0, SH - 0.04, -0.18], [0, SH + 0.12, -0.205], 0.014, 0.012)); for (const [x0, z0, x1, z1] of [[-0.19, -0.17, -0.19, 0.19], [0.19, -0.17, 0.19, 0.19], [-0.19, 0.19, 0.19, 0.19]]) F(rod([x0, 0.2, z0], [x1, 0.2, z1], 0.009, 6)); break;
    case 'chorn': legs({ r0: 0.02, r1: 0.011, k: 0.14 }); pad(0.46, 0.43, 0.055, 0.12); posts(0.17, 0.19, SH + (stool ? 0.2 : 0.27), { r: 0.0175, z1: -0.2 }); F(sweep(arcPath(0.27, PI - 1.05, PI + 1.05, 0, 0.04), { y0: (t) => SH + (stool ? 0.17 : 0.245) + 0.03 * Math.abs(2 * t - 1), y1: (t) => SH + (stool ? 0.25 : 0.325) - 0.012 * Math.abs(2 * t - 1), th: (t) => 0.034 - 0.016 * Math.abs(2 * t - 1), r: 0.013, n: 26, cs: 2, lean: 0.2 })); break;
    // ---- metal, plastic and woven shells
    case 'masters': legs({ r0: 0.017, r1: 0.012, k: 0.1 }); p.add(prism(rrectShape(0.45, 0.43, 0.12), 0.025, SH - 0.03, 0.01, 8), FR); for (const [k, y, dx] of [[1, 0.36, 0], [0.92, 0.3, 0.012], [1.06, 0.25, -0.01]]) F(tube([[-0.24 * k, SH + 0.2, 0.13], [-0.265 * k, SH + 0.225, -0.02], [-0.2 * k + dx, SH + y - 0.03, -0.2], [0, SH + y, -0.24], [0.2 * k + dx, SH + y - 0.03, -0.2], [0.265 * k, SH + 0.225, -0.02], [0.24 * k, SH + 0.2, 0.13]], 0.0115, 36, 7)); for (const s of [-1, 1]) { F(tube([[s * 0.19, SH - 0.03, 0.17], [s * 0.245, SH + 0.1, 0.15], [s * 0.255, SH + 0.215, 0.05]], 0.0125, 12, 7)); for (const x of [0.06, 0.15]) F(tube([[s * x, SH - 0.02, -0.18], [s * x * 1.25, SH + 0.17, -0.22], [s * x * 0.7, SH + 0.34, -0.235]], 0.0105, 12, 7)); } break;
    case 'wave': { const r = 0.007; legs({ r0: 0.009, r1: 0.009, k: 0.02, w: 0.2 }); for (const [a, b, c, d] of [[-0.2, 0.19, 0.2, 0.19], [-0.2, -0.18, 0.2, -0.18], [-0.2, -0.18, -0.2, 0.19], [0.2, -0.18, 0.2, 0.19]]) F(rod([a, SH - 0.075, b], [c, SH - 0.075, d], r)); pad(0.42, 0.4, 0.06, 0.04); const h = stool ? 0.34 : 0.44; for (let j = 0; j < 3; j++) { const pts = []; for (let i = 0; i <= 28; i++) { const t = i / 28; pts.push([-0.2 + 0.4 * t, SH + 0.09 + (j * h) / 3.1 + 0.042 * Math.sin(t * PI * 7), -0.2 - 0.04 * (j / 2)]); } F(tube(pts, r, 70, 6)); } for (const s of [-1, 1]) F(rod([s * 0.2, SH - 0.08, -0.18], [s * 0.2, SH + h - 0.03, -0.245], r * 1.15)); break; }
    case 'castiron': { // openwork garden armchair
      legs({ kind: 'cabriole', w: 0.2 }); p.add(prism(rrectShape(0.46, 0.44, 0.2), 0.018, SH - 0.03, 0.006, 10), FR); if (o.pad) round(0.2, 0.05, SH + 0.02);
      const N = (g, x, y) => F(T(g, x, SH + y, -0.2 - y * 0.16)); const P = OUTLINE.shield(0.46, 0.46); F(T(rim(P, 0.012, { tilt: -0.16 }), 0, SH, -0.2));
      N(torus(0.05, 0.007, 5, 20), 0, 0.27); for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * PI; N(torus(0.038, 0.006, 5, 16), Math.cos(a) * 0.092, 0.27 + Math.sin(a) * 0.092); } for (const s of [-1, 1]) { N(torus(0.055, 0.007, 5, 20), s * 0.11, 0.1); N(torus(0.03, 0.006, 5, 16), s * 0.045, 0.06); N(torus(0.03, 0.006, 5, 14), s * 0.165, 0.3); F(tube([[s * 0.2, SH + 0.2, -0.22], [s * 0.27, SH + 0.215, -0.05], [s * 0.285, SH + 0.2, 0.12], [s * 0.25, SH + 0.14, 0.16], [s * 0.225, SH - 0.02, 0.13]], 0.011, 26, 7)); F(T(torus(0.045, 0.006, 5, 18), s * 0.262, SH + 0.1, 0.0, 0, PI / 2)); F(T(torus(0.03, 0.006, 5, 14), s * 0.258, SH + 0.11, -0.09, 0, PI / 2)); } break;
    }
    case 'cage': { // wire basket stool
      legs({ r0: 0.008, r1: 0.008, k: 0.16, w: 0.16, zf: 0.16, zb: -0.16 }); round(0.19, 0.05, SH + 0.01); const R = 0.245, h = 0.17; F(T(torus(R, 0.009, 6, 40), 0, SH + h, -0.02, PI / 2 - 0.2)); for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * PI, y = SH + h + Math.cos(a) * -R * 0.2; F(tube([[Math.sin(a) * 0.12, SH - 0.05, Math.cos(a) * 0.12], [Math.sin(a) * 0.21, SH + 0.01, Math.cos(a) * 0.2], [Math.sin(a) * R, y, Math.cos(a) * R - 0.02]], 0.0045, 7, 5)); } break;
    }
    case 'tolix': { const M = FR; for (const [x, z] of corners(0.17, 0.17, -0.17)) p.add(taper([x, SH - 0.03, z], [x * 1.25, 0, z * 1.25], 0.026, 0.02, 4), M); p.add(prism(rrectShape(0.38, 0.38, 0.06), 0.035, SH - 0.035, 0.008, 6), M); if (stool) for (const y of [0.24]) for (const [a, b] of [[0, 1], [2, 3], [0, 2], [1, 3]]) { const C = corners(0.2, 0.2, -0.2); p.add(rod([C[a][0], y, C[a][1]], [C[b][0], y, C[b][1]], 0.01, 6), M); } p.add(rim([[-0.17, 0], [-0.175, 0.2], [-0.12, 0.32], [0, 0.35], [0.12, 0.32], [0.175, 0.2], [0.17, 0]], 0.012, { n: 30, open: true, tilt: -0.14 }).translate(0, SH, -0.17), M); p.add(T(box(0.1, 0.34, 0.008), 0, SH + 0.17, -0.195, -0.14), M); break; }
    case 'canetub': legs({ w: 0.17, zf: 0.17, zb: -0.16, r0: 0.018, r1: 0.013, k: 0.08 }); round(0.23, 0.07); { const P = arcPath(0.245, PI - 1.6, PI + 1.6); p.add(sweep(P, { y0: SH + 0.02, y1: SH + 0.27 * bh, th: 0.012, r: 0.005, n: 32, cs: 1 }), ['cane', null]); for (const [a, b] of [[SH - 0.02, SH + 0.02], [SH + 0.26 * bh, SH + 0.3 * bh]]) F(sweep(P, { y0: a, y1: b, th: 0.03, r: 0.013, n: 32, cs: 1 })); for (let i = 0; i <= 5; i++) { const a = PI - 1.58 + (3.16 * i) / 5; F(rod([Math.sin(a) * 0.245, SH - 0.02, Math.cos(a) * 0.245], [Math.sin(a) * 0.245, SH + 0.28 * bh, Math.cos(a) * 0.245], 0.011)); } } break;
    case 'rattan': legs({ r0: 0.012, r1: 0.01, k: 0.16 }); p.add(sweep(arcPath(0.24, PI - 1.65, PI + 1.65, 0, 0.0), { y0: SH - 0.1, y1: (t) => SH + 0.06 + 0.28 * bh * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.7), th: 0.02, r: 0.009, n: 28, cs: 1, lean: 0.14 }), ['wicker', null]); p.add(T(cyl(0.235, 0.2, 0.07, 32), 0, SH - 0.075, 0.01), ['wicker', null]); round(0.21, 0.05, SH + 0.01); break;
    case 'parsons': legs({ kind: 'square', r0: 0.026, r1: 0.018, k: 0.02 }); pad(0.44, 0.44, 0.12, 0.03); back(rrPts(0.44, stool ? 0.3 : 0.5, 0.03, stool ? 0.13 : 0.22), { th: 0.07, tilt: -0.08, y: SH - 0.02, power: 10 }); break;
    default: legs({}); pad(); back(rrPts(0.44, 0.44, 0.06, 0.26), { th: 0.06 });
  }
}

// ---------------------------------------------------------------- sofas
// Footprints [w, d, shape] used by the editor.
export const SOFA_FOOT = {
  round: [2.3, 2.3, 'round'], donut: [2.25, 2.25, 'round'], ringbig: [5, 5, 'round'], pod: [2.9, 1.7, 'round'], podrect: [2.6, 1.7], curve: [3.3, 1.6], longcurve: [4.4, 1.7], arc: [10, 2.6], halfmoon: [2.6, 1.3], scallop: [2.3, 1.1],
  crescent: [2.6, 1.15], blobsofa: [2.1, 1.05], blobchair: [1, 1, 'round'], tubchair: [0.95, 0.9], tubsofa: [1.85, 0.95], fringe: [2.3, 1.05], fringechair: [0.95, 0.95], corner: [2.6, 2.6], island: [3, 3], tuxedo: [3.3, 3.3, 'round'], banana: [6.4, 3], bubble: [5.4, 2.4],
  set: [4.4, 2.6], louisset: [4.4, 2.6], woodset: [4.4, 2.6], rattanset: [4.4, 2.6], modular: [2.2, 0.95], armless: [1.6, 0.9], rollback: [4, 1], ironsofa: [1.4, 0.75], ironchair: [0.65, 0.7], ironottoman: [0.65, 0.6], ironbench: [1.6, 0.65],
  bohosofa: [1.8, 0.8], bohochair: [0.7, 0.75], bohocorner: [0.75, 0.75], selma: [1.8, 0.8], selmachair: [0.9, 0.8], athens: [0.95, 0.95, 'round'], woodsofa: [2, 0.85], woodchair: [0.9, 0.85], framesofa: [1.85, 0.9], framechair: [0.95, 0.9], bench: [1.8, 0.62], bolster: [1.8, 0.75], tuftbench: [1.5, 0.5], oakbench: [1.5, 0.6], oakchair: [0.75, 0.6], oakstool: [0.6, 0.4], louischair: [0.7, 0.7], canechair: [0.7, 0.65], louis: [1.75, 0.8], chaise: [2, 0.85], daybed: [2, 0.8], sculpt: [2, 0.95], cloud: [2.2, 1.05], channel: [2.2, 0.95], classic: [2.1, 0.95], louissofa: [1.6, 0.8],
};
export function sofaBuild(p, o, table) {
  const C = fabric(o.color || 'cream'), LEG = finish(o.legs || 'gold'), WD = finish(o.wood || 'oak'), PIL = fabric(o.pillow || o.color || 'cream');
  const SH = 0.43, S = (g) => p.add(g, C);
  const feet = (list, h = 0.09, r = 0.017, M = LEG) => { for (const [x, z] of list) p.add(taper([x, h, z], [x * 1.01, 0, z * 1.01], r, r * 0.65, 10), M); };
  const four = (w, d) => [[-w, -d], [w, -d], [-w, d], [w, d]];
  // a loose seat cushion lying flat
  const cush = (w, d, th, x, y, z, ry = 0, M = C, r = 0.07) => p.add(T(cushion(rrPts(w, d, r), th * 0.6, { back: th * 0.4, n: 44, rings: 5, power: 7 }).rotateX(-PI / 2), x, y + th * 0.4, z, 0, ry), M);
  const pillow = (x, y, z, ry = 0, s = 0.42, M = PIL, tilt = -0.28) => p.add(T(cushion(rrPts(s, s, 0.05), 0.075, { back: 0.075, n: 36, rings: 6, power: 2.2 }).rotateX(tilt), x, y + s / 2, z, 0, ry), M);
  // a straight sofa body between the arms
  const straight = (w, { d = 0.88, backH = 0.82, arm = 0.17, armH = 0.62, legs = 0.09, seams = 0, bt = 0.2, n = Math.max(1, Math.round((w - 2 * arm) / 0.68)), r = 0.07, lean = -0.12 } = {}) => {
    if (legs) feet(four(w / 2 - 0.09, d / 2 - 0.09), legs);
    S(block(w - 0.02, SH - legs - 0.13, d - 0.04, 0, legs, 0, 0.035));
    const iw = w - 2 * arm;
    for (let i = 0; i < n; i++) cush(iw / n - 0.006, d - bt - 0.02, 0.17, -iw / 2 + (iw / n) * (i + 0.5), SH - 0.13, bt / 2 + 0.0);
    S(sweep(linePath(-w / 2 + arm * 0.3, -d / 2 + bt / 2, w / 2 - arm * 0.3, -d / 2 + bt / 2), { y0: legs + 0.02, y1: backH, th: bt, r, n: 20, seams, lean, depth: 0.03 }));
    if (arm) for (const s of [-1, 1]) S(sweep(linePath(s * (w / 2 - arm / 2), -d / 2 + 0.02, s * (w / 2 - arm / 2), d / 2), { y0: legs, y1: armH, th: arm, r: Math.min(r, arm * 0.48), n: 10 }));
  };
  // seat and back wrapped round a path: path runs along the back
  const banquette = (path, { depth = 0.62, backH = 0.8, bt = 0.2, seams = 0, closed = false, plinth = true, n = 48, r = 0.07, seatSeams = 0, h = SH } = {}) => {
    const inner = (k) => Object.assign((t) => { const [x, z, nx, nz] = path(t); return [x + nx * k, z + nz * k, nx, nz]; }, { len: path.len });
    const y0 = plinth ? 0.07 : 0.03;
    if (plinth) p.add(sweep(inner(-depth / 2), { y0: 0, y1: y0 + 0.02, th: depth + bt * 0.6, r: 0.005, closed, n }), finish('black'));
    S(sweep(inner(-depth / 2 - bt * 0.35), { y0, y1: h, th: depth + bt * 0.3, r, closed, n, seams: seatSeams || seams, puff: 0.012, depth: 0.016 }));
    S(sweep(path, { y0, y1: backH, th: bt, r: Math.min(r, bt * 0.48), closed, n, seams, depth: 0.03, lean: 0.06 }));
  };
  const island = (rx, rz, coreH, seams, sq = 0) => { // seat all round a raised core
    const pts = (k) => (sq ? rrPts(2 * (rx - k), 2 * (rz - k), 0.18) : ovalPts(rx - k, rz - k, 0, 40)).map(([x, y]) => [x, -y]);
    const D = Math.min(0.72, rz * 0.62), c = Math.max(0.12, rz - D);
    p.add(prism(new THREE.Shape(pts(0.05).map(([x, z]) => new THREE.Vector2(x, z))), 0.06, 0), finish('black'));
    S(sweep(ptsPath(pts(D / 2), true), { y0: 0.05, y1: SH, th: D, r: 0.09, closed: true, n: 72, seams, depth: 0.025 }));
    S(sweep(ptsPath(pts(D + 0.03), true), { y0: 0.2, y1: coreH, th: 0.24, r: 0.1, closed: true, n: 72, seams: Math.round(seams * 0.8), depth: 0.03, lean: -0.15 }));
    if (c > 0.16) S(prism(new THREE.Shape(pts(D + 0.08).map(([x, z]) => new THREE.Vector2(x, z))), coreH - 0.1, 0.02, 0.02));
  };
  const place = (build, x, z, ry, sc = 1) => { const P2 = new p.constructor(); build(P2); for (const q of P2.build()) p.add(T(q.geom, x, 0, z, 0, ry, 0, sc), q.mat, q.color); };
  const timber = (w, d, { arm = 0.62, back = 0.78, slats = 0, th = 0.06, M = WD } = {}) => { // open wooden frame
    for (const s of [-1, 1]) { p.add(block(th, arm, th, s * (w / 2 - th / 2), 0, d / 2 - th / 2, 0.008), M); p.add(T(block(th, back, th, 0, 0, 0, 0.008), s * (w / 2 - th / 2), 0, -d / 2 + th / 2, -0.06), M); p.add(block(th * 1.3, 0.035, d, s * (w / 2 - th / 2), arm - 0.03, 0, 0.012), M); }
    p.add(block(w, 0.09, 0.035, 0, 0.2, d / 2 - 0.03, 0.006), M); p.add(block(w, 0.09, 0.035, 0, 0.2, -d / 2 + 0.04, 0.006), M); p.add(block(w - 0.05, 0.03, d - 0.08, 0, 0.26, 0), M);
    p.add(block(w, 0.07, 0.035, 0, back - 0.08, -d / 2 - 0.02, 0.01), M); for (let i = 0; i < slats; i++) p.add(T(block(0.05, back - 0.36, 0.018, 0, 0, 0, 0.004), -w / 2 + (w * (i + 1)) / (slats + 1), 0.29, -d / 2 + 0.02, -0.06), M);
  };
  const louis = (w, d = 0.76, h = 1.0, arms = true) => { // show-wood sofa or armchair
    const W = o.wood ? WD : finish('white');
    const N = w > 1.1 ? 5 : 1; for (let i = 0; i <= N; i++) for (const s of [-1, 1]) { const x = -w / 2 + 0.06 + ((w - 0.12) * i) / N; if (i > 0 && i < N && (s < 0 || i % 2)) continue; p.add(tube([[x, 0.3, s * (d / 2 - 0.06)], [x, 0.22, s * (d / 2 - 0.03)], [x, 0.07, s * (d / 2 - 0.075)], [x, 0.01, s * (d / 2 - 0.02)]], 0.021, 10, 8), W); }
    p.add(prism(rrectShape(w, d, 0.08), 0.07, 0.27, 0.012, 8), W); cush(w - 0.08, d - 0.08, 0.14, 0, 0.32, 0.01);
    const P = smooth(mirror([[0, 0], [w * 0.44, 0], [w * 0.47, 0.2], [w * 0.46, 0.4], [w * 0.34, 0.47], [w * 0.17, 0.5], [0, h - 0.42]]), 56);
    p.add(T(cushion(P, 0.05, { back: 0.03, n: 56, rings: 6, power: 6, tilt: -0.14, dimple: o.tuft ? (x, y) => { let v = 0; for (let j = 0; j < 3; j++) for (let i = -8; i <= 8; i++) { const q = (x - (i + (j % 2) / 2) * 0.16) ** 2 + (y - 0.12 - j * 0.12) ** 2; v += 0.018 * Math.exp(-q / 0.0014); } return Math.min(0.02, v); } : null }), 0, 0.42, -d / 2 + 0.08), C);
    p.add(T(rim(P, 0.02, { n: 60, tilt: -0.14, rs: 8 }), 0, 0.42, -d / 2 + 0.08), W); p.add(T(sphere(0.045, 10, 8), 0, 0.42 + h - 0.42, -d / 2 + 0.08 - (h - 0.42) * 0.14, 0, 0, 0, 1.8, 0.8, 0.6), W);
    if (arms) for (const s of [-1, 1]) { p.add(tube([[s * (w / 2 - 0.05), 0.66, -d / 2 + 0.03], [s * (w / 2), 0.66, -0.08], [s * (w / 2 + 0.01), 0.64, 0.14], [s * (w / 2 - 0.02), 0.52, 0.17], [s * (w / 2 - 0.03), 0.33, 0.13]], 0.018, 24, 8), W); p.add(T(cushion(rrPts(0.24, 0.07, 0.03), 0.03, { n: 20, rings: 4 }), s * (w / 2 - 0.0), 0.68, 0.0, -PI / 2, 0, PI / 2), C); }
  };
  const iron = (w, d, back = true, armH = 0.62) => { const M = finish('iron'), r = 0.0095, f = four(w / 2 - 0.02, d / 2 - 0.03), E = (a, b) => p.add(rod(a, b, r, 6), M); for (const [x, z] of f) E([x, 0, z], [x, z < 0 && back ? 0.82 : armH, z]); for (const y of [0.24, 0.31]) { for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) E([-w / 2 + 0.02, y, z], [w / 2 - 0.02, y, z]); for (const s of [-1, 1]) E([s * (w / 2 - 0.02), y, -d / 2 + 0.03], [s * (w / 2 - 0.02), y, d / 2 - 0.03]); } for (const s of [-1, 1]) E([s * (w / 2 - 0.02), armH, -d / 2 + 0.03], [s * (w / 2 - 0.02), armH, d / 2 - 0.03]); if (back) { E([-w / 2 + 0.02, 0.82, -d / 2 + 0.03], [w / 2 - 0.02, 0.82, -d / 2 + 0.03]); const n = Math.round(w / 0.12); for (let i = 1; i < n; i++) E([-w / 2 + (w * i) / n, 0.31, -d / 2 + 0.03], [-w / 2 + (w * i) / n, 0.82, -d / 2 + 0.03]); } };

  switch (o.style) {
    case 'round': case 'donut': island(1.14, 1.14, 0.86, 16); break;
    case 'pod': island(1.42, 0.83, 0.84, 18); break;
    case 'podrect': island(1.3, 0.85, 0.84, 14, 1); break;
    case 'ringbig': { // two half rings of bouclé seats facing outwards and inwards
      const r = o.r || 2.2; for (const [a0, a1] of [[0.12, PI - 0.12], [PI + 0.12, 2 * PI - 0.12]]) { S(sweep(arcPath(r, a0, a1), { y0: 0.05, y1: 0.42, th: 0.78, r: 0.13, n: 40, puff: 0.015 })); S(sweep(arcPath(r - 0.38, a0 + 0.05, a1 - 0.05), { y0: 0.3, y1: 0.78, th: 0.22, r: 0.1, n: 40 })); } break;
    }
    case 'curve': case 'longcurve': case 'halfmoon': case 'arc': { // channelled banquette on a curve, sitter faces +z (inside)
      const [r, a, bh] = { curve: [2.0, 1.55, 0.82], longcurve: [3.7, 1.15, 0.8], halfmoon: [1.6, 1.66, 0.84], arc: [9, 1.13, 0.8] }[o.style], zc = r - (o.style === 'arc' ? 1.1 : 0.45);
      banquette(arcPath(r, PI - a / 2, PI + a / 2, 0, zc), { seams: Math.round((r * a) / 0.26), backH: bh, n: 40 });
      if (o.fringe) p.add(flute(sweep(arcPath(r - 0.8, PI - a / 2 + 0.02, PI + a / 2 - 0.02, 0, zc), { y0: 0.02, y1: 0.24, th: 0.04, r: 0.01, n: 90 }), 200, 0.0), C); break;
    }
    case 'crescent': banquette(ptsPath([[-1.1, 0.42], [-0.95, 0.0], [-0.55, -0.32], [0, -0.42], [0.55, -0.32], [0.95, 0.0], [1.1, 0.42]].reverse()), { depth: 0.62, bt: 0.24, backH: 0.76, r: 0.115, plinth: false }); for (const s of [-1, 1]) S(T(sphere(0.2, 20, 14), s * 1.1, 0.56, 0.44)); break;
    case 'fringe': case 'fringechair': { const w = o.style === 'fringe' ? 1.05 : 0.38; banquette(ptsPath([[-w, 0.4], [-w - 0.02, 0.05], [-w + 0.16, -0.3], [-w * 0.5, -0.38], [w * 0.5, -0.38], [w - 0.16, -0.3], [w + 0.02, 0.05], [w, 0.4]].reverse()), { depth: 0.66, bt: 0.18, backH: 0.72, r: 0.085, plinth: false }); break; }
    case 'blobsofa': case 'sculpt': case 'cloud': { // soft curved body with a low wrap-round back
      const w = o.style === 'blobsofa' ? 1.0 : 1.02; p.add(prism(rrectShape(2 * w - 0.3, 0.7, 0.3), 0.05, 0), finish('black'));
      S(sweep(linePath(-w, 0.04, w, 0.04), { y0: 0.05, y1: SH, th: 0.95, r: 0.17, n: 14, puff: 0.02 }));
      S(sweep(ptsPath([[-w + 0.1, 0.3], [-w + 0.08, -0.05], [-w + 0.34, -0.32], [-w * 0.4, -0.4], [w * 0.4, -0.4], [w - 0.34, -0.32], [w - 0.08, -0.05], [w - 0.1, 0.3]].reverse()), { y0: SH - 0.12, y1: (t) => SH + (o.style === 'cloud' ? 0.24 : 0.16) + 0.22 * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.7), th: 0.24, r: 0.115, n: 40, seams: o.style === 'cloud' ? 9 : 0, depth: 0.03 }));
      if (o.style === 'blobsofa') for (const [x, r] of [[-0.55, 0.2], [-0.18, 0.05], [0.2, -0.05], [0.58, -0.2]]) pillow(x, SH - 0.02, -0.14, r, 0.4); break;
    }
    case 'blobchair': S(T(lathe([[0, 0], [0.86, 0], [1, 0.12], [1, 0.8], [0.9, 0.97], [0.6, 1], [0, 1]], 0.48, SH, 44), 0, 0.02, 0)); S(sweep(arcPath(0.38, PI - 1.5, PI + 1.5), { y0: SH - 0.1, y1: (t) => SH + 0.1 + 0.28 * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.6), th: 0.2, r: 0.095, n: 32 })); for (const x of [-0.17, 0.17]) pillow(x, SH, -0.1, -x * 1.5, 0.38); break;
    case 'tubchair': case 'tubsofa': { const L = o.style === 'tubsofa', w = L ? 0.86 : 0.4; S(sweep(linePath(-w + 0.1, 0.05, w - 0.1, 0.05), { y0: 0.05, y1: SH, th: 0.76, r: L ? 0.16 : 0.2, n: 10, puff: 0.02 })); S(sweep(ptsPath([[-w * 0.9, 0.34], [-w - 0.02, 0.02], [-w + 0.12, -0.3], [-w * 0.42, -0.42], [w * 0.42, -0.42], [w - 0.12, -0.3], [w + 0.02, 0.02], [w * 0.9, 0.34]].reverse()), { y0: 0.06, y1: (t) => 0.56 + 0.22 * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.6), th: 0.14, r: 0.066, n: 44, lean: 0.12, seams: L ? 0 : 9, depth: 0.02 })); break; }
    case 'scallop': { const Z = o.wood ? WD : ['walnut', null]; feet([[-0.75, 0.25], [0.75, 0.25], [-0.75, -0.25], [0.75, -0.25], [0, 0.32]], 0.2, 0.024, Z); S(sweep(ptsPath([[-0.95, 0.1], [-0.5, 0.0], [0, -0.03], [0.5, 0.0], [0.95, 0.1]].reverse()), { y0: 0.2, y1: SH, th: 0.7, r: 0.1, n: 30, puff: 0.02 })); S(sweep(ptsPath([[-1.05, 0.3], [-1.02, -0.05], [-0.7, -0.3], [0, -0.4], [0.7, -0.3], [1.02, -0.05], [1.05, 0.3]].reverse()), { y0: 0.28, y1: (t) => 0.58 + 0.38 * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.8) + 0.03 * Math.abs(Math.sin(PI * 9 * t)), th: 0.13, r: 0.06, n: 54, seams: 9, depth: 0.035, lean: 0.12 })); break; }
    case 'channel': straight(2.2, { arm: 0.2, armH: 0.6, seams: 9, legs: 0.07, r: 0.09 }); break;
    case 'classic': straight(2.1, { arm: 0.16, armH: 0.62, legs: 0.11 }); break;
    case 'modular': case 'armless': { const w = o.style === 'modular' ? 2.16 : 1.6, n = o.plain ? 1 : 4, d = 0.88; S(sweep(linePath(-w / 2, 0.06, w / 2, 0.06), { y0: 0.05, y1: SH + 0.01, th: d - 0.16, r: 0.12, seams: n, n: 24, depth: 0.04, puff: 0.015 })); S(sweep(linePath(-w / 2, -d / 2 + 0.14, w / 2, -d / 2 + 0.14), { y0: 0.05, y1: 0.8, th: 0.25, r: 0.11, seams: n, n: 24, depth: 0.045, lean: -0.1 })); if (o.plain) for (const y of [0.55, 0.68]) S(sweep(linePath(-w / 2 + 0.02, -d / 2 + 0.2, w / 2 - 0.02, -d / 2 + 0.2), { y0: y - 0.06, y1: y + 0.06, th: 0.2, r: 0.055, n: 6 })); break; }
    case 'rollback': straight(4, { arm: 0, legs: 0.12, bt: 0.18, backH: 0.76, n: 6 }); S(T(cyl(0.11, 0.11, 3.96, 24), 0, 0.72, -0.36, 0, 0, PI / 2)); for (const s of [-1, 1]) S(T(cyl(0.11, 0.11, 0.8, 24), s * 1.9, 0.6, 0.02, PI / 2)); break;
    case 'chaise': feet(four(0.86, 0.3), 0.2, 0.02); S(sweep(linePath(-0.98, 0, 0.98, 0), { y0: 0.2, y1: SH, th: 0.74, r: 0.08, n: 26, seams: 9, depth: 0.03, puff: 0.02 })); for (const s of [-1, 1]) S(sweep(linePath(s * 0.98, -0.36, s * 0.98, 0.36), { y0: 0.24, y1: 0.76, th: 0.16, r: 0.075, n: 14, seams: 4, depth: 0.025, lean: s * 0.35 })); S(sweep(linePath(-0.95, -0.36, 0.95, -0.36), { y0: SH - 0.1, y1: 0.68, th: 0.12, r: 0.055, n: 20, seams: 9, depth: 0.025, lean: -0.15 })); break;
    case 'daybed': for (const s of [-1, 1]) for (const z of [-0.28, 0.28]) { p.add(taper([s * 0.62, 0, z], [s * 0.9, 0.3, z], 0.018, 0.018, 8), LEG); p.add(taper([s * 0.9, 0, z], [s * 0.62, 0.3, z], 0.018, 0.018, 8), LEG); } S(sweep(linePath(-0.98, 0.0, 0.98, 0.0), { y0: 0.28, y1: 0.45, th: 0.72, r: 0.07, n: 10, puff: 0.02 })); p.add(T(cushion(smooth(mirror([[0, 0], [0.92, 0], [0.95, 0.12], [0.6, 0.26], [0.25, 0.42], [0, 0.46]]), 50), 0.05, { back: 0.05, n: 50, rings: 5, power: 6, tilt: -0.12 }), 0, 0.42, -0.31), C); break;
    case 'louis': louis(1.8, 0.8, 1.02); break;
    case 'louissofa': louis(1.55, 0.78, 1.04); if (o.pillow) for (const s of [-1, 1]) pillow(s * 0.45, 0.42, -0.12, -s * 0.25); break;
    case 'louischair': louis(0.66, 0.66, 1.02); break;
    case 'canechair': { const W = finish('white'); for (const [x, z] of four(0.25, 0.22)) p.add(tube([[x, 0.4, z], [x * 1.1, 0.3, z * 1.1], [x, 0.1, z], [x * 1.15, 0.01, z * 1.15]], 0.018, 12, 8), W); p.add(prism(rrectShape(0.6, 0.55, 0.2), 0.05, 0.36, 0.01, 10), W); cush(0.54, 0.5, 0.12, 0, 0.4, 0.0, 0, C, 0.2); const P = arcPath(0.3, PI - 1.7, PI + 1.7); p.add(sweep(P, { y0: 0.5, y1: 0.78, th: 0.012, r: 0.005, n: 36, cs: 1 }), o.pillow ? C : ['cane', null]); p.add(sweep(P, { y0: 0.76, y1: 0.8, th: 0.035, r: 0.016, n: 36 }), W); p.add(sweep(P, { y0: 0.47, y1: 0.5, th: 0.025, r: 0.01, n: 36, cs: 1 }), W); for (let i = 0; i <= 6; i++) { const a = PI - 1.7 + 3.4 * i / 6; p.add(rod([Math.sin(a) * 0.3, 0.38, Math.cos(a) * 0.3], [Math.sin(a) * 0.3, 0.77, Math.cos(a) * 0.3], 0.011, 6), W); } break; }
    case 'corner': { const L = o.w || 2.6; banquette(ptsPath([[-L / 2 + 0.1, L / 2], [-L / 2 + 0.1, 0], [-L / 2 + 0.12, -L / 2 + 0.5], [-L / 2 + 0.5, -L / 2 + 0.12], [0, -L / 2 + 0.1], [L / 2, -L / 2 + 0.1]].reverse()), { seams: 16, n: 60 }); break; }
    case 'banana': banquette(ptsPath([[-3.0, 1.0], [-2.4, -0.2], [-1.2, -1.0], [0.2, -1.05], [1.4, -0.5], [2.3, 0.15], [3.05, 0.35]].reverse()), { seams: 0, backH: 0.74, bt: 0.26, r: 0.12, plinth: false, depth: 0.72, n: 60 }); break;
    case 'bubble': banquette(ptsPath([[-2.5, 0.6], [-2.45, -0.3], [-1.6, -0.85], [-0.6, -0.55], [0.4, -0.75], [1.5, -1.0], [2.4, -0.4], [2.5, 0.6]].reverse()), { backH: 0.76, bt: 0.28, r: 0.13, plinth: false, depth: 0.76, n: 64 }); break;
    // ---- frames
    case 'bohosofa': case 'bohochair': case 'bohocorner': { const w = { bohosofa: 1.8, bohochair: 0.7, bohocorner: 0.75 }[o.style], d = 0.75, K = ['wicker', null], back = 0.72; const panel = (x, z, W, D2, h) => { p.add(block(W, h - 0.12, D2, x, 0.12, z), K); for (const s of [-1, 1]) for (const q of [-1, 1]) p.add(block(0.035, h, 0.035, x + s * W / 2, 0, z + q * D2 / 2, 0.006), WD); p.add(block(W + 0.05, 0.04, D2 + 0.05, x, h - 0.03, z, 0.008), WD); }; panel(0, -d / 2 + 0.03, w, 0.035, back); if (o.style !== 'bohocorner') { panel(-w / 2 + 0.02, 0, 0.035, d, o.open ? 0.5 : back); panel(w / 2 - 0.02, 0, 0.035, d, o.open ? 0.5 : back); } else panel(-w / 2 + 0.02, 0, 0.035, d, back); p.add(block(w, 0.14, d, 0, 0.12, 0, 0.01), WD); cush(w - 0.12, d - 0.1, 0.17, 0, 0.25, 0.03); if (o.style === 'bohosofa') { for (const s of [-1, 1]) p.add(T(lathe([[0, 0], [0.8, 0.02], [1, 0.12], [1, 0.88], [0.8, 0.98], [0, 1]], 0.09, 0.6, 20), s * 0.72, 0.5, 0.3, -PI / 2), C); cush(1.3, 0.34, 0.16, 0, 0.42, -0.22, 0, C, 0.1); } break; }
    case 'selma': case 'selmachair': { const w = o.style === 'selma' ? 1.75 : 0.85, d = 0.75, K = ['wicker', null]; p.add(sweep(linePath(-w / 2 + 0.08, -d / 2 + 0.08, w / 2 - 0.08, -d / 2 + 0.08), { y0: 0.4, y1: 0.76, th: 0.03, r: 0.012, n: 8, lean: -0.35, cs: 1 }), K); p.add(tube([[-w / 2 + 0.05, 0.4, -d / 2 + 0.08], [-w / 2, 0.76, -d / 2 - 0.06], [0, 0.8, -d / 2 - 0.08], [w / 2, 0.76, -d / 2 - 0.06], [w / 2 - 0.05, 0.4, -d / 2 + 0.08]], 0.02, 36, 8), WD); for (const s of [-1, 1]) p.add(tube([[s * w / 2, 0.76, -d / 2 - 0.06], [s * (w / 2 + 0.02), 0.62, 0.1], [s * (w / 2 + 0.01), 0.42, d / 2 - 0.02], [s * w / 2, 0.03, d / 2 - 0.1], [s * w / 2, 0.03, -d / 2 + 0.05], [s * (w / 2 - 0.02), 0.4, -d / 2 + 0.08]], 0.02, 44, 8), WD); p.add(block(w - 0.04, 0.04, d - 0.12, 0, 0.3, 0.02), K); cush(w - 0.1, d - 0.16, 0.14, 0, 0.33, 0.02); break; }
    case 'athens': p.add(T(cyl(0.47, 0.44, 0.1, 40), 0, 0.09, 0), WD); S(T(lathe([[0, 0], [0.97, 0], [1, 0.2], [1, 0.75], [0.9, 1], [0, 1]], 0.46, 0.26, 44), 0, 0.15, 0)); p.add(sweep(arcPath(0.46, PI - 1.9, PI + 1.0), { y0: 0.15, y1: (t) => 0.5 + 0.22 * Math.sin(PI * (0.15 + 0.7 * t)), th: 0.03, r: 0.012, n: 30, cs: 1 }), ['wicker', null]); pillow(-0.08, 0.4, -0.22, 0.2, 0.5); pillow(-0.28, 0.4, -0.05, 0.95, 0.42); break;
    case 'island': { const a = 1.45; for (let k = 0; k < 4; k++) { const g = new p.constructor(); g.add(block(1.9, 0.12, 0.6, 0, 0.2, 0, 0.01), WD); for (const x of [-0.9, 0.9]) g.add(block(0.1, 0.2, 0.55, x, 0, 0), WD); g.add(T(block(1.9, 0.5, 0.04, 0, 0, 0, 0.01), 0, 0.42, -0.3, -0.2), WD); g.add(T(cushion(rrPts(1.84, 0.56, 0.06), 0.08, { back: 0.05, power: 7 }).rotateX(-PI / 2), 0, 0.37, 0.02), C); for (const q of g.build()) p.add(T(q.geom, 0, 0, 0, 0, 0, 0).translate(0, 0, a - 0.35).rotateY(k * PI / 2), q.mat, q.color); } p.add(block(1.1, 0.35, 1.1, 0, 0, 0, 0.02), WD); break; }
    case 'ironsofa': iron(1.4, 0.72); cush(1.32, 0.64, 0.14, 0, 0.31, 0.02); for (const x of [-0.33, 0.33]) pillow(x, 0.44, -0.2, 0, 0.5); break;
    case 'ironchair': iron(0.64, 0.68); cush(0.57, 0.6, 0.14, 0, 0.31, 0.02); pillow(0, 0.44, -0.2, 0, 0.5); break;
    case 'ironottoman': iron(0.62, 0.55, false, 0.4); cush(0.56, 0.5, 0.14, 0, 0.31, 0); break;
    case 'ironbench': iron(1.6, 0.6, false, 0.56); cush(1.5, 0.54, 0.12, 0, 0.31, 0); for (const s of [-1, 1]) S(T(lathe([[0, 0], [0.85, 0.01], [1, 0.08], [1, 0.92], [0.85, 0.99], [0, 1]], 0.09, 0.52, 20), s * 0.66, 0.53, 0.26, -PI / 2)); break;
    case 'tuxedo': for (let k = 0; k < 4; k++) { const a0 = k * PI / 2 + 0.1, a1 = a0 + PI / 2 - 0.2, M = finish('iron'); S(sweep(arcPath(1.2, a0, a1), { y0: 0.3, y1: 0.44, th: 0.6, r: 0.06, n: 18, puff: 0.015 })); p.add(sweep(arcPath(1.52, a0 - 0.02, a1 + 0.02), { y0: 0.72, y1: 0.745, th: 0.022, r: 0.008, n: 20, cs: 1 }), M); for (const r of [0.92, 1.5]) p.add(sweep(arcPath(r, a0, a1), { y0: 0.26, y1: 0.285, th: 0.02, r: 0.008, n: 20, cs: 1 }), M); for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; p.add(rod([Math.sin(a) * 1.52, i % 4 ? 0.28 : 0, Math.cos(a) * 1.52], [Math.sin(a) * 1.52, 0.73, Math.cos(a) * 1.52], 0.008, 6), M); if (i % 8 === 0) p.add(rod([Math.sin(a) * 0.92, 0, Math.cos(a) * 0.92], [Math.sin(a) * 0.92, 0.28, Math.cos(a) * 0.92], 0.009, 6), M); } for (const q of [0.25, 0.75]) { const a = a0 + (a1 - a0) * q; pillow(Math.sin(a) * 1.4, 0.43, Math.cos(a) * 1.4, a + PI, 0.4); } } break;
    case 'framesofa': case 'framechair': { const w = o.style === 'framesofa' ? 1.8 : 0.9, M = finish('iron'), d = 0.82; for (const [x, z] of four(w / 2 - 0.02, d / 2 - 0.05)) p.add(block(0.035, 0.45, 0.035, x, 0, z, 0.004), M); for (const z of [-1, 1]) p.add(block(w, 0.035, 0.035, 0, 0.24, z * (d / 2 - 0.05), 0.004), M); for (const s of [-1, 1]) p.add(block(0.035, 0.035, d - 0.1, s * (w / 2 - 0.02), 0.24, 0, 0.004), M); const n = w > 1 ? 2 : 1; for (let i = 0; i < n; i++) cush((w - 0.06) / n - 0.01, 0.7, 0.2, -w / 2 + 0.03 + ((w - 0.06) / n) * (i + 0.5), 0.27, 0.04, 0, C, 0.12); S(sweep(ptsPath([[-w / 2 + 0.1, 0.36], [-w / 2 + 0.09, 0], [-w / 2 + 0.2, -0.26], [-w * 0.2, -0.33], [w * 0.2, -0.33], [w / 2 - 0.2, -0.26], [w / 2 - 0.09, 0], [w / 2 - 0.1, 0.36]].reverse()), { y0: 0.36, y1: (t) => 0.6 + 0.2 * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.6), th: 0.2, r: 0.095, n: 40 })); if (n > 1) for (const x of [-0.5, -0.1, 0.45]) pillow(x, 0.45, -0.1, -x * 0.4, 0.42); break; }
    case 'woodsofa': case 'woodchair': { const w = o.w || (o.style === 'woodsofa' ? 2 : 0.88), n = Math.max(1, Math.round(w / 0.95)); timber(w, 0.82, { slats: Math.round(w / 0.2) }); for (let i = 0; i < n; i++) { const x = -w / 2 + 0.08 + ((w - 0.16) / n) * (i + 0.5); cush((w - 0.16) / n - 0.01, 0.68, 0.15, x, 0.29, 0.03); p.add(T(cushion(rrPts((w - 0.18) / n, 0.4, 0.07), 0.09, { back: 0.05, power: 5, tilt: -0.22 }), x, 0.6, -0.23), C); } break; }
    case 'bench': { const w = o.w || 1.8, W = WD; p.add(block(w, 0.06, 0.55, 0, 0.26, 0, 0.008), W); for (const [x, z] of four(w / 2 - 0.1, 0.2)) p.add(block(0.07, 0.26, 0.07, x, 0, z, 0.006), W); p.add(T(block(w, 0.09, 0.03, 0, 0, 0, 0.008), 0, 0.66, -0.29, -0.12), W); for (const x of [-w / 2 + 0.12, 0, w / 2 - 0.12]) p.add(T(block(0.06, 0.46, 0.03, 0, 0, 0), x, 0.3, -0.25, -0.12), W); cush(w - 0.02, 0.54, 0.12, 0, 0.32, 0.01); p.add(T(cushion(rrPts(w - 0.04, 0.38, 0.05), 0.07, { back: 0.04, power: 6, tilt: -0.16 }), 0, 0.62, -0.2), C); break; }
    case 'bolster': S(sweep(linePath(-0.9, 0.04, 0.9, 0.04), { y0: 0.02, y1: SH, th: 0.62, r: 0.06, n: 30, seams: 12, depth: 0.03, puff: 0.015 })); S(T(lathe([[0, 0], [0.86, 0.003], [1, 0.03], [1, 0.97], [0.86, 0.997], [0, 1]], 0.15, 1.8, 28), 0.9, SH + 0.12, -0.2, 0, 0, PI / 2)); for (const s of [-1, 1]) p.add(T(cyl(0.05, 0.05, 0.02, 20), s * 0.905, SH + 0.12, -0.2, 0, 0, PI / 2), LEG); break;
    case 'tuftbench': feet(four(0.6, 0.18), 0.34, 0.02, WD); S(sweep(linePath(-0.75, 0, 0.75, 0), { y0: 0.32, y1: 0.45, th: 0.48, r: 0.055, n: 30, seams: 10, depth: 0.018, puff: 0.02 })); break;
    case 'oakbench': case 'oakchair': case 'oakstool': { const w = { oakbench: 1.35, oakchair: 0.6, oakstool: 0.6 }[o.style], live = (W, H, r) => { const P = []; for (let i = 0; i < 28; i++) { const [x, y] = resample(rrPts(W, H, r), 28)[i]; const k = 1 + 0.05 * Math.sin(i * 2.7) + 0.03 * Math.sin(i * 5.1); P.push(new THREE.Vector2(x * k, y * k)); } return new THREE.Shape(P); }; p.add(prism(live(w, 0.45, 0.1), 0.055, 0.4, 0.01), WD); for (const [x, z] of four(w / 2 - 0.12, 0.13)) p.add(taper([x, 0.4, z], [x * 1.12, 0, z * 1.2], 0.035, 0.026, 8), WD); if (o.style !== 'oakstool') { p.add(T(slab(live(o.style === 'oakbench' ? 0.4 : 0.42, 0.75, 0.12), 0.04, 0.008), o.style === 'oakbench' ? 0.05 : 0, 0.8, -0.24, -0.14), WD); if (o.style === 'oakbench') { for (let i = 0; i < 9; i++) if (i !== 4 && i !== 5) p.add(rod([-0.62 + i * 0.155, 0.44, -0.18], [-0.62 + i * 0.155, 0.78, -0.24], 0.013, 7), WD); p.add(tube([[-0.68, 0.78, -0.22], [0, 0.8, -0.26], [0.68, 0.78, -0.22]], 0.02, 14, 7), WD); } for (const s of [-1, 1]) { p.add(rod([s * (w / 2 - 0.05), 0.44, 0.12], [s * (w / 2 - 0.03), 0.64, 0.12], 0.016, 7), WD); p.add(tube([[s * (w / 2 - 0.03), 0.65, 0.18], [s * (w / 2 - 0.02), 0.66, 0], [s * (w / 2 - 0.05), 0.7, -0.22]], 0.02, 10, 7), WD); } } break; }
    // ---- complete groups with a table
    case 'set': case 'louisset': case 'woodset': case 'rattanset': {
      const k = o.style, sub = (q, x, z, ry) => place((g) => sofaBuild(g, { color: o.color, legs: o.legs, wood: o.wood, ...q }, table), x, z, ry);
      if (k === 'set') { sub({ style: 'channel' }, 0, 0, 0); sub({ style: 'tubchair' }, -1.75, 1.0, PI / 2.6); sub({ style: 'tubchair' }, 1.75, 1.0, -PI / 2.6); }
      else if (k === 'louisset') { sub({ style: 'louis' }, 0, 0, 0); sub({ style: 'louischair' }, -1.6, 1.0, PI / 2.6); sub({ style: 'louischair' }, 1.6, 1.0, -PI / 2.6); }
      else if (k === 'woodset') { sub({ style: 'woodsofa' }, 0, 0, 0); sub({ style: 'woodchair' }, -1.7, 1.0, PI / 2.6); sub({ style: 'woodchair' }, 1.7, 1.0, -PI / 2.6); }
      else { sub({ style: 'selma', wood: o.wood || 'rattan' }, 0, 0, 0); sub({ style: 'selmachair', wood: o.wood || 'rattan' }, -1.7, 1.0, PI / 2.6); sub({ style: 'selmachair', wood: o.wood || 'rattan' }, 1.7, 1.0, -PI / 2.6); }
      if (table) place((g) => table(g, { model: 'table', shape: 'oval', w: 1.05, d: 0.6, h: 0.42, base: k === 'louisset' ? 'carved' : k === 'set' ? 'fluted' : 'slats', finish: k === 'woodset' ? o.wood || 'oak' : k === 'rattanset' ? 'rattan' : 'white', top: k === 'woodset' ? 'wood' : 'white' }), 0, 1.2, 0);
      break;
    }
    default: straight(2);
  }
}

// ---------------------------------------------------------------- poufs and ottomans
export function poufBuild(p, o) {
  const C = fabric(o.color || 'cream'), S = (g) => p.add(g, C), D = (R, H, y = 0, sw = 1.02) => T(lathe([[0, 0], [0.9, 0], [0.99, 0.05], [sw, 0.3], [sw, 0.7], [0.99, 0.93], [0.93, 0.985], [0.6, 1.02], [0, 1.03]], R, H, 40), 0, y, 0);
  switch (o.style) {
    case 'cube': S(block(0.44, 0.44, 0.44, 0, 0, 0, 0.045)); break;
    case 'high': S(block(0.4, 0.65, 0.4, 0, 0, 0, 0.03)); break;
    case 'stacked': for (let i = 0; i < 4; i++) S(T(lathe([[0, 0], [0.85, 0], [0.97, 0.18], [1, 0.5], [0.97, 0.82], [0.85, 1], [0, 1]], 0.205, 0.116, 36), 0, i * 0.112, 0)); break;
    case 'tassel': S(D(0.22, 0.42)); p.add(flute(T(cyl(0.232, 0.24, 0.13, 180, true), 0, 0.075, 0), 90, 0.05), C); p.add(T(torus(0.226, 0.008, 6, 40), 0, 0.145, 0, PI / 2), finish('gold')); break;
    case 'goldbase': S(D(0.22, 0.33, 0.11)); p.add(flute(T(cyl(0.215, 0.215, 0.11, 90, true), 0, 0.055, 0), 30, 0.05), finish('gold')); break;
    case 'fluted': S(flute(D(0.225, 0.44), 14, 0.07)); break;
    case 'bubble': S(flute(T(lathe([[0, 0], [0.7, 0], [0.92, 0.12], [1.05, 0.45], [0.98, 0.8], [0.7, 0.98], [0.2, 0.96], [0, 0.93]], 0.25, 0.43, 72), 0, 0, 0), 12, 0.09)); break;
    case 'volcano': case 'volcanotop': S(T(lathe([[0, 0], [0.85, 0], [0.8, 0.12], [0.62, 0.35], [0.55, 0.62], [1, 0.72], [1, 0.95], [0.9, 1], [0, 1]], 0.22, 0.45, 40), 0, 0, 0)); for (const [r0, r1, h, y] of [[0.226, 0.2, 0.17, 0.34], [0.15, 0.19, 0.12, 0.2]]) p.add(flute(T(cyl(r0, r1, h, 200, true), 0, y, 0), 100, 0.05), [C[0], C[1]]); if (o.style === 'volcanotop') p.add(T(cyl(0.2, 0.2, 0.012, 40), 0, 0.456, 0), finish('mirror')); break;
    case 'triangle': S(T(prism(new THREE.Shape(rrPts(0.43, 0.43, 0.08, 0, 0.18).map(([x, y]) => new THREE.Vector2(x, y))), 0.42, 0.02, 0.03), 0, 0, 0)); p.add(flute(T(cyl(0.225, 0.23, 0.12, 160, true), 0, 0.065, 0), 80, 0.05), C); break;
    case 'ushape': S(sweep(ptsPath([[-0.23, 0], [-0.23, 0.22], [-0.17, 0.35], [0, 0.375], [0.17, 0.35], [0.23, 0.22], [0.23, 0]]), { y0: -0.19, y1: 0.19, th: 0.15, r: 0.06, n: 36 }).rotateX(-PI / 2)); break;
    case 'tufted': S(T(lathe([[0, 0], [0.97, 0], [1, 0.1], [1, 0.75], [0.94, 0.95], [0.6, 1], [0, 1]], 0.6, 0.32, 56), 0, 0.08, 0)); for (let j = 0; j < 3; j++) for (let i = 0; i < (j ? 6 * j : 1); i++) { const a = (i / (6 * j || 1)) * 2 * PI; p.add(T(sphere(0.016, 8, 6), Math.sin(a) * j * 0.2, 0.402, Math.cos(a) * j * 0.2, 0, 0, 0, 1, 0.5, 1), C); } p.add(flute(T(cyl(0.605, 0.6, 0.14, 240, true), 0, 0.1, 0), 120, 0.02), C); break;
    case 'boho': case 'rope': case 'knit': S(T(lathe([[0, 0], [0.88, 0], [1, 0.08], [1.03, 0.5], [1, 0.92], [0.88, 1], [0, 1]], 0.215, o.style === 'rope' ? 0.5 : 0.4, 40), 0, 0, 0)); if (o.style !== 'boho') for (let i = 0; i < 12; i++) S(T(torus(0.217, 0.013, 6, 36), 0, 0.03 + i * (o.style === 'rope' ? 0.04 : 0.031), 0, PI / 2)); break;
    case 'kilim': S(T(lathe([[0, 0], [0.7, 0], [0.96, 0.18], [1.04, 0.5], [0.96, 0.82], [0.7, 1], [0, 1]], 0.25, 0.45, 40), 0, 0, 0)); break;
    case 'box': p.add(block(0.7, 0.36, 0.5, 0, 0, 0, 0.006), ['walnut', null]); for (const s of [-1, 1]) p.add(T(torus(0.05, 0.01, 6, 16, PI), s * 0.352, 0.22, 0, 0, PI / 2), finish('iron')); p.add(T(cushion(rrPts(0.7, 0.5, 0.04), 0.05, { back: 0.03, power: 7 }).rotateX(-PI / 2), 0, 0.39, 0), ['burlap', null]); break;
    case 'chair': { // swivel tub with a back
      S(D(0.25, 0.45)); S(sweep(arcPath(0.225, PI - 1.75, PI + 1.75), { y0: 0.08, y1: (t) => 0.46 + 0.32 * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.75), th: 0.07, r: 0.033, n: 32, lean: 0.03 })); if (o.accent) p.add(sweep(arcPath(0.262, PI - 1.6, PI + 1.6), { y0: 0.1, y1: (t) => 0.44 + 0.32 * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.75), th: 0.012, r: 0.005, n: 32 }), fabric(o.accent)); break;
    }
    case 'tiny': for (const [x, z] of [[-0.17, 0.17], [0.17, 0.17], [-0.15, -0.15], [0.15, -0.15]]) p.add(T(lathe(TURNED, 0.024, 0.2, 12), x, 0, z), ['walnut', null]); S(T(lathe([[0, 0], [0.98, 0], [1, 0.2], [0.96, 0.8], [0.8, 1], [0, 1.02]], 0.23, 0.2, 36), 0, 0.2, 0)); S(sweep(arcPath(0.22, PI - 1.4, PI + 1.4), { y0: 0.3, y1: (t) => 0.42 + 0.3 * Math.pow(Math.sin(PI * Math.min(0.999, Math.max(0.001, t))), 0.8), th: 0.07, r: 0.033, n: 30, seams: 7, lean: 0.3 })); break;
    default: S(D(0.235, 0.42)); p.add(T(torus(0.24, 0.005, 5, 40), 0, 0.385, 0, PI / 2), C);
  }
}
