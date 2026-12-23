'use strict';
// Yazan & Jude — wedding planner. Small dependency-light Node server:
// JSON-file storage, cookie sessions, menu uploads, Claude-powered menu study.

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const seed = require('./seed');
const { extractMenu, compareMenus, designerCommand, setCatalog, setKey, checkKey } = require('./analysis');
// The designer's furniture catalog (a browser module) as a short text list, so the command box's AI can pick pieces from it.
const moduleUrl = (file) => 'data:text/javascript;base64,' + Buffer.from(fs.readFileSync(path.join(__dirname, 'public', 'ballroom', 'js', file), 'utf8')
  .replace(/(from\s+)'\.\/([\w-]+\.js)'/g, (_, from, sub) => `${from}'${moduleUrl(sub)}'`)).toString('base64');
import(moduleUrl('catalog.js')).then((m) => {
  // same name in several colours or sizes: listed once, so the text sent with each request stays short
  const cats = new Map();
  for (const it of m.ITEMS) {
    if (['plates', 'glass'].includes(it.cat)) continue;
    if (!cats.has(it.cat)) cats.set(it.cat, new Map());
    const key = it.name.toLowerCase().replace(/\s+/g, ' ').trim(), c = cats.get(it.cat); if (!c.has(key)) c.set(key, `${it.id} ${it.name}`);
  }
  setCatalog([...cats].map(([c, list]) => `[${(m.CATEGORIES.find((x) => x.id === c) || { name: c }).name}]\n${[...list.values()].join('\n')}`).join('\n'));
  console.log(`catalog for the designer AI: ${m.ITEMS.length} pieces`);
}).catch((e) => console.error('catalog for the designer AI:', e && e.message));

const PORT = Number(process.env.PORT || 8790);
const HOST = process.env.HOST || '127.0.0.1';
const BASE = (process.env.BASE_PATH || '/wedding').replace(/\/$/, '');
const PUBLIC_HOST = (process.env.PUBLIC_HOST || '').toLowerCase(); // e.g. yazanandjude.cloud: served at the root of this host
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const UPLOADS = path.join(DATA, 'uploads');
const PUBLIC = path.join(__dirname, 'public');
const MAX_UPLOAD = 20 * 1024 * 1024;
const SESSION_DAYS = 60;
const BUILD = String(Date.now()); // changes on every deploy; open pages reload themselves when it does

fs.mkdirSync(UPLOADS, { recursive: true });

// ---------- storage ----------
const file = (n) => path.join(DATA, n);
function readJSON(n, fallback) {
  try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch { return fallback; }
}
function writeJSON(n, obj) {
  const tmp = file(n + '.tmp');
  fs.writeFileSync(tmp, JSON.stringify(obj));
  fs.renameSync(tmp, file(n));
}
const id = () => crypto.randomBytes(6).toString('hex');
const commandJobs = new Map(); // designer command-box requests being worked on

let db = readJSON('db.json', null);
if (!db) { db = seed.initialState(id); writeJSON('db.json', db); }
if (!db.invitation || typeof db.invitation !== 'object') db.invitation = {};
if (!Array.isArray(db.guests)) db.guests = [];
if (db.analysis && db.analysis.status === 'running') {
  db.analysis.status = 'error';
  db.analysis.error = 'The study was interrupted by a restart. Please run it again.';
}
function save(user) {
  db.version = (db.version || 0) + 1;
  db.updatedAt = Date.now();
  if (user) db.updatedBy = user;
  writeJSON('db.json', db);
  backup();
}
// One snapshot per day, kept for 60 days, so a mistake can always be undone.
let lastBackupDay = '';
function backup() {
  const day = new Date().toISOString().slice(0, 10);
  const dir = file('backups');
  if (day !== lastBackupDay) {
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir).sort().slice(0, -60)) fs.rmSync(path.join(dir, f), { force: true });
    lastBackupDay = day;
  }
  fs.copyFileSync(file('db.json'), path.join(dir, `db-${day}.json`));
}

// ---------- AI key (entered in the app, kept only on the server) ----------
let aiKey = process.env.ANTHROPIC_API_KEY || '';
try { aiKey = fs.readFileSync(file('ai-key'), 'utf8').trim() || aiKey; } catch {}
setKey(aiKey);

