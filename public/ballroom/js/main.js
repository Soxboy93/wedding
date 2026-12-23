// The app: wires the 3D view and the editor to the page — catalog, properties, modals, saving.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { Viewer } from './scene.js';
import { Editor, effective, isDining } from './editor.js';
import { THEMES, STYLES, themePicks, planSvg, stylesFor, scorePlan } from './planner.js';
import { ITEMS, CATEGORIES, byId, CHAIRS, CHARGERS, GLASSES, KOSHA_SOFAS, COLORS, CUSTOM_REF, customSpec, SUPPLIERS, supplierOf, isRental, spot, sourceText, sizeText } from './catalog.js';
import { SECTIONS, X0, Z0, STAGE } from './room.js';
import { CARPETS, FLOWER_SETS } from './textures.js';
import { defaultSeats, tableSize, STOOL_DEFAULT, compose } from './models.js';
import { store, FRAMED } from './store.js';
import { createGallery } from './gallery.js';
import { parse, EXAMPLES } from './commands.js';
import { setupPro } from './pro.js';

// ---------------------------------------------------------------- small helpers
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const r2 = (v) => Math.round(v * 100) / 100;
const deg = (r) => Math.round((((r || 0) * 180) / Math.PI % 360 + 360) % 360);
const STOOLS = ITEMS.filter((x) => x.cat === 'stools');
const COCKTAILS = ITEMS.filter((x) => x.cat === 'cocktail');
// In the one-page copies the photos come in packs after the room is on screen; until its pack is here a photo is a blank with its name.
const BLANK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='3'/%3E#";
const photoUrl = (it) => (it && it.photo ? (window.BALLROOM_PHOTOS && window.BALLROOM_PHOTOS[it.photo]) || (window.BALLROOM_PACKS ? BLANK + it.photo : `photos/${it.photo}`) : null);
if (window.BALLROOM_PACKS) {
  const swap = (img) => { if (img.src && img.src.startsWith(BLANK)) { const u = (window.BALLROOM_PHOTOS || {})[img.src.slice(BLANK.length)]; if (u) img.src = u; } };
  addEventListener('ballroom-photos', () => document.querySelectorAll('img').forEach(swap));
  document.addEventListener('load', (e) => { if (e.target.tagName === 'IMG') swap(e.target); }, true);
}
const catOf = (it) => CATEGORIES.find((c) => c.id === it.cat);
const OFFLINE = location.protocol === 'file:' || !!window.BALLROOM_STANDALONE;
// Phone layout: bottom navigation, slide-up panels and touch controls.
const MQ = matchMedia('(max-width: 900px), (max-height: 520px)');
const isMobile = () => MQ.matches;
const TOUCH = (navigator.maxTouchPoints || 0) > 0;
const DECOR_ICON = { kosha: '♛', dancefloor: '◇', runway: '┃', riser: '▭', arch: '∩', column: '❘', flowerwall: '✿', cake: '♨', sweetheart: '♡', buffet: '▤', dj: '♫', ledscreen: '▣', speaker: '◉', movinghead: '✦', uplight: '☼', drape: '⫴', drapecol: '❘', ceildrape: '⌒', candles: '🕯', tree: '❦', easel: '✎', table: '▭' };

function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms);
}
function download(name, data, type = 'text/plain') {
  if (FRAMED) {
    if (typeof data === 'string' && data.startsWith('data:image')) return toast('Right-click (or long-press) the picture and choose “Save image”.', 5000);
    navigator.clipboard.writeText(String(data).replace(/^\ufeff/, '')).then(() => toast('Downloads are blocked here, so it was copied — paste it into a spreadsheet or a file.', 5000), () => toast('Downloads are blocked in this preview — open the full app to save files.', 5000));
    return;
  }
  const a = document.createElement('a');
  a.href = typeof data === 'string' && data.startsWith('data:') ? data : URL.createObjectURL(new Blob([data], { type }));
  a.download = name; document.body.append(a); a.click(); a.remove();
}
const csv = (rows) => '﻿' + rows.map((r) => r.map((c) => { const s = String(c ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');
const fileName = (s) => String(s || 'ballroom').replace(/[^\w؀-ۿ -]+/g, '').trim().replace(/\s+/g, '-') || 'ballroom';

// ---------------------------------------------------------------- modal
const modal = $('#modal'), sheet = $('.sheet', modal);
function openModal(html, { wide = false, onClose = null } = {}) {
  sheet.className = 'sheet' + (wide ? ' wide' : '');
  sheet.onclick = null; sheet.onchange = null;
  sheet.innerHTML = `<button class="x noprint" data-close aria-label="Close">×</button>${html}`;
  modal.hidden = false; modal.onClose = onClose;
  sheet.scrollTop = 0;
  return sheet;
}
function closeModal() { if (modal.hidden) return; modal.hidden = true; sheet.innerHTML = ''; const f = modal.onClose; modal.onClose = null; if (f) f(); }
modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) closeModal(); });

// ---------------------------------------------------------------- the 3D view and the editor
const viewer = new Viewer($('#view'));
const editor = new Editor(viewer);
window.ballroom = { viewer, editor, run: (a) => runAction(a), get pro() { return pro; } };
let pro = null; // the planner's tools (pro.js), set up once everything they use exists

// ---------------------------------------------------------------- storage: this device + the planner server
const LS_DESIGNS = 'ballroom:designs', LS_CUR = 'ballroom:current';
const ROOM_DEFAULTS = { section: 'all', ceiling: 6, carpet: 'hyatt', wall: '#bdbec0', stage: false, curtains: 'open' };
let designs = {};
try { designs = JSON.parse(store.get(LS_DESIGNS) || '{}') || {}; } catch { designs = {}; }
let current = null;
const server = { on: false, user: null, ai: false };
const planner = { guests: [], target: null, names: null };
// the names Auto layout writes on the signs
Object.defineProperty(editor, 'names', { get() { const both = planner.names || 'Yazan & Jude', [groom, bride] = both.split(/\s*&\s*/); return { both, groom, bride: bride || groom }; } });

async function api(path, opts = {}) {
  const r = await fetch('../api/' + path, { credentials: 'same-origin', ...opts, headers: { 'x-requested-with': 'wedding', 'content-type': 'application/json', ...(opts.headers || {}) } });
  if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
  return r.json();
}
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

async function connect() {
  if (OFFLINE) return;
  try {
    const me = await withTimeout(api('me'), 3000);
    if (!me.user) return;
    server.on = true; server.user = me.user;
    const [st, bd] = await Promise.all([api('state').catch(() => null), api('ballroom').catch(() => null)]);
    server.ai = !!(st && st.aiReady);
    if (st && st.state) {
      planner.guests = (st.state.guests || []).filter((g) => g.status !== 'no');
      planner.target = st.state.settings && st.state.settings.guests;
      const iv = st.state.invitation || {};
      planner.names = `${iv.groom_en || 'Yazan'} & ${iv.bride_en || 'Jude'}`;
    }
    if (bd && bd.designs) for (const d of Object.values(bd.designs)) if (!designs[d.id] || (d.updatedAt || 0) > (designs[d.id].updatedAt || 0)) designs[d.id] = d;
    if (bd && Array.isArray(bd.favs)) gallery.mergeFavs(bd.favs);
    writeLocal();
  } catch { /* not signed in or no server: this device only */ }
}
function writeLocal() {
  if (!store.set(LS_DESIGNS, JSON.stringify(designs)) && !FRAMED) { toast('This browser is out of storage space — export your design to keep it safe.'); }
}
const setSave = (t) => { $('#saveState').textContent = t; };
let saveTimer = null, dirty = false;
function scheduleSave() {
  if (!current) return;
  current.updatedAt = Date.now(); dirty = true;
  setSave('Saving…');
  clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 700);
}
async function saveNow() {
  clearTimeout(saveTimer);
  if (!current || !dirty) return;
  dirty = false;
  designs[current.id] = current;
  writeLocal();
  store.set(LS_CUR, current.id);
  if (!server.on) return setSave('Saved on this device');
  try { await api('ballroom/' + encodeURIComponent(current.id), { method: 'PUT', body: JSON.stringify(current) }); setSave('Saved · shared with your planner'); }
  catch (e) { setSave(e.status === 401 ? 'Saved on this device (signed out)' : 'Saved on this device — will sync later'); dirty = e.status !== 401; }
}
window.addEventListener('beforeunload', () => { if (dirty) { designs[current.id] = current; writeLocal(); } });
window.addEventListener('online', () => { if (dirty) saveNow(); });

// ---------------------------------------------------------------- guests
const partySize = (g) => { const s = Math.max(1, Number(g.seats) || 1); return g.status === 'yes' ? Math.min(s, Number(g.attending) || s) : s; };
function guestList() {
  if (planner.guests.length) return planner.guests.map((g) => ({ id: g.id, name: g.name, n: partySize(g), side: g.side, status: g.status }));
  return (current.guests || []).map((g) => ({ ...g, n: g.n || 1 }));
}
function guestTotal() {
  const L = guestList();
  if (L.length) return L.reduce((a, g) => a + g.n, 0);
  return Number(current.guestCount) || Number(planner.target) || 0;
}

// ---------------------------------------------------------------- designs
const DEFAULT_LAYOUT = {
  section: 'all', guests: 300, style: 'same', theme: '', from: '', table: 'p05-01', table2: 'p11-01', size: 0, seats: 0, chair: 'p35-03', cloth: 'none', clothColor: 'ivory', runner: 'none',
  charger: 'p62-01', glass: 'p66-01', centerpiece: 'mix', flower: 'white', kosha: 'none', sofa: 'p56-01', dance: 8, floor: 'whitegloss', raised: true, focal: 'candles', above: 'none',
  family: 18, // one long table per family, each on its side of the dance floor
  friends: 100, friendsTable: 'p27-05', friendsStool: STOOL_DEFAULT, friendsPer: 5, friendsAt: 'both', // the friends' area: high tables with bar stools
  runway: true, columns: true, buffet: false, dessert: false, bar: false, coffee: false, kids: false, photo: false, gift: true, seatchart: false, cake: true, dj: true, band: false, sound: true, show: true,
  uplights: true, uplightColor: '#ffb36b', easel: true, aisle: 0.7, adapt: true,
};
function blankDesign(name) {
  return { id: uid(), name: name || 'Our wedding', roomV: 2, room: { ...ROOM_DEFAULTS }, mood: 'reception', items: [], createdAt: Date.now(), updatedAt: Date.now() };
}
function openDesign(d, { intro = false } = {}) {
  saveNow();
  if (pro) pro.reset();
  current = d;
  // designs made before the room was matched to the hotel's photos move to the real carpet and wall colour
  if (!d.roomV) { if (d.room && d.room.carpet === 'royal') delete d.room.carpet; if (d.room && d.room.wall === '#d8cbb5') delete d.room.wall; d.roomV = 2; }
  d.room = { ...ROOM_DEFAULTS, ...(d.room || {}) };
  viewer.buildRoom({ ...d.room });
  editor.load(d);
  editor.undoStack = []; editor.redoStack = [];
  editor.settle([...editor.objs.keys()]);
  setMood(d.mood || 'reception', false);
  $('#designName').value = d.name || 'Our wedding';
  store.set(LS_CUR, d.id);
  setSave(server.on ? 'Saved · shared with your planner' : 'Saved on this device');
  viewer.fitTop();
  if (intro) { viewer.camera.position.set(-2, 14, 24); viewer.controls.target.set(0, 0.5, 0); viewer.controls.update(); viewer.frame('overview'); }
  renderProps(); renderStatus();
}
function makeDefault() {
  const d = blankDesign(planner.names ? `${planner.names} · Grand Ballroom` : 'Our wedding');
  designs[d.id] = d;
  current = d;
  viewer.buildRoom({ ...d.room });
  editor.load(d);
  const guests = guestTotal() || 300;
  d.layout = { ...DEFAULT_LAYOUT, guests };
  editor.applyLayout(d.layout);
  editor.undoStack = [];
  return d;
}

// ---------------------------------------------------------------- lighting & views
function focusPoint() {
  let best = null;
  for (const o of editor.objs.values()) {
    const m = o.o.model;
    const rank = m === 'kosha' ? 3 : m === 'sweetheart' ? 2 : m === 'dancefloor' ? 1 : 0;
    if (rank && (!best || rank > best.rank)) best = { rank, o };
  }
  if (!best) return null;
  const { d, o } = best.o, r = d.r || 0;
  if (best.rank === 3) { // the sofa on the kosha
    const lz = -(o.d || 4) / 2 + 1.5, x = d.x + Math.sin(r) * lz, z = d.z + Math.cos(r) * lz;
    return { x, z, r: 3, fx: Math.sin(r) * 3, fz: Math.cos(r) * 3 };
  }
  return { x: d.x, z: d.z, r: best.rank === 1 ? (o.w || 6) / 2 + 0.5 : 2.5 };
}
function setMood(m, save = true) {
  viewer.setMood(m, focusPoint());
  if (sheetOpen === 'quick') requestAnimationFrame(renderQuick);
  $$('[data-mood]').forEach((b) => b.classList.toggle('on', b.dataset.mood === m));
  if (current && current.mood !== m) { current.mood = m; if (save) scheduleSave(); }
}
function setView(v) {
  if (pro) pro.onView(v);
  viewer.setView(v);
  $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  $('#walkpad').hidden = v !== 'walk';
  if (v === 'walk') { editor.select([]); if (isMobile()) setSheet(null); toast(TOUCH ? 'Drag to look around · hold an arrow to walk' : 'Drag to look around · W A S D or the arrows to walk'); }
  renderSelbar(); renderQuick();
}

// ---------------------------------------------------------------- catalog
let catSel = 'dining', query = '', supp = SUPPLIERS.some((x) => x.id === store.get('ballroom-supplier')) ? store.get('ballroom-supplier') : 'all';
const ofSupp = (it) => supp === 'all' || (it.supplier || 'venue') === supp;
const TAP = TOUCH ? 'Tap' : 'Click';
function renderCats() {
  const counts = {};
  for (const it of ITEMS) if (ofSupp(it)) counts[it.cat] = (counts[it.cat] || 0) + 1;
  if (!counts[catSel]) catSel = (CATEGORIES.find((c) => counts[c.id]) || CATEGORIES[0]).id;
  $('#supps').innerHTML = [{ id: 'all', name: 'All' }, ...SUPPLIERS].map((x) => `<button class="chip ${x.id === supp ? 'on' : ''}" data-supp="${x.id}">${esc(x.name)}<small>${x.id === 'all' ? ITEMS.length : ITEMS.filter((it) => (it.supplier || 'venue') === x.id).length}</small></button>`).join('');
  $('#cats').innerHTML = CATEGORIES.filter((c) => counts[c.id]).map((c) => `<button data-cat="${c.id}" class="${c.id === catSel && !query ? 'on' : ''}">${esc(c.name)}<small>${counts[c.id] || 0}</small></button>`).join('');
}
function cardHtml(it) {
  const url = photoUrl(it);
  const pic = url ? `<img ${it.supplier === 'class' ? 'class="fit" ' : ''}loading="lazy" src="${url}" alt="">` : `<span class="ph">${DECOR_ICON[it.opts.model] || '❀'}</span>`;
  return `<button class="card" draggable="true" data-ref="${it.id}" title="${esc(it.name)}">${pic}<span class="nm">${esc(it.name)}</span><span class="pg">${esc(sourceText(it))}${sizeText(it) ? ` · ${sizeText(it)}` : ''}</span></button>`;
}
const hay = (it) => it.hay || Object.defineProperty(it, 'hay', { value: `${it.name} ${it.id} ${it.no ? 'no ' + it.no : ''} ${supplierOf(it).name} ${catOf(it).name} ${Object.values(it.opts).join(' ')}`.toLowerCase() }).hay;
function renderCards() {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = words.length ? ITEMS.filter((it) => ofSupp(it) && words.every((w) => hay(it).includes(w))) : ITEMS.filter((it) => it.cat === catSel && ofSupp(it));
  const c = CATEGORIES.find((x) => x.id === catSel);
  const hint = words.length ? `${list.length} matches.`
    : c.dressing ? `${TAP} to put this on the selected tables (or on every table if none is selected).`
      : catSel === 'chairs' ? `${TAP} to use these chairs at the selected tables — or, with nothing selected, to add a single chair.`
        : catSel === 'lounge' ? `${TAP} to add. With the kosha selected, it puts the sofa on the kosha.`
          : TOUCH ? 'Tap to add it to the room, then drag it into place.' : 'Drag onto the floor, or click to add in the middle of the view.';
  $('#catHint').textContent = hint;
  $('#cards').innerHTML = list.map(cardHtml).join('') || '<p class="empty">Nothing matches — try another word.</p>';
}
$('#cats').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]'); if (!b) return;
  catSel = b.dataset.cat; query = ''; $('#search').value = '';
  renderCats(); renderCards(); $('#cards').scrollTop = 0;
});
$('#supps').addEventListener('click', (e) => { const b = e.target.closest('[data-supp]'); if (!b) return; supp = b.dataset.supp; store.set('ballroom-supplier', supp); renderCats(); renderCards(); $('#cards').scrollTop = 0; });
$('#search').addEventListener('input', (e) => { query = e.target.value; renderCats(); renderCards(); });
$('#cards').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ref]'); if (!b) return;
  // a new piece closes the panel so you can see and move it; dressing the tables keeps it open to try more
  if (useCatalogItem(b.dataset.ref) === 'added' && isMobile()) { setSheet(null); toast('Added — drag it into place', 2200); }
});
$('#cards').addEventListener('dragstart', (e) => {
  const b = e.target.closest('[data-ref]'); if (!b) return;
  e.dataTransfer.setData('text/plain', 'ballroom:' + b.dataset.ref); e.dataTransfer.effectAllowed = 'copy';
});

const diningSel = () => editor.selected().filter((o) => o.o.dining);
const allDining = () => [...editor.objs.values()].filter((o) => o.o.dining);
function useCatalogItem(ref, at = null, place = false) {
  const it = byId[ref]; if (!it) return;
  const c = catOf(it);
  if (c.dressing) {
    let targets = at && at.owner ? [editor.objs.get(at.owner)].filter((o) => o && o.o.dining) : diningSel();
    const all = !targets.length;
    if (all) targets = allDining();
    if (!targets.length) return void toast('Add some dining tables first.');
    editor.update(targets.map((o) => o.d.id), { [c.dressing]: ref });
    return void toast(`${c.dressing === 'charger' ? 'Show plate' : 'Glasses'} set on ${all ? 'all ' : ''}${targets.length} table${targets.length > 1 ? 's' : ''}`);
  }
  if (!at && !place && it.cat === 'stools' && editor.selected().length && editor.selected().every(isHighTable)) {
    const t = editor.selected();
    editor.update(t.map((o) => o.d.id), { stool: ref }); // tables without stools get four
    const bare = t.filter((o) => !(o.o.stools > 0)); if (bare.length) editor.update(bare.map((o) => o.d.id), { stools: 4 });
    return void toast(`Stools set on ${t.length} high table${t.length > 1 ? 's' : ''}`);
  }
  if (!at && !place && (it.cat === 'chairs' || it.cat === 'stools') && diningSel().length) {
    const t = diningSel();
    editor.update(t.map((o) => o.d.id), { chair: ref });
    return void toast(`Chairs changed on ${t.length} table${t.length > 1 ? 's' : ''}`);
  }
  if (!at && !place && it.cat === 'lounge') {
    const k = editor.selected().find((o) => o.o.model === 'kosha');
    if (k) { editor.update([k.d.id], { sofa: ref }); return void toast('Sofa set on the kosha'); }
  }
  let p = at && at.point;
  if (!p) {
    p = viewer.view === 'top' ? viewer.topControls.target.clone() : viewer.floorPoint(new THREE.Vector2(0, -0.1)) || viewer.controls.target.clone();
    const b = viewer.room.bounds;
    if (p.x < b.x0 || p.x > b.x1 || Math.abs(p.z) > -Z0) p = viewer.controls.target.clone();
  }
  const obj = editor.add(ref, p.x, p.z);
  if (!['kosha', 'dancefloor', 'runway', 'riser', 'dancetruss'].includes(obj.o.model)) findFree(obj);
  renderProps();
  return 'added';
}
// Nudge a newly added piece out of the way of what is already there.
function findFree(obj) {
  const rad = (o) => Math.max(o.foot ? o.foot.w : 0.6, o.foot ? o.foot.d : 0.6) / 2 + (o.o.dining || o.o.stools > 0 ? 0.75 : 0); // chairs and stools ring their table
  const me = rad(obj), x0 = obj.d.x, z0 = obj.d.z;
  const clash = (x, z) => { for (const o of editor.objs.values()) { if (o === obj || ['dancefloor', 'runway', 'riser', 'kosha', 'dancetruss'].includes(o.o.model)) continue; if (Math.hypot(o.d.x - x, o.d.z - z) < me + rad(o) + 0.1) return true; } return false; };
  if (!clash(x0, z0)) return;
  const b = viewer.room.bounds;
  for (let ring = 1; ring < 40; ring++) {
    const rr = ring * 0.5, n = Math.max(8, ring * 6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = x0 + Math.cos(a) * rr, z = z0 + Math.sin(a) * rr;
      if (x < b.x0 + me || x > b.x1 - me || Math.abs(z) > -Z0 - me) continue;
      if (!clash(x, z)) { obj.d.x = x; obj.d.z = z; editor.settle([obj.d.id]); return; }
    }
  }
}

