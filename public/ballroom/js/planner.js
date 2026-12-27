// Auto layout. Plans the whole room the way a wedding planner does: first the fixed things (doors, dance floor,
// catwalk, what stands behind the dance floor), then what belongs along the walls (buffets, bar, coffee, photo corner),
// then the families, the friends' high tables and all other tables — trying many arrangements and keeping the best one.
// Only numbers here: no 3D, so a plan takes a few milliseconds and several can be compared side by side.
import { byId, ITEMS } from './catalog.js';
import { tableSize, defaultSeats, STOOL_DEFAULT, compose } from './models.js';
import { outline, gap as space, doorZone } from './check.js';
import { X0, Z0, STAGE, SECTIONS, DOORS } from './room.js';

const CHAIR = 0.62; // a pulled-in chair reaches this far from the table's edge
const RAISED = 0.45; // height of the raised dance floor and its catwalk
const r1 = (n) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------- colour themes
// A theme fills in the whole look from the three catalogs. Each list goes from the best match to the next best.
export const THEMES = {
  whitegold: { name: 'White & gold', dots: ['#faf7f0', '#d9b46a', '#f1e6cf'], chair: ['gold/white', 'gold/ivory', 'white/white'], round: ['white/white', 'white/glass', 'gold/glass'], long: ['white/white', 'gold/glass'], plate: ['clear/gold', 'white/gold', 'gold'], glass: ['gold', 'clear'], high: 'white', stool: ['gold/white', 'white/white'],
    set: { flower: 'white', centerpiece: 'mix', clothColor: 'ivory', drapeColor: 'white', drapeColor2: 'champagne', uplightColor: '#ffb36b', floor: 'whitegloss', focal: 'flowers' } },
  blue: { name: 'Blue & white', dots: ['#1d3a8f', '#f7f4ee', '#a9c8ee'], chair: ['white/navy', 'white/lightblue', 'gold/navy'], round: ['white/white', 'white/glass'], long: ['white/white', 'white/glass'], plate: ['blue', 'cobalt', 'navy'], glass: ['blue', 'cobalt'], high: 'white', stool: ['white/white'],
    set: { flower: 'bluewhite', centerpiece: 'mix', clothColor: 'white', drapeColor: 'navy', drapeColor2: 'lightblue', uplightColor: '#6fa8ff', floor: 'print', focal: 'candles' } },
  blush: { name: 'Blush & rose', dots: ['#f2d3cf', '#d97d93', '#e7c97c'], chair: ['gold/pink', 'white/pink', 'gold/white'], round: ['white/white', 'gold/glass'], long: ['white/white', 'gold/glass'], plate: ['blush', 'pink', 'clear/gold'], glass: ['pink', 'clear'], high: 'white', stool: ['gold/white', 'gold/pink'],
    set: { flower: 'blush', centerpiece: 'mix', clothColor: 'ivory', drapeColor: 'blush', drapeColor2: 'white', uplightColor: '#ffab9c', floor: 'whitegloss', focal: 'moon' } },
  emerald: { name: 'Emerald & gold', dots: ['#0f5b43', '#e7c97c', '#f7f6ef'], chair: ['gold/emerald', 'green/green', 'gold/sage', 'gold/white'], round: ['gold/glass', 'white/white'], long: ['gold/glass', 'walnut/wood'], plate: ['emerald', 'green', 'clear/gold'], glass: ['emerald', 'green', 'clear'], high: 'gold', stool: ['gold/emerald', 'gold/white'],
    set: { flower: 'green', centerpiece: 'mix', clothColor: 'ivory', drapeColor: 'emerald', drapeColor2: 'champagne', uplightColor: '#9fe0b0', floor: 'whitegloss', focal: 'flowers' } },
  burgundy: { name: 'Burgundy', dots: ['#7c1424', '#d9b46a', '#f3ece6'], chair: ['burgundy/burgundy', 'cream/burgundy', 'gold/ivory', 'gold/white'], round: ['gold/glass', 'walnut/wood'], long: ['walnut/wood', 'gold/glass'], plate: ['burgundy', 'clear/gold', 'gold'], glass: ['red', 'clear'], high: 'gold', stool: ['gold/white', 'gold/black'],
    set: { flower: 'red', centerpiece: 'mix', clothColor: 'ivory', drapeColor: 'burgundy', drapeColor2: 'champagne', uplightColor: '#ff8a66', floor: 'whitegloss', focal: 'candles' } },
  black: { name: 'Black tie', dots: ['#17171a', '#d9b46a', '#faf7f0'], chair: ['black/black', 'gold/black', 'black/white'], round: ['black/black', 'black/glass', 'black/mirror'], long: ['black/black', 'black/glass'], plate: ['black/gold', 'black'], glass: ['black', 'smoke'], high: 'black', stool: ['gold/black', 'black/black'],
    set: { flower: 'white', centerpiece: 'mix', clothColor: 'white', drapeColor: 'black', drapeColor2: 'champagne', uplightColor: '#ffb36b', floor: 'blackgloss', focal: 'led' } },
  garden: { name: 'Garden', dots: ['#7e9a63', '#b98a57', '#f7f6ef'], chair: ['oak/natural', 'oak/cane', 'walnut/natural', 'oak/cream'], round: ['oak/wood', 'walnut/wood'], long: ['oak/wood', 'walnut/wood', 'wood/wood'], plate: ['natural', 'walnut'], glass: ['green', 'amber'], high: 'oak', stool: ['oak/cream', 'rattan/cream', 'oak/natural', 'gold/white'],
    set: { flower: 'green', centerpiece: 'garland', clothColor: 'ivory', drapeColor: 'ivory', drapeColor2: 'sage', uplightColor: '#ffcf8a', floor: 'wood', focal: 'moon' } },
  crystal: { name: 'Crystal & silver', dots: ['#e6eaee', '#b7bcc4', '#ffffff'], chair: ['clear/clear', 'silver/white', 'silver/grey', 'white/white'], round: ['mirror/mirror', 'silver/glass'], long: ['mirror/mirror', 'silver/mirror', 'silver/glass'], plate: ['clear/silver', 'silver', 'mirror'], glass: ['silver', 'clear'], high: 'silver', stool: ['silver/white', 'clear/clear', 'white/white'],
    set: { flower: 'white', centerpiece: 'mix', clothColor: 'white', drapeColor: 'silver', drapeColor2: 'white', uplightColor: '#dfe6ff', floor: 'whitegloss', focal: 'led' } },
  lilac: { name: 'Lilac', dots: ['#a98cc3', '#f3eef6', '#d9b46a'], chair: ['white/white', 'gold/white'], round: ['white/white', 'white/glass'], long: ['white/white', 'white/glass'], plate: ['lilac', 'purple'], glass: ['lilac', 'purple'], high: 'white', stool: ['white/white', 'gold/white'],
    set: { flower: 'lilac', centerpiece: 'mix', clothColor: 'white', drapeColor: 'lilac', drapeColor2: 'white', uplightColor: '#c9a6ff', floor: 'whitegloss', focal: 'moon' } },
};
const KEYS = { chairs: (o) => [`${o.frame}/${o.seat}`], stools: (o) => [`${o.frame}/${o.seat}`], dining: (o) => [`${o.finish}/${o.top}`], cocktail: (o) => [`${o.finish}/${o.top}`, o.finish], plates: (o) => [o.rim ? `${o.color}/${o.rim}` : o.color], glass: (o) => [o.color] };
// The catalog piece that fits a list of wishes best: right colour first, enough in stock, then the supplier's order.
export function pickItem(cat, wants, { supplier = '', need = 0, test = null } = {}) {
  let best = null, bs = -1e9;
  ITEMS.forEach((it, i) => {
    if (it.cat !== cat || (supplier && it.supplier !== supplier) || (test && !test(it.opts))) return;
    const keys = (KEYS[cat] || (() => []))(it.opts), at = wants.findIndex((w) => keys.includes(w));
    const s = (at < 0 ? -60 : -10 * at) - (it.stock && it.stock < need ? 35 : 0) - i / 1e4;
    if (s > bs) { bs = s; best = it; }
  });
  return best;
}
// All the settings a theme stands for. supplier: '' = any of the three catalogs.
export function themePicks(key, { guests = 300, supplier = '' } = {}) {
  const t = THEMES[key]; if (!t) return {};
  const id = (cat, wants, o) => (pickItem(cat, wants, { supplier, ...o }) || pickItem(cat, wants, o) || {}).id;
  const out = { ...t.set, theme: key, cloth: 'none',
    chair: id('chairs', t.chair, { need: guests }), table: id('dining', t.round, { need: Math.ceil(guests / 10), test: (o) => o.shape === 'round' }),
    table2: id('dining', t.long, { need: 8, test: (o) => o.shape === 'long' || o.shape === 'rect' }), charger: id('plates', t.plate, { need: guests }), glass: id('glass', t.glass, { need: guests * 2 }),
    friendsTable: id('cocktail', [t.high + '/' + t.high, t.high + '/glass', t.high], { need: 20 }), friendsStool: id('stools', t.stool, { need: 80 }) };
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}
// The nearest thing from any catalog that has no stock limit in the way.
export function similarInStock(id, need) {
  const it = byId[id]; if (!it) return null;
  const k = (KEYS[it.cat] || (() => []))(it.opts);
  return ITEMS.find((x) => x.cat === it.cat && x.id !== id && x.opts.style === it.opts.style && (KEYS[it.cat] || (() => []))(x.opts).some((q) => k.includes(q)) && (!x.stock || x.stock >= need))
    || ITEMS.find((x) => x.cat === it.cat && x.id !== id && (KEYS[it.cat] || (() => []))(x.opts).some((q) => k.includes(q)) && (!x.stock || x.stock >= need)) || null;
}

