// The evening: the wedding played through in the room, moment by moment, with lights, camera and guests.
import * as THREE from 'three';
import { seatSpots, defaultSeats } from './models.js';
import { guestLook, BRIDE, GROOM } from './people.js';
import { rng } from './flora.js';
import { Z0 } from './room.js';

// Where everyone is in each moment. Times are a starting point; the couple set their own.
export const MOMENTS = [
  { id: 'arrive', time: '19:00', name: 'Guests arrive', text: 'Welcome at the foyer doors, seating chart, soft music', mood: 'bright', secs: 8 },
  { id: 'zaffeh', time: '20:15', name: 'Zaffeh', text: 'The couple enter along the catwalk with the drums', mood: 'reception', secs: 13 },
  { id: 'first', time: '20:40', name: 'First dance', text: 'Lights down, spotlight on the couple', mood: 'dance', secs: 11 },
  { id: 'dabke', time: '20:50', name: 'Dabke', text: 'Families and friends join in a ring', mood: 'dance', secs: 10 },
  { id: 'dinner', time: '21:45', name: 'Dinner', text: 'Everyone seated, warm light, speeches', mood: 'reception', secs: 11 },
  { id: 'cake', time: '22:45', name: 'Cutting the cake', text: 'The couple at the cake, guests gather round', mood: 'reception', secs: 9 },
  { id: 'party', time: '23:00', name: 'Party', text: 'Full dance floor until late', mood: 'dance', secs: 11 },
  { id: 'bye', time: '00:30', name: 'Farewell', text: 'The couple leave along the catwalk between their guests', mood: 'reception', secs: 11 },
];
const UP = new THREE.Vector3(0, 1, 0), M4 = (x, y, z, a, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, a), new THREE.Vector3(s, s, s));
const toward = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

