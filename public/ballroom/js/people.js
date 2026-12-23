// Simple figures, like the ones in an architect's model, to see the room full. No faces, nobody real.
// The origin is the floor under the person; they look towards +z.
import * as THREE from 'three';
import { T, sphere, lathe, rod, cyl, box, slab } from './geo.js';

const PI = Math.PI, SKIN = ['#c99f80', '#b98a68', '#d8b295'];
export const SUITS = ['#2a3550', '#3b3e45', '#23252b', '#626874', '#354a70', '#8b8f96'], GOWNS = ['#7f9484', '#c9b48c', '#5b2a36', '#a07a78', '#1e2a52', '#2d5548', '#90849f', '#b9bcc2', '#22242a', '#8ba0b6'], HAIR = ['#2a1d16', '#1a1513', '#46301f', '#5b4330'];

export function guestBuild(parts, o) {
  const p = { add: (g, m) => (Array.isArray(m) ? parts.add(g, 'people', null, m[1]) : parts.add(g, m)) }; // one colour-painted mesh per person: a full room stays fast
  const m = !!o.m, pose = o.pose, skin = ['matte', SKIN[(o.s || 0) % SKIN.length]], cloth = m ? ['matte', o.c] : ['satin', o.c], hair = ['matte', o.scarf || HAIR[(o.h || 0) % HAIR.length]];
  const sit = pose === 'sit' || pose === 'stool', S = pose === 'stool' ? 0.76 : 0.49, hip = sit ? S + 0.07 : m ? 0.93 : 0.95, zb = sit ? -0.04 : 0, k = m ? 1 : 0.94;
  const y = (v) => hip + v * k, R = (a, b, r0, r1, mat, seg = 8) => { const g = rod(a, b, r0, seg); p.add(g, mat); p.add(T(sphere(Math.max(r0, r1), seg, 5), ...b), mat); };
  // torso: chest wider than deep
  const torso = m ? [[0.02, 0], [0.155, 0], [0.15, 0.14], [0.172, 0.32], [0.18, 0.43], [0.15, 0.5], [0.062, 0.55], [0.05, 0.57]] : [[0.02, 0], [0.16, 0], [0.118, 0.17], [0.142, 0.33], [0.145, 0.41], [0.12, 0.48], [0.05, 0.535], [0.042, 0.55]];
  p.add(T(lathe(torso, 1, k, 14), 0, hip, zb, 0, 0, 0, 1.12, 1, 0.72), cloth);
  if (m) { // the shirt in the opening of the jacket, and the tie
    const v = new THREE.Shape([new THREE.Vector2(-0.052, 0.075), new THREE.Vector2(0.052, 0.075), new THREE.Vector2(0.006, -0.1), new THREE.Vector2(-0.006, -0.1)]);
    p.add(T(slab(v, 0.03), 0, y(0.44), zb + 0.113, -0.17), ['matte', o.groom ? '#ffffff' : '#ece7de']); p.add(T(box(0.022, 0.15, 0.03), 0, y(0.435), zb + 0.1185, -0.17), ['matte', o.tie || '#5a2230']);
  }
  // neck and head
  const hy = y(m ? 0.73 : 0.71);
  p.add(T(cyl(0.045, 0.052, 0.12, 10), 0, y(0.58), zb), skin);
  p.add(T(sphere(0.105, 20, 14), 0, hy, zb + 0.012, 0, 0, 0, 0.86, 1.12, 0.98), skin);
  p.add(T(sphere(0.113, 20, 14), 0, hy + 0.022, zb - 0.016, 0, 0, 0, 0.9, 1.05, 0.98), hair);
  if (o.scarf) p.add(T(lathe([[0.06, 0.16], [0.105, 0.1], [0.13, 0.03], [0.17, -0.05], [0.02, -0.05]], 1, 1, 14), 0, y(0.52), zb, 0, 0, 0, 1, 1, 0.8), hair);
  else if (!m) p.add(T(sphere(0.07, 10, 7), 0, hy - (o.up ? -0.07 : 0.09), zb - 0.085, 0, 0, 0, 1.25, o.up ? 0.9 : 1.7, 0.7), hair);
  // legs, or a long dress
  if (m) for (const s of [-1, 1]) {
    if (sit) { const ky = pose === 'stool' ? 0.3 : 0.06; R([s * 0.085, S + 0.075, 0.0], [s * 0.1, S + 0.075, 0.4], 0.075, 0.066, cloth); R([s * 0.1, S + 0.07, 0.4], [s * 0.1, ky, pose === 'stool' ? 0.28 : 0.38], 0.055, 0.05, cloth); p.add(T(box(0.09, 0.07, 0.25, 0.03), s * 0.1, ky - 0.02, pose === 'stool' ? 0.33 : 0.44), ['lacquer', '#15120f']); }
    else { const st = pose === 'walk' ? s * 0.13 : 0; R([s * 0.08, hip + 0.02, 0], [s * 0.095, 0.08, st], 0.082, 0.056, cloth); p.add(T(box(0.095, 0.08, 0.27, 0.03), s * 0.1, 0.04, st + 0.05), ['lacquer', '#15120f']); }
  } else if (sit) {
    p.add(T(sphere(0.2, 14, 9), 0, S + 0.05, 0.18, 0, 0, 0, 0.95, 0.5, 1.35), cloth);
    const f = pose === 'stool' ? 0.22 : 0.02; p.add(T(lathe([[0.2, 0], [0.165, 0.5], [0.14, 1], [0.02, 1.02]], 1, S + 0.09 - f, 14), 0, f, 0.34, 0, 0, 0, 0.95, 1, 0.75), cloth);
  } else p.add(lathe(o.gown === 'bride' ? [[0.72, 0], [0.62, 0.12], [0.44, 0.42], [0.25, 0.8], [0.165, 1], [0.02, 1.02]] : [[0.3, 0], [0.24, 0.35], [0.185, 0.75], [0.175, 0.92], [0.16, 1], [0.02, 1.02]], 1, hip + 0.02, o.gown === 'bride' ? 30 : 16), cloth);
  if (o.gown === 'bride') { // train and veil
    p.add(T(lathe([[1, 0.012], [0.8, 0.03], [0.55, 0.09], [0.35, 0.2], [0.15, 0.34], [0.02, 0.36]], 1, 1, 30), 0, 0, -0.3, 0, 0, 0, 0.7, 1, 1.05), cloth);
    p.add(T(lathe([[0.42, -1.18], [0.3, -0.7], [0.19, -0.25], [0.11, 0.05], [0.02, 0.1]], 1, 1, 18), 0, hy + 0.02, zb - 0.1, 0.1, 0, 0, 1, 1, 0.5), 'dchiffon');
    if (pose !== 'hold') { p.add(T(sphere(0.085, 10, 7), 0, 1.02, 0.27), ['matte', '#ffffff']); p.add(T(sphere(0.06, 8, 6), 0.05, 0.97, 0.3), ['matte', '#8fa5c6']); }
  }
  // arms: shoulder, elbow, hand
  const sh = [0.19 * k, y(0.46), zb], bare = m ? cloth : o.gown === 'bride' ? ['satin', o.c] : o.scarf ? cloth : skin;
  const A = { sit: [[0.25, y(0.2), 0.08], [0.13, S + 0.24, 0.3]], stool: [[0.27, y(0.2), 0.1], [0.12, S + 0.32, 0.34]], stand: [[0.235, y(0.2), 0.02], [0.13, y(0.12), 0.16]], walk: [[0.25, y(0.2), 0.04], [0.2, y(0.1), 0.2]], dance: [[0.36, y(0.42), 0.12], [0.3, y(0.78), 0.2]], dance2: [[0.33, y(0.32), 0.1], [0.4, y(0.6), 0.2]], dabke: [[0.33, y(0.36), 0.02], [0.44, y(0.28), 0.04]], hold: [[0.26, y(0.28), 0.14], [0.16, y(0.36), 0.36]], bouquet: [[0.24, y(0.22), 0.06], [0.05, y(0.08), 0.24]] }[o.gown === 'bride' && pose !== 'hold' ? 'bouquet' : pose] || [[0.235, y(0.2), 0.02], [0.16, y(-0.02), 0.08]];
  for (const s of [-1, 1]) { const up = pose === 'dance2' && s < 0 ? [[0.25, y(0.22), 0.06], [0.2, y(0.16), 0.24]] : A, a = [s * sh[0], sh[1], sh[2]], e = [s * up[0][0], up[0][1], up[0][2]], h = [s * up[1][0], up[1][1], up[1][2]]; R(a, e, m ? 0.052 : 0.038, m ? 0.05 : 0.037, bare); R(e, h, m ? 0.044 : 0.031, m ? 0.042 : 0.03, bare); p.add(T(sphere(0.042, 8, 6), ...h), skin); if (m) p.add(T(sphere(0.06, 10, 7), ...a), cloth); }
}
// The same kind of person every time for the same number, so the crowd does not change its clothes between moments.
export function guestLook(i, pose) {
  const q = (Math.imul(i + 11, 2654435761) >>> 9) % 16, m = q % 2; // sixteen people, repeated
  return m ? { pose, m: 1, c: SUITS[(q >> 1) % SUITS.length], s: q % 3, h: (q >> 1) % 2, tie: ['#5a2230', '#1f3566', '#6b7f8f'][q % 3] } : { pose, c: GOWNS[(q >> 1) % GOWNS.length], s: q % 3, h: (q >> 1) % 4, ...((q >> 1) % 3 === 1 ? { scarf: ['#e2d8c6', '#c9d0da', '#3b3f4c'][q % 3] } : q % 4 ? { up: 1 } : {}) };
}
export const BRIDE = { gown: 'bride', c: '#fbf9f4', s: 2, h: 0, up: 1 }, GROOM = { m: 1, groom: 1, c: '#1f2c4d', s: 0, h: 1, tie: '#c9b48c' };
