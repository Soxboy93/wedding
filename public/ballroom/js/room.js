// The Grand Ballroom, level B, Grand Hyatt Amman — built from the hotel's CAD layout (28.09.2022):
// 39.82 m x 22.35 m inside, split by two movable partitions into Iris (west), Jasmine and Orchid (east).
// Foyer doors on the north wall, terrace doors and glazing on the west, an optional stage on the south wall (the hotel has none built in).
// The ceiling height is not on the drawings; it defaults to 6 m and can be changed in Settings.
// Finishes follow the hotel's venue photos: blue wave carpet, dove-grey panelled walls, a white tray ceiling
// with cove lighting and one modern crystal fixture on a mirror plate in each section.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, block, cyl, Parts } from './geo.js';
import { mat } from './materials.js';
import { carpetTextures, wallFabric, glowTexture, textTexture } from './textures.js';

export const W = 39.824, D = 22.354;
export const X0 = -W / 2, Z0 = -D / 2;
export const SECTION_W = [13.244, 13.207, 13.373];
export const PART_X = [X0 + 13.244, X0 + 13.244 + 13.207];
export const SECTIONS = {
  all: { name: 'Grand Ballroom (all three)', x0: X0, x1: -X0 },
  iris: { name: 'Iris Room', x0: X0, x1: PART_X[0] },
  jasmine: { name: 'Jasmine Room', x0: PART_X[0], x1: PART_X[1] },
  orchid: { name: 'Orchid Room', x0: PART_X[1], x1: -X0 },
  irisjasmine: { name: 'Iris + Jasmine', x0: X0, x1: PART_X[1] },
  jasmineorchid: { name: 'Jasmine + Orchid', x0: PART_X[0], x1: -X0 },
};
// Openings measured off the CAD drawing (metres along each wall).
const NORTH_DOORS = [4.37, 8.7, 17.69, 22.0, 31.0, 35.2];
const NORTH_SINGLE = [15.0, 28.0];
const WEST_DOORS = [6.4, 11.1, 15.9];
const WEST_GLAZING = [[0.9, 4.2], [18.2, 21.5]];
const EAST_DOORS = [11.2];
const SOUTH_SINGLE = [12.0, 14.2, 27.3];
const SOUTH_SERVICE = 32.1;
// Every door as a spot on the floor plan: where it is, which way it opens into the room, how wide.
export const DOORS = [
  ...NORTH_DOORS.map((a) => ({ x: X0 + a, z: Z0, nx: 0, nz: 1, w: 1.8 })), ...NORTH_SINGLE.map((a) => ({ x: X0 + a, z: Z0, nx: 0, nz: 1, w: 0.95 })),
  ...WEST_DOORS.map((a) => ({ x: X0, z: Z0 + a, nx: 1, nz: 0, w: 1.8 })), ...EAST_DOORS.map((a) => ({ x: -X0, z: Z0 + a, nx: -1, nz: 0, w: 1.8 })),
  ...SOUTH_SINGLE.map((a) => ({ x: X0 + a, z: -Z0, nx: 0, nz: -1, w: 0.95 })), { x: X0 + SOUTH_SERVICE, z: -Z0, nx: 0, nz: -1, w: 2.4 },
];
export const STAGE = { x0: 14.8 + X0, x1: 25.2 + X0, out: 1.9, recess: 2.3, h: 0.6 };

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export class Ballroom {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group(); this.group.name = 'ballroom';
    scene.add(this.group);
    this.cfg = { section: 'all', ceiling: 6, carpet: 'hyatt', wall: '#bdbec0', stage: false, curtains: 'open' };
    this.lights = [];
  }
  build(cfg = {}) {
    Object.assign(this.cfg, cfg);
    this.group.clear();
    for (const l of this.lights) l.dispose?.();
    this.lights = [];
    const H = this.cfg.ceiling;
    this.H = H;
    this.buildFloor();
    this.buildWalls(H);
    this.buildCeiling(H);
    this.buildChandeliers(H);
    this.buildStage();
    this.buildPartitions(H);
    this.updateCurtains();
    this.group.traverse((o) => { if (o.isMesh && !o.userData.noShadow) { o.receiveShadow = true; } });
  }
  setConfig(cfg) {
    const rebuild = ['ceiling', 'carpet', 'wall', 'stage'].some((k) => k in cfg && cfg[k] !== this.cfg[k]);
    Object.assign(this.cfg, cfg);
    if (rebuild) this.build();
    else { this.buildPartitions(this.H); if (this.stage) this.stage.visible = this.cfg.stage; this.updateCurtains(); }
  }
  get bounds() { const s = SECTIONS[this.cfg.section] || SECTIONS.all; return { x0: s.x0, x1: s.x1, z0: Z0, z1: -Z0 }; }

  buildFloor() {
    const { map, normalMap, tile } = carpetTextures(this.cfg.carpet);
    const m = new THREE.MeshStandardMaterial({ map: map.clone(), normalMap: normalMap.clone(), roughness: 0.96, normalScale: new THREE.Vector2(0.6, 0.6) });
    const [tx, tz] = Array.isArray(tile) ? tile : [tile, tile];
    m.map.repeat.set(W / tx, D / tz); m.map.anisotropy = 16; m.normalMap.repeat.set(W / 0.6, D / 0.6); m.map.needsUpdate = m.normalMap.needsUpdate = true;
    this.carpetMat = m;
    const g = new THREE.PlaneGeometry(W, D); g.rotateX(-PI2);
    const floor = new THREE.Mesh(g, m); floor.name = 'floor'; floor.userData.floor = true;
    this.group.add(floor);
    this.floor = floor;
  }

  wallMaterials() {
    const fab = wallFabric(this.cfg.wall).clone(); fab.repeat.set(3, 1); fab.needsUpdate = true;
    // mouldings and doors are painted a lighter shade of the wall colour, as in the real room
    const wall = new THREE.Color(this.cfg.wall), white = new THREE.Color('#ffffff');
    return {
      fabric: new THREE.MeshStandardMaterial({ map: fab, roughness: 0.88, color: '#fff' }),
      trim: new THREE.MeshPhysicalMaterial({ color: wall.clone().lerp(white, 0.62), roughness: 0.5, clearcoat: 0.2 }),
      wood: new THREE.MeshStandardMaterial({ color: wall.clone().lerp(white, 0.42), roughness: 0.5 }),
      brass: mat('silver'),
      dark: new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.7 }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#cfe0ea', roughness: 0.05, transparent: true, opacity: 0.25, metalness: 0 }),
      outside: new THREE.MeshBasicMaterial({ map: this.outsideTexture(), toneMapped: false }),
      sheer: new THREE.MeshPhysicalMaterial({ color: '#f5f1e8', roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide, sheen: 0.5 }),
      drape: new THREE.MeshPhysicalMaterial({ color: '#b39a75', roughness: 0.85, sheen: 1, sheenColor: '#fff', side: THREE.DoubleSide }),
      exit: new THREE.MeshBasicMaterial({ map: textTexture('EXIT', { w: 256, h: 96, color: '#ffffff', bg: '#118a4e', font: '700 64px Inter, Arial, sans-serif' }), toneMapped: false }),
    };
  }
  outsideTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#9fc3e4'); g.addColorStop(0.55, '#e6eef2'); g.addColorStop(0.6, '#8b9d76'); g.addColorStop(1, '#6d7f59');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(70,95,60,${0.4 + Math.random() * 0.4})`; x.beginPath(); x.arc(Math.random() * 256, 140 + Math.random() * 40, 8 + Math.random() * 22, 0, Math.PI * 2); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  // One wall: runs along local +x from 0 to len, room side faces local +z.
  buildWall(len, H, openings, place) {
    const M = this.M;
    const g = new THREE.Group();
    const cuts = openings.filter((o) => o.type === 'cut').sort((a, b) => a.a - b.a);
    // fabric field, split around cut-outs
    let x = 0;
    const piece = (a, b, y0, y1) => { if (b - a < 0.01 || y1 - y0 < 0.01) return; const m = new THREE.Mesh(T(new THREE.PlaneGeometry(b - a, y1 - y0), (a + b) / 2, (y0 + y1) / 2, 0), M.fabric); g.add(m); };
    for (const c of cuts) { piece(x, c.a, 0, H); piece(c.a, c.b, c.h, H); x = c.b; }
    piece(x, len, 0, H);
    // wainscot, dado, skirting, crown
    const run = (y, hh, dd, material) => { let s = 0; for (const c of [...cuts, { a: len, b: len }]) { if (c.a - s > 0.02) g.add(new THREE.Mesh(block(c.a - s, hh, dd, (s + c.a) / 2, y, dd / 2), material)); s = c.b; } };
    run(0, 1.05, 0.03, M.trim); run(1.03, 0.06, 0.06, M.trim); run(0, 0.16, 0.05, M.trim);
    g.add(new THREE.Mesh(block(len, 0.22, 0.14, len / 2, H - 0.22, 0.07, 0.02), M.trim));
    g.add(new THREE.Mesh(block(len, 0.06, 0.2, len / 2, H - 0.3, 0.1), M.trim));
    // pilasters, kept clear of openings
    const busy = openings.map((o) => [o.a - 0.35, o.b + 0.35]);
    const n = Math.max(2, Math.round(len / 3.4));
    // a framed panel in every clear bay between pilasters
    const strip = (w, h, x, y) => g.add(new THREE.Mesh(block(w, h, 0.025, x, y, 0.0125), M.trim));
    for (let i = 0; i < n; i++) {
      const a = Math.min(len - 0.25, Math.max(0.25, (len * i) / n)) + 0.42, b = Math.min(len - 0.25, Math.max(0.25, (len * (i + 1)) / n)) - 0.42;
      if (b - a < 0.9 || openings.some((o) => a < o.b + 0.3 && b > o.a - 0.3)) continue;
      const y0 = 1.32, y1 = H - 0.72;
      strip(b - a, 0.05, (a + b) / 2, y0); strip(b - a, 0.05, (a + b) / 2, y1 - 0.05); strip(0.05, y1 - y0, a + 0.025, y0); strip(0.05, y1 - y0, b - 0.025, y0);
      if (b - a > 1.5) { const m = 0.22; strip(b - a - 2 * m, 0.03, (a + b) / 2, y0 + m); strip(b - a - 2 * m, 0.03, (a + b) / 2, y1 - m - 0.03); strip(0.03, y1 - y0 - 2 * m, a + m + 0.015, y0 + m); strip(0.03, y1 - y0 - 2 * m, b - m - 0.015, y0 + m); }
    }
    for (let i = 0; i <= n; i++) {
      const px = Math.min(len - 0.25, Math.max(0.25, (len * i) / n));
      if (busy.some(([a, b]) => px > a && px < b)) continue;
      g.add(new THREE.Mesh(block(0.46, H - 0.3, 0.12, px, 0, 0.06, 0.01), M.trim));
      g.add(new THREE.Mesh(block(0.58, 0.25, 0.18, px, 0, 0.09, 0.01), M.trim));
      g.add(new THREE.Mesh(block(0.6, 0.18, 0.18, px, H - 0.5, 0.09, 0.01), M.trim));
      // a wall sconce on every other pilaster
      if (i % 2 === 1) this.sconce(g, px, 2.7);
    }
    for (const o of openings) {
      const c = (o.a + o.b) / 2, w = o.b - o.a;
      if (o.type === 'door' || o.type === 'single') {
        const h = 2.75;
        g.add(new THREE.Mesh(block(w + 0.36, 0.22, 0.1, c, h, 0.05, 0.01), M.trim));
        for (const s of [-1, 1]) g.add(new THREE.Mesh(block(0.14, h, 0.1, c + s * (w / 2 + 0.07), 0, 0.05), M.trim));
        const leaves = o.type === 'door' ? 2 : 1, lw = w / leaves;
        for (let i = 0; i < leaves; i++) {
          const lx = o.a + lw * (i + 0.5);
          g.add(new THREE.Mesh(block(lw - 0.02, h - 0.01, 0.05, lx, 0, 0.025), M.wood));
          for (const [py, ph] of [[0.25, 1.0], [1.45, 1.05]]) g.add(new THREE.Mesh(block(lw - 0.26, ph, 0.02, lx, py, 0.055, 0.005), M.wood));
          const hx = leaves === 2 ? (i === 0 ? lx + lw / 2 - 0.12 : lx - lw / 2 + 0.12) : lx + lw / 2 - 0.12;
          g.add(new THREE.Mesh(T(cyl(0.015, 0.015, 0.7, 8), hx, 1.15, 0.12), M.brass));
        }
        if (o.exit) { const e = new THREE.Mesh(T(new THREE.PlaneGeometry(0.42, 0.16), c, h + 0.42, 0.02), M.exit); e.userData.noShadow = true; g.add(e); }
      } else if (o.type === 'window') {
        const y0 = 0.15, y1 = Math.min(H - 0.6, 4.2);
        const out = new THREE.Mesh(T(new THREE.PlaneGeometry(w, y1 - y0), c, (y0 + y1) / 2, -0.02), M.outside); out.userData.noShadow = true; out.userData.outside = true; g.add(out);
        g.add(new THREE.Mesh(T(new THREE.PlaneGeometry(w, y1 - y0), c, (y0 + y1) / 2, 0.0), M.glass));
        const nm = Math.round(w / 1.1);
        for (let i = 0; i <= nm; i++) g.add(new THREE.Mesh(block(0.06, y1 - y0, 0.08, o.a + (w * i) / nm, y0, 0.04), M.dark));
        g.add(new THREE.Mesh(block(w + 0.1, 0.08, 0.08, c, y0 - 0.04, 0.04), M.dark)); g.add(new THREE.Mesh(block(w + 0.1, 0.08, 0.08, c, y1, 0.04), M.dark));
        // curtains: sheers across, heavy drapes at the sides, a pelmet on top
        const sheer = this.curtain(w, y1 + 0.3, 0.06, Math.round(w / 0.12)); sheer.position.set(c, 0, 0.25); sheer.material = M.sheer; sheer.userData.sheer = true; g.add(sheer);
        for (const s of [-1, 1]) { const dr = this.curtain(1.1, y1 + 0.5, 0.09, 9); dr.material = M.drape; dr.position.set(c + s * (w / 2 + 0.2), 0, 0.33); g.add(dr); }
        g.add(new THREE.Mesh(block(w + 1.0, 0.4, 0.3, c, y1 + 0.3, 0.15, 0.02), M.trim));
      }
    }
    mergeStatic(g);
    place(g);
    g.updateMatrixWorld();
    g.userData.inward = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
    g.userData.mid = new THREE.Vector3(len / 2, 0, 0).applyMatrix4(g.matrix);
    this.walls.push(g);
    this.group.add(g);
    return g;
  }
  curtain(w, h, amp, folds) {
    const geo = new THREE.PlaneGeometry(w, h, folds * 4, 4);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin((x / w) * folds * Math.PI * 2) * amp); }
    geo.translate(0, h / 2, 0); geo.computeVertexNormals();
    return new THREE.Mesh(geo);
  }
  sconce(g, x, y) {
    // a frosted glass slab on a polished plate, as on the real pilasters
    g.add(new THREE.Mesh(block(0.2, 0.62, 0.03, x, y - 0.2, 0.135), mat('silver')));
    const shade = new THREE.Mesh(block(0.13, 0.5, 0.07, x, y - 0.14, 0.185, 0.015), new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#ffe6c2', emissiveIntensity: 1.7, roughness: 0.8 }));
    shade.userData.lamp = true;
    g.add(shade);
    const glow = new THREE.Mesh(T(new THREE.PlaneGeometry(1.5, 2.2), x, y + 0.1, 0.125), new THREE.MeshBasicMaterial({ map: glowTexture(0.8), color: '#ffdcae', transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    glow.userData.noShadow = true; glow.userData.sconceGlow = true;
    g.add(glow);
  }
  buildWalls(H) {
    this.M = this.wallMaterials();
    this.walls = [];
    const dbl = (a, w = 1.8, extra = {}) => ({ type: 'door', a: a - w / 2, b: a + w / 2, ...extra });
    const sgl = (a, w = 0.95) => ({ type: 'single', a: a - w / 2, b: a + w / 2 });
    // North (foyer) wall: from west (x=X0) to east. Local +x = world +x, room side = world +z.
    this.buildWall(W, H, [...NORTH_DOORS.map((a, i) => dbl(a, 1.8, { exit: i === 0 || i === 5 })), ...NORTH_SINGLE.map((a) => sgl(a))], (g) => { g.position.set(X0, 0, Z0); });
    // South wall: from east to west so the room side faces -z.
    const S = (a) => W - a;
    this.buildWall(W, H, [
      ...SOUTH_SINGLE.map((a) => sgl(S(a))), dbl(S(SOUTH_SERVICE), 2.4),
      ...(this.cfg.stage ? [{ type: 'cut', a: S(STAGE.x1 - X0), b: S(STAGE.x0 - X0), h: 4.2 }] : []), // no stage: the wall runs straight through
    ], (g) => { g.position.set(-X0, 0, -Z0); g.rotation.y = Math.PI; g.userData.south = true; });
    // West wall (terrace): from south to north, room side +x.
    const Wz = (a) => D - a;
    this.buildWall(D, H, [...WEST_DOORS.map((a, i) => dbl(Wz(a), 1.8, { exit: i === 1 })), ...WEST_GLAZING.map(([a, b]) => ({ type: 'window', a: Wz(b), b: Wz(a) }))], (g) => { g.position.set(X0, 0, -Z0); g.rotation.y = PI2; });
    // East wall: from north to south, room side -x.
    this.buildWall(D, H, EAST_DOORS.map((a) => dbl(a, 1.8, { exit: true })), (g) => { g.position.set(-X0, 0, Z0); g.rotation.y = -PI2; });
  }
  updateCurtains() {
    this.group.traverse((o) => { if (o.userData.sheer) o.scale.x = this.cfg.curtains === 'closed' ? 1 : 0.18; if (o.userData.sheer) o.position.x = o.position.x; });
  }

  buildCeiling(H) {
    const root = this.group;
    this.ceiling = new THREE.Group(); this.ceiling.name = 'ceiling';
    root.add(this.ceiling);
    this.group = this.ceiling; // everything below hangs from the ceiling group
    try { this.buildCeilingParts(H); } finally { this.group = root; }
  }
  // Dollhouse view: hide the walls between the camera and the room, and the ceiling when looking from above.
  updateCutaway(cam, inside = false, plan = false) {
    if (!this.walls) return;
    const H = this.H || 6;
    const above = !inside && cam.y > H + 0.3;
    if (this.ceiling) this.ceiling.visible = !above;
    if (this.chandelierGroup) this.chandelierGroup.visible = !plan;
    for (const w of this.walls) {
      const d = (cam.x - w.userData.mid.x) * w.userData.inward.x + (cam.z - w.userData.mid.z) * w.userData.inward.z;
      w.visible = inside || d > -0.05;
      if (w.userData.south && this.recess) this.recess.visible = w.visible;
    }
  }
  buildCeilingParts(H) {
    const ceilMat = new THREE.MeshStandardMaterial({ color: '#f2f1ee', roughness: 0.92 });
    const trayMat = new THREE.MeshStandardMaterial({ color: '#f7f6f3', roughness: 0.9 });
    this.coves = [];
    const coveMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffd7a1', emissiveIntensity: 2.2 });
    this.coveMat = coveMat;
    const glowMat = new THREE.MeshBasicMaterial({ map: this.coveGlowTexture(), color: '#ffcf96', transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    this.coveGlowMat = glowMat;
    const xs = [X0, PART_X[0], PART_X[1], -X0];
    const down = [];
    this.trays = [];
    for (let s = 0; s < 3; s++) {
      const a = xs[s], b = xs[s + 1], cx = (a + b) / 2, sw = b - a;
      const tw = sw - 3.2, td = D - 3.6, depth = 0.7;
      this.trays.push({ cx, tw, td });
      // flat ceiling around the tray
      const rect = (x0, x1, z0, z1) => { const m = new THREE.Mesh(T(new THREE.PlaneGeometry(x1 - x0, z1 - z0), (x0 + x1) / 2, H, (z0 + z1) / 2, PI2), ceilMat); m.userData.noShadow = true; this.group.add(m); };
      rect(a, b, Z0, -td / 2); rect(a, b, td / 2, -Z0); rect(a, cx - tw / 2, -td / 2, td / 2); rect(cx + tw / 2, b, -td / 2, td / 2);
      // tray: raised panel and its four sides
      const top = new THREE.Mesh(T(new THREE.PlaneGeometry(tw, td), cx, H + depth, 0, PI2), trayMat); top.userData.noShadow = true; this.group.add(top);
      for (const [px, pz, ry, len] of [[cx, -td / 2, 0, tw], [cx, td / 2, Math.PI, tw], [cx - tw / 2, 0, PI2, td], [cx + tw / 2, 0, -PI2, td]]) {
        const side = new THREE.Mesh(T(new THREE.PlaneGeometry(len, depth), 0, depth / 2, 0), trayMat);
        side.position.set(px, H, pz); side.rotation.y = ry; side.userData.noShadow = true; this.group.add(side);
        // cove LED strip and its glow washing the tray ceiling
        const strip = new THREE.Mesh(block(len, 0.03, 0.03, 0, 0.02, 0.2), coveMat); strip.position.set(px, H, pz); strip.rotation.y = ry; this.group.add(strip); this.coves.push(strip);
        const lip = new THREE.Mesh(block(len, 0.12, 0.3, 0, -0.12, 0.15), ceilMat); lip.position.set(px, H, pz); lip.rotation.y = ry; this.group.add(lip);
        const glow = new THREE.Mesh(T(new THREE.PlaneGeometry(len, 1.6), 0, H + depth - 0.01, 0.8, PI2), glowMat); glow.position.x = px; glow.position.z = pz; glow.rotation.y = ry; glow.userData.noShadow = true; this.group.add(glow);
      }
      // a stepped moulding around the tray opening
      for (const [px, pz, ry, len] of [[cx, -td / 2, 0, tw], [cx, td / 2, Math.PI, tw], [cx - tw / 2, 0, PI2, td], [cx + tw / 2, 0, -PI2, td]]) {
        const step = new THREE.Mesh(block(len + 0.5, 0.07, 0.25, 0, -0.07, -0.125), ceilMat); step.position.set(px, H, pz); step.rotation.y = ry; step.userData.noShadow = true; this.group.add(step);
      }
      // recessed downlights on the flat ceiling band
      for (let x = a + 1.2; x < b - 0.8; x += 2.4) for (const z of [Z0 + 0.9, -Z0 - 0.9]) down.push([x, z]);
      for (let z = -td / 2 + 1.5; z < td / 2 - 1; z += 2.8) for (const x of [a + 0.8, b - 0.8]) down.push([x, z]);
    }
    const dm = new THREE.InstancedMesh(T(cyl(0.09, 0.09, 0.02, 16), 0, 0, 0), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff1dc', emissiveIntensity: 3 }), down.length);
    down.forEach(([x, z], i) => dm.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, H - 0.005, z)));
    dm.userData.noShadow = true; this.downlights = dm; this.group.add(dm);
    mergeStatic(this.group);
  }
  coveGlowTexture() {
    const c = document.createElement('canvas'); c.width = 16; c.height = 128; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.3, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 16, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  buildChandeliers(H) {
    const root = this.group;
    this.chandelierGroup = new THREE.Group(); root.add(this.chandelierGroup); this.lightRoot = root;
    this.group = this.chandelierGroup;
    try { this.buildChandelierParts(H); } finally { this.group = root; }
  }
  buildChandelierParts(H) {
    // One fixture per section: a mirror plate in the tray with a wreath of hanging crystal that rises and falls like a wave.
    this.chandeliers = [];
    const crystal = mat('crystal');
    const bulbMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff0d8', emissiveIntensity: 5 });
    this.bulbMat = bulbMat;
    const drop = new THREE.OctahedronGeometry(0.045, 0); drop.scale(0.8, 1.9, 0.8);
    const drops = [], frame = new Parts(), bulbs = new Parts();
    const top = H + 0.7, fixtures = [];
    for (const t of this.trays) {
      const cx = t.cx, cz = 0, R = Math.min(1.25, t.tw / 6);
      fixtures.push([cx, cz]);
      frame.add(block(R * 2 + 0.9, 0.04, R * 2 + 0.9, cx, top - 0.045, cz), 'chrome');
      frame.add(block(R * 2 + 1.1, 0.03, R * 2 + 1.1, cx, top - 0.03, cz), 'silver');
      const rows = [[-0.16, 0.0], [0, 1.3], [0.16, 2.6], [0.32, 3.9]];
      const n = Math.round((R * 8) / 0.075);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        // a rounded square ring
        const k = 1 / Math.pow(Math.pow(Math.abs(ca), 4) + Math.pow(Math.abs(sa), 4), 0.25);
        for (const [off, ph] of rows) {
          const rr = (R - off) * k, x = cx + ca * rr, z = cz + sa * rr;
          const len = 0.5 + 0.3 * Math.sin(a * 4 + ph) + 0.12 * Math.sin(a * 9 + ph * 2.3) - off * 0.5;
          for (let y = 0.1; y < len; y += 0.14) drops.push([x, top - 0.06 - y, z, a + y * 3]);
        }
        if (i % 9 === 0) bulbs.add(T(new THREE.SphereGeometry(0.035, 10, 8), cx + ca * (R - 0.08) * k, top - 0.16, cz + sa * (R - 0.08) * k), 'flame');
      }
    }
    // the room's general light: two soft sources along each section
    for (const t of this.trays) for (const z of [-t.td / 3.6, t.td / 3.6]) {
      const light = new THREE.PointLight('#ffdcb4', 40, 0, 2);
      light.position.set(t.cx, H - 0.9, z);
      this.lightRoot.add(light); this.lights.push(light);
      this.chandeliers.push({ x: t.cx, z, light });
    }
    // the mirror plates belong to the ceiling, so they disappear with it in the dollhouse view
    for (const part of frame.build()) { const m = new THREE.Mesh(part.geom, mat(part.mat)); m.castShadow = false; m.userData.noShadow = true; this.ceiling.add(m); }
    for (const part of bulbs.build()) { const m = new THREE.Mesh(part.geom, bulbMat); m.userData.noShadow = true; this.group.add(m); }
    const im = new THREE.InstancedMesh(drop, crystal, drops.length);
    const q = new THREE.Matrix4(), e = new THREE.Euler(), qq = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
    drops.forEach(([x, y, z, r], i) => im.setMatrixAt(i, q.compose(pos.set(x, y, z), qq.setFromEuler(e.set(0, r, 0)), one)));
    im.userData.noShadow = true;
    this.group.add(im);
    // soft halo sprites so the fixtures read as glowing in the photo
    const haloMat = new THREE.SpriteMaterial({ map: glowTexture(0.9), color: '#ffe7c4', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    this.haloMat = haloMat;
    for (const [x, z] of fixtures) { const s = new THREE.Sprite(haloMat); s.position.set(x, top - 0.45, z); s.scale.set(5.2, 3.2, 1); this.group.add(s); }
  }

  buildStage() {
    const g = new THREE.Group(); g.name = 'hotel-stage';
    const { x0, x1, out, recess, h } = STAGE, w = x1 - x0, cx = (x0 + x1) / 2;
    const top = new THREE.MeshPhysicalMaterial({ color: '#1a1714', roughness: 0.35, clearcoat: 0.6 });
    const skirt = new THREE.MeshPhysicalMaterial({ color: '#141414', roughness: 0.9, sheen: 1, sheenColor: '#555' });
    const zIn = -Z0, z0 = zIn - out;
    g.add(new THREE.Mesh(block(w, h, out + recess, cx, 0, z0 + (out + recess) / 2), skirt));
    g.add(new THREE.Mesh(block(w + 0.02, 0.02, out + recess, cx, h, z0 + (out + recess) / 2), top));
    // steps at both ends (as drawn)
    for (const s of [-1, 1]) for (let i = 1; i <= 2; i++) g.add(new THREE.Mesh(block(0.9, (h * (3 - i)) / 3, 0.3, cx + s * (w / 2 - 0.6), 0, z0 - 0.3 * (i - 0.5)), skirt));
    // recess walls and a dark back curtain (hidden with the south wall in the dollhouse view)
    const rec = new THREE.Group(); this.recess = rec; g.add(rec);
    const back = this.curtain(w, 4.2, 0.08, 40); back.material = new THREE.MeshStandardMaterial({ color: '#2a2320', roughness: 0.9, side: THREE.DoubleSide }); back.position.set(cx, h, zIn + recess - 0.15); rec.add(back);
    for (const s of [-1, 1]) rec.add(new THREE.Mesh(block(0.2, 4.2, recess, cx + s * (w / 2 + 0.1), 0, zIn + recess / 2), this.M.trim));
    rec.add(new THREE.Mesh(T(new THREE.PlaneGeometry(w, recess), cx, 4.2, zIn + recess / 2, PI2), new THREE.MeshStandardMaterial({ color: '#111' })));
    g.visible = this.cfg.stage;
    this.stage = g;
    this.group.add(g);
  }
  buildPartitions(H) {
    if (this.partitions) for (const p of this.partitions) this.group.remove(p);
    this.partitions = [];
    const sec = this.cfg.section;
    const need = [];
    if (['iris', 'irisjasmine'].includes(sec)) need.push(PART_X[sec === 'iris' ? 0 : 1]);
    if (sec === 'jasmine') need.push(PART_X[0], PART_X[1]);
    if (sec === 'jasmineorchid') need.push(PART_X[0]);
    if (sec === 'orchid') need.push(PART_X[1]);
    for (const x of need) {
      const g = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ map: this.M.fabric.map, roughness: 0.9 });
      g.add(new THREE.Mesh(block(0.16, H, D, x, 0, 0), m));
      for (let z = Z0 + 1.2; z < -Z0; z += 1.2) g.add(new THREE.Mesh(block(0.18, H, 0.02, x, 0, z), this.M.trim));
      g.add(new THREE.Mesh(block(0.2, 0.15, D, x, 0, 0), this.M.trim));
      mergeStatic(g);
      this.group.add(g); this.partitions.push(g);
    }
    // dim the closed-off sections by covering their floor
    if (this.veil) this.group.remove(this.veil);
    const b = this.bounds;
    const veil = new THREE.Group();
    const vm = new THREE.MeshBasicMaterial({ color: '#0b0b0d', transparent: true, opacity: 0.82 });
    if (b.x0 > X0 + 0.1) veil.add(new THREE.Mesh(T(new THREE.PlaneGeometry(b.x0 - X0, D), (X0 + b.x0) / 2, 0.01, 0, -PI2), vm));
    if (b.x1 < -X0 - 0.1) veil.add(new THREE.Mesh(T(new THREE.PlaneGeometry(-X0 - b.x1, D), (b.x1 - X0) / 2, 0.01, 0, -PI2), vm));
    this.veil = veil; this.group.add(veil);
  }

  // Lighting moods change emissive strengths and lamp levels.
  setMood(m) {
    const k = { bright: [1, 1, 1, 0.55], reception: [0.7, 0.8, 0.35, 0.3], dance: [0.22, 0.4, 0.1, 0.09] }[m] || [1, 1, 1, 0.55];
    for (const c of this.chandeliers) c.light.intensity = 66 * k[3];
    this.bulbMat.emissiveIntensity = 5 * Math.max(0.4, k[0]);
    this.coveMat.emissiveIntensity = 2.2 * k[1];
    this.coveGlowMat.opacity = 0.75 * k[1];
    this.haloMat.opacity = 0.35 * Math.max(0.5, k[0]);
    this.downlights.material.emissiveIntensity = 3 * k[2];
    this.group.traverse((o) => { if (o.userData.outside) o.material.color.setScalar(m === 'bright' ? 1 : 0.12); });
  }
}
const PI2 = Math.PI / 2;

// Fewer draw calls: fold a group's plain meshes into one mesh per material (anything tagged in userData,
// other than noShadow, stays separate because it is switched or animated on its own).
function mergeStatic(group) {
  const by = new Map();
  for (const m of [...group.children]) {
    const keys = Object.keys(m.userData);
    if (!m.isMesh || m.isInstancedMesh || keys.some((k) => k !== 'noShadow')) continue;
    m.updateMatrix();
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(m.matrix);
    const key = m.material.uuid + (m.userData.noShadow ? '|n' : '');
    if (!by.has(key)) by.set(key, { material: m.material, noShadow: !!m.userData.noShadow, list: [] });
    by.get(key).list.push(g);
    group.remove(m);
  }
  for (const { material, noShadow, list } of by.values()) {
    const mesh = new THREE.Mesh(list.length > 1 ? mergeGeometries(list, false) : list[0], material);
    if (noShadow) mesh.userData.noShadow = true;
    group.add(mesh);
  }
}
