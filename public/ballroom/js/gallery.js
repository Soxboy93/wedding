// The gallery: every table, chair, show plate and glass from the catalog as large photos, the centerpiece
// and flower looks the designer can build in 3D, and inspiration photos from the web — with favourites.
import { ITEMS, CATEGORIES, SUPPLIERS, sourceText, isRental } from './catalog.js';
import { FLOWER_SETS } from './textures.js';
import { store } from './store.js';

export const LOOK_STYLES = [['low', 'Low flowers'], ['high', 'Tall flower stand'], ['candles', 'Candles & flowers'], ['candelabra', 'Candelabra'], ['garland', 'Flower garland']];
const TABS = [
  { id: 'tables', name: 'Tables', cats: ['dining', 'cocktail', 'coffee'], ideas: 'tables' },
  { id: 'chairs', name: 'Chairs', cats: ['chairs', 'stools'], ideas: 'chairs' },
  { id: 'centerpieces', name: 'Centerpieces', looks: true, ideas: 'centerpieces' },
  { id: 'flowers', name: 'Flowers', palettes: true, ideas: 'flowers' },
  { id: 'plates', name: 'Show plates', cats: ['plates'], ideas: 'plates' },
  { id: 'glasses', name: 'Glasses', cats: ['glass'], ideas: 'glasses' },
  { id: 'lounge', name: 'Sofas & lounge', cats: ['lounge', 'pouf', 'bar'] },
  { id: 'stage', name: 'Stage & kosha', cats: ['decor'], ideas: 'stage' },
  { id: 'decor', name: 'Flowers & signs', cats: ['flowers'] },
  { id: 'food', name: 'Cake & food', cats: ['stations', 'service'] },
  { id: 'light', name: 'Light & sound', cats: ['light'] },
  { id: 'extras', name: 'Guests & kids', cats: ['extras'] },
  { id: 'draping', name: 'Draping', cats: ['draping'], ideas: 'draping', byColor: true },
  { id: 'hyatt', name: 'Seen at the Hyatt', notes: true },
  { id: 'saved', name: '♥ Saved' },
];
// Setups seen at real weddings and showcases in this ballroom (from the couple's own Instagram research, Dec 2026).
// [when, who to credit (Instagram handle or ''), what it was, the style in a few words, tags]
const HYATT_SEEN = [
  ['Dec 2026', 'dantella_flowers', 'The ballroom as it looks now', 'Pink floral-relief backdrop and LED screen behind a raised stage, white serpentine and round mirror-top tables, white sculpted chairs, potted baby\u2019s breath, white roses and green anthurium, truss lighting.', 'stage tables flowers'],
  ['Apr 2026', 'ataevents', 'Navy velvet drapes and a white lit arch', 'Grand stage with an illuminated white arch and crystal chandelier, navy velvet drapes, long tables, navy + lavender + blush flowers, candles, white chairs. The hotel\u2019s summer showcase.', 'draping blue stage tables'],
  ['May 2026', 'levents_management', 'Blue sky stage', 'Cloud-and-columns stage with a white staircase, blue hydrangea and white rose runners. One clip of it is marked \u201cAI content\u201d by Instagram, so ask for real photos.', 'blue stage flowers'],
  ['May 2026', 'memoriesjoevents', 'All white', 'Arched backdrop, walls of white blooms, long white tables. Minimal and romantic.', 'white stage tables'],
  ['May 2026', '', 'Burgundy velvet curtains', 'Burgundy velvet curtains, black chairs, pink and purple flowers, candles. A moody evening look.', 'draping red'],
  ['Apr 2026', '', 'Real wedding, first dance', 'Purple uplighting, white chairs with heart-shaped backs, orange, red and pink flowers. Shows the room lit at night with a full crowd.', 'lighting chairs'],
  ['Jun 2026', '', 'Enchanted garden', 'Indoor tree centerpieces, clusters of tall glass candle cylinders, greenery.', 'centerpieces'],
  ['Jul 2026', 'sensationevents', 'Neon arch and a live band', 'Green neon arch stage, moving-head lights on the ceiling truss, olive velvet chairs, dark tables. A modern party style.', 'stage lighting chairs'],
  ['Jul 2026', '', 'Gold and cream', 'Gold show plates, white and cream flowers, hanging greenery, warm candlelight.', 'plates flowers'],
  ['Aug 2026', '', 'Long tables and lit panels', 'Long tables, olive chairs, illuminated side panels along the walls.', 'tables lighting'],
  ['Aug 2025', 'theeventfactory.jo', 'Outdoor summer wedding', 'White long tables around a dance floor on the terrace, palm trees, a flower-lined pergola walk.', 'tables terrace'],
  ['Aug 2025', 'ameen_hamdan', 'Fairy-light curtain', 'A curtain of fairy lights as the backdrop at a real summer wedding.', 'draping lighting'],
];
const LICENSES = { by: 'CC BY', 'by-sa': 'CC BY-SA', 'by-nc': 'CC BY-NC', 'by-nc-sa': 'CC BY-NC-SA', cc0: 'CC0', pdm: 'Public domain' };
const IDEA_NAMES = { tables: 'Table idea', chairs: 'Chair idea', plates: 'Show plate idea', glasses: 'Glassware idea', centerpieces: 'Centerpiece idea', flowers: 'Flower idea', stage: 'Stage & kosha idea', draping: 'Draping idea' };
const DRAPE_COLORS = [['blue', 'Blue'], ['white', 'White & ivory'], ['gold', 'Gold & warm'], ['pink', 'Pink & blush'], ['purple', 'Purple'], ['red', 'Red'], ['green', 'Green'], ['mixed', 'Other colours']];
const SOURCES = { wordpress: 'WordPress Photos', museumsvictoria: 'Museums Victoria', rawpixel: 'rawpixel' };
const licName = (d) => `${LICENSES[d.lic] || d.lic || ''}${d.lv && d.lic !== 'cc0' && d.lic !== 'pdm' ? ' ' + d.lv : ''}`;
const LS_FAVS = 'ballroom:favs', LS_TAB = 'ballroom:gallery-tab';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const catName = (id) => (CATEGORIES.find((c) => c.id === id) || { name: id }).name;

