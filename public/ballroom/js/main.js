// The app: wires the 3D view and the editor to the page — catalog, properties, modals, saving.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { Viewer } from './scene.js';
import { Editor, effective, isDining } from './editor.js';
import { ITEMS, CATEGORIES, byId, CHAIRS, CHARGERS, GLASSES, KOSHA_SOFAS, COLORS } from './catalog.js';
import { SECTIONS, X0, Z0 } from './room.js';
import { CARPETS, FLOWER_SETS } from './textures.js';
import { defaultSeats, tableSize, STOOL_DEFAULT } from './models.js';
import { store, FRAMED } from './store.js';
import { createGallery } from './gallery.js';

// ---------------------------------------------------------------- small helpers
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const r2 = (v) => Math.round(v * 100) / 100;
const deg = (r) => Math.round((((r || 0) * 180) / Math.PI % 360 + 360) % 360);
const STOOLS = ITEMS.filter((x) => x.cat === 'stools');
const COCKTAILS = ITEMS.filter((x) => x.cat === 'cocktail');
const photoUrl = (it) => (it && it.photo ? (window.BALLROOM_PHOTOS && window.BALLROOM_PHOTOS[it.photo]) || `photos/${it.photo}` : null);
const catOf = (it) => CATEGORIES.find((c) => c.id === it.cat);
const OFFLINE = location.protocol === 'file:' || !!window.BALLROOM_STANDALONE;
// Phone layout: bottom navigation, slide-up panels and touch controls.
const MQ = matchMedia('(max-width: 900px), (max-height: 520px)');
const isMobile = () => MQ.matches;
const TOUCH = (navigator.maxTouchPoints || 0) > 0;
const DECOR_ICON = { kosha: '♛', dancefloor: '◇', runway: '┃', riser: '▭', arch: '∩', column: '❘', flowerwall: '✿', cake: '♨', sweetheart: '♡', buffet: '▤', dj: '♫', ledscreen: '▣', speaker: '◉', uplight: '☼', drape: '⫴', drapecol: '❘', ceildrape: '⌒', candles: '🕯', tree: '❦', easel: '✎', table: '▭' };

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
window.ballroom = { viewer, editor };

// ---------------------------------------------------------------- storage: this device + the planner server
const LS_DESIGNS = 'ballroom:designs', LS_CUR = 'ballroom:current';
const ROOM_DEFAULTS = { section: 'all', ceiling: 6, carpet: 'hyatt', wall: '#bdbec0', stage: true, curtains: 'open' };
let designs = {};
try { designs = JSON.parse(store.get(LS_DESIGNS) || '{}') || {}; } catch { designs = {}; }
let current = null;
const server = { on: false, user: null };
const planner = { guests: [], target: null, names: null };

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
  section: 'all', guests: 300, table: 'p05-01', size: 0, seats: 0, chair: 'p35-03', cloth: 'none', clothColor: 'ivory', runner: 'none',
  charger: 'p62-01', glass: 'p66-01', centerpiece: 'high', flower: 'white', kosha: 'none', sofa: 'p56-01', dance: 7, floor: 'whitegloss',
  friends: 100, friendsTable: 'p27-05', friendsStool: STOOL_DEFAULT, friendsPer: 4, friendsAt: 'dance', // the friends' area: high tables with bar stools
  runway: true, columns: true, buffet: false, cake: true, dj: true, uplights: true, uplightColor: '#ffb36b', easel: true, aisle: 0.7,
};
function blankDesign(name) {
  return { id: uid(), name: name || 'Our wedding', roomV: 2, room: { ...ROOM_DEFAULTS }, mood: 'reception', items: [], createdAt: Date.now(), updatedAt: Date.now() };
}
function openDesign(d, { intro = false } = {}) {
  saveNow();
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
  viewer.setView(v);
  $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  $('#walkpad').hidden = v !== 'walk';
  if (v === 'walk') { editor.select([]); if (isMobile()) setSheet(null); toast(TOUCH ? 'Drag to look around · hold an arrow to walk' : 'Drag to look around · W A S D or the arrows to walk'); }
  renderSelbar(); renderQuick();
}

