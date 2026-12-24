// Rendering: camera views, lighting moods, post-processing, and instanced drawing of every placed piece.
import * as THREE from 'three';
import { store } from './store.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Instancer } from './lod.js';
import { Pipeline, FloorMirror } from './pipeline.js';
import { lit, glowMap, LIT } from './lit.js';
import { Ballroom, W, D, X0, Z0 } from './room.js';

// ---------------------------------------------------------------- viewer
export class Viewer {
  constructor(el) {
    this.el = el;
    const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    el.appendChild(r.domElement);
    this.renderer = r;
    this.pipe = new Pipeline(r); this.mirror = new FloorMirror();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0d0c0b');
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
    this.camera.position.set(-6, 9, 22);
    this.ortho = new THREE.OrthographicCamera(-20, 20, 12, -12, 0.1, 100);
    this.ortho.position.set(0, 50, 0); this.ortho.up.set(0, 0, -1); this.ortho.lookAt(0, 0, 0);
    this.view = 'orbit';
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.target.set(0, 0.8, 0);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.09;
    this.controls.maxPolarAngle = Math.PI * 0.495; this.controls.minDistance = 1.2; this.controls.maxDistance = 55;
    this.controls.screenSpacePanning = false;
    this.controls.addEventListener('change', () => this.invalidate());
    this.topControls = new OrbitControls(this.ortho, r.domElement);
    this.topControls.enableRotate = false; this.topControls.screenSpacePanning = true; this.topControls.enabled = false;
    this.topControls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.topControls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    this.topControls.addEventListener('change', () => this.invalidate());

    this.room = new Ballroom(this.scene);
    this.furniture = new THREE.Group(); this.furniture.name = 'furniture';
    this.extras = new THREE.Group(); this.extras.name = 'extras';
    this.overlay = new THREE.Group(); this.overlay.name = 'overlay';
    this.scene.add(this.furniture, this.extras, this.overlay);
    this.inst = new Instancer(this.furniture, () => { r.info.render.frame++; }); // three.js uploads a buffer once per frame number, and each frame here is drawn several times

    // lights
    this.hemi = new THREE.HemisphereLight('#fff1de', '#3b2f28', 0.55);
    this.key = new THREE.DirectionalLight('#fff3e2', 1.4);
    this.key.position.set(-6, 30, 8); this.key.target.position.set(0, 0, 0);
    const s = this.key.shadow; s.mapSize.set(2048, 2048); s.camera.left = -22; s.camera.right = 22; s.camera.top = 13; s.camera.bottom = -13; s.camera.near = 5; s.camera.far = 60; s.bias = -0.0004; s.normalBias = 0.02; s.radius = 2;
    this.key.castShadow = true;
    this.spot = new THREE.SpotLight('#fff4e0', 0, 0, 0.32, 0.6, 1.4); this.spot.position.set(0, 5.6, 0); this.spot.castShadow = true; this.spot.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.hemi, this.key, this.key.target, this.spot, this.spot.target);