// ---------------------------------------------------------------- pointer: select, drag, look
const canvas = viewer.renderer.domElement;
let press = null;
const guides = new THREE.Group(); viewer.scene.add(guides);
const ndcOf = (e) => { const r = canvas.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
function restoreControls() { viewer.controls.enabled = viewer.view === 'orbit' && !viewer.walk.on; viewer.topControls.enabled = viewer.view === 'top' && !viewer.walk.on; }
// Mouse: press a piece to select and drag it. Touch: a tap selects; one finger on a piece that is already
// selected moves it, anywhere else it turns the camera; holding a finger still on a piece picks it up.
const fingers = new Set();
let multiPick = false, holdT = 0;
// "Select several": every tap adds or removes a piece, dragging on the empty floor draws a box around pieces
function setMulti(on, quiet) {
  multiPick = on;
  for (const b of $$('[data-act="selmode"]')) b.classList.toggle('on', on);
  const chip = $('#selChip span'); if (chip) chip.textContent = on ? 'Done' : 'Select';
  if (!on) hideMarquee();
  if (on && isMobile()) setSheet(null);
  renderSelbar();
  if (!quiet) toast(on ? (TOUCH ? 'Tap pieces to select them, or drag a box around them. Then drag one to move them all.' : 'Click pieces to select them, or drag a box around them. Then drag one to move them all.') : 'Selecting one piece at a time', 3200);
}
function hideMarquee() { $('#marquee').hidden = true; }
function drawMarquee(p, e) {
  const r = $('#stage').getBoundingClientRect(), m = $('#marquee');
  m.hidden = false;
  m.style.left = Math.min(p.x, e.clientX) - r.left + 'px'; m.style.top = Math.min(p.y, e.clientY) - r.top + 'px';
  m.style.width = Math.abs(e.clientX - p.x) + 'px'; m.style.height = Math.abs(e.clientY - p.y) + 'px';
}
// every piece whose middle is inside the box drawn from the press point to the pointer
function boxSelect(p, e) {
  const a = ndcOf({ clientX: Math.min(p.x, e.clientX), clientY: Math.max(p.y, e.clientY) }), c = ndcOf({ clientX: Math.max(p.x, e.clientX), clientY: Math.min(p.y, e.clientY) });
  const cam = viewer.activeCamera, ids = [];
  for (const [id, o] of editor.objs) {
    if (editor.sel.has(id)) continue;
    const v = editor.centerOf([id]); v.y = (o.d.y || 0) + 0.4; v.project(cam);
    if (v.z < 1 && v.x >= a.x && v.x <= c.x && v.y >= a.y && v.y <= c.y) ids.push(id);
  }
  if (ids.length) editor.select(ids, true);
  return ids.length;
}
// a held finger must not open the browser's long-press menu: that would cancel the touch mid-drag
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
function beginDrag(ndc, obj, hit) {
  viewer.controls.enabled = false; viewer.topControls.enabled = false;
  press.plane = obj.d.y || 0;
  press.start = viewer.floorPoint(ndc, press.plane);
  press.primary = hit.owner;
  press.orig = new Map([...editor.sel].map((id) => { const o = editor.objs.get(id); return [id, { x: o.d.x, z: o.d.z }]; }));
}
function endPress() {
  clearTimeout(holdT);
  const p = press; press = null;
  if (p && p.hit && p.moved && p.start) { drawGuides([]); renderProps(); }
  canvas.style.cursor = '';
  if (!fingers.size) restoreControls();
  return p;
}
$('#view').addEventListener('pointerdown', (e) => {
  if (e.target !== canvas) return;
  const touch = e.pointerType === 'touch';
  if (touch) {
    fingers.add(e.pointerId);
    // a second finger means pinch or pan: drop any drag and leave it to the camera
    if (fingers.size > 1) { if (press && !press.walk) endPress(); return; }
  }
  if (viewer.walk.on) { press = { walk: true, id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); return; }
  if (e.button !== 0) return;
  const ndc = ndcOf(e), hit = viewer.pick(ndc);
  press = { id: e.pointerId, x: e.clientX, y: e.clientY, hit, moved: false, touch, add: e.shiftKey || e.ctrlKey || e.metaKey || (touch && multiPick) };
  if (!hit) { if (press.add && (multiPick || !touch)) { press.box = true; viewer.controls.enabled = false; viewer.topControls.enabled = false; } return; }
  const obj = editor.objs.get(hit.owner); if (!obj) { press.hit = null; return; }
  if (press.add) { if (editor.sel.has(hit.owner)) beginDrag(ndc, obj, hit); return; } // a selected piece drags the whole selection
  if (touch && !editor.sel.has(hit.owner)) {
    const mine = press;
    holdT = setTimeout(() => {
      if (press !== mine || mine.moved) return;
      editor.select([hit.owner]); navigator.vibrate?.(12);
      beginDrag(ndc, obj, hit);
    }, 380);
    return;
  }
  if (!editor.sel.has(hit.owner)) editor.select([hit.owner]);
  beginDrag(ndc, obj, hit);
}, true);
window.addEventListener('pointermove', (e) => {
  if (!press) { if (e.pointerType !== 'touch') hover(e); return; }
  if (e.pointerId !== press.id) return;
  if (press.walk) { viewer.walkLook(e.clientX - press.x, e.clientY - press.y); press.x = e.clientX; press.y = e.clientY; return; }
  if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < (press.touch ? 9 : 5)) return;
  if (press.box) { press.moved = true; drawMarquee(press, e); return; }
  if (!press.hit || !press.start) { press.moved = true; clearTimeout(holdT); return; }
  if (!press.moved) { press.moved = true; editor.snap(); canvas.style.cursor = 'grabbing'; }
  const p = viewer.floorPoint(ndcOf(e), press.plane); if (!p) return;
  const o0 = press.orig.get(press.primary);
  let nx = o0.x + p.x - press.start.x, nz = o0.z + p.z - press.start.z;
  const lines = [];
  if (!e.altKey) [nx, nz] = snapPos(nx, nz, press.orig, lines);
  const dx = nx - o0.x, dz = nz - o0.z;
  for (const [id, o] of press.orig) { const ob = editor.objs.get(id); if (!ob) continue; ob.d.x = o.x + dx; ob.d.z = o.z + dz; editor.clamp(ob.d); }
  editor.settle([...press.orig.keys()]);
  drawGuides(lines);
  editor.emit('change', { move: true });
});
window.addEventListener('pointerup', (e) => {
  fingers.delete(e.pointerId);
  if (!press || e.pointerId !== press.id) { if (!press && !fingers.size) restoreControls(); return; }
  const p = endPress();
  if (p.walk) return;
  if (p.box) { hideMarquee(); if (p.moved) { const n = boxSelect(p, e); if (n) toast(`${editor.sel.size} pieces selected`, 1600); } return; }
  if (p.hit && p.add && !p.moved) editor.select([p.hit.owner], true);
  else if (p.hit && !p.moved && !p.start) editor.select([p.hit.owner]);
  else if (!p.hit && !p.moved && !p.add && e.target === canvas) editor.select([]);
});
window.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); if (press) { press.moved = true; endPress(); } drawGuides([]); if (!fingers.size) restoreControls(); });
canvas.addEventListener('dblclick', (e) => {
  if (viewer.view !== 'orbit' || viewer.walk.on) return;
  const hit = viewer.pick(ndcOf(e)); if (!hit) return;
  const o = editor.objs.get(hit.owner); if (!o) return;
  const t = new THREE.Vector3(o.d.x, (o.d.y || 0) + 0.7, o.d.z), dir = viewer.camera.position.clone().sub(t).setY(0).normalize();
  viewer.tween(t.clone().addScaledVector(dir, 4.2).setY((o.d.y || 0) + 2.4), t);
});
let hoverT = 0;
function hover(e) {
  if (e.target !== canvas || viewer.walk.on) return;
  const now = performance.now(); if (now - hoverT < 90) return; hoverT = now;
  canvas.style.cursor = viewer.pick(ndcOf(e)) ? 'grab' : '';
}
// Snap to a 5 cm grid and line up with other pieces of the same kind.
function snapPos(x, z, moving, lines) {
  if (!editor.snapOn) return [x, z];
  const prim = editor.objs.get(press.primary), kind = prim.o.dining ? 'dining' : prim.o.model;
  let bx = null, bz = null, dxBest = 0.14, dzBest = 0.14;
  for (const o of editor.objs.values()) {
    if (moving.has(o.d.id)) continue;
    if ((o.o.dining ? 'dining' : o.o.model) !== kind) continue;
    const ax = Math.abs(o.d.x - x), az = Math.abs(o.d.z - z);
    if (ax < dxBest) { dxBest = ax; bx = o; }
    if (az < dzBest) { dzBest = az; bz = o; }
  }
  const g = editor.snapGrid;
  if (bx) { x = bx.d.x; lines.push([x, Math.min(z, bx.d.z), x, Math.max(z, bx.d.z)]); } else x = Math.round(x / g) * g;
  if (bz) { z = bz.d.z; lines.push([Math.min(x, bz.d.x), z, Math.max(x, bz.d.x), z]); } else z = Math.round(z / g) * g;
  return [x, z];
}
function drawGuides(lines) {
  guides.clear();
  if (!lines.length) return viewer.invalidate();
  const y = (press && press.plane || 0) + 0.04, pts = [];
  for (const [x1, z1, x2, z2] of lines) pts.push(x1, y, z1, x2, y, z2);
  const l = new LineSegments2(new LineSegmentsGeometry().setPositions(pts), editor.lineMatSoft);
  l.renderOrder = 9; guides.add(l); viewer.invalidate();
}
editor.snapOn = store.get('ballroom-snap') !== '0';

// drop from the catalog
const viewEl = $('#view');
viewEl.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
viewEl.addEventListener('drop', (e) => {
  e.preventDefault();
  const s = e.dataTransfer.getData('text/plain'); if (!s.startsWith('ballroom:')) return;
  const ref = s.slice(9), ndc = ndcOf(e), hit = viewer.pick(ndc);
  const point = viewer.floorPoint(ndc, 0);
  if (!point) return toast('Drop it onto the floor.');
  const b = viewer.room.bounds;
  if (point.x < b.x0 || point.x > b.x1 || Math.abs(point.z) > -Z0) return toast('That spot is outside the room.');
  useCatalogItem(ref, { point, owner: hit && hit.owner });
});

// ---------------------------------------------------------------- keyboard
const WALK_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift']);
window.addEventListener('keydown', (e) => {
  const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
  if (gallery.isOpen()) { if (gallery.key(e)) e.preventDefault(); return; }
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (k === 'escape') { if (!modal.hidden) closeModal(); else if (pro.mode()) pro.close(); else if (viewer.walk.on) setView('orbit'); else editor.select([]); return; }
  if (typing || !modal.hidden) return;
  if (viewer.walk.on && !mod && WALK_KEYS.has(k)) { viewer.walk.keys.add(k); e.preventDefault(); return; }
  const ids = [...editor.sel];
  if (mod && k === 'z') { e.shiftKey ? editor.redo() : editor.undo(); e.preventDefault(); }
  else if (mod && k === 'y') { editor.redo(); e.preventDefault(); }
  else if (mod && k === 'd') { if (ids.length) editor.duplicate(ids); e.preventDefault(); }
  else if (mod && k === 'a') { editor.select([...editor.objs.keys()]); e.preventDefault(); }
  else if (mod && k === 's') { saveNow(); toast('Saved'); e.preventDefault(); }
  else if (mod) return;
  else if ((k === 'delete' || k === 'backspace') && ids.length) { editor.remove(ids); e.preventDefault(); }
  else if ((k === 'q' || k === 'e') && ids.length) editor.rotate(ids, (k === 'q' ? 1 : -1) * (e.shiftKey ? Math.PI / 4 : Math.PI / 12));
  else if (k.startsWith('arrow') && ids.length) {
    const s = e.shiftKey ? 0.5 : 0.05;
    const [dx, dz] = { arrowleft: [-s, 0], arrowright: [s, 0], arrowup: [0, -s], arrowdown: [0, s] }[k];
    editor.moveBy(ids, dx, dz); renderProps(); e.preventDefault();
  } else if (k === 'f' && ids.length) focusSelection();
  else if (k === '1') setView('orbit'); else if (k === '2') setView('top'); else if (k === '3') setView('walk');
});
window.addEventListener('keyup', (e) => viewer.walk.keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => viewer.walk.keys.clear());
$$('#walkpad [data-pad]').forEach((b) => {
  const on = (e) => { e.preventDefault(); viewer.walk.keys.add(b.dataset.pad); };
  const off = () => viewer.walk.keys.delete(b.dataset.pad);
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
});
function focusSelection() {
  const sel = editor.selected(); if (!sel.length) return;
  const c = editor.centerOf(sel.map((o) => o.d.id));
  if (viewer.view === 'top') { viewer.topControls.target.set(c.x, 0, c.z); viewer.ortho.position.set(c.x, 50, c.z); viewer.ortho.zoom = 2.2; viewer.ortho.updateProjectionMatrix(); viewer.topControls.update(); viewer.invalidate(); return; }
  const t = new THREE.Vector3(c.x, 0.7, c.z), dir = viewer.camera.position.clone().sub(t).setY(0).normalize();
  viewer.tween(t.clone().addScaledVector(dir, 5.5).setY(3), t);
}

// ---------------------------------------------------------------- properties panel
const FINISHES = ['white', 'cream', 'black', 'gold', 'champagne', 'silver', 'pewter', 'copper', 'mirror', 'walnut', 'oak', 'stone'];
const TOPS = ['glass', 'white', 'black', 'mirror', 'marble', 'stone', 'wood', 'gold'];
const FRAMES = ['white', 'cream', 'black', 'gold', 'silver', 'clear', 'goldclear', 'smoke', 'walnut', 'oak', 'rattan'];
const PALETTE = ['white', 'ivory', 'cream', 'beige', 'champagne', 'taupe', 'blush', 'pink', 'rose', 'lilac', 'purple', 'burgundy', 'red', 'sage', 'green', 'olive', 'emerald', 'teal', 'lightblue', 'blue', 'navy', 'grey', 'charcoal', 'black', 'gold', 'silver', 'brown'];
const DRAPE_COLS = ['navy', 'blue', 'lightblue', 'teal', 'white', 'ivory', 'champagne', 'gold', 'blush', 'pink', 'lilac', 'purple', 'burgundy', 'red', 'emerald', 'sage', 'silver', 'black'];
const DRAPE_STYLES = [['straight', 'Straight'], ['swag', 'Swags on top'], ['tieback', 'Tied back'], ['austrian', 'Austrian festoon'], ['crisscross', 'Criss-cross'], ['layered', 'Layered sheer'], ['waterfall', 'Waterfall'], ['curved', 'Curved backdrop']];
const screenInfo = (o) => { const w = o.w || 5, h = o.h || 3, cols = Math.max(1, Math.round(w / 0.5)), rows = Math.max(1, Math.round(h / 0.5)); return { w, h, cols, rows, panels: cols * rows, area: r2(w * h), top: (o.lift ?? 0.6) + h }; };
const modelFields = (o) => { const f = MODEL_FIELDS[o.model] || autoFields(o); return typeof f === 'function' ? f(o) : f; };
// Pieces without a list of their own get the options their catalog entry has.
const AUTO = new Map();
function autoFields(o) {
  if (!AUTO.has(o.model)) {
    const keys = new Set(); for (const it of ITEMS) if (it.opts.model === o.model) for (const k of Object.keys(it.opts)) keys.add(k);
    const has = (k) => keys.has(k), out = [];
    if (has('text')) out.push(F.text('text', 'Words on it'));
    if (o.model === 'chandelier') out.push(F.chips('style', 'Style', [['crystal', 'Crystal'], ['flowers', 'Flowers & globes']]));
    if (has('w')) out.push(F.num('w', 'Width', 0.3, 20, 0.1)); if (has('d')) out.push(F.num('d', ['carpet', 'aisleflowers'].includes(o.model) ? 'Length' : 'Depth', 0.3, 20, 0.1));
    if (has('h')) out.push(F.num('h', 'Height', 0.3, 5.5, 0.1)); if (has('drop')) out.push(F.num('drop', 'Hangs below the ceiling', 0.3, 4, 0.1)); if (has('lift')) out.push(F.num('lift', 'Above the floor', 0, 4, 0.1));
    if (has('flower')) out.push({ ...F.flowers(), list: ['none', ...Object.keys(FLOWER_SETS)] });
    if (has('color')) out.push(F.sw('color', 'Colour', PALETTE)); if (has('finish')) out.push(F.chips('finish', 'Finish', FINISHES));
    if (has('petals')) out.push(F.chips('petals', 'Petals along the edges', [['on', 'On'], ['off', 'Off']])); if (has('lights')) out.push(F.chips('lights', 'Fairy lights', [['on', 'On'], ['off', 'Off']]));
    AUTO.set(o.model, out);
  }
  return AUTO.get(o.model);
}
const LINENS = ['white', 'ivory', 'cream', 'champagne', 'blush', 'pink', 'rose', 'lilac', 'burgundy', 'sage', 'emerald', 'navy', 'grey', 'charcoal', 'black', 'gold', 'silver'];
const NICE = { bluewhite: 'Blue & white', goldclear: 'Gold-tint clear', clear: 'Clear', smoke: 'Smoked', lightblue: 'Light blue', whitegloss: 'White gloss', blackgloss: 'Black gloss', checker: 'Checkerboard', print: 'Printed (blue watercolour)', led: 'LED starlit', wood: 'Parquet' };
const nice = (v) => NICE[v] || String(v).charAt(0).toUpperCase() + String(v).slice(1);
const hexOf = (v) => (COLORS[v] || v);