// ---------- users & sessions ----------
function hashPassword(pw, salt) {
  return crypto.scryptSync(pw, salt, 64).toString('hex');
}
let users = readJSON('users.json', null);
if (!users) {
  users = {};
  const lines = [];
  for (const [u, name] of [['yazan', 'Yazan'], ['jude', 'Jude']]) {
    const pw = crypto.randomBytes(9).toString('base64url');
    const salt = crypto.randomBytes(16).toString('hex');
    users[u] = { name, salt, hash: hashPassword(pw, salt) };
    lines.push(`${u}: ${pw}`);
  }
  writeJSON('users.json', users);
  fs.writeFileSync(file('initial-passwords.txt'), lines.join('\n') + '\n', { mode: 0o600 });
}
let sessions = readJSON('sessions.json', {});
const saveSessions = () => writeJSON('sessions.json', sessions);

const attempts = new Map(); // ip -> {n, until}
const rsvpHits = new Map();
function throttled(ip) {
  const a = attempts.get(ip);
  return a && a.n >= 8 && a.until > Date.now();
}
function noteFailure(ip) {
  const a = attempts.get(ip);
  if (!a || a.until < Date.now()) attempts.set(ip, { n: 1, until: Date.now() + 15 * 60e3 });
  else a.n++;
}

