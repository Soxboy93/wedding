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
  autoLayout(p) {
    const b = SECTIONS[p.section] || SECTIONS.all;
    const items = [];
    const cx = (b.x0 + b.x1) / 2, span = b.x1 - b.x0;
    const stageOk = p.section === 'all' || p.section === 'jasmine' || (STAGE.x0 > b.x0 && STAGE.x1 < b.x1);
    const stageOn = stageOk && this.v.room.cfg.stage !== false;
    const stageW = STAGE.x1 - STAGE.x0, stageCx = (STAGE.x0 + STAGE.x1) / 2;
    const useHotelStage = p.kosha === 'stage' && stageOn; // no stage in the room: the kosha stands against the wall instead
    const bareStage = p.kosha === 'none' && stageOn; // no kosha: the hotel's stage stays free (the DJ goes on it)
    const kw = Math.min(9, span * 0.6), kd = 4;
    let kz = -Z0 - kd / 2 - (useHotelStage ? 0 : 0.6);
    const koshaX = useHotelStage || bareStage ? stageCx : cx;
    const push = (ref, x, z, r = 0, o = {}, extra = {}) => { const d = this.newItem(ref, x, z, extra); d.r = r; d.o = o; items.push(d); return d; };
    let frontZ = -Z0;
    if (p.kosha !== 'none') {
      // the kosha faces the guests (north), its backdrop against the south wall
      if (useHotelStage) { const kd2 = STAGE.recess + STAGE.out - 0.75; push('d-kosha', koshaX, -Z0 + STAGE.recess - 0.05 - kd2 / 2, Math.PI, { w: stageW - 0.4, d: kd2, h: 0.1, flower: p.flower, sofa: p.sofa, backdrop: 'flowers' }); frontZ = -Z0 - STAGE.out - 0.6; }
      else { push('d-kosha', koshaX, kz, Math.PI, { w: kw, d: kd, flower: p.flower, sofa: p.sofa }); frontZ = kz - kd / 2 - 0.9; }
    } else if (bareStage) frontZ = -Z0 - STAGE.out - 0.6;
    // dance floor
    let df = null;
    if (p.dance > 0) {
      const s = p.dance;
      df = { x: koshaX, z: frontZ - s / 2 - 0.4, w: s, d: s };
      push('d-dance', df.x, df.z, 0, { w: s, d: s, style: p.floor || 'whitegloss' });
    }
    // runway from the north doors to the dance floor
    let rw = null;
    if (p.runway) {
      const z0 = Z0 + 1.0, z1 = (df ? df.z - df.d / 2 : frontZ) - 0.2, len = Math.max(3, z1 - z0);
      rw = { x: koshaX, x0: koshaX - 1.2 - 0.9, x1: koshaX + 1.2 + 0.9, z0, z1 };
      push('d-runway', koshaX, z0 + len / 2, 0, { w: 2.4, d: len, h: 0.3, style: 'mirror' });
    }
    // single pieces that tables have to keep clear of: [x, z, radius]
    const solo = [];
    const cakeAt = p.cake && df ? [df.x + df.w / 2 + 1.4, df.z - df.d / 2 + 0.6] : null;
    const djAt = p.dj && df ? (bareStage ? [koshaX, -Z0 - 0.9] : [Math.min(b.x1 - 1.6, koshaX + (p.kosha !== 'none' ? kw / 2 + 2.2 : 6)), frontZ + 0.2]) : null;
    if (cakeAt) solo.push([...cakeAt, 0.8]);
    if (djAt && !bareStage) solo.push([...djAt, 1.2]);
    // LED screens: behind the dance floor (on the stage when it is right there) and/or both sides of the stage
    const screens = p.screens && p.screens !== 'none' ? this.screenItems(p.screens, { w: p.screenW || 6, h: p.screenH || 3.5 }, { H: this.v.room.H || 6, b, stageOn, df, koshaOnStage: useHotelStage }) : [];
    for (const d of screens) if (d.o.mount !== 'wall' && !(stageOn && d.x > STAGE.x0 && d.x < STAGE.x1 && d.z > -Z0 - STAGE.out)) solo.push([d.x, d.z, d.o.w / 2 + 0.4, 0.9]);
    const margin = 1.0;
    // the walk from the foyer doors to the dance floor (or the stage): the runway, or a 3 m aisle
    const walk = rw ? { x0: rw.x0, x1: rw.x1, z1: rw.z1 + 0.5 } : { x0: koshaX - 1.5, x1: koshaX + 1.5, z1: df ? df.z - df.d / 2 : frontZ - 2 };
    let friendSpots = [], frx = 0, frz = 0, loose = 0.5, lx = 0.5, lz = 0.5; // loose: extra elbow room, given up step by step if the tables would not fit
    // (x, z) is the middle of a table that reaches rx / rz from it, chairs included
    const blocked = (x, z, rx, rz) => {
      const pad = 0.4 + loose * 0.8, strip = 1.5 + Math.min(loose, 0.6);
      // nothing in front of a door, and a clear walk from the foyer doors to the dance floor
      for (const d of DOORS) {
        const along = d.nx ? Math.abs(z - d.z) : Math.abs(x - d.x), into = d.nx ? (x - d.x) * d.nx : (z - d.z) * d.nz;
        if (along < d.w / 2 + 0.4 + (d.nx ? rz : rx) && into < (d.nz > 0 ? strip : margin) + (d.nx ? rx : rz) - 1e-6) return true; // the foyer doors get the deepest clear strip
      }
      if (walk && x > walk.x0 - rx && x < walk.x1 + rx && z < walk.z1 + rz) return true;
      if (df && Math.abs(x - df.x) < df.w / 2 + rx + pad && Math.abs(z - df.z) < df.d / 2 + rz + pad) return true;
      if (rw && x > rw.x0 - rx && x < rw.x1 + rx && z > rw.z0 - 0.5 && z < rw.z1 + 0.5) return true;
      if (p.kosha !== 'none' && Math.abs(x - koshaX) < (useHotelStage ? stageW : kw) / 2 + rx + 0.6 && z > frontZ - rz - 0.2) return true;
      if (bareStage && Math.abs(x - stageCx) < stageW / 2 + rx + 0.5 && z > -Z0 - STAGE.out - rz - 0.5) return true;
      if (p.buffet && z < Z0 + 0.9 + 1.2 + rz && Math.abs(x - (b.x0 + 4)) < 3.5 + rx) return true;
      for (const [sx, sz, sr, sd] of solo) if (Math.abs(x - sx) < sr + rx && Math.abs(z - sz) < (sd ?? sr) + rz) return true;
      for (const [fx, fz] of friendSpots) if (Math.abs(x - fx) < rx + frx + 0.5 + loose * 0.6 && Math.abs(z - fz) < rz + frz + 0.5 + loose * 0.6) return true;
      return false;
    };
    // One try at a given elbow room (loose) and table direction (turned: long tables point at the stage).
    // Everything is laid out the way a planner draws it: mirrored about the walk from the foyer doors to the
    // dance floor, the friends' high tables hugging the two sides of the dance floor, and the dining tables
    // fanned around them, nearest places first, so no table is left on its own.
    const ax = koshaX, fz0 = df ? df.z : frontZ - 3;
    const ends = p.friendsAt === 'west' || p.friendsAt === 'east', bothEnds = p.friendsAt === 'both';
    const attempt = (turned, stagger, free) => {
      friendSpots = []; frx = frz = 0;
      const friends = Math.max(0, Math.min(Math.round(p.friends || 0), p.guests));
      const fref = byId[p.friendsTable] && byId[p.friendsTable].opts.model === 'table' ? p.friendsTable : 'p27-05';
      const per = Math.max(1, Math.min(8, Math.round(p.friendsPer || 4)));
      const needF = Math.ceil(friends / per);
      if (needF) {
        const [fw, fd] = tableSize(byId[fref].opts);
        const rx = fw / 2 + 0.58, rz = fd / 2 + 0.58; // table + stools
        const px = 2 * rx + 0.7 + loose * 0.9, pz = 2 * rz + 0.7 + loose * 0.9; // room to walk between the stools of two tables
        const xa = b.x0 + margin + rx, xb = b.x1 - margin - rx, za = Z0 + margin + rz, zb = -Z0 - margin - rz;
        frx = rx; frz = rz;
        let cand = [];
        if (ends || bothEnds) {
          // a block at an end wall (or half at each end), rows staggered like a honeycomb
          // as many rows as make a tidy block: full columns, centred on the wall
          const maxRows = Math.max(1, Math.floor((zb - za) / pz) + 1), quota = bothEnds ? Math.ceil(needF / 2) : needF, nCols = Math.ceil(quota / maxRows);
          const rows = Math.min(maxRows, Math.ceil((quota + Math.floor(nCols / 2)) / nCols)), zs = -((rows - 1) * pz) / 2;
          for (const dir of bothEnds ? [1, -1] : [p.friendsAt === 'west' ? 1 : -1]) {
            cand = [];
            for (let c = 0; ; c++) {
              const x = (dir > 0 ? xa : xb) + dir * c * px * 0.9;
              if (x < xa - 1e-6 || x > xb + 1e-6) break;
              for (let j = 0; j < rows - (c & 1); j++) { const z = zs + j * pz + (c & 1 ? pz / 2 : 0); if (!blocked(x, z, rx, rz)) cand.push([x, z, c * 100 + Math.abs(z)]); }
            }
            cand.sort((a, c) => a[2] - c[2]);
            friendSpots.push(...cand.slice(0, bothEnds ? Math.ceil(needF / 2) : needF).map(([x, z]) => [x, z]));
          }
        } else {
          // two mirrored clusters beside the dance floor, staggered rows, filled outwards from the floor
          const first = (df ? df.w / 2 : 1.5) + 0.7 + loose * 0.6 + rx, lim = Math.max(ax - xa, xb - ax);
          for (let j = -9; j <= 9; j++) {
            const z = fz0 + (df ? 0.5 : 0) + j * pz * 0.9; // a touch towards the stage: the DJ's side
            if (z < za - 1e-6 || z > zb + 1e-6) continue;
            for (let x = first + (j & 1 ? px / 2 : 0); x <= lim + 1e-6; x += px) {
              const sc = Math.hypot((x - first) * 0.5, (z - fz0) * 1.25) + (df && Math.abs(z - fz0) > df.d / 2 + 0.6 ? 6 : 0);
              const okL = ax - x >= xa - 1e-6 && !blocked(ax - x, z, rx, rz), okR = ax + x <= xb + 1e-6 && !blocked(ax + x, z, rx, rz);
              if (free) { if (okL) cand.push([[[ax - x, z]], sc]); if (okR) cand.push([[[ax + x, z]], sc]); }
              else if (okL && okR) cand.push([[[ax - x, z], [ax + x, z]], sc]);
            }
          }
          cand.sort((a, c) => a[1] - c[1]);
          for (const [spots] of cand) { if (friendSpots.length >= needF) break; friendSpots.push(...spots); }
        }
      }
      const friendSeats = Math.min(friends, friendSpots.length * per);
      // dining tables
      const ref = p.table || 'p03-01';
      const base = byId[ref].opts;
      const o = { ...(p.seats ? { seats: p.seats } : {}), chair: p.chair, cloth: p.cloth, clothColor: p.clothColor, charger: p.charger, glass: p.glass, centerpiece: p.centerpiece, flower: p.flower, runner: p.runner || 'none' };
      const [tw0, td0] = tableSize({ ...base, ...(p.size ? { w: p.size, d: base.shape === 'round' ? p.size : undefined } : {}) });
      if (p.size && base.shape === 'round') { o.w = p.size; o.d = p.size; }
      const [tw, td] = turned ? [td0, tw0] : [tw0, td0];
      const seats = p.seats || defaultSeats({ ...base, ...o });
      const need = Math.ceil((p.guests - friendSeats) / Math.max(1, seats));
      const reachX = tw / 2 + 0.62, reachZ = td / 2 + 0.62; // table + chairs
      const aisle = p.aisle ?? 0.7;
      const pitchX = 2 * reachX + aisle + lx, pitchZ = 2 * reachZ + aisle + lz; // aisle = clear walkway once guests are seated
      const stepZ = pitchZ * (stagger ? 0.87 : 1);
      const gx0 = b.x0 + margin + reachX, gx1 = b.x1 - margin - reachX;
      const zA = Z0 + 1.5 + Math.min(loose, 0.6) + reachZ, zS = -Z0 - margin - reachZ;
      const half = Math.max(pitchX / 2, (walk.x1 - walk.x0) / 2 + reachX + 0.05);
      // rows are measured from the row that sits just behind the dance floor
      let zN = df ? df.z - df.d / 2 - (0.4 + loose * 0.8) - reachZ - 0.05 : frontZ - 2 - reachZ;
      if (friendSpots.length && !ends && !bothEnds) zN = Math.min(zN, Math.min(...friendSpots.map((f) => f[1])) - frz - reachZ - 0.55 - loose * 0.6); // ... and just behind the friends' tables
      const cand = [];
      const score = (x, z) => Math.hypot(Math.abs(x - ax) * 0.7, z - fz0);
      for (let j = -12; j <= 12; j++) {
        const z = zN - j * stepZ;
        if (z < zA - 1e-6 || z > zS + 1e-6) continue;
        for (let x = half + (stagger && j & 1 ? pitchX / 2 : 0); x < 60; x += pitchX) {
          const L = ax - x, R = ax + x, okL = L >= gx0 - 1e-6 && !blocked(L, z, reachX, reachZ), okR = R <= gx1 + 1e-6 && !blocked(R, z, reachX, reachZ);
          if (L < gx0 - 1e-6 && R > gx1 + 1e-6) break;
          if (ends || free) { if (okL) cand.push([[L, z]], score(L, z)); if (okR) cand.push([[R, z]], score(R, z)); }
          else if (okL && okR) cand.push([[L, z], [R, z]], score(R, z));
        }
      }
      // cand is a flat list of [spots, score] pairs
      const groups = []; for (let i = 0; i < cand.length; i += 2) groups.push({ spots: cand[i], s: cand[i + 1] });
      groups.sort((a, c) => a.s - c.s || a.spots[0][1] - c.spots[0][1]);
      // nearest places first; a table that would end up with no neighbour gives its place to the next one
      let pool = groups, chosen = [];
      const near = Math.max(pitchX, pitchZ) * 1.15;
      for (let pass = 0; pass < 8; pass++) {
        const pick = [];
        for (const g of pool) { if (pick.length >= need) break; pick.push(...g.spots); }
        if (pick.length < chosen.length) break;
        chosen = pick;
        const alone = new Set(pick.filter((a) => !pick.some((c) => c !== a && Math.abs(c[0] - a[0]) <= near && Math.abs(c[1] - a[1]) <= near)));
        if (!alone.size) break;
        pool = pool.filter((g) => !g.spots.some((sp) => alone.has(sp)));
      }
      return { friends, fref, per, needF, friendSeats, ref, o, seats, need, chosen, turned, clear: aisle + Math.min(lx, lz) };
    };
    const longTable = (() => { const t = byId[p.table || 'p03-01'].opts; const [w, d] = tableSize(t); return t.shape !== 'round' && w > d * 1.3; })();
    // the roomiest spacing that still seats everyone: the gaps along and across the room are tuned separately
    const steps = [1.2, 1.0, 0.8, 0.65, 0.5, 0.4, 0.3, 0.2, 0.1, 0], combos = [];
    for (const a of steps) for (const c of steps) combos.push([a, c]);
    combos.sort((a, c) => Math.min(c[0], c[1]) - Math.min(a[0], a[1]) || c[0] + c[1] - a[0] - a[1]);
    const variants = longTable ? [[true, false], [false, false]] : byId[p.table || 'p03-01'].opts.shape === 'round' ? [[false, true], [false, false]] : [[false, false]];
    let R, best = null;
    search: for (const free of [false, true]) for ([lx, lz] of combos) for (const [turned, stag] of variants) {
      loose = Math.min(lx, lz);
      R = attempt(turned, stag, free);
      if (R.chosen.length >= R.need && friendSpots.length >= R.needF) { best = null; break search; }
      if (!best || R.chosen.length + friendSpots.length > best.n) best = { n: R.chosen.length + friendSpots.length, lx, lz, turned, stag, free };
    }
    if (best) { lx = best.lx; lz = best.lz; loose = Math.min(lx, lz); R = attempt(best.turned, best.stag, best.free); } // nothing seats everyone: keep the plan that seats the most
    const { friends, fref, per, needF, friendSeats, ref, o, seats, need, chosen } = R;
    // numbered outwards from the dance floor, left and right in turn (family tables get the low numbers)
    let n = 1;
    for (const [x, z] of chosen) { const d = push(ref, x, z, R.turned ? Math.PI / 2 : 0, { ...o }); d.n = n++; }
    let stoolsLeft = friendSeats;
    for (const [x, z] of friendSpots) { const k = Math.max(0, Math.min(per, stoolsLeft)); stoolsLeft -= k; push(fref, x, z, 0, k ? { stools: k, stool: byId[p.friendsStool] ? p.friendsStool : STOOL_DEFAULT } : {}); }
    // what a planner would tell you about this plan
    const notes = [];
    if (chosen.length >= need) notes.push(`Walkways between seated tables are about ${R.clear.toFixed(1)} m.`);
    if (chosen.length > need) notes.push(`${chosen.length - need} spare table${chosen.length - need > 1 ? 's' : ''} keeps both sides of the room matching.`);
    const recDance = Math.round(Math.sqrt(p.guests * 0.2));
    if (p.dance > 0 && p.dance < recDance - 0.5) notes.push(`For ${p.guests} guests a dance floor of about ${recDance} × ${recDance} m is comfortable; this one is ${p.dance} × ${p.dance} m.`);
    if (p.buffet) push('d-buffet', b.x0 + 4, Z0 + 0.9 + 0.45, 0, { w: 6 });
    if (cakeAt) push('d-cake', cakeAt[0], cakeAt[1], Math.PI);
    if (djAt) push('d-dj', djAt[0], djAt[1], Math.PI);
    if (p.uplights) {
      const step = 3.3;
      for (let x = b.x0 + 1.6; x < b.x1 - 1; x += step) { push('d-uplight', x, Z0 + 0.4, 0, { color: p.uplightColor }); }
      for (let z = Z0 + 3; z < -Z0 - 3; z += step) { if (b.x0 <= X0 + 0.1) push('d-uplight', b.x0 + 0.4, z, 0, { color: p.uplightColor }); if (b.x1 >= -X0 - 0.1) push('d-uplight', b.x1 - 0.4, z, 0, { color: p.uplightColor }); }
    }
    // draping: a backdrop on the stage, the walls between the doors, the ceiling of each section
    const drp = p.draping || 'none';
    if (drp !== 'none') {
      const H = this.v.room.H || 6, col = p.drapeColor || 'navy', col2 = p.drapeColor2 || 'white';
      const wallStyle = p.drapeStyle && p.drapeStyle !== 'curved' ? p.drapeStyle : 'swag';
      if (stageOn) push('d-drapetie', stageCx, -Z0 + STAGE.recess - 0.15, Math.PI, { model: 'drape', style: p.drapeStyle === 'curved' ? 'straight' : 'tieback', color: col, color2: col2, fabric: 'velvet', w: stageW - 0.3, h: H - STAGE.h - 0.25, lights: 'on' });
      if (drp === 'walls' || drp === 'full') {
        const hh = H - 0.3, o = { model: 'drape', style: wallStyle, color: col, color2: col2, fabric: p.drapeFabric || 'satin', h: hh, lights: p.drapeLights ? 'on' : 'off' };
        // free stretches of a wall between a0 and a1, keeping 0.5 m clear of each opening
        const runs = (a0, a1, holes) => {
          let free = [[a0, a1]];
          for (const [c, hw] of holes) free = free.flatMap(([x, y]) => [[x, Math.min(y, c - hw)], [Math.max(x, c + hw), y]]).filter(([x, y]) => y - x > 0.01);
          return free.filter(([x, y]) => y - x >= 1.4);
        };
        const fill = (a0, a1, holes, at) => { for (const [x, y] of runs(a0, a1, holes)) { const n = Math.ceil((y - x) / 6.5), wd = (y - x) / n; for (let i = 0; i < n; i++) at(x + wd * (i + 0.5), wd - 0.04); } };
        const doorsOn = (f) => DOORS.filter(f).map((d) => [d.nz ? d.x : d.z, d.w / 2 + 0.5]);
        fill(b.x0 + 0.3, b.x1 - 0.3, doorsOn((d) => d.nz === 1), (a, wd) => push('d-drape', a, Z0 + 0.22, 0, { ...o, w: wd }));
        const southHoles = doorsOn((d) => d.nz === -1); if (stageOk) southHoles.push([stageCx, stageW / 2 + 0.3]);
        fill(b.x0 + 0.3, b.x1 - 0.3, southHoles, (a, wd) => push('d-drape', a, -Z0 - 0.22, Math.PI, { ...o, w: wd }));
        const west = b.x0 <= X0 + 0.1, east = b.x1 >= -X0 - 0.1;
        fill(Z0 + 0.3, -Z0 - 0.3, west ? doorsOn((d) => d.nx === 1) : [], (a, wd) => push('d-drape', b.x0 + 0.22, a, Math.PI / 2, { ...o, w: wd }));
        fill(Z0 + 0.3, -Z0 - 0.3, east ? doorsOn((d) => d.nx === -1) : [], (a, wd) => push('d-drape', b.x1 - 0.22, a, -Math.PI / 2, { ...o, w: wd }));
      }
      if (drp === 'ceiling' || drp === 'full') {
        const st = p.ceilStyle || 'swags';
        for (const t of this.v.room.trays || []) {
          if (t.cx < b.x0 || t.cx > b.x1) continue;
          const big = st === 'border';
          push('d-ceildrape', t.cx, 0, 0, { model: 'ceildrape', style: st, color: col, fabric: 'chiffon', w: big ? t.tw + 2.4 : t.tw - 0.4, d: big ? t.td + 2.4 : t.td - 0.4, h: H - 0.35, ring: st === 'canopy' ? 1.7 : undefined, lights: 'on' });
        }
      }
    }
    if (p.columns && rw) for (let z = rw.z0 + 1.5; z < rw.z1 - 0.5; z += 3) for (const s of [-1, 1]) push('d-column', koshaX + s * 1.75, z, 0, { flower: p.flower, h: 1.1 });
    if (p.easel) push('d-easel', b.x0 + 2.2, Z0 + 1.6, Math.PI - 0.5);
    items.push(...screens);
    return { items, tables: chosen.length, need, seats, friends, friendSeats, friendTables: friendSpots.length, friendNeed: needF, per, notes };
  }
  applyLayout(p) {
    const res = this.autoLayout(p);
    this.snap();
    this.design.items = res.items;
    this.load(this.design);
    for (const o of this.objs.values()) o.d.y = this.floorAt(o.d.x, o.d.z, o.d), this.place(o);
    this.emit('change', {});
    return res;
  }
}
export { ITEMS };