// ---------------------------------------------------------------- catalog
let catSel = 'dining', query = '';
const TAP = TOUCH ? 'Tap' : 'Click';
function renderCats() {
  const counts = {};
  for (const it of ITEMS) counts[it.cat] = (counts[it.cat] || 0) + 1;
  $('#cats').innerHTML = CATEGORIES.map((c) => `<button data-cat="${c.id}" class="${c.id === catSel && !query ? 'on' : ''}">${esc(c.name)}<small>${counts[c.id] || 0}</small></button>`).join('');
}
function cardHtml(it) {
  const url = photoUrl(it);
  const pic = url ? `<img loading="lazy" src="${url}" alt="">` : `<span class="ph">${DECOR_ICON[it.opts.model] || '❀'}</span>`;
  return `<button class="card" draggable="true" data-ref="${it.id}" title="${esc(it.name)}">${pic}<span class="nm">${esc(it.name)}</span><span class="pg">${it.page ? `Catalog page ${it.page}` : 'Venue piece'}</span></button>`;
}
function renderCards() {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (it) => `${it.name} ${it.id} ${catOf(it).name} ${Object.values(it.opts).join(' ')}`.toLowerCase();
  const list = words.length ? ITEMS.filter((it) => words.every((w) => hay(it).includes(w))) : ITEMS.filter((it) => it.cat === catSel);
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
  if (!['kosha', 'dancefloor', 'runway', 'riser'].includes(obj.o.model)) findFree(obj);
  renderProps();
  return 'added';
}
// Nudge a newly added piece out of the way of what is already there.
function findFree(obj) {
  const rad = (o) => Math.max(o.foot ? o.foot.w : 0.6, o.foot ? o.foot.d : 0.6) / 2;
  const me = rad(obj), x0 = obj.d.x, z0 = obj.d.z;
  const clash = (x, z) => { for (const o of editor.objs.values()) { if (o === obj || ['dancefloor', 'runway', 'riser', 'kosha'].includes(o.o.model)) continue; if (Math.hypot(o.d.x - x, o.d.z - z) < me + rad(o) + 0.1) return true; } return false; };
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
  if (k === 'escape') { if (!modal.hidden) closeModal(); else if (viewer.walk.on) setView('orbit'); else editor.select([]); return; }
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
const modelFields = (o) => { const f = MODEL_FIELDS[o.model]; return typeof f === 'function' ? f(o) : f || []; };
const LINENS = ['white', 'ivory', 'cream', 'champagne', 'blush', 'pink', 'rose', 'lilac', 'burgundy', 'sage', 'emerald', 'navy', 'grey', 'charcoal', 'black', 'gold', 'silver'];
const NICE = { goldclear: 'Gold-tint clear', clear: 'Clear', smoke: 'Smoked', lightblue: 'Light blue', whitegloss: 'White gloss', blackgloss: 'Black gloss', checker: 'Checkerboard', led: 'LED starlit', wood: 'Parquet' };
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
  dancefloor: [F.num('w', 'Width', 3, 16, 0.5), F.num('d', 'Depth', 3, 16, 0.5), F.chips('style', 'Floor', ['whitegloss', 'blackgloss', 'checker', 'led', 'wood'])],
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
  ledscreen: [F.num('w', 'Width', 2, 12, 0.5), F.num('h', 'Height', 1.5, 5, 0.25), F.text('text', 'Text on screen')],
  uplight: [F.color('color', 'Light colour')],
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
  F.chips('centerpiece', 'Centerpiece', [['none', 'None'], ['low', 'Low flowers'], ['high', 'Tall stand'], ['candles', 'Candles'], ['candelabra', 'Candelabra']]),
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
      return row(`<button class="pick" data-pick="${f.k}">${it ? `${photoUrl(it) ? `<img src="${photoUrl(it)}" alt="">` : ''}<span>${esc(it.name)}<small>${it.page ? 'Catalog page ' + it.page : ''} · change</small></span>` : '<span>None<small>choose…</small></span>'}</button>`);
    }
  }
  return '';
}
const PICK_LISTS = {};
// a cocktail-height table (not a dining set): it can carry its own bar stools
const isHighTable = (x) => x.o.model === 'table' && !x.o.dining && (x.o.h || 0.76) > 0.9;
const STOOL_FIELD = F.pick('stool', 'Stool style', STOOLS);
function renderProps() {
  const el = $('#propsBody');
  const sel = editor.selected();
  if (!current) { el.innerHTML = ''; return; }
  $('#propsTitle').textContent = !sel.length ? 'Your design' : sel.length > 1 ? `${sel.length} pieces` : (byId[sel[0].d.ref] || { name: 'Item' }).name;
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
    h += `<h2>${esc(it.name)}</h2><p class="sub">${it.page ? `We Plan catalog · page ${it.page} · ref ${esc(it.id)}` : 'Venue piece'}</p>`;
    if (it.page) h += `<div class="btns" style="margin:-2px 0 6px"><button class="b" data-act2="swap">Swap for another style…</button></div>`;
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
  h += `<h3>${multi ? 'Selection' : 'Item'}</h3><div class="btns"><button class="b" data-act2="focus">Look at it</button>${multi ? '' : '<button class="b" data-act2="rot-">⟲ 15°</button><button class="b" data-act2="rot+">⟳ 15°</button><button class="b" data-act2="same">Select all like this</button>'}<button class="b" data-act2="dup">Duplicate</button><button class="b danger" data-act2="del">Delete</button></div>`;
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
    <div class="btns"><button class="b gold" data-act="layout">✦ Auto layout</button><button class="b" data-act="seating">Seating plan</button><button class="b" data-act="quantities">Order list</button><button class="b" data-act="gallery">Gallery</button></div>
    <h3>Select several</h3><div class="btns"><button class="b" data-act="selmode">Pick pieces…</button><button class="b" data-act2="sel-dining">All dining tables</button><button class="b" data-act2="sel-high">All high tables</button></div>
    <h3>Add quickly</h3>
    <div class="btns">${['d-kosha', 'd-dance', 'd-runway', 'd-sweetheart', 'd-cake', 'd-flowerwall', 'd-arch', 'd-buffet', 'd-dj', 'd-screen', 'd-uplight', 'd-drape', 'd-drapetie', 'd-drapecurve', 'd-drapecol', 'd-ceildrape', 'd-canopy', 'd-tree'].map((r) => `<button class="b" data-add="${r}">${esc(byId[r].name.replace(/ \(.*\)/, ''))}</button>`).join('')}</div>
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
  return `<div class="grid-cards">${none ? `<button class="card" data-choose="none"><span class="ph">∅</span><span class="nm">None</span><span class="pg">&nbsp;</span></button>` : ''}${list.map((it) => `<button class="card ${it.id === cur ? 'cur' : ''}" data-choose="${it.id}" style="${it.id === cur ? 'border-color:var(--gold);box-shadow:0 0 0 2px var(--gold)' : ''}">${photoUrl(it) ? `<img loading="lazy" src="${photoUrl(it)}" alt="">` : `<span class="ph">${DECOR_ICON[it.opts.model] || '❀'}</span>`}<span class="nm">${esc(it.name)}</span><span class="pg">${it.page ? 'Catalog page ' + it.page : ''}</span></button>`).join('')}</div>`;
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
  const s = openModal(`<h2>${esc(title)}</h2><p class="muted">${list.length} choices from the We Plan catalog.</p>${pickerGrid(list, cur, none)}`, { wide: true });
  s.onclick = (e) => {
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
  if (editor.sel.size === 1) pills.push(`<span class="pill sel">${esc((byId[editor.selected()[0].d.ref] || { name: 'Item' }).name)}</span>`);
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
  ({ undo: () => editor.undo(), redo: () => editor.redo(), gallery: () => openGallery(), selmode: () => setMulti(!multiPick), layout: openLayout, seating: openSeating, quantities: openQuantities, photo: openPhoto, designs: openDesigns, settings: openSettings, help: openHelp }[a] || (() => {}))();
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
  $('#selName').textContent = sel.length > 1 ? `${sel.length} pieces` : (byId[sel[0].d.ref] || { name: 'Item' }).name;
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
      ${item('seating', 'Seating plan', 'Put your guests at tables')}
      ${item('quantities', 'Order list', 'Everything to order, with catalog pages')}
      ${item('photo', 'Photo', 'Save a picture of this view')}
      ${item('designs', 'Designs', 'Versions, copies, import and export')}
      ${item('settings', 'Room & display', 'Sections, ceiling, carpet, quality')}
      ${item('help', 'How it works', 'Touch controls and tips')}
    </div>
    ${OFFLINE ? '' : '<a class="menu-item" href="../"><b>‹ Back to the wedding planner</b><small>Your design is saved</small></a>'}`);
  $('#mName', s).addEventListener('change', (e) => { current.name = e.target.value.trim() || 'Untitled design'; $('#designName').value = current.name; scheduleSave(); renderProps(); });
}

// ---------------------------------------------------------------- auto layout
function layoutForm(p) {
  const dining = ITEMS.filter((x) => x.cat === 'dining');
  const opt = (list, cur, none) => (none ? `<option value="none" ${cur === 'none' ? 'selected' : ''}>None</option>` : '') + list.map((it) => `<option value="${it.id}" ${it.id === cur ? 'selected' : ''}>${esc(it.name)} · p.${it.page}</option>`).join('');
  const sel = (name, pairs, cur) => `<select class="in" name="${name}">${pairs.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const pic = (name, list, cur, none) => `<div style="display:flex;gap:8px;align-items:center"><img data-prev="${name}" src="${photoUrl(byId[cur]) || ''}" style="width:64px;height:48px;object-fit:cover;border-radius:8px;background:#eee5d7;flex:none" alt=""><select class="in" name="${name}">${opt(list, cur, none)}</select></div>`;
  const chk = (name, label) => `<label class="check"><input type="checkbox" name="${name}" ${p[name] ? 'checked' : ''}> ${esc(label)}</label>`;
  return `<h2>Auto layout</h2><p class="muted">Fills the room for your guest count: the dance floor, the zaffeh runway, a friends' area of high tables with stools, and enough dining tables for everyone else, all dressed the same way. You can move and change anything afterwards. It replaces what is in the room now (Undo brings it back).</p>
  <form class="form" id="lf">
    <label><span>Guests</span><input class="in" type="number" name="guests" min="10" max="1500" value="${p.guests}"></label>
    <label><span>Room</span>${sel('section', Object.entries(SECTIONS).map(([k, s]) => [k, s.name]), p.section)}</label>
    <label class="full"><span>Dining table</span>${pic('table', dining, p.table)}</label>
    <label><span>Table size</span>${sel('size', [[0, 'As in the catalog'], [1.5, '1.5 m'], [1.8, '1.8 m'], [2.0, '2.0 m'], [2.4, '2.4 m'], [3.0, '3.0 m']], p.size)}</label>
    <label><span>Seats per table</span>${sel('seats', [[0, 'Automatic'], ...[6, 8, 10, 12, 14, 16, 20].map((n) => [n, n])], p.seats)}</label>
    <label class="full"><span>Chairs</span>${pic('chair', CHAIRS, p.chair)}</label>
    <label><span>Show plate</span>${pic('charger', CHARGERS, p.charger, true)}</label>
    <label><span>Glasses</span>${pic('glass', GLASSES, p.glass, true)}</label>
    <label><span>Table cloth</span>${sel('cloth', [['none', 'None (show the table)'], ['short', 'Short'], ['floor', 'Floor length']], p.cloth)}</label>
    <label><span>Cloth colour</span>${sel('clothColor', LINENS.map((c) => [c, nice(c)]), p.clothColor)}</label>
    <label><span>Centerpiece</span>${sel('centerpiece', [['none', 'None'], ['low', 'Low flowers'], ['high', 'Tall flower stand'], ['candles', 'Candles & flowers'], ['candelabra', 'Candelabra']], p.centerpiece)}</label>
    <label><span>Flowers</span>${sel('flower', Object.keys(FLOWER_SETS).map((c) => [c, nice(c)]), p.flower)}</label>
    <label><span>Runner</span>${sel('runner', [['none', 'None'], ['satin', 'Satin runner']], p.runner)}</label>
    <label><span>Space between tables</span>${sel('aisle', [[0.5, 'Tight (1.0 m)'], [0.7, 'Standard (1.2 m)'], [1.0, 'Roomy (1.5 m)'], [1.4, 'Generous (1.9 m)']], p.aisle)}</label>
    <h3 class="full" style="margin:6px 0 0">Friends' area · high tables with stools</h3>
    <label><span>Guests on stools</span><input class="in" type="number" name="friends" min="0" max="1500" step="2" value="${p.friends || 0}"></label>
    <label><span>Stools per high table</span>${sel('friendsPer', [2, 3, 4, 5, 6].map((n) => [n, n]), p.friendsPer)}</label>
    <label><span>High table</span>${pic('friendsTable', COCKTAILS, p.friendsTable)}</label>
    <label><span>Bar stool</span>${pic('friendsStool', STOOLS, p.friendsStool)}</label>
    <label class="full"><span>Where</span>${sel('friendsAt', [['dance', 'Both sides of the dance floor, by the stage'], ['both', 'Both ends of the room, half at each end'], ['west', 'West end of the room (terrace side)'], ['east', 'East end of the room']], p.friendsAt)}</label>
    <h3 class="full" style="margin:6px 0 0">Stage &amp; dance floor</h3>
    <label><span>Kosha</span>${sel('kosha', [['none', 'No kosha'], ['stage', "On the hotel's stage"], ['wall', 'Against the south wall']], p.kosha)}</label>
    <label><span>Kosha sofa</span>${pic('sofa', KOSHA_SOFAS, p.sofa)}</label>
    <label><span>Dance floor</span>${sel('dance', [[0, 'None'], [6, '6 × 6 m'], [8, '8 × 8 m'], [10, '10 × 10 m'], [12, '12 × 12 m']], p.dance)}</label>
    <label><span>Dance floor finish</span>${sel('floor', ['whitegloss', 'blackgloss', 'checker', 'led', 'wood'].map((c) => [c, nice(c)]), p.floor)}</label>
    <div class="full" style="display:flex;flex-wrap:wrap;gap:10px 18px">${chk('runway', 'Zaffeh runway from the doors')}${chk('columns', 'Flower columns along the runway')}${chk('cake', 'Cake table')}${chk('dj', 'DJ booth')}${chk('buffet', 'Buffet')}${chk('uplights', 'Uplights on the walls')}${chk('easel', 'Welcome sign')}</div>
    <h3 class="full" style="margin:6px 0 0">Draping</h3>
    <label><span>Drapes</span>${sel('draping', [['none', 'No draping'], ['stage', 'Stage backdrop only'], ['walls', 'Stage + walls'], ['ceiling', 'Stage + ceiling'], ['full', 'Stage + walls + ceiling']], p.draping || 'none')}</label>
    <label><span>Colour</span>${sel('drapeColor', DRAPE_COLS.map((c) => [c, nice(c)]), p.drapeColor || 'navy')}</label>
    <label><span>Wall style</span>${sel('drapeStyle', DRAPE_STYLES.filter(([k]) => k !== 'curved'), p.drapeStyle || 'swag')}</label>
    <label><span>Second colour (sheer, swags)</span>${sel('drapeColor2', DRAPE_COLS.map((c) => [c, nice(c)]), p.drapeColor2 || 'white')}</label>
    <label><span>Fabric</span>${sel('drapeFabric', [['satin', 'Satin'], ['velvet', 'Velvet'], ['chiffon', 'Chiffon (sheer)']], p.drapeFabric || 'satin')}</label>
    <label><span>Ceiling style</span>${sel('ceilStyle', [['swags', 'Swags'], ['canopy', 'Starburst around the chandeliers'], ['billow', 'Clouds'], ['waves', 'Waves'], ['border', 'Border swags']], p.ceilStyle || 'swags')}</label>
    <div class="full" style="display:flex;flex-wrap:wrap;gap:10px 18px">${chk('drapeLights', 'Fairy lights in the wall drapes')}</div>
    <div class="full note" id="lfEst"></div>
    <div class="full btns"><button type="submit" class="b gold">✦ Build this layout</button><button type="button" class="b" data-close>Cancel</button></div>
  </form>`;
}
function readLayout(f) {
  const v = (n) => f.elements[n].value;
  const n = (k) => Number(v(k));
  return {
    guests: Math.max(10, n('guests') || 100), section: v('section'), table: v('table'), size: n('size'), seats: n('seats'), chair: v('chair'), charger: v('charger'), glass: v('glass'),
    cloth: v('cloth'), clothColor: v('clothColor'), centerpiece: v('centerpiece'), flower: v('flower'), runner: v('runner'), aisle: n('aisle'), kosha: v('kosha'), sofa: v('sofa'),
    dance: n('dance'), floor: v('floor'), uplightColor: '#ffb36b',
    draping: v('draping'), drapeColor: v('drapeColor'), drapeColor2: v('drapeColor2'), drapeStyle: v('drapeStyle'), drapeFabric: v('drapeFabric'), ceilStyle: v('ceilStyle'),
    friends: Math.max(0, Math.round(n('friends')) || 0), friendsPer: n('friendsPer') || 4, friendsTable: v('friendsTable'), friendsStool: v('friendsStool'), friendsAt: v('friendsAt'),
    ...Object.fromEntries(['runway', 'columns', 'cake', 'dj', 'buffet', 'uplights', 'easel', 'drapeLights'].map((k) => [k, f.elements[k].checked])),
  };
}
function openLayout() {
  const p = { ...DEFAULT_LAYOUT, ...(current.layout || {}), section: current.room.section };
  const g = guestTotal(); if (g) p.guests = g;
  const s = openModal(layoutForm(p), { wide: true });
  const f = $('#lf', s);
  const est = () => {
    const q = readLayout(f);
    const r = editor.autoLayout(q);
    const fr = r.friendTables ? `<b>${r.friendTables}</b> high tables with <b>${r.friendSeats}</b> stools for the friends' area${r.friendSeats < r.friends ? ` <span style="color:#a33a2b">(${r.friends - r.friendSeats} more stools would not fit there)</span>` : ''} + ` : '';
    $('#lfEst', s).innerHTML = r.tables >= r.need
      ? `${fr}<b>${r.tables}</b> dining tables of ${r.seats} → <b>${r.tables * r.seats + r.friendSeats}</b> seats for ${q.guests} guests.`
      : `${fr}<span style="color:#a33a2b">only <b>${r.tables}</b> of the ${r.need} dining tables needed fit (${r.tables * r.seats + r.friendSeats} seats for ${q.guests} guests).</span> Try more seats per table, less space between tables or a smaller dance floor.`;
    if (r.notes && r.notes.length) $('#lfEst', s).innerHTML += `<div class="muted" style="font-size:12.5px;margin-top:6px">${r.notes.map((t) => '• ' + esc(t)).join('<br>')}</div>`;
    for (const img of $$('img[data-prev]', s)) img.src = photoUrl(byId[f.elements[img.dataset.prev].value]) || '';
  };
  f.addEventListener('input', est); f.addEventListener('change', est); est();
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = readLayout(f);
    if (q.section !== current.room.section) { current.room.section = q.section; applyRoom(); }
    current.layout = q;
    const r = editor.applyLayout(q);
    closeModal();
    setMood(current.mood || 'reception', false);
    renderProps();
    viewer.frame('overview');
    toast(`${r.tables} tables${r.friendTables ? ` and ${r.friendTables} high tables with stools` : ''} placed${r.tables < r.need ? ` — ${r.need - r.tables} more would not fit` : ''}`, 4000);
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

// ---------------------------------------------------------------- order list
function openQuantities() {
  let spare = false;
  const render = () => {
    const q = editor.quantities(), x = editor.extrasList();
    const plus = (it, n) => (spare && ['chairs', 'stools', 'plates', 'glass'].includes(it.cat) ? Math.ceil(n * 1.05) : n);
    const rows = q.map((e) => ({ ...e, n: plus(e.item, e.n) }));
    const extra = [['Table cloths', x.cloths], ['Runners', x.runners], ['Centerpieces', x.centerpieces]].filter(([, m]) => m.size);
    sheet.innerHTML = `<button class="x noprint" data-close>×</button><h2>Order list</h2>
      <p class="muted">Everything in “${esc(current.name)}”, counted from the room — chairs, show plates and glasses at every table included. Photos and page numbers match the We Plan 2026 catalog, so you can send this straight to them.</p>
      <div class="btns noprint"><label class="check"><input type="checkbox" id="spare" ${spare ? 'checked' : ''}> Add 5% spare chairs, plates & glasses</label><button class="b" id="qCsv">Download CSV</button>${FRAMED ? '' : '<button class="b" onclick="print()">Print</button>'}</div>
      <table class="q"><thead><tr><th></th><th>Item</th><th>Catalog</th><th style="text-align:right">Qty</th></tr></thead><tbody>
      ${rows.map((e) => `<tr><td>${photoUrl(e.item) ? `<img src="${photoUrl(e.item)}" alt="">` : ''}</td><td>${esc(e.item.name)}</td><td class="muted">${e.item.page ? `page ${e.item.page} · ${e.item.id}` : 'venue / decorator'}</td><td class="n">${e.n}</td></tr>`).join('')}
      </tbody></table>
      ${extra.length ? `<h3 style="margin-top:18px">Linen & flowers (for the decorator)</h3><table class="q"><tbody>${extra.map(([h, m]) => [...m].map(([k, n]) => `<tr><td class="muted" style="width:120px">${h}</td><td>${esc(k)}</td><td class="n">${n}</td></tr>`).join('')).join('')}</tbody></table>` : ''}`;
    $('#spare', sheet).onchange = (e) => { spare = e.target.checked; render(); };
    $('#qCsv', sheet).onclick = () => {
      const out = [['Item', 'Catalog page', 'Ref', 'Quantity']];
      for (const e of rows) out.push([e.item.name, e.item.page || '', e.item.id, e.n]);
      for (const [h, m] of extra) for (const [k, n] of m) out.push([`${h}: ${k}`, '', '', n]);
      download(`${fileName(current.name)}-order-list.csv`, csv(out), 'text/csv');
    };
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
    <label class="check"><input type="checkbox" name="stage" ${R.stage ? 'checked' : ''}> Show the hotel's built-in stage</label>
    <label class="check"><input type="checkbox" name="curtains" ${R.curtains === 'closed' ? 'checked' : ''}> Close the window curtains</label>
    <label><span>Picture quality</span><select class="in" name="quality">${[['high', 'High (best looking)'], ['medium', 'Medium'], ['low', 'Low (older laptops & phones)']].map(([v, l]) => `<option value="${v}" ${viewer.quality === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <div style="display:grid;gap:8px;align-content:start;padding-top:18px"><label class="check"><input type="checkbox" name="labels" ${editor.labels ? 'checked' : ''}> Show table numbers</label><label class="check"><input type="checkbox" name="snap" ${editor.snapOn ? 'checked' : ''}> Snap and line up while dragging (hold Alt to move freely)</label></div>
    <p class="full muted" style="font-size:12px">Room size ${'39.8 × 22.4 m'} (Iris 13.2 m, Jasmine 13.2 m, Orchid 13.4 m wide), doors, windows and stage are measured from the hotel's CAD layout of 28 Sep 2022.</p>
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
      <li>Select a table${TOUCH ? ' and tap <b>Edit</b>' : ''}: choose chairs, cloth, runner, show plate, glasses, centerpiece, flowers, napkins and cutlery — every option is a real photo from the We Plan catalog.</li>
      <li>“Use this setting on all tables” copies it everywhere.</li>
      <li>The <b>Gallery</b> shows every table, chair, show plate and glass as a large photo, centerpiece and flower looks, and ideas from real weddings. Tap ♥ to keep a shortlist; “Use on all tables” tries a piece in your room.</li></ul></div>
    <div><h3>Plan & share</h3><ul style="padding-left:18px;margin:0">
      <li><b>Auto layout</b> fills the room for your guest count.</li>
      <li><b>Seating</b> puts your planner's guests at tables.</li>
      <li><b>Order list</b> counts everything to order from We Plan, with catalog pages.</li>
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

// ---------------------------------------------------------------- start
async function boot() {
  renderCats(); renderCards();
  if (OFFLINE || location.protocol === 'file:') $('#backLink').hidden = true;
  await Promise.race([document.fonts ? document.fonts.ready : null, new Promise((r) => setTimeout(r, 1500))]);
  await connect();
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