// ---------------------------------------------------------------- arrangement styles
export const STYLES = {
  same: { name: 'One table style', text: 'The same table everywhere, fanned around the dance floor' },
  mixed: { name: 'Long & round', text: 'Long tables nearest the dance floor, round ones behind' },
  arc: { name: 'Half moon', text: 'Curved rows, every table facing the dance floor' },
  long: { name: 'Long tables', text: 'Banquet rows of long tables' },
};
const isLong = (id) => { const o = byId[id] && byId[id].opts; if (!o) return false; const [w, d] = tableSize(o); return o.shape !== 'round' && w > d * 1.3; };
const LONG_DEFAULT = 'p11-01';

// ---------------------------------------------------------------- one plan
const SECTIONS_SOUTH = (b) => DOORS.filter((d) => d.nz === -1 && d.x > b.x0 && d.x < b.x1);
function build(p, env) {
  const b = SECTIONS[p.section] || SECTIONS.all, S = -Z0, N = Z0; // south and north walls
  const items = [], notes = [];
  const push = (ref, x, z, r = 0, o = {}, extra = {}) => { const d = env.newItem(ref, x, z, extra); d.r = r; d.o = o; items.push(d); return d; };
  const span = b.x1 - b.x0, H = env.H || 6;
  const stageHere = p.section === 'all' || p.section === 'jasmine' || (STAGE.x0 > b.x0 && STAGE.x1 < b.x1);
  const stageOn = stageHere && env.stage, stageW = STAGE.x1 - STAGE.x0, stageCx = (STAGE.x0 + STAGE.x1) / 2;
  const koshaOn = p.kosha && p.kosha !== 'none', useStage = p.kosha === 'stage' && stageOn, bareStage = !koshaOn && stageOn;
  const ax = stageHere && (stageOn || p.section === 'all' || p.section === 'jasmine') ? stageCx : (b.x0 + b.x1) / 2; // everything mirrors about this line
  const groom = env.groom || 'The groom', bride = env.bride || 'The bride';

  // solid things: { x, z, hx, hz, pad } — pad is the free floor a table (with its guests seated) keeps from it
  const solid = [];
  const block = (x, z, w, d, pad = 0.6, kind = '') => { const o = { x, z, hx: w / 2, hz: d / 2, pad, kind }; solid.push(o); return o; };

  // --- the south side: a kosha, the hotel's stage, or a backdrop behind the dance floor
  let front = S; // where the dance floor may begin
  if (koshaOn) {
    if (useStage) { const kd = STAGE.recess + STAGE.out - 0.75; push('d-kosha', ax, S + STAGE.recess - 0.05 - kd / 2, Math.PI, { w: stageW - 0.4, d: kd, h: 0.1, flower: p.flower, sofa: p.sofa, backdrop: 'flowers' }); front = S - STAGE.out - 0.6; }
    else { const kw = Math.min(9, span * 0.6), kd = 4; push('d-kosha', ax, S - kd / 2 - 0.6, Math.PI, { w: kw, d: kd, flower: p.flower, sofa: p.sofa }); front = S - 0.6 - kd - 0.9; block(ax, S - 2.3, kw, 4.6, 0.6); }
  } else if (bareStage) front = S - STAGE.out - 0.6;
  if (stageOn) block(stageCx, S - STAGE.out / 2, stageW, STAGE.out, 0.6);
  const focal = !koshaOn && !stageOn && p.dance > 0 ? p.focal || 'none' : 'none';
  const size = Math.min(p.dance || 0, span * 0.55);
  let df = null;
  if (size > 0) {
    const gap = focal !== 'none' ? 1.85 : koshaOn || stageOn ? 0.4 : 0.7;
    df = { x: ax, z: front - gap - size / 2, w: size, d: size };
    push('d-dance', df.x, df.z, 0, { w: size, d: size, style: p.floor || 'whitegloss', ...(p.raised ? { h: RAISED } : {}) });
    block(df.x, df.z, size, size, 0.75, 'dance');
    if (focal !== 'none') { focalWall(focal, size); block(ax, S - 0.9, focal === 'candles' ? 10.4 : Math.min(size, 9) + 1.3, 1.8, 0.3, 'focal'); }
    if (p.raised) for (const s of [-1, 1]) { const x = df.x + s * (size / 2 + 0.2); push('d-stage', x, df.z - size / 2 + 1.2, s * Math.PI / 2, { w: 1.4, d: 0.38, h: 0.22, style: 'white' }); } // one step up at each front corner
  }
  function focalWall(kind, w) {
    const at = (ref, dx, dz, o = {}) => { const hw = (o.w || 0.6) / 2; if (!SECTIONS_SOUTH(b).some((d) => Math.abs(ax + dx - d.x) < hw + d.w / 2 + 0.1)) push(ref, ax + dx, S - dz, Math.PI, o); }, hw = Math.min(w, 9) / 2, fl = p.flower;
    if (kind === 'candles') {
      at('d-candlewall', 0, 0.58, { w: 1.8, h: 4.4, flower: fl }); for (const s of [-1, 1]) { at('d-candlewall', s * 3.7, 0.58, { w: 1.8, h: 3.8, flower: fl }); at('d-fairycurtain', s * 1.85, 0.4, { w: 1.7, h: 4.2 }); at('d-candles', s * 2.2, 1.2); at('d-candelabra', s * 4.65, 1.4, { h: 1.7, finish: 'gold', flower: fl }); at('d-candles', s * 3.4, 1.4); }
    } else if (kind === 'flowers') {
      at('d-flowerwall', 0, 0.35, { w: 2 * hw - 1, h: 3.2, flower: fl }); at('d-neon', 0, 0.72, { text: env.both || 'Yazan & Jude', w: 2.6, lift: 1.7, stand: 'off' });
      for (const s of [-1, 1]) { at('d-candelabra', s * (hw - 0.1), 0.9, { h: 1.6, finish: 'gold', flower: fl }); at('d-aisleflowers', s * (hw - 1.4), 1.15, { d: 1.2, flower: fl }); at('d-candles', s * (hw - 2.2), 1.3); }
    } else if (kind === 'moon') {
      at('d-fairycurtain', 0, 0.35, { w: 2 * hw, h: 4.6 }); at('d-moon', 0, 0.95, { w: 2.8, flower: fl, finish: 'gold' });
      for (const s of [-1, 1]) { at('d-meadow', s * 2.2, 1.0, { w: 1.4, h: 1.3, flower: fl }); at('d-lanterns', s * 3.15, 1.1, { finish: 'gold', flower: fl }); at('d-candelabra', s * (hw - 0.1), 0.9, { h: 1.7, finish: 'gold', flower: fl }); }
    } else if (kind === 'drape') {
      at('d-drapetie', 0, 0.3, { model: 'drape', style: 'tieback', color: p.drapeColor || 'navy', color2: p.drapeColor2 || 'white', fabric: 'velvet', w: 2 * hw + 1, h: Math.min(5.3, H - 0.4), lights: 'on' });
      for (const s of [-1, 1]) { at('d-meadow', s * (hw - 1.2), 1.0, { w: 1.4, h: 1.2, flower: fl }); at('d-candelabra', s * (hw - 0.1), 1.0, { h: 1.6, finish: 'gold', flower: fl }); at('d-candles', s * (hw - 2.3), 1.2); }
    } else if (kind === 'led') {
      at('d-screen', 0, 0.3, { model: 'ledscreen', w: Math.floor(2 * hw - 1), h: 3.5, lift: 0.8, mount: 'wall' });
      for (const s of [-1, 1]) { at('d-column', s * (hw - 0.05), 0.8, { flower: fl, h: 1.6 }); at('d-aisleflowers', s * (hw - 1.6), 1.0, { d: 1.2, flower: fl }); at('d-candles', s * (hw - 2.6), 1.1); }
    }
  }
  // --- the way in: a catwalk that stops at the dance floor, or a clear aisle
  let rw = null;
  if (p.runway) {
    const w = 2.2, z0 = N + 1.5, z1 = df ? df.z - df.d / 2 : front - 2, len = Math.max(2, z1 - z0);
    rw = { z0, z1, w };
    push('d-runway', ax, z0 + len / 2, 0, { w, d: len, h: p.raised ? RAISED : 0.3, style: p.runwayStyle || 'mirror' });
    block(ax, (N + z1) / 2, w, z1 - N, 0.9, 'walk');
    if (p.columns) for (let z = z0 + 1.6; z < z1 - 1.2; z += 3) for (const s of [-1, 1]) push('d-column', ax + s * (w / 2 + 0.4), z, 0, { flower: p.flower, h: 1.1 });
  } else if (p.openAisle !== false) block(ax, (N + (df ? df.z - df.d / 2 : front - 2)) / 2, span < 16 ? 1.8 : 3, (df ? df.z - df.d / 2 : front - 2) - N, 0, 'walk');
  const open = p.openAisle !== false || !!rw; // a clear way from the doors to the dance floor
  const walkHalf = !open ? -99 : rw ? rw.w / 2 + 0.9 : span < 16 ? 0.9 : 1.5;
  const northClear = (p.aisle ?? 0.7) <= 0.35 ? 1.05 : 1.45; // the strip along the foyer doors
  // --- doors stay free
  const doors = DOORS.filter((d) => d.x > b.x0 - 0.3 && d.x < b.x1 + 0.3);
  const doorDepth = (d) => (d.nz > 0 ? 1.6 : d.w > 2 ? 1.6 : 1.1);
  for (const d of doors) { const q = doorDepth(d); d.nx ? block(d.x + d.nx * q / 2, d.z, q, d.w + 0.8, 0, 'door') : block(d.x, d.z + d.nz * q / 2, d.w + 0.8, q, 0, 'door'); }
  // --- LED screens
  for (const d of p.screens && p.screens !== 'none' && env.screenItems ? env.screenItems(p.screens, { w: p.screenW || 6, h: p.screenH || 3.5 }, { H, b, stageOn, df, koshaOnStage: useStage }) : []) {
    items.push(d); if (d.o.mount !== 'wall' && !(stageOn && d.x > STAGE.x0 && d.x < STAGE.x1 && d.z > S - STAGE.out)) block(d.x, d.z, d.o.w, 1, 0.3);
  }

  // --- things that stand along the walls: each takes the free stretch of wall closest to where it belongs
  const WALLS = [{ k: 'n', r: 0, at: (a, q) => [a, N + q] }, { k: 's', r: Math.PI, at: (a, q) => [a, S - q] }, { k: 'w', r: Math.PI / 2, at: (a, q) => [b.x0 + q, a] }, { k: 'e', r: -Math.PI / 2, at: (a, q) => [b.x1 - q, a] }];
  function wallSpot(w, d, serve, [px, pz], walls = 'nswe') {
    let best = null;
    for (const W of WALLS) {
      if (!walls.includes(W.k)) continue;
      const alongX = W.k === 'n' || W.k === 's', a0 = (alongX ? b.x0 : N) + w / 2 + 0.3, a1 = (alongX ? b.x1 : S) - w / 2 - 0.3, D = d + serve;
      for (let a = a0; a <= a1 + 1e-6; a += 0.2) {
        const [x, z] = W.at(a, 0.15 + d / 2), [cx, cz] = W.at(a, 0.15 + D / 2), hx = alongX ? w / 2 : D / 2, hz = alongX ? D / 2 : w / 2;
        if (solid.some((o) => Math.abs(cx - o.x) < o.hx + hx + 0.15 && Math.abs(cz - o.z) < o.hz + hz + 0.15)) continue;
        const s = Math.hypot(x - px, z - pz);
        if (!best || s < best.s) best = { s, x, z, r: W.r, cx, cz, w: 2 * hx, d: 2 * hz };
      }
    }
    return best;
  }
  const missing = [];
  function station(label, ref, sizes, d, serve, pref, o = {}, walls) {
    for (const w of Array.isArray(sizes) ? sizes : [sizes]) {
      const s = wallSpot(w, d, serve, pref, walls); if (!s) continue;
      push(ref, s.x, s.z, s.r, Array.isArray(sizes) && sizes.length > 1 ? { ...o, w } : o); block(s.cx, s.cz, s.w, s.d, 0.35, 'station'); return s;
    }
    missing.push(label); return null;
  }
  const fromAx = (dx) => Math.max(b.x0 + 1, Math.min(b.x1 - 1, ax + dx));
  const fz = df ? df.z : front - 4, dw = df ? df.w / 2 : 1.5;
  // sound: two stacks beside the dance floor, small columns to reach the far tables
  const wantsSound = p.sound !== undefined ? p.sound : !!p.dj;
  if (p.band) { const s = wallSpot(5, 3, 0.3, [ax - dw - 5, S], 's') || wallSpot(5, 3, 0.3, [ax - dw - 5, S], 'we'); if (s) { push('d-band', s.x, s.z, s.r, { w: 5, d: 3 }); block(s.cx, s.cz, s.w, s.d, 0.5, 'station'); } else missing.push('live band'); }
  if (p.dj) { if (bareStage) push('d-dj', ax, S - 0.9, Math.PI); else station('DJ booth', 'd-dj', 2.1, 0.8, 0.6, [ax + dw + 3.4, S], {}, 's') || station('DJ booth', 'd-dj', 2.1, 0.8, 0.6, [ax + dw + 3, S], {}); }
  if (wantsSound) {
    const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
    for (const s of [-1, 1]) { const q = wallSpot(1.4, 1.4, 0, [ax + s * (Math.max(dw, 4) + 2.7), S], 's'); if (q) { push('d-pa', q.x, q.z, face(q.x, q.z, ax + s * 3, -2)); block(q.cx, q.cz, q.w, q.d, 0.3, 'station'); } }
    if (span > 20) for (const s of [-1, 1]) for (const [dx, wl] of [[span / 2, s < 0 ? 'w' : 'e'], [Math.min(12.4, span / 2 - 3), 's']]) { const q = wallSpot(0.85, 0.85, 0, [ax + s * dx, wl === 's' ? S : 0], wl); if (q) { push('d-colspeaker', q.x, q.z, face(q.x, q.z, ax + s * 9, -4)); block(q.x, q.z, 0.85, 0.85, 0.2, 'station'); } }
  }
  const heads = [];
  if (p.show) for (const [x, z] of [[ax - Math.max(dw, 4) - 1.6, S - 1.5], [ax + Math.max(dw, 4) + 1.6, S - 1.5], [b.x0 + 0.7, N + 0.7], [b.x1 - 0.7, N + 0.7]]) {
    if (solid.some((o) => o.kind !== 'focal' && Math.abs(x - o.x) < o.hx + 0.35 && Math.abs(z - o.z) < o.hz + 0.35)) continue;
    push('d-movinghead', x, z, Math.atan2(ax - x, fz - z), { beam: p.uplightColor && p.uplightColor !== '#ffb36b' ? p.uplightColor : '#ffe2b0' }); block(x, z, 0.65, 0.65, 0.2, 'station'); heads.push(items[items.length - 1]);
  }
  // the welcome: sign, seating chart and gifts by the first doors; the photo corner by the last
  const west = b.x0 + 1.4, east = b.x1 - 1.4;
  if (p.easel) station('welcome sign', 'd-easel', 0.9, 0.7, 0.5, [west + 2, N], { text: env.both || 'Yazan & Jude' }, 'nw');
  if (p.seatchart) station('seating chart', 'd-seatchart', 1.3, 0.7, 0.9, [west + 3.5, N], { flower: p.flower }, 'nw');
  if (p.gift) station('gift table', 'd-giftbox', 0.9, 0.6, 0.6, [west, N + 1.5], { flower: p.flower }, 'nw');
  if (p.photo) station('photo corner', 'd-photobooth', 3, 0.5, 1.8, [east, N + 2], { flower: p.flower }, 'ne');
  // food and drink: buffets at the far ends and near the kitchen door, one for about 120 guests
  if (p.buffet) { const n = Math.min(4, Math.max(1, Math.ceil(p.guests / 120))); for (let i = 0; i < n; i++) if (!station('a buffet', 'd-buffet', [6, 5, 4, 3], 0.9, 1.1, [i % 2 ? west : east, i < 2 ? 4 : -4])) break; }
  if (p.dessert) station('dessert table', 'd-dessert', [3, 2.4], 0.95, 0.9, [ax - dw - 5, S], { flower: p.flower });
  if (p.bar) station('juice bar', 'd-juice', 2.4, 0.9, 1, [east, 0]);
  if (p.coffee) station('coffee corner', 'd-coffee', 1.8, 0.9, 0.9, [west, -2]);
  if (p.kids) station('kids’ corner', 'd-kids', 2.4, 2.2, 0.3, [west, -4]);
  // the cake: beside the dance floor where everyone sees it cut
  const cakes = p.cake && df ? [[df.x + dw + 1.35, df.z - df.d / 2 - 0.4], [df.x - dw - 1.35, df.z - df.d / 2 - 0.4], [df.x + dw + 1.4, S - 1.1], [df.x - dw - 1.4, S - 1.1]] : [];

  // --- families: one long table each, on the two sides of the dance floor
  const chairsAt = {}; // chair id -> how many
  const dress = (it, seats, i, tall) => { chairsAt[p.chair] = (chairsAt[p.chair] || 0) + seats; let cp = p.centerpiece; if (cp === 'mix') cp = tall ? 'high' : i % 3 ? 'low' : 'candles'; return { chair: p.chair, ...(p.chairSeat ? { chairSeat: p.chairSeat } : {}), cloth: p.cloth, clothColor: p.clothColor, charger: p.charger, glass: p.glass, centerpiece: cp, flower: p.flower, runner: p.runner || 'none' }; };
  const longRef = byId[p.table2] && byId[p.table2].cat === 'dining' && isLong(p.table2) ? p.table2 : isLong(p.table) ? p.table : LONG_DEFAULT;
  const tables = []; // { ref, x, z, r, o, seats, hx, hz }
  let famSeats = 0;
  if (p.family > 0 && df) {
    const per = Math.min(24, Math.round(p.family / 2) * 2), L = Math.max(2.4, per * 0.3), rx = 0.6 + CHAIR, rz = L / 2 + 0.55;
    const x = dw + 1.5 + rx, z = Math.min(df.z, (koshaOn || stageOn ? front : S - (p.show || wantsSound ? 1.95 : 0.9)) - rz);
    if (ax - x - rx > b.x0 + 0.5) for (const s of [-1, 1]) {
      const o = { ...dress(byId[longRef], per, 0, false), w: L, d: 1.2, seats: per, centerpiece: p.centerpiece === 'none' ? 'none' : 'garland' };
      tables.push({ ref: longRef, x: ax + s * x, z, r: -s * Math.PI / 2, o, seats: per, hx: rx, hz: rz, family: true });
      block(ax + s * x, z, 2 * rx, 2 * rz, 0.9, 'table'); famSeats += per;
      const e = z - rz - 0.55; push('d-easel', ax + s * (x + 0.7), e, 0 + Math.PI, { text: `${s < 0 ? groom : bride}’s Family` }); push('d-column', ax + s * (x - 0.6), e, 0, { h: 1.4, flower: p.flower }); block(ax + s * x, e, 2.2, 0.9, 0.2, 'station');
    } else missing.push('family tables');
  }
  for (const c of cakes) if (!solid.some((o) => o.kind !== 'dance' && Math.abs(c[0] - o.x) < o.hx + 0.75 && Math.abs(c[1] - o.z) < o.hz + 0.75)) { push('d-cake', c[0], c[1], Math.atan2(ax - c[0], df.z - c[1])); block(c[0], c[1], 1.1, 1.1, 0.4, 'station'); break; }
  if (p.cake && df && !items.some((d) => d.ref === 'd-cake')) station('cake table', 'd-cake', 1.1, 1.1, 0.6, [ax + dw + 2, S]);
  // above the dance floor
  if (df && p.above && p.above !== 'none') {
    const w = df.w;
    if (p.above === 'truss' || p.above === 'light') push(p.above === 'truss' ? 'd-dancetruss' : 'd-dancetrusslight', df.x, df.z, 0, { w: w + 1, d: df.d + 1, h: 4.6, flowers: p.flower });
    else if (p.above === 'cloud') { push('d-flowercloud', df.x, df.z, 0, { w: r1(w * 0.72), d: r1(df.d * 0.6), drop: 1.3, flower: p.flower }); }
    else if (p.above === 'hoops') for (const [x, z, s] of [[0, 0, 2.6], [-0.3, 0.2, 1.8], [0.3, 0.2, 1.8], [-0.28, -0.26, 1.6], [0.28, -0.26, 1.6]]) push('d-hoop', df.x + x * w, df.z + z * w, 0, { w: s, drop: s > 2 ? 1.5 : 1.9, flower: p.flower, finish: 'gold', lights: 'on' });
    else if (p.above === 'chandeliers') for (const [x, z, s] of [[0, 0, 2.4], [-0.3, -0.3, 1.5], [0.3, -0.3, 1.5], [-0.3, 0.3, 1.5], [0.3, 0.3, 1.5]]) push('d-chandelier', df.x + x * w, df.z + z * w, 0, { w: s, drop: s > 2 ? 1.9 : 1.6, style: 'crystal', finish: 'gold' });
  }

  // --- tables
  // free floor for a table whose middle is (x, z) and which reaches hx / hz with its guests seated
  const margin = (p.aisle ?? 0.7) <= 0.35 ? 0.5 : 0.7;
  const free = (x, z, hx, hz, more, upTo = solid.length) => {
    if (x - hx < b.x0 + margin - 1e-6 || x + hx > b.x1 - margin + 1e-6 || z - hz < N + northClear - 1e-6 || z + hz > S - margin + 1e-6) return false;
    for (let i = 0; i < upTo; i++) { const o = solid[i], q = o.pad + (o.kind === 'door' || o.kind === 'walk' ? 0 : more); if (Math.abs(x - o.x) < o.hx + hx + q - 1e-6 && Math.abs(z - o.z) < o.hz + hz + q - 1e-6) return false; }
    return true;
  };
  const toFloor = (x, z) => Math.hypot(Math.max(0, Math.abs(x - ax) - dw), Math.max(0, Math.abs(z - fz) - (df ? df.d / 2 : 0))); // how far guests are from the dancing
  const nearScore = (x, z) => toFloor(x, z) + 0.12 * Math.abs(x - ax);
  // Tries every sensible grid (spacing, offset, straight or staggered, or curved rows) and returns the best spots.
  function arrange({ hx, hz, need, gap, round, curved, score = nearScore, pair = true, wide = 1.1 }) {
    if (need <= 0) return { spots: [], extra: 0 };
    const gaps = []; for (let g = wide; g >= -1e-6; g -= g > 0.45 ? 0.15 : 0.1) gaps.push(Math.max(0, g));
    const base = solid.length; let most = null;
    const tryAt = (extra, pts) => { // pts: positions right of the middle line, [dx, z]
      const groups = [];
      for (const [dx, z] of pts) {
        const L = free(ax - dx, z, hx, hz, extra * 0.6, base), R = free(ax + dx, z, hx, hz, extra * 0.6, base);
        if (dx < 0.01) { if (L) groups.push({ s: score(ax, z), at: [[ax, z]] }); } // on the middle line
        else if (L && R && pair) groups.push({ s: score(ax + dx, z), at: [[ax - dx, z], [ax + dx, z]] });
        else if (!pair) { if (L) groups.push({ s: score(ax - dx, z), at: [[ax - dx, z]] }); if (R) groups.push({ s: score(ax + dx, z), at: [[ax + dx, z]] }); }
      }
      groups.sort((a, c) => a.s - c.s || a.at[0][1] - c.at[0][1]);
      const spots = []; let sum = 0;
      for (const g of groups) { if (spots.length >= need) break; spots.push(...g.at); sum += g.s * g.at.length; }
      if (!spots.length) return null;
      const P = (Math.max(hx, hz) * 2 + gap + extra) * 1.2;
      const alone = spots.filter((a) => !spots.some((c) => c !== a && Math.hypot(c[0] - a[0], c[1] - a[1]) < P)).length;
      return { spots, extra, cost: sum / spots.length + alone * 0.8 };
    };
    for (const extra of gaps) {
      let best = null;
      const g = gap + extra, px = 2 * hx + g, pz = 2 * hz + g, consider = (pts) => { const t = tryAt(extra, pts); if (!t) return; if (!most || t.spots.length > most.spots.length) most = t; if (t.spots.length >= need && (!best || t.cost < best.cost)) best = t; };
      const x0 = Math.max(open ? px / 2 : 0, walkHalf + hx + 0.02), za = N + northClear + hz, zb = S - margin - hz;
      if (curved) {
        for (let k = 0; k < 10; k++) for (const tight of [0, 0.5]) {
          const pts = [], R0 = dw + 0.75 + hx + k * px / 10;
          for (let j = 0; j < 8; j++) {
            const R = R0 + j * px, step = 2 * Math.asin(Math.min(1, px / 2 / R)); let a = Math.asin(Math.min(1, x0 / R)) + (j % 2 ? tight * step : 0);
            for (; a < Math.PI * 0.8; a += step) { const z = fz - R * Math.cos(a); if (z >= za - 1e-6 && z <= zb + 1e-6) pts.push([R * Math.sin(a), z]); }
          }
          consider(pts);
        }
      } else for (const stag of round ? [true, false] : [false]) {
        const dz = stag ? Math.sqrt(Math.max(pz * pz - px * px / 4, pz * pz * 0.7)) : pz;
        for (let u = 0; u < 6; u++) for (let v = 0; v < (open ? (stag ? 4 : 3) : 2); v++) for (const odd of stag ? [0, 1] : [0]) {
          const pts = [];
          for (let j = 0, z = za + u * dz / 6; z <= zb + 1e-6; z += dz, j++) for (let x = x0 + v * px / (open ? 4 : 2) + (stag && (j + odd) & 1 ? px / 2 : 0); x < span; x += px) pts.push([x, z]);
          consider(pts);
        }
      }
      if (best) return best;
    }
    return most || { spots: [], extra: 0 };
  }
  // the tables a grid could not place: any other free spot, both sides alike first
  function squeeze({ hx, hz, need, gap, placed, score = nearScore }) {
    const out = [], ok = (x, z) => free(x, z, hx, hz, 0) && ![...placed, ...out].some(([a, c]) => Math.abs(a - x) < 2 * hx + gap && Math.abs(c - z) < 2 * hz + gap);
    const cand = [];
    for (let x = Math.max(hx, hx + walkHalf); x < span; x += 0.2) for (let z = N + northClear + hz; z <= S - margin - hz + 1e-6; z += 0.2) cand.push([x, z, score(ax + x, z)]);
    cand.sort((a, c) => a[2] - c[2]);
    for (const both of [true, false]) for (const [x, z] of cand) {
      if (out.length >= need) return out;
      const L = ok(ax - x, z), R = ok(ax + x, z);
      if (L && R) out.push([ax - x, z], [ax + x, z]); else if (!both) { if (L) out.push([ax - x, z]); else if (R) out.push([ax + x, z]); }
    }
    return out;
  }
  const gap = p.aisle ?? 0.7, gapsUsed = [];
  function place(spec) { // spec: { ref, need, turned, seats, w, d, round, curved, score, make, wide }
    const best = [];
    for (const turned of spec.turns || [false]) {
      const [w, d] = turned ? [spec.d, spec.w] : [spec.w, spec.d], hx = w / 2 + spec.reach, hz = d / 2 + spec.reach;
      const q = arrange({ ...spec, hx, hz, gap: spec.gap ?? gap }); best.push({ ...q, turned, hx, hz });
    }
    best.sort((a, c) => Math.min(c.spots.length, spec.need) - Math.min(a.spots.length, spec.need) || c.extra - a.extra || (a.cost || 0) - (c.cost || 0));
    const B = best[0]; let spots = B.spots;
    if (spots.length < spec.need) { spots = [...spots, ...squeeze({ hx: B.hx, hz: B.hz, need: spec.need - spots.length, gap: Math.max(0.3, (spec.gap ?? gap) - 0.1), placed: spots, score: spec.score })]; }
    if (B.spots.length && !spec.high) gapsUsed.push((spec.gap ?? gap) + B.extra);
    for (const [x, z] of spots) block(x, z, 2 * B.hx, 2 * B.hz, Math.max(0.3, spec.pad ?? gap), 'table');
    return { ...B, spots };
  }
  // the friends' high tables with stools
  const friends = Math.max(0, Math.min(Math.round(p.friends || 0), p.guests - famSeats)), per = Math.max(1, Math.min(8, Math.round(p.friendsPer || 4))), needF = Math.ceil(friends / per);
  const high = []; let friendSeats = 0;
  if (needF) {
    const fref = byId[p.friendsTable] && byId[p.friendsTable].opts.model === 'table' ? p.friendsTable : 'p27-05', [w, d] = tableSize(byId[fref].opts);
    const E = { west: (x) => x - b.x0, east: (x) => b.x1 - x, both: (x) => Math.min(x - b.x0, b.x1 - x), back: (x, z) => 3 * (z - Z0) + 0.12 * Math.abs(x - ax) }[p.friendsAt];
    const one = p.friendsAt === 'west' || p.friendsAt === 'east';
    const q = place({ ref: fref, need: needF, w, d, reach: 0.58, round: true, gap: 0.6, pair: !one, wide: 0.2, pad: 0.6, high: true, score: E ? (x, z) => E(x, z) + (p.friendsAt === 'back' ? 0 : 0.15 * Math.abs(z)) : (x, z) => toFloor(x, z) + 0.35 * Math.max(0, fz - (df ? df.d / 2 : 0) - z) });
    let left = friends;
    for (const [x, z] of q.spots) { const k = Math.max(0, Math.min(per, left)); left -= k; friendSeats += k; high.push({ ref: fref, x, z, o: k ? { stools: k, stool: byId[p.friendsStool] ? p.friendsStool : STOOL_DEFAULT } : {} }); }
  }
  // dining tables: long ones first (they take the places by the dance floor), then the others
  const style = STYLES[p.style] ? p.style : 'same';
  const main = style === 'long' ? longRef : byId[p.table] ? p.table : 'p05-01', baseO = byId[main].opts;
  const sized = baseO.shape === 'round' && p.size ? { w: p.size, d: p.size } : {};
  const spec = (ref, o0) => { const bo = { ...byId[ref].opts, ...o0 }, [w, d] = tableSize(bo), long = isLong(ref); return { ref, w, d, round: bo.shape === 'round', turns: long ? [true, false] : [false], reach: CHAIR, seats: p.seats ? (ref === main ? p.seats : Math.min(p.seats, defaultSeats(bo))) : defaultSeats(bo), over: o0 }; };
  let rest = Math.max(0, p.guests - famSeats - friendSeats);
  const put = (sp, need, curved) => {
    const q = place({ ...sp, need, curved });
    q.spots.forEach(([x, z], i) => { const tall = Math.round(x * 7.3 + z * 3.1 + 1000) % 2 === 0; tables.push({ ref: sp.ref, x, z, r: q.turned ? Math.PI / 2 : 0, seats: sp.seats, hx: q.hx, hz: q.hz, i, tall, sp }); });
    rest -= q.spots.length * sp.seats; return q.spots.length;
  };
  let need = 0;
  if (style === 'mixed' && !isLong(main)) {
    const L = spec(longRef, {}), n = 2 * Math.max(1, Math.round((rest * (p.share || 0.36)) / L.seats / 2)); need += put(L, n, false);
  }
  const M = spec(main, sized), nMain = Math.ceil(Math.max(0, rest) / Math.max(1, M.seats)); need += nMain;
  const done = nMain ? put(M, nMain, style === 'arc' && !isLong(main)) : 0;
  // tall and low centrepieces in turn: neighbours never match
  const plain = tables.filter((t) => !t.family), lvl = new Map();
  for (const t of plain) { const near = plain.filter((u) => u !== t && lvl.has(u)).sort((a, c) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(c.x - t.x, c.z - t.z)).slice(0, 2); const m = plain.find((u) => u !== t && lvl.has(u) && Math.abs(u.z - t.z) < 0.01 && Math.abs(u.x + t.x - 2 * ax) < 0.01); lvl.set(t, m ? lvl.get(m) : near.length ? !lvl.get(near[0]) : true); }
  // numbered from the dance floor outwards, left and right in turn
  let n = 1, i = 0; const famIds = new Set();
  tables.sort((a, c) => (c.family ? 1 : 0) - (a.family ? 1 : 0) || toFloor(a.x, a.z) - toFloor(c.x, c.z) || a.x - c.x);
  for (const t of tables) { const o = t.family ? t.o : { ...(t.sp.over || {}), ...(p.seats ? { seats: t.seats } : {}), ...dress(byId[t.ref], t.seats, i++, lvl.get(t)) }; const d = push(t.ref, t.x, t.z, t.r, o); d.n = n++; if (t.family) famIds.add(d.id); }
  for (const h of high) push(h.ref, h.x, h.z, 0, h.o);

  // with every table in place: a light that stands a little close to a door moves to a spot nearby that is really free
  for (const h of heads) {
    const foot = { w: 0.65, d: 0.65 }, zones = doors.map((d) => doorZone(d)), out = () => outline({ ...h, foot }), inWay = () => zones.some((z) => space(z, out()) < -0.02);
    if (!inWay()) continue;
    const near = items.filter((d) => d !== h && Math.hypot(d.x - h.x, d.z - h.z) < 6).map((d) => { const it = byId[d.ref]; return { ...d, foot: compose({ ...(it.cat === 'dining' ? { dining: true } : {}), ...it.opts, ...d.o }).foot }; }).filter((d) => d.foot).map((d) => outline(d));
    const x = h.x, z = h.z, r = h.r, s = Math.sign(x - ax) || 1; let ok = false;
    for (const [dx, dz] of [[0, -0.2], [0, -0.3], [-0.2, -0.2], [-0.3, -0.3], [-0.5, -0.3], [0.2, -0.2], [-0.7, -0.4], [-0.9, -0.8], [-0.9, -1.2]]) { h.x = x + s * dx; h.z = z + dz; h.r = Math.atan2(ax - h.x, fz - h.z); if (!inWay() && !near.some((o) => space(o, out()) < 0.05)) { ok = true; break; } }
    if (!ok) { h.x = x; h.z = z; h.r = r; }
  }
  // --- uplights and draping
  if (p.uplights) {
    const step = 3.3, clash = (x, z) => items.some((d) => d.ref !== 'd-uplight' && Math.abs(d.x - x) < 0.45 && Math.abs(d.z - z) < 0.45);
    // a light never stands in a doorway: it slides along the wall to the nearest side of the door
    const up = (x, z, side) => {
      const at = side ? z : x, on = doors.filter((d) => (side ? d.nx === side : d.nz === 1)), hit = (q) => on.find((d) => Math.abs(q - (side ? d.z : d.x)) < d.w / 2 + 0.2), d0 = hit(at);
      const spots = d0 ? [-1, 1].map((s) => (side ? d0.z : d0.x) + s * (d0.w / 2 + 0.25)).sort((a, b) => Math.abs(a - at) - Math.abs(b - at)) : [at];
      for (const q of spots) { const X = side ? x : q, Z = side ? q : z; if (hit(q) || clash(X, Z) || items.some((d) => d.ref === 'd-uplight' && Math.hypot(d.x - X, d.z - Z) < 1)) continue; push('d-uplight', X, Z, 0, { color: p.uplightColor }); return; }
    };
    for (let x = b.x0 + 1.6; x < b.x1 - 1; x += step) up(x, N + 0.4);
    for (let z = N + 3; z < S - 3; z += step) { if (b.x0 <= X0 + 0.1) up(b.x0 + 0.4, z, 1); if (b.x1 >= -X0 - 0.1) up(b.x1 - 0.4, z, -1); }
  }
  drapes(p, { push, b, H, trays: env.trays || [], stageOn, stageHere, stageW, stageCx, focal });

  // --- what a planner would tell you
  const seatsTotal = tables.reduce((a, t) => a + t.seats, 0) + friendSeats, dist = tables.map((t) => toFloor(t.x, t.z));
  const clear = gapsUsed.length ? Math.min(...gapsUsed) : gap;
  const chairs = tables.reduce((a, t) => a + t.seats, 0);
  if (done >= nMain) notes.push(`About ${clear.toFixed(1)} m to walk between tables when everyone is seated.`);
  const spare = seatsTotal - p.guests; if (spare >= 8 && done >= nMain) notes.push(`${spare} spare seats, so both sides of the room match.`);
  const rec = Math.round(Math.sqrt(p.guests * 0.2));
  if (p.dance > 0 && size < rec - 0.5) notes.push(`For ${p.guests} guests a dance floor of about ${rec} × ${rec} m is comfortable; this one is ${r1(size)} × ${r1(size)} m.`);
  for (const [id, q] of [[p.chair, chairs], [p.charger, chairs], [p.glass, chairs * 2]]) {
    const it = byId[id]; if (!it || !it.stock || it.stock >= q) continue;
    const alt = similarInStock(id, q); notes.push(`Only ${it.stock} of “${it.name}” in stock and this plan needs ${q}.${alt ? ` Closest match with enough: “${alt.name}”.` : ''}`);
  }
  if (missing.length) notes.push(`No free wall was left for: ${[...new Set(missing)].join(', ')}.`);
  return { items, tables: tables.length, need: need + (famSeats ? 2 : 0), seats: M.seats, seatsTotal, friends, friendSeats, friendTables: high.length, friendNeed: needF, per, notes, clear,
    far: dist.length ? Math.max(...dist) : 0, close: dist.length ? dist.filter((d) => d <= 8).length / dist.length : 0, style, missing: missing.length, famIds, bounds: b, done: seatsTotal >= p.guests && friendSeats >= friends };
}

