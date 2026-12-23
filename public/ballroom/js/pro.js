// The professional planner's tools: plan check, walkway map, the evening, the view from a seat, and the planner pack.
import * as THREE from 'three';
import { checkPlan, fixPlan, floorMap } from './check.js';
import { Evening, MOMENTS } from './evening.js';
import { packHtml, PACK_CSS } from './pack.js';
import { DOORS, SECTIONS, Z0 } from './room.js';
import { SUPPLIERS } from './catalog.js';
import { defaultSeats } from './models.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const AREAS = [['walk', 'Walking & serving'], ['doors', 'Doors & safety'], ['seats', 'Seats'], ['dance', 'Dance floor, view & sound'], ['order', 'Orders & extras']];
const MARK = { good: '✓', look: '!', fix: '✕', tip: 'i' };

export function setupPro(app) {
  const { viewer, editor, esc, toast } = app, ev = new Evening(viewer, editor), bar = $('#show');
  let mode = null, restore = null, idx = 0, playing = false, cam = true, moments = [], seat = null, seatN = 0, crowdOn = true, lastFix = null;

  // ---------------- the design as plain footprints
  const items = () => [...editor.objs.values()].filter((o) => o.foot).map((x) => ({ id: x.d.id, x: x.d.x, z: x.d.z, r: x.d.r || 0, y: x.d.y || 0, foot: x.foot, top: x.top, o: x.o, name: app.nameOf(x), n: x.o.dining ? x.d.n ?? null : null, table: !!(x.o.dining || x.o.model === 'table' && x.o.stools > 0), seats: x.o.dining ? x.o.seats ?? defaultSeats(x.o) : x.o.stools || 0 }));
  const env = () => ({ b: viewer.room.bounds, z0: Z0, doors: DOORS, guests: app.guests(), stock: editor.quantities().filter((e) => e.item.stock).map((e) => ({ name: e.item.name, supplier: (SUPPLIERS.find((s) => s.id === (e.item.supplier || 'venue')) || {}).name || 'the supplier', n: e.n, have: e.item.stock })) });
  const check = () => checkPlan(items(), env());

  // ---------------- plan check
  const ring = (n) => { const c = 2 * Math.PI * 30, col = n >= 85 ? '#2f6b4f' : n >= 70 ? '#b8913f' : '#a33a2b'; return `<svg class="ck-ring" viewBox="0 0 72 72" role="img" aria-label="${n} out of 100"><circle cx="36" cy="36" r="30" fill="none" stroke="#efe7da" stroke-width="7"/><circle cx="36" cy="36" r="30" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c * n) / 100} ${c}" transform="rotate(-90 36 36)"/><text x="36" y="37" text-anchor="middle" dominant-baseline="central" font-size="21" font-weight="600" fill="#241f1a">${n}</text></svg>`; };
  function openCheck() {
    leave(true); clearBar();
    const E = env(); if (!editor.objs.size) return app.openModal('<h2>Plan check</h2><p class="empty">The room is empty. Start with Auto layout, then come back here.</p><div class="btns"><button class="b gold" data-act="layout">✦ Auto layout</button></div>');
    const r = checkPlan(items(), E), fixes = [...new Set(r.findings.map((f) => f.fix).filter(Boolean))], tried = lastFix && lastFix.key === editor.snapshot(), S = app.openModal(`<div class="ck-head">${ring(r.score)}<div><h2>Plan check</h2><p class="ck-word">${esc(r.word)}${tried && lastFix.from != null ? ` <span class="muted">It was ${lastFix.from} before.</span>` : ''}</p></div></div>
      ${tried && lastFix.said ? `<div class="note">${esc(lastFix.said)} <button class="lnk" data-pro="unfix">Undo</button></div>` : ''}
      <div class="btns">${fixes.length && !tried ? '<button class="b gold" data-pro="fixall">Fix what can be fixed</button>' : ''}<button class="b" data-pro="map">Show the walkways</button><button class="b" data-pro="pack">Planner pack</button></div>
      ${AREAS.map(([a, t]) => { const L = r.findings.filter((f) => f.area === a); return L.length ? `<h3 class="ck-h">${t}</h3>${L.map((f) => { const i = r.findings.indexOf(f); return `<div class="ck ${f.level}"><i aria-hidden="true">${MARK[f.level]}</i><div><b>${esc(f.title)}</b><p>${esc(f.text)}</p>${f.ids.length || f.order ? `<div class="btns">${f.ids.length ? `<button class="b" data-find="${i}">Show me</button>` : ''}${f.seat ? `<button class="b" data-seat="${f.seat}">Sit there</button>` : ''}${f.order ? '<button class="b" data-act="quantities">Order list</button>' : ''}${f.fix && !tried ? `<button class="b" data-fix="${f.fix}">Fix</button>` : ''}</div>` : ''}</div></div>`; }).join('')}` : ''; }).join('')}
      <p class="muted ck-foot">Measured from the hotel's CAD plan with every guest seated. The hotel's safety officer has the last word on exits and numbers.</p>`);
    S.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.find) showFinding(r.findings[d.find]);
      else if (d.seat) { app.closeModal(); sit(d.seat); }
      else if (d.fix || d.pro === 'fixall') { b.disabled = true; b.textContent = 'Working…'; setTimeout(() => fix(d.fix ? [d.fix] : undefined), 40); }
      else if (d.pro === 'unfix') { lastFix = null; editor.undo(); openCheck(); }
      else if (d.pro === 'map') { app.closeModal(); showMap(); }
      else if (d.pro === 'pack') openPack();
    };
  }
  function fix(kinds, quiet) {
    const r = fixPlan(items(), env(), kinds), n = r.moves.length;
    if (r.after.score <= r.before.score || !(n + r.sizes.length)) { lastFix = { key: editor.snapshot(), said: '' }; if (!quiet) { toast('I found no better arrangement without removing something.', 4200); openCheck(); } return null; }
    editor.snap();
    for (const m of r.moves) { const o = editor.objs.get(m.id); if (o) { o.d.x = m.x; o.d.z = m.z; } }
    let cut = 0;
    for (const s of r.sizes) { const o = editor.objs.get(s.id); if (!o) continue; cut += (o.o.d || 0) - s.o.d; Object.assign(o.d.o, s.o); o.d.x = s.x; o.d.z = s.z; editor.realize(o); }
    editor.settle([...r.moves, ...r.sizes].map((m) => m.id)); editor.emit('change', {}); viewer.shadowDirty = viewer.glowDirty = true;
    const said = [n ? `Moved ${n} piece${n > 1 ? 's' : ''}, most of them a little.` : '', cut ? `Made the catwalk ${Math.round(cut * 100)} cm shorter at the entrance end.` : ''].filter(Boolean).join(' ');
    lastFix = { key: editor.snapshot(), from: r.before.score, said }; if (!quiet) openCheck();
    return { said, from: r.before.score, to: r.after.score };
  }
  function showFinding(f) {
    app.closeModal(); editor.select(f.ids.filter((id) => editor.objs.has(id)));
    if (f.ids.length > 2) app.setView('top'); else { app.setView('orbit'); app.focusSelection(); }
    mode = 'find'; setBar(`<div class="sb-t"><b>${esc(f.title)}</b><span>${esc(f.text)}</span></div><div class="sb-b"><button data-sb="check">‹ Plan check</button><button data-sb="close" aria-label="Close">×</button></div>`);
  }

  // ---------------- the walkway map, drawn on the floor
  let map = null, mapT = 0;
  function drawMap() {
    if (map) { viewer.scene.remove(map); map.geometry.dispose(); map.material.map.dispose(); map.material.dispose(); map = null; }
    const m = floorMap(items(), env()), c = document.createElement('canvas'); c.width = m.W; c.height = m.H;
    const g = c.getContext('2d'), im = g.createImageData(m.W, m.H), C = [[0, 0, 0, 0], [214, 58, 40, 215], [240, 172, 36, 205], [52, 168, 100, 165]];
    for (let i = 0; i < m.data.length; i++) im.data.set(C[m.data[i]], i * 4);
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    map = new THREE.Mesh(new THREE.PlaneGeometry(m.W * m.cell, m.H * m.cell), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
    map.rotation.x = -Math.PI / 2; map.position.set(m.x0 + (m.W * m.cell) / 2, 0.025, m.z0 + (m.H * m.cell) / 2); map.renderOrder = 1; viewer.scene.add(map); viewer.invalidate(3);
  }
  function hideMap() { if (!map) return; viewer.scene.remove(map); map.geometry.dispose(); map.material.map.dispose(); map.material.dispose(); map = null; viewer.invalidate(3); }
  function showMap() {
    leave(true); editor.select([]); app.setView('top'); mode = 'map'; drawMap();
    setBar('<div class="sb-t"><b>Walkways with everyone seated</b><span class="sb-key"><i style="background:#34a864"></i>90 cm or more <i style="background:#f0ac24"></i>60 to 90 cm, one person <i style="background:#d63a28"></i>under 60 cm</span></div><div class="sb-b"><button data-sb="check">Plan check</button><button data-sb="close" aria-label="Close">×</button></div>');
  }

  // ---------------- the bar over the room
  function setBar(html) { $('#toast').classList.remove('on'); bar.innerHTML = html; bar.hidden = false; $('#stage').classList.add('showing'); }
  function clearBar() { bar.hidden = true; bar.innerHTML = ''; $('#stage').classList.remove('showing'); hideMap(); mode = null; }
  function remember() { if (!restore) { restore = { labels: editor.labels, pos: viewer.camera.position.clone(), target: viewer.controls.target.clone(), eye: 1.62 }; editor.labels = false; editor.refreshLabels(); } }
  function leave(quiet) { // back to the design as it was
    if (mode === 'evening' || mode === 'seat') {
      const wasSeat = mode === 'seat'; mode = null; playing = false; ev.clear(); viewer.anim = null; viewer.walk.eye = 1.62;
      if (wasSeat && viewer.walk.on) app.setView('orbit');
      if (restore) { editor.labels = restore.labels; editor.refreshLabels(); viewer.setMood((app.current() || {}).mood || 'reception', app.focusPoint()); if (viewer.view === 'orbit') viewer.tween(restore.pos, restore.target, quiet ? 1 : 700); restore = null; }
      clearBar();
    } else if (mode && !quiet) clearBar();
  }

  // ---------------- the evening
  const late = (t) => { const [h, m] = String(t).split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + (m || 0); };
  const timeline = () => { const L = (app.current() || {}).evening; return (Array.isArray(L) && L.length ? L : MOMENTS.map(({ id, time, name, text }) => ({ scene: id, time, name, text }))).slice().sort((a, b) => late(a.time) - late(b.time)); };
  const sceneOf = (m) => MOMENTS.find((x) => x.id === m.scene) || MOMENTS[0];
  function openEvening(start = 0, play = true) {
    if (!ev.seats().length) return toast('Add some tables first, then play the evening.', 3500);
    app.closeModal(); leave(true); clearBar(); editor.select([]); app.setView('orbit'); remember();
    mode = 'evening'; moments = timeline(); playing = play; crowdOn = true; go(start);
  }
  function go(i, jump) {
    idx = (i + moments.length) % moments.length; const s = sceneOf(moments[idx]);
    ev.show(s.id, crowdOn ? app.guests() || Infinity : 0); if (viewer.mood !== s.mood) viewer.setMood(s.mood, app.focusPoint());
    cam = true; ev.t = 0; viewer.anim = null;
    if (jump) { viewer.camera.position.copy(ev.shot[0][0]); viewer.controls.target.copy(ev.shot[0][1]); viewer.controls.update(); } else viewer.tween(ev.shot[0][0], ev.shot[0][1], 1300);
    eveningBar();
  }
  function eveningBar() {
    const m = moments[idx];
    setBar(`<div class="sb-t"><b>${esc(m.time)} · ${esc(m.name)}</b><span>${esc(m.text)}</span></div>
      <div class="sb-b"><button data-sb="play" class="on" aria-label="${playing ? 'Pause' : 'Play'}">${playing ? '❚❚ Pause' : '▶ Play'}</button><button data-sb="crowd" class="${crowdOn ? 'on' : ''}" aria-pressed="${crowdOn}">Guests</button><button data-sb="times">Edit times</button><button data-sb="close" aria-label="Close">×</button></div>
      <div class="sb-line">${moments.map((x, i) => `<button data-mo="${i}" class="${i === idx ? 'on' : i < idx ? 'was' : ''}"><small>${esc(x.time)}</small>${esc(x.name)}</button>`).join('')}</div>`);
    const on = $('.sb-line .on', bar); if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.clientWidth / 2 + on.offsetWidth / 2;
  }
  function editTimes() {
    playing = false; if (mode === 'evening') eveningBar();
    let L = timeline().map((m) => ({ ...m }));
    const S = app.openModal('', { wide: true });
    const read = () => { L = $$('.ev-row', S).map((r) => ({ time: $('[name=time]', r).value || '20:00', name: $('[name=name]', r).value.trim() || 'Moment', text: $('[name=text]', r).value.trim(), scene: $('[name=scene]', r).value })); };
    const draw = () => { S.innerHTML = `<button class="x noprint" data-close aria-label="Close">×</button><h2>Running order</h2><p class="muted">Set your own times. The band, the kitchen and the photographer all work from this list, and it is printed in the planner pack.</p>
      <div class="ev-list">${L.map((m, i) => `<div class="ev-row"><input class="in" type="time" name="time" value="${esc(m.time)}" aria-label="Time"><input class="in" name="name" value="${esc(m.name)}" maxlength="60" aria-label="Moment"><input class="in" name="text" value="${esc(m.text)}" maxlength="160" aria-label="What happens" placeholder="What happens"><select class="in" name="scene" aria-label="Scene shown in the room">${MOMENTS.map((x) => `<option value="${x.id}" ${x.id === m.scene ? 'selected' : ''}>Shows: ${esc(x.name)}</option>`).join('')}</select><button class="b danger" data-rm="${i}" aria-label="Remove ${esc(m.name)}">×</button></div>`).join('')}</div>
      <div class="btns"><button class="b" data-ev="add">+ Add a moment</button><button class="b" data-ev="reset">Start again from the usual order</button><button class="b gold" data-ev="save">Save and play</button></div>`; };
    draw();
    S.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.rm) { read(); if (L.length > 1) L.splice(+d.rm, 1); draw(); }
      else if (d.ev === 'add') { read(); L.push({ time: '21:15', name: 'Speeches', text: '', scene: 'dinner' }); draw(); $$('.ev-row [name=name]', S).pop().focus(); }
      else if (d.ev === 'reset') { L = MOMENTS.map(({ id, time, name, text }) => ({ scene: id, time, name, text })); draw(); }
      else if (d.ev === 'save') { read(); app.current().evening = L.sort((a, c) => late(a.time) - late(c.time)); app.save(); openEvening(0); }
    };
  }

  // ---------------- sit at a table
  function sit(id, k = null, guests = crowdOn) {
    const L = ev.seats().filter((s) => s.table === id); if (!L.length) return toast('That table has no chairs.');
    const D = ev.places().D, table = editor.objs.get(id);
    if (k == null) { k = 0; let best = Infinity; L.forEach((s, i) => { const want = Math.atan2(D.x - s.x, D.z - s.z), off = Math.abs(Math.atan2(Math.sin(s.a - want), Math.cos(s.a - want))); if (off < best) { best = off; k = i; } }); }
    seatN = (k + L.length) % L.length; crowdOn = guests;
    if (mode !== 'seat') { leave(true); clearBar(); editor.select([]); remember(); mode = 'seat'; }
    seat = id; const s = L[seatN], eye = s.stool ? 1.5 : 1.24;
    if (guests) { ev.show('dinner', app.guests() || Infinity); const me = ev.people.find((p) => Math.hypot(p.x - s.x, p.z - s.z) < 0.05); if (me) { for (const q of me.slots) viewer.inst.remove(q); ev.people.splice(ev.people.indexOf(me), 1); } } else ev.clear();
    ev.live = []; viewer.anim = null;
    if (!viewer.walk.on) app.setView('walk'); $('#walkpad').hidden = true;
    const w = viewer.walk; w.eye = eye; w.floor = s.y; viewer.camera.position.set(s.x + Math.sin(s.a) * 0.06, eye + s.y, s.z + Math.cos(s.a) * 0.06);
    const dx = D.x - s.x, dz = D.z - s.z, dist = Math.hypot(dx, dz); w.yaw = Math.atan2(-dx, -dz); w.pitch = Math.atan2(D.y + 1 - eye - s.y, dist); viewer.applyWalk(); viewer.shadowDirty = true; viewer.invalidate(3);
    const away = Math.max(0, Math.hypot(Math.max(0, Math.abs(dx) - D.w / 2), Math.max(0, Math.abs(dz) - D.d / 2)));
    const name = table.o.dining && table.d.n != null ? `Table ${table.d.n}` : 'Stool table';
    setBar(`<div class="sb-t"><b>${name}, seat ${seatN + 1} of ${L.length}</b><span>${away < 0.5 ? 'Right beside' : `${Math.round(away)} m from`} the dance floor. Drag to look around.</span></div><div class="sb-b"><button data-sb="prev" aria-label="Previous seat">‹</button><button data-sb="next">Next seat ›</button><button data-sb="crowd" class="${guests ? 'on' : ''}" aria-pressed="${guests}">Guests</button><button data-sb="close" aria-label="Close">×</button></div>`);
  }

  // ---------------- planner pack
  function openPack() {
    leave(true); clearBar(); const cur = app.current(), E = env(), P = items(), r = checkPlan(P, E);
    let picture = ''; try { picture = app.picture(); } catch { /* the pack also works without a picture */ }
    const order = SUPPLIERS.map((g) => ({ name: g.name, rows: editor.quantities().filter((e) => (e.item.supplier || 'venue') === g.id).map((e) => ({ name: e.item.name, where: app.where(e.item), n: e.n })) })).filter((g) => g.rows.length);
    const html = packHtml({ name: cur.name, room: (SECTIONS[cur.room.section] || SECTIONS.all).name, P, env: E, check: r, evening: timeline(), survey: app.survey(), order, seats: ev.seats(), guestsAt: (id) => app.guestsAt(id), picture, esc });
    const S = app.openModal(`<div class="btns noprint" style="margin:0 34px 12px 0">${app.FRAMED ? '<span class="note">To print or save this pack, open the designer on your wedding site.</span>' : '<button class="b gold" data-pk="print">Print or save as PDF</button><button class="b" data-pk="file">Download page</button>'}</div><style>${PACK_CSS}</style>${html}`, { wide: true });
    S.addEventListener('click', (e) => { const k = e.target.closest('[data-pk]')?.dataset.pk; if (k === 'print') print(); else if (k === 'file') app.download(`${app.fileName(cur.name)}-planner-pack.html`, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(cur.name)} planner pack</title><style>body{font:14px/1.45 Inter,system-ui,sans-serif;color:#241f1a;max-width:1100px;margin:28px auto;padding:0 18px}${PACK_CSS}</style></head><body>${html}</body></html>`, 'text/html'); }, { signal: packSignal() });
  }
  let packAbort = null; const packSignal = () => { if (packAbort) packAbort.abort(); packAbort = new AbortController(); return packAbort.signal; };

  // ---------------- events
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.mo) return go(+d.mo);
    ({ close: () => (mode === 'evening' || mode === 'seat' ? leave() : (editor.select([]), clearBar())), check: openCheck, times: editTimes,
      play: () => { playing = !playing; if (playing && ev.t >= sceneOf(moments[idx]).secs - 0.1) go(idx + 1); else { cam = playing || cam; eveningBar(); } },
      crowd: () => { crowdOn = !crowdOn; if (mode === 'seat') sit(seat, seatN, crowdOn); else { const t = ev.t; ev.show(sceneOf(moments[idx]).id, crowdOn ? app.guests() || Infinity : 0); ev.t = t; eveningBar(); } },
      prev: () => sit(seat, seatN - 1), next: () => sit(seat, seatN + 1) }[d.sb] || (() => {}))();
  });
  // touching the picture gives the camera back to the person watching
  for (const t of ['pointerdown', 'wheel']) viewer.renderer.domElement.addEventListener(t, () => { if (mode === 'evening' && cam) { cam = false; viewer.anim = null; } }, { passive: true, capture: true });
  viewer.onFrame = (dt) => {
    if (mode !== 'evening' || document.hidden) return;
    if (!playing) { if (!viewer.anim) return; return ev.step(0, 1, false); }
    const s = sceneOf(moments[idx]); if (viewer.anim) { for (const f of ev.live) f(0); return; }
    ev.step(dt, s.secs, cam);
    if (ev.t > s.secs) { if (idx === moments.length - 1) { playing = false; eveningBar(); } else go(idx + 1); }
  };
  editor.on('change', () => {
    clearTimeout(mapT); if (mode === 'map') mapT = setTimeout(() => mode === 'map' && drawMap(), 350);
    else if (mode === 'evening') mapT = setTimeout(() => { if (mode === 'evening') { const t = ev.t; ev.show(sceneOf(moments[idx]).id, crowdOn ? app.guests() || Infinity : 0); ev.t = t; } }, 350);
  });
  return {
    openCheck, openEvening, openPack, showMap, sit, editTimes, check, fix, close: () => leave(), mode: () => mode, ev,
    onView: (v) => { if (mode === 'seat' && v !== 'walk') { const r = restore; leave(true); if (r && v === 'orbit') { viewer.anim = null; viewer.camera.position.copy(r.pos); viewer.controls.target.copy(r.target); viewer.controls.update(); } } else if (mode === 'evening' && v !== 'orbit') leave(true); },
    reset: () => { leave(true); clearBar(); lastFix = null; },
  };
}
