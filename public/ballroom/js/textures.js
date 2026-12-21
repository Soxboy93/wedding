// Textures drawn in code, so the app needs no image downloads: carpet, wood, marble,
// fabric weave, velvet, flowers, light glows.
import * as THREE from 'three';

const cache = new Map();
function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function tex(c, { repeat = 1, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}
function once(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

// Height field (grey canvas) -> tangent-space normal map.
function normalFromHeight(src, strength = 2) {
  const w = src.width, h = src.height;
  const d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, x] = canvas(w, h);
  const out = x.createImageData(w, h);
  const H = (i, j) => d[(((j + h) % h) * w + ((i + w) % w)) * 4] / 255;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const dx = (H(i - 1, j) - H(i + 1, j)) * strength, dy = (H(i, j - 1) - H(i, j + 1)) * strength;
    const l = Math.hypot(dx, dy, 1), k = (j * w + i) * 4;
    out.data[k] = (dx / l * 0.5 + 0.5) * 255; out.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[k + 3] = 255;
  }
  x.putImageData(out, 0, 0);
  return c;
}
function noiseCanvas(size, seed, scale = 1, alpha = 1) {
  const [c, x] = canvas(size);
  const img = x.createImageData(size, size), r = rng(seed);
  for (let i = 0; i < size * size; i++) { const v = 128 + (r() - 0.5) * 255 * scale; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255 * alpha; }
  x.putImageData(img, 0, 0);
  return c;
}

