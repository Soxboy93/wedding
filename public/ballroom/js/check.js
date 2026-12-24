// The plan check: measures a design the way a wedding planner would before the setup crew arrives.
// It works on plain footprints (no 3D, no page), so it can also run in tests.
//   P = { x, z, r, y, foot, top, o, id, name, n, seats, table }   env = { b: {x0,x1}, z0, doors, guests, stock }
const CELL = 0.1, PAD = 1, r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const HANGING = new Set(['ceildrape', 'chandelier', 'flowercloud', 'hoop', 'greenery', 'lanternsky', 'mirrorball', 'dancetruss']);
const FLAT = new Set(['petals', 'carpet', 'lowfog', 'charger', 'glass', 'tableware']); // guests walk over these
const SOFT = new Set(['drape', 'uplight', 'fairycurtain', 'neon', 'parlight', 'candles']); // against a wall or tiny: not in anyone's way
const SMALL = new Set(['uplight', 'candles']); // tiny, but a trip hazard in a doorway
const PLATFORM = new Set(['dancefloor', 'runway', 'riser', 'kosha']);
const DECOR = new Set(['column', 'candles', 'candlewall', 'tree', 'flowerwall', 'arch', 'movinghead', 'speaker', 'uplight', 'drape', 'easel', 'cake', 'dj', 'ledscreen', 'giftbox', 'meadow', 'hedge']);
export const NEED = { easy: 0.9, tight: 0.6, seat: 0.3, door: 1.2, serve: 0.75 };
const list = (a) => (a.length < 2 ? a.join('') : a.length > 6 ? `${a.slice(0, 6).join(', ')} and ${a.length - 6} more` : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

// ---------------------------------------------------------------- shapes
export function outline(p, grow = 0) { // footprint as a polygon in room coordinates
  const f = p.foot, hx = f.w / 2 + grow, hz = f.d / 2 + grow, cz = f.cz || 0, c = Math.cos(p.r || 0), s = Math.sin(p.r || 0);
  const pts = f.shape === 'round' ? Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2; return [Math.sin(a) * hx, Math.cos(a) * hz + cz]; }) : [[-hx, cz - hz], [hx, cz - hz], [hx, cz + hz], [-hx, cz + hz]];
  return pts.map(([x, z]) => [p.x + x * c + z * s, p.z - x * s + z * c]);
}
const segDist = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
export function gap(A, B) { // space between two outlines; below zero when they overlap (how deep)
  let deep = -Infinity;
  for (const [P, Q] of [[A, B], [B, A]]) for (let i = 0; i < P.length; i++) {
    const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % P.length]; let nx = z1 - z0, nz = x0 - x1; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, z] of P) { const q = x * nx + z * nz; a0 = Math.min(a0, q); a1 = Math.max(a1, q); }
    for (const [x, z] of Q) { const q = x * nx + z * nz; b0 = Math.min(b0, q); b1 = Math.max(b1, q); }
    deep = Math.max(deep, b0 - a1, a0 - b1);
  }
  if (deep <= 0) return deep;
  let d = Infinity;
  for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < Q.length; i++) d = Math.min(d, segDist(p, Q[i], Q[(i + 1) % Q.length]));
  return d;
}
const near = (a, b, m = 0) => { const R = (p) => Math.hypot(p.foot.w, p.foot.d) / 2 + Math.abs(p.foot.cz || 0); return Math.hypot(a.x - b.x, a.z - b.z) < R(a) + R(b) + m; };