function drapes(p, { push, b, H, trays, stageOn, stageHere, stageW, stageCx, focal }) {
  const drp = p.draping || 'none'; if (drp === 'none') return;
  const N = Z0, S = -Z0, col = p.drapeColor || 'navy', col2 = p.drapeColor2 || 'white';
  const wallStyle = p.drapeStyle && p.drapeStyle !== 'curved' ? p.drapeStyle : 'swag';
  if (stageOn) push('d-drapetie', stageCx, S + STAGE.recess - 0.15, Math.PI, { model: 'drape', style: p.drapeStyle === 'curved' ? 'straight' : 'tieback', color: col, color2: col2, fabric: 'velvet', w: stageW - 0.3, h: H - STAGE.h - 0.25, lights: 'on' });
  else if (stageHere && focal !== 'drape') push('d-drapetie', stageCx, S - 0.15, Math.PI, { model: 'drape', style: p.drapeStyle === 'curved' ? 'straight' : 'tieback', color: col, color2: col2, fabric: 'velvet', w: 10.1, h: Math.min(5.5, H - 0.25), lights: 'on' });
  if (drp === 'walls' || drp === 'full') {
    const o = { model: 'drape', style: wallStyle, color: col, color2: col2, fabric: p.drapeFabric || 'satin', h: H - 0.3, lights: p.drapeLights ? 'on' : 'off' };
    // free stretches of a wall between a0 and a1, keeping 0.5 m clear of each opening
    const runs = (a0, a1, holes) => {
      let open = [[a0, a1]];
      for (const [c, hw] of holes) open = open.flatMap(([x, y]) => [[x, Math.min(y, c - hw)], [Math.max(x, c + hw), y]]).filter(([x, y]) => y - x > 0.01);
      return open.filter(([x, y]) => y - x >= 1.4);
    };
    const fill = (a0, a1, holes, at) => { for (const [x, y] of runs(a0, a1, holes)) { const n = Math.ceil((y - x) / 6.5), wd = (y - x) / n; for (let i = 0; i < n; i++) at(x + wd * (i + 0.5), wd - 0.04); } };
    const doorsOn = (f) => DOORS.filter(f).map((d) => [d.nz ? d.x : d.z, d.w / 2 + 0.5]);
    fill(b.x0 + 0.3, b.x1 - 0.3, doorsOn((d) => d.nz === 1), (a, wd) => push('d-drape', a, N + 0.22, 0, { ...o, w: wd }));
    const south = doorsOn((d) => d.nz === -1); if (stageHere) south.push([stageCx, (stageOn ? stageW : 10.1) / 2 + 0.3]);
    fill(b.x0 + 0.3, b.x1 - 0.3, south, (a, wd) => push('d-drape', a, S - 0.22, Math.PI, { ...o, w: wd }));
    const west = b.x0 <= X0 + 0.1, east = b.x1 >= -X0 - 0.1;
    fill(N + 0.3, S - 0.3, west ? doorsOn((d) => d.nx === 1) : [], (a, wd) => push('d-drape', b.x0 + 0.22, a, Math.PI / 2, { ...o, w: wd }));
    fill(N + 0.3, S - 0.3, east ? doorsOn((d) => d.nx === -1) : [], (a, wd) => push('d-drape', b.x1 - 0.22, a, -Math.PI / 2, { ...o, w: wd }));
  }
  if (drp === 'ceiling' || drp === 'full') {
    const st = p.ceilStyle || 'swags', big = st === 'border';
    for (const t of trays) if (t.cx >= b.x0 && t.cx <= b.x1) push('d-ceildrape', t.cx, 0, 0, { model: 'ceildrape', style: st, color: col, fabric: 'chiffon', w: big ? t.tw + 2.4 : t.tw - 0.4, d: big ? t.td + 2.4 : t.td - 0.4, h: H - 0.35, ring: st === 'canopy' ? 1.7 : undefined, lights: 'on' });
  }
}