// ---------- Carpet ----------
// Hotel ballroom carpets are dense patterned wool: a field colour, a damask/medallion repeat and fine fibre noise.
export const CARPETS = {
  hyatt: { name: 'Grand Hyatt blue waves (the real carpet)', wave: ['#2e3c68', '#4c5b88', '#5670aa', '#7d8dab', '#a9b7ca'] },
  royal: { name: 'Royal blue damask', field: '#1d2a4a', a: '#2f4170', b: '#b8975a', c: '#14203a' },
  burgundy: { name: 'Burgundy & gold', field: '#4a1620', a: '#6a2330', b: '#c8a15c', c: '#35101a' },
  taupe: { name: 'Taupe & champagne', field: '#7d6d5d', a: '#8f7f6d', b: '#d6c2a0', c: '#685a4c' },
  charcoal: { name: 'Charcoal & silver', field: '#2b2b2e', a: '#3b3b40', b: '#a6a6ab', c: '#1e1e21' },
  emerald: { name: 'Emerald & gold', field: '#10382e', a: '#1a4c3f', b: '#c2a160', c: '#0b2a22' },
  ivory: { name: 'Ivory (event carpet)', field: '#d8cfc0', a: '#cfc4b2', b: '#b9a888', c: '#e3dbcd' },
};
// The ballroom's own carpet (from the hotel's venue photos): long flowing bands, like water or agate,
// in deep blue, cobalt and pale blue with broken cream streaks, running along the length of the room.
function waveCarpet(pal) {
  const small = typeof window !== 'undefined' && (Math.min(window.innerWidth, window.innerHeight) < 700 || (navigator.maxTouchPoints || 0) > 1);
  const S = small ? 1024 : 2048, [c, x] = canvas(S);
  // value noise that wraps, so the tile repeats without a seam
  const lattice = (nx, ny, seed) => {
    const r = rng(seed), g = new Float32Array(nx * ny);
    for (let i = 0; i < g.length; i++) g[i] = r();
    return (u, v) => {
      const fx = u * nx, fy = v * ny, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const i0 = ix % nx, i1 = (ix + 1) % nx, j0 = (iy % ny) * nx, j1 = ((iy + 1) % ny) * nx;
      const a = g[j0 + i0], b = g[j0 + i1], cc = g[j1 + i0], d = g[j1 + i1];
      return a + (b - a) * sx + (cc - a) * sy + (a - b - cc + d) * sx * sy;
    };
  };
  const n1 = lattice(3, 6, 31), n2 = lattice(6, 16, 32), n3 = lattice(13, 44, 33), n4 = lattice(9, 20, 34), n5 = lattice(5, 14, 35), n6 = lattice(7, 17, 36);
  const rgb = pal.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))); // straight sRGB, as painted on the canvas
  // The real carpet is woven from five yarns in long thin streaks that run the length of the room, a few
  // centimetres wide each, breaking and merging like wood grain. One cycle of streaks, as [width, yarn]:
  // 0 dark blue, 1 ground blue, 2 brighter blue, 3 grey-blue, 4 off-white.
  const SEQ = [[7, 1], [5, 0], [5, 1], [4, 4], [4, 1], [6, 0], [5, 2], [5, 4], [6, 1], [4, 0], [4, 3], [3.5, 4], [6, 1], [5, 0], [4, 2], [5, 1], [4.5, 4], [5, 0], [3, 3], [4, 2], [5, 1]];
  const total = SEQ.reduce((a, b) => a + b[0], 0), start = []; { let a = 0; for (const b of SEQ) { start.push(a / total); a += b[0]; } }
  const LUT = new Uint8Array(2048); { let b = 0; for (let i = 0; i < LUT.length; i++) { const f = i / LUT.length; while (b + 1 < SEQ.length && f >= start[b + 1]) b++; LUT[i] = b; } }
  const N = 10, img = x.createImageData(S, S), d = img.data, r = rng(9);
  const jit = new Float32Array(4096); for (let i = 0; i < jit.length; i++) jit[i] = r() - 0.5;
  const gate = [0, 0, 0, 0, 0];
  // where its noise runs low a streak gives way to a neighbouring yarn, so no streak runs on for ever
  const yarn = (b, cycle) => {
    const col = SEQ[b][1], g = gate[(b + cycle * 2) % 5];
    if (col === 4) return g < 0.4 ? (b % 2 ? 1 : 3) : 4;
    if (col === 0) return g < 0.36 ? 1 : 0;
    if (col === 2) return g < 0.42 ? 1 : 2;
    if (col === 3) return g < 0.45 ? 1 : 3;
    return g > 0.8 ? 2 : g < 0.14 ? 0 : 1;
  };
  for (let j = 0; j < S; j++) {
    const v = j / S;
    for (let i = 0; i < S; i++) {
      const u = i / S, k = (j * S + i) * 4, jj = jit[(i * 7 + j * 13) & 4095];
      const t = v * N + 0.95 * (n1(u, v) - 0.5) + 0.5 * (n2(u, v) - 0.5) + 0.16 * (n3(u, v) - 0.5) + jj * 0.01;
      const cyc = Math.floor(t), f = t - cyc, cycle = ((cyc % N) + N) % N, b = LUT[(f * 2048) | 0];
      gate[0] = n4(u, v); gate[1] = n5(u, v); gate[2] = n6(u, v); gate[3] = 1 - gate[0]; gate[4] = 1 - gate[1];
      const q = rgb[yarn(b, cycle)], edge = f - start[b];
      let cr = q[0], cg = q[1], cb = q[2];
      if (edge < 0.006) { // soften the join with the streak before
        const pb = (b + SEQ.length - 1) % SEQ.length, pq = rgb[yarn(pb, b ? cycle : (cycle + N - 1) % N)], m = 0.5 + edge / 0.012;
        cr = pq[0] + (cr - pq[0]) * m; cg = pq[1] + (cg - pq[1]) * m; cb = pq[2] + (cb - pq[2]) * m;
      }
      const n = jj * 16; // yarn speckle
      d[k] = cr + n; d[k + 1] = cg + n; d[k + 2] = cb + n; d[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return { map: tex(c, { aniso: 16 }), normalMap: tex(normalFromHeight(noiseCanvas(256, 3, 0.9), 1.4), { srgb: false }), tile: [13.275, 11.177] }; // a third of the room by half of it, so the repeat is hard to spot
}
export function carpetTextures(key) {
  return once('carpet:' + key, () => {
    const P = CARPETS[key] || CARPETS.hyatt;
    if (P.wave) return waveCarpet(P.wave);
    const S = 1024, [c, x] = canvas(S);
    x.fillStyle = P.field; x.fillRect(0, 0, S, S);
    // diagonal trellis
    x.strokeStyle = P.a; x.lineWidth = 10;
    for (let i = -S; i <= 2 * S; i += S / 4) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i + S, S); x.stroke();
      x.beginPath(); x.moveTo(i, S); x.lineTo(i + S, 0); x.stroke();
    }
    // medallions at trellis crossings
    const medal = (cx, cy, r) => {
      x.save(); x.translate(cx, cy);
      x.fillStyle = P.c; x.beginPath(); x.arc(0, 0, r * 1.05, 0, Math.PI * 2); x.fill();
      for (let k = 0; k < 8; k++) {
        x.rotate(Math.PI / 4);
        x.fillStyle = P.b; x.beginPath(); x.ellipse(0, -r * 0.55, r * 0.17, r * 0.42, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = P.a; x.beginPath(); x.ellipse(0, -r * 0.55, r * 0.08, r * 0.25, 0, 0, Math.PI * 2); x.fill();
      }
      x.strokeStyle = P.b; x.lineWidth = r * 0.06; x.beginPath(); x.arc(0, 0, r * 0.98, 0, Math.PI * 2); x.stroke();
      x.fillStyle = P.b; x.beginPath(); x.arc(0, 0, r * 0.16, 0, Math.PI * 2); x.fill();
      x.restore();
    };
    const q = S / 4;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      medal(i * q, j * q, q * 0.3);
      if (i < 4 && j < 4) {
        // small fleur in each diamond
        x.save(); x.translate(i * q + q / 2, j * q + q / 2); x.fillStyle = P.b; x.globalAlpha = 0.75;
        for (let k = 0; k < 4; k++) { x.rotate(Math.PI / 2); x.beginPath(); x.ellipse(0, -q * 0.09, q * 0.035, q * 0.08, 0, 0, Math.PI * 2); x.fill(); }
        x.restore();
      }
    }
    // fibre speckle
    const r = rng(7), img = x.getImageData(0, 0, S, S);
    for (let i = 0; i < img.data.length; i += 4) { const n = (r() - 0.5) * 26; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
    x.putImageData(img, 0, 0);
    const map = tex(c);
    const nrm = tex(normalFromHeight(noiseCanvas(256, 3, 0.9), 1.4), { srgb: false });
    return { map, normalMap: nrm, tile: 2.4 };
  });
}

// ---------- Wood ----------
export function woodTexture(tone = '#6b4a32', seed = 1) {
  return once('wood:' + tone + seed, () => {
    const W = 512, [c, x] = canvas(W);
    const base = new THREE.Color(tone), r = rng(seed);
    x.fillStyle = tone; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 160; i++) {
      const y = r() * W, amp = 3 + r() * 10, col = base.clone().offsetHSL(0, 0, (r() - 0.5) * 0.12);
      x.strokeStyle = '#' + col.getHexString(); x.globalAlpha = 0.35 + r() * 0.4; x.lineWidth = 0.6 + r() * 2.4;
      x.beginPath();
      for (let X = 0; X <= W; X += 8) x.lineTo(X, y + Math.sin(X / (40 + r() * 6) + i) * amp * 0.3);
      x.stroke();
    }
    x.globalAlpha = 1;
    return tex(c);
  });
}

