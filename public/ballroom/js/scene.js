// Rendering: camera views, lighting moods, post-processing, and instanced drawing of every placed piece.
import * as THREE from 'three';
import { store } from './store.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { proto } from './models.js';
import { mat } from './materials.js';
import { Ballroom, W, D, X0, Z0 } from './room.js';

const NO_SHADOW = new Set(['dchiffon', 'cchiffon', 'csatin', 'cled', 'planmark', 'planfill', 'glass', 'tintglass', 'acrylic', 'crystal', 'flame', 'led', 'flower', 'leaf', 'screen', 'ceramic', 'pearl']);

// ---------------------------------------------------------------- instancing
class Instancer {
  constructor(root) { this.root = root; this.pools = new Map(); this.dirty = new Set(); }
  pool(key, i, part) {
    const k = key + '#' + i;
    let p = this.pools.get(k);
    if (!p) {
      const m = mat(part.mat);
      p = { key: k, over: key.includes('"model":"ceildrape"') ? (part.mat.startsWith('plan') ? 'mark' : 'over') : null, cap: 0, count: 0, owners: [], color: new THREE.Color(part.color || '#ffffff'), geom: part.geom, material: m, mesh: null, cast: !NO_SHADOW.has(part.mat) && !part.mat.startsWith('cdrape') && !m.transparent && part.geom.boundingSphere.radius > 0.05 };
      this.grow(p, 8);
      this.pools.set(k, p);
    }
    return p;
  }
  grow(p, cap) {
    const mesh = new THREE.InstancedMesh(p.geom, p.material, cap);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    if (p.mesh) {
      mesh.instanceMatrix.array.set(p.mesh.instanceMatrix.array.subarray(0, p.count * 16));
      mesh.instanceColor.array.set(p.mesh.instanceColor.array.subarray(0, p.count * 3));
      this.root.remove(p.mesh); p.mesh.dispose();
    }
    mesh.count = p.count; mesh.frustumCulled = false; mesh.castShadow = p.cast; mesh.receiveShadow = true;
    mesh.userData.pool = p; if (p.over) mesh.visible = p.over === 'over';
    p.mesh = mesh; p.cap = cap;
    this.root.add(mesh);
  }
  add(key, owner, local) {
    const parts = proto(key);
    return parts.map((part, i) => {
      const p = this.pool(key, i, part);
      if (p.count >= p.cap) this.grow(p, p.cap * 2);
      const slot = { p, i: p.count++, owner, local };
      p.owners[slot.i] = slot;
      p.mesh.count = p.count;
      p.mesh.setColorAt(slot.i, p.color);
      p.mesh.instanceColor.needsUpdate = true;
      return slot;
    });
  }
  set(slot, world) { slot.p.mesh.setMatrixAt(slot.i, world); this.dirty.add(slot.p); }
  remove(slot) {
    const p = slot.p, last = p.count - 1;
    if (slot.i !== last) {
      const moved = p.owners[last];
      const m = new THREE.Matrix4(); p.mesh.getMatrixAt(last, m); p.mesh.setMatrixAt(slot.i, m);
      const c = new THREE.Color(); p.mesh.getColorAt(last, c); p.mesh.setColorAt(slot.i, c);
      moved.i = slot.i; p.owners[slot.i] = moved;
    }
    p.owners.length = last; p.count = last; p.mesh.count = last;
    this.dirty.add(p);
  }
  flush() {
    for (const p of this.dirty) { p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; p.mesh.boundingSphere = null; }
    this.dirty.clear();
  }
  meshes() { return [...this.pools.values()].map((p) => p.mesh).filter((m) => m.count > 0 && m.visible); }
  // Ceiling draping would hide the room from above: swap it for its floor outline in the plan and the dollhouse view.
  overhead(above) { for (const p of this.pools.values()) if (p.over) p.mesh.visible = (p.over === 'mark') === above; }
  stats() { let n = 0, draws = 0; for (const p of this.pools.values()) if (p.count) { n += p.count; draws++; } return { instances: n, draws }; }
}