const F = {
  num: (k, label, min, max, step = 0.1, unit = 'm') => ({ t: 'num', k, label, min, max, step, unit }),
  chips: (k, label, opts) => ({ t: 'chips', k, label, opts: opts.map((x) => (Array.isArray(x) ? x : [x, nice(x)])) }),
  sw: (k, label, list) => ({ t: 'sw', k, label, list }),
  flowers: (k = 'flower') => ({ t: 'sw', k, label: 'Flowers', list: Object.keys(FLOWER_SETS), flowers: true }),
  color: (k, label) => ({ t: 'color', k, label }),
  pick: (k, label, list, none) => ({ t: 'pick', k, label, list, none }),
  text: (k, label) => ({ t: 'text', k, label }),
};
const PLATFORM_STYLES = [['carpet', 'Carpet'], ['white', 'White'], ['mirror', 'Mirror'], ['gloss', 'Black gloss']];
const MODEL_FIELDS = {
  kosha: [F.num('w', 'Width', 3, 14, 0.25), F.num('d', 'Depth', 2.5, 6, 0.25), F.num('h', 'Height', 0.1, 1.2, 0.05), F.chips('backdrop', 'Backdrop', [['flowers', 'Flower wall'], ['arch', 'Flower arch'], ['screen', 'LED screen'], ['none', 'None']]), F.flowers(), F.pick('sofa', 'Sofa', KOSHA_SOFAS), F.sw('carpet', 'Platform', ['#e9e1d2', '#f3efe7', '#d9c7a3', '#e9c4c0', '#6d1b2b', '#1e2a52', '#145a43', '#1b1a19'])],
  dancefloor: [F.num('w', 'Width', 3, 16, 0.5), F.num('d', 'Depth', 3, 16, 0.5), F.num('h', 'Height (0.45 = level with the catwalk)', 0.03, 1, 0.01), F.chips('style', 'Floor', ['whitegloss', 'print', 'marble', 'blackgloss', 'checker', 'led', 'wood']), F.text('monogram', 'Monogram in the middle')],
  dancetruss: [F.num('w', 'Width', 4, 18, 0.5), F.num('d', 'Depth', 4, 18, 0.5), F.num('h', 'Height', 3, 5.6, 0.1), F.chips('finish', 'Truss', ['silver', 'black']), F.chips('style', 'Flower design', [['strands', 'Hanging strands (lighter, costs less)'], ['cloud', 'Full flower ceiling']]), F.chips('hang', 'Hanging strands', [[1, 'Some'], [2, 'More'], [3, 'Lots']]), F.chips('flowers', 'Flowers above', ['none', ...Object.keys(FLOWER_SETS)]), F.chips('drape', 'Tower drapes', ['none', 'white', 'ivory', 'champagne', 'blush', 'lightblue', 'blue', 'navy']), F.chips('lights', 'Lights', [['on', 'Full rig'], ['few', 'Four lights'], ['off', 'None']]), F.chips('beam', 'Light colour', [['#ffe2b0', 'Warm'], ['#ffffff', 'White'], ['#8fb4ff', 'Blue'], ['#ff9ec4', 'Pink'], ['#c9a0ff', 'Lilac'], ['#ffc85a', 'Gold']])],
  runway: [F.num('w', 'Width', 1, 4, 0.1), F.num('d', 'Length', 2, 22, 0.5), F.num('h', 'Height', 0.1, 0.8, 0.05), F.chips('style', 'Top', PLATFORM_STYLES)],
  riser: [F.num('w', 'Width', 1, 14, 0.25), F.num('d', 'Depth', 1, 8, 0.25), F.num('h', 'Height', 0.1, 1.2, 0.05), F.chips('style', 'Top', PLATFORM_STYLES)],
  arch: [F.num('w', 'Width', 1.8, 5, 0.1), F.num('h', 'Height', 2.2, 4.5, 0.1), F.flowers()],
  column: [F.num('h', 'Height', 0.6, 2.4, 0.1), F.flowers()],
  drape: (o) => [
    F.chips('style', 'Style', DRAPE_STYLES),
    F.sw('color', 'Colour', DRAPE_COLS),
    ...(['tieback', 'crisscross', 'layered', 'waterfall'].includes(o.style) ? [F.sw('color2', o.style === 'waterfall' ? 'Swags & tails' : 'Sheer layer', DRAPE_COLS)] : []),
    F.chips('fabric', 'Fabric', ['satin', 'velvet', 'chiffon']), F.chips('lights', 'Fairy lights', [['on', 'On'], ['off', 'Off']]),
    F.num('w', 'Width', 1, 24, 0.5), F.num('h', 'Height', 2, 6.5, 0.1),
    ...(o.style === 'curved' ? [F.chips('arc', 'Curve', [[90, 'Gentle'], [140, 'Deep'], [180, 'Half circle']])] : []),
  ],
  drapecol: [F.sw('color', 'Fabric', DRAPE_COLS), F.sw('color2', 'Sash', DRAPE_COLS), F.chips('sash', 'Sash', [['spiral', 'Spiral'], ['none', 'None']]), F.chips('fabric', 'Fabric', ['satin', 'velvet', 'chiffon']), F.num('h', 'Height', 1.5, 6, 0.1), { ...F.flowers(), list: ['none', ...Object.keys(FLOWER_SETS)] }],
  ceildrape: [F.sw('color', 'Colour', DRAPE_COLS), F.chips('style', 'Style', [['swags', 'Swags'], ['canopy', 'Starburst (tent)'], ['billow', 'Clouds'], ['waves', 'Waves'], ['border', 'Border swags']]), F.chips('fabric', 'Fabric', [['chiffon', 'Chiffon (sheer)'], ['satin', 'Satin']]), F.chips('lights', 'Fairy lights', [['on', 'On'], ['off', 'Off']]), F.num('w', 'Width', 3, 38, 0.5), F.num('d', 'Depth', 3, 22, 0.5), F.num('h', 'Hang height', 3, 6.5, 0.1)],
  flowerwall: [F.num('w', 'Width', 1.2, 12, 0.2), F.num('h', 'Height', 1.6, 4.5, 0.1), F.flowers()],
  cake: [F.chips('tiers', 'Tiers', [[3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7']]), F.flowers(), F.sw('clothColor', 'Table cloth', LINENS)],
  sweetheart: [F.flowers(), F.pick('chair', 'Chairs', CHAIRS), F.sw('clothColor', 'Table cloth', LINENS)],
  buffet: [F.num('w', 'Length', 2, 14, 0.5), F.sw('clothColor', 'Linen', LINENS)],
  ledscreen: [F.num('w', 'Width', 1, 24, 0.5), F.num('h', 'Height', 1, 8, 0.5), F.num('lift', 'Bottom edge above floor', 0, 4, 0.1), F.chips('mount', 'Stands on', [['stand', 'Floor stand'], ['truss', 'Truss goal-post'], ['hang', 'Hung from ceiling'], ['wall', 'Wall / stage']]), F.text('text', 'Text on screen'), F.chips('art', 'Artwork', [['', 'None'], ['leaves', 'Blue leaves']])],
  uplight: [F.color('color', 'Light colour')],
  candlewall: [F.num('w', 'Width', 1, 6, 0.2), F.num('h', 'Height', 2, 5.5, 0.25), F.flowers()],
  speaker: [F.chips('type', 'Speaker', [['stand', 'Box on stand'], ['column', 'Column (fill)'], ['array', 'Main stack with subwoofers']])],
  movinghead: [F.num('h', 'Totem height', 1, 3, 0.5), F.num('tilt', 'Beam tilt from straight up', 0, 75, 5, '°'), F.chips('finish', 'Truss', ['silver', 'black']), F.chips('beam', 'Light colour', [['#ffe2b0', 'Warm'], ['#ffffff', 'White'], ['#8fb4ff', 'Blue'], ['#ff9ec4', 'Pink'], ['#c9a0ff', 'Lilac'], ['#ffc85a', 'Gold']])],
  easel: [F.text('text', 'Sign text'), F.chips('finish', 'Easel', ['gold', 'white', 'black', 'walnut'])],
  dj: [F.chips('finish', 'Booth', ['white', 'black', 'gold', 'mirror'])],
  chair: [F.chips('frame', 'Frame', FRAMES), F.sw('seat', 'Seat', [...PALETTE, 'clear', 'stripe', 'natural'])],
  sofa: [F.sw('color', 'Fabric', PALETTE), F.chips('legs', 'Legs', ['gold', 'black', 'silver', 'walnut'])],
  pouf: [F.sw('color', 'Fabric', PALETTE)],
  bar: [F.sw('color', 'Colour', [...PALETTE, 'mirror', 'walnut', 'natural'])],
};
const DRESSING = (o) => [
  F.pick('chair', (o.h || 0.76) > 0.9 ? 'Stools' : 'Chairs', (o.h || 0.76) > 0.9 ? STOOLS : CHAIRS),
  F.chips('cloth', 'Table cloth', [['none', 'None'], ['short', 'Short'], ['floor', 'Floor length']]),
  ...(o.cloth && o.cloth !== 'none' ? [F.sw('clothColor', 'Cloth colour', LINENS)] : []),
  F.chips('runner', 'Runner', [['none', 'None'], ['satin', 'Satin runner']]),
  ...(o.runner && o.runner !== 'none' ? [F.sw('runnerColor', 'Runner colour', LINENS)] : []),
  F.pick('charger', 'Show plate', CHARGERS, true),
  F.pick('glass', 'Glasses', GLASSES, true),
  F.chips('centerpiece', 'Centerpiece', [['none', 'None'], ['low', 'Low flowers'], ['high', 'Tall stand'], ['candles', 'Candles'], ['candelabra', 'Candelabra'], ['garland', 'Flower garland']]),
  F.flowers(),
  F.sw('napkin', 'Napkins', LINENS),
  F.chips('cutlery', 'Cutlery', ['gold', 'silver', 'black', 'champagne', 'copper']),
];

function fieldHtml(f, o) {
  const v = o[f.k];
  const row = (inner, cls = '') => `<div class="row ${cls}"><label>${esc(f.label)}</label><div class="grow">${inner}</div></div>`;
  switch (f.t) {
    case 'num': return row(`<input class="in sm" type="number" data-k="${f.k}" data-num min="${f.min}" max="${f.max}" step="${f.step}" value="${v != null ? r2(v) : ''}"> <span class="muted">${f.unit}</span>`);
    case 'chips': return row(`<div class="chips">${f.opts.map(([val, lab]) => `<button class="chip ${String(v) === String(val) ? 'on' : ''}" data-k="${f.k}" data-v="${esc(val)}" ${typeof val === 'number' ? 'data-num' : ''}>${esc(lab)}</button>`).join('')}</div>`);
    case 'sw': return row(`<div class="chips">${f.list.map((c) => `<button class="sw ${String(v) === String(c) ? 'on' : ''}" title="${esc(nice(c))}" data-k="${f.k}" data-v="${esc(c)}" style="background:${f.flowers ? (FLOWER_SETS[c] ? `linear-gradient(135deg, ${FLOWER_SETS[c][0]} 0 45%, ${FLOWER_SETS[c][1]} 45% 70%, #6f8a55 70%)` : 'repeating-linear-gradient(45deg,#fff 0 5px,#d9d2c4 5px 7px)') : c === 'stripe' ? 'repeating-linear-gradient(90deg,#f3efe7 0 4px,#1b1a19 4px 8px)' : c === 'natural' ? '#c9a876' : c === 'clear' ? 'linear-gradient(135deg,#fff,#dfe7ec)' : esc(hexOf(c))}"></button>`).join('')}</div>`);
    case 'color': return row(`<div class="chips">${['#ffb36b', '#ffd9a0', '#ffffff', '#f2a0c0', '#b48cff', '#6fa8ff', '#7fe0c8', '#ff5a5a'].map((c) => `<button class="sw ${v === c ? 'on' : ''}" data-k="${f.k}" data-v="${c}" style="background:${c}"></button>`).join('')}<input type="color" data-k="${f.k}" value="${esc(v || '#ffb36b')}" style="width:30px;height:26px;border:0;padding:0;background:none"></div>`);
    case 'text': return row(`<input class="in" data-k="${f.k}" value="${esc(v ?? '')}" maxlength="80">`);
    case 'pick': {
      const it = byId[v];
      return row(`<button class="pick" data-pick="${f.k}">${it ? `${photoUrl(it) ? `<img src="${photoUrl(it)}" alt="">` : ''}<span>${esc(it.name)}<small>${esc(sourceText(it, false))} · change</small></span>` : '<span>None<small>choose…</small></span>'}</button>`);
    }
  }
  return '';
}
const PICK_LISTS = {};
// a cocktail-height table (not a dining set): it can carry its own bar stools
// what a placed piece is called: a made-to-order piece carries its own name
const nameOf = (x) => (x.o && x.o.model === 'custom' && x.o.name) || (byId[x.d.ref] || { name: 'Item' }).name;
const isHighTable = (x) => x.o.model === 'table' && !x.o.dining && (x.o.h || 0.76) > 0.9;
const STOOL_FIELD = F.pick('stool', 'Stool style', STOOLS);
function renderProps() {
  const el = $('#propsBody');
  const sel = editor.selected();
  if (!current) { el.innerHTML = ''; return; }
  $('#propsTitle').textContent = !sel.length ? 'Your design' : sel.length > 1 ? `${sel.length} pieces` : nameOf(sel[0]);
  if (!sel.length) return renderOverview(el);
  const first = sel[0], o = first.o, it = byId[first.d.ref] || { name: 'Item' };
  const multi = sel.length > 1;
  const allTables = sel.every((x) => x.o.dining);
  const sameModel = sel.every((x) => x.o.model === o.model);
  // on a phone the dressing options come first and the exact position last
  let h = '', pos = '';
  const phone = isMobile();
  if (multi) {
    h += `<h2>${sel.length} pieces selected</h2><p class="sub">${allTables ? 'Changes below apply to every selected table.' : 'Move them together by dragging; Q / E rotates the group.'}</p>`;
    h += `<div class="btns"><button class="b" data-act2="rot-">⟲ 15°</button><button class="b" data-act2="rot+">⟳ 15°</button><button class="b" data-act2="rowx">Line up in a row</button><button class="b" data-act2="rowz">Line up in a column</button><button class="b" data-act2="spread">Space evenly</button></div>`;
  } else {
    const url = photoUrl(it);
    if (url) h += `<img class="photo" src="${url}" alt="" data-zoom="${url}">`;
    h += `<h2>${esc(nameOf(first))}</h2><p class="sub">${isRental(it) ? `${esc(sourceText(it))} · ref ${esc(it.id)}` : o.model === 'custom' ? `Made to order from your description · ${o.w} × ${o.d} m, ${o.h} m high` : 'Decor piece'}</p>`;
    if (isRental(it)) h += `<div class="btns" style="margin:-2px 0 6px"><button class="b" data-act2="swap">Swap for another style…</button></div>`;
    pos += `<h3>Position</h3>`;
    pos += `<div class="row"><label>From west wall</label><div class="grow"><input class="in sm" type="number" step="0.05" data-pos="x" value="${r2(first.d.x - X0)}"> <span class="muted">m</span></div></div>`;
    pos += `<div class="row"><label>From foyer wall</label><div class="grow"><input class="in sm" type="number" step="0.05" data-pos="z" value="${r2(first.d.z - Z0)}"> <span class="muted">m</span></div></div>`;
    pos += `<div class="row"><label>Rotation</label><div class="grow" style="display:flex;gap:8px;align-items:center"><input type="range" min="0" max="355" step="5" data-pos="r" value="${deg(first.d.r)}"><span class="muted" id="rotVal" style="width:34px">${deg(first.d.r)}°</span></div></div>`;
    if (!phone) h += pos;
  }
  // model options
  if (sameModel) {
    let fields = [];
    if (o.model === 'table') {
      const [w, d] = tableSize(o);
      h += `<h3>Table</h3>`;
      h += o.shape === 'round' || o.shape === 'square'
        ? `<div class="row"><label>${o.shape === 'round' ? 'Diameter' : 'Size'}</label><div class="grow"><input class="in sm" type="number" step="0.1" min="0.6" max="3.6" data-size="wd" value="${r2(w)}"> <span class="muted">m</span></div></div>`
        : `<div class="row"><label>Length × width</label><div class="grow"><input class="in sm" type="number" step="0.1" min="0.6" max="12" data-size="w" value="${r2(w)}"> × <input class="in sm" type="number" step="0.1" min="0.4" max="3" data-size="d" value="${r2(d)}"> <span class="muted">m</span></div></div>`;
      fields = [F.chips('finish', 'Base', FINISHES), F.chips('top', 'Top', TOPS)];
    } else fields = modelFields(o);
    if (fields.length) { if (o.model !== 'table') h += `<h3>Options</h3>`; h += fields.map((f) => fieldHtml(f, o)).join(''); }
    if (o.model === 'ledscreen' && !multi) {
      const sc = screenInfo(o);
      h += `<div class="note">${sc.w} × ${sc.h} m = <b>${sc.area} m²</b> · ${sc.cols} × ${sc.rows} = <b>${sc.panels}</b> LED panels of 50 × 50 cm · top edge ${r2((first.d.y || 0) + sc.top)} m above the floor</div>`;
      h += `<div class="btns"><button class="b" data-scr="dance">Move behind the dance floor</button><button class="b" data-scr="stage">Back of the stage</button></div>`;
    }
    if (sel.every(isHighTable)) {
      h += `<h3>Bar stools</h3>`;
      h += `<div class="row"><label>Stools</label><div class="grow"><span class="stepper"><button data-stools="-1">−</button><input type="number" min="0" max="12" data-k="stools" data-num value="${o.stools || 0}"><button data-stools="1">+</button></span> <span class="muted">around this table</span></div></div>`;
      if (o.stools > 0) h += fieldHtml(STOOL_FIELD, { ...o, stool: byId[o.stool] ? o.stool : STOOL_DEFAULT });
    }
  }
  if (allTables) {
    const seats = o.seats ?? defaultSeats(o);
    h += `<h3>Table setting</h3>`;
    h += `<div class="row"><label>Seats</label><div class="grow"><span class="stepper"><button data-seats="-1">−</button><input type="number" min="0" max="24" data-k="seats" data-num value="${seats}"><button data-seats="1">+</button></span> <button class="b" data-act2="seats-auto" style="padding:5px 9px">Auto</button></div></div>`;
    h += DRESSING(o).map((f) => fieldHtml(f, o)).join('');
    if (!multi) {
      const names = (first.d.g || []).map((id) => guestList().find((g) => g.id === id)).filter(Boolean);
      const used = names.reduce((a, g) => a + g.n, 0);
      h += `<div class="row"><label>Table no.</label><div class="grow"><input class="in sm" type="number" min="1" max="999" data-field="n" value="${first.d.n ?? ''}"></div></div>`;
      h += `<h3>Guests at this table · ${used}/${seats}</h3>`;
      h += names.length ? `<div class="note">${names.map((g) => `${esc(g.name)}${g.n > 1 ? ` <span class="muted">×${g.n}</span>` : ''}`).join(' · ')}</div>` : `<p class="empty">Nobody seated here yet.</p>`;
      h += `<div class="btns"><button class="b" data-act="seating">Seating plan…</button></div>`;
    }
    h += `<div class="btns"><button class="b gold" data-act2="dress-all">Use this setting on all ${allDining().length} tables</button></div>`;
  }
  if (phone) h += pos;
  h += `<h3>${multi ? 'Selection' : 'Item'}</h3><div class="btns"><button class="b" data-act2="focus">Look at it</button>${!multi && (o.dining || o.model === 'table' && o.stools > 0) ? '<button class="b" data-act2="sit">View from this table</button>' : ''}${multi ? '' : '<button class="b" data-act2="rot-">⟲ 15°</button><button class="b" data-act2="rot+">⟳ 15°</button><button class="b" data-act2="same">Select all like this</button>'}<button class="b" data-act2="dup">Duplicate</button><button class="b danger" data-act2="del">Delete</button></div>`;
  h += TOUCH ? `<p class="muted" style="font-size:12px;margin-top:14px">Drag the selected piece to move it. Hold a finger on any piece to pick it up straight away.</p>`
    : `<p class="muted" style="font-size:12px;margin-top:14px">Drag to move · <span class="kbd">Q</span>/<span class="kbd">E</span> rotate · arrows nudge · <span class="kbd">Del</span> remove · Shift-click to select more</p>`;
  el.innerHTML = h;
}
function renderOverview(el) {
  const s = editor.stats(), guests = guestTotal();
  const sec = SECTIONS[current.room.section] || SECTIONS.all;
  el.innerHTML = `<div class="empty">
    <h2>${esc(current.name)}</h2>
    <p class="sub">${esc(sec.name)} · ${editor.objs.size} pieces placed</p>
    <div class="note" style="font-size:13px"><b>${s.tables}</b> tables${s.high ? ` · <b>${s.high}</b> high tables with <b>${s.stools}</b> stools` : ''} · <b>${s.seats}</b> seats${guests ? ` · <b>${guests}</b> guests${s.seats < guests ? ` — <span style="color:#a33a2b">${guests - s.seats} seats short</span>` : ''}` : ''}${s.assigned ? ` · ${s.assigned} parties seated` : ''}</div>
    <h3>Start here</h3>
    <ul>
      ${TOUCH ? `<li><b>Tap anything</b> in the room, then <b>Edit</b>, to change it — chairs, cloths, plates, flowers, size.</li>
      <li><b>Drag</b> a selected piece to move it. One finger turns the room, two fingers slide and zoom.</li>
      <li><b>Add</b> opens the furniture catalog; <b>Gallery</b> has every photo and ideas to save.</li>`
    : `<li><b>Click anything</b> in the room to change it — chairs, cloths, plates, flowers, size.</li>
      <li><b>Drag</b> a photo from the catalog on the left onto the floor to add it.</li>
      <li>Pick a <b>show plate or glass</b> in the catalog to set it on every table at once.</li>`}
      <li><b>Walk</b> lets you see the room the way your guests will.</li>
    </ul>
    <div class="btns"><button class="b gold" data-act="layout">✦ Auto layout</button><button class="b" data-act="seating">Seating plan</button><button class="b" data-act="quantities">Quantities</button><button class="b" data-act="gallery">Gallery</button></div>
    <h3>Plan like a professional</h3><div class="btns"><button class="b gold" data-act="check">✓ Check my plan</button><button class="b" data-act="evening">▶ Play the evening</button><button class="b" data-act="walkways">Walkways</button><button class="b" data-act="order2">Running order</button><button class="b" data-act="pack">Planner pack</button></div>
    <h3>Select several</h3><div class="btns"><button class="b" data-act="selmode">Pick pieces…</button><button class="b" data-act2="sel-dining">All dining tables</button><button class="b" data-act2="sel-high">All high tables</button></div>
    <h3>Add quickly</h3>
    <div class="btns">${['d-kosha', 'd-dance', 'd-runway', 'd-sweetheart', 'd-cake', 'd-flowerwall', 'd-arch', 'd-buffet', 'd-dj', 'd-screen', 'd-uplight', 'd-pa', 'd-colspeaker', 'd-movinghead', 'd-drape', 'd-drapetie', 'd-drapecurve', 'd-drapecol', 'd-ceildrape', 'd-canopy', 'd-tree'].map((r) => `<button class="b" data-add="${r}">${esc(byId[r].name.replace(/ \(.*\)/, ''))}</button>`).join('')}</div>
    <h3>Ask the hotel</h3>
    <p style="font-size:12px">Room sizes are measured from the hotel's CAD plan. The ceiling height is a guess (${current.room.ceiling} m) — confirm it with Grand Hyatt and set it in ⚙ Settings.</p>
  </div>`;
}

// properties panel events
let rotSnap = false;
$('#props').addEventListener('click', (e) => {
  const t = e.target.closest('button, img[data-zoom]'); if (!t) return;
  const ids = [...editor.sel];
  if (t.dataset.zoom) return openModal(`<img class="zoom" src="${t.dataset.zoom}" alt="">`);
  if (t.dataset.k && t.dataset.v != null) { const v = 'num' in t.dataset ? Number(t.dataset.v) : t.dataset.v; return setOpt(t.dataset.k, v); }
  if (t.dataset.seats) { const o = editor.selected()[0].o; const n = Math.max(0, Math.min(24, (o.seats ?? defaultSeats(o)) + Number(t.dataset.seats))); return setOpt('seats', n); }
  if (t.dataset.stools) { const o = editor.selected()[0].o; return setOpt('stools', Math.max(0, Math.min(12, (o.stools || 0) + Number(t.dataset.stools)))); }
  if (t.dataset.pick) return openPicker(t.dataset.pick);
  if (t.dataset.add) { if (useCatalogItem(t.dataset.add) === 'added' && isMobile()) { setSheet(null); toast('Added — drag it into place', 2200); } return; }
  if (t.dataset.scr) {
    const o = editor.selected()[0], spot = editor.screenItems(t.dataset.scr, { w: o.o.w, h: o.o.h, text: o.d.o.text })[0];
    if (!spot) return;
    editor.addItems([Object.assign(spot, { id: o.d.id })], [o.d.id]); editor.select([o.d.id]);
    return toast('Screen moved');
  }
  const a = t.dataset.act2; if (!a) return;
  if (a === 'del') editor.remove(ids);
  else if (a === 'same' || a === 'sel-dining' || a === 'sel-high') {
    const first = editor.selected()[0];
    const pick = [...editor.objs].filter(([, o]) => a === 'sel-dining' ? o.o.dining : a === 'sel-high' ? isHighTable(o) : first && o.d.ref === first.d.ref).map(([id]) => id);
    if (pick.length) { editor.select(pick); toast(`${pick.length} pieces selected — drag one to move them all`, 2600); if (isMobile()) setSheet(null); }
  }
  else if (a === 'dup') editor.duplicate(ids);
  else if (a === 'rot-') editor.rotate(ids, Math.PI / 12);
  else if (a === 'rot+') editor.rotate(ids, -Math.PI / 12);
  else if (a === 'focus') focusSelection();
  else if (a === 'sit') { if (isMobile()) setSheet(null); pro.sit(ids[0]); }
  else if (a === 'seats-auto') setOpt('seats', undefined);
  else if (a === 'swap') openPicker('__ref');
  else if (a === 'dress-all') {
    const o = editor.selected()[0].o, src = editor.selected()[0].d.o;
    const keys = ['chair', 'cloth', 'clothColor', 'runner', 'runnerColor', 'charger', 'glass', 'centerpiece', 'flower', 'napkin', 'cutlery'];
    const patch = Object.fromEntries(keys.map((k) => [k, src[k] ?? o[k]]));
    editor.update(allDining().map((x) => x.d.id), patch);
    toast(`Setting copied to all ${allDining().length} tables`);
  } else if (a === 'rowx' || a === 'rowz' || a === 'spread') arrange(a);
});
$('#props').addEventListener('change', (e) => {
  const t = e.target, ids = [...editor.sel];
  if (t.dataset.pos === 'x' || t.dataset.pos === 'z') {
    const v = Number(t.value); if (!Number.isFinite(v)) return;
    const o = editor.objs.get(ids[0]); editor.snap();
    if (t.dataset.pos === 'x') o.d.x = v + X0; else o.d.z = v + Z0;
    editor.clamp(o.d); editor.settle([o.d.id]); editor.emit('change', {}); renderProps(); return;
  }
  if (t.dataset.pos === 'r') { rotSnap = false; renderProps(); return; }
  if (t.dataset.size) {
    const v = Math.max(0.4, Number(t.value) || 0); const o = editor.selected()[0].o;
    const [w, d] = tableSize(o);
    const patch = t.dataset.size === 'wd' ? { w: v, d: v } : t.dataset.size === 'w' ? { w: v, d } : { w, d: v };
    return editor.update(ids, patch);
  }
  if (t.dataset.field === 'n') { const n = Math.max(1, Math.round(Number(t.value) || 1)); editor.update(ids, {}, { n }); editor.refreshLabels(); return; }
  if (t.dataset.k) {
    let v = t.value;
    if ('num' in t.dataset) { v = Number(v); if (!Number.isFinite(v)) return; if (t.min !== '') v = Math.max(Number(t.min), v); if (t.max !== '') v = Math.min(Number(t.max), v); }
    setOpt(t.dataset.k, v);
  }
});
$('#props').addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.pos !== 'r') return;
  if (!rotSnap) { editor.snap(); rotSnap = true; }
  const o = editor.selected()[0]; if (!o) return;
  o.d.r = (Number(t.value) * Math.PI) / 180; editor.place(o); editor.updateOutlines();
  $('#rotVal').textContent = t.value + '°';
  editor.emit('change', { move: true });
});
function setOpt(k, v) {
  const ids = [...editor.sel]; if (!ids.length) return;
  editor.update(ids, { [k]: v });
  if (['kosha', 'sweetheart', 'dancefloor'].includes(editor.selected()[0]?.o.model)) viewer.setMood(current.mood, focusPoint());
  if (['w', 'd', 'h'].includes(k)) editor.settle([...editor.objs.keys()]);
}
function arrange(kind) {
  const sel = editor.selected(); if (sel.length < 2) return;
  editor.snap();
  if (kind === 'rowx') { const z = sel.reduce((a, o) => a + o.d.z, 0) / sel.length; sel.forEach((o) => (o.d.z = z)); }
  else if (kind === 'rowz') { const x = sel.reduce((a, o) => a + o.d.x, 0) / sel.length; sel.forEach((o) => (o.d.x = x)); }
  else {
    const xs = sel.map((o) => o.d.x), zs = sel.map((o) => o.d.z);
    const alongX = Math.max(...xs) - Math.min(...xs) >= Math.max(...zs) - Math.min(...zs);
    const key = alongX ? 'x' : 'z', s = [...sel].sort((a, b) => a.d[key] - b.d[key]);
    const a0 = s[0].d[key], a1 = s[s.length - 1].d[key];
    s.forEach((o, i) => (o.d[key] = a0 + ((a1 - a0) * i) / (s.length - 1)));
  }
  editor.settle(sel.map((o) => o.d.id)); editor.emit('change', {});
}
function pickerGrid(list, cur, none) {
  return `<div class="grid-cards">${none ? `<button class="card" data-choose="none"><span class="ph">∅</span><span class="nm">None</span><span class="pg">&nbsp;</span></button>` : ''}${list.map((it) => `<button class="card ${it.id === cur ? 'cur' : ''}" data-choose="${it.id}" style="${it.id === cur ? 'border-color:var(--gold);box-shadow:0 0 0 2px var(--gold)' : ''}">${photoUrl(it) ? `<img ${it.supplier === 'class' ? 'class="fit" ' : ''}loading="lazy" src="${photoUrl(it)}" alt="">` : `<span class="ph">${DECOR_ICON[it.opts.model] || '❀'}</span>`}<span class="nm">${esc(it.name)}</span><span class="pg">${esc(sourceText(it))}${sizeText(it) ? ` · ${sizeText(it)}` : ''}</span></button>`).join('')}</div>`;
}
function openPicker(key) {
  const first = editor.selected()[0]; if (!first) return;
  let list, title, cur, none = false;
  if (key === '__ref') { const it = byId[first.d.ref]; list = ITEMS.filter((x) => x.cat === it.cat); title = `Swap for another ${catOf(it).name.toLowerCase().replace(/s$/, '')}`; cur = first.d.ref; }
  else {
    const f = [...modelFields(first.o), ...(first.o.dining ? DRESSING(first.o) : []), ...(isHighTable(first) ? [STOOL_FIELD] : [])].find((x) => x.k === key);
    if (!f) return;
    list = f.list; title = f.label; cur = first.o[key]; none = f.none;
  }
  let from = supp, q = '';
  const s = openModal(`<h2>${esc(title)}</h2><div class="pick-find"><input class="in" type="search" id="pkQ" placeholder="Search: gold, velvet, round…" aria-label="Search"><div class="chips" id="pkS"></div></div><div id="pkG"></div>`, { wide: true });
  const draw = () => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean), has = SUPPLIERS.filter((x) => list.some((it) => (it.supplier || 'venue') === x.id));
    if (from !== 'all' && !has.some((x) => x.id === from)) from = 'all';
    const show = list.filter((it) => (from === 'all' || (it.supplier || 'venue') === from) && words.every((w) => hay(it).includes(w)));
    $('#pkS', s).innerHTML = [{ id: 'all', name: 'All' }, ...has].map((x) => `<button class="chip ${x.id === from ? 'on' : ''}" data-from="${x.id}">${esc(x.name)}</button>`).join('') + ` <span class="muted">${show.length} choices</span>`;
    $('#pkG', s).innerHTML = pickerGrid(show, cur, none) + (show.length ? '' : '<p class="empty">Nothing matches — try another word.</p>');
  };
  draw(); $('#pkQ', s).oninput = (e) => { q = e.target.value; draw(); };
  s.onclick = (e) => {
    const f = e.target.closest('[data-from]'); if (f) { from = f.dataset.from; return draw(); }
    const b = e.target.closest('[data-choose]'); if (!b) return;
    const v = b.dataset.choose; closeModal();
    if (key === '__ref') editor.setRef([...editor.sel], v); else setOpt(key, v);
  };
}