// ---------- Marble ----------
export function marbleTexture(tone = '#f1eee8', vein = '#9a948c') {
  return once('marble:' + tone + vein, () => {
    const W = 512, [c, x] = canvas(W), r = rng(11);
    x.fillStyle = tone; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 18; i++) {
      x.strokeStyle = vein; x.globalAlpha = 0.08 + r() * 0.35; x.lineWidth = 0.5 + r() * 2.5;
      let px = r() * W, py = r() * W; x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 40; k++) { px += (r() - 0.3) * 30; py += (r() - 0.5) * 30; x.lineTo(px, py); }
      x.stroke();
    }
    x.globalAlpha = 1;
    return tex(c);
  });
}

// ---------- Fabric ----------
export function weaveNormal() {
  return once('weave', () => {
    const W = 128, [c, x] = canvas(W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const v = 128 + 60 * Math.sin(i * Math.PI / 2) * Math.sin(j * Math.PI / 2);
      x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, j, 1, 1);
    }
    const t = tex(normalFromHeight(c, 0.6), { srgb: false, repeat: 1 });
    return t;
  });
}
export function velvetNormal() {
  return once('velvet', () => tex(normalFromHeight(noiseCanvas(256, 5, 0.5), 0.8), { srgb: false }));
}
export function stripeTexture() {
  return once('stripe', () => {
    const [c, x] = canvas(128);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f1ede6' : '#141414'; x.fillRect(i * 16, 0, 16, 128); }
    return tex(c);
  });
}
// Silk wall panels with a faint vertical stripe.
export function wallFabric(tone = '#d9ccb6') {
  return once('wall:' + tone, () => {
    const W = 256, [c, x] = canvas(W), base = new THREE.Color(tone), r = rng(21);
    x.fillStyle = tone; x.fillRect(0, 0, W, W);
    for (let i = 0; i < W; i += 2) { const col = base.clone().offsetHSL(0, 0, (r() - 0.5) * 0.035); x.fillStyle = '#' + col.getHexString(); x.fillRect(i, 0, 2, W); }
    return tex(c);
  });
}

