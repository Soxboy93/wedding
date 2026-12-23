// The design: what is placed where. Keeps the 3D scene in step with the data, handles selection,
// dragging, undo/redo and the automatic layout.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { byId, ITEMS } from './catalog.js';
import { compose, DINING_DEFAULTS, STOOL_DEFAULT, defaultSeats, tableSize, trussHeads, headAim } from './models.js';
import { textTexture, washTexture, glowTexture, screenTexture, monogramTexture } from './textures.js';
import { X0, Z0, W, D, STAGE, SECTIONS, DOORS } from './room.js';
import { planLayout } from './planner.js';

const uid = () => Math.random().toString(36).slice(2, 10);
const PLATFORM = new Set(['kosha', 'riser', 'runway', 'dancefloor']);
export const isDining = (ref) => byId[ref] && byId[ref].cat === 'dining';

// A table-number badge: an ivory disc with a gold rim and the number.
const numCache = new Map();
function numberTexture(n) {
  if (numCache.has(n)) return numCache.get(n);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fillStyle = 'rgba(255,251,242,0.94)'; x.fill();
  x.lineWidth = 5; x.strokeStyle = '#b8913f'; x.stroke();
  x.fillStyle = '#2b1f10'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `600 ${String(n).length > 2 ? 52 : 70}px "Cormorant Garamond", Georgia, serif`; x.fillText(String(n), 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  numCache.set(n, t); return t;
}

export function effective(d) {
  const it = byId[d.ref];
  const base = it ? it.opts : {};
  if (it && it.cat === 'dining') return { ...DINING_DEFAULTS, dining: true, ...base, ...d.o };
  return { ...base, ...d.o };
}


// Where LED screens go. place: 'dance' (behind the dance floor: on the stage when the dance floor is in front of it),
// 'stage' (at the back of the hotel's stage), 'sides' (two, flanking the stage or the dance floor), 'both' (dance + sides).
// Sizes are metres of 0.5 m LED cabinets; a screen never reaches higher than the ceiling allows.
export function screenPlan(place, w, h, c) {
  const out = [], H = c.H || 6, b = c.b, mid = (b.x0 + b.x1) / 2;
  const stageCx = (STAGE.x0 + STAGE.x1) / 2, stageW = STAGE.x1 - STAGE.x0;
  const snap = (v) => Math.max(1, Math.round(v * 2) / 2);
  w = snap(w); h = snap(h);
  const fit = (base, lift) => Math.max(1, Math.min(h, Math.floor((H - 0.3 - base - lift) * 2) / 2));
  const onStage = () => {
    const over = c.koshaOnStage, lift = over ? 2.6 : 0.3;
    return { x: stageCx, z: -Z0 + STAGE.recess - 0.55, r: Math.PI, w: Math.min(w, snap(stageW - 0.8)), h: fit(STAGE.h, lift), lift, mount: over ? 'hang' : 'stand' };
  };
  const onWall = (x) => ({ x, z: -Z0 - 0.12, r: Math.PI, w, h: fit(0, 1.2), lift: 1.2, mount: 'wall' });
  const df = c.df;
  const stageBehind = c.stageOn && (!df || (Math.abs(df.x - stageCx) < stageW / 2 && df.z + df.d / 2 > -Z0 - STAGE.out - 3));
  if (place === 'dance' || place === 'both') {
    if (stageBehind) out.push(onStage());
    else if (df) {
      const z = df.z + df.d / 2 + 0.8;
      out.push(z < -Z0 - 1.1 ? { x: df.x, z, r: Math.PI, w, h: fit(0, 0.6), lift: 0.6, mount: 'stand' } : onWall(df.x));
    } else out.push(onWall(mid));
  }
  if (place === 'stage') out.push(c.stageOn ? onStage() : onWall(mid));
  if (place === 'sides' || place === 'both') {
    const sw = Math.min(w, 5), cx = c.stageOn ? stageCx : df ? df.x : mid, half = c.stageOn ? stageW / 2 : df ? df.w / 2 : 3;
    for (const s of [-1, 1]) {
      const x = Math.max(b.x0 + sw / 2 + 0.5, Math.min(b.x1 - sw / 2 - 0.5, cx + s * (half + 0.9 + sw / 2)));
      out.push({ x, z: -Z0 - 1.05, r: Math.PI + s * 0.3, w: sw, h: fit(0, 1.2), lift: 1.2, mount: 'stand' });
    }
  }
  return out;
}
const SCREEN_REF = { truss: 'd-screentruss', hang: 'd-screenhang' };

export class Editor {
  constructor(viewer) {
    this.v = viewer;
    this.objs = new Map();
    this.sel = new Set();
    this.undoStack = []; this.redoStack = [];
    this.listeners = {};
    this.design = null;
    this.labels = true;
    this.snapGrid = 0.05;
    this.lineMat = new LineMaterial({ color: 0xe8b84f, linewidth: 2.5, worldUnits: false, depthTest: false, transparent: true });
    this.lineMatSoft = new LineMaterial({ color: 0xffffff, linewidth: 1.2, worldUnits: false, depthTest: false, transparent: true, opacity: 0.5 });
    viewer.floorAt = (x, z) => this.floorAt(x, z);
    viewer.afterCutaway = () => this.cutaway();
    viewer.labels = () => { const L = []; for (const o of this.objs.values()) if (o.label && o.label.visible) L.push(o.label); return L; };
    viewer.shinyFloor = () => this.shinyFloor();
    viewer.glowSources = () => this.glowSources();
  }
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, a) { for (const f of this.listeners[ev] || []) f(a); }

  // ---------------- design lifecycle
  load(design) {
    for (const o of this.objs.values()) this.destroy(o);
    this.objs.clear(); this.sel.clear();
    this.design = design;
    design.items ||= [];
    for (const d of design.items) this.create(d);
    this.v.invalidate(3);
    this.emit('select'); this.emit('change', { load: true });
  }
  snapshot() { return JSON.stringify({ items: this.design.items, room: this.design.room }); }
  snap() { this.undoStack.push(this.snapshot()); if (this.undoStack.length > 120) this.undoStack.shift(); this.redoStack = []; }
  restore(s) {
    const { items, room } = JSON.parse(s);
    const roomChanged = JSON.stringify(room) !== JSON.stringify(this.design.room);
    this.design.items = items; this.design.room = room;
    const keep = new Set(this.sel);
    this.load(this.design);
    for (const id of keep) if (this.objs.has(id)) this.sel.add(id);
    this.updateOutlines(); this.emit('select');
    if (roomChanged) this.emit('room');
  }
  undo() { if (!this.undoStack.length) return; this.redoStack.push(this.snapshot()); this.restore(this.undoStack.pop()); this.emit('change', {}); }
  redo() { if (!this.redoStack.length) return; this.undoStack.push(this.snapshot()); this.restore(this.redoStack.pop()); this.emit('change', {}); }

  // ---------------- objects
  create(d) {
    const obj = { d, slots: [], extra: new THREE.Group(), foot: null, top: 0 };
    this.v.extras.add(obj.extra);
    this.objs.set(d.id, obj);
    this.realize(obj);
    this._cutKey = null; // recheck which drapes sit on cut-away walls at the next frame
    return obj;
  }
  destroy(obj) {
    for (const s of obj.slots) this.v.inst.remove(s);
    obj.slots = [];
    this.v.extras.remove(obj.extra);
    obj.extra.traverse((o) => { if (o.material && o.material.map && o.userData.ownMap) o.material.map.dispose(); });
  }
  realize(obj) {
    for (const s of obj.slots) this.v.inst.remove(s);
    const o = effective(obj.d);
    if (o.model === 'ledscreen') o.ceil = this.v.room.H || 6; // a hung screen's cables reach the ceiling
    if (o.model === 'dancetruss') o.h = Math.max(3, Math.min(o.h || 4.4, (this.v.room.H || 6) - 0.35)); // the frame stays under the ceiling
    const { placements, foot, top } = compose(o);
    obj.o = o; obj.foot = foot; obj.top = top;
    obj.slots = [];
    for (const p of placements) obj.slots.push(...this.v.inst.add(p.key, obj.d.id, p.m));
    this.buildExtras(obj);
    this.place(obj);
  }
  matrixOf(d) {
    return new THREE.Matrix4().compose(new THREE.Vector3(d.x, d.y || 0, d.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.r || 0), new THREE.Vector3(1, 1, 1));
  }
  // A drape hangs on a wall: when the dollhouse view cuts that wall away, the drape goes with it.
  wallHidden(d) {
    const walls = this.v.room.walls || [];
    return walls.some((w) => { if (w.visible) return false; const k = (d.x - w.userData.mid.x) * w.userData.inward.x + (d.z - w.userData.mid.z) * w.userData.inward.z; return k < 1 && k > -3; });
  }
  cutaway() {
    const key = (this.v.room.walls || []).map((w) => (w.visible ? 1 : 0)).join('') + (this.v.room.walls?.[0]?.uuid || '');
    if (key === this._cutKey) return;
    this._cutKey = key;
    for (const obj of this.objs.values()) if (obj.o?.model === 'drape' || obj.cut) this.place(obj);
  }
  place(obj) {
    obj.cut = obj.o?.model === 'drape' && this.wallHidden(obj.d);
    const M = obj.cut ? new THREE.Matrix4().makeScale(0, 0, 0) : this.matrixOf(obj.d), t = new THREE.Matrix4();
    obj.extra.visible = !obj.cut;
    for (const s of obj.slots) this.v.inst.set(s, t.multiplyMatrices(M, s.local));
    obj.extra.position.set(obj.d.x, obj.d.y || 0, obj.d.z); obj.extra.rotation.y = obj.d.r || 0;
    if (obj.label) obj.label.position.set(0, (obj.top || 0.8) + 1.1, 0);
    this.v.invalidate();
  }
  buildExtras(obj) {
    obj.extra.clear(); obj.label = null;
    const o = obj.o, d = obj.d;
    if (o.dining && d.n != null && this.labels) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: numberTexture(d.n), color: '#a39c90', depthTest: this.v.view !== 'top', depthWrite: false, transparent: true }));
      const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(1, 0.4), color: '#6d655a', transparent: true, opacity: 0.5, depthTest: this.v.view !== 'top', depthWrite: false }));
      sp.scale.set(0.5, 0.5, 1); disc.scale.set(0.72, 0.72, 1);
      sp.renderOrder = 6; disc.renderOrder = 5;
      const g = new THREE.Group(); g.add(disc, sp); g.renderOrder = 5; g.userData.label = true; g.scale.setScalar(this.v.view === 'top' ? 2.4 : 1);
      obj.extra.add(g); obj.label = g;
    }
    if (o.model === 'uplight') this.uplightWash(obj);
    if (o.model === 'dancefloor' && o.monogram && String(o.monogram).trim()) {
      const size = Math.min(o.w || 8, o.d || 8) * 0.42;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: monogramTexture(o.monogram), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.userData.ownMap = true; m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI; m.position.y = Math.max(0.03, o.h || 0.03) + 0.004; m.renderOrder = 2; // reads the right way up for guests looking towards the stage
      obj.extra.add(m);
    }
    if (o.model === 'dancetruss' && o.lights !== 'off') {
      // the beams of the moving heads, and the pool of light they make on the floor (evening and dance lighting only)
      const col = new THREE.Color(o.beam || '#ffe2b0'), show = this.v.mood && this.v.mood !== 'bright';
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.04, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
      for (const [x, y, z] of trussHeads(o)) {
        const from = new THREE.Vector3(x, y - 0.3, z), to = new THREE.Vector3(x * 0.35, 0.04, z * 0.35), L = from.distanceTo(to);
        const g = new THREE.CylinderGeometry(0.07, 0.75, L, 20, 1, true); g.translate(0, -L / 2, 0);
        const cone = new THREE.Mesh(g, mat); cone.position.copy(from); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
        cone.userData.moodGlow = true; cone.visible = !!show; cone.renderOrder = 4; obj.extra.add(cone);
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: glowTexture(0.9, 0.15), color: col, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        pool.rotation.x = -Math.PI / 2; pool.position.set(to.x, 0.045, to.z); pool.userData.moodGlow = true; pool.visible = !!show; obj.extra.add(pool);
      }
    }
    if (o.model === 'movinghead') {
      // one beam up across the room, stopping at the ceiling (evening and dance lighting only)
      const col = new THREE.Color(o.beam || '#ffe2b0'), show = this.v.mood && this.v.mood !== 'bright';
      const { from, dir } = headAim(o), f = new THREE.Vector3(...from), dv = new THREE.Vector3(...dir);
      const L = Math.max(1, ((this.v.room.H || 6) - 0.05 - f.y) / Math.max(0.2, dv.y));
      const g = new THREE.CylinderGeometry(0.5, 0.08, L, 20, 1, true); g.translate(0, L / 2, 0);
      const cone = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.055, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
      cone.position.copy(f).addScaledVector(dv, 0.18); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv);
      cone.userData.moodGlow = true; cone.visible = !!show; cone.renderOrder = 4; obj.extra.add(cone);
    }
    if (o.model === 'ledscreen') {
      const w = o.w || 5, h = o.h || 3, lift = o.lift ?? 0.6;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: screenTexture(o.text ?? 'Yazan & Jude', w, h, o.art), toneMapped: false }));
      m.userData.ownMap = true; m.position.set(0, lift + h / 2, 0.04);
      obj.extra.add(m);
    } else if (o.model === 'easel' && (o.text ?? 'Yazan & Jude')) {
      const t = textTexture(o.text ?? 'Yazan & Jude', { w: 1024, h: 1365, color: '#2f2415', bg: '#bdb5a6', font: 'italic 600 110px "Cormorant Garamond", Georgia, serif' });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.8), new THREE.MeshBasicMaterial({ map: t }));
      m.userData.ownMap = true; m.position.set(0, 1.2, 0.137); m.rotation.x = -0.12;
      obj.extra.add(m);
    }
  }
  // The biggest polished floor (dance floor, or a catwalk without one), for its mirror reflections.
  shinyFloor() {
    let best = null;
    for (const { d, o } of this.objs.values()) {
      if (!['dancefloor', 'runway', 'riser'].includes(o.model) || o.tiles === 'wood') continue;
      const w = o.w || 6, dd = o.d || 6, a = w * dd * (o.model === 'dancefloor' ? 10 : 1); if (best && a < best.a) continue;
      const y = (d.y || 0) + Math.max(0.03, o.h || 0.03), R = Math.hypot(w, dd) / 2;
      best = { a, y, box: new THREE.Box3(new THREE.Vector3(d.x - R, y, d.z - R), new THREE.Vector3(d.x + R, y + 0.01, d.z + R)) };
    }
    return best;
  }
  // Lights that are drawn as effects rather than shapes: uplights, screens and stage beams.
  glowSources() {
    const out = [], C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
    if (this.v.mood === 'bright') return out;
    for (const { d, o, cut } of this.objs.values()) {
      if (cut) continue; const s = Math.sin(d.r || 0), k = Math.cos(d.r || 0), at = (x, z) => ({ x: d.x + x * k + z * s, z: d.z - x * s + z * k });
      if (o.model === 'uplight') out.push({ x: d.x, z: d.z, c: C(o.color || '#ffb36b'), k: 1.1, s: 1 });
      if (o.model === 'ledscreen') for (const t of [-0.3, 0, 0.3]) out.push({ ...at(t * (o.w || 5), 1.2), c: [0.75, 0.8, 1], k: 0.35, s: 1.4 });
      if (o.model === 'dancetruss' && o.lights !== 'off') for (const [x, , z] of trussHeads(o)) out.push({ ...at(x * 0.35, z * 0.35), c: C(o.beam || '#ffe2b0'), k: 0.5, s: 0.9 });
    }
    return out;
  }
  uplightWash(obj) {
    const d = obj.d, col = new THREE.Color(obj.o.color || '#ffb36b');
    const H = this.v.room.H || 6;
    // the beam on the wall nearest to the light, if any
    const walls = [[d.z - Z0, 'n'], [-Z0 - d.z, 's'], [d.x - X0, 'w'], [-X0 - d.x, 'e']].sort((a, b) => a[0] - b[0]);
    const [dist, side] = walls[0];
    const mat = new THREE.MeshBasicMaterial({ map: washTexture(), color: col, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    const wash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, Math.min(H, 5.5)), mat);
    wash.userData.wash = true;
    const g = new THREE.Group(); g.add(wash);
    wash.position.y = Math.min(H, 5.5) / 2;
    if (dist < 2.5) {
      // place in world space, then convert into the object's local frame
      const p = new THREE.Vector3(d.x, 0, d.z), rot = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[side];
      if (side === 'n') p.z = Z0 + 0.34; if (side === 's') p.z = -Z0 - 0.34; if (side === 'w') p.x = X0 + 0.34; if (side === 'e') p.x = -X0 - 0.34; // in front of any drape
      g.position.set(p.x - d.x, 0, p.z - d.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -(d.r || 0));
      g.rotation.y = rot - (d.r || 0);
      wash.scale.x = 0.8 + dist * 0.5;
    } else { wash.scale.set(0.35, 0.6, 1); wash.position.y = 1.2; }
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(1), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    dot.scale.set(0.6, 0.6, 1); dot.position.y = 0.2;
    obj.extra.add(g, dot);
  }

  // ---------------- edits
  newItem(ref, x, z, extra = {}) {
    const it = byId[ref];
    const d = { id: uid(), ref, o: {}, x, z, r: 0, ...extra };
    if (it && it.cat === 'dining') d.n = this.nextTableNumber();
    return d;
  }
  add(ref, x, z, extra = {}) {
    this.snap();
    const d = this.newItem(ref, x, z, extra);
    d.y = this.floorAt(d.x, d.z, d);
    this.design.items.push(d);
    const obj = this.create(d);
    this.select([d.id]);
    this.emit('change', {});
    return obj;
  }
  nextTableNumber() { let n = 0; for (const o of this.objs.values()) if (o.d.n != null) n = Math.max(n, o.d.n); return n + 1; }
  remove(ids = [...this.sel]) {
    if (!ids.length) return;
    this.snap();
    for (const id of ids) { const o = this.objs.get(id); if (o) { this.destroy(o); this.objs.delete(id); } }
    this.design.items = this.design.items.filter((d) => !ids.includes(d.id));
    this.sel.clear(); this.updateOutlines();
    this.emit('select'); this.emit('change', {});
  }
  duplicate(ids = [...this.sel]) {
    if (!ids.length) return;
    this.snap();
    const fresh = [];
    for (const id of ids) {
      const o = this.objs.get(id); if (!o) continue;
      const d = JSON.parse(JSON.stringify(o.d));
      d.id = uid(); d.x += 0.6 + (o.foot?.w || 1) * 0.6; d.z += 0.3; delete d.g;
      if (d.n != null) d.n = this.nextTableNumber();
      this.clamp(d); d.y = this.floorAt(d.x, d.z, d);
      this.design.items.push(d); this.create(d); fresh.push(d.id);
    }
    this.select(fresh); this.emit('change', {});
  }
  // Patch the options (o) or fields of items; rebuilds their geometry.
  update(ids, patch, fields = {}) {
    this.snap();
    for (const id of ids) {
      const obj = this.objs.get(id); if (!obj) continue;
      for (const [k, v] of Object.entries(patch)) { if (v === undefined) delete obj.d.o[k]; else obj.d.o[k] = v; }
      Object.assign(obj.d, fields);
      this.realize(obj);
    }
    this.updateOutlines(); this.v.invalidate();
    this.emit('change', {}); this.emit('select');
  }
  setRef(ids, ref) {
    this.snap();
    for (const id of ids) {
      const obj = this.objs.get(id); if (!obj) continue;
      const keep = isDining(ref) && isDining(obj.d.ref) ? Object.fromEntries(Object.entries(obj.d.o).filter(([k]) => k in DINING_DEFAULTS || k === 'seats')) : {};
      obj.d.ref = ref; obj.d.o = keep;
      if (isDining(ref) && obj.d.n == null) obj.d.n = this.nextTableNumber();
      this.realize(obj);
    }
    this.updateOutlines(); this.emit('change', {}); this.emit('select');
  }
  rotate(ids, delta) {
    this.snap();
    for (const id of ids) { const o = this.objs.get(id); if (!o) continue; o.d.r = ((o.d.r || 0) + delta) % (Math.PI * 2); this.place(o); }
    if (ids.length > 1) { // rotate the group around its centre
      const c = this.centerOf(ids), q = new THREE.Vector3();
      for (const id of ids) { const o = this.objs.get(id); q.set(o.d.x - c.x, 0, o.d.z - c.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), delta); o.d.x = c.x + q.x; o.d.z = c.z + q.z; this.place(o); }
    }
    this.updateOutlines(); this.emit('change', {}); this.emit('select');
  }
  centerOf(ids) { const c = new THREE.Vector3(); let n = 0; for (const id of ids) { const o = this.objs.get(id); if (o) { c.x += o.d.x; c.z += o.d.z; n++; } } return c.multiplyScalar(1 / Math.max(1, n)); }
  moveBy(ids, dx, dz, record = true) {
    if (record) this.snap();
    for (const id of ids) { const o = this.objs.get(id); if (!o) continue; o.d.x += dx; o.d.z += dz; this.clamp(o.d); }
    this.settle(ids);
    this.emit('change', { move: true });
  }
  settle(ids) {
    const plats = ids.some((id) => PLATFORM.has(this.objs.get(id)?.o.model));
    for (const id of ids) { const o = this.objs.get(id); if (!o) continue; o.d.y = this.floorAt(o.d.x, o.d.z, o.d); this.place(o); }
    if (plats) for (const o of this.objs.values()) if (!PLATFORM.has(o.o.model)) { const y = this.floorAt(o.d.x, o.d.z, o.d); if (y !== (o.d.y || 0)) { o.d.y = y; this.place(o); } }
    this.updateOutlines();
  }
  clamp(d) {
    const b = this.v.room.bounds;
    d.x = Math.max(b.x0 + 0.2, Math.min(b.x1 - 0.2, d.x));
    d.z = Math.max(Z0 + 0.2, Math.min(-Z0 - 0.2, d.z));
  }
  // Height of the surface under (x, z): a stage or dance floor if one is there.
  floorAt(x, z, self) {
    let y = 0;
    for (const o of this.objs.values()) {
      if (!PLATFORM.has(o.o?.model) || (self && o.d.id === self.id) || (self && PLATFORM.has(effective(self).model))) continue;
      const lx = x - o.d.x, lz = z - o.d.z, a = -(o.d.r || 0);
      const px = lx * Math.cos(a) + lz * Math.sin(a), pz = -lx * Math.sin(a) + lz * Math.cos(a);
      const w = o.o.w || 1, dd = o.o.d || 1;
      if (Math.abs(px) <= w / 2 && Math.abs(pz) <= dd / 2) y = Math.max(y, (o.d.y || 0) + (o.top || 0));
    }
    // the hotel's own stage
    if (this.v.room.cfg.stage && x > STAGE.x0 && x < STAGE.x1 && z > -Z0 - STAGE.out) y = Math.max(y, STAGE.h);
    return y;
  }

  // ---------------- selection
  select(ids, add = false) {
    if (!add) this.sel.clear();
    for (const id of ids || []) { if (add && this.sel.has(id)) this.sel.delete(id); else this.sel.add(id); }
    this.updateOutlines();
    this.emit('select');
  }
  updateOutlines() {
    const ov = this.v.overlay; ov.clear();
    const res = new THREE.Vector2(this.v.el.clientWidth, this.v.el.clientHeight);
    this.lineMat.resolution.copy(res); this.lineMatSoft.resolution.copy(res);
    for (const id of this.sel) {
      const o = this.objs.get(id); if (!o || !o.foot) continue;
      const f = o.foot, pts = [], n = f.shape === 'round' ? 64 : 4;
      const cz = f.cz || 0;
      const P = (x, z) => { const a = o.d.r || 0, c = Math.cos(a), s = Math.sin(a); return [o.d.x + x * c + z * s, (o.d.y || 0) + 0.03, o.d.z - x * s + z * c]; };
      let ring;
      if (f.shape === 'round') ring = Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return P(Math.sin(t) * f.w / 2, Math.cos(t) * f.d / 2 + cz); });
      else ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => P(sx * f.w / 2, sz * f.d / 2 + cz));
      for (let i = 0; i < ring.length; i++) pts.push(...ring[i], ...ring[(i + 1) % ring.length]);
      // facing tick
      pts.push(...P(0, f.d / 2 + cz), ...P(0, f.d / 2 + cz + 0.35));
      const g = new LineSegmentsGeometry().setPositions(pts);
      const l = new LineSegments2(g, this.lineMat); l.renderOrder = 10; ov.add(l);
    }
    this.v.invalidate();
  }
  selected() { return [...this.sel].map((id) => this.objs.get(id)).filter(Boolean); }
  refreshLabels() { for (const o of this.objs.values()) { this.buildExtras(o); this.place(o); } }

  // ---------------- numbers
  stats() {
    let tables = 0, seats = 0, chairs = 0, assigned = 0, high = 0, stools = 0;
    for (const o of this.objs.values()) {
      if (o.o.dining) { tables++; const n = o.o.seats ?? defaultSeats(o.o); seats += n; assigned += (o.d.g || []).length; }
      else if (o.o.model === 'table' && o.o.stools > 0) { high++; stools += o.o.stools; }
      if (o.o.model === 'chair') chairs++;
      if (o.o.model === 'stool') stools++;
    }
    // high: cocktail tables that carry stools; stools: every bar stool, at a high table or on its own
    return { tables, high, stools, seats: seats + chairs + stools, items: this.objs.size, assigned };
  }
  // Bill of quantities: every catalog line with its count, including chairs/plates/glasses inside table sets.
  quantities() {
    const q = new Map();
    const bump = (ref, n = 1, note) => { if (!ref || !n) return; const e = q.get(ref) || { ref, n: 0 }; e.n += n; q.set(ref, e); };
    for (const o of this.objs.values()) {
      bump(o.d.ref);
      if (o.o.dining) {
        const seats = o.o.seats ?? defaultSeats(o.o);
        bump(o.o.chair, seats);
        if ((o.o.h || 0.76) < 0.9) { if (o.o.charger !== 'none') bump(o.o.charger, seats); if (o.o.glass !== 'none') bump(o.o.glass, seats * 2); }
      }
      else if (o.o.model === 'table' && o.o.stools > 0) bump(byId[o.o.stool] ? o.o.stool : STOOL_DEFAULT, o.o.stools);
      if (o.o.model === 'kosha') bump(o.o.sofa || 'p56-01');
      if (o.o.model === 'sweetheart') bump(o.o.chair || 'p35-03', 2);
    }
    return [...q.values()].map((e) => ({ ...e, item: byId[e.ref] })).filter((e) => e.item).sort((a, b) => (a.item.page || 999) - (b.item.page || 999));
  }
  extrasList() {
    const lines = { cloths: new Map(), runners: new Map(), centerpieces: new Map() };
    for (const o of this.objs.values()) if (o.o.dining) {
      if (o.o.cloth && o.o.cloth !== 'none') { const k = `${o.o.cloth === 'floor' ? 'Floor-length' : 'Short'} ${o.o.shape} cloth, ${o.o.clothColor}`; lines.cloths.set(k, (lines.cloths.get(k) || 0) + 1); }
      if (o.o.runner && o.o.runner !== 'none') { const k = `Runner, ${o.o.runnerColor}`; lines.runners.set(k, (lines.runners.get(k) || 0) + 1); }
      if (o.o.centerpiece && o.o.centerpiece !== 'none') { const [w] = tableSize(o.o); const k = `${{ low: 'Low flower', high: 'Tall flower stand', candles: 'Candles & flowers', candelabra: 'Candelabra', lamp: 'Table lamp & flowers', garland: 'Flower garland' }[o.o.centerpiece]} centerpiece, ${o.o.flower} flowers`; const n = o.o.shape === 'round' && w < 2.6 || o.o.shape === 'square' ? 1 : Math.max(1, Math.round(w / 1.3)); lines.centerpieces.set(k, (lines.centerpieces.get(k) || 0) + n); if (o.o.centerpiece === 'garland' && w >= 2.6) { const t = `Tall flower stand centerpiece, ${o.o.flower} flowers`; lines.centerpieces.set(t, (lines.centerpieces.get(t) || 0) + Math.max(1, Math.round(w / 2))); } }
    }
    return lines;
  }


  // ---------------- whole groups of pieces (used by the command box)
  addItems(list, removeIds = []) {
    this.snap();
    const gone = new Set(removeIds);
    for (const id of gone) { const o = this.objs.get(id); if (o) { this.destroy(o); this.objs.delete(id); } }
    if (gone.size) this.design.items = this.design.items.filter((d) => !gone.has(d.id));
    for (const d of list) { d.y = this.floorAt(d.x, d.z, d); this.design.items.push(d); this.create(d); }
    this.settle(list.map((d) => d.id));
    this.sel.clear(); this.updateOutlines();
    this.emit('select'); this.emit('change', {});
  }
  screenContext() {
    const v = [...this.objs.values()], room = this.v.room;
    const dfo = v.find((o) => o.o.model === 'dancefloor'), ko = v.find((o) => o.o.model === 'kosha');
    const stageOn = room.cfg.stage !== false, stageCx = (STAGE.x0 + STAGE.x1) / 2;
    return {
      H: room.H || 6, b: room.bounds, stageOn,
      df: dfo ? { x: dfo.d.x, z: dfo.d.z, w: dfo.o.w || 6, d: dfo.o.d || 6 } : null,
      koshaOnStage: !!(ko && stageOn && Math.abs(ko.d.x - stageCx) < (STAGE.x1 - STAGE.x0) / 2 && ko.d.z > -Z0 - STAGE.out - 2.5),
    };
  }
  screenItems(place, { w = 6, h = 3.5, lift, mount, text } = {}, ctx = this.screenContext()) {
    return screenPlan(place, w, h, ctx).map((s) => {
      const m = mount || s.mount;
      const d = this.newItem(SCREEN_REF[m] || 'd-screen', s.x, s.z);
      d.r = s.r; d.o = { model: 'ledscreen', w: s.w, h: s.h, lift: lift ?? s.lift, mount: m };
      if (text != null) d.o.text = text;
      return d;
    });
  }

  // ---------------- automatic layout
  // Fills the chosen section: a kosha if wanted, the dance floor in front of the stage wall, a zaffeh runway
  // from the foyer doors, a friends' area of high tables with stools, and dining tables around the dance
  // floor until every other guest has a seat.
  // what the planner needs to know about the room (planner.js does the thinking)
  layoutEnv() {
    const n = this.names || {};
    return { H: this.v.room.H || 6, trays: this.v.room.trays || [], stage: this.v.room.cfg.stage !== false, groom: n.groom, bride: n.bride, both: n.both,
      newItem: (ref, x, z, extra) => this.newItem(ref, x, z, extra), screenItems: (...a) => this.screenItems(...a) };
  }
  autoLayout(p) { return planLayout(p, this.layoutEnv()); }
  applyLayout(p) {
    const res = this.autoLayout(p);
    this.snap();
    // guests who already have a seat keep their table number
    const seated = new Map(this.design.items.filter((d) => d.g && d.g.length && d.n != null).map((d) => [d.n, d.g]));
    for (const d of res.items) if (d.n != null && seated.has(d.n)) { d.g = seated.get(d.n); seated.delete(d.n); }
    res.unseated = [...seated.values()].reduce((a, g) => a + g.length, 0);
    this.design.items = res.items;
    this.load(this.design);
    for (const o of this.objs.values()) o.d.y = this.floorAt(o.d.x, o.d.z, o.d), this.place(o);
    this.emit('change', {});
    return res;
  }
}
export { ITEMS };