// ---------------------------------------------------------------- status bar
function renderStatus() {
  if (!current) return;
  const s = editor.stats(), g = guestTotal();
  const pills = [`<span class="pill"><b>${s.tables}</b> tables${s.high ? ` + <b>${s.high}</b> high` : ''}</span>`, `<span class="pill ${g && s.seats < g ? 'warn' : ''}"><b>${s.seats}</b> seats${g ? ` for <b>${g}</b> guests` : ''}</span>`];
  if (editor.sel.size === 1) pills.push(`<span class="pill sel">${esc(nameOf(editor.selected()[0]))}</span>`);
  else if (editor.sel.size) pills.push(`<span class="pill sel"><b>${editor.sel.size}</b> selected</span>`);
  pills.push(`<span class="pill">${esc((SECTIONS[current.room.section] || SECTIONS.all).name)}</span>`);
  $('#status').innerHTML = pills.join('');
}
let statusQueued = false;
editor.on('change', (ev) => {
  scheduleSave();
  if (!statusQueued) { statusQueued = true; requestAnimationFrame(() => { statusQueued = false; renderStatus(); if (!editor.sel.size && !ev.move) renderProps(); }); }
});
editor.on('select', () => { renderProps(); renderStatus(); renderSelbar(); });
editor.on('room', () => applyRoom());

// ---------------------------------------------------------------- room settings
function applyRoom() {
  const rebuild = ['ceiling', 'carpet', 'wall'].some((k) => current.room[k] !== viewer.room.cfg[k]);
  viewer.room.setConfig({ ...current.room });
  if (rebuild) viewer.refreshEnvironment();
  viewer.setMood(current.mood || 'reception', focusPoint());
  editor.settle([...editor.objs.keys()]);
  editor.refreshLabels();
  viewer.fitTop(); viewer.invalidate(4);
  renderStatus();
}
function setRoom(patch) { editor.snap(); Object.assign(current.room, patch); applyRoom(); editor.emit('change', {}); }

// ---------------------------------------------------------------- top-bar actions
$('#top').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.view) setView(b.dataset.view);
  else if (b.dataset.mood) setMood(b.dataset.mood);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a !== 'undo' && a !== 'redo' && !modal.hidden && !b.closest('.sheet')) return;
  if (a !== 'undo' && a !== 'redo' && a !== 'selmode' && isMobile()) setSheet(null);
  ({ undo: () => editor.undo(), redo: () => editor.redo(), gallery: () => openGallery(), selmode: () => { closeModal(); setMulti(!multiPick); }, layout: openLayout, seating: openSeating, quantities: () => openQuantities(), photo: openPhoto, designs: openDesigns, settings: openSettings, help: openHelp, check: () => pro.openCheck(), evening: () => pro.openEvening(), pack: () => pro.openPack(), walkways: () => pro.showMap(), order2: () => pro.editTimes(), more: openMore }[a] || (() => {}))();
});
$('#shot').addEventListener('change', (e) => { if (e.target.value) viewer.frame(e.target.value); setView('orbit'); e.target.value = ''; });
$('#designName').addEventListener('change', (e) => { current.name = e.target.value.trim() || 'Untitled design'; scheduleSave(); renderProps(); });

// ---------------------------------------------------------------- phone: panels, bottom bar, selection bar
const SHEETS = { catalog: $('#catalog'), props: $('#props'), quick: $('#quick') };
let sheetOpen = null;
function applyInset() {
  let b = 0, r = 0;
  const el = isMobile() && sheetOpen ? SHEETS[sheetOpen] : null;
  if (el) { if (el.offsetWidth < window.innerWidth * 0.9) r = el.offsetWidth; else b = el.offsetHeight; }
  const st = $('#stage').style; st.setProperty('--inset-b', b + 'px'); st.setProperty('--inset-r', r + 'px');
  viewer.setInset(b, r);
}
function setSheet(name) {
  if (!isMobile()) name = null;
  sheetOpen = name && name === sheetOpen ? null : name;
  for (const [k, el] of Object.entries(SHEETS)) { el.classList.toggle('open', k === sheetOpen); if (k !== sheetOpen) el.classList.remove('tall'); }
  $$('#mnav [data-nav]').forEach((b) => b.classList.toggle('on', b.dataset.nav === sheetOpen));
  if (sheetOpen === 'quick') renderQuick();
  applyInset();
  if (sheetOpen === 'props' && editor.sel.size) revealSelection();
}
// Bring the selection into the part of the view the panel leaves free.
function revealSelection() {
  const c = editor.centerOf([...editor.sel]); if (!c) return;
  // project() already includes the shift, so compare against the part of the canvas the panel leaves free
  const w = viewer.el.clientWidth || 1, h = viewer.el.clientHeight || 1, { b, r } = viewer.inset;
  const p = new THREE.Vector3(c.x, 0.6, c.z).project(viewer.activeCamera), x = p.x, y = p.y;
  if (p.z > 1 || x < -0.85 || x > 1 - (2 * r) / w - 0.15 || y > 0.8 || y < -1 + (2 * b) / h + 0.2) focusSelection();
}
$('#mnav').addEventListener('click', (e) => {
  const b = e.target.closest('[data-nav]'); if (!b) return;
  const n = b.dataset.nav;
  if (n === 'gallery') { setSheet(null); openGallery(); }
  else if (n === 'more') { setSheet(null); openMore(); }
  else setSheet(n);
});
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-sheet-close]')) setSheet(null);
  else if (e.target.closest('[data-sheet-size]') && sheetOpen) { SHEETS[sheetOpen].classList.toggle('tall'); applyInset(); }
});
MQ.addEventListener('change', () => { setSheet(null); renderSelbar(); });
window.addEventListener('resize', () => { if (sheetOpen) applyInset(); });

function renderSelbar() {
  const sel = editor.selected(), bar = $('#selbar');
  bar.hidden = !sel.length || viewer.walk.on;
  if (bar.hidden) return;
  $('#selName').textContent = sel.length > 1 ? `${sel.length} pieces` : nameOf(sel[0]);
  $('[data-sel="multi"]', bar).classList.toggle('on', multiPick);
}
$('#selbar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sel]'); if (!b) return;
  const a = b.dataset.sel, ids = [...editor.sel];
  if (a === 'rot-') editor.rotate(ids, Math.PI / 12);
  else if (a === 'rot+') editor.rotate(ids, -Math.PI / 12);
  else if (a === 'dup') { editor.duplicate(ids); toast('Copied — drag the copy into place', 2200); }
  else if (a === 'del') editor.remove(ids);
  else if (a === 'edit') { if (sheetOpen !== 'props') setSheet('props'); }
  else if (a === 'multi') setMulti(!multiPick);
});

// View & lighting panel (phone): what the top bar holds on a laptop.
const SHOTS = [['overview', 'Overview'], ['entrance', 'From the foyer doors'], ['kosha', 'Facing the kosha'], ['corner', 'Terrace corner']];
function renderQuick() {
  if (sheetOpen !== 'quick') return;
  const v = viewer.walk.on ? 'walk' : viewer.view, m = (current && current.mood) || 'reception';
  const chips = (attr, list, cur) => `<div class="chips big">${list.map(([k, l]) => `<button class="chip ${k === cur ? 'on' : ''}" data-${attr}="${k}">${l}</button>`).join('')}</div>`;
  $('#quickBody').innerHTML = `<h3>Lighting</h3>${chips('qmood', [['bright', 'Bright'], ['reception', 'Evening'], ['dance', 'First dance']], m)}
    <h3>View</h3>${chips('qview', [['orbit', '3D'], ['top', 'Floor plan'], ['walk', 'Walk through']], v)}
    <h3>Jump to</h3>${chips('qshot', SHOTS, null)}
    <h3>Show</h3><div class="chips big"><button class="chip ${editor.labels ? 'on' : ''}" data-qlabels>Table numbers</button><button class="chip ${current && current.room.curtains === 'closed' ? 'on' : ''}" data-qcurtains>Curtains closed</button></div>`;
}
$('#quick').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.qmood) setMood(d.qmood);
  else if (d.qview) setView(d.qview);
  else if (d.qshot) { viewer.frame(d.qshot); setView('orbit'); }
  else if ('qlabels' in d) { editor.labels = !editor.labels; store.set('ballroom-labels', editor.labels ? '1' : '0'); editor.refreshLabels(); }
  else if ('qcurtains' in d) setRoom({ curtains: current.room.curtains === 'closed' ? 'open' : 'closed' });
  else return;
  renderQuick();
});
function openMore() {
  const item = (act, title, sub) => `<button class="menu-item" data-act="${act}"><b>${title}</b><small>${sub}</small></button>`;
  const s = openModal(`<h2>More</h2>
    <label class="name-edit"><span>Design name</span><input class="in" id="mName" value="${esc(current.name)}" maxlength="80" enterkeyhint="done"></label>
    <div class="menu">
      ${item('layout', '✦ Auto layout', 'Fill the room for your guest count')}
      ${item('check', '✓ Plan check', 'Walkways, doors, seats and view, with fixes')}
      ${item('evening', '▶ The evening', 'Play the wedding with lights and guests')}
      ${item('seating', 'Seating plan', 'Put your guests at tables')}
      ${isMobile() ? '' : item('gallery', 'Gallery', 'Every catalog photo and ideas to save') + item('selmode', 'Select several', 'Click pieces or drag a box. Shift-click also works')}
      ${item('quantities', 'Quantities', 'Quantity survey and order list')}
      ${item('pack', 'Planner pack', 'Floor plan, running order and lists to hand over')}
      ${item('photo', 'Photo', 'Save a picture of this view')}
      ${item('designs', 'Designs', 'Versions, copies, import and export')}
      ${item('settings', 'Room & display', 'Sections, ceiling, carpet, quality')}
      ${item('help', 'How it works', 'Touch controls and tips')}
    </div>
    ${OFFLINE ? '' : '<a class="menu-item" href="../"><b>‹ Back to the wedding planner</b><small>Your design is saved</small></a>'}`);
  $('#mName', s).addEventListener('change', (e) => { current.name = e.target.value.trim() || 'Untitled design'; $('#designName').value = current.name; scheduleSave(); renderProps(); });
}

// ---------------------------------------------------------------- auto layout
const LAYOUT_CHECKS = ['runway', 'columns', 'raised', 'cake', 'dj', 'band', 'sound', 'show', 'buffet', 'dessert', 'bar', 'coffee', 'kids', 'photo', 'gift', 'seatchart', 'easel', 'uplights', 'drapeLights', 'adapt'];
function layoutForm(p) {
  // long lists are grouped per supplier, with the stock where the catalog gives it
  const opt = (list, cur, none) => (none ? `<option value="none" ${cur === 'none' ? 'selected' : ''}>None</option>` : '') + SUPPLIERS.map((s) => {
    const L = list.filter((it) => (it.supplier || 'venue') === s.id); return L.length ? `<optgroup label="${esc(s.name)}">${L.map((it) => `<option value="${it.id}" ${it.id === cur ? 'selected' : ''}>${esc(it.name)}${it.stock ? ` · ${it.stock} in stock` : ''}</option>`).join('')}</optgroup>` : '';
  }).join('');
  const sel = (name, pairs, cur) => `<select class="in" name="${name}">${pairs.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const pic = (name, list, cur, none) => `<div style="display:flex;gap:8px;align-items:center"><img data-prev="${name}" src="${photoUrl(byId[cur]) || ''}" class="lay-pic" alt=""><select class="in" name="${name}">${opt(list, cur, none)}</select></div>`;
  const chk = (name, label) => `<label class="check"><input type="checkbox" name="${name}" ${p[name] ? 'checked' : ''}> ${esc(label)}</label>`;
  const row = (...x) => `<div class="full lay-checks">${x.join('')}</div>`;
  const dining = ITEMS.filter((x) => x.cat === 'dining'), longs = dining.filter((x) => x.opts.shape === 'long' || x.opts.shape === 'rect' || x.opts.shape === 'oval');
  const fold = (title, sub, body) => `<details class="full lay-fold"><summary><b>${title}</b><small>${sub}</small></summary><div class="form">${body}</div></details>`;
  return `<h2>Auto layout</h2><p class="muted">Tell me how many guests you have and pick a look. I try hundreds of arrangements around the doors, the dance floor and the catwalk, and show you the best plan in each style. It replaces what is in the room now (Undo brings it back).</p>
  <form class="form" id="lf">
    <input type="hidden" name="style" value="${p.style}"><input type="hidden" name="theme" value="${p.theme || ''}">
    <label><span>Guests</span><input class="in" type="number" name="guests" min="10" max="1500" value="${p.guests}"></label>
    <label><span>Room</span>${sel('section', Object.entries(SECTIONS).map(([k, s]) => [k, s.name]), p.section)}</label>
    <div class="full"><div class="lay-lab">Look <small>fills in tables, chairs, plates, glasses, flowers and light from the catalogs</small></div>
      <div class="lay-themes">${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="lay-theme" data-theme="${k}" aria-pressed="${p.theme === k}"><i>${t.dots.map((c) => `<u style="background:${c}"></u>`).join('')}</i>${esc(t.name)}</button>`).join('')}</div>
      <label class="lay-from"><span>Furniture from</span>${sel('from', [['', 'Any supplier'], ...SUPPLIERS.filter((s) => s.id !== 'venue').map((s) => [s.id, s.name])], p.from || '')}</label></div>
    <div class="full"><div class="lay-lab">Plan <small>tap the one you like</small></div><div class="lay-plans" id="lfPlans"></div></div>
    <div class="full note" id="lfEst" aria-live="polite"></div>
    ${fold('Tables &amp; chairs', 'table, size, seats, spacing', `
      <label class="full"><span>Dining table</span>${pic('table', dining, p.table)}</label>
      <label class="full"><span>Long table (families, “Long &amp; round”, “Long tables”)</span>${pic('table2', longs, p.table2)}</label>
      <label class="full"><span>Chairs</span>${pic('chair', CHAIRS, p.chair)}</label>
      <label><span>Table size</span>${sel('size', [[0, 'As in the catalog'], [1.5, '1.5 m'], [1.8, '1.8 m'], [2.0, '2.0 m'], [2.4, '2.4 m'], [3.0, '3.0 m']], p.size)}</label>
      <label><span>Seats per table</span>${sel('seats', [[0, 'Automatic'], ...[6, 8, 10, 12, 14, 16, 20].map((n) => [n, n])], p.seats)}</label>
      <label><span>Walkway between seated guests</span>${sel('aisle', [[0.3, 'Close (0.3 m or more)'], [0.5, 'Snug (0.5 m or more)'], [0.7, 'Comfortable (0.7 m or more)'], [1.0, 'Roomy (1 m or more)'], [1.4, 'Generous (1.4 m or more)']], p.aisle)}</label>
      ${row(chk('adapt', 'If guests do not fit, adjust spacing, seats and dance floor for me'))}`)}
    ${fold('Table setting', 'plates, glasses, cloth, flowers', `
      <label><span>Show plate</span>${pic('charger', CHARGERS, p.charger, true)}</label>
      <label><span>Glasses</span>${pic('glass', GLASSES, p.glass, true)}</label>
      <label><span>Table cloth</span>${sel('cloth', [['none', 'None (show the table)'], ['short', 'Short'], ['floor', 'Floor length']], p.cloth)}</label>
      <label><span>Cloth colour</span>${sel('clothColor', LINENS.map((c) => [c, nice(c)]), p.clothColor)}</label>
      <label><span>Centrepiece</span>${sel('centerpiece', [['mix', 'Tall and low in turn'], ['none', 'None'], ['low', 'Low flowers'], ['high', 'Tall flower stand'], ['candles', 'Candles & flowers'], ['candelabra', 'Candelabra'], ['garland', 'Flower garland']], p.centerpiece)}</label>
      <label><span>Flowers</span>${sel('flower', Object.keys(FLOWER_SETS).map((c) => [c, nice(c)]), p.flower)}</label>
      <label><span>Runner</span>${sel('runner', [['none', 'None'], ['satin', 'Satin runner']], p.runner)}</label>`)}
    ${fold('Families &amp; friends', 'a long table per family, high tables with stools', `
      <label class="full"><span>Family tables, one on each side of the dance floor</span>${sel('family', [[0, 'No family tables'], ...[10, 12, 14, 16, 18, 20, 24].map((n) => [n, `${n} seats for each family`])], p.family)}</label>
      <label><span>Friends on bar stools</span><input class="in" type="number" name="friends" min="0" max="1500" step="2" value="${p.friends || 0}"></label>
      <label><span>Stools per high table</span>${sel('friendsPer', [2, 3, 4, 5, 6].map((n) => [n, n]), p.friendsPer)}</label>
      <label><span>High table</span>${pic('friendsTable', COCKTAILS, p.friendsTable)}</label>
      <label><span>Bar stool</span>${pic('friendsStool', STOOLS, p.friendsStool)}</label>
      <label class="full"><span>Where</span>${sel('friendsAt', [['both', 'At the back on both sides: the two far ends of the room'], ['back', 'Along the entrance wall'], ['dance', 'Around the dance floor'], ['west', 'West end of the room (terrace side)'], ['east', 'East end of the room']], p.friendsAt)}</label>`)}
    ${fold('Dance floor &amp; catwalk', 'size, backdrop, what hangs above', `
      <label><span>Dance floor</span>${sel('dance', [[0, 'None'], ...[5, 6, 7, 8, 9, 10, 12].map((n) => [n, `${n} × ${n} m`])], p.dance)}</label>
      <label><span>Finish</span>${sel('floor', ['whitegloss', 'print', 'marble', 'blackgloss', 'checker', 'led', 'wood'].map((c) => [c, nice(c)]), p.floor)}</label>
      <label><span>Behind the dance floor</span>${sel('focal', [['none', 'Nothing'], ['candles', 'Candle walls & fairy lights'], ['flowers', 'Flower wall with your names'], ['moon', 'Moon arch in flowers'], ['drape', 'Velvet drape'], ['led', 'LED screen']], p.focal)}</label>
      <label><span>Above it</span>${sel('above', [['none', 'Nothing'], ['truss', 'Truss with lights & flowers'], ['light', 'Truss with flower strands'], ['cloud', 'Flower cloud'], ['hoops', 'Flower hoops'], ['chandeliers', 'Crystal chandeliers']], p.above)}</label>
      <label><span>Kosha</span>${sel('kosha', [['none', 'No kosha'], ['stage', 'On the stage (when one is added in Room settings)'], ['wall', 'Against the south wall']], p.kosha)}</label>
      <label><span>Kosha sofa</span>${pic('sofa', KOSHA_SOFAS, p.sofa)}</label>
      ${row(chk('runway', 'Catwalk from the doors to the dance floor'), chk('raised', 'Dance floor raised to the catwalk'), chk('columns', 'Flower columns along the catwalk'))}`)}
    ${fold('Food, corners &amp; music', 'each is placed on the best free wall', `
      ${row(chk('cake', 'Cake table'), chk('buffet', 'Buffets (one per 120 guests)'), chk('dessert', 'Dessert table'), chk('bar', 'Juice bar'), chk('coffee', 'Arabic coffee'))}
      ${row(chk('easel', 'Welcome sign'), chk('seatchart', 'Seating chart'), chk('gift', 'Gift box table'), chk('photo', 'Photo corner'), chk('kids', 'Kids’ corner'))}
      ${row(chk('dj', 'DJ booth'), chk('band', 'Live band'), chk('sound', 'Speakers for the whole room'), chk('show', 'Moving lights'), chk('uplights', 'Uplights on the walls'))}
      <label><span>Uplight colour</span><input class="in" type="color" name="uplightColor" value="${p.uplightColor || '#ffb36b'}"></label>`)}
    ${fold('Draping', p.draping && p.draping !== 'none' ? 'on' : 'walls, ceiling, backdrop', `
      <label><span>Drapes</span>${sel('draping', [['none', 'No draping'], ['stage', 'Backdrop only'], ['walls', 'Backdrop + walls'], ['ceiling', 'Backdrop + ceiling'], ['full', 'Backdrop + walls + ceiling']], p.draping || 'none')}</label>
      <label><span>Colour</span>${sel('drapeColor', DRAPE_COLS.map((c) => [c, nice(c)]), p.drapeColor || 'navy')}</label>
      <label><span>Wall style</span>${sel('drapeStyle', DRAPE_STYLES.filter(([k]) => k !== 'curved'), p.drapeStyle || 'swag')}</label>
      <label><span>Second colour (sheer, swags)</span>${sel('drapeColor2', DRAPE_COLS.map((c) => [c, nice(c)]), p.drapeColor2 || 'white')}</label>
      <label><span>Fabric</span>${sel('drapeFabric', [['satin', 'Satin'], ['velvet', 'Velvet'], ['chiffon', 'Chiffon (sheer)']], p.drapeFabric || 'satin')}</label>
      <label><span>Ceiling style</span>${sel('ceilStyle', [['swags', 'Swags'], ['canopy', 'Starburst around the chandeliers'], ['billow', 'Clouds'], ['waves', 'Waves'], ['border', 'Border swags']], p.ceilStyle || 'swags')}</label>
      ${row(chk('drapeLights', 'Fairy lights in the wall drapes'))}`)}
    ${fold('LED screens', 'extra screens', `
      <label class="full"><span>Screens</span>${sel('screens', [['none', 'No screens'], ['dance', 'One behind the dance floor'], ['sides', 'Two, either side of the dance floor'], ['both', 'Behind the dance floor + both sides']], p.screens || 'none')}</label>
      <label><span>Width (m)</span><input class="in" type="number" name="screenW" min="1" max="24" step="0.5" value="${p.screenW || 6}"></label>
      <label><span>Height (m)</span><input class="in" type="number" name="screenH" min="1" max="8" step="0.5" value="${p.screenH || 3.5}"></label>`)}
    <div class="full btns lay-go"><button type="submit" class="b gold">✦ Build this layout</button><button type="button" class="b" data-close>Cancel</button></div>
  </form>`;
}
function readLayout(f) {
  const v = (n) => f.elements[n].value;
  const n = (k) => Number(v(k));
  return {
    ...Object.fromEntries(['style', 'theme', 'from', 'section', 'table', 'table2', 'chair', 'charger', 'glass', 'cloth', 'clothColor', 'centerpiece', 'flower', 'runner', 'kosha', 'sofa', 'floor', 'focal', 'above', 'uplightColor', 'screens', 'draping', 'drapeColor', 'drapeColor2', 'drapeStyle', 'drapeFabric', 'ceilStyle', 'friendsTable', 'friendsStool', 'friendsAt'].map((k) => [k, v(k)])),
    guests: Math.max(10, n('guests') || 100), size: n('size'), seats: n('seats'), aisle: n('aisle'), dance: n('dance'), family: n('family'),
    screenW: Math.max(1, n('screenW') || 6), screenH: Math.max(1, n('screenH') || 3.5), friends: Math.max(0, Math.round(n('friends')) || 0), friendsPer: n('friendsPer') || 4,
    ...Object.fromEntries(LAYOUT_CHECKS.map((k) => [k, f.elements[k].checked])),
  };
}
function openLayout() {
  const p = { ...DEFAULT_LAYOUT, ...(current.layout || {}), section: current.room.section };
  const g = guestTotal(); if (g) p.guests = g;
  const s = openModal(layoutForm(p), { wide: true });
  const f = $('#lf', s), box = $('#lfPlans', s), est = $('#lfEst', s);
  let plans = [], chosen = !!(current.layout && current.layout.style), run = 0, timer = 0;
  const say = (r, guests) => {
    const short = guests - r.seatsTotal, missF = r.friends - r.friendSeats, red = (t) => `<span style="color:#a33a2b">${t}</span>`;
    return (short > 0 ? red(`<b>${r.seatsTotal}</b> seats for ${guests} guests: ${short} would not fit.`) + (() => { const most = plans.reduce((a, x) => (x.plan.seatsTotal > (a ? a.plan.seatsTotal : r.seatsTotal) ? x : a), null); return most ? ` “${STYLES[most.style].name}” seats the most: ${most.plan.seatsTotal}.` : ' This is the most I can seat here with these wishes. Fewer corners, no family tables or a larger room would help.'; })() : `<b>${r.tables}</b> dining tables${r.friendTables ? ` and <b>${r.friendTables}</b> high tables` : ''} → <b>${r.seatsTotal}</b> seats for ${guests} guests.`)
      + (missF > 0 && short <= 0 ? ' ' + red(`${missF} of the bar stools would not fit there.`) : '')
      + (r.changes.length ? `<div style="margin-top:6px"><b>To fit everyone I changed:</b> ${r.changes.map(esc).join('; ')}.</div>` : '')
      + (r.notes.length ? `<div class="muted" style="font-size:12.5px;margin-top:6px">${r.notes.map((t) => '• ' + esc(t)).join('<br>')}</div>` : '');
  };
  const mark = () => {
    const cur = f.elements.style.value;
    for (const b of $$('.lay-plan', box)) b.setAttribute('aria-pressed', b.dataset.style === cur);
    const x = plans.find((q) => q.style === cur); if (x) est.innerHTML = say(x.plan, x.guests);
  };
  const card = (x) => `<button type="button" class="lay-plan" data-style="${x.style}">${planSvg(x.plan)}<b>${esc(STYLES[x.style].name)}${x.best ? ' <em>Best fit</em>' : ''}</b><small>${x.plan.seatsTotal} seats · ${x.plan.tables + x.plan.friendTables} tables · ${x.plan.clear.toFixed(1)} m walkways</small></button>`;
  // one style after the other, so typing stays smooth on a phone
  const refresh = () => {
    const q = readLayout(f), my = ++run, env = editor.layoutEnv(), todo = stylesFor(q), out = [];
    for (const img of $$('img[data-prev]', s)) { const u = photoUrl(byId[f.elements[img.dataset.prev].value]) || ''; if (img.getAttribute('src') !== u) img.src = u; }
    box.classList.add('busy');
    const step = () => {
      if (my !== run || !f.isConnected) return;
      const st = todo.shift();
      if (st) { out.push({ ...scorePlan(q, st, env), guests: q.guests }); setTimeout(step, 0); return; }
      const top = Math.max(...out.map((x) => x.score)); let one = false; for (const x of out) { x.best = !one && x.score === top; one = one || x.best; }
      plans = out; box.innerHTML = out.map(card).join(''); box.classList.remove('busy');
      if (!chosen || !out.some((x) => x.style === f.elements.style.value)) f.elements.style.value = out.find((x) => x.best).style;
      mark();
    };
    step();
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(refresh, 220); };
  const applyTheme = (k) => {
    f.elements.theme.value = k;
    for (const b of $$('.lay-theme', s)) b.setAttribute('aria-pressed', b.dataset.theme === k);
    for (const [n, v] of Object.entries(themePicks(k, { guests: Number(f.elements.guests.value) || 300, supplier: f.elements.from.value }))) if (n !== 'theme' && f.elements[n]) f.elements[n].value = v;
    later();
  };
  f.addEventListener('input', later);
  f.addEventListener('change', (e) => { if (e.target.name === 'from' && f.elements.theme.value) applyTheme(f.elements.theme.value); else later(); });
  f.addEventListener('click', (e) => {
    const t = e.target.closest('.lay-theme'), c = e.target.closest('.lay-plan');
    if (t) applyTheme(t.dataset.theme);
    if (c) { chosen = true; f.elements.style.value = c.dataset.style; mark(); }
  });
  refresh();
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = readLayout(f);
    if (q.section !== current.room.section) { current.room.section = q.section; applyRoom(); }
    current.layout = q;
    const keep = objsOf('custom').map((o) => JSON.parse(JSON.stringify(o.d))); // pieces you built yourself stay
    const r = editor.applyLayout(q);
    if (keep.length) { editor.addItems(keep); editor.undoStack.splice(-1, 1); }
    closeModal();
    setMood(current.mood || 'reception', false);
    renderProps();
    viewer.frame('overview');
    toast(`${r.tables} tables${r.friendTables ? ` and ${r.friendTables} high tables with stools` : ''} placed: ${r.seatsTotal} seats${r.seatsTotal < q.guests ? ` — ${q.guests - r.seatsTotal} guests would not fit` : ''}${r.unseated ? `. ${r.unseated} seated guests need a new table` : ''}. Plan check: ${pro.check().score} of 100`, 6000);
  });
}