// ---------- Flowers ----------
export const FLOWER_SETS = {
  bluewhite: ['#f7f4ee', '#f2efe9', '#e8eef7', '#6f8fc9', '#3e5f9c', '#9fb7dd'],
  white: ['#f7f4ee', '#efe9df', '#e8e2d6', '#f2efe9', '#dfe6d8'],
  blush: ['#f2d3cf', '#e8b9b6', '#f7e6e2', '#f6f1ec', '#e3c3bd'],
  pink: ['#e7a1b0', '#d97d93', '#f3c4cf', '#f6e2e6', '#c95f7b'],
  red: ['#9e1b2f', '#b8283b', '#7c1424', '#d84a5a', '#f3ece6'],
  peach: ['#f2b99a', '#eaa07f', '#f7d6c3', '#f6eee6', '#e8c29a'],
  lilac: ['#c8b3da', '#a98cc3', '#e3d7ee', '#f3eef6', '#8e6fae'],
  gold: ['#f3e3b5', '#e7c97c', '#f6efd9', '#fbf7ec', '#d9b46a'],
  blue: ['#9fb7dd', '#6f8fc9', '#dbe5f3', '#f4f6fa', '#3e5f9c'],
  green: ['#c9d8b3', '#9db37d', '#eef3e5', '#f7f6ef', '#7e9a63'],
};
export function flowerWallTexture(set = 'white') {
  return once('fwall:' + set, () => {
    const S = 512, cols = FLOWER_SETS[set] || FLOWER_SETS.white, r = rng(31);
    const [c, x] = canvas(S), [hc, hx] = canvas(S);
    x.fillStyle = '#4a5a3c'; x.fillRect(0, 0, S, S);
    hx.fillStyle = '#000'; hx.fillRect(0, 0, S, S);
    // leaves
    for (let i = 0; i < 260; i++) {
      const px = r() * S, py = r() * S, a = r() * Math.PI;
      x.fillStyle = ['#56693f', '#6d8150', '#3f5130'][i % 3];
      x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.ellipse(0, 0, 7, 16, 0, 0, Math.PI * 2); x.fill(); x.restore();
    }
    // roses / peonies, drawn so the pattern wraps
    for (let i = 0; i < 150; i++) {
      const px = r() * S, py = r() * S, rad = 16 + r() * 22, col = new THREE.Color(cols[Math.floor(r() * cols.length)]);
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        const cx = px + ox, cy = py + oy;
        if (cx < -rad || cx > S + rad || cy < -rad || cy > S + rad) continue;
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, '#' + col.clone().offsetHSL(0, 0, -0.12).getHexString());
        g.addColorStop(0.7, '#' + col.getHexString());
        g.addColorStop(1, '#' + col.clone().offsetHSL(0, 0, -0.18).getHexString());
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fill();
        x.strokeStyle = '#' + col.clone().offsetHSL(0, 0, -0.22).getHexString(); x.lineWidth = 1.4; x.globalAlpha = 0.55;
        for (let k = 1; k < 5; k++) { x.beginPath(); x.arc(cx + (r() - 0.5) * 3, cy + (r() - 0.5) * 3, rad * k / 5, r() * 6, r() * 6 + 4); x.stroke(); }
        x.globalAlpha = 1;
        const hg = hx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        hg.addColorStop(0, '#999'); hg.addColorStop(0.6, '#fff'); hg.addColorStop(1, '#222');
        hx.fillStyle = hg; hx.beginPath(); hx.arc(cx, cy, rad, 0, Math.PI * 2); hx.fill();
      }
    }
    return { map: tex(c), normalMap: tex(normalFromHeight(hc, 3), { srgb: false }) };
  });
}