// ---------------------------------------------------------------- the floor as a grid
// Distance from every free cell to the nearest obstacle, in metres (exact, in two sweeps).
function edt(blocked, W, H) {
  const INF = 1e9, g = new Float64Array(W * H), out = new Float32Array(W * H), n = Math.max(W, H), v = new Int32Array(n), z = new Float64Array(n + 1), f = new Float64Array(n);
  for (let i = 0; i < W * H; i++) g[i] = blocked[i] ? 0 : INF;
  const line = (len, get, set) => {
    for (let i = 0; i < len; i++) f[i] = get(i);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) { let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); }
  };
  for (let x = 0; x < W; x++) line(H, (i) => g[i * W + x], (i, d) => (g[i * W + x] = Math.min(INF, d)));
  for (let y = 0; y < H; y++) line(W, (i) => g[y * W + i], (i, d) => (out[y * W + i] = Math.sqrt(Math.min(INF, d)) * CELL));
  return out;
}
const isHigh = (p) => PLATFORM.has(p.o.model) && (p.top || 0) > 0.15;
const obstacle = (p) => p.foot && !HANGING.has(p.o.model) && !FLAT.has(p.o.model) && !SOFT.has(p.o.model) && !(p.o.model === 'ledscreen' && (p.o.mount === 'hang' || p.o.mount === 'wall')) && !(PLATFORM.has(p.o.model) && !isHigh(p));

function walkGrid(items, env) {
  const { x0, x1 } = env.b, z0 = env.z0, W = Math.ceil((x1 - x0 + 2 * PAD) / CELL), H = Math.ceil((-2 * z0 + 2 * PAD) / CELL), block = new Uint8Array(W * H).fill(1);
  const X = (i) => x0 - PAD + (i + 0.5) * CELL, Z = (j) => z0 - PAD + (j + 0.5) * CELL;
  const doors = env.doors.filter((d) => d.x > x0 - 0.3 && d.x < x1 + 0.3);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = X(i), z = Z(j);
    if (x > x0 && x < x1 && z > z0 && z < -z0) block[j * W + i] = 0;
    else for (const d of doors) { const along = d.nx ? z - d.z : x - d.x, off = d.nx ? (x - d.x) * d.nx : (z - d.z) * d.nz; if (Math.abs(along) < d.w / 2 && off <= 0.06) { block[j * W + i] = 0; break; } }
  }
  for (const p of items) {
    if (!obstacle(p)) continue;
    const pts = outline(p), xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - x0 + PAD) / CELL)), i1 = Math.min(W - 1, Math.ceil((Math.max(...xs) - x0 + PAD) / CELL)), j0 = Math.max(0, Math.floor((Math.min(...zs) - z0 + PAD) / CELL)), j1 = Math.min(H - 1, Math.ceil((Math.max(...zs) - z0 + PAD) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X(i), z = Z(j); let c = false; for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) { const [xa, za] = pts[a], [xb, zb] = pts[b]; if (za > z !== zb > z && x < ((xb - xa) * (z - za)) / (zb - za) + xa) c = !c; } if (c) block[j * W + i] = 1; }
  }
  return { W, H, X, Z, block, clear: edt(block, W, H), doors, x0, z0 };
}
// The widest way in: for every cell, the narrowest point on the best route from a set of doors.
function routes(G, from) {
  const { W, H, clear } = G, best = new Float32Array(W * H), L = 40, step = 0.05, Q = Array.from({ length: L + 1 }, () => []);
  for (const d of from) for (let q = -d.w / 2; q <= d.w / 2; q += CELL) { const x = d.x + (d.nx ? -d.nx * 0.4 : q), z = d.z + (d.nx ? q : -d.nz * 0.4), i = Math.floor((x - G.x0 + PAD) / CELL), j = Math.floor((z - G.z0 + PAD) / CELL), k = j * W + i; if (k >= 0 && k < W * H && clear[k] > best[k]) { best[k] = clear[k]; Q[Math.min(L, Math.floor(clear[k] / step))].push(k); } }
  for (let l = L; l >= 0; l--) while (Q[l].length) {
    const k = Q[l].pop(), m = best[k]; if (Math.min(L, Math.floor(m / step)) !== l) continue;
    const x = k % W;
    for (const [n, ok] of [[k - 1, x > 0], [k + 1, x < W - 1], [k - W, k >= W], [k + W, k < W * (H - 1)]]) { if (!ok) continue; const v = Math.min(m, clear[n]); if (v > best[n] + 1e-4) { best[n] = v; Q[Math.min(l, Math.floor(v / step))].push(n); } }
  }
  return best;
}
function reach(G, best, p) { // width of the best way to this table
  const pts = outline(p), R = Math.hypot(p.foot.w, p.foot.d) / 2 + 1, i0 = Math.max(0, Math.floor((p.x - R - G.x0 + PAD) / CELL)), i1 = Math.min(G.W - 1, Math.ceil((p.x + R - G.x0 + PAD) / CELL)), j0 = Math.max(0, Math.floor((p.z - R - G.z0 + PAD) / CELL)), j1 = Math.min(G.H - 1, Math.ceil((p.z + R - G.z0 + PAD) / CELL));
  let w = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const m = best[j * G.W + i]; if (m <= w || m < 0.1) continue; let d = Infinity; const q = [G.X(i), G.Z(j)]; for (let a = 0; a < pts.length; a++) d = Math.min(d, segDist(q, pts[a], pts[(a + 1) % pts.length])); if (d <= m + 0.2) w = m; }
  return Math.max(0, 2 * w - 0.02);
}
// For the picture on the floor: 3 = room to pass easily, 2 = one person at a time, 1 = too narrow, 0 = furniture.
export function floorMap(items, env) {
  const G = walkGrid(items, env), all = routes(G, G.doors), n = G.W * G.H, out = new Uint8Array(n), spread = (r) => { const s = new Uint8Array(n); for (let k = 0; k < n; k++) s[k] = all[k] >= r - 0.03 ? 1 : 0; return edt(s, G.W, G.H); };
  const wide = spread(NEED.easy / 2), slim = spread(NEED.tight / 2);
  for (let k = 0; k < n; k++) { const x = G.X(k % G.W), z = G.Z(Math.floor(k / G.W)); if (G.block[k] || x < G.x0 || x > -G.x0 && x > env.b.x1 || Math.abs(z) > -G.z0) continue; out[k] = wide[k] <= NEED.easy / 2 + 0.05 ? 3 : slim[k] <= NEED.tight / 2 + 0.05 ? 2 : 1; }
  return { W: G.W, H: G.H, cell: CELL, x0: G.x0 - PAD, z0: G.z0 - PAD, data: out };
}