// ---------------------------------------------------------------- seating plan
function seatingTables() { return allDining().sort((a, b) => (a.d.n ?? 999) - (b.d.n ?? 999)); }
function openSeating() {
  const guests = guestList();
  const where = new Map();
  for (const t of seatingTables()) for (const id of t.d.g || []) where.set(id, t);
  let filter = 'all';
  const render = () => {
    const tables = seatingTables();
    const cap = (t) => t.o.seats ?? defaultSeats(t.o);
    const used = (t) => (t.d.g || []).reduce((a, id) => a + (guests.find((g) => g.id === id)?.n || 0), 0);
    const shown = guests.filter((g) => filter === 'all' || (filter === 'free' ? !where.has(g.id) : (g.side || 'groom') === filter));
    const seated = guests.filter((g) => where.has(g.id)).reduce((a, g) => a + g.n, 0), total = guests.reduce((a, g) => a + g.n, 0);
    sheet.innerHTML = `<button class="x noprint" data-close>×</button><h2>Seating plan</h2>
      <p class="muted">${guests.length ? `${seated} of ${total} guests seated at ${tables.length} tables.${planner.guests.length ? ' Guests come from your planner (everyone except those who said no).' : ''}` : 'No guest list yet.'}</p>
      ${planner.guests.length ? '' : `<details class="noprint" ${guests.length ? '' : 'open'}><summary style="cursor:pointer;font-weight:500">${guests.length ? 'Edit the guest list' : 'Add your guests'}</summary><p class="muted" style="font-size:12px">One family or guest per line. Add a number after a comma for how many people, and “bride” or “groom” for the side — e.g. <i>Al-Khatib family, 6, bride</i>. ${OFFLINE ? '' : 'Sign in to the planner to use the guest list you already have there.'}</p><textarea class="in" id="gl" rows="6">${esc((current.guests || []).map((g) => `${g.name}${g.n > 1 ? ', ' + g.n : ''}${g.side ? ', ' + g.side : ''}`).join('\n'))}</textarea><div class="btns"><button class="b primary" id="glSave">Save guest list</button></div></details>`}
      <div class="btns noprint"><button class="b gold" id="autoSeat">Seat everyone automatically</button><button class="b" id="clearSeat">Clear all seats</button><button class="b" id="seatCsv">Download CSV</button>${FRAMED ? '' : '<button class="b" onclick="print()">Print</button>'}</div>
      <div class="seat-grid">
        <div class="noprint"><h3 style="margin:10px 0 6px">Guests</h3><div class="chips" style="margin-bottom:6px">${[['all', 'All'], ['free', 'Not seated'], ['groom', 'Groom side'], ['bride', 'Bride side']].map(([k, l]) => `<button class="chip ${filter === k ? 'on' : ''}" data-filter="${k}">${l}</button>`).join('')}</div>
          ${shown.map((g) => `<div class="guest"><span class="nm">${esc(g.name)}${g.n > 1 ? ` <span class="muted">×${g.n}</span>` : ''}</span><span class="muted" style="font-size:11px">${g.side === 'bride' ? 'Bride' : g.side === 'groom' ? 'Groom' : ''}</span><select class="in" data-guest="${g.id}" style="width:auto;padding:4px 6px"><option value="">—</option>${tables.map((t) => `<option value="${t.d.id}" ${where.get(g.id) === t ? 'selected' : ''}>Table ${t.d.n ?? '?'} (${used(t)}/${cap(t)})</option>`).join('')}</select></div>`).join('') || '<p class="empty">Nobody here.</p>'}
        </div>
        <div><h3 style="margin:10px 0 6px">Tables</h3>${tables.map((t) => { const u = used(t), c = cap(t); return `<div class="tbl-card"><b>Table ${t.d.n ?? '?'}</b> <span class="muted">· ${u}/${c}</span><div class="bar ${u > c ? 'full' : ''}"><i style="width:${Math.min(100, (u / Math.max(1, c)) * 100)}%"></i></div><div style="font-size:12px">${(t.d.g || []).map((id) => guests.find((g) => g.id === id)).filter(Boolean).map((g) => `${esc(g.name)}${g.n > 1 ? ` ×${g.n}` : ''}`).join(' · ') || '<span class="muted">empty</span>'}</div></div>`; }).join('') || '<p class="empty">Place some dining tables first.</p>'}</div>
      </div>`;
  };
  const assign = (gid, tid) => {
    const prev = where.get(gid);
    if (prev) prev.d.g = (prev.d.g || []).filter((x) => x !== gid);
    where.delete(gid);
    if (tid) { const t = editor.objs.get(tid); (t.d.g ||= []).push(gid); where.set(gid, t); }
  };
  openModal('', { wide: true, onClose: () => renderProps() });
  render();
  sheet.onchange = (e) => {
    const s = e.target.closest('[data-guest]'); if (!s) return;
    editor.snap(); assign(s.dataset.guest, s.value); editor.emit('change', {}); render();
  };
  sheet.onclick = (e) => {
    const t = e.target;
    if (t.dataset.filter) { filter = t.dataset.filter; render(); }
    else if (t.id === 'glSave') {
      const lines = $('#gl', sheet).value.split('\n').map((l) => l.trim()).filter(Boolean);
      const old = new Map((current.guests || []).map((g) => [g.name.toLowerCase(), g]));
      editor.snap();
      current.guests = lines.map((l) => {
        const parts = l.split(',').map((x) => x.trim());
        const n = Number(parts.find((x, i) => i > 0 && /^\d+$/.test(x))) || 1;
        const side = /bride|عروس/i.test(l) ? 'bride' : /groom|عريس/i.test(l) ? 'groom' : '';
        const name = parts[0].slice(0, 80);
        return { id: old.get(name.toLowerCase())?.id || uid(), name, n, side };
      });
      const keep = new Set(current.guests.map((g) => g.id));
      for (const tb of seatingTables()) tb.d.g = (tb.d.g || []).filter((id) => keep.has(id));
      closeModal(); editor.emit('change', {}); openSeating();
    } else if (t.id === 'clearSeat') { editor.snap(); for (const tb of seatingTables()) tb.d.g = []; where.clear(); editor.emit('change', {}); render(); }
    else if (t.id === 'autoSeat') {
      editor.snap();
      const tables = seatingTables(); const cap = (tb) => tb.o.seats ?? defaultSeats(tb.o);
      const left = new Map(tables.map((tb) => [tb, cap(tb) - (tb.d.g || []).reduce((a, id) => a + (guests.find((g) => g.id === id)?.n || 0), 0)]));
      // groom's side from table 1 up, bride's side from the last table down; big families first
      const free = guests.filter((g) => !where.has(g.id)).sort((a, b) => b.n - a.n);
      let missed = 0;
      for (const side of ['groom', 'bride']) {
        const order = side === 'groom' ? tables : [...tables].reverse();
        for (const g of free.filter((x) => (x.side === 'bride' ? 'bride' : 'groom') === side)) {
          const tb = order.find((x) => left.get(x) >= g.n) || (g.n > Math.max(0, ...left.values()) ? order.find((x) => left.get(x) > 0) : null);
          if (!tb) { missed++; continue; }
          assign(g.id, tb.d.id); left.set(tb, left.get(tb) - g.n);
        }
      }
      editor.emit('change', {}); render();
      toast(missed ? `${missed} parties did not fit — add tables or seats` : 'Everyone has a seat');
    } else if (t.id === 'seatCsv') {
      const rows = [['Table', 'Guest', 'People', 'Side']];
      for (const tb of seatingTables()) for (const id of tb.d.g || []) { const g = guests.find((x) => x.id === id); if (g) rows.push([tb.d.n, g.name, g.n, g.side || '']); }
      for (const g of guests) if (!where.has(g.id)) rows.push(['', g.name, g.n, g.side || '']);
      download(`${fileName(current.name)}-seating.csv`, csv(rows), 'text/csv');
    }
  };
}