function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function currentUser(req) {
  const sid = cookies(req).wsid;
  const s = sid && sessions[sid];
  if (!s) return null;
  if (s.exp < Date.now() || !users[s.user]) { delete sessions[sid]; return null; }
  return s.user;
}
function sessionCookie(req, sid, maxAge) {
  const secure = req.headers['x-forwarded-proto'] === 'https' || process.env.COOKIE_SECURE === '1';
  return `wsid=${sid}; Path=${req.cookiePath || BASE || '/'}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

// ---------- helpers ----------
function send(res, code, body, headers = {}) {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  const buf = isObj ? Buffer.from(JSON.stringify(body)) : Buffer.from(body || '');
  res.writeHead(code, {
    'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'Content-Length': buf.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(buf);
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('too large'), { code: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJSONBody(req) {
  const buf = await readBody(req, 1024 * 1024);
  try { return JSON.parse(buf.toString('utf8') || '{}'); }
  catch { throw Object.assign(new Error('bad json'), { code: 400 }); }
}
function sniffType(buf) {
  if (buf.slice(0, 5).toString() === '%PDF-') return 'application/pdf';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}
function publicState() {
  return { version: db.version, build: BUILD, aiReady: !!aiKey, state: db, users: Object.fromEntries(Object.entries(users).map(([k, v]) => [k, v.name])) };
}
function log(user, text) {
  db.activity = db.activity || [];
  db.activity.unshift({ user, text, at: Date.now() });
  db.activity.length = Math.min(db.activity.length, 40);
}

// ---------- generic edits: path segments, "#id" selects an array element by id ----------
const FORBIDDEN = new Set(['__proto__', 'prototype', 'constructor']);
const EDITABLE_ROOTS = new Set(['settings', 'categories', 'hotels', 'selectedMenu', 'invitation', 'guests']);
function resolve(pathArr) {
  if (!Array.isArray(pathArr) || !pathArr.length || !EDITABLE_ROOTS.has(pathArr[0])) throw new Error('bad path');
  let parent = null, key = null, cur = db;
  for (const seg of pathArr) {
    if (typeof seg !== 'string' || FORBIDDEN.has(seg)) throw new Error('bad path');
    if (cur === null || typeof cur !== 'object') throw new Error('not found');
    parent = cur;
    if (seg[0] === '#') {
      if (!Array.isArray(cur)) throw new Error('not found');
      key = cur.findIndex((x) => x && x.id === seg.slice(1));
      if (key < 0) throw new Error('not found');
    } else key = seg;
    cur = parent[key];
  }
  return { parent, key, value: cur };
}
function applyOp(op, user) {
  const r = resolve(op.path);
  if (op.op === 'push') {
    if (!Array.isArray(r.value)) throw new Error('not a list');
    if (op.path.join('/').match(/menus$/) && r.value.length >= 3) throw new Error('A hotel can have up to 3 menus.');
    r.value.push(op.value);
  } else if (op.op === 'del') {
    if (!Array.isArray(r.parent)) throw new Error('not a list item');
    const [gone] = r.parent.splice(r.key, 1);
    for (const f of collectFiles(gone)) fs.rm(path.join(UPLOADS, f), { force: true }, () => {});
  } else {
    r.parent[r.key] = op.value;
  }
  if (op.log) log(user, String(op.log).slice(0, 140));
}
function collectFiles(node, out = []) {
  if (node && typeof node === 'object') {
    if (node.file && typeof node.file.id === 'string') out.push(node.file.id);
    for (const v of Object.values(node)) if (v && typeof v === 'object') collectFiles(v, out);
  }
  return out;
}

// ---------- menu study ----------
let analysisRunning = false;
function menuTotal(hotel, menu, guests) {
  const price = Number(menu.pricePerGuest);
  if (!price || !guests) return null;
  const billable = Math.max(guests, Number(hotel.minGuests) || 0);
  let total = price * billable;
  if (hotel.taxIncluded === false) {
    total *= 1 + (Number(hotel.serviceCharge) || 0) / 100;
    total *= 1 + (Number(hotel.salesTax) || 0) / 100;
  }
  return Math.round(total + (Number(hotel.hallFee) || 0));
}
async function runAnalysis(user) {
  analysisRunning = true;
  const progress = (step) => { db.analysis = { ...(db.analysis || {}), status: 'running', step, by: user, startedAt: db.analysis?.startedAt || Date.now(), error: null }; save(); };
  try {
    db.analysis = { ...(db.analysis || {}), startedAt: Date.now() };
    const todo = [];
    for (const h of db.hotels) for (const m of h.menus) {
      if (m.file && (!m.extracted || m.extracted.fileId !== m.file.id)) todo.push([h, m]);
    }
    let done = 0;
    progress(todo.length ? `Reading ${todo.length} menu file${todo.length > 1 ? 's' : ''}…` : 'Comparing menus…');
    const queue = todo.slice();
    const worker = async () => {
      for (let job; (job = queue.shift());) {
        const [h, m] = job;
        const data = fs.readFileSync(path.join(UPLOADS, m.file.id));
        const ex = await extractMenu({ data, mediaType: m.file.type, hotelName: h.name, menuName: m.name });
        m.extracted = { ...ex, fileId: m.file.id, at: Date.now() };
        if (!m.pricePerGuest && ex.price_per_guest) m.pricePerGuest = ex.price_per_guest;
        if (h.serviceCharge == null && ex.service_charge_pct != null) h.serviceCharge = ex.service_charge_pct;
        if (h.salesTax == null && ex.sales_tax_pct != null) h.salesTax = ex.sales_tax_pct;
        if (h.taxIncluded == null && ex.price_includes_tax_and_service !== 'unclear') h.taxIncluded = ex.price_includes_tax_and_service === 'yes';
        if (!h.minGuests && ex.min_guests) h.minGuests = ex.min_guests;
        progress(`Read ${++done} of ${todo.length} menus…`);
      }
    };
    await Promise.all([worker(), worker(), worker()]);

    const guests = Number(db.settings.guests) || 0;
    const entries = [];
    for (const h of db.hotels) for (const m of h.menus) {
      if (!m.extracted && !m.pricePerGuest) continue;
      entries.push({
        menu_id: m.id, hotel: h.name, hall: h.hall || null, menu: m.name || 'Menu',
        price_per_guest_jod: Number(m.pricePerGuest) || null,
        prices_include_tax_and_service: h.taxIncluded == null ? 'unknown' : h.taxIncluded,
        service_charge_pct: h.serviceCharge ?? null, sales_tax_pct: h.salesTax ?? null,
        hall_or_extra_fee_jod: Number(h.hallFee) || 0, minimum_guests: Number(h.minGuests) || null,
        estimated_total_jod: menuTotal(h, m, guests),
        couple_notes: [h.notes, m.notes].filter(Boolean).join(' | ') || null,
        menu_contents: m.extracted ? { ...m.extracted, fileId: undefined, at: undefined } : 'No menu file uploaded — price only.',
      });
    }
    if (entries.length < 1) throw new Error('Add at least one menu with a file or a price first.');
    progress('Comparing menus and writing the study…');
    const result = await compareMenus({ entries, guests, budget: Number(db.settings.budget) || null });
    db.analysis = { status: 'done', result, at: Date.now(), by: user, guests, menuIds: entries.map((e) => e.menu_id) };
    log(user, 'ran the hotel menu study');
    save();
  } catch (e) {
    console.error('analysis failed:', e);
    db.analysis = { ...(db.analysis || {}), status: 'error', error: friendlyError(e), step: null };
    save();
  } finally { analysisRunning = false; }
}
function friendlyError(e) {
  const m = String(e && e.message || e);
  if (/api[_ ]key|authentication|401/i.test(m)) return 'The AI key on the server is missing or invalid.';
  if (e && e.status === 429) return 'The AI service is busy right now. Try again in a minute.';
  if (e && e.status >= 500) return 'The AI service had a temporary problem. Try again in a minute.';
  return m.slice(0, 300);
}

// ---------- routes ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  let p = url.pathname;
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  const onPublic = PUBLIC_HOST && (host === PUBLIC_HOST || host === 'www.' + PUBLIC_HOST);
  if (onPublic) {
    req.cookiePath = '/';
    if (host !== PUBLIC_HOST) return send(res, 301, '', { Location: `https://${PUBLIC_HOST}${req.url}` });
    if (BASE && (p === BASE || p.startsWith(BASE + '/')) && !p.startsWith(BASE + '/api/')) return send(res, 302, '', { Location: '/' });
  } else {
    if (BASE && p === BASE) return send(res, 302, '', { Location: BASE + '/' });
    // The old address forwards people to the new one.
    if (PUBLIC_HOST && req.method === 'GET' && (p === BASE + '/' || p === '/')) return send(res, 302, '', { Location: `https://${PUBLIC_HOST}/` });
  }
  if (BASE && p.startsWith(BASE + '/')) p = p.slice(BASE.length);
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const mutating = req.method !== 'GET' && req.method !== 'HEAD';
  if (mutating && req.headers['x-requested-with'] !== 'wedding') return send(res, 403, { error: 'forbidden' });

  if (p.startsWith('/api/')) {
    if (p === '/api/login' && req.method === 'POST') {
      if (throttled(ip)) return send(res, 429, { error: 'Too many attempts. Try again in 15 minutes.' });
      const b = await readJSONBody(req);
      const u = users[String(b.user || '').toLowerCase().trim()];
      const pw = String(b.password || '');
      const ok = u && pw && crypto.timingSafeEqual(Buffer.from(hashPassword(pw, u.salt), 'hex'), Buffer.from(u.hash, 'hex'));
      if (!ok) { noteFailure(ip); return send(res, 401, { error: 'Wrong name or password.' }); }
      const sid = crypto.randomBytes(32).toString('base64url');
      sessions[sid] = { user: String(b.user).toLowerCase().trim(), exp: Date.now() + SESSION_DAYS * 864e5 };
      for (const [k, s] of Object.entries(sessions)) if (s.exp < Date.now()) delete sessions[k];
      saveSessions();
      return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, sid, SESSION_DAYS * 86400) });
    }
    // Public RSVP: guests open their personal link, no login.
    if (p.startsWith('/api/rsvp/')) {
      const g = db.guests.find((x) => x.token && x.token === p.slice('/api/rsvp/'.length));
      if (!g) return send(res, 404, { error: 'This invitation link is not valid.' });
      if (req.method === 'POST') {
        const r = rsvpHits.get(ip) || { n: 0, until: Date.now() + 10 * 60e3 };
        if (r.until < Date.now()) { r.n = 0; r.until = Date.now() + 10 * 60e3; }
        if (++r.n > 30) return send(res, 429, { error: 'Too many tries. Please wait a few minutes.' });
        rsvpHits.set(ip, r);
        const b = await readJSONBody(req);
        const seats = Math.max(1, Number(g.seats) || 1);
        g.status = b.attending ? 'yes' : 'no';
        g.attending = b.attending ? Math.min(seats, Math.max(1, Math.round(Number(b.count) || seats))) : 0;
        g.message = String(b.message || '').slice(0, 500);
        g.respondedAt = Date.now();
        g.via = 'guest';
        log('rsvp', `${g.name || 'A guest'} replied: ${b.attending ? `coming (${g.attending})` : 'not coming'}`);
        save();
      } else if (req.method !== 'GET') return send(res, 405, { error: 'method not allowed' });
      const iv = db.invitation || {}, ch = db.hotels.flatMap((h) => h.menus.map((m) => [h, m])).find(([, m]) => m.id === db.selectedMenu);
      return send(res, 200, {
        guest: { name: g.name, seats: Math.max(1, Number(g.seats) || 1), status: g.status || 'pending', attending: g.attending ?? null, message: g.message || '' },
        event: {
          groom_en: iv.groom_en ?? 'Yazan', bride_en: iv.bride_en ?? 'Jude', groom_ar: iv.groom_ar ?? 'يزن', bride_ar: iv.bride_ar ?? 'جود',
          date: db.settings.date || '', date_en: iv.date_en || '', date_ar: iv.date_ar || '', time_en: iv.time_en || '', time_ar: iv.time_ar || '',
          venue_en: iv.venue_en || (ch ? ch[0].name : ''), venue_ar: iv.venue_ar || '', template: iv.palette || iv.template || 'ivory',
          opening_ar: iv.opening_ar || '', intro_ar: iv.intro_ar ?? 'نتشرّف بدعوتكم لحضور حفل زفافنا', closing_ar: iv.closing_ar ?? 'ودامت الأفراح حليفة دياركم العامرة',
          intro_en: iv.intro_en ?? 'Together with their families', line_en: iv.line_en ?? 'request the pleasure of your company at their wedding',
        },
      });
    }
    const user = currentUser(req);
    if (p === '/api/me') return send(res, 200, user ? { user, name: users[user].name } : { user: null });
    if (!user) return send(res, 401, { error: 'Please sign in.' });

    if (p === '/api/logout' && req.method === 'POST') {
      delete sessions[cookies(req).wsid]; saveSessions();
      return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) });
    }
    if (p === '/api/password' && req.method === 'POST') {
      const b = await readJSONBody(req);
      const u = users[user];
      if (hashPassword(String(b.current || ''), u.salt) !== u.hash) return send(res, 400, { error: 'Current password is wrong.' });
      if (String(b.next || '').length < 8) return send(res, 400, { error: 'New password needs at least 8 characters.' });
      u.salt = crypto.randomBytes(16).toString('hex');
      u.hash = hashPassword(String(b.next), u.salt);
      writeJSON('users.json', users);
      const mine = cookies(req).wsid;
      for (const [k, s] of Object.entries(sessions)) if (s.user === user && k !== mine) delete sessions[k];
      saveSessions();
      return send(res, 200, { ok: true });
    }
    if (p === '/api/state' && req.method === 'GET') {
      if (url.searchParams.get('v') === String(db.version)) return send(res, 200, { version: db.version, build: BUILD });
      return send(res, 200, publicState());
    }
    if (p === '/api/ops' && req.method === 'POST') {
      const b = await readJSONBody(req);
      try { for (const op of b.ops || []) applyOp(op, user); }
      catch (e) { save(user); return send(res, 400, { error: e.message, ...publicState() }); }
      save(user);
      return send(res, 200, publicState());
    }
    if (p === '/api/upload' && req.method === 'PUT') {
      const h = db.hotels.find((x) => x.id === url.searchParams.get('hotel'));
      const m = h && h.menus.find((x) => x.id === url.searchParams.get('menu'));
      if (!m) return send(res, 404, { error: 'Menu not found.' });
      const buf = await readBody(req, MAX_UPLOAD);
      const type = sniffType(buf);
      if (!type) return send(res, 400, { error: 'Please upload a PDF, JPG, PNG or WebP file.' });
      if (m.file) fs.rm(path.join(UPLOADS, m.file.id), { force: true }, () => {});
      const fid = crypto.randomBytes(12).toString('hex');
      fs.writeFileSync(path.join(UPLOADS, fid), buf);
      let name = 'menu';
      try { name = decodeURIComponent(req.headers['x-filename'] || 'menu').slice(0, 120); } catch {}
      m.file = { id: fid, name, type, size: buf.length, by: user, at: Date.now() };
      m.extracted = null;
      log(user, `uploaded a menu for ${h.name || 'a hotel'}`);
      save(user);
      return send(res, 200, publicState());
    }
    if (p.startsWith('/api/file/') && req.method === 'GET') {
      const fid = p.slice('/api/file/'.length);
      let meta = null;
      for (const h of db.hotels) for (const m of h.menus) if (m.file && m.file.id === fid) meta = m.file;
      if (!meta || !/^[a-f0-9]{24}$/.test(fid)) return send(res, 404, { error: 'not found' });
      const buf = fs.readFileSync(path.join(UPLOADS, fid));
      res.writeHead(200, {
        'Content-Type': meta.type, 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; object-src 'self'",
        'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(meta.name)}`,
      });
      return res.end(buf);
    }
    // 3D ballroom designs: one JSON document per design, shared by everyone signed in.
    if (p === '/api/ballroom' && req.method === 'GET') return send(res, 200, { designs: readJSON('ballroom.json', {}), favs: readJSON('ballroom-favs.json', []) });
    // Gallery favourites (catalog ids, look ids, idea ids) — one shared shortlist for the couple.
    if (p === '/api/ballroom-favs' && req.method === 'POST') {
      const b = await readJSONBody(req), fid = String(b.id || '');
      if (!/^[\w:.-]{1,80}$/.test(fid)) return send(res, 400, { error: 'bad id' });
      let favs = readJSON('ballroom-favs.json', []);
      if (!Array.isArray(favs)) favs = [];
      favs = favs.filter((x) => x !== fid);
      if (b.on) favs.push(fid);
      writeJSON('ballroom-favs.json', favs.slice(-2000));
      return send(res, 200, { ok: true, n: favs.length });
    }
    if (p.startsWith('/api/ballroom/')) {
      const did = decodeURIComponent(p.slice('/api/ballroom/'.length));
      if (!/^[\w-]{1,40}$/.test(did)) return send(res, 400, { error: 'bad id' });
      const all = readJSON('ballroom.json', {});
      if (req.method === 'PUT') {
        const buf = await readBody(req, 4 * 1024 * 1024);
        let d;
        try { d = JSON.parse(buf.toString('utf8')); } catch { return send(res, 400, { error: 'bad json' }); }
        if (!d || typeof d !== 'object' || !Array.isArray(d.items)) return send(res, 400, { error: 'not a design' });
        d.id = did; d.updatedBy = user;
        all[did] = d;
        writeJSON('ballroom.json', all);
        return send(res, 200, { ok: true, updatedAt: d.updatedAt });
      }
      if (req.method === 'DELETE') { delete all[did]; writeJSON('ballroom.json', all); return send(res, 200, { ok: true }); }
      return send(res, 405, { error: 'method not allowed' });
    }
    // The designer's command box: instructions it could not read itself go to Claude, which answers with actions.
    if (p === '/api/ballroom-command' && req.method === 'POST') {
      if (!aiKey) return send(res, 400, { error: 'No AI key is set up.' });
      const b = await readJSONBody(req), text = String(b.text || '').trim();
      if (!text || text.length > 1000) return send(res, 400, { error: 'Say what to change in a sentence or two.' });
      // Looking something up and building it can take longer than a web request should stay open: the browser gets a job id and asks again.
      const id = crypto.randomBytes(9).toString('hex'), job = { status: 'working', at: Date.now() };
      for (const [k, j] of commandJobs) if (Date.now() - j.at > 15 * 60e3) commandJobs.delete(k);
      if ([...commandJobs.values()].filter((j) => j.status === 'working').length >= 4) return send(res, 429, { error: 'I am still working on your earlier requests. Give me a moment.' });
      commandJobs.set(id, job);
      designerCommand({ text, room: String(b.room || '') })
        .then((r) => { job.status = 'done'; job.result = r; })
        .catch((e) => { console.error('designer command:', e && e.message); job.status = 'error'; job.error = 'The AI could not answer just now. Try again, or say it in simpler words.'; });
      return send(res, 202, { job: id });
    }
    if (p === '/api/ballroom-command' && req.method === 'GET') {
      const job = commandJobs.get(String(url.searchParams.get('job') || ''));
      if (!job) return send(res, 404, { error: 'That request is gone. Please ask again.' });
      return send(res, 200, job.status === 'done' ? { status: 'done', ...job.result } : { status: job.status, error: job.error });
    }
    if (p === '/api/aikey' && req.method === 'POST') {
      const key = String((await readJSONBody(req)).key || '').trim();
      if (key.length < 20 || key.length > 300 || /\s/.test(key)) return send(res, 400, { error: 'That does not look like an API key.' });
      let ok;
      try { ok = await checkKey(key); } catch { return send(res, 502, { error: 'Could not reach the AI service to check the key. Try again.' }); }
      if (!ok) return send(res, 400, { error: 'The AI service did not accept that key. Check it and try again.' });
      fs.writeFileSync(file('ai-key'), key, { mode: 0o600 });
      aiKey = key; setKey(key);
      if (db.analysis && db.analysis.status === 'error') db.analysis.status = db.analysis.result ? 'done' : 'idle';
      log(user, 'connected the AI key');
      save(user);
      return send(res, 200, publicState());
    }
    if (p === '/api/analyze' && req.method === 'POST') {
      if (!aiKey) return send(res, 400, { error: 'Add an AI key first.' });
      if (analysisRunning) return send(res, 409, { error: 'A study is already running.' });
      runAnalysis(user);
      return send(res, 202, { ok: true });
    }
    return send(res, 404, { error: 'not found' });
  }

  // static
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed');
  if (p === '/ballroom') return send(res, 302, '', { Location: (onPublic ? '' : BASE) + '/ballroom/' });
  let rel = p === '/' ? 'index.html' : /^\/rsvp\/[\w-]+$/.test(p) ? 'rsvp.html' : p.replace(/^\/+/, '');
  if (rel.endsWith('/')) rel += 'index.html';
  const full = path.normalize(path.join(PUBLIC, rel));
  if (!full.startsWith(PUBLIC + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) return send(res, 404, 'Not found');
  const isPage = full.endsWith('.html');
  // Everything but pages carries a validator, so a phone re-downloads a file only when it has changed;
  // the designer's photos may also be reused for a day without asking.
  const st = fs.statSync(full), etag = `"${st.size.toString(16)}-${Math.round(st.mtimeMs).toString(16)}"`;
  const cache = isPage ? 'no-store' : /^ballroom\/(photos|gallery)\/.+\.(jpe?g|png|webp)$/.test(rel) ? 'public, max-age=86400' : 'no-cache';
  if (!isPage && req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, 'Cache-Control': cache }); return res.end(); }
  let buf = fs.readFileSync(full);
  // Pages are never cached and point at versioned assets, so a deploy reaches every device straight away.
  if (isPage) buf = Buffer.from(buf.toString('utf8').replace(/(href|src)="((?:\.\.\/)?(?:styles\.css|app\.js))"/g, `$1="$2?v=${BUILD}"`).replace('<head>', `<head>\n<meta name="build" content="${BUILD}">`));
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Content-Length': buf.length,
    'Cache-Control': cache, ...(isPage ? {} : { ETag: etag }), 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  res.end(req.method === 'HEAD' ? undefined : buf);
}

http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    if (!res.headersSent) send(res, e.code === 413 ? 413 : e.code === 400 ? 400 : 500, { error: e.code === 413 ? 'File is too large (max 20 MB).' : e.code === 400 ? 'Bad request.' : 'Something went wrong.' });
    if (!e.code) console.error(e);
  });
}).listen(PORT, HOST, () => console.log(`wedding planner on http://${HOST}:${PORT}${BASE}/`));