// ---------------------------------------------------------------- a plan that fits
// When the guests do not fit as asked, small changes are tried in the order a planner would: tables a little closer,
// more seats at each table, a smaller dance floor. The result says what was changed.
export function planLayout(p, env) {
  let best = build(p, env);
  best.used = p; best.changes = [];
  if (best.done || p.adapt === false) return best;
  const missing = (r) => Math.max(0, p.guests - r.seatsTotal) + Math.max(0, r.friends - r.friendSeats);
  let q = { ...p }; const changes = [], tb = byId[p.style === 'long' ? p.table2 || p.table : p.table], o = tb ? tb.opts : {};
  const steps = [], small = (SECTIONS[p.section] || SECTIONS.all), span = small.x1 - small.x0, narrow = span < 28;
  if ((p.aisle ?? 0.7) > 0.5) steps.push([{ aisle: 0.5 }, 'tables stand a little closer together', 'aisle']);
  if (p.style === 'mixed') steps.push([{ share: 0.2 }, 'fewer long tables', 'share']);
  if (narrow && p.runway) steps.push([{ runway: false, columns: false }, 'an open aisle instead of the catwalk']);
  if (span < 16) steps.push([{ runway: false, columns: false, openAisle: false }, 'tables across the whole width, without a middle aisle']);
  if (o.shape === 'round' && p.style !== 'long') { const w = p.size || o.w || 1.8, s = p.seats || defaultSeats({ ...o, w, d: w }), most = w >= 1.95 ? 12 : w >= 1.75 ? 10 : 8; if (s < most) steps.push([{ seats: most }, `${most} seats at each table instead of ${s}`, 'seats']); }
  if ((p.aisle ?? 0.7) > 0.3) steps.push([{ aisle: 0.3 }, 'tables stand close together', 'aisle']);
  if (o.shape === 'round' && p.style !== 'long' && !o.hole && (p.size || o.w || 1.8) < 1.95) steps.push([{ size: 2, seats: 12 }, '2.0 m tables with 12 seats', 'seats']);
  for (const d of [1, 2, 3]) if ((p.dance || 0) - d >= 5) steps.push([{ dance: p.dance - d }, `the dance floor is ${p.dance - d} × ${p.dance - d} m instead of ${p.dance} × ${p.dance} m`, 'dance']);
  for (const [patch, text, key] of steps) {
    q = { ...q, ...patch }; const at = key ? changes.findIndex((c) => c[0] === key) : -1; if (at >= 0) changes.splice(at, 1); changes.push([key || text, text]);
    const r = build(q, env);
    if (missing(r) < missing(best)) { best = r; best.used = q; best.changes = changes.map((c) => c[1]); }
    if (r.done) break;
  }
  return best;
}
// The same wishes in every arrangement style, best first: everyone seated, then room to walk, then closeness to the dancing.
export const stylesFor = (p) => Object.keys(STYLES).filter((s) => !((s === 'arc' || s === 'mixed') && isLong(p.table)));
export function scorePlan(p, style, env) {
  const plan = planLayout({ ...p, style }, env), short = Math.max(0, p.guests - plan.seatsTotal);
  return { style, plan, score: -short * 3 - plan.changes.length * 6 + 20 * Math.min(1.5, plan.clear) - 1.2 * plan.far + 20 * plan.close - 2 * plan.missing };
}
export function compareStyles(p, env) {
  const out = stylesFor(p).map((s) => scorePlan(p, s, env)), top = Math.max(...out.map((x) => x.score));
  for (const x of out) x.best = x.score === top;
  return out;
}