// ---------------------------------------------------------------- quantities: survey + order list
// The quantity survey: every count a planner or decorator asks for, worked out from the room.
function survey() {
  const objs = [...editor.objs.values()], S = [];
  const sec = (title) => { const g = { title, rows: [] }; S.push(g); return (label, qty, unit = '', note = '') => { if (qty || qty === 0 && note) g.rows.push({ label, qty, unit, note }); }; };
  const count = (f) => objs.filter(f).length;
  const st = editor.stats(), guests = guestTotal() || current.layout?.guests || 0;
  // seating
  const row = sec('Guests & seating');
  const kinds = new Map();
  let diningSeats = 0;
  for (const o of objs) if (o.o.dining) {
    const [w, d] = tableSize(o.o), seats = o.o.seats ?? defaultSeats(o.o);
    diningSeats += seats;
    const size = o.o.shape === 'round' ? `Ø ${r2(w)} m` : o.o.shape === 'square' ? `${r2(w)} × ${r2(w)} m` : `${r2(w)} × ${r2(d)} m`;
    const k = `${(byId[o.d.ref] || { name: 'Dining table' }).name} · ${size} · ${seats} seats`;
    kinds.set(k, (kinds.get(k) || 0) + 1);
  }
  if (guests) row('Guests', guests, 'people');
  row('Dining tables', st.tables, 'tables');
  for (const [k, n] of kinds) row('— ' + k, n, 'tables');
  row('Chairs at dining tables', diningSeats, 'chairs');
  row('Extra chairs placed on their own', count((o) => o.o.model === 'chair'), 'chairs');
  row('High (cocktail) tables with stools', st.high, 'tables');
  row('Bar stools', st.stools, 'stools');
  row('Sofas, poufs & lounge pieces', count((o) => ['sofa', 'pouf', 'majlis'].includes(o.o.model)), 'pieces');
  row('Total seats', st.seats, 'seats', guests ? (st.seats > guests ? `${st.seats - guests} more than guests` : st.seats === guests ? 'one for every guest' : `${guests - st.seats} short`) : '');
  // table setting
  const set = sec('Table setting');
  const x = editor.extrasList();
  let plates = 0, glasses = 0, cutlery = 0;
  for (const o of objs) if (o.o.dining && (o.o.h || 0.76) < 0.9) { const n = o.o.seats ?? defaultSeats(o.o); if (o.o.charger !== 'none') plates += n; if (o.o.glass !== 'none') glasses += n * 2; cutlery += n; }
  set('Show plates (chargers)', plates, 'plates');
  set('Glasses (water + juice)', glasses, 'glasses');
  set('Napkins', cutlery, 'napkins');
  set('Cutlery sets', cutlery, 'sets');
  for (const [k, n] of x.cloths) set(k, n, 'cloths');
  for (const [k, n] of x.runners) set(k, n, 'runners');
  for (const [k, n] of x.centerpieces) set(k, n, 'pieces');
  // floors and stage
  const fl = sec('Stage, dance floor & runway');
  for (const o of objs) {
    const m = o.o.model, w = o.o.w || 0, d = o.o.d || 0;
    if (m === 'dancetruss') { const hd = o.o.lights === 'off' ? 0 : o.o.lights === 'few' ? 4 : 2 * (Math.max(2, Math.round(w / 2.2)) + Math.max(2, Math.round(d / 2.2))); fl(`Truss canopy over the dance floor ${r2(w)} × ${r2(d)} m, ${r2(o.o.h || 4.4)} m high`, r2(2 * (w + d) + w + d + 4 * (o.o.h || 4.4)), 'm of truss', `${hd} moving-head lights${o.o.flowers && o.o.flowers !== 'none' ? (o.o.style || 'cloud') === 'cloud' ? `, ${nice(o.o.flowers)} flower ceiling about ${r2(w * 0.6)} × ${r2(d * 0.6)} m` : `, about ${Math.round(w * d * 0.95 * (0.45 + (o.o.hang || 1) * 0.55) * 2 / 3)} hanging ${nice(o.o.flowers)} flower strands and ${Math.round(w * d * 0.95 * (0.45 + (o.o.hang || 1) * 0.55) / 3)} fairy-light strings` : ''}`); }
    if (m === 'dancefloor') fl(`Dance floor ${r2(w)} × ${r2(d)} m${o.o.h > 0.1 ? `, raised ${r2(o.o.h * 100)} cm` : ''} (${nice(o.o.style || 'whitegloss')})`, r2(w * d), 'm²');
    if (m === 'runway') fl(`Zaffeh runway ${r2(w)} m wide`, r2(d), 'm long', `${r2(w * d)} m²`);
    if (m === 'riser') fl(`Riser ${r2(w)} × ${r2(d)} m`, r2(w * d), 'm²');
    if (m === 'kosha') fl(`Kosha ${r2(w)} × ${r2(d)} m`, 1, 'kosha', `backdrop: ${o.o.backdrop || 'flowers'}`);
  }
  // draping
  const dr = sec('Draping');
  const drapes = objs.filter((o) => o.o.model === 'drape');
  const runW = drapes.reduce((a, o) => a + (o.o.w || 0), 0), fabric = drapes.reduce((a, o) => a + (o.o.w || 0) * (o.o.h || 0) * (o.o.style === 'straight' ? 2 : 2.5), 0);
  dr('Wall & stage drapes', drapes.length, 'panels', drapes.length ? `${r2(runW)} m of wall covered` : '');
  const byCol = new Map(); for (const o of drapes) { const k = `${nice(o.o.color || 'navy')} ${o.o.fabric || 'satin'} · ${(DRAPE_STYLES.find(([v]) => v === (o.o.style || 'straight')) || [, o.o.style])[1].toLowerCase()}`; byCol.set(k, (byCol.get(k) || 0) + (o.o.w || 0)); }
  for (const [k, w] of byCol) dr('— ' + k, r2(w), 'm wide');
  if (fabric) dr('Fabric for the drapes (with gathers)', Math.round(fabric), 'm²', 'approximate');
  const lit = drapes.filter((o) => o.o.lights === 'on' || o.o.lights === true).reduce((a, o) => a + (o.o.w || 0), 0);
  dr('Fairy-light curtains behind drapes', r2(lit), 'm');
  dr('Draped fabric columns', count((o) => o.o.model === 'drapecol'), 'columns');
  const ceil = objs.filter((o) => o.o.model === 'ceildrape');
  dr('Ceiling drapes', ceil.length, 'sections', ceil.length ? `${Math.round(ceil.reduce((a, o) => a + (o.o.w || 0) * (o.o.d || 0), 0))} m² of ceiling` : '');
  // screens
  const sc = sec('LED screens');
  let area = 0, panels = 0;
  const scr = new Map();
  for (const o of objs) if (o.o.model === 'ledscreen') { const i = screenInfo(o.o); area += i.w * i.h; panels += i.panels; const k = `Screen ${i.w} × ${i.h} m (${{ stand: 'floor stand', truss: 'truss', hang: 'hung', wall: 'on wall / stage' }[o.o.mount || 'stand']})`; const e = scr.get(k) || { n: 0, i }; e.n++; scr.set(k, e); }
  for (const [k, { n, i }] of scr) sc(k, n, n > 1 ? 'screens' : 'screen', `${r2(i.w * i.h)} m² · ${i.panels} panels each`);
  if (panels) { sc('Screen area in total', r2(area), 'm²'); sc('LED panels (50 × 50 cm) in total', panels, 'panels'); }
  // lighting, sound, other decor
  const li = sec('Lighting & sound');
  li('Uplights', count((o) => o.o.model === 'uplight'), 'lights');
  li('DJ booth', count((o) => o.o.model === 'dj'), 'booth');
  li('Main speaker stacks (line array, 4 boxes each)', count((o) => o.o.model === 'speaker' && o.o.type === 'array'), 'stacks');
  li('Subwoofers (under the main stacks)', 2 * count((o) => o.o.model === 'speaker' && o.o.type === 'array'), 'subwoofers');
  li('Column speakers (fills and delays)', count((o) => o.o.model === 'speaker' && o.o.type === 'column'), 'speakers');
  li('Speakers on stands', count((o) => o.o.model === 'speaker' && !['array', 'column'].includes(o.o.type)), 'speakers');
  li('Moving-head lights on truss totems', count((o) => o.o.model === 'movinghead'), 'lights');
  const other = sec('Other decor');
  const known = new Set(['dancetruss', 'dancefloor', 'runway', 'riser', 'kosha', 'drape', 'drapecol', 'ceildrape', 'ledscreen', 'uplight', 'dj', 'speaker', 'movinghead', 'candlewall', 'chair', 'sofa', 'pouf', 'majlis', 'table', 'stool']);
  const od = new Map();
  for (const o of objs) if (!o.o.dining && !known.has(o.o.model)) { const k = nameOf(o) + (o.o.model === 'custom' ? ' (made to order)' : ''); od.set(k, (od.get(k) || 0) + 1); }
  for (const o of objs) if (o.o.model === 'table' && !o.o.dining && !(o.o.stools > 0)) { const k = (byId[o.d.ref] || { name: 'Table' }).name; od.set(k, (od.get(k) || 0) + 1); }
  for (const [k, n] of [...od].sort()) other(k, n, 'pcs');
  return S.filter((g) => g.rows.length);
}
function openQuantities(tab = 'survey') {
  let spare = false;
  const render = () => {
    const tabs = `<div class="qtabs noprint"><button class="chip ${tab === 'survey' ? 'on' : ''}" data-qt="survey">Quantity survey</button><button class="chip ${tab === 'order' ? 'on' : ''}" data-qt="order">Order list (catalog)</button></div>`;
    if (tab === 'survey') {
      const S = survey();
      sheet.innerHTML = `<button class="x noprint" data-close>×</button><h2>Quantity survey</h2>${tabs}
        <p class="muted">Counted from “${esc(current.name)}” as it is now: tables, chairs, place settings, floors, draping, screens and decor. It updates whenever the room changes.</p>
        <div class="btns noprint"><button class="b" id="qCsv">Download CSV</button>${FRAMED ? '' : '<button class="b" onclick="print()">Print</button>'}</div>
        ${S.map((g) => `<h3 style="margin-top:16px">${esc(g.title)}</h3><table class="q survey"><tbody>${g.rows.map((r) => `<tr><td>${esc(r.label)}</td><td class="n">${r.qty}</td><td class="muted u">${esc(r.unit)}</td><td class="muted">${esc(r.note)}</td></tr>`).join('')}</tbody></table>`).join('') || '<p class="empty">The room is empty.</p>'}`;
      $('#qCsv', sheet).onclick = () => {
        const out = [['Section', 'Item', 'Quantity', 'Unit', 'Note']];
        for (const g of S) for (const r of g.rows) out.push([g.title, r.label.replace(/^— /, '  '), r.qty, r.unit, r.note]);
        download(`${fileName(current.name)}-quantity-survey.csv`, csv(out), 'text/csv');
      };
    } else {
      const q = editor.quantities(), x = editor.extrasList();
      const plus = (it, n) => (spare && ['chairs', 'stools', 'plates', 'glass'].includes(it.cat) ? Math.ceil(n * 1.05) : n);
      const rows = q.map((e) => ({ ...e, n: plus(e.item, e.n) }));
      const extra = [['Table cloths', x.cloths], ['Runners', x.runners], ['Centerpieces', x.centerpieces]].filter(([, m]) => m.size);
      const groups = SUPPLIERS.map((g) => ({ ...g, rows: rows.filter((e) => (e.item.supplier || 'venue') === g.id) })).filter((g) => g.rows.length);
      const short = rows.filter((e) => e.item.stock && e.n > e.item.stock);
      sheet.innerHTML = `<button class="x noprint" data-close>×</button><h2>Order list</h2>${tabs}
        <p class="muted">Everything in “${esc(current.name)}”, counted from the room — chairs, show plates and glasses at every table included — with one list for each supplier. Photos, page and item numbers match their 2026 catalogs.</p>
        ${short.length ? `<div class="note" style="border-color:#d9a79c"><b>More than the supplier has:</b> ${short.map((e) => `${esc(e.item.name)} — you need ${e.n}, ${esc(supplierOf(e.item).name)} lists ${e.item.stock}`).join(' · ')}.</div>` : ''}
        <div class="btns noprint"><label class="check"><input type="checkbox" id="spare" ${spare ? 'checked' : ''}> Add 5% spare chairs, plates & glasses</label><button class="b" id="qCsv">Download CSV</button>${FRAMED ? '' : '<button class="b" onclick="print()">Print</button>'}</div>
        ${groups.map((g) => `<h3 style="margin-top:18px">${esc(g.name)}</h3><table class="q"><thead><tr><th></th><th>Item</th><th>${g.id === 'venue' ? 'From' : 'Catalog'}</th><th style="text-align:right">Qty</th></tr></thead><tbody>
        ${g.rows.map((e) => `<tr><td>${photoUrl(e.item) ? `<img src="${photoUrl(e.item)}" alt="">` : ''}</td><td>${esc(e.item.name)}</td><td class="muted">${isRental(e.item) ? `${spot(e.item)} · ${e.item.id}${e.item.stock ? ` · ${e.n > e.item.stock ? `<b style="color:#a33a2b">only ${e.item.stock} in stock</b>` : `${e.item.stock} in stock`}` : ''}` : 'venue / decorator'}</td><td class="n">${e.n}</td></tr>`).join('')}
        </tbody></table>`).join('')}
        ${extra.length ? `<h3 style="margin-top:18px">Linen & flowers (for the decorator)</h3><table class="q"><tbody>${extra.map(([h, m]) => [...m].map(([k, n]) => `<tr><td class="muted" style="width:120px">${h}</td><td>${esc(k)}</td><td class="n">${n}</td></tr>`).join('')).join('')}</tbody></table>` : ''}`;
      $('#spare', sheet).onchange = (e) => { spare = e.target.checked; render(); };
      $('#qCsv', sheet).onclick = () => {
        const out = [['Supplier', 'Item', 'Page / item no.', 'Ref', 'Quantity', 'In stock']];
        for (const g of groups) for (const e of g.rows) out.push([g.name, e.item.name, spot(e.item), e.item.id, e.n, e.item.stock || '']);
        for (const [h, m] of extra) for (const [k, n] of m) out.push(['Decorator', `${h}: ${k}`, '', '', n, '']);
        download(`${fileName(current.name)}-order-list.csv`, csv(out), 'text/csv');
      };
    }
    for (const b of $$('[data-qt]', sheet)) b.onclick = () => { tab = b.dataset.qt; render(); };
  };
  openModal('', { wide: true }); render();
}

// ---------------------------------------------------------------- photo
function openPhoto() {
  const labels = [];
  viewer.extras.traverse((o) => { if (o.userData.label && o.visible) { o.visible = false; labels.push(o); } });
  guides.visible = false;
  let url;
  try { url = viewer.photo(2); } finally { labels.forEach((o) => (o.visible = true)); guides.visible = true; viewer.invalidate(2); }
  openModal(`<h2>Photo</h2><p class="muted">A high-resolution picture of the current view. Move the camera, pick a lighting mood, then take another.</p><img class="zoom" src="${url}" alt=""><div class="btns"><button class="b gold" id="dl">Download</button></div>`, { wide: true });
  $('#dl', sheet).onclick = () => download(`${fileName(current.name)}-${viewer.mood || 'view'}.jpg`, url);
}

// ---------------------------------------------------------------- designs
function openDesigns() {
  saveNow();
  const render = () => {
    const list = Object.values(designs).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    sheet.innerHTML = `<button class="x noprint" data-close>×</button><h2>Designs</h2>
      <p class="muted">${server.on ? 'Saved to your wedding planner, so you and your partner see the same designs.' : 'Saved in this browser.'} Keep a few versions and compare them.</p>
      <div class="btns"><button class="b gold" id="dNew">New design</button><button class="b" id="dExport">Export this design</button><button class="b" id="dImport">Import…</button><input type="file" id="dFile" accept=".json,application/json" hidden></div>
      <div class="list-designs" style="margin-top:12px">${list.map((d) => `<div class="d ${d.id === current.id ? 'cur' : ''}"><div class="grow"><b>${esc(d.name)}</b><div class="muted" style="font-size:12px">${(d.items || []).length} pieces · ${esc((SECTIONS[d.room?.section] || SECTIONS.all).name)} · ${new Date(d.updatedAt || Date.now()).toLocaleString()}</div></div>${d.id === current.id ? '<span class="muted" style="font-size:12px">open</span>' : `<button class="b" data-open="${d.id}">Open</button>`}<button class="b" data-copy="${d.id}">Copy</button><button class="b danger" data-del="${d.id}">Delete</button></div>`).join('')}</div>`;
  };
  openModal('', { wide: false }); render();
  sheet.onclick = async (e) => {
    const t = e.target;
    if (t.id === 'dNew') { const d = blankDesign('New design'); designs[d.id] = d; closeModal(); openDesign(d); dirty = true; saveNow(); openLayout(); }
    else if (t.id === 'dExport') download(`${fileName(current.name)}.ballroom.json`, JSON.stringify({ type: 'ballroom-design', version: 1, design: current }, null, 1), 'application/json');
    else if (t.id === 'dImport') $('#dFile', sheet).click();
    else if (t.dataset.open) { closeModal(); openDesign(designs[t.dataset.open], { intro: true }); }
    else if (t.dataset.copy) { const d = JSON.parse(JSON.stringify(designs[t.dataset.copy])); d.id = uid(); d.name = d.name + ' (copy)'; d.updatedAt = Date.now(); designs[d.id] = d; writeLocal(); if (server.on) api('ballroom/' + d.id, { method: 'PUT', body: JSON.stringify(d) }).catch(() => {}); render(); }
    else if (t.dataset.del) {
      const d = designs[t.dataset.del];
      if (!t.classList.contains('armed')) { t.classList.add('armed'); t.textContent = 'Click again to delete'; return; }
      delete designs[d.id]; writeLocal();
      if (server.on) api('ballroom/' + encodeURIComponent(d.id), { method: 'DELETE' }).catch(() => {});
      if (d.id === current.id) { const next = Object.values(designs)[0]; dirty = false; if (next) openDesign(next); else { openDesign(makeDefault()); dirty = true; saveNow(); } }
      render();
    }
  };
  sheet.onchange = async (e) => {
    if (e.target.id !== 'dFile') return;
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text()); const d = j.design || j;
      if (!Array.isArray(d.items)) throw new Error('bad');
      d.id = uid(); d.name = d.name || f.name.replace(/\..*$/, ''); d.updatedAt = Date.now();
      designs[d.id] = d; closeModal(); openDesign(d, { intro: true }); dirty = true; saveNow(); toast('Design imported');
    } catch { toast('That file is not a ballroom design.'); }
  };
}