// ---------- Light ----------
export function glowTexture(inner = 1, soft = 0.0) {
  return once('glow' + inner + soft, () => {
    const S = 256, [c, x] = canvas(S);
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, `rgba(255,255,255,${inner})`); g.addColorStop(0.25 + soft, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
// Wall wash from an uplight: bright at the floor, fading upwards.
export function washTexture() {
  return once('wash', () => {
    const W = 128, H = 256, [c, x] = canvas(W, H);
    const img = x.createImageData(W, H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const u = (i / (W - 1)) * 2 - 1, v = 1 - j / (H - 1); // v=0 floor, 1 top
      const spread = 0.25 + v * 0.75, a = Math.max(0, 1 - (u / spread) ** 2) * Math.pow(1 - v, 0.9) * (v > 0.02 ? 1 : v / 0.02);
      const k = (j * W + i) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = Math.min(255, a * 255);
    }
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
}
// Mirror-ish dance floor tiles, LED panels, checkerboard.
export function floorTiles(style) {
  return once('tiles:' + style, () => {
    const S = 512, [c, x] = canvas(S);
    if (style === 'checker') {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#f4f1ea'; x.fillRect(i * 128, j * 128, 128, 128); }
    } else if (style === 'led') {
      x.fillStyle = '#0b0b10'; x.fillRect(0, 0, S, S);
      for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const g = x.createRadialGradient(i * 32 + 16, j * 32 + 16, 0, i * 32 + 16, j * 32 + 16, 14); g.addColorStop(0, '#fff6dd'); g.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = g; x.fillRect(i * 32, j * 32, 32, 32); }
    } else if (style === 'marble') { // white marble slabs with a fine gold inlay between them
      x.fillStyle = '#f5f2ec'; x.fillRect(0, 0, S, S);
      const R = rng(11);
      for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(150,145,138,${0.08 + R() * 0.16})`; x.lineWidth = 0.6 + R() * 2.2; x.beginPath(); let px = R() * S, py = R() * S; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (R() - 0.5) * 150; py += (R() - 0.3) * 110; x.lineTo(px, py); } x.stroke(); }
      x.strokeStyle = '#c9a55a'; x.lineWidth = 4;
      for (let i = 0; i <= 2; i++) { x.beginPath(); x.moveTo(i * 256, 0); x.lineTo(i * 256, S); x.stroke(); x.beginPath(); x.moveTo(0, i * 256); x.lineTo(S, i * 256); x.stroke(); }
    } else if (style === 'print') { // a printed floor: pale blue watercolour wash with a navy and gold border line
      const g = x.createRadialGradient(S / 2, S / 2, 20, S / 2, S / 2, S * 0.75); g.addColorStop(0, '#fbfcff'); g.addColorStop(0.6, '#e3ecfa'); g.addColorStop(1, '#bcd0f0'); x.fillStyle = g; x.fillRect(0, 0, S, S);
      const R = rng(19);
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${70 + R() * 60},${110 + R() * 60},${200 + R() * 40},${0.03 + R() * 0.05})`; x.beginPath(); x.ellipse(R() * S, R() * S, 30 + R() * 90, 20 + R() * 60, R() * 3, 0, 7); x.fill(); }
    } else if (style === 'wood') {
      return woodTexture('#9a6e46', 4);
    } else {
      const base = style === 'blackgloss' ? '#0d0d0f' : '#f6f4ef';
      x.fillStyle = base; x.fillRect(0, 0, S, S);
      x.strokeStyle = style === 'blackgloss' ? '#2b2b2e' : '#d9d4ca'; x.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, S); x.stroke(); x.beginPath(); x.moveTo(0, i * 128); x.lineTo(S, i * 128); x.stroke(); }
    }
    return tex(c);
  });
}
export function textTexture(text, { w = 512, h = 128, color = '#2a2a2a', bg = null, font = '600 64px "Cormorant Garamond", Georgia, serif' } = {}) {
  const [c, x] = canvas(w, h);
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.fillStyle = color; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// What an LED wall of w × h metres shows: the couple's names on a deep warm glow, with the seams of its 0.5 m cabinets.
export function screenTexture(text, w, h, art) {
  const px = 1024, cw = px, ch = Math.max(128, Math.min(2048, Math.round(px * h / w)));
  const [c, x] = canvas(cw, ch);
  const g = x.createRadialGradient(cw / 2, ch / 2, 10, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
  g.addColorStop(0, '#3a2a1c'); g.addColorStop(1, '#120d0a');
  x.fillStyle = g; x.fillRect(0, 0, cw, ch);
  if (art === 'leaves') { // soft blue watercolour leaves on a pale ground
    const bg = x.createLinearGradient(0, 0, cw, ch); bg.addColorStop(0, '#eef4fc'); bg.addColorStop(1, '#cfe0f6'); x.fillStyle = bg; x.fillRect(0, 0, cw, ch);
    const R = rng(7 + Math.round(w * 3 + h)), tones = ['#2c4f96', '#3f6fc4', '#6f9be0', '#9dbcec', '#1d3470'];
    for (let s2 = 0; s2 < 5; s2++) {
      let px = cw * (0.15 + R() * 0.7), py = ch * (1.02 - s2 * 0.04); const lean = (R() - 0.5) * 0.5, len = ch * (0.55 + R() * 0.45), n = 9 + Math.floor(R() * 5);
      x.strokeStyle = tones[4]; x.globalAlpha = 0.55; x.lineWidth = cw / 190; x.beginPath(); x.moveTo(px, py);
      const pts = []; for (let i = 1; i <= n; i++) { const t2 = i / n; pts.push([px + Math.sin(t2 * 2.2 + lean * 4) * cw * 0.1 + lean * len * t2 * 0.5, py - len * t2]); }
      for (const q of pts) x.lineTo(q[0], q[1]); x.stroke();
      pts.forEach((q, i) => { for (const sd of [-1, 1]) { const L = cw * (0.2 - 0.1 * (i / n)) * (0.8 + R() * 0.5), a2 = sd * (0.9 + R() * 0.4) - 0.25; x.save(); x.translate(q[0], q[1]); x.rotate(a2); x.globalAlpha = 0.5 + R() * 0.35; x.fillStyle = tones[Math.floor(R() * 4)]; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * 0.28, -L * 0.5, 0, -L); x.quadraticCurveTo(-L * 0.28, -L * 0.5, 0, 0); x.fill(); x.restore(); } });
    }
    x.globalAlpha = 1;
  }
  if (text) {
    const size = Math.min(ch * 0.32, cw * 1.6 / Math.max(6, text.length));
    x.fillStyle = '#f5e6c8'; x.font = `italic 600 ${Math.round(size)}px "Cormorant Garamond", Georgia, serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(255,210,150,0.6)'; x.shadowBlur = size * 0.25;
    x.fillText(text, cw / 2, ch / 2);
    x.shadowBlur = 0;
  }
  x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = Math.max(1, cw / 900);
  const cols = Math.max(1, Math.round(w / 0.5)), rows = Math.max(1, Math.round(h / 0.5));
  x.beginPath();
  for (let i = 1; i < cols; i++) { const X = Math.round(cw * i / cols) + 0.5; x.moveTo(X, 0); x.lineTo(X, ch); }
  for (let j = 1; j < rows; j++) { const Y = Math.round(ch * j / rows) + 0.5; x.moveTo(0, Y); x.lineTo(cw, Y); }
  x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// A round gold monogram for the middle of a dance floor (transparent around it).
export function monogramTexture(text) {
  const S = 1024, [c, x] = canvas(S);
  x.clearRect(0, 0, S, S);
  const gold = x.createLinearGradient(0, 200, S, 820); gold.addColorStop(0, '#b8913f'); gold.addColorStop(0.5, '#8a6420'); gold.addColorStop(1, '#b58b38');
  x.strokeStyle = gold; x.fillStyle = gold;
  x.lineWidth = 14; x.beginPath(); x.arc(S / 2, S / 2, 470, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 5; x.beginPath(); x.arc(S / 2, S / 2, 440, 0, Math.PI * 2); x.stroke();
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; x.save(); x.translate(S / 2 + Math.cos(a) * 455, S / 2 + Math.sin(a) * 455); x.rotate(a); x.beginPath(); x.ellipse(0, 0, 4, 11, 0, 0, Math.PI * 2); x.fill(); x.restore(); } // a leaf wreath
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const t = String(text || '').trim().slice(0, 24);
  let size = 300; x.font = `italic 700 ${size}px "Cormorant Garamond", Georgia, serif`;
  while (x.measureText(t).width > 760 && size > 60) { size -= 10; x.font = `italic 700 ${size}px "Cormorant Garamond", Georgia, serif`; }
  x.fillText(t, S / 2, S / 2 + size * 0.04);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
}