export function createGallery({ el, photoUrl, context, act, onFav, onClose, offline }) {
  let favs = new Set();
  try { favs = new Set(JSON.parse(store.get(LS_FAVS) || '[]')); } catch { /* start empty */ }
  let tab = TABS.some((t) => t.id === store.get(LS_TAB)) ? store.get(LS_TAB) : 'tables';
  let filter = 'all', from = 'all', query = '', ideas = null, ideasState = 'idle', list = [], viewing = -1, built = false;

  // ---- entries
  const itemEntry = (it) => ({ key: it.id, kind: 'item', item: it, group: it.cat, title: it.name, sub: sourceText(it), thumb: photoUrl(it), full: photoUrl(it), hay: `${it.name} ${it.id} ${sourceText(it)} ${catName(it.cat)} ${Object.values(it.opts).join(' ')}`.toLowerCase() });
  const LOOKS = [];
  for (const [style, label] of LOOK_STYLES) for (const flower of Object.keys(FLOWER_SETS)) {
    const url = photoUrl({ photo: `look-${style}-${flower}.jpg` });
    LOOKS.push({ key: `l:${style}-${flower}`, kind: 'look', style, flower, group: 'looks', title: `${label} · ${flower}`, sub: 'Made in the 3D designer', thumb: url, full: url, hay: `${label} ${flower} centerpiece flowers`.toLowerCase() });
  }
  const ideaEntry = (d) => ({ key: 'i:' + d.id, kind: 'idea', idea: d, group: 'ideas', cat: d.cat, title: IDEA_NAMES[d.cat] || 'Idea', sub: d.by ? `Photo: ${d.by}` : 'From the web', thumb: `gallery/ideas/t/${d.id}.jpg`, full: `gallery/ideas/${d.id}.jpg`, hay: `${d.title || ''} ${d.cat} ${d.color || ''} ${IDEA_NAMES[d.cat] || ''} idea ${d.by || ''}`.toLowerCase() });
  const ITEM_ENTRIES = new Map(ITEMS.map((it) => [it.id, itemEntry(it)]));
  const byKey = (k) => ITEM_ENTRIES.get(k) || LOOKS.find((l) => l.key === k) || (ideas || []).map(ideaEntry).find((e) => e.key === k);

  async function loadIdeas() {
    if (ideasState !== 'idle') return;
    if (offline) { ideasState = 'none'; ideas = []; return; }
    ideasState = 'loading';
    try { const r = await fetch('gallery/ideas.json', { cache: 'no-cache' }); ideas = r.ok ? (await r.json()).ideas || [] : []; }
    catch { ideas = []; }
    ideasState = ideas.length ? 'ready' : 'none';
    if (built && !el.hidden) render();
  }

  // ---- what a tab shows
  function sections(t) {
    const out = [];
    if (t.id === 'saved') {
      const all = [...favs].map(byKey).filter(Boolean);
      for (const [g, name] of [['item', 'From the catalogs'], ['look', 'Centerpiece looks'], ['idea', 'Ideas from the web']]) out.push({ id: g, name, list: all.filter((e) => e.kind === g) });
      return out;
    }
    for (const c of t.cats || []) out.push({ id: c, name: catName(c), list: ITEMS.filter((it) => it.cat === c).map((it) => ITEM_ENTRIES.get(it.id)) });
    if (t.looks) for (const [style, label] of LOOK_STYLES) out.push({ id: 'look-' + style, name: `${label} — try it in 3D`, chip: label, list: LOOKS.filter((l) => l.style === style) });
    if (t.ideas && t.byColor) { // one section per colour, blue first
      const all = (ideas || []).filter((d) => d.cat === t.ideas);
      for (const [c, label] of DRAPE_COLORS) out.push({ id: 'c-' + c, name: `${label} draping`, chip: label, list: all.filter((d) => (d.color || 'mixed') === c).map(ideaEntry), ideas: c === 'blue' });
    } else if (t.ideas) out.push({ id: 'ideas', name: 'Ideas from the web', list: (ideas || []).filter((d) => d.cat === t.ideas).map(ideaEntry), ideas: true });
    return out;
  }

  // ---- drawing
  function build() {
    built = true;
    el.innerHTML = `<div class="g-head"><button class="g-back" data-g="close" aria-label="Back to the designer">‹</button><div class="g-title"><b>Gallery</b><span id="gSub"></span></div><input type="search" id="gSearch" placeholder="Search…" aria-label="Search the gallery" enterkeyhint="search"></div>
      <nav class="g-tabs" id="gTabs"></nav><div class="g-filters" id="gFilters"></div>
      <div class="g-body" id="gBody"></div><div class="g-view" id="gView" hidden></div>`;
    el.addEventListener('click', onClick);
    el.querySelector('#gSearch').addEventListener('input', (e) => { query = e.target.value; render(true); });
    let sx = null;
    const view = el.querySelector('#gView');
    view.addEventListener('pointerdown', (e) => { sx = e.target.closest('.g-pic') ? [e.clientX, e.clientY] : null; });
    view.addEventListener('pointerup', (e) => { if (!sx) return; const dx = e.clientX - sx[0], dy = e.clientY - sx[1]; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(viewing + (dx < 0 ? 1 : -1)); });
  }
  const tile = (e) => `<div class="g-tile ${e.kind}" role="button" tabindex="0" data-key="${esc(e.key)}">${e.thumb ? `<img loading="lazy" decoding="async" src="${esc(e.thumb)}" alt="${esc(e.title)}">` : '<span class="g-ph">❀</span>'}<button class="g-heart ${favs.has(e.key) ? 'on' : ''}" data-fav="${esc(e.key)}" aria-label="Save">♥</button><span class="g-cap">${e.kind === 'idea' ? '' : `<b>${esc(e.title)}</b>`}<small>${esc(e.sub)}</small></span></div>`;
  function render(keepScroll = false) {
    const t = TABS.find((x) => x.id === tab), words = query.trim().toLowerCase().split(/\s+/).filter(Boolean), ctx = context();
    let secs = sections(t); const mixed = SUPPLIERS.filter((x) => secs.some((q) => q.list.some((e) => e.kind === 'item' && (e.item.supplier || 'venue') === x.id)));
    if (!mixed.some((x) => x.id === from)) from = 'all';
    if (from !== 'all') for (const q of secs) q.list = q.list.filter((e) => e.kind !== 'item' || (e.item.supplier || 'venue') === from);
    if (words.length) {
      // a search looks through the whole gallery, not just this tab
      const all = [...ITEM_ENTRIES.values(), ...LOOKS, ...(ideas || []).map(ideaEntry)].filter((e) => words.every((w) => e.hay.includes(w)));
      secs = [{ id: 'found', name: `${all.length} found`, list: all }];
    }
    const chips = secs.filter((s) => s.list.length || s.ideas);
    if (!words.length && !chips.some((s) => s.id === filter)) filter = 'all';
    const shown = words.length || filter === 'all' ? secs : secs.filter((s) => s.id === filter);
    el.querySelector('#gTabs').innerHTML = TABS.map((x) => `<button class="${x.id === tab && !words.length ? 'on' : ''}" data-tab="${x.id}">${esc(x.name)}${x.id === 'saved' && favs.size ? ` <small>${favs.size}</small>` : ''}</button>`).join('');
    const froms = words.length || mixed.length < 2 ? '' : `<span class="g-from">${[{ id: 'all', name: 'All suppliers' }, ...mixed].map((x) => `<button class="chip ${x.id === from ? 'on' : ''}" data-from="${x.id}">${esc(x.name)}</button>`).join('')}</span>`;
    el.querySelector('#gFilters').innerHTML = froms + (words.length || chips.length < 2 ? '' : `<button class="chip ${filter === 'all' ? 'on' : ''}" data-filter="all">All</button>` + chips.map((s) => `<button class="chip ${filter === s.id ? 'on' : ''}" data-filter="${s.id}">${esc(s.chip || s.name)} <small>${s.list.length}</small></button>`).join(''));
    list = shown.flatMap((s) => s.list);
    let h = '';
    if (t.palettes && !words.length && filter === 'all') {
      h += `<h3>Flower colours in the designer</h3><p class="g-note">${ctx.tables ? `Tap a colour to use it on ${ctx.selected ? `the ${ctx.selected} selected table${ctx.selected > 1 ? 's' : ''}` : 'every table and flower piece'}.` : 'Add tables first, then tap a colour to use it everywhere.'}</p><div class="g-pal">${Object.entries(FLOWER_SETS).map(([k, c]) => `<button data-flower="${k}"><i style="background:linear-gradient(135deg, ${c[0]} 0 40%, ${c[1]} 40% 62%, ${c[2]} 62% 80%, #6f8a55 80%)"></i>${cap(k)}</button>`).join('')}</div>`;
    }
    if (t.notes && !words.length) {
      h += `<h3>Setups seen in this ballroom</h3><p class="g-note">From your own study of the hotel\u2019s Instagram and its decorators (December 2026). No photos are copied here; open the decorator\u2019s page to see them. The room has a blue carpet with a white wave pattern, so blue in the palette works with it.</p><div class="g-seen">${HYATT_SEEN.map(([when, who, title, text]) => `<div class="g-card"><small>${esc(when)}</small><b>${esc(title)}</b><p>${esc(text)}</p>${who ? `<a href="https://www.instagram.com/${esc(who)}/" target="_blank" rel="noopener">@${esc(who)}</a>` : '<span class="muted">Hotel showcase</span>'}</div>`).join('')}</div>`;
    }
    if (t.byColor && !words.length && filter === 'all') {
      const d = HYATT_SEEN.filter((x) => x[4].includes('draping'));
      h += `<p class="g-note"><b>Seen at Grand Hyatt Amman:</b> ${d.map(([when, who, title]) => `${esc(title.toLowerCase())}${who ? ` (@${esc(who)}, ${esc(when)})` : ` (${esc(when)})`}`).join(' \u00b7 ')}.</p>`;
    }
    for (const s of shown) {
      if (!s.list.length && !s.ideas) continue;
      h += `<h3>${esc(s.name)}${s.id === 'found' ? '' : ` <small>${s.list.length || ''}</small>`}</h3>`;
      if (s.ideas && !s.list.length) h += `<p class="g-note">${ideasState === 'loading' ? 'Loading ideas…' : offline ? 'Ideas from the web are in the online designer at yazanandjude.cloud.' : 'No ideas here yet.'}</p>`;
      else if (s.ideas) h += `<p class="g-note">Real weddings and table settings shared by their photographers under Creative Commons licences — tap a photo for its credit. Save the ones you like to show your decorator.</p>`;
      h += `<div class="g-grid">${s.list.map(tile).join('')}</div>`;
    }
    if (!list.length && !((t.palettes || t.notes) && !words.length)) h += `<p class="g-empty">${t.id === 'saved' && !words.length ? 'Nothing saved yet. Tap the ♥ on any photo to keep it here — your shortlist to show the hotel, your decorator and each other.' : 'Nothing matches — try another word.'}</p>`;
    const body = el.querySelector('#gBody'), top = body.scrollTop;
    body.innerHTML = h;
    body.scrollTop = keepScroll ? top : 0;
    el.querySelector('#gSub').textContent = words.length ? '' : t.id === 'saved' ? `${favs.size} saved` : t.notes ? `${HYATT_SEEN.length} setups` : `${list.length} photos`;
  }

  // ---- one photo, large
  function actionsFor(e) {
    const ctx = context(), n = ctx.selected || ctx.tables, who = ctx.selected ? `the ${ctx.selected} selected table${ctx.selected > 1 ? 's' : ''}` : `all ${ctx.tables} tables`;
    const out = [];
    if (e.kind === 'look') { if (n) out.push(['look', `Use on ${who}`]); }
    else if (e.kind === 'item') {
      const c = e.item.cat;
      if (c === 'dining') { if (n) out.push(['tables', `Use for ${who}`]); out.push(['add', 'Add one to the room']); }
      else if (c === 'chairs') { if (n) out.push(['chairs', `Use at ${who}`]); out.push(['add', 'Add one to the room']); }
      else if (c === 'plates' || c === 'glass') { if (n) out.push(['dress', `Use on ${who}`]); }
      else out.push(['add', 'Add to the room']);
    }
    return out;
  }
  function show(i) {
    if (!list.length) return;
    viewing = (i + list.length) % list.length;
    const e = list[viewing], view = el.querySelector('#gView'), d = e.idea;
    const acts = actionsFor(e);
    let meta = esc(e.sub);
    if (e.kind === 'item' && isRental(e.item)) meta = `${esc(sourceText(e.item))} · ref ${esc(e.item.id)}`;
    if (d) meta = `${d.title ? `“${esc(d.title)}” · ` : ''}photo${d.by ? ` by ${d.byUrl ? `<a href="${esc(d.byUrl)}" target="_blank" rel="noopener">${esc(d.by)}</a>` : esc(d.by)}` : ''} · ${d.licUrl ? `<a href="${esc(d.licUrl)}" target="_blank" rel="noopener">${esc(licName(d))}</a>` : esc(licName(d))}${d.src ? ` · <a href="${esc(d.src)}" target="_blank" rel="noopener">${esc(SOURCES[d.from] || d.from || 'source')} ↗</a>` : ''}`;
    view.innerHTML = `<div class="g-pic"><img src="${esc(e.full)}" alt="${esc(e.title)}">${list.length > 1 ? '<button class="g-nav prev" data-g="prev" aria-label="Previous">‹</button><button class="g-nav next" data-g="next" aria-label="Next">›</button>' : ''}<button class="g-x" data-g="back" aria-label="Close">×</button><span class="g-pos">${viewing + 1} / ${list.length}</span></div>
      <div class="g-info"><h2>${esc(e.title)}</h2><p class="g-meta">${meta}</p>
      ${e.kind !== 'idea' && !acts.length ? '<p class="g-note">Add dining tables in the designer to try this on them.</p>' : ''}
      <div class="g-acts">${acts.map(([a, label], k) => `<button class="b ${k ? '' : 'gold'}" data-do="${a}">${esc(label)}</button>`).join('')}<button class="b g-save ${favs.has(e.key) ? 'on' : ''}" data-fav="${esc(e.key)}">${favs.has(e.key) ? '♥ Saved' : '♡ Save'}</button></div></div>`;
    view.hidden = false;
  }
  function hideView() { el.querySelector('#gView').hidden = true; viewing = -1; }

  function toggleFav(key) {
    const on = !favs.has(key);
    if (on) favs.add(key); else favs.delete(key);
    store.set(LS_FAVS, JSON.stringify([...favs]));
    if (onFav) onFav(key, on);
    el.querySelectorAll(`[data-fav="${CSS.escape(key)}"]`).forEach((b) => { b.classList.toggle('on', on); if (b.classList.contains('g-save')) b.textContent = on ? '♥ Saved' : '♡ Save'; });
    const tb = el.querySelector('#gTabs [data-tab="saved"]'); if (tb) tb.innerHTML = `♥ Saved${favs.size ? ` <small>${favs.size}</small>` : ''}`;
    if (tab === 'saved' && viewing < 0) render(true);
  }
  function onClick(ev) {
    const t = ev.target;
    const fav = t.closest('[data-fav]'); if (fav) { ev.stopPropagation(); return toggleFav(fav.dataset.fav); }
    const g = t.closest('[data-g]');
    if (g) { const a = g.dataset.g; if (a === 'close') close(); else if (a === 'back') { hideView(); if (tab === 'saved') render(true); } else show(viewing + (a === 'next' ? 1 : -1)); return; }
    const doIt = t.closest('[data-do]'); if (doIt) { const e = list[viewing]; close(); return act(doIt.dataset.do, e); }
    const fl = t.closest('[data-flower]'); if (fl) { if (!context().tables) return; close(); return act('flower', { flower: fl.dataset.flower }); }
    const tb = t.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; store.set(LS_TAB, tab); filter = 'all'; query = ''; el.querySelector('#gSearch').value = ''; render(); tb.scrollIntoView?.({ inline: 'center', block: 'nearest' }); return; }
    const fr = t.closest('[data-from]'); if (fr) { from = fr.dataset.from; return render(); }
    const f = t.closest('[data-filter]'); if (f) { filter = f.dataset.filter; return render(); }
    const tl = t.closest('.g-tile'); if (tl) { const i = list.findIndex((e) => e.key === tl.dataset.key); if (i >= 0) show(i); }
  }
  function open(which) {
    if (!built) build();
    if (which && TABS.some((t) => t.id === which)) tab = which;
    el.hidden = false; hideView(); filter = 'all'; query = ''; el.querySelector('#gSearch').value = '';
    render(); loadIdeas();
    document.body.classList.add('g-open');
  }
  function close(silent) { if (el.hidden) return; hideView(); el.hidden = true; document.body.classList.remove('g-open'); if (!silent && onClose) onClose(); }
  return {
    open, close,
    isOpen: () => !el.hidden,
    // keyboard: Esc steps back, arrows page through photos; Enter opens a focused tile
    key(e) {
      if (e.key === 'Escape') { if (viewing >= 0) hideView(); else close(); return true; }
      if (viewing >= 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { show(viewing + (e.key === 'ArrowRight' ? 1 : -1)); return true; }
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('g-tile')) { e.target.click(); e.preventDefault(); return true; }
      return false;
    },
    // favourites saved on the planner server join the ones on this device
    mergeFavs(serverList) {
      const srv = new Set(serverList || []);
      for (const k of favs) if (!srv.has(k) && onFav) onFav(k, true);
      for (const k of srv) favs.add(k);
      store.set(LS_FAVS, JSON.stringify([...favs]));
      if (built && !el.hidden && viewing < 0) render(true);
    },
  };
}