    // 'auto' starts at full quality and steps down on its own while you move if the device can't keep up
    this.phone = (navigator.maxTouchPoints || 0) > 0 && matchMedia('(max-width: 900px), (max-height: 520px)').matches;
    this.quality = store.get('ballroom-quality') || 'auto';
    if (this.phone && !store.get('ballroom-quality-2')) { store.set('ballroom-quality-2', '1'); if (this.quality !== 'high') this.quality = 'auto'; } // the old Low and Medium were far too coarse for a phone screen
    this.careful = store.get('ballroom-gpu') === 'careful'; this.frames = 0; this.stillScale = 1;
    // the phone ran out of graphics memory: carry on with a smaller picture, now and next time
    r.domElement.addEventListener('webglcontextlost', () => { this.careful = true; store.set('ballroom-gpu', 'careful'); });
    r.domElement.addEventListener('webglcontextrestored', () => { this.applyQuality(); this.resize(); const m = this.mood; if (m) this.room.setMood('bright'); this.refreshEnvironment(); if (m) this.room.setMood(m); this.shadowDirty = this.glowDirty = true; this.invalidate(3); });
    this.inset = { b: 0, r: 0 }; this.pipe.small = this.phone;
    this.applyQuality();
    this.clock = new THREE.Clock();
    this.walk = { on: false, yaw: 0, pitch: 0, keys: new Set(), eye: 1.62, floor: 0 };
    this.needs = 3; this.acc = 0; this.shadowDirty = true; this.glowDirty = true; this.keyBase = this.key.position.clone(); this.spotBase = this.spot.position.clone();
    this.probe = new THREE.PerspectiveCamera(10, 1, 0.1, 1); this.probe.position.set(0, 500, 0); this.probe.lookAt(0, 501, 0.01); this.probe.updateMatrixWorld();
    this.probeRt = new THREE.WebGLRenderTarget(1, 1);
    this.onFrame = null;
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }
  // tier: what is drawn while the view moves. Still pictures always get everything (except on Low).
  applyQuality() {
    const q = this.quality;
    this.renderer.setPixelRatio(this.pixelRatioFor(q));
    // on a phone the numbers are picture points per screen point (the screen itself has 3); edges are always smoothed
    const at = (n) => Math.min(1, n / this.renderer.getPixelRatio());
    this.tiers = this.phone ? [
      { scale: at(2.2), samples: 4, ao: true, mirror: false, k: 1.2 }, { scale: at(2), samples: 4, ao: false, mirror: false, k: 1.6 },
      { scale: at(1.9), samples: 4, ao: false, mirror: false, k: 2 }, { scale: at(1.75), samples: 4, ao: false, mirror: false, k: 2.6 },
    ] : [
      { scale: 1, samples: 4, ao: true, mirror: true, k: 1 }, { scale: 0.85, samples: 4, ao: true, mirror: false, k: 1.3 },
      { scale: 0.75, samples: 4, ao: false, mirror: false, k: 1.8 }, { scale: 0.66, samples: 2, ao: false, mirror: false, k: 2.6 },
    ];
    this.tier = this.best = q === 'low' ? 3 : q === 'medium' ? 1 : 0; this.trial = null; this.holdUp = this.holdDown = 0;
    this.accMax = q === 'low' ? 8 : this.phone ? 24 : q === 'medium' ? 32 : 64;
    const size = q === 'low' ? 1024 : this.phone ? 2048 : 4096, sh = this.key.shadow;
    if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); if (sh.map) { sh.map.dispose(); sh.map = null; } this.shadowDirty = true; }
    this.pipe.dispose(); this.times = [];
  }
  pixelRatioFor(q) {
    const d = window.devicePixelRatio || 1; if (!this.phone) return q === 'low' ? 1 : Math.min(d, q === 'medium' ? 1.5 : 2);
    const area = Math.max(1, (this.el.clientWidth || 1) * (this.el.clientHeight || 1)); // full sharpness, within what a phone's memory holds
    return Math.max(1, Math.min(d, q === 'low' || this.careful ? 2 : q === 'medium' ? 2.4 : 3, Math.sqrt(4.2e6 / area)));
  }
  setQuality(q) { this.quality = q; store.set('ballroom-quality', q); this.applyQuality(); this.resize(); this.invalidate(3); }
  get activeCamera() { return this.view === 'top' ? this.ortho : this.camera; }
  resize() {
    if (this.phone && Math.abs(this.pixelRatioFor(this.quality) - this.renderer.getPixelRatio()) > 0.01) this.applyQuality(); // turned on its side
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%';
    // a tall phone screen gets a wider lens, so the room still fits
    const a = w / h;
    this.camera.aspect = a; this.camera.fov = 50 + 22 * Math.min(1, Math.max(0, (1.25 - a) / 0.65)); this.camera.updateProjectionMatrix();
    this.fitTop();
    this.invalidate();
  }
  // Part of the view is covered by a panel (b pixels at the bottom, r on the right): shift the picture so
  // the middle of the scene sits in the middle of what is still visible.
  setInset(b = 0, r = 0) {
    if (this.inset.b === b && this.inset.r === r) return;
    this.inset = { b, r };
    this.fitTop(); this.invalidate(3);
  }
  applyInset(jx = 0, jy = 0) {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, { b, r } = this.inset;
    for (const cam of [this.camera, this.ortho]) { if (b || r || jx || jy) cam.setViewOffset(w, h, r / 2 + jx, b / 2 + jy, w, h); else if (cam.view) cam.clearViewOffset(); }
  }
  fitTop() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, b = this.room.bounds;
    const vw = Math.max(80, w - this.inset.r), vh = Math.max(80, h - this.inset.b);
    const rw = b.x1 - b.x0 + 2, rd = D + 2, k0 = Math.max(rw / vw, rd / vh), k1 = Math.max(rd / vw, rw / vh);
    // on a tall screen the plan is turned a quarter so the long side of the room runs up the screen
    const turned = k1 < k0 * 0.85, k = turned ? k1 : k0;
    if (turned !== this.planTurned) {
      this.planTurned = turned;
      if (turned) this.ortho.up.set(1, 0, 0); else this.ortho.up.set(0, 0, -1);
      this.ortho.lookAt(this.topControls.target);
    }
    this.ortho.left = -w * k / 2; this.ortho.right = w * k / 2; this.ortho.top = h * k / 2; this.ortho.bottom = -h * k / 2;
    this.ortho.updateProjectionMatrix();
    this.applyInset();
  }
  // n frames to draw; the still picture starts over. objects: false = only the camera moved
  invalidate(n = 2) { this.needs = Math.max(this.needs, n); this.acc = 0; }
  get still() { return this.needs <= 0 && this.acc >= this.accMax; }

  buildRoom(cfg) {
    this.room.build(cfg); this.litRoom();
    this.refreshEnvironment();
    this.invalidate(4);
  }
  litRoom() { this.scene.traverse((o) => { if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) lit(m); }); this.shadowDirty = this.glowDirty = true; }
  refreshEnvironment() {
    this.litRoom(); this.mirror.off(); const gk = LIT.uGlowK.value; LIT.uGlowK.value = 0; const sh = LIT.uShine.value; LIT.uShine.value = 1;
    // Reflections come from the ballroom itself: render it into a cube map once.
    const pm = new THREE.PMREMGenerator(this.renderer);
    const hide = [this.furniture, this.extras, this.overlay];
    hide.forEach((g) => (g.visible = false));
    this.room.updateCutaway(new THREE.Vector3(0, 2.2, 0), true);
    const bg = this.scene.background; this.scene.background = new THREE.Color('#1a1714');
    const env = pm.fromScene(this.scene, 0.02, 0.1, 100, { position: new THREE.Vector3(0, 2.2, 0) });
    this.scene.background = bg;
    hide.forEach((g) => (g.visible = true));
    if (this.scene.environment) this.scene.environment.dispose();
    this.scene.environment = env.texture;
    pm.dispose(); LIT.uGlowK.value = gk; LIT.uShine.value = sh;
  }
  setMood(m, focus) {
    this.mood = m;
    this.room.setMood(m);
    const L = { bright: [0.25, 2.6, 0.95, 0.5, 0.35], reception: [0.08, 1.15, 1.1, 0.2, 1.1], dance: [0.03, 0.14, 1.12, 0.08, 1.5] }[m] || [0.25, 2.6, 0.95, 0.5, 0.35];
    this.hemi.intensity = L[0]; this.key.intensity = L[1]; this.pipe.exposure = L[2]; this.scene.environmentIntensity = L[3]; LIT.uGlowK.value = L[4]; LIT.uShine.value = { bright: 1.5, reception: 2.6, dance: 3.6 }[m] || 1.5; // metal and glass pick up the small lights the room picture leaves out
    this.spot.intensity = m === 'dance' ? 70 : m === 'reception' ? 26 : 0;
    if (focus) { this.spot.position.set(focus.x + (focus.fx || 0), Math.min(5.6, (this.room.H || 6) - 0.4), focus.z + (focus.fz ?? 2)); this.spot.target.position.set(focus.x, 0, focus.z); this.spot.angle = Math.min(0.6, Math.atan((focus.r || 4) / 5.6)); }
    this.spotBase.copy(this.spot.position); this.shadowDirty = this.glowDirty = true;
    this.extras.traverse((o) => { if (o.userData.moodGlow) o.visible = m !== 'bright'; });
    this.invalidate(3);
  }
  setView(v) {
    if (this.walk.on) this.exitWalk();
    this.view = v === 'walk' ? 'orbit' : v;
    this.controls.enabled = this.view === 'orbit';
    this.topControls.enabled = this.view === 'top';
    this.extras.traverse((o) => { if (o.userData.label) { o.scale.setScalar(this.view === 'top' ? 2.4 : 1); o.children.forEach((c) => (c.material.depthTest = this.view !== 'top')); } });
    if (v === 'top') { this.fitTop(); const b = this.room.bounds; this.ortho.position.set((b.x0 + b.x1) / 2, 50, 0); this.topControls.target.set((b.x0 + b.x1) / 2, 0, 0); this.ortho.zoom = 1; this.ortho.updateProjectionMatrix(); this.topControls.update(); }
    if (v === 'walk') this.enterWalk();
    this.invalidate(3);
  }
  frame(name) {
    const b = this.room.bounds, cx = (b.x0 + b.x1) / 2, span = b.x1 - b.x0;
    const tall = this.camera.aspect < 0.9;
    const shots = {
      entrance: [[cx - span * 0.08, 3.2, Z0 + 1.2], [cx, 1.0, 2]],
      overview: tall ? [[b.x0 - Math.max(5, span * 0.17), Math.max(12, span * 0.5), 5], [cx - span * 0.1, 0, 0.3]] : [[cx - span * 0.35, Math.max(9, span * 0.33), -Z0 + span * 0.32], [cx, 0.5, -1]],
      kosha: [[cx, 2.2, Z0 + 4], [cx, 1.4, -Z0 - 3]],
      corner: [[b.x0 + 1.5, 4.2, -Z0 - 1.5], [cx + span * 0.1, 1, -2]],
    }[name] || null;
    if (!shots) return;
    this.setView('orbit');
    this.tween(new THREE.Vector3(...shots[0]), new THREE.Vector3(...shots[1]));
  }
  tween(pos, target, ms = 900) {
    const p0 = this.camera.position.clone(), t0 = this.controls.target.clone(), start = performance.now();
    this.anim = (now) => {
      const t = Math.min(1, (now - start) / ms), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      this.camera.position.lerpVectors(p0, pos, e); this.controls.target.lerpVectors(t0, target, e); this.controls.update();
      if (t >= 1) this.anim = null;
      this.invalidate();
    };
  }

  // ---------------- walk mode: drag to look, WASD / arrows or the on-screen pad to move
  enterWalk() {
    const w = this.walk; w.on = true;
    this.controls.enabled = false;
    const b = this.room.bounds;
    const pos = this.camera.position.clone();
    if (pos.y > 3 || pos.x < b.x0 || pos.x > b.x1 || Math.abs(pos.z) > D / 2) pos.set((b.x0 + b.x1) / 2, 0, Z0 + 1.5);
    this.camera.position.set(pos.x, w.eye + w.floor, pos.z);
    const dir = this.controls.target.clone().sub(this.camera.position); dir.y = 0;
    w.yaw = dir.lengthSq() > 0.01 ? Math.atan2(-dir.x, -dir.z) : Math.PI; w.pitch = -0.04;
    if (pos.z < Z0 + 2) w.yaw = Math.PI;
    this.applyWalk();
  }
  exitWalk() {
    const w = this.walk; w.on = false;
    const f = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(w.pitch, w.yaw, 0, 'YXZ'));
    this.controls.target.copy(this.camera.position).addScaledVector(f, 4); this.controls.target.y = 1;
    this.controls.enabled = true; this.controls.update();
  }
  applyWalk() { const w = this.walk; this.camera.rotation.set(w.pitch, w.yaw, 0, 'YXZ'); this.invalidate(); }
  walkLook(dx, dy) { const w = this.walk; w.yaw -= dx * 0.004; w.pitch = Math.max(-1.2, Math.min(1.2, w.pitch - dy * 0.004)); this.applyWalk(); }
  stepWalk(dt) {
    const w = this.walk, k = w.keys; if (!w.on) return;
    let f = 0, s = 0;
    if (k.has('w') || k.has('arrowup') || k.has('pad-f')) f += 1;
    if (k.has('s') || k.has('arrowdown') || k.has('pad-b')) f -= 1;
    if (k.has('a') || k.has('arrowleft') || k.has('pad-l')) s -= 1;
    if (k.has('d') || k.has('arrowright') || k.has('pad-r')) s += 1;
    if (!f && !s) return;
    const sp = (k.has('shift') ? 4 : 1.8) * dt;
    const fw = new THREE.Vector3(-Math.sin(w.yaw), 0, -Math.cos(w.yaw)), rt = new THREE.Vector3(-fw.z, 0, fw.x);
    const p = this.camera.position.addScaledVector(fw, f * sp).addScaledVector(rt, s * sp);
    const b = this.room.bounds;
    p.x = Math.max(b.x0 + 0.4, Math.min(b.x1 - 0.4, p.x)); p.z = Math.max(Z0 + 0.4, Math.min(-Z0 - 0.4, p.z));
    const floor = this.floorAt ? this.floorAt(p.x, p.z) : 0;
    w.floor += (floor - w.floor) * Math.min(1, dt * 8);
    p.y = w.eye + w.floor;
    this.invalidate();
  }

  loop() {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.anim) this.anim(performance.now());
    if (this.walk.on) this.stepWalk(dt);
    if (this.view === 'orbit' && !this.walk.on) { if (this.controls.update()) this.invalidate(); }
    if (this.onFrame) this.onFrame(dt);
    const now = performance.now(), gap = now - (this.lastAt || 0);
    if (this.needs > 0) {
      this.needs--; this.watch(gap); this.lastAt = now;
      this.renderFrame();
    } else if (this.acc < this.accMax) {
      if (this.phone && this.acc === 4 && gap > 130 && gap < 2000 && this.stillScale > 0.7) { this.stillScale = 0.7; this.acc = 0; }
      if (this.acc > 4 && this.acc < 14 && gap > 160 && !this.fixedAcc) this.accMax = Math.min(this.accMax, 16); // slow machine: settle for fewer passes
      this.lastAt = now; this.stillFrame();
    } else this.lastAt = 0;
  }
  // Keep movement smooth: if frames take too long, draw less while moving; go back up when there is time again.
  // Drawing less only stays if it really helped. A phone in Low Power Mode shows 30 pictures a second whatever we do.
  watch(gap) {
    const now = performance.now();
    if (this.quality !== 'auto' || gap > 500 || this.inst.pending) { this.times = []; return; }
    this.times.push(gap); if (this.times.length < 20) return;
    const t = this.times.sort((a, b) => a - b)[10], T = this.trial; this.times = []; this.trial = null;
    if (T && T.to > T.from && t > T.t * 0.88) { this.tier = T.from; this.holdDown = now + 30000; return; }
    if (T && T.to < T.from && t > 40) { this.tier = T.from; this.holdUp = now + 45000; return; }
    if (t > 40 && this.tier < 3 && now > this.holdDown) { this.trial = { from: this.tier, to: ++this.tier, t }; this.holdUp = now + 8000; }
    else if (t < 36 && this.tier > this.best && now > this.holdUp) this.trial = { from: this.tier, to: --this.tier, t };
  }
  frustum(cam, proj) {
    const m = proj || new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), f = (this._f ||= new THREE.Frustum()).setFromProjectionMatrix(m), P = (this._p ||= new Float32Array(24));
    f.planes.forEach((q, i) => { P[i * 4] = q.normal.x; P[i * 4 + 1] = q.normal.y; P[i * 4 + 2] = q.normal.z; P[i * 4 + 3] = q.constant; });
    return P;
  }
  drawShadows() {
    const sh = this.key.shadow, r = this.renderer; if (!r.shadowMap.enabled) return;
    this.inst.fill({ px: sh.mapSize.x / 44, min: 4, shadow: true });
    r.shadowMap.needsUpdate = true; r.setRenderTarget(this.probeRt);
    const cs = this.spot.castShadow; this.spot.castShadow = this.spot.intensity > 0;
    r.render(this.scene, this.probe); this.spot.castShadow = cs; r.shadowMap.needsUpdate = false;
    this.shadowDirty = false;
  }
  drawGlow() {
    this.glowDirty = false; const src = [];
    this.inst.emitters(src); if (this.glowSources) src.push(...this.glowSources());
    glowMap(src, X0, Z0, W, D);
  }
  mirrorPlane() { // the largest polished floor in the design
    if (this._mp === undefined || this._mpDirty) { this._mp = this.shinyFloor ? this.shinyFloor() : null; this._mpDirty = false; }
    return this._mp;
  }
  prepare(cam) {
    this.room.updateCutaway(this.activeCamera.position, this.walk.on, this.view === 'top');
    if (this.afterCutaway) this.afterCutaway();
    this.inst.overhead(this.view === 'top' || (!this.walk.on && this.activeCamera.position.y > (this.room.H || 6) + 0.3));
    if (this.inst.dirty) { this.shadowDirty = this.glowDirty = true; this.inst.dirty = false; this._mpDirty = true; }
    cam.updateMatrixWorld(); this.renderer.info.reset();
  }
  draw(cam, w, h, T, opt) {
    const eye = this.view === 'top' ? null : cam.position, px = this.view === 'top' ? (h * cam.zoom) / (cam.top - cam.bottom) : (h / 2) * cam.projectionMatrix.elements[5];
    const plane = T.mirror && this.view !== 'top' ? this.mirrorPlane() : null; let on = false;
    if (plane && cam.position.y > plane.y + 0.05) {
      const f = this._mf ||= new THREE.Frustum(); f.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      if (f.intersectsBox(plane.box)) {
        const m = this.mirror.prepare(cam, plane.y);
        this.inst.fill({ planes: this.frustum(null, this.mirror.wide), eye: m.position, px: px * 0.32 / T.k, min: 1.5 });
        const vis = [this.overlay.visible]; this.overlay.visible = false; const lab = this.labels ? this.labels() : []; lab.forEach((o) => (o.visible = false));
        const ceil = this.room.ceiling?.visible; if (this.room.ceiling) this.room.ceiling.visible = true;
        this.mirror.render(this.renderer, this.scene, w, h, plane.y); on = true;
        if (this.room.ceiling) this.room.ceiling.visible = ceil;
        this.overlay.visible = vis[0]; lab.forEach((o) => (o.visible = true));
      }
    }
    if (!on) this.mirror.off();
    this.inst.fill({ planes: this.frustum(cam), eye, px: px / T.k, min: 1.6 / T.k, near: !!T.near });
    this.pipe.frame(this.scene, cam, { w, h, samples: T.samples, ao: T.ao && this.view !== 'top', bloom: this.view !== 'top', ...opt });
  }
  size() { return this.renderer.getDrawingBufferSize(new THREE.Vector2()); }
  renderFrame() {
    const cam = this.activeCamera, T = this.tiers[this.tier], s = this.size();
    this.applyInset(); this.prepare(cam);
    if (this.jittered) { this.key.position.copy(this.keyBase); this.spot.position.copy(this.spotBase); this.jittered = false; this.shadowDirty = true; }
    // while people walk or a table is dragged, shadows follow every second frame and lamp glow every eighth
    const f = ++this.frames;
    if (this.shadowDirty && !(f - this.shadowAt < 2)) { this.drawShadows(); this.shadowAt = f; }
    if (this.glowDirty && !(f - this.glowAt < 8)) { this.drawGlow(); this.glowAt = f; }
    LIT.uSeed.value = 0;
    this.draw(cam, Math.round(s.x * T.scale), Math.round(s.y * T.scale), T, { n: 1 });
    if (this.inst.pending) this.needs = Math.max(this.needs, 1);
  }
  // One of the many frames averaged into the still picture: the camera shifts within a pixel, the lamps within their size.
  stillFrame(w, h, show = true) {
    const cam = this.activeCamera, i = ++this.acc, hal = (b, k) => { let f = 1, r = 0; for (; k > 0; k = Math.floor(k / b)) { f /= b; r += f * (k % b); } return r; }, s = this.size(), pr = s.x / (this.el.clientWidth || 1);
    w ||= Math.round(s.x * this.stillScale); h ||= Math.round(s.y * this.stillScale);
    this.applyInset((hal(2, i) - 0.5) / pr, (hal(3, i) - 0.5) / pr); this.prepare(cam);
    const a = i * 2.39996, q = Math.sqrt(hal(5, i));
    this.key.position.copy(this.keyBase).add(new THREE.Vector3(Math.cos(a) * q * 3.8, 0, Math.sin(a) * q * 3.8)); this.spot.position.copy(this.spotBase).add(new THREE.Vector3(Math.cos(a) * q * 0.22, 0, Math.sin(a) * q * 0.22)); this.jittered = true;
    if (this.quality !== 'low') this.drawShadows(); else if (this.shadowDirty) this.drawShadows();
    if (this.glowDirty) this.drawGlow();
    LIT.uSeed.value = i;
    const low = this.quality === 'low';
    // the first few passes are kept back, so the picture never flickers when it comes to rest
    this.draw(cam, w, h, { samples: low ? 0 : this.phone ? 2 : 4, ao: !low, mirror: !low, k: 1, near: !low }, { n: i, seed: i, show: show && (i > 5 || i === this.accMax) });
    this.applyInset();
  }
  // High-resolution still image of the current view.
  photo(scale = 2, passes = 24) {
    if (this.phone) scale = Math.max(scale, this.careful ? 2 : 3);
    const r = this.renderer, size = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio();
    this.overlay.visible = false;
    const inset = this.inset; this.inset = { b: 0, r: 0 }; this.applyInset();
    const w = Math.round(size.x * scale), h = Math.round(size.y * scale);
    r.setPixelRatio(1); r.setSize(w, h, false); this.pipe.dispose();
    this.acc = 0; for (let i = 0; i < passes; i++) this.stillFrame(w, h, false);
    this.pipe.present(this.view !== 'top');
    const url = r.domElement.toDataURL('image/jpeg', 0.93);
    this.pipe.dispose(); r.setPixelRatio(pr); this.overlay.visible = true;
    this.inset = inset;
    this.resize();
    return url;
  }
  pick(ndc) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.activeCamera);
    return this.inst.pick(ray);
  }
  floorPoint(ndc, y = 0) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.activeCamera);
    const p = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null;
  }
}
export { W, D, X0, Z0 };