// ---------------------------------------------------------------- viewer
export class Viewer {
  constructor(el) {
    this.el = el;
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(r.domElement);
    this.renderer = r;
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
    this.inst = new Instancer(this.furniture);

    // lights
    this.hemi = new THREE.HemisphereLight('#fff1de', '#3b2f28', 0.55);
    this.key = new THREE.DirectionalLight('#fff3e2', 1.4);
    this.key.position.set(-6, 30, 8); this.key.target.position.set(0, 0, 0);
    const s = this.key.shadow; s.mapSize.set(4096, 4096); s.camera.left = -22; s.camera.right = 22; s.camera.top = 13; s.camera.bottom = -13; s.camera.near = 5; s.camera.far = 60; s.bias = -0.0004; s.normalBias = 0.02; s.radius = 3;
    this.key.castShadow = true;
    this.spot = new THREE.SpotLight('#fff4e0', 0, 0, 0.32, 0.6, 1.4); this.spot.position.set(0, 5.6, 0); this.spot.castShadow = true; this.spot.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.hemi, this.key, this.key.target, this.spot, this.spot.target);

    // phones start on the lighter picture quality; it can be changed in Settings
    const phone = (navigator.maxTouchPoints || 0) > 0 && matchMedia('(max-width: 900px), (max-height: 520px)').matches;
    this.quality = store.get('ballroom-quality') || (phone ? 'medium' : 'high');
    r.setPixelRatio(this.pixelRatioFor(this.quality));
    this.inset = { b: 0, r: 0 };
    this.setupComposer();
    this.clock = new THREE.Clock();
    this.walk = { on: false, yaw: 0, pitch: 0, keys: new Set(), eye: 1.62, floor: 0 };
    this.needs = 3;
    this.onFrame = null;
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }
  setupComposer() {
    const r = this.renderer, size = r.getSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { samples: this.quality === 'low' ? 0 : 4, type: THREE.HalfFloatType });
    this.composer = new EffectComposer(r, rt);
    this.renderPass = new RenderPass(this.scene, this.activeCamera);
    this.composer.addPass(this.renderPass);
    if (this.quality === 'high') {
      this.gtao = new GTAOPass(this.scene, this.activeCamera, size.x, size.y); this.gtao.enabled = this.view !== 'top';
      this.gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 12 });
      this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      this.gtao.blendIntensity = 0.85;
      // keep glows, sprites and outlines out of the occlusion pass
      this.gtao._overrideVisibility = function () {
        const cache = this._visibilityCache;
        this.scene.traverse((o) => {
          const m = o.material, soft = m && !Array.isArray(m) && m.transparent && !m.depthWrite;
          if ((o.isPoints || o.isLine || o.isLine2 || o.isSprite || soft) && o.visible) { o.visible = false; cache.push(o); }
        });
      };
      this.composer.addPass(this.gtao);
    } else this.gtao = null;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.32, 0.55, 0.92);
    if (this.quality !== 'low') this.composer.addPass(this.bloom);
    this.bloom.enabled = this.view !== 'top';
    this.composer.addPass(new OutputPass());
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.key.shadow.mapSize.set(this.quality === 'high' ? 4096 : 2048, this.quality === 'high' ? 4096 : 2048);
    if (this.key.shadow.map) { this.key.shadow.map.dispose(); this.key.shadow.map = null; }
  }
  pixelRatioFor(q) { return q === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : 1.5); }
  setQuality(q) {
    this.quality = q; store.set('ballroom-quality', q);
    this.renderer.setPixelRatio(this.pixelRatioFor(q));
    this.setupComposer(); this.resize(); this.invalidate();
  }
  get activeCamera() { return this.view === 'top' ? this.ortho : this.camera; }
  resize() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%'; this.renderer.domElement.style.height = '100%';
    this.composer.setSize(w, h);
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
  applyInset() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, { b, r } = this.inset;
    for (const cam of [this.camera, this.ortho]) { if (b || r) cam.setViewOffset(w, h, r / 2, b / 2, w, h); else if (cam.view) cam.clearViewOffset(); }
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
  invalidate(n = 2) { this.needs = Math.max(this.needs, n); }

  buildRoom(cfg) {
    this.room.build(cfg);
    this.refreshEnvironment();
    this.invalidate(4);
  }
  refreshEnvironment() {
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
    pm.dispose();
  }
  setMood(m, focus) {
    this.mood = m;
    this.room.setMood(m);
    const L = { bright: [0.3, 0.7, 0.82, 0.42], reception: [0.12, 0.25, 0.95, 0.16], dance: [0.03, 0.05, 1.0, 0.05] }[m] || [0.3, 0.7, 0.82, 0.42];
    this.hemi.intensity = L[0]; this.key.intensity = L[1]; this.renderer.toneMappingExposure = L[2];
    this.spot.intensity = m === 'dance' ? 140 : m === 'reception' ? 45 : 0;
    if (focus) { this.spot.position.set(focus.x + (focus.fx || 0), Math.min(5.6, (this.room.H || 6) - 0.4), focus.z + (focus.fz ?? 2)); this.spot.target.position.set(focus.x, 0, focus.z); this.spot.angle = Math.min(0.6, Math.atan((focus.r || 4) / 5.6)); }
    this.scene.environmentIntensity = L[3];
    this.extras.traverse((o) => { if (o.userData.moodGlow) o.visible = m !== 'bright'; });
    this.invalidate(3);
  }
  setView(v) {
    if (this.walk.on) this.exitWalk();
    this.view = v === 'walk' ? 'orbit' : v;
    this.controls.enabled = this.view === 'orbit';
    this.topControls.enabled = this.view === 'top';
    this.renderPass.camera = this.activeCamera;
    if (this.gtao) { this.gtao.camera = this.activeCamera; this.gtao.enabled = this.view !== 'top'; }
    this.bloom.enabled = this.view !== 'top';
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
    if (this.needs <= 0) return;
    this.needs--;
    this.room.updateCutaway(this.activeCamera.position, this.walk.on, this.view === 'top');
    if (this.afterCutaway) this.afterCutaway();
    this.inst.overhead(this.view === 'top' || (!this.walk.on && this.activeCamera.position.y > (this.room.H || 6) + 0.3));
    this.inst.flush();
    this.composer.render();
  }
  // High-resolution still image of the current view.
  photo(scale = 2) {
    const r = this.renderer, size = r.getSize(new THREE.Vector2()), pr = r.getPixelRatio();
    this.overlay.visible = false;
    const inset = this.inset; this.inset = { b: 0, r: 0 }; this.applyInset();
    r.setPixelRatio(1);
    const w = Math.round(size.x * pr * scale / Math.max(1, pr)), h = Math.round(size.y * pr * scale / Math.max(1, pr));
    r.setSize(w, h, false); this.composer.setSize(w, h);
    this.inst.flush();
    this.composer.render();
    const url = r.domElement.toDataURL('image/jpeg', 0.92);
    r.setPixelRatio(pr); this.overlay.visible = true;
    this.inset = inset;
    this.resize();
    return url;
  }
  pick(ndc) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.activeCamera);
    const hits = ray.intersectObjects(this.inst.meshes(), false);
    for (const h of hits) {
      const pool = h.object.userData.pool;
      if (pool && h.instanceId != null && pool.owners[h.instanceId]) return { owner: pool.owners[h.instanceId].owner, point: h.point };
    }
    return null;
  }
  floorPoint(ndc, y = 0) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.activeCamera);
    const p = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null;
  }
}
export { W, D, X0, Z0 };