// ---------------------------------------------------------------- a small drawing of a plan
export function planSvg(plan, { width = 220, color = {} } = {}) {
  const b = plan.bounds, pad = 0.4, W = b.x1 - b.x0 + 2 * pad, D = -2 * Z0 + 2 * pad, f = (n) => Math.round(n * 100) / 100, out = [];
  const C = { floor: '#f4eee3', wall: '#b9a98d', dance: '#ffffff', walk: '#e8d9b8', table: '#8a6f45', long: '#a37c3d', high: '#3f6f8f', thing: '#c98f7a', family: '#b0303f', ...color };
  const rect = (x, z, w, d, r, fill, extra = '') => out.push(`<rect x="${f(x - w / 2)}" y="${f(z - d / 2)}" width="${f(w)}" height="${f(d)}" ${r ? `transform="rotate(${f(-r * 180 / Math.PI)} ${f(x)} ${f(z)})"` : ''} fill="${fill}" ${extra}/>`);
  for (const d of plan.items) {
    const it = byId[d.ref]; if (!it) continue; const o = { ...it.opts, ...d.o }, m = o.model;
    if (m === 'dancefloor') rect(d.x, d.z, o.w, o.d, 0, C.dance, 'stroke="#b8913f" stroke-width=".12"');
    else if (m === 'runway') rect(d.x, d.z, o.w, o.d, 0, C.walk);
    else if (m === 'kosha') rect(d.x, d.z, o.w, o.d, d.r, '#d9b46a');
    else if (it.cat === 'dining') { const [w, h] = tableSize(o); o.shape === 'round' ? out.push(`<circle cx="${f(d.x)}" cy="${f(d.z)}" r="${f(w / 2)}" fill="${C.table}"/><circle cx="${f(d.x)}" cy="${f(d.z)}" r="${f(w / 2 + 0.34)}" fill="none" stroke="${C.table}" stroke-width=".3" stroke-dasharray=".38 .3"/>`) : rect(d.x, d.z, w, h, d.r, plan.famIds && plan.famIds.has(d.id) ? C.family : C.long, `stroke="${C.long}" stroke-opacity=".35" stroke-width=".7"`); }
    else if (it.cat === 'cocktail') { const [w, h] = tableSize(o); rect(d.x, d.z, Math.max(0.8, w), Math.max(0.6, h), d.r, C.high, 'rx=".2"'); }
    else if (['buffet', 'dj', 'band', 'dessert', 'juice', 'coffee', 'cake', 'flowerwall', 'photobooth', 'kids', 'giftbox', 'seatchart', 'easel', 'candlewall', 'ledscreen'].includes(m)) rect(d.x, d.z, m === 'kids' ? 2 : m === 'band' ? 5 : Math.max(0.7, o.w || (m === 'dj' ? 2 : m === 'coffee' ? 1.6 : 0.8)), m === 'kids' ? 2 : m === 'band' ? 3 : 0.7, d.r, C.thing);
  }
  const doors = DOORS.filter((d) => d.x > b.x0 - 0.3 && d.x < b.x1 + 0.3).map((d) => d.nx ? `<rect x="${f(d.x - 0.15)}" y="${f(d.z - d.w / 2)}" width=".3" height="${d.w}" fill="#fff"/>` : `<rect x="${f(d.x - d.w / 2)}" y="${f(d.z - 0.15)}" width="${d.w}" height=".3" fill="#fff"/>`).join('');
  return `<svg viewBox="${f(b.x0 - pad)} ${f(Z0 - pad)} ${f(W)} ${f(D)}" width="${width}" role="img" aria-label="Plan drawing"><rect x="${f(b.x0)}" y="${f(Z0)}" width="${f(b.x1 - b.x0)}" height="${f(-2 * Z0)}" fill="${C.floor}" stroke="${C.wall}" stroke-width=".25"/>${doors}${out.join('')}</svg>`;
}