// ---------------------------------------------------------------- the check itself
export const doorZone = (d, deep = NEED.door) => { const w = d.w / 2; return d.nx ? [[d.x, d.z - w], [d.x + d.nx * deep, d.z - w], [d.x + d.nx * deep, d.z + w], [d.x, d.z + w]] : [[d.x - w, d.z], [d.x + w, d.z], [d.x + w, d.z + d.nz * deep], [d.x - w, d.z + d.nz * deep]]; };
export function doorName(d, env) {
  const s = d.nx ? 'z' : 'x', row = env.doors.filter((q) => q.nx === d.nx && q.nz === d.nz).sort((a, b) => a[s] - b[s]), k = row.indexOf(d) + 1, wall = d.nx > 0 ? 'west wall' : d.nx < 0 ? 'east wall' : d.nz > 0 ? 'foyer wall' : 'back wall';
  return d.w > 2 ? 'service door in the back wall' : row.length > 1 ? `door ${k} in the ${wall}` : `door in the ${wall}`;
}
const label = (p) => (p.n != null ? `table ${p.n}` : p.table ? 'a stool table' : `the ${p.name.toLowerCase().replace(/ \(.*\)/, '').replace(/^the /, '')}`);
const names = (ps) => { const nums = ps.filter((p) => p.n != null).map((p) => p.n).sort((a, b) => a - b), high = ps.filter((p) => p.n == null).length; return [nums.length ? `table${nums.length > 1 ? 's' : ''} ${list(nums)}` : '', high ? `${high} stool table${high > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and '); };
const SPEAK = (s) => (s.o.type === 'array' ? 22 : s.o.type === 'column' ? 13 : 10); // how far each kind carries speech
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function checkPlan(items, env) {
  const out = [], F = (area, level, title, text, extra = {}) => out.push({ area, level, title, text, ids: [], cost: 0, ...extra });
  const solid = items.filter((p) => p.foot && !HANGING.has(p.o.model)), tables = solid.filter((p) => p.table), dance = solid.find((p) => p.o.model === 'dancefloor'), runway = solid.find((p) => p.o.model === 'runway');
  const G = walkGrid(solid, env), foyer = G.doors.filter((d) => d.nz > 0), all = routes(G, foyer.length ? foyer : G.doors);
  // walking
  if (tables.length) {
    const W = new Map(tables.map((p) => [p, reach(G, all, p)])), bad = tables.filter((p) => W.get(p) < NEED.tight), slim = tables.filter((p) => W.get(p) >= NEED.tight && W.get(p) < NEED.easy - 0.03), least = Math.min(...W.values());
    if (bad.length) F('walk', 'fix', `${cap(names(bad))} ${bad.length > 1 ? 'are' : 'is'} hard to reach`, `The way in from the foyer doors is under ${NEED.tight * 100} cm at its narrowest, so guests would have to squeeze past seated people.`, { ids: bad.map((p) => p.id), cost: Math.min(30, 6 * bad.length), fix: 'space' });
    if (slim.length) F('walk', 'look', `Narrow way to ${names(slim)}`, `At the tightest point there is ${Math.round(Math.min(...slim.map((p) => W.get(p))) * 100)} cm. One person can pass, but a waiter with a tray or a wheelchair needs ${NEED.easy * 100} cm.`, { ids: slim.map((p) => p.id), cost: Math.min(12, 1.5 * slim.length), fix: 'space' });
    if (!bad.length && !slim.length) F('walk', 'good', 'Every table is easy to reach', `The narrowest way from the foyer doors to any table is ${least > 1.8 ? 'over 1.8 m' : r2(least) + ' m'} with everyone seated.`);
    const close = [];
    for (let i = 0; i < tables.length; i++) for (let j = i + 1; j < tables.length; j++) if (near(tables[i], tables[j], 0.4)) { const g = gap(outline(tables[i]), outline(tables[j])); if (g < NEED.seat && g > -0.05) close.push([tables[i], tables[j], g]); }
    if (close.length) F('walk', 'look', `Chairs back to back at ${close.length} place${close.length > 1 ? 's' : ''}`, `${cap(names([...new Set(close.flatMap((c) => c.slice(0, 2)))]))}: less than ${NEED.seat * 100} cm between the chairs, so two guests cannot stand up at the same time.`, { ids: [...new Set(close.flatMap((c) => [c[0].id, c[1].id]))], cost: Math.min(10, close.length), fix: 'space' });
    const svc = G.doors.filter((d) => d.w > 2);
    if (svc.length) { const S = routes(G, svc), no = tables.filter((p) => reach(G, S, p) < NEED.serve - 0.02); if (no.length && no.length < tables.length) F('walk', 'look', `Waiters need another way to ${no.length === 1 ? names(no) : `${no.length} tables`}`, `From the service door there is no ${NEED.serve * 100} cm wide way to ${names(no)} inside the room. They would go round through the foyer, or squeeze by.`, { ids: no.map((p) => p.id), cost: Math.min(6, 1 + 0.25 * no.length) }); else if (!no.length) F('walk', 'good', 'Waiters reach every table', `There is a ${NEED.serve * 100} cm wide way from the service door to all ${tables.length} tables.`); }
  }
  // a raised catwalk splits the room
  if (runway && isHigh(runway)) {
    const lead = runwayLead(runway, env);
    if (lead != null && lead < 1.4) F('walk', 'look', 'The couple have little room to step onto the catwalk', `It starts ${Math.round(lead * 100)} cm from the foyer wall. Leave about 1.5 m, so the dress and the photographer fit and guests can cross from one side of the room to the other.`, { ids: [runway.id], cost: 3, fix: 'runway' });
    else if (lead != null) F('walk', 'good', 'Room to step onto the catwalk', `${r1(lead)} m between the foyer wall and the start of the catwalk, also enough for guests to cross over.`);
  }
  // doors
  const blocked = [], close2 = [];
  for (const d of G.doors) {
    const Z = doorZone(d), by = solid.filter((p) => obstacle(p) && gap(Z, outline(p)) < -0.05); if (!by.length) continue;
    const free = Math.max(0, Math.min(...by.map((p) => { const q = outline(p).filter(([x, z]) => Math.abs(d.nx ? z - d.z : x - d.x) < d.w / 2 + 0.5); return q.length ? Math.min(...q.map(([x, z]) => (d.nx ? (x - d.x) * d.nx : (z - d.z) * d.nz))) : 0; })));
    (free < 0.7 ? blocked : close2).push([d, by, free]);
  }
  for (const [d, by] of blocked) F('doors', 'fix', `${cap(list(by.map(label)))} ${by.length > 1 ? 'stand' : 'stands'} in front of a door`, `${cap(doorName(d, env))}. Doors are escape routes: keep ${NEED.door} m clear in front of each one.`, { ids: by.map((p) => p.id), cost: 4, fix: by.every((p) => !PLATFORM.has(p.o.model)) ? 'doors' : null });
  if (close2.length) { const ps = [...new Set(close2.flatMap((c) => c[1]))]; F('doors', 'look', `${cap(ps.every((p) => p.table) ? names(ps) : list(ps.map(label)))} ${ps.length > 1 ? 'are' : 'is'} a little close to the doors`, `About ${r1(Math.min(...close2.map((c) => c[2])))} m is clear in front of ${close2.length > 1 ? `${close2.length} doors` : doorName(close2[0][0], env)}. ${NEED.door} m is the comfortable minimum when 300 people leave at once.`.replace('300 people leave', `${env.guests || 'many'} people leave`), { ids: ps.map((p) => p.id), cost: Math.min(5, 1.5 * close2.length), fix: 'doors' }); }
  const small = solid.filter((p) => SMALL.has(p.o.model) && G.doors.some((d) => gap(doorZone(d), outline(p)) < -0.05)), kinds = [small.some((p) => p.o.model === 'uplight') && 'lights', small.some((p) => p.o.model === 'candles') && 'candles'].filter(Boolean);
  if (small.length) F('doors', 'look', `${cap(list(kinds))} on the floor in ${small.length > 1 ? `${small.length} places` : 'one place'} by the doors`, `People trip over small things in a doorway${kinds.includes('candles') ? ', and dresses catch fire from candles' : ''}. Put them beside the door instead.`, { ids: small.map((p) => p.id), cost: Math.min(5, 0.5 + 0.5 * small.length), fix: 'doors' });
  if (!blocked.length && !close2.length && !small.length) F('doors', 'good', `All ${G.doors.length} doors are clear`, `Nothing stands within ${NEED.door} m of a door.`);
  // pieces inside each other
  const over = [];
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) { const a = solid[i], b = solid[j]; if (!(a.table || b.table) || a.o.model === 'riser' || b.o.model === 'riser' || !obstacle(a) && !isHigh(a) || !obstacle(b) && !isHigh(b) || !near(a, b)) continue; const g = gap(outline(a), outline(b)); if (g < -0.05 && !((b.top || 0) < 0.15 || (a.top || 0) < 0.15) && Math.abs((a.y || 0) - (b.y || 0)) < 0.1) over.push([a, b]); }
  if (over.length) F('doors', 'fix', `${over.length} place${over.length > 1 ? 's' : ''} where pieces run into each other`, over.slice(0, 4).map(([a, b]) => `${cap(label(a))} and ${label(b)}`).join('. ') + '.', { ids: [...new Set(over.flatMap(([a, b]) => [a.id, b.id]))], cost: Math.min(20, 5 * over.length), fix: 'space' });
  // seats
  const seats = tables.reduce((a, p) => a + p.seats, 0) + items.reduce((a, p) => a + (p.o.model === 'chair' || p.o.model === 'stool' ? 1 : 0), 0), g = env.guests;
  if (g) {
    if (seats < g) F('seats', 'fix', `${g - seats} seats short`, `There are ${seats} seats for ${g} guests.`, { cost: Math.min(25, 8 + (g - seats) / 4) });
    else if (seats > g * 1.1) F('seats', 'look', `${seats - g} more seats than guests`, `${seats} seats for ${g} guests. Empty tables show in photos and cost rent. 3 to 5% spare is plenty.`, { cost: 3 });
    else F('seats', 'good', 'Everyone has a seat', `${seats} seats for ${g} guests${seats > g ? `, ${seats - g} spare` : seats === g ? '. No spare seats: keep a few extra chairs in the back for surprise guests' : ''}.`);
  } else if (seats) F('seats', 'look', `${seats} seats`, 'Set the number of guests in Auto layout and I will check that it matches.');
  // dancing and seeing
  if (dance) {
    const w = dance.o.w || dance.foot.w, d = dance.o.d || dance.foot.d, area = w * d, can = Math.round(area / 0.45), want = Math.round((g || seats) * 0.35);
    if (can < want) F('dance', 'look', 'The dance floor will be crowded', `${r1(w)} × ${r1(d)} m holds about ${can} people dancing. With ${g || seats} guests expect about ${want} at the same time: ${Math.ceil(want * 0.45)} m² would be right.`, { ids: [dance.id], cost: Math.min(8, ((want - can) / want) * 16) });
    else F('dance', 'good', 'The dance floor is big enough', `${r1(w)} × ${r1(d)} m holds about ${can} people dancing. Expect about ${want} of your ${g || seats} guests at the same time.`);
    if (isHigh(dance)) F('dance', 'tip', `The dance floor is ${Math.round((dance.top || 0) * 100)} cm high`, 'Ask the stage company for a handrail at the steps and a ramp for grandparents, and for a white edge strip so nobody misses the step in the dark.', { ids: [dance.id] });
    const tall = solid.filter((p) => obstacle(p) && !p.table && !PLATFORM.has(p.o.model) && (p.top || 0) > 1.3 && p.foot.w < 8), poor = [], far = [];
    for (const t of tables) {
      const a = [t.x, t.z]; let hid = 0;
      for (let k = -2; k <= 2; k++) { const b = [dance.x + (k * w) / 5, dance.z], hit = tall.some((p) => { if (Math.hypot(p.x - dance.x, p.z - dance.z) < 0.5) return false; const f = Math.min(p.foot.w, p.foot.d) / 2, l = segDist([p.x, p.z], a, b); return l < Math.max(0.12, f * 0.7); }); if (hit) hid++; }
      if (hid >= 3) poor.push(t);
      if (Math.max(0, Math.abs(t.x - dance.x) - w / 2, 0) ** 2 + Math.max(0, Math.abs(t.z - dance.z) - d / 2) ** 2 > 14 ** 2) far.push(t);
    }
    if (poor.length) F('dance', 'look', `Something tall hides the dance floor from ${names(poor)}`, 'A column, speaker or screen stands between them and the first dance.', { ids: poor.map((p) => p.id), cost: Math.min(9, 1.5 * poor.length), seat: poor[0].id });
    if (far.length) F('dance', 'tip', `${cap(names(far))} ${far.length > 1 ? 'are' : 'is'} over 14 m from the dance floor`, 'Good places for friends and colleagues, less for close family. A live camera picture on a screen helps from there.', { ids: far.map((p) => p.id), seat: far[0].id });
    if (!poor.length) F('dance', 'good', 'Clear view of the dance floor', 'No column, speaker or screen stands between a table and the first dance.');
  }
  // sound
  const sp = solid.filter((p) => p.o.model === 'speaker');
  if (sp.length && tables.length) { const quiet = tables.filter((t) => !sp.some((s) => Math.hypot(s.x - t.x, s.z - t.z) < SPEAK(s))); if (quiet.length) F('dance', 'look', `${cap(names(quiet))} may not hear the speeches well`, 'No speaker covers them. Type “add speakers for the whole room” in Commands.', { ids: quiet.map((p) => p.id), cost: 3 }); }
  // rental stock
  const short = (env.stock || []).filter((e) => e.have && e.n > e.have);
  if (short.length) F('order', 'fix', `${short.length} rental item${short.length > 1 ? 's are' : ' is'} short in stock`, short.slice(0, 4).map((e) => `${e.name}: you need ${e.n}, ${e.supplier} lists ${e.have}`).join('. ') + '.', { cost: Math.min(10, 3 * short.length), order: true });
  if (tables.length) { // things couples forget until the week before
    const has = (...m) => items.some((p) => m.includes(p.o.model)), miss = [!has('cake') && 'a cake table', !has('dj', 'band') && 'a DJ booth or band', (g || seats) > 80 && !has('seatchart') && 'a seating chart by the entrance', !has('easel', 'mirrorsign') && 'a welcome sign', !has('giftbox') && !items.some((p) => /gift/i.test(p.name)) && 'a gift table'].filter(Boolean);
    if (miss.length) F('order', 'tip', 'Not in the plan yet', `${cap(list(miss))}. Leave ${miss.length > 1 ? 'them' : 'it'} out if you do not want ${miss.length > 1 ? 'them' : 'it'}.`);
  }
  const score = Math.max(0, Math.round(100 - out.reduce((a, f) => a + f.cost, 0)));
  return { score, findings: out, seats, tables: tables.length, word: score >= 95 ? 'Ready to show the hotel' : score >= 85 ? 'Very good, a few things to look at' : score >= 70 ? 'Good, some things to fix' : 'Needs work before the hotel sees it' };
}
function runwayLead(p, env) { // free floor between the foyer wall and the start of the catwalk, when it runs straight in from the doors
  const q = Math.abs(Math.sin(p.r || 0)); if (q > 0.1) return null;
  const z = p.z - (p.o.d || p.foot.d) / 2 - env.z0; return z < 6 ? z : null;
}

// ---------------------------------------------------------------- fixing
// Returns { moves: [{ id, x, z }], sizes: [{ id, o, x, z }], before, after } – nothing is changed here.
const bigger = (a, b) => a.score - b.score;
export function fixPlan(items, env, kinds = ['runway', 'doors', 'space']) {
  let cur = items.map((p) => ({ ...p, o: { ...p.o }, foot: { ...p.foot } })), before = checkPlan(items, env), now = before; const sizes = [];
  const inRoom = (p) => outline(p).every(([x, z]) => x > env.b.x0 - 0.02 && x < env.b.x1 + 0.02 && Math.abs(z) < -env.z0 + 0.02);
  if (kinds.includes('runway')) for (const p of cur) if (p.o.model === 'runway' && isHigh(p)) {
    const lead = runwayLead(p, env), cut = lead == null ? 0 : 1.5 - lead, len = p.o.d || p.foot.d;
    if (cut > 0.05 && len - cut > 3) { p.o.d = r2(len - cut); p.foot.d = p.o.d; p.z = Math.round((p.z + cut / 2) * 1000) / 1000; sizes.push({ id: p.id, o: { d: p.o.d }, x: p.x, z: p.z }); now = checkPlan(cur, env); }
  }
  if (kinds.includes('doors')) {
    const doors = env.doors.filter((d) => d.x > env.b.x0 - 0.3 && d.x < env.b.x1 + 0.3), zones = doors.map((d) => doorZone(d)), inWay = (p) => zones.some((z) => gap(z, outline(p)) < -0.02);
    for (const p of cur) {
      if (!obstacle(p) && !(SMALL.has(p.o.model) && p.foot) || PLATFORM.has(p.o.model) || !inWay(p)) continue;
      const others = cur.filter((q) => q !== p && obstacle(q)), ok = () => inRoom(p) && !inWay(p) && !others.some((q) => near(p, q, 0.1) && gap(outline(p), outline(q)) < (p.table && q.table ? 0.3 : 0.05));
      const ox = p.x, oz = p.z, wallX = Math.min(ox - env.b.x0, env.b.x1 - ox) < Math.min(oz - env.z0, -env.z0 - oz), tries = [];
      for (let k = 1; k <= 60; k++) for (const s of [ox * oz > 0 ? 1 : -1, ox * oz > 0 ? -1 : 1]) tries.push(wallX ? [ox, oz + (s * k) / 10] : [ox + (s * k) / 10, oz]); // along its own wall first
      for (let k = 2; k <= 30; k++) for (let a = 0; a < 16; a++) tries.push([ox + (Math.cos((a * Math.PI) / 8) * k) / 5, oz + (Math.sin((a * Math.PI) / 8) * k) / 5]);
      if (!tries.some(([x, z]) => { p.x = x; p.z = z; return ok(); })) { p.x = ox; p.z = oz; }
    }
    now = checkPlan(cur, env);
  }
  if (kinds.includes('space') && now.findings.some((f) => f.fix === 'space')) {
    // tables push each other apart a little at a time, all at once, so a balanced plan stays balanced
    const start = cur.map((p) => [p.x, p.z]); let best = null;
    const zones = env.doors.map((d) => doorZone(d));
    for (const want of [0.95, 0.8, 0.65, 0.4]) {
      const S = cur.map((p, i) => ({ ...p, x: start[i][0], z: start[i][1] })), M = S.filter((p) => p.table), wall = S.filter((p) => !p.table && obstacle(p)), O = new Map(wall.map((p) => [p, outline(p)]));
      for (let it = 0; it < 90; it++) {
        const push = new Map(M.map((p) => [p, [0, 0]])); let any = false;
        const shove = (p, dx, dz, by) => { const l = Math.hypot(dx, dz) || 1, v = push.get(p); v[0] += (dx / l) * by; v[1] += (dz / l) * by; any = true; };
        for (const p of M) O.set(p, outline(p)); let most = 0;
        for (let i = 0; i < M.length; i++) {
          const a = M[i];
          for (let j = i + 1; j < M.length; j++) { const b = M[j]; if (!near(a, b, want)) continue; const g = gap(O.get(a), O.get(b)); if (g < want) { shove(a, a.x - b.x, a.z - b.z, (want - g) * 0.2); shove(b, b.x - a.x, b.z - a.z, (want - g) * 0.2); } }
          for (const b of wall) { if (!near(a, b, want)) continue; const w = PLATFORM.has(b.o.model) ? want : Math.min(want, 0.6), g = gap(O.get(a), O.get(b)); if (g < w) { const [cx, cz] = closest(b, a); shove(a, a.x - cx, a.z - cz, (w - g) * 0.3); } }
          for (const z of zones) { const g = gap(z, O.get(a)); if (g < 0.05) { const cx = (z[0][0] + z[2][0]) / 2, cz = (z[0][1] + z[2][1]) / 2; shove(a, a.x - cx, a.z - cz, (0.05 - g) * 0.4); } }
        }
        for (const [p, [dx, dz]] of push) {
          const l = Math.hypot(dx, dz), k = l > 0.12 ? 0.12 / l : 1; p.x += dx * k; p.z += dz * k; most = Math.max(most, l);
          const o = outline(p), x0 = Math.min(...o.map((q) => q[0])), x1 = Math.max(...o.map((q) => q[0])), z0 = Math.min(...o.map((q) => q[1])), z1 = Math.max(...o.map((q) => q[1])), m = 0.25;
          if (x0 < env.b.x0 + m) p.x += env.b.x0 + m - x0; if (x1 > env.b.x1 - m) p.x -= x1 - env.b.x1 + m; if (z0 < env.z0 + m) p.z += env.z0 + m - z0; if (z1 > -env.z0 - m) p.z -= z1 + env.z0 + m;
        }
        if (!any || most < 0.004) break;
      }
      const c = checkPlan(S, env); if (!best || c.score > best.c.score) best = { c, S };
    }
    if (best && bigger(best.c, now) > 0) { cur = best.S; now = best.c; }
  }
  const moves = []; cur.forEach((p, i) => { const q = items[i]; if (!sizes.some((s) => s.id === p.id) && Math.hypot(p.x - q.x, p.z - q.z) > 0.02) moves.push({ id: p.id, x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100 }); });
  return { moves, sizes, before, after: now };
}
function closest(b, a) { // the point of b nearest to the middle of a
  const pts = outline(b), q = [a.x, a.z]; let d = Infinity, best = [b.x, b.z];
  for (let i = 0; i < pts.length; i++) { const A = pts[i], B = pts[(i + 1) % pts.length], dx = B[0] - A[0], dz = B[1] - A[1], t = Math.max(0, Math.min(1, ((q[0] - A[0]) * dx + (q[1] - A[1]) * dz) / (dx * dx + dz * dz || 1))), p = [A[0] + dx * t, A[1] + dz * t], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < d) { d = l; best = p; } }
  return best;
}
export { DECOR };