export class Evening {
  constructor(viewer, editor) { this.v = viewer; this.e = editor; this.people = []; this.live = []; this.t = 0; }
  // ---------------- places in this design
  seats() { // every chair and stool: where, which way it faces, whose table
    const out = [];
    for (const obj of this.e.objs.values()) {
      const o = obj.o, d = obj.d, c = Math.cos(d.r || 0), s = Math.sin(d.r || 0), put = (x, z, a, stool, k) => out.push({ x: d.x + x * c + z * s, z: d.z - x * s + z * c, y: d.y || 0, a: a + (d.r || 0), stool, table: d.id, k });
      if (o.dining) seatSpots(o, o.seats ?? defaultSeats(o)).forEach(([x, z, a], k) => put(x, z, a, false, k));
      else if (o.model === 'table' && o.stools > 0) seatSpots(o, Math.min(12, Math.round(o.stools))).forEach(([x, z, a], k) => put(x, z, a, true, k));
      else if (o.model === 'chair' || o.model === 'stool') put(0, 0, 0, o.model === 'stool', 0);
    }
    return out;
  }
  find(m) { let best = null; for (const o of this.e.objs.values()) if (o.o.model === m && (!best || (o.o.w || 1) * (o.o.d || 1) > (best.o.w || 1) * (best.o.d || 1))) best = o; return best; }
  places() {
    const b = this.v.room.bounds, dance = this.find('dancefloor'), run = this.find('runway'), cake = this.find('cake'), cx = (b.x0 + b.x1) / 2;
    const D = dance ? { x: dance.d.x, z: dance.d.z, y: (dance.d.y || 0) + (dance.top || 0), w: dance.o.w || 6, d: dance.o.d || 6 } : { x: cx, z: 2, y: 0, w: 7, d: 6 };
    let R = null;
    if (run) { const r = run.d.r || 0, L = (run.o.d || run.foot.d) / 2, A = [run.d.x - Math.sin(r) * L, run.d.z - Math.cos(r) * L], B = [run.d.x + Math.sin(r) * L, run.d.z + Math.cos(r) * L], far = Math.hypot(A[0] - D.x, A[1] - D.z) > Math.hypot(B[0] - D.x, B[1] - D.z); R = { from: far ? A : B, to: far ? B : A, y: (run.d.y || 0) + (run.top || 0), w: run.o.w || 2 }; }
    else R = { from: [D.x, Z0 + 0.8], to: [D.x, D.z - D.d / 2], y: 0, w: 1.6 };
    return { b, D, R, cake, cx };
  }
  clear() { for (const p of this.people) for (const s of p.slots) this.v.inst.remove(s); this.people = []; this.live = []; this.v.shadowDirty = true; this.v.invalidate(2); }
  person(look, x, y, z, a) { const p = { x, y, z, a, slots: this.v.inst.add('guest:' + JSON.stringify(look), 'guest', null) }; this.people.push(p); this.move(p, x, y, z, a); return p; }
  move(p, x, y, z, a) { p.x = x; p.y = y; p.z = z; p.a = a; const m = M4(x, y, z, a); for (const s of p.slots) this.v.inst.set(s, m); }
  free(x, z, gap = 0.45) { // nobody stands inside a table
    for (const o of this.e.objs.values()) { if (!o.foot || ['dancefloor', 'runway', 'ceildrape', 'dancetruss', 'riser', 'petals', 'carpet'].includes(o.o.model) || (o.d.y || 0) > 2) continue; const c = Math.cos(o.d.r || 0), s = Math.sin(o.d.r || 0), dx = x - o.d.x, dz = z - o.d.z, lx = dx * c - dz * s, lz = dx * s + dz * c - (o.foot.cz || 0); if (Math.abs(lx) < o.foot.w / 2 + gap && Math.abs(lz) < o.foot.d / 2 + gap) return false; }
    return !this.people.some((p) => Math.hypot(p.x - x, p.z - z) < 0.5);
  }
  // ---------------- one moment: who stands where, and the camera
  show(id, count = Infinity) {
    this.clear(); this.t = 0; this.id = id;
    const P = this.places(), { D, R, b } = P, seats = this.seats(), rnd = rng(7), n = Math.min(seats.length, count);
    // spread the guests over the tables, so a half-full room does not leave one side empty
    const order = seats.map((s, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const up = { arrive: Math.round(n * 0.45), first: 0, dabke: Math.min(34, n), party: Math.min(Math.round((D.w * D.d) / 0.62), Math.round(n * 0.4)), cake: Math.min(24, n), zaffeh: Math.min(14, n), bye: Math.min(40, n) }[id] || 0;
    const away = new Set(order.slice(0, up)), gone = new Set(order.slice(n));
    seats.forEach((s, i) => { if (away.has(i) || gone.has(i)) return; this.person(guestLook(i, s.stool ? 'stool' : 'sit'), s.x, s.y, s.z, s.a); });
    const crowd = [...away], stand = (i, x, z, a, pose = 'stand', y = 0) => this.person(guestLook(i, pose), x, y, z, a);
    const around = (cx, cz, r0, r1, tx, tz, list, pose) => { let k = 0; for (let t = 0; t < 1500 && k < list.length; t++) { const a = rnd() * 2 * Math.PI, r = r0 + (r1 - r0) * Math.sqrt(rnd()), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (x < b.x0 + 0.5 || x > b.x1 - 0.5 || Math.abs(z) > -Z0 - 0.4 || !this.free(x, z) || Math.abs(x - D.x) < D.w / 2 + 0.3 && Math.abs(z - D.z) < D.d / 2 + 0.3 || Math.abs(x - R.from[0]) < R.w / 2 + 0.4 && z < R.to[1] + 0.2) continue; stand(list[k++], x, z, toward(x, z, tx(x, z), tz(x, z)), pose); } };
    const line = (list) => { const L = Math.hypot(R.to[0] - R.from[0], R.to[1] - R.from[1]), ux = (R.to[0] - R.from[0]) / L, uz = (R.to[1] - R.from[1]) / L, per = Math.ceil(list.length / 2); list.forEach((i, k) => { const s = k % 2 ? 1 : -1, t = 0.6 + ((Math.floor(k / 2) + 0.5) / per) * (L - 1.2), off = R.w / 2 + 0.45, x = R.from[0] + ux * t + uz * s * off, z = R.from[1] + uz * t - ux * s * off; if (this.free(x, z, 0.1)) stand(i, x, z, toward(x, z, R.from[0] + ux * t, R.from[1] + uz * t), k % 3 ? 'stand' : 'dance'); }); };
    const couple = (x, y, z, a, pose = 'stand', gap = 0.42) => { const c = Math.cos(a), s = Math.sin(a); return [this.person({ ...BRIDE, pose }, x + c * gap, y, z - s * gap, a), this.person({ ...GROOM, pose }, x - c * gap, y, z + s * gap, a)]; };
    if (id === 'arrive') { // small groups talking near the doors and between the tables
      let i = 0; for (let t = 0; t < 900 && i < crowd.length; t++) { const gx = b.x0 + 1.5 + rnd() * (b.x1 - b.x0 - 3), gz = Z0 + 0.8 + rnd() ** 1.4 * (-2 * Z0 - 2), k = 2 + Math.floor(rnd() * 3); if (!this.free(gx, gz, 0.6) || Math.abs(gx - D.x) < D.w / 2 + 0.8 && Math.abs(gz - D.z) < D.d / 2 + 0.8 || Math.abs(gx - R.from[0]) < R.w / 2 + 0.9 && gz < R.to[1]) continue; for (let j = 0; j < k && i < crowd.length; j++) { const a = (j / k) * 2 * Math.PI + rnd(), x = gx + Math.sin(a) * 0.55, z = gz + Math.cos(a) * 0.55; if (this.free(x, z, 0.25)) stand(crowd[i++], x, z, toward(x, z, gx, gz)); } }
    } else if (id === 'zaffeh' || id === 'bye') {
      line(crowd); const pair = couple(R.from[0], R.y, R.from[1], 0, 'walk'), A = id === 'bye' ? R.to : R.from, B = id === 'bye' ? R.from : R.to;
      this.live.push((t) => { const k = Math.min(1, Math.max(0, (t - 1) / 9)), e = k * k * (3 - 2 * k) * 0.94 + 0.03, x = A[0] + (B[0] - A[0]) * e, z = A[1] + (B[1] - A[1]) * e, a = toward(A[0], A[1], B[0], B[1]), c = Math.cos(a), s = Math.sin(a), bob = k > 0 && k < 1 ? Math.abs(Math.sin(t * 5)) * 0.015 : 0; pair.forEach((p, i) => { const g = i ? -0.4 : 0.4; this.move(p, x + c * g, R.y + bob, z - s * g, a); }); });
    } else if (id === 'first') {
      const pair = [this.person({ ...BRIDE, pose: 'hold' }, D.x, D.y, D.z, 0), this.person({ ...GROOM, pose: 'hold' }, D.x, D.y, D.z, 0)];
      this.live.push((t) => { const a = t * 0.55; pair.forEach((p, i) => { const q = a + i * Math.PI; this.move(p, D.x + Math.sin(q) * 0.34, D.y, D.z + Math.cos(q) * 0.34, q + Math.PI); }); });
    } else if (id === 'dabke') {
      const rx = D.w / 2 - 0.55, rz = D.d / 2 - 0.55, ring = crowd.map((i) => this.person(guestLook(i, 'dabke'), D.x, D.y, D.z, 0)), pair = couple(D.x, D.y, D.z, 0, 'dance2');
      this.live.push((t) => { ring.forEach((p, i) => { const a = (i / ring.length) * 2 * Math.PI + t * 0.12, x = D.x + Math.sin(a) * rx, z = D.z + Math.cos(a) * rz; this.move(p, x, D.y + Math.abs(Math.sin(t * 5.5)) * 0.07, z, toward(x, z, D.x, D.z)); }); pair.forEach((p, i) => this.move(p, p.x, D.y + Math.abs(Math.sin(t * 5.5 + i)) * 0.04, p.z, p.a)); });
    } else if (id === 'party') {
      const list = []; let k = 0; for (let t = 0; t < 4000 && k < crowd.length; t++) { const x = D.x + (rnd() - 0.5) * (D.w - 0.8), z = D.z + (rnd() - 0.5) * (D.d - 0.8); if (Math.hypot(x - D.x, z - D.z) < 1.1 || list.some((p) => Math.hypot(p.x - x, p.z - z) < 0.62)) continue; list.push(Object.assign(this.person(guestLook(crowd[k], k % 3 ? 'dance' : 'dance2'), x, D.y, z, 0), { f: rnd() * 6, s: 4.6 + rnd() * 1.2, a0: toward(x, z, D.x, D.z) + (rnd() - 0.5) * 1.6 })); k++; }
      couple(D.x, D.y, D.z, 0, 'dance').forEach((p, i) => list.push(Object.assign(p, { f: i, s: 5, a0: i ? 1.2 : -1.2 })));
      this.live.push((t) => { for (const p of list) this.move(p, p.x, D.y + Math.abs(Math.sin(t * p.s + p.f)) * 0.06, p.z, p.a0 + Math.sin(t * 1.4 + p.f) * 0.35); });
    } else if (id === 'cake') {
let c = P.cake && P.cake.d; if (!c) { c = { x: D.x, y: D.y, z: D.z + 0.6 }; const slots = this.v.inst.add('decor:{"model":"cake","tiers":5,"flower":"white"}', 'guest', null), q = { slots }; this.people.push(q); this.move(q, c.x, c.y, c.z, 0); } // no cake table in the plan yet: the couple cut it on the dance floor
      const a = P.cake ? toward(c.x, c.z, D.x, D.z) : Math.PI, x = c.x + Math.sin(a) * 1.05, z = c.z + Math.cos(a) * 1.05, px = c.x + Math.cos(a) * 0.95, pz = c.z - Math.sin(a) * 0.95, qx = c.x - Math.cos(a) * 0.95, qz = c.z + Math.sin(a) * 0.95;
      this.person({ ...BRIDE, pose: 'stand' }, px, c.y || 0, pz, toward(px, pz, (c.x + x * 2) / 3, (c.z + z * 2) / 3)); this.person({ ...GROOM, pose: 'stand' }, qx, c.y || 0, qz, toward(qx, qz, (c.x + x * 2) / 3, (c.z + z * 2) / 3)); this.cakeAt = { ...c, a }; around(c.x, c.z, 2.2, P.cake ? 4.6 : 7, () => c.x, () => c.z, crowd);
    } else if (id === 'dinner') { const s = seats.length ? this.head(P) : null; if (s) couple(s.x, s.y, s.z, s.a, 'stand'); }
    this.shot = this.camera(id, P).map(([p, t]) => [this.lookout(p, t, P.b), t]); this.v.shadowDirty = true; for (const f of this.live) f(0); this.v.invalidate(3);
    return { guests: this.people.length };
  }
  head({ D }) { return { x: D.x, z: D.z - D.d / 2 + 1, y: D.y, a: Math.PI }; } // the couple greet the room from the dance floor
  camera(id, { b, D, R, cake, cx }) { // [from, look at] at the start and at the end
    const V = (x, y, z) => new THREE.Vector3(Math.max(b.x0 + 0.7, Math.min(b.x1 - 0.7, x)), Math.min((this.v.room.H || 6) - 0.7, y), Math.max(Z0 + 0.5, Math.min(-Z0 - 0.5, z))), wide = this.v.camera.aspect < 0.9 ? 1.35 : 1, yR = R.y;
    switch (id) {
      case 'arrive': return [[V(R.from[0] - 0.9, 2.7, Z0 + 0.6), V(cx - 9, 0.9, 0)], [V(R.from[0] + 0.9, 2.9, Z0 + 0.6), V(cx + 5, 0.8, 1)]]; // what guests see as they come through the doors
      case 'zaffeh': return [[V(R.to[0] + 1.4, yR + 2, R.to[1] + 4.6 * wide), V(R.from[0], yR + 1.1, R.from[1] + 1)], [V(R.to[0] + 2.6, yR + 1.9, R.to[1] + 5.4 * wide), V(R.to[0], yR + 1, R.to[1] - 1.5)]];
      case 'first': return [[V(D.x - 5 * wide, D.y + 2.1, D.z - 4.6 * wide), V(D.x, D.y + 1.1, D.z)], [V(D.x + 3.2 * wide, D.y + 1.7, D.z - 5 * wide), V(D.x, D.y + 1.15, D.z)]];
      case 'dabke': return [[V(D.x - 7.5, 4.2, D.z - 7), V(D.x, D.y + 0.7, D.z)], [V(D.x + 1, 4.9, D.z - 8.5), V(D.x, D.y + 0.7, D.z)]];
      case 'dinner': return [[V(b.x0 + 1.4, 3.6, -Z0 - 1.6), V(cx, 0.8, -2.5)], [V(b.x0 + 5, 4.4, -Z0 - 1), V(cx + 3, 0.6, -3)]];
      case 'cake': { const c = this.cakeAt || D, a = c.a || 0, y0 = c.y || 0; return [[V(c.x + Math.sin(a + 0.9) * 5.2 * wide, y0 + 2.4, c.z + Math.cos(a + 0.9) * 5.2 * wide), V(c.x, y0 + 1, c.z)], [V(c.x + Math.sin(a + 0.4) * 4 * wide, y0 + 1.8, c.z + Math.cos(a + 0.4) * 4.2 * wide), V(c.x, y0 + 1.05, c.z)]]; }
      case 'party': return [[V(D.x + 7.5, 4.8, D.z - 7), V(D.x, D.y + 0.6, D.z)], [V(D.x - 5, 3.2, D.z - 7.5), V(D.x, D.y + 0.9, D.z)]];
      default: return [[V(R.from[0] + 0.9, yR + 2.1, R.from[1] - 0.4), V(R.to[0], yR + 0.9, R.to[1])], [V(R.from[0] + 1.8, yR + 2.2, R.from[1] - 0.2), V(R.from[0], yR + 0.9, R.from[1] + 5)]];
    }
  }
  // Step aside when a tree, a column or a speaker fills the picture.
  lookout(p, t, b) {
    const tall = [...this.e.objs.values()].filter((o) => o.foot && (o.top > 1.5 && (o.d.y || 0) < 1 && !['drape', 'ceildrape', 'dancetruss', 'ledscreen'].includes(o.o.model) || o.o.dining && o.o.hole)).map((o) => [o.d.x, o.d.z, o.o.dining ? 1.7 : Math.max(o.foot.w, o.foot.d) / 2]);
    const bad = (q) => { const dx = t.x - q.x, dz = t.z - q.z, L = Math.hypot(dx, dz) || 1; let n = 0; for (const [x, z, r] of tall) { const k = ((x - q.x) * dx + (z - q.z) * dz) / L, off = Math.abs((x - q.x) * dz - (z - q.z) * dx) / L; if (k > -r && k < Math.min(5, L - 0.5) && off < r + 0.35 + Math.max(0, k) * 0.12) n += 6 - Math.max(0, k); } return n; };
    let best = p, low = bad(p); if (!low) return p;
    for (let i = 1; i <= 14; i++) for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = p.clone(); q.x = Math.max(b.x0 + 0.7, Math.min(b.x1 - 0.7, q.x + ux * i * 0.45)); q.z = Math.max(Z0 + 0.5, Math.min(-Z0 - 0.5, q.z + uz * i * 0.45)); const n = bad(q) + i * 0.12; if (n < low) { low = n; best = q; } }
    return best;
  }
  step(dt, secs, moveCamera) {
    this.t += dt; for (const f of this.live) f(this.t);
    if (this.live.length || moveCamera) this.v.invalidate();
    if (moveCamera && this.shot && !this.v.anim) { const k = Math.min(1, this.t / secs), e = k * k * (3 - 2 * k), [A, B] = this.shot, v = this.v; v.camera.position.lerpVectors(A[0], B[0], e); v.controls.target.lerpVectors(A[1], B[1], e); v.controls.update(); }
  }
}