// ---------------------------------------------------------------- settings
function openSettings() {
  const R = current.room;
  openModal(`<h2>Room & display</h2>
  <form class="form" id="sf">
    <label><span>Room (the ballroom divides into three)</span><select class="in" name="section">${Object.entries(SECTIONS).map(([k, s]) => `<option value="${k}" ${R.section === k ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <label><span>Ceiling height — <b id="ceilV">${R.ceiling} m</b> <i>(please confirm with the hotel)</i></span><input type="range" name="ceiling" min="4" max="9" step="0.25" value="${R.ceiling}"></label>
    <label><span>Carpet</span><select class="in" name="carpet">${Object.entries(CARPETS).map(([k, c]) => `<option value="${k}" ${R.carpet === k ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label><span>Wall fabric</span><div style="display:flex;gap:6px;align-items:center">${['#bdbec0', '#d9d9d7', '#d8cbb5', '#e9e2d6', '#c9b79c', '#6e6257'].map((c) => `<button type="button" class="sw ${R.wall === c ? 'on' : ''}" data-wall="${c}" style="background:${c}"></button>`).join('')}<input type="color" name="wall" value="${R.wall}" style="width:32px;height:28px;border:0;background:none;padding:0"></div></label>
    <label class="check"><input type="checkbox" name="stage" ${R.stage ? 'checked' : ''}> Add a stage on the south wall (10.4 × 4.2 m, 60 cm high — the ballroom has none built in)</label>
    <label class="check"><input type="checkbox" name="curtains" ${R.curtains === 'closed' ? 'checked' : ''}> Close the window curtains</label>
    <label><span>Picture quality</span><select class="in" name="quality">${[['auto', 'Automatic (adapts to this device)'], ['high', 'High (best looking)'], ['medium', 'Medium'], ['low', 'Low (older laptops & phones)']].map(([v, l]) => `<option value="${v}" ${viewer.quality === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <div style="display:grid;gap:8px;align-content:start;padding-top:18px"><label class="check"><input type="checkbox" name="labels" ${editor.labels ? 'checked' : ''}> Show table numbers</label><label class="check"><input type="checkbox" name="snap" ${editor.snapOn ? 'checked' : ''}> Snap and line up while dragging (hold Alt to move freely)</label></div>
    <p class="full muted" style="font-size:12px">Room size ${'39.8 × 22.4 m'} (Iris 13.2 m, Jasmine 13.2 m, Orchid 13.4 m wide), doors and windows are measured from the hotel's CAD layout of 28 Sep 2022.</p>
  </form>`);
  const f = $('#sf', sheet);
  f.addEventListener('input', (e) => { if (e.target.name === 'ceiling') $('#ceilV', sheet).textContent = e.target.value + ' m'; });
  f.addEventListener('change', (e) => {
    const t = e.target, n = t.name;
    if (n === 'section') setRoom({ section: t.value });
    else if (n === 'ceiling') setRoom({ ceiling: Number(t.value) });
    else if (n === 'carpet') setRoom({ carpet: t.value });
    else if (n === 'wall') setRoom({ wall: t.value });
    else if (n === 'stage') setRoom({ stage: t.checked });
    else if (n === 'curtains') setRoom({ curtains: t.checked ? 'closed' : 'open' });
    else if (n === 'quality') { viewer.setQuality(t.value); setView(viewer.walk.on ? 'walk' : viewer.view); }
    else if (n === 'labels') { editor.labels = t.checked; store.set('ballroom-labels', t.checked ? '1' : '0'); editor.refreshLabels(); }
    else if (n === 'snap') { editor.snapOn = t.checked; store.set('ballroom-snap', t.checked ? '1' : '0'); }
  });
  f.addEventListener('click', (e) => { const b = e.target.closest('[data-wall]'); if (!b) return; setRoom({ wall: b.dataset.wall }); f.elements.wall.value = b.dataset.wall; $$('[data-wall]', f).forEach((x) => x.classList.toggle('on', x === b)); });
}
editor.labels = store.get('ballroom-labels') !== '0';

// ---------------------------------------------------------------- help
function openHelp() {
  const look = TOUCH ? `<li><b>3D</b>: one finger turns the room, two fingers slide it, pinch to zoom.</li>
      <li><b>Floor plan</b> (in <b>View</b>): the room from above — best for arranging tables. One finger slides, pinch zooms.</li>
      <li><b>Walk through</b>: be a guest. Drag to look, hold an arrow to walk.</li>
      <li><b>View</b> also has the lighting (Bright / Evening / First dance) and jumps to good camera spots.</li>`
    : `<li><b>3D</b>: drag to turn, right-drag (or two fingers) to slide, scroll / pinch to zoom.</li>
      <li><b>Plan</b>: the floor plan from above — best for arranging tables.</li>
      <li><b>Walk</b>: be a guest. Drag to look, <span class="kbd">W</span><span class="kbd">A</span><span class="kbd">S</span><span class="kbd">D</span> or the arrows to walk, Shift to hurry.</li>
      <li><b>Camera</b> jumps to good spots; <b>Bright / Evening / Dance</b> change the lighting.</li>
      <li>Double-click a piece to fly to it.</li>`;
  const arrange = TOUCH ? `<li><b>Add</b> opens the catalog: tap a photo and the piece appears in the middle of the view.</li>
      <li><b>Tap</b> a piece to select it, then <b>drag it</b> with one finger. Or hold your finger on any piece for a moment to pick it up straight away.</li>
      <li>The bar above the menu turns, copies or deletes the selected piece; its <b>select more</b> button (the squares with a +) lets you tap several pieces to move them together.</li>
      <li>Pieces snap to a 5 cm grid and line up with their neighbours. <b>↶</b> at the top undoes any step.</li>`
    : `<li>Drag a photo from the catalog onto the floor, or click it.</li>
      <li>Click a piece to select it, drag to move. Shift-click to select several.</li>
      <li><span class="kbd">Q</span> / <span class="kbd">E</span> rotate · arrows nudge 5 cm (Shift: 50 cm) · <span class="kbd">Ctrl</span>+<span class="kbd">D</span> duplicate · <span class="kbd">Del</span> delete · <span class="kbd">Ctrl</span>+<span class="kbd">Z</span> undo.</li>
      <li>Pieces snap to a 5 cm grid and line up with their neighbours. Hold Alt to move freely.</li>`;
  openModal(`<h2>How it works</h2>
  <div class="form" style="align-items:start">
    <div><h3>Look around</h3><ul style="padding-left:18px;margin:0">${look}</ul></div>
    <div><h3>Arrange</h3><ul style="padding-left:18px;margin:0">${arrange}</ul></div>
    <div><h3>Dress the tables</h3><ul style="padding-left:18px;margin:0">
      <li>Select a table${TOUCH ? ' and tap <b>Edit</b>' : ''}: choose chairs, cloth, runner, show plate, glasses, centerpiece, flowers, napkins and cutlery — every option is a real photo from the supplier catalog.</li>
      <li>“Use this setting on all tables” copies it everywhere.</li>
      <li>The <b>Gallery</b> shows every table, chair, show plate and glass as a large photo, centerpiece and flower looks, and ideas from real weddings. Tap ♥ to keep a shortlist; “Use on all tables” tries a piece in your room.</li></ul></div>
    <div><h3>Plan & share</h3><ul style="padding-left:18px;margin:0">
      <li><b>Auto layout</b> fills the room for your guest count.</li>
      <li><b>Seating</b> puts your planner's guests at tables.</li>
      <li><b>Quantities</b> has the quantity survey (tables, chairs, place settings, draping metres, screen m²) and the order list for each supplier, with page and item numbers.</li><li><b>Commands</b> (top left of the room): type what to change, like “remove all tables”, “apply full blue draping” or “add an 8 by 4 m screen behind the dance floor”.</li>
      <li><b>Photo</b> saves a high-resolution picture to send to family and the hotel.</li>
      <li><b>Designs</b> keeps several versions; everything saves by itself.</li></ul></div>
  </div>
  <p class="muted" style="font-size:12px;margin-top:16px">Room measured from the Grand Hyatt Amman CAD layout. The ceiling height (${current.room.ceiling} m) is an estimate — confirm it with the hotel and adjust it in ⚙ Settings. Furniture models are drawn to look like each catalog photo; sizes are typical for each kind of piece.</p>`, { wide: true });
}

// ---------------------------------------------------------------- gallery
const FLOWER_MODELS = new Set(['kosha', 'arch', 'column', 'flowerwall', 'cake', 'sweetheart']);
const gallery = createGallery({
  el: $('#gallery'), photoUrl, offline: OFFLINE,
  context: () => ({ tables: allDining().length, selected: diningSel().length }),
  onFav: (id, on) => { if (server.on) api('ballroom-favs', { method: 'POST', body: JSON.stringify({ id, on }) }).catch(() => {}); },
  onClose: () => { try { if (history.state && history.state.gallery) history.back(); } catch { /* sandboxed frame */ } },
  act(what, e) {
    const picked = diningSel(), tables = picked.length ? picked : allDining(), ids = tables.map((o) => o.d.id);
    const where = `${picked.length ? '' : 'all '}${tables.length} table${tables.length > 1 ? 's' : ''}`;
    if (what === 'add') {
      if (useCatalogItem(e.item.id, null, true) === 'added') toast(TOUCH ? 'Added — drag it into place' : 'Added — drag it where you want it', 2400);
    } else if (what === 'dress') useCatalogItem(e.item.id);
    else if (!ids.length) toast('Add some dining tables first.');
    else if (what === 'tables') { editor.setRef(ids, e.item.id); editor.settle(ids); toast(`${e.item.name} used for ${where}`); }
    else if (what === 'chairs') { editor.update(ids, { chair: e.item.id }); toast(`Chairs changed at ${where}`); }
    else if (what === 'look') { editor.update(ids, { centerpiece: e.style, flower: e.flower }); toast(`Centerpiece set on ${where}`); }
    else if (what === 'flower') {
      const all = picked.length ? ids : [...editor.objs.values()].filter((o) => o.o.dining || FLOWER_MODELS.has(o.o.model)).map((o) => o.d.id);
      editor.update(all, { flower: e.flower });
      toast(`${nice(e.flower)} flowers ${picked.length ? `on ${where}` : 'everywhere'}`);
    }
  },
});
function openGallery(tab) {
  if (isMobile()) setSheet(null);
  if (!modal.hidden) closeModal();
  const was = gallery.isOpen();
  $('#toast').classList.remove('on'); // a tip about the 3D view must not sit on top of the gallery
  gallery.open(tab);
  try { if (!was && !(history.state && history.state.gallery)) history.pushState({ gallery: 1 }, ''); } catch { /* sandboxed frame */ }
}
window.addEventListener('popstate', () => gallery.close(true));

// ---------------------------------------------------------------- command box
// Type what to change ("remove all tables", "apply full blue draping", "add an 8 × 4 m screen behind the dance floor").
// The phrase list in commands.js reads most instructions right here; anything else goes to Claude on the server when it is set up.
const MODELS_OF = {
  tables: (o) => o.o.dining, high: isHighTable, stools: (o) => o.o.model === 'stool', chairs: (o) => o.o.model === 'chair',
  drapes: (o) => ['drape', 'drapecol', 'ceildrape'].includes(o.o.model), walldrape: (o) => ['drape', 'drapecol'].includes(o.o.model), ceildrape: (o) => o.o.model === 'ceildrape',
  screens: (o) => o.o.model === 'ledscreen', uplights: (o) => o.o.model === 'uplight', dance: (o) => o.o.model === 'dancefloor', truss: (o) => o.o.model === 'dancetruss', kosha: (o) => o.o.model === 'kosha',
  runway: (o) => o.o.model === 'runway', columns: (o) => o.o.model === 'column', cake: (o) => o.o.model === 'cake', dj: (o) => o.o.model === 'dj', buffet: (o) => o.o.model === 'buffet',
  easel: (o) => o.o.model === 'easel', arch: (o) => o.o.model === 'arch', flowerwall: (o) => o.o.model === 'flowerwall', trees: (o) => o.o.model === 'tree', candles: (o) => o.o.model === 'candles',
  speakers: (o) => o.o.model === 'speaker', movingheads: (o) => o.o.model === 'movinghead', custom: (o) => o.o.model === 'custom', sofas: (o) => ['sofa', 'pouf', 'majlis'].includes(o.o.model), all: () => true,
};
const TARGET_NAME = { tables: 'dining tables', high: 'high tables', walldrape: 'wall drapes', ceildrape: 'ceiling drapes', dance: 'dance floor', screens: 'screens', all: 'pieces', flowerwall: 'flower walls', arch: 'arches', easel: 'signs', dj: 'DJ booth', columns: 'flower columns', movingheads: 'moving lights', cake: 'cake table', buffet: 'buffets', truss: 'truss canopy' };
const tname = (t) => TARGET_NAME[t] || t;
const objsOf = (t) => [...editor.objs.values()].filter(MODELS_OF[t] || (() => false));
const FLOWER_OF = { navy: 'blue', lightblue: 'blue', teal: 'blue', ivory: 'white', cream: 'white', champagne: 'white', silver: 'white', grey: 'white', rose: 'pink', blush: 'blush', burgundy: 'red', purple: 'lilac', sage: 'green', emerald: 'green', olive: 'green', yellow: 'gold', orange: 'peach' };
function layoutParams(patch = {}) {
  return { ...DEFAULT_LAYOUT, ...(current.layout || {}), section: current.room.section, guests: guestTotal() || current.layout?.guests || DEFAULT_LAYOUT.guests, ...patch };
}
// Rebuild only some kinds of piece (draping, uplights, the cake…) the way Auto layout would, keeping everything else.
function applyPart(models, patch) {
  const res = editor.autoLayout(layoutParams(patch));
  const fresh = res.items.filter((d) => models.includes(effective(d).model));
  const old = [...editor.objs.values()].filter((o) => models.includes(o.o.model)).map((o) => o.d.id);
  editor.addItems(fresh, old);
  current.layout = { ...(current.layout || {}), ...patch };
  return fresh;
}
function relayout(patch) {
  const p = layoutParams(patch);
  current.layout = p;
  // screens added by hand (not by Auto layout) stay where they are
  const keep = [...(!p.screens || p.screens === 'none' ? objsOf('screens') : []), ...objsOf('custom')].map((o) => JSON.parse(JSON.stringify(o.d)));
  const r = editor.applyLayout(p);
  if (keep.length) { editor.addItems(keep); editor.undoStack.splice(-1, 1); }
  setMood(current.mood || 'reception', false);
  const more = r.changes.length ? ` To fit everyone: ${r.changes.join('; ')}.` : '';
  return `Rebuilt the room for ${p.guests} guests: ${r.tables} dining tables${r.friendTables ? ` and ${r.friendTables} high tables` : ''}, ${r.seatsTotal} seats${r.seatsTotal < p.guests ? ` (${p.guests - r.seatsTotal} guests would not fit)` : ''}.${more}`;
}
// the catalog piece whose name matches the words best
function bestMatch(list, words, color) {
  const STOP = new Set(['and', 'the', 'for', 'with', 'some', 'new', 'big', 'small', 'nice', 'one', 'two', 'our', 'more', 'few', 'near', 'next', 'side', 'sides', 'both', 'room', 'please']);
  const toks = String(words || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/s$/, ''));
  let best = null, bs = 0;
  for (const it of list) {
    const name = ' ' + (it.name + ' ' + (it.id || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
    let sc = toks.reduce((a, w) => a + (name.includes(' ' + w) ? 2 : 0), 0); // whole words or their beginnings ("flower" finds "flowers"), not "and" inside "stand"
    if (color && name.includes(' ' + color)) sc += 3;
    if (sc > bs) { bs = sc; best = it; }
  }
  return best;
}
function countReply(t) {
  const st = editor.stats(), g = guestTotal();
  if (t === 'seats') return `${st.seats} seats in the room${g ? ` for ${g} guests` : ''}.`;
  if (t === 'guests') return g ? `${g} guests on your list.` : 'No guest count yet — say e.g. “300 guests”.';
  if (t === 'chairs') { const dining = allDining().reduce((a, o) => a + (o.o.seats ?? defaultSeats(o.o)), 0), loose = objsOf('chairs').length; return `${dining + loose} chairs: ${dining} at the dining tables${loose ? ` and ${loose} on their own` : ''}.`; }
  if (t === 'stools') return `${st.stools} bar stools.`;
  if (t === 'screens') { const s = objsOf('screens').map((o) => screenInfo(o.o)); return s.length ? `${s.length} screen${s.length > 1 ? 's' : ''}: ${s.map((i) => `${i.w} × ${i.h} m (${i.panels} panels)`).join(', ')}.` : 'No screens yet.'; }
  if (t === 'drapes' || t === 'walldrape') { const d = objsOf('walldrape'); return `${d.length} drape panels covering ${r2(d.reduce((a, o) => a + (o.o.w || 0), 0))} m of wall, and ${objsOf('ceildrape').length} ceiling drapes.`; }
  if (t === 'all') return `${editor.objs.size} pieces in the room: ${st.tables} dining tables, ${st.high} high tables, ${st.seats} seats.`;
  return `${objsOf(t).length} ${tname(t)}.`;
}
// ---- putting new pieces somewhere sensible
const probe = (ref, o) => compose(effective({ ref, o }));
// pieces in the room whose name contains the words ("the chocolate fountain")
function byName(words) {
  const toks = String(words || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !['the', 'all', 'and'].includes(w));
  if (!toks.length) return [];
  const sc = (o) => { const nm = nameOf(o).toLowerCase(); return toks.reduce((n, w) => n + (nm.includes(w) || nm.includes(w.replace(/s$/, '')) ? 1 : 0), 0); };
  const all = [...editor.objs.values()].map((o) => [o, sc(o)]).filter((x) => x[1] > 0), best = Math.max(0, ...all.map((x) => x[1]));
  return all.filter((x) => x[1] === best).map((x) => x[0]);
}
const PLACE_TEXT = { dance_behind: ' behind the dance floor', stage: ' on the stage', stage_left: ' left of the stage', stage_right: ' right of the stage', stage_sides: ' either side of the stage', dance: ' on the dance floor', dance_sides: ' either side of the dance floor', dance_edge: ' at the edge of the dance floor', entrance: ' by the entrance', entrance_sides: ' either side of the entrance', center: ' in the middle of the room', left: ' along the left wall', right: ' along the right wall', back: ' along the back wall', corners: ' in the corners', kosha: ' beside the kosha', kosha_sides: ' either side of the kosha' };
const whereText = (a) => (a.x != null && a.z != null ? '' : PLACE_TEXT[a.place] || '');
// n spots for a piece w × d metres. a.place is a named spot; a.x / a.z (metres from the room centre, +x east, +z towards the stage) win when given.
function spots(a, n, w, d) {
  const b = viewer.room.bounds, cx = (b.x0 + b.x1) / 2, N = Z0, S = -Z0;
  const hasStage = current.room.stage !== false && STAGE.x0 < b.x1 && STAGE.x1 > b.x0, sx = (STAGE.x0 + STAGE.x1) / 2;
  const df = objsOf('dance')[0], ko = objsOf('kosha')[0];
  const gap = w + Math.max(0.4, w * 0.25);
  const row = (x, z, r, alongZ = false) => Array.from({ length: n }, (_, i) => { const k = (i - (n - 1) / 2) * (alongZ ? d + 0.5 : gap); return { x: alongZ ? x : x + k, z: alongZ ? z + k : z, r }; });
  const pairs = (x, z, off, r) => Array.from({ length: n }, (_, i) => { const side = i % 2 ? 1 : -1, step = Math.floor(i / 2); return { x: x + side * (off + step * gap), z, r }; });
  if (a.x != null && a.z != null) return row(Math.min(b.x1 - w / 2, Math.max(b.x0 + w / 2, a.x)), Math.min(S - d / 2 + (hasStage ? STAGE.recess : 0), Math.max(N + d / 2, a.z)), a.z > 4 ? Math.PI : 0);
  const stageFront = S - (hasStage ? STAGE.out : 0) - d / 2 - 0.6;
  switch (a.place) {
    case 'stage': return hasStage ? row(sx, S + (STAGE.recess - STAGE.out) / 2, Math.PI) : row(cx, S - d / 2 - 0.4, Math.PI);
    case 'stage_left': return row((hasStage ? STAGE.x0 : cx - 4) - w / 2 - 1, S - d / 2 - 0.6, Math.PI);
    case 'stage_right': return row((hasStage ? STAGE.x1 : cx + 4) + w / 2 + 1, S - d / 2 - 0.6, Math.PI);
    case 'stage_sides': return pairs(hasStage ? sx : cx, S - d / 2 - 0.6, (hasStage ? (STAGE.x1 - STAGE.x0) / 2 : 4) + w / 2 + 1, Math.PI);
    case 'dance': return df ? row(df.d.x, df.d.z, Math.PI) : row(cx, 0, Math.PI);
    case 'dance_edge': return df ? row(df.d.x, df.d.z - df.o.d / 2 - d / 2 - 0.4, Math.PI) : row(cx, 0, Math.PI);
    case 'dance_behind': return row(df ? df.d.x : cx, Math.min(S - d / 2 - 0.3, df ? df.d.z + df.o.d / 2 + d / 2 + 0.3 : S), Math.PI);
    case 'dance_sides': return pairs(df ? df.d.x : cx, df ? df.d.z : 0, (df ? df.o.w / 2 : 4) + w / 2 + 0.6, Math.PI);
    case 'entrance': return row(cx, N + d / 2 + 1.6, 0);
    case 'entrance_sides': return pairs(cx, N + d / 2 + 1.2, 1.6 + w / 2, 0);
    case 'left': return row(b.x0 + d / 2 + 0.5, 0, Math.PI / 2, true);
    case 'right': return row(b.x1 - d / 2 - 0.5, 0, -Math.PI / 2, true);
    case 'back': return row(cx, N + d / 2 + 0.5, 0);
    case 'corners': { const m = Math.max(w, d) / 2 + 0.6, c = [[b.x0 + m, S - m, Math.PI * 0.75], [b.x1 - m, S - m, -Math.PI * 0.75], [b.x0 + m, N + m, Math.PI / 4], [b.x1 - m, N + m, -Math.PI / 4]]; return Array.from({ length: n }, (_, i) => ({ x: c[i % 4][0], z: c[i % 4][1], r: c[i % 4][2] })); }
    case 'kosha': return ko ? row(ko.d.x + (ko.o.w || 8) / 2 + w / 2 + 0.6, ko.d.z, ko.d.r || Math.PI) : row(sx + 3, stageFront, Math.PI);
    case 'kosha_sides': return ko ? pairs(ko.d.x, ko.d.z, (ko.o.w || 8) / 2 + w / 2 + 0.6, ko.d.r || Math.PI) : pairs(sx, stageFront, 4, Math.PI);
    case 'center': return row(cx, 0, Math.PI);
    default: return row(cx + (b.x1 - b.x0) * 0.28, N + d / 2 + 2.2, 0); // a clear patch near the foyer side; the piece is then nudged to free floor
  }
}
function putDown(list, a) {
  editor.addItems(list);
  if (!['stage', 'dance'].includes(a.place)) for (const d of list) findFree(editor.objs.get(d.id));
  editor.select(list.map((d) => d.id));
  editor.emit('change', {});
}
// Carry out one action; returns a sentence saying what happened.
function runAction(a) {
  const t = a.target;
  switch (a.type) {
    case 'help': return `Try: ${EXAMPLES.slice(0, 12).map((x) => `“${x}”`).join(', ')}.`;
    case 'undo': editor.undo(); return 'Undone.';
    case 'redo': editor.redo(); return 'Redone.';
    case 'count': return countReply(t || 'all');
    case 'open': {
      const f = { quantities: () => openQuantities('survey'), order: () => openQuantities('order'), gallery: () => openGallery(), seating: openSeating, layout: openLayout, check: () => pro.openCheck(), evening: () => pro.openEvening(), walkways: () => pro.showMap(), pack: () => pro.openPack(), times: () => pro.editTimes() }[a.value];
      if (f) { setTimeout(f, 50); return 'Opening it.'; }
      return null;
    }
    case 'fixplan': { const r = pro.fix(undefined, true); return r ? `${r.said} Plan check: ${r.from} before, ${r.to} now.` : 'I found nothing I can improve without removing something. Open the plan check to see the details.'; }
    case 'sit': { const o = allDining().find((x) => x.d.n === a.number) || (a.number ? null : allDining()[0]); if (!o) return a.number ? `There is no table ${a.number}.` : null; setTimeout(() => { setCmd(false); pro.sit(o.d.id); }, 50); return `The view from table ${o.d.n ?? ''}.`; }
    case 'view': {
      if (['top', 'orbit', 'walk'].includes(a.value)) { setView(a.value); return { top: 'Floor plan view.', orbit: '3D view.', walk: 'Walk-through view.' }[a.value]; }
      setView('orbit'); viewer.frame(a.value === 'entrance' ? 'entrance' : 'overview'); return 'Camera moved.';
    }
    case 'mood': if (!['bright', 'reception', 'dance'].includes(a.value)) return null; setMood(a.value); return `${{ bright: 'House lights', reception: 'Evening lighting', dance: 'Dance lighting' }[a.value]} on.`;
    case 'select': { const ids = objsOf(t).map((o) => o.d.id); editor.select(ids); return ids.length ? `${ids.length} ${tname(t)} selected — drag one to move them all.` : `There are no ${tname(t)}.`; }
    case 'remove': {
      if (t === 'centerpieces') return runAction({ type: 'tables_set', key: 'centerpiece', value: 'none' });
      const list = MODELS_OF[t] ? objsOf(t) : byName(t || a.value);
      if (t === 'stools') { const hi = objsOf('high').filter((o) => o.o.stools > 0), n = list.length + hi.reduce((x, o) => x + o.o.stools, 0); if (hi.length) editor.update(hi.map((o) => o.d.id), { stools: 0 }); if (list.length) editor.remove(list.map((o) => o.d.id)); return n ? `Removed ${n} bar stools.` : 'There are no stools.'; }
      if (!list.length) return t === 'chairs' ? 'The only chairs are the ones at the dining tables — say e.g. “8 seats per table” to change them.' : MODELS_OF[t] ? `There are no ${tname(t)} to remove.` : `I could not find “${t || a.value}” in the room.`;
      editor.remove(list.map((o) => o.d.id));
      if (!MODELS_OF[t]) return `Removed ${list.length > 1 ? list.length + ' × ' : 'the '}${nameOf(list[0])}.`;
      if (t === 'drapes') current.layout = { ...(current.layout || {}), draping: 'none' };
      return `Removed ${list.length} ${tname(t)}.`;
    }
    case 'draping': {
      const lv = ['none', 'stage', 'walls', 'ceiling', 'full'].includes(a.value) ? a.value : 'full';
      if (lv === 'none') return runAction({ type: 'remove', target: 'drapes' });
      const L = current.layout || {}, had = objsOf('drapes')[0];
      const patch = {
        draping: lv, drapeColor: a.color || had?.o.color || L.drapeColor || 'navy', drapeColor2: L.drapeColor2 || 'white',
        drapeStyle: a.style || L.drapeStyle || 'swag', drapeFabric: a.key || L.drapeFabric || 'satin', ceilStyle: a.style2 || L.ceilStyle || 'swags',
        drapeLights: a.number != null ? !!a.number : L.drapeLights ?? true,
      };
      const fresh = applyPart(['drape', 'ceildrape'], patch);
      const walls = fresh.filter((d) => effective(d).model === 'drape').length, ceil = fresh.length - walls;
      return `${{ stage: 'Stage backdrop', walls: 'Stage and wall', ceiling: 'Stage and ceiling', full: 'Full' }[lv]} draping in ${nice(patch.drapeColor)}: ${walls} drape panel${walls === 1 ? '' : 's'}${ceil ? ` and ${ceil} ceiling drape${ceil > 1 ? 's' : ''}` : ''}.`;
    }
    case 'recolor': {
      const list = objsOf(t || 'drapes'); if (!list.length) return `There are no ${tname(t || 'drapes')} yet.`;
      if (!a.color) return null;
      const col = t === 'uplights' ? (/^#/.test(a.color) ? a.color : COLORS[a.color] || a.color) : a.color;
      editor.update(list.map((o) => o.d.id), { color: col });
      if (t !== 'uplights') current.layout = { ...(current.layout || {}), drapeColor: col };
      return `${list.length} ${tname(t)} are now ${nice(a.color)}.`;
    }
    case 'screen_add': {
      const place = ['dance', 'stage', 'sides', 'both'].includes(a.place) ? a.place : 'dance';
      const side = place === 'sides';
      const w = a.width || (side ? 4 : 6), h = a.height || (side ? 2.5 : 3.5);
      const list = editor.screenItems(place, { w, h, lift: a.number ?? undefined, mount: ['stand', 'truss', 'hang', 'wall'].includes(a.style) ? a.style : undefined });
      if (!list.length) return null;
      editor.addItems(list);
      const i = list.map((d) => screenInfo(d.o));
      const cut = i.some((x) => x.h < h) ? ` (lowered to ${i[0].h} m to fit under the ceiling)` : '';
      return `Added ${list.length > 1 ? `${list.length} screens` : 'a screen'} ${{ dance: 'behind the dance floor', stage: 'at the back of the stage', sides: 'either side of the stage', both: 'behind the dance floor and either side' }[place]}: ${i.map((x) => `${x.w} × ${x.h} m`).join(', ')}${cut} — ${i.reduce((a2, x) => a2 + x.panels, 0)} LED panels of 50 cm.`;
    }
    case 'screen_size': {
      const list = objsOf('screens'); if (!list.length) return 'There is no screen yet — say e.g. “add a 6 by 3 m screen behind the dance floor”.';
      const patch = {};
      if (a.width) patch.w = Math.max(1, Math.round(a.width * 2) / 2);
      if (a.height) patch.h = Math.max(1, Math.round(a.height * 2) / 2);
      if (a.number != null) patch.lift = Math.max(0, a.number);
      if (['stand', 'truss', 'hang', 'wall'].includes(a.style)) patch.mount = a.style;
      if (!Object.keys(patch).length) return null;
      editor.update(list.map((o) => o.d.id), patch);
      const i = screenInfo(list[0].o), top = (list[0].d.y || 0) + i.top;
      return `${list.length > 1 ? `All ${list.length} screens are` : 'The screen is'} now ${i.w} × ${i.h} m (${i.panels} panels), top edge ${r2(top)} m above the floor${top > (viewer.room.H || 6) - 0.1 ? ` — higher than the ${viewer.room.H || 6} m ceiling, make it lower` : ''}.`;
    }
    case 'screen_move': {
      const s = objsOf('screens')[0]; if (!s) return 'There is no screen to move.';
      const spot = editor.screenItems(a.place || 'dance', { w: s.o.w, h: s.o.h, text: s.d.o.text })[0];
      editor.addItems([Object.assign(spot, { id: s.d.id })], [s.d.id]);
      return 'Screen moved.';
    }
    case 'guests': if (!(a.number > 0)) return null; current.guestCount = a.number; return relayout({ guests: a.number });
    case 'relayout': {
      const L = layoutParams(), patch = { ...(THEMES[a.key] ? themePicks(a.key, { guests: a.number || L.guests, supplier: L.from || '' }) : {}), ...(a.number > 0 ? { guests: a.number } : {}) };
      const q = { ...L, ...patch };
      // the style asked for, or the one that suits the room best
      if (STYLES[a.style] && stylesFor(q).includes(a.style)) patch.style = a.style;
      else { const env = editor.layoutEnv(); patch.style = stylesFor(q).map((s) => scorePlan(q, s, env)).sort((x, y) => y.score - x.score)[0].style; }
      return `${relayout(patch)} Plan: ${STYLES[patch.style].name}${THEMES[a.key] ? `, look: ${THEMES[a.key].name}` : ''}.`;
    }
    case 'seats': {
      const n = Math.max(1, Math.min(24, Math.round(a.number || 0))), list = allDining(); if (!list.length) return 'There are no dining tables.';
      editor.update(list.map((o) => o.d.id), { seats: n });
      const st = editor.stats(), g = guestTotal();
      return `${n} seats at each of the ${list.length} tables — ${st.seats} seats in all${g ? `, ${st.seats >= g ? `${st.seats - g} spare` : `${g - st.seats} short of ${g} guests (say “auto layout” to add tables)`}` : ''}.`;
    }
    case 'tables_set': {
      const list = allDining(); if (!list.length) return 'There are no dining tables.';
      const keys = ['cloth', 'clothColor', 'runner', 'runnerColor', 'centerpiece', 'flower', 'napkin', 'cutlery'];
      if (!keys.includes(a.key) || a.value == null) return null;
      let v = a.value;
      if (a.key === 'flower') v = FLOWER_SETS[v] ? v : FLOWER_OF[v] || 'white';
      const patch = { [a.key]: v };
      if (a.key === 'clothColor' && list[0].o.cloth === 'none') patch.cloth = 'floor';
      if (a.key === 'runnerColor' && list[0].o.runner === 'none') patch.runner = 'satin';
      if (a.key === 'flower' && list[0].o.centerpiece === 'none') patch.centerpiece = 'low';
      editor.update(list.map((o) => o.d.id), patch);
      current.layout = { ...(current.layout || {}), ...Object.fromEntries(Object.entries(patch).filter(([k]) => k in DEFAULT_LAYOUT)) };
      const what = { cloth: 'Table cloths', clothColor: 'Cloth colour', runner: 'Runners', runnerColor: 'Runner colour', centerpiece: 'Centerpieces', flower: 'Flowers', napkin: 'Napkins', cutlery: 'Cutlery' }[a.key];
      return `${what}: ${nice(v)} on all ${list.length} tables.`;
    }
    case 'chairs': case 'stools': {
      const isStool = a.type === 'stools', it = bestMatch(isStool ? STOOLS : CHAIRS, a.value, a.color);
      if (!it) return `I could not find a ${isStool ? 'stool' : 'chair'} like that in the catalog — open the Add panel to browse them.`;
      if (isStool) { const hi = objsOf('high'); if (hi.length) editor.update(hi.map((o) => o.d.id), { stool: it.id }); const lone = objsOf('stools'); if (lone.length) editor.setRef(lone.map((o) => o.d.id), it.id); return `Bar stools changed to ${it.name}${it.page ? ` (catalog p.${it.page})` : ''}.`; }
      const list = allDining(); if (!list.length) return 'There are no dining tables.';
      editor.update(list.map((o) => o.d.id), { chair: it.id });
      current.layout = { ...(current.layout || {}), chair: it.id };
      return `Chairs changed to ${it.name}${it.page ? ` (catalog p.${it.page})` : ''} on all ${list.length} tables.`;
    }
    case 'tables': {
      const it = bestMatch(ITEMS.filter((x) => x.cat === 'dining'), a.value); if (!it) return 'I could not find a table like that in the catalog.';
      const list = allDining(); if (!list.length) return 'There are no dining tables.';
      editor.setRef(list.map((o) => o.d.id), it.id);
      current.layout = { ...(current.layout || {}), table: it.id };
      return `Tables changed to ${it.name}${it.page ? ` (catalog p.${it.page})` : ''}. Say “auto layout” if they need re-spacing.`;
    }
    case 'dance': {
      const df = objsOf('dance')[0];
      const style = ['whitegloss', 'print', 'marble', 'blackgloss', 'checker', 'led', 'wood'].includes(a.style) ? a.style : undefined;
      if (!df) return relayout({ dance: a.width || 8, ...(style ? { floor: style } : {}) });
      const patch = {}; if (a.width) patch.w = a.width; if (a.height || a.width) patch.d = a.height || a.width; if (style) patch.style = style;
      if (a.value != null && a.key === 'monogram') patch.monogram = a.value;
      if (!Object.keys(patch).length) return null;
      editor.update([df.d.id], patch);
      const tr = objsOf('truss')[0]; if (tr && (patch.w || patch.d)) editor.update([tr.d.id], { w: df.o.w + 1, d: df.o.d + 1 }); editor.settle([...editor.objs.keys()]);
      return patch.w || patch.d ? `Dance floor is now ${df.o.w} × ${df.o.d} m (${nice(df.o.style || 'whitegloss')}). Say “auto layout” to re-space the tables around it.` : `Dance floor changed to ${nice(df.o.style || 'whitegloss')}${patch.monogram ? ` with a gold “${patch.monogram}” monogram` : ''}.`;
    }
    case 'add_part': {
      const map = { cake: ['cake', { cake: true }], dj: ['dj', { dj: true }], buffet: ['buffet', { buffet: true }], easel: ['easel', { easel: true }], columns: ['column', { columns: true }], uplights: ['uplight', { uplights: true }] };
      if (t === 'runway') return relayout({ runway: true });
      const m = map[t]; if (!m) return runAction({ ...a, type: 'add_item', value: t });
      const had = [...editor.objs.values()].filter((o) => o.o.model === m[0]).length, fresh = applyPart([m[0]], m[1]), nm = { easel: 'sign', uplights: 'uplight', columns: 'flower column', dj: 'DJ booth' }[t] || tname(t), k = `${fresh.length > 1 ? `${fresh.length} ${nm}s` : `the ${nm}`}`;
      return fresh.length ? (had >= fresh.length ? `There ${had > 1 ? `were already ${had} ${nm}s` : `was already a ${nm}`}: I put ${had > 1 ? 'them' : 'it'} back in the best place.` : `Added ${k}.`) : `There is no room for ${tname(t)} in this layout${t === 'columns' ? ' (flower columns line the runway)' : ''}.`;
    }
    case 'add_item': {
      const placeable = (x) => x && !['plates', 'glass'].includes(x.cat) && x.id !== CUSTOM_REF;
      const it = placeable(byId[a.ref]) ? byId[a.ref] : bestMatch(ITEMS.filter(placeable), a.value || a.name || t, a.color);
      if (!it) return `There is nothing like “${a.value || a.name || t || 'that'}” in the catalog${server.on && server.ai ? '' : ' — sign in on the wedding site and I can build it for you'}.`;
      const n = Math.max(1, Math.min(40, Math.round(a.number || 1)));
      const o = {}, fl = FLOWER_SETS[a.color] ? a.color : FLOWER_OF[a.color];
      if (a.color && it.supplier === 'venue') { if (it.opts.flower && fl) o.flower = fl; else if (it.opts.color) o.color = a.color; }
      if (a.width > 0 && it.opts.w && it.supplier === 'venue') o.w = Math.min(16, a.width);
      const { foot } = probe(it.id, o);
      const list = spots(a, n, foot.w, foot.d).map((s) => ({ id: uid(), ref: it.id, o: { ...o }, x: s.x, z: s.z, r: s.r, y: 0, ...(it.cat === 'dining' ? { n: editor.nextTableNumber() } : {}) }));
      putDown(list, a);
      return `Added ${n > 1 ? n + ' × ' : ''}${it.name}${it.page ? ` (catalog p.${it.page})` : ''}${whereText(a)}.`;
    }
    case 'create': {
      const spec = customSpec(a.name || a.value, a.parts);
      if (!spec.parts.length) return `I could not work out how to build ${a.name || 'that'} — try describing it in a few more words.`;
      const old = t ? byName(t).filter((o) => o.o.model === 'custom') : [];
      if (old.length) { // a new version of a piece that is already in the room: same spots
        editor.addItems(old.map((o) => ({ id: uid(), ref: CUSTOM_REF, o: spec, x: o.d.x, z: o.d.z, r: o.d.r, y: 0 })), old.map((o) => o.d.id));
        return `Rebuilt ${spec.name} (${spec.w} × ${spec.d} m, ${spec.h} m high).`;
      }
      const n = Math.max(1, Math.min(24, Math.round(a.number || 1)));
      const list = spots(a, n, spec.w, spec.d).map((s) => ({ id: uid(), ref: CUSTOM_REF, o: spec, x: s.x, z: s.z, r: s.r, y: 0 }));
      putDown(list, a);
      return `Built ${n > 1 ? n + ' × ' : ''}${spec.name} — ${spec.w} × ${spec.d} m, ${spec.h} m high${whereText(a)}.`;
    }
    case 'move': {
      const list = MODELS_OF[t] ? objsOf(t) : byName(t || a.value || a.name);
      if (!list.length) return `I could not find ${t || 'that'} in the room.`;
      const f = list[0].foot || { w: 1, d: 1 }, sp = spots(a, list.length, f.w, f.d);
      editor.snap();
      list.forEach((o, i) => { o.d.x = sp[i].x; o.d.z = sp[i].z; o.d.r = sp[i].r; });
      editor.settle(list.map((o) => o.d.id)); editor.emit('change', {});
      return `Moved ${list.length > 1 ? list.length + ' × ' : 'the '}${nameOf(list[0])}${whereText(a)}.`;
    }
    case 'truss': { // the frame of truss, lights and flowers around the dance floor
      if (a.value === 'none') return runAction({ type: 'remove', target: 'truss' });
      let df = objsOf('dance')[0], made = '';
      if (!df) { relayout({ dance: 8 }); df = objsOf('dance')[0]; made = 'Added a dance floor. '; }
      if (!df) return 'There is no room for a dance floor here.';
      const fset = a.color ? (FLOWER_SETS[a.color] ? a.color : FLOWER_OF[a.color] || 'white') : null;
      const had = objsOf('truss')[0];
      const o = a.width || !had ? { w: (a.width || df.o.w) + (a.width ? 0 : 1), d: (a.height || a.width || df.o.d) + (a.height || a.width ? 0 : 1) } : {};
      if (a.number) o.h = a.number; if (fset) o.flowers = fset; if (a.style === 'black' || a.style === 'silver') o.finish = a.style;
      if (a.key === 'noflowers') o.flowers = 'none'; if (a.key === 'nolights') o.lights = 'off';
      if (a.value === 'strands' || a.value === 'cloud') o.style = a.value;
      if (a.key === 'more') o.hang = Math.min(3, (objsOf('truss')[0]?.o.hang || 1) + 1); if (a.key === 'fewer') o.hang = Math.max(1, (objsOf('truss')[0]?.o.hang || 1) - 1);
      const old = objsOf('truss');
      if (old.length) { editor.update(old.map((x) => x.d.id), o); return `${made}Updated the truss canopy: ${old[0].o.w} × ${old[0].o.d} m, ${r2(old[0].o.h)} m high, ${old[0].o.flowers === 'none' ? 'no flowers' : `${nice(old[0].o.flowers)} ${(old[0].o.style || 'cloud') === 'cloud' ? 'flower ceiling' : 'hanging strands'}`}.`; }
      editor.addItems([{ id: uid(), ref: 'd-dancetruss', o, x: df.d.x, z: df.d.z, r: df.d.r || 0, y: 0 }]);
      const t2 = objsOf('truss')[0];
      return `${made}Built a truss canopy around the dance floor: ${t2.o.w} × ${t2.o.d} m, ${r2(t2.o.h)} m high, with ${t2.o.lights === 'few' ? 'four' : 'moving-head'} lights on the beams and ${(t2.o.style || 'cloud') === 'cloud' ? `a ${nice(t2.o.flowers)} flower ceiling with hanging strands` : `hanging strands of ${nice(t2.o.flowers)} flowers`} and fairy lights. Click it to change the flowers, drapes or light colour.`;
    }
    case 'sound': { // a sound system laid out to cover the whole room: main stacks by the stage, fills for the wings, delays for the back
      const b = viewer.room.bounds, df = objsOf('dance')[0], scr = objsOf('screens')[0], c = df ? df.d.x : (b.x0 + b.x1) / 2, half = (b.x1 - b.x0) / 2, zf = -Z0 - 0.75;
      const mx = Math.min(half - 1, Math.max(scr ? (scr.o.w || 5) / 2 + 1.3 : 0, df ? (df.o.w || 8) / 2 + 0.3 : 3));
      const old = objsOf('speakers').map((o) => o.d.id), list = [];
      const put = (ref, x, z, r) => list.push({ id: uid(), ref, o: {}, x, z, r, y: 0 });
      for (const s of [-1, 1]) put('d-pa', c + s * mx, zf, Math.PI);
      if (half > 9) for (const s of [-1, 1]) put('d-colspeaker', c + s * half * 0.72, zf + 0.1, Math.PI - s * 0.45);
      if (-Z0 > 7) for (const s of [-1, 1]) put('d-colspeaker', c + s * Math.min(half * 0.67, half - 1.5), -1.6, Math.PI);
      editor.addItems(list, old);
      for (const d of list.slice(2)) findFree(editor.objs.get(d.id));
      editor.select(list.map((d) => d.id)); editor.emit('change', {});
      return `${old.length ? 'Replaced the speakers. ' : ''}Sound system for the whole room: 2 main stacks (line array on two subwoofers each) either side of the stage${list.length > 2 ? `, and ${list.length - 2} column speakers — ${half > 9 ? 'two angled out to the side wings' : ''}${half > 9 && -Z0 > 7 ? ' and ' : ''}${-Z0 > 7 ? 'two half-way down the room for the back tables' : ''}` : ''}. Ask the sound company to time-delay the back pair so the sound stays clear.`;
    }
    case 'movingheads': { // moving-head lights on truss totems around the room, all aimed over the dance floor
      const b = viewer.room.bounds, df = objsOf('dance')[0], scr = objsOf('screens')[0], c = df ? df.d.x : (b.x0 + b.x1) / 2, cz = df ? df.d.z : 0, half = (b.x1 - b.x0) / 2;
      const old = objsOf('movingheads').map((o) => o.d.id), list = [], col = a.color && /^#/.test(a.color) ? a.color : ({ white: '#ffffff', blue: '#8fb4ff', lightblue: '#8fb4ff', navy: '#8fb4ff', pink: '#ff9ec4', blush: '#ff9ec4', lilac: '#c9a0ff', purple: '#c9a0ff', gold: '#ffc85a' })[a.color];
      const n = Math.max(2, Math.min(12, Math.round(a.number || 6)));
      const spots = [[c - Math.min(half - 1, (scr ? (scr.o.w || 5) / 2 : 2.5) + 0.5), -Z0 - 0.5], [c + Math.min(half - 1, (scr ? (scr.o.w || 5) / 2 : 2.5) + 0.5), -Z0 - 0.5], [b.x0 + 0.9, Z0 + 0.9], [b.x1 - 0.9, Z0 + 0.9], [c - half * 0.72, -1.6], [c + half * 0.72, -1.6],
        [c - half * 0.4, Z0 + 0.7], [c + half * 0.4, Z0 + 0.7], [b.x0 + 0.9, -Z0 - 0.9], [b.x1 - 0.9, -Z0 - 0.9], [b.x0 + 0.7, cz], [b.x1 - 0.7, cz]].slice(0, n);
      for (const [x, z] of spots) list.push({ id: uid(), ref: 'd-movinghead', o: col ? { beam: col } : {}, x, z, r: 0, y: 0 });
      editor.addItems(list, old);
      for (const d of list) { const o = editor.objs.get(d.id); findFree(o); editor.update([d.id], {}, { r: Math.atan2(c - o.d.x, cz - o.d.z) }); }
      editor.select(list.map((d) => d.id)); editor.emit('change', {});
      return `${old.length ? 'Replaced the moving heads. ' : ''}Placed ${list.length} moving-head lights on truss totems — by the stage, in the back corners and along the sides — all aimed over the dance floor. Their beams show in Evening and Dance lighting. Click one to change the beam colour, tilt or height.`;
    }
    case 'add_tables': {
      const src = allDining()[0]; if (!src) return relayout({});
      const n = Math.max(1, Math.min(40, Math.round(a.number || 1)));
      const list = [];
      for (let i = 0; i < n; i++) { const d = JSON.parse(JSON.stringify(src.d)); d.id = Math.random().toString(36).slice(2, 10); d.n = editor.nextTableNumber() + i; delete d.g; list.push(d); }
      editor.addItems(list);
      for (const d of list) findFree(editor.objs.get(d.id));
      editor.emit('change', {});
      return `Added ${n} table${n > 1 ? 's' : ''} — drag ${n > 1 ? 'them' : 'it'} into place.`;
    }
    case 'kosha': return relayout({ kosha: ['none', 'stage', 'wall'].includes(a.value) ? a.value : 'stage' });
  }
  return null;
}
function roomSummary() {
  const L = current.layout || {};
  const lines = survey().flatMap((g) => g.rows.map((r) => `${g.title}: ${r.label} = ${r.qty} ${r.unit}${r.note ? ` (${r.note})` : ''}`));
  const at = (o) => `x ${r2(o.d.x)}, z ${r2(o.d.z)}`;
  for (const [label, key] of [['Dance floor', 'dance'], ['Kosha', 'kosha'], ['Cake table', 'cake'], ['DJ booth', 'dj'], ['Buffet', 'buffet'], ['Runway', 'runway']]) { const o = objsOf(key)[0]; if (o) lines.push(`Position: ${label} at ${at(o)}${o.o.w ? `, ${o.o.w} × ${o.o.d || o.o.h || ''} m` : ''}`); }
  if (current.room.stage !== false) lines.push(`Position: hotel stage, x ${r2(STAGE.x0)} to ${r2(STAGE.x1)}, front edge at z ${r2(-Z0 - STAGE.out)}, ${STAGE.h} m high`);
  for (const o of objsOf('custom')) lines.push(`Made-to-order piece: "${o.o.name}" at ${at(o)}, ${o.o.w} × ${o.o.d} m, ${o.o.h} m high`);
  lines.push(`Settings: guests ${L.guests || guestTotal() || '?'}, ceiling ${viewer.room.H || 6} m, stage ${current.room.stage !== false ? 'on' : 'off'}, lighting ${current.mood || 'reception'}, draping ${L.draping || 'none'} ${L.drapeColor || ''}.`);
  return lines.join('\n');
}
const cmdState = { open: false, busy: false, log: [] };
function cmdAdd(who, html, undoN = 0) {
  cmdState.log.push({ who, html, undoN });
  const el = document.createElement('div');
  el.className = 'msg ' + who;
  el.innerHTML = html + (undoN ? ` <button class="undo" data-undo="${undoN}">Undo</button>` : '');
  $('#cmdLog').append(el); $('#cmdLog').scrollTop = 1e6;
  return el;
}
async function runCommand(text) {
  text = text.trim(); if (!text || cmdState.busy) return;
  cmdAdd('me', esc(text));
  const before = editor.undoStack.length;
  let { actions, failed } = parse(text);
  const replies = [];
  let ai = null;
  // long or descriptive requests are for Claude when it is there: my own phrase list would only catch a word or two of them
  if (server.on && server.ai && actions.length && !failed.length && !actions.some((x) => ['truss', 'sound', 'movingheads'].includes(x.type)) && (text.split(/\s+/).length > 12 || /\b(like|style|theme|inspired|similar|vibe|feel|look|idea|suggest|design)\b/i.test(text))) actions[0].weak = true;
  for (const x of actions) if (x.weak && x.type === 'remove' && byName(x.value).length) x.weak = false; // a piece that is in the room by that name: no need to ask
  // anything I did not fully understand myself, and any "add …" I could only guess at, goes to Claude when it is there
  if ((failed.length || actions.some((x) => x.weak)) && server.on && server.ai) {
    // let Claude read the whole instruction, so the parts it relies on are not done twice
    cmdState.busy = true; $('#cmd').classList.add('busy');
    const wait = cmdAdd('bot', '<span class="dots">Working on it — if it is something new I look it up and build it, which can take up to a minute</span>');
    try {
      const { job } = await api('ballroom-command', { method: 'POST', body: JSON.stringify({ text, room: roomSummary() }) });
      for (let i = 0; i < 150 && !ai; i++) { // up to about four minutes
        await new Promise((r) => setTimeout(r, i < 10 ? 1000 : 2000));
        const r = await api('ballroom-command?job=' + job);
        if (r.status === 'done') ai = r; else if (r.status === 'error') throw new Error(r.error);
      }
      if (!ai) throw new Error('timeout');
      actions = ai.actions || []; failed = [];
    } catch (e) { console.error(e); actions = actions.map((x) => ({ ...x, weak: false })); replies.push('The AI helper is not answering right now, so I only did what I understood myself.'); }
    wait.remove();
    cmdState.busy = false; $('#cmd').classList.remove('busy');
  }
  for (const a of actions) {
    try { const r = runAction(a); if (r) replies.push(r); } catch (e) { console.error(e); replies.push(`Something went wrong with “${a.type}”.`); }
  }
  if (ai && ai.reply) replies.unshift(ai.reply);
  if (failed.length) replies.push(`I didn't understand “${esc(failed.join('”, “'))}”. ${server.on && server.ai ? '' : 'Try words like '}${server.on && server.ai ? '' : EXAMPLES.slice(0, 4).map((x) => `“${x}”`).join(', ') + ' — or type “help”.'}`);
  if (!replies.length) replies.push('Done.');
  const undoN = editor.undoStack.length - before;
  cmdAdd('bot', replies.map(esc).join('<br>'), undoN > 0 ? undoN : 0);
  renderProps(); renderStatus(); scheduleSave();
}
function setCmd(open) {
  cmdState.open = open;
  $('#cmd').hidden = !open; $('#cmdChip').classList.toggle('on', open);
  if (open) {
    if (!$('#cmdLog').children.length) cmdAdd('bot', `Tell me what to change and I'll do it in the room. Ask for anything — if it is not in the catalog I look it up and build it. For example:<div class="sugg">${['remove all tables', 'apply full blue draping', 'add an 8 by 4 m screen behind the dance floor', 'add a chocolate fountain by the entrance', 'put a white grand piano on the stage', '10 seats per table', 'how many chairs'].map((x) => `<button data-sugg="${esc(x)}">${esc(x)}</button>`).join('')}</div>`);
    if (!TOUCH) setTimeout(() => $('#cmdIn').focus(), 30);
  }
}
$('#cmdChip').addEventListener('click', () => setCmd(!cmdState.open));
$('#cmd').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.cmdClose != null) return setCmd(false);
  if (b.dataset.sugg) return runCommand(b.dataset.sugg);
  if (b.dataset.undo) { for (let i = 0; i < Number(b.dataset.undo); i++) editor.undo(); b.disabled = true; b.textContent = 'Undone'; renderProps(); scheduleSave(); }
});
$('#cmdForm').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#cmdIn'); const v = i.value; i.value = ''; runCommand(v); });

// ---------------------------------------------------------------- start
// The standalone build can carry a design. Each new one opens once; a copy edited here is kept beside it.
function takeShipped() {
  const s = window.BALLROOM_DESIGN, KEY = 'ballroom:shipped';
  if (!OFFLINE || !s || store.get(KEY) === String(s.updatedAt)) return;
  const mine = designs[s.id];
  if (mine && mine.updatedAt !== s.updatedAt) { const id = uid(); designs[id] = { ...mine, id, name: `${mine.name} (my earlier copy)` }; }
  designs[s.id] = structuredClone(s);
  writeLocal(); store.set(LS_CUR, s.id); store.set(KEY, s.updatedAt);
}
pro = setupPro({
  viewer, editor, esc, toast, openModal, closeModal, setView, focusPoint, focusSelection, nameOf, survey, download, fileName, FRAMED,
  current: () => current, save: () => { scheduleSave(); }, guests: () => Math.max(guestTotal(), current?.layout?.guests || 0), where: (it) => (isRental(it) ? `${spot(it)}, ${it.id}` : 'venue / decorator'),
  guestsAt: (id) => { const d = editor.objs.get(id)?.d, L = guestList(); return (d?.g || []).map((g) => L.find((x) => x.id === g)).filter(Boolean).map((g) => g.name + (g.n > 1 ? ` ×${g.n}` : '')).join(', '); },
  picture: () => { const L = []; viewer.extras.traverse((o) => { if (o.userData.label && o.visible) { o.visible = false; L.push(o); } }); guides.visible = false; try { return viewer.photo(1.5, 12); } finally { L.forEach((o) => (o.visible = true)); guides.visible = true; viewer.invalidate(2); } },
});
async function boot() {
  renderCats(); renderCards();
  if (OFFLINE || location.protocol === 'file:') $('#backLink').hidden = true;
  await Promise.race([document.fonts ? document.fonts.ready : null, new Promise((r) => setTimeout(r, 1500))]);
  await connect();
  takeShipped();
  const curId = store.get(LS_CUR);
  const d = designs[curId] || Object.values(designs).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
  if (d) openDesign(d, { intro: true });
  else { const nd = makeDefault(); openDesign(nd, { intro: true }); dirty = true; saveNow(); }
  setTimeout(() => { $('#loading').hidden = true; }, 120);
  const deep = /^#gallery(?:[=/]([\w-]+))?$/.exec(location.hash);
  if (deep) { try { history.replaceState(null, '', location.pathname + location.search); } catch { /* fine */ } openGallery(deep[1]); }
  if (!store.get('ballroom-welcomed')) { store.set('ballroom-welcomed', '1'); setTimeout(() => toast(TOUCH ? 'Welcome! Tap a table, then Edit, to dress it. Drag with one finger to look around.' : 'Welcome! Click any table to dress it, or drag furniture in from the catalog.', 5000), 1600); }
}
boot().catch((e) => {
  console.error(e);
  $('#loading').innerHTML = `<p>Sorry — the 3D view could not start.<br><small style="font: 13px var(--sans)">${esc(e.message)}. Try a recent Chrome, Safari or Edge.</small></p>`;
});
