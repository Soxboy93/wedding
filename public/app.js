'use strict';
(() => {
const $app = document.getElementById('app');
let S = null, me = null, names = {}, tab = localStorage.getItem('tab') || 'overview';
let pendingRender = false, lastSaved = 0, aiReady = true, fullOpen = false;
const openCats = new Set(JSON.parse(localStorage.getItem('openCats') || '[]'));
const openMore = new Set();
const pending = new Map(); // path key -> {path, value, timer}

// ---------- utils ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (n == null || isNaN(n) ? '—' : Math.round(n).toLocaleString('en-US'));
const jod = (n) => (n == null || isNaN(n) ? '—' : fmt(n) + ' JOD');
const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
const rid = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-4);
const P = (...segs) => esc(JSON.stringify(segs));
function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms);
}
function ago(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
async function api(method, url, body, headers = {}) {
  const isRaw = body instanceof Blob;
  const res = await fetch('api/' + url, {
    method, credentials: 'same-origin',
    headers: { 'X-Requested-With': 'wedding', ...(body && !isRaw ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? (isRaw ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && me) { me = null; renderLogin(); throw new Error('Signed out'); }
  if (!res.ok) { const e = new Error(data.error || 'Something went wrong'); e.data = data; throw e; }
  return data;
}

// ---------- state ----------
function locate(path) {
  let parent = null, key = null, cur = S;
  for (const seg of path) {
    parent = cur;
    key = seg[0] === '#' ? cur.findIndex((x) => x.id === seg.slice(1)) : seg;
    cur = parent?.[key];
  }
  return { parent, key, value: cur };
}
function setLocal(path, value) { const r = locate(path); if (r.parent && r.key !== -1) r.parent[r.key] = value; }
function adopt(data) {
  if (!data.state) return;
  S = data.state; if (!S.invitation) S.invitation = {}; if (!S.guests) S.guests = []; names = data.users || names; aiReady = data.aiReady !== false;
  for (const p of pending.values()) setLocal(p.path, p.value);
}
const retryOps = [];
async function send(ops, { render: doRender = true } = {}) {
  let failed = false;
  try { adopt(await api('POST', 'ops', { ops })); lastSaved = Date.now(); }
  catch (e) {
    if (e.data) { adopt(e.data); toast(e.message); }
    else if (me) { failed = true; retryOps.push(...ops); clearTimeout(send.t); send.t = setTimeout(() => send(retryOps.splice(0), { render: false }), 4000); }
  }
  if (doRender) render(); else updateSums();
  const el = document.querySelector('.saved');
  if (el) el.textContent = failed ? '⚠ Not saved yet, retrying…' : pending.size ? 'Saving…' : '✓ Saved';
}
// Push out anything still waiting when the page is closed, hidden or reloaded.
function flushNow() {
  const ops = [...retryOps.splice(0)];
  for (const p of pending.values()) { clearTimeout(p.timer); ops.push({ path: p.path, value: p.value }); }
  pending.clear();
  if (!ops.length || !me) return;
  fetch('api/ops', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'X-Requested-With': 'wedding', 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) }).catch(() => {});
}
window.addEventListener('pagehide', flushNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushNow(); });
window.addEventListener('beforeunload', (e) => { if (retryOps.length) { e.preventDefault(); e.returnValue = ''; } });
function queue(path, value, now) {
  const k = JSON.stringify(path);
  const prev = pending.get(k);
  if (prev) clearTimeout(prev.timer);
  const fire = () => { pending.delete(k); send([{ path, value }], { render: false }); };
  pending.set(k, { path, value, timer: setTimeout(fire, now ? 0 : 700) });
}
async function poll() {
  if (!me || document.hidden) return;
  try {
    const data = await api('GET', 'state?v=' + (S ? S.version : ''));
    if (data.state) {
      adopt(data);
      const a = document.activeElement;
      if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && $app.contains(a)) pendingRender = true;
      else render();
    }
  } catch {}
}
function schedulePoll() {
  clearTimeout(schedulePoll.t);
  schedulePoll.t = setTimeout(async () => { await poll(); schedulePoll(); }, S?.analysis?.status === 'running' ? 2500 : 7000);
}

// ---------- maths ----------
function menuTotal(h, m, guests = num(S.settings.guests)) {
  const price = num(m.pricePerGuest);
  if (!price || !guests) return null;
  const billable = Math.max(guests, num(h.minGuests) || 0);
  let t = price * billable;
  if (h.taxIncluded === false) { t *= 1 + (num(h.serviceCharge) || 0) / 100; t *= 1 + (num(h.salesTax) || 0) / 100; }
  return Math.round(t + (num(h.hallFee) || 0));
}
function findMenu(menuId) {
  for (const h of S.hotels) for (const m of h.menus) if (m.id === menuId) return { h, m };
  return null;
}
function chosen() { return S.selectedMenu ? findMenu(S.selectedMenu) : null; }
function totals() {
  const cats = S.categories.map((c) => ({
    id: c.id, name: c.name, icon: c.icon,
    cost: c.items.reduce((a, i) => a + (num(i.cost) || 0), 0),
    paid: c.items.reduce((a, i) => a + (num(i.paid) || 0), 0),
    filled: c.items.filter((i) => num(i.cost) != null).length, count: c.items.length,
  }));
  const ch = chosen();
  const hotel = ch ? menuTotal(ch.h, ch.m) : null;
  const items = cats.reduce((a, c) => a + c.cost, 0);
  const paid = cats.reduce((a, c) => a + c.paid, 0) + (num(S.settings.hotelPaid) || 0);
  const grand = items + (hotel || 0);
  return { cats, hotel, items, paid, grand, budget: num(S.settings.budget), guests: num(S.settings.guests) };
}
function setText(sel, txt) { document.querySelectorAll(sel).forEach((e) => { e.textContent = txt; }); }
function updateSums() {
  if (!S) return;
  drawInvite();
  const gs = guestStats();
  for (const k in gs) setText(`[data-sum="g:${k}"]`, fmt(gs[k]));
  const t = totals();
  setText('[data-sum=grand]', fmt(t.grand));
  setText('[data-sum=paid]', fmt(t.paid));
  setText('[data-sum=left]', fmt(t.grand - t.paid));
  setText('[data-sum=hotel]', jod(t.hotel));
  setText('[data-sum=perguest]', t.guests ? fmt(t.grand / t.guests) : '—');
  for (const c of t.cats) {
    setText(`[data-sum="cat:${c.id}"]`, jod(c.cost));
    setText(`[data-sum="catsub:${c.id}"]`, `${c.filled} of ${c.count} priced`);
  }
  for (const h of S.hotels) for (const m of h.menus) setText(`[data-sum="menu:${m.id}"]`, jod(menuTotal(h, m)));
  const b = document.querySelector('[data-sum=budgetbar]');
  if (b) { const pct = t.budget ? Math.min(100, (t.grand / t.budget) * 100) : 0; b.style.width = pct + '%'; b.classList.toggle('over', !!t.budget && t.grand > t.budget); }
  setText('[data-sum=budgetnote]', budgetNote(t));
}
function budgetNote(t) {
  if (!t.budget) return 'Set a budget to track against it';
  const d = t.budget - t.grand;
  return d >= 0 ? `${fmt(d)} JOD under your ${fmt(t.budget)} budget` : `${fmt(-d)} JOD over your ${fmt(t.budget)} budget`;
}

// ---------- login ----------
const RINGS = '<svg class="rings" viewBox="0 0 64 44" fill="none" stroke="#b08a4f" stroke-width="3"><circle cx="24" cy="22" r="15"/><circle cx="40" cy="22" r="15"/></svg>';
function renderLogin(err = '') {
  let who = localStorage.getItem('who') || 'yazan';
  $app.innerHTML = `<div class="login"><form class="login-card" autocomplete="on">
    ${RINGS}<h1>Yazan <i>&amp;</i> Jude</h1><p class="sub">Our wedding, planned together</p>
    <div class="who" role="group" aria-label="Who is signing in?">
      <button type="button" data-who="yazan">Yazan</button><button type="button" data-who="jude">Jude</button></div>
    <input type="text" name="username" autocomplete="username" hidden>
    <input type="password" name="password" placeholder="Password" autocomplete="current-password" required aria-label="Password">
    <p class="err">${esc(err)}</p>
    <button class="btn block">Sign in</button></form></div>`;
  const form = $app.querySelector('form');
  const paint = () => { form.querySelectorAll('[data-who]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.who === who)); form.username.value = who; };
  paint();
  form.addEventListener('click', (e) => { const b = e.target.closest('[data-who]'); if (b) { who = b.dataset.who; paint(); form.password.focus(); } });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    form.querySelector('.btn').disabled = true;
    try {
      await api('POST', 'login', { user: who, password: form.password.value });
      localStorage.setItem('who', who);
      await boot();
    } catch (ex) { renderLogin(ex.message); }
  });
}

// ---------- shell ----------
const TABS = [['overview', 'Overview'], ['expenses', 'Expenses'], ['hotels', 'Hotels & Menus'], ['study', 'Menu Study'], ['guests', 'Guests'], ['invitation', 'Invitation']];
const NAV = {
  overview: ['Home', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>'],
  expenses: ['Costs', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/></svg>'],
  hotels: ['Hotels', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5a1 1 0 011-1h9a1 1 0 011 1v16M15 10h4a1 1 0 011 1v10M2 21h20M8 8h3M8 12h3M8 16h3"/></svg>'],
  study: ['Study', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/></svg>'],
  guests: ['Guests', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.6a3.5 3.5 0 010 6.8M18 14.5a6 6 0 013.5 5.5"/></svg>'],
  invitation: ['Card', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>'],
};
function countdown() {
  if (!S.settings.date) return '';
  const d = Math.ceil((new Date(S.settings.date + 'T00:00:00') - new Date().setHours(0, 0, 0, 0)) / 864e5);
  const nice = new Date(S.settings.date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return d > 0 ? `${nice} · ${d} days to go` : d === 0 ? 'Today is the day' : nice;
}
function render() {
  if (!me || !S) return;
  pendingRender = false;
  const y = window.scrollY;
  $app.innerHTML = `<header class="top"><div class="top-in">
    <div class="brand"><h1>Yazan <i>&amp;</i> Jude</h1><span class="cd">${esc(countdown())}</span><span class="saved"></span>
      <button class="userchip" data-act="account" aria-label="Account"><span class="avatar">${esc(me.name[0])}</span>${esc(me.name)}</button></div>
    <nav class="tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-tab="${k}">${l}</button>`).join('')}</nav>
  </div></header><nav class="bnav" aria-label="Sections">${TABS.map(([k]) => `<button data-tab="${k}" aria-current="${tab === k}">${NAV[k][1]}<span>${NAV[k][0]}</span></button>`).join('')}</nav><main>${({ overview: vOverview, expenses: vExpenses, hotels: vHotels, study: vStudy, guests: vGuests, invitation: vInvitation }[tab] || vOverview)()}</main>`;
  updateSums();
  window.scrollTo(0, y);
}

// ---------- overview ----------
const PALETTE = ['#1f3a34', '#b08a4f', '#7f9f8f', '#d9b77c', '#c98f7f', '#4f7468', '#e3cfa6', '#93594c', '#a9c0b5', '#6f5425', '#d8b4a8'];
function donut(parts, total) {
  if (!total) return '<svg class="donut" viewBox="0 0 42 42"><circle cx="21" cy="21" r="15.9" fill="none" stroke="#ece5d6" stroke-width="5"/></svg>';
  let off = 25, out = '';
  parts.forEach((p) => { const pct = (p.value / total) * 100; out += `<circle cx="21" cy="21" r="15.9" fill="none" stroke="${p.color}" stroke-width="5" stroke-dasharray="${pct} ${100 - pct}" stroke-dashoffset="${off}"><title>${esc(p.name)}: ${fmt(p.value)} JOD</title></circle>`; off -= pct; });
  return `<svg class="donut" viewBox="0 0 42 42" role="img" aria-label="Spending by category">${out}<text x="21" y="20.5" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="5.6" font-weight="600" fill="#1d2b27">${fmt(total)}</text><text x="21" y="25" text-anchor="middle" font-size="2.6" fill="#6d7a74">JOD total</text></svg>`;
}
function vOverview() {
  const t = totals(), ch = chosen();
  const parts = [...(t.hotel ? [{ name: 'Hotel dinner', value: t.hotel }] : []), ...t.cats.filter((c) => c.cost > 0).map((c) => ({ name: c.name, value: c.cost }))]
    .sort((a, b) => b.value - a.value).map((p, i) => ({ ...p, color: PALETTE[i % PALETTE.length] }));
  return `
  <div class="section-head"><h2>Welcome back, ${esc(me.name)}</h2></div>
  <div class="card grid g3" style="margin-bottom:16px">
    <label class="field"><span>Wedding date</span><input class="in" type="date" value="${esc(S.settings.date || '')}" data-path="${P('settings', 'date')}" data-type="text"></label>
    <label class="field"><span>Guests</span><div class="money plain"><input class="in" type="number" inputmode="numeric" min="0" value="${esc(S.settings.guests ?? '')}" data-path="${P('settings', 'guests')}" data-type="num"></div></label>
    <label class="field"><span>Total budget</span><div class="money"><input class="in" type="number" inputmode="decimal" min="0" placeholder="0" value="${esc(S.settings.budget ?? '')}" data-path="${P('settings', 'budget')}" data-type="num"></div></label>
  </div>
  <div class="grid g3">
    <div class="card stat"><div class="k">Planned so far</div><div class="v"><span data-sum="grand"></span><small>JOD</small></div>
      <div class="bar"><i data-sum="budgetbar"></i></div><div class="s" data-sum="budgetnote"></div></div>
    <div class="card stat"><div class="k">Paid</div><div class="v"><span data-sum="paid"></span><small>JOD</small></div>
      <div class="s"><span data-sum="left"></span> JOD still to pay</div></div>
    <div class="card stat"><div class="k">Cost per guest, all in</div><div class="v"><span data-sum="perguest"></span><small>JOD</small></div>
      <div class="s">Everything divided by your guest count</div></div>
  </div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3 style="margin-bottom:14px">Where the money goes</h3>
      ${parts.length ? `<div class="donut-wrap">${donut(parts, t.grand)}<div class="legend">${parts.map((p) => `<div><i style="background:${p.color}"></i>${esc(p.name)}<b>${fmt(p.value)}</b></div>`).join('')}</div></div>`
        : '<p class="muted">Nothing priced yet. Open <b>Expenses</b> and type a cost into any box, or add your hotels in <b>Hotels &amp; Menus</b>.</p>'}
    </div>
    <div class="grid" style="align-content:start">
      <div class="card"><div class="hotel-line"><div class="emo">🏨</div><div style="flex:1;min-width:160px">
        <div class="stat"><div class="k">Hotel &amp; menu</div></div>
        ${ch ? `<h3>${esc(ch.h.name || 'Hotel')}</h3><div class="muted small">${esc(ch.m.name || 'Menu')} · ${fmt(num(ch.m.pricePerGuest))} JOD per guest · <b data-sum="hotel"></b></div>`
          : '<h3>Not chosen yet</h3><div class="muted small">Upload the hotel menus and let the study recommend one.</div>'}
        </div><button class="btn ghost sm" data-tab="${ch ? 'study' : 'hotels'}">${ch ? 'See study' : 'Add hotels'}</button></div></div>
      <div class="card"><h3 style="margin-bottom:12px">Recent changes</h3>
        ${(S.activity || []).length ? `<div class="feed">${S.activity.slice(0, 7).map((a) => `<div><span class="pill ${a.user === 'jude' ? 'blush' : 'green'}">${esc(names[a.user] || a.user)}</span><span>${esc(a.text)}</span><time>${ago(a.at)}</time></div>`).join('')}</div>`
          : '<p class="muted small">Changes either of you make will show up here.</p>'}
        ${S.updatedBy ? `<p class="muted small" style="margin-top:12px">Last edit by ${esc(names[S.updatedBy] || S.updatedBy)}, ${ago(S.updatedAt)}.</p>` : ''}
      </div>
    </div>
  </div>
  <div class="card" style="margin-top:16px"><h3 style="margin-bottom:8px">How weddings in Jordan usually go</h3>
    <p class="small">The checklist in <b>Expenses</b> follows the usual order: the <span class="ar">جاهة</span> (jaha) and engagement, katb el-kitab, the henna night and the groom's evening, then the wedding day itself, which for most couples in Amman is a hotel dinner priced per guest, opened by a <span class="ar">زفّة</span> (zaffeh) and built around the kosha, flowers, lights, a DJ and photography. Mahr and gold are agreed between the families and sit in their own section.</p>
    <p class="small muted" style="margin-top:8px">For reference, published Amman hotel packages we found ranged from about 30 JOD per guest (Amman Rotana, Marriott listing) to 39–65 JOD (Four Seasons tiers), some with weekend minimums of 250–500 guests. Listings can be out of date, and many hotels quote before service charge and sales tax, so always ask whether a price is net.</p>
  </div>`;
}

// ---------- expenses ----------
function moneyIn(path, value, cls = '', ph = '0', label = '') {
  return `<div class="money ${cls}"><input class="in" type="number" inputmode="decimal" min="0" step="any" placeholder="${ph}" value="${esc(value ?? '')}" data-path="${path}" data-type="num" aria-label="${esc(label)}"></div>`;
}
function vItem(c, it) {
  const base = ['categories', '#' + c.id, 'items', '#' + it.id];
  const open = openMore.has(it.id);
  const best = (it.quotes || []).filter((q) => num(q.price) != null).sort((a, b) => num(a.price) - num(b.price))[0];
  return `<div class="row">
    <div class="nm">${it.custom
      ? `<input class="in" value="${esc(it.name)}" placeholder="Item name" data-path="${P(...base, 'name')}" data-type="text" aria-label="Item name">`
      : `<b>${esc(it.name)}</b> <span class="ar">${esc(it.ar || '')}</span>${it.hint ? `<div class="hint">${esc(it.hint)}</div>` : ''}`}
      ${it.vendor && !open ? `<div class="hint">with ${esc(it.vendor)}</div>` : ''}</div>
    ${moneyIn(P(...base, 'cost'), it.cost, '', '0', it.name + ' cost')}
    <div class="paid">${moneyIn(P(...base, 'paid'), it.paid, '', '0', it.name + ' paid')}</div>
    <button class="icon-btn" data-act="more" data-id="${it.id}" aria-expanded="${open}" title="Vendor, notes and quotes">${open ? '▴' : '▾'}</button>
    <button class="icon-btn del" data-act="del" data-path="${P(...base)}" data-what="${esc(it.name || 'this item')}" title="Remove">✕</button>
    ${open ? `<div class="more">
      <div class="grid g3">
        <label class="field"><span>Vendor</span><input class="in" value="${esc(it.vendor || '')}" placeholder="Who is doing it" data-path="${P(...base, 'vendor')}" data-type="text"></label>
        <label class="field"><span>Paid so far</span>${moneyIn(P(...base, 'paid'), it.paid)}</label>
        <label class="field"><span>Notes</span><input class="in" value="${esc(it.notes || '')}" placeholder="Deposit date, what's included…" data-path="${P(...base, 'notes')}" data-type="text"></label>
      </div>
      <div><div class="field"><span>Compare quotes</span></div><div class="quotes" style="margin-top:6px">
        ${(it.quotes || []).map((q) => `<div class="quote ${best && best.id === q.id && it.quotes.length > 1 ? 'best' : ''}">
          <input class="in" value="${esc(q.vendor || '')}" placeholder="Vendor name" data-path="${P(...base, 'quotes', '#' + q.id, 'vendor')}" data-type="text" aria-label="Vendor">
          ${moneyIn(P(...base, 'quotes', '#' + q.id, 'price'), q.price, '', '0', 'Quote price')}
          <input class="in qnote" value="${esc(q.note || '')}" placeholder="What's included" data-path="${P(...base, 'quotes', '#' + q.id, 'note')}" data-type="text" aria-label="Quote note">
          <button class="btn ghost sm use" data-act="usequote" data-cat="${c.id}" data-item="${it.id}" data-quote="${q.id}">${best && best.id === q.id && it.quotes.length > 1 ? 'Use · lowest' : 'Use this'}</button>
          <button class="icon-btn" data-act="del" data-path="${P(...base, 'quotes', '#' + q.id)}" data-quiet="1" title="Remove quote">✕</button></div>`).join('')}
        <div><button class="btn ghost sm" data-act="addquote" data-path="${P(...base, 'quotes')}">+ Add a quote</button>
        <button class="btn ghost sm" data-act="del" data-path="${P(...base)}" data-what="${esc(it.name || 'this item')}" style="float:right">Remove item</button></div>
      </div></div></div>` : ''}
  </div>`;
}
function vExpenses() {
  const ch = chosen();
  return `
  <div class="section-head"><h2>Expenses</h2><div class="stat" style="text-align:right"><div class="k">Planned</div><div style="font:600 26px var(--serif)"><span data-sum="grand"></span> JOD</div></div></div>
  <div class="card" style="margin-bottom:14px"><div class="hotel-line"><div class="emo">🍽️</div>
    <div style="flex:1;min-width:180px"><h3>Hotel dinner</h3>
      <div class="muted small">${ch ? `${esc(ch.h.name || 'Hotel')} · ${esc(ch.m.name || 'Menu')} · ${fmt(num(ch.m.pricePerGuest))} JOD × ${fmt(Math.max(num(S.settings.guests) || 0, num(ch.h.minGuests) || 0))} guests${ch.h.taxIncluded === false ? ' + service & tax' : ''}` : 'Choose a menu in Hotels & Menus and its total lands here automatically.'}</div></div>
    <div style="width:132px"><div class="field"><span>Paid</span>${moneyIn(P('settings', 'hotelPaid'), S.settings.hotelPaid, '', '0', 'Hotel paid')}</div></div>
    <div style="font-weight:600;font-size:18px" class="num" data-sum="hotel"></div>
    <button class="btn ghost sm" data-tab="hotels">${ch ? 'Change' : 'Choose'}</button></div></div>
  <div class="grid">
  ${S.categories.map((c) => `<details class="card cat" data-cat="${c.id}" ${openCats.has(c.id) ? 'open' : ''}>
    <summary><div class="emo">${esc(c.icon || '✨')}</div><div class="ttl"><h3>${esc(c.name)}</h3><span class="ar">${esc(c.ar || '')}</span></div>
      <div class="sum"><span data-sum="cat:${c.id}"></span><small data-sum="catsub:${c.id}"></small></div><span class="chev">▸</span></summary>
    <div class="cat-body">${c.note ? `<div class="cat-note">${esc(c.note)}</div>` : ''}
      <div class="row row-head"><span>Item</span><span>Cost</span><span>Paid</span><span></span><span></span></div>
      ${c.items.map((it) => vItem(c, it)).join('')}
      <div class="addrow"><button class="btn ghost sm" data-act="additem" data-cat="${c.id}">+ Add an item</button>
      ${c.custom ? `<button class="btn ghost sm" data-act="del" data-path="${P('categories', '#' + c.id)}" data-what="the section ${esc(c.name)}" style="float:right">Remove section</button>` : ''}</div>
    </div></details>`).join('')}
  </div>
  <div style="margin-top:16px"><button class="btn ghost" data-act="addcat">+ Add a section</button></div>`;
}

// ---------- hotels ----------
function vMenu(h, m) {
  const base = ['hotels', '#' + h.id, 'menus', '#' + m.id];
  const isChosen = S.selectedMenu === m.id;
  const f = m.file;
  return `<div class="menu ${isChosen ? 'chosen' : ''}">
    <div class="menu-head"><input class="in" value="${esc(m.name || '')}" placeholder="Menu name, e.g. Gold" data-path="${P(...base, 'name')}" data-type="text" aria-label="Menu name">
      <button class="icon-btn" data-act="del" data-path="${P(...base)}" data-what="this menu" title="Remove menu">✕</button></div>
    <label class="field"><span>Price per guest</span>${moneyIn(P(...base, 'pricePerGuest'), m.pricePerGuest, '', 'from the menu')}</label>
    ${f ? `<div class="filechip">${f.type.startsWith('image/') ? `<img class="thumb" src="api/file/${f.id}" alt="">` : '<span class="thumb">PDF</span>'}
        <a href="api/file/${f.id}" target="_blank" rel="noopener">${esc(f.name)}</a>
        <label class="btn ghost sm" style="cursor:pointer">Replace<input type="file" accept="application/pdf,image/*" hidden data-upload data-hotel="${h.id}" data-menu="${m.id}"></label></div>
        <div class="small muted">${m.extracted ? `✓ Read by the study${m.extracted.counts ? ` · ${m.extracted.counts.main_dishes} mains, ${m.extracted.counts.cold_mezza + m.extracted.counts.hot_mezza} mezza` : ''}` : 'Will be read when you run the study'}</div>`
      : `<label class="drop" data-drop data-hotel="${h.id}" data-menu="${m.id}"><b>Upload the menu</b>PDF or photo · tap or drop here<input type="file" accept="application/pdf,image/*" data-upload data-hotel="${h.id}" data-menu="${m.id}"></label>`}
    <div class="tot"><span>Total for your guests</span><b data-sum="menu:${m.id}"></b></div>
    <button class="btn ${isChosen ? 'gold' : 'ghost'} sm" data-act="choose" data-menu="${m.id}">${isChosen ? '✓ Chosen for the budget' : 'Choose this menu'}</button>
  </div>`;
}
function vHotels() {
  const withFiles = S.hotels.flatMap((h) => h.menus).filter((m) => m.file || num(m.pricePerGuest)).length;
  return `
  <div class="section-head"><div style="flex:1"><h2>Hotels &amp; Menus</h2><p class="muted">Add each hotel, upload up to three menus for it, then run the study.</p></div>
    <label class="field" style="width:110px"><span>Guests</span><input class="in" type="number" inputmode="numeric" min="0" value="${esc(S.settings.guests ?? '')}" data-path="${P('settings', 'guests')}" data-type="num"></label>
    <button class="btn gold" data-act="analyze" ${withFiles && aiReady ? '' : 'disabled'}>✦ Run the menu study</button></div>
  ${keyCard()}<div class="grid">
  ${S.hotels.map((h) => { const base = ['hotels', '#' + h.id]; return `<div class="card hotel">
    <div class="hotel-top">
      <label class="field"><span>Hotel</span><input class="in name" value="${esc(h.name || '')}" placeholder="Hotel name" data-path="${P(...base, 'name')}" data-type="text"></label>
      <label class="field hall"><span>Hall / area</span><input class="in" value="${esc(h.hall || '')}" placeholder="Ballroom, 5th Circle…" data-path="${P(...base, 'hall')}" data-type="text"></label>
      <button class="icon-btn" data-act="del" data-path="${P(...base)}" data-what="${esc(h.name || 'this hotel')} and its menus" title="Remove hotel">✕</button>
    </div>
    <div class="hotel-terms">
      <label class="field"><span>Prices include tax &amp; service?</span><select class="in" data-path="${P(...base, 'taxIncluded')}" data-type="bool3">
        <option value="" ${h.taxIncluded == null ? 'selected' : ''}>Not sure yet</option><option value="true" ${h.taxIncluded === true ? 'selected' : ''}>Yes, net price</option><option value="false" ${h.taxIncluded === false ? 'selected' : ''}>No, added on top (++)</option></select></label>
      <label class="field"><span>Service charge</span>${moneyIn(P(...base, 'serviceCharge'), h.serviceCharge, 'pct', '—')}</label>
      <label class="field"><span>Sales tax</span>${moneyIn(P(...base, 'salesTax'), h.salesTax, 'pct', '—')}</label>
      <label class="field"><span>Hall or extra fee</span>${moneyIn(P(...base, 'hallFee'), h.hallFee)}</label>
      <label class="field"><span>Minimum guests</span><div class="money plain"><input class="in" type="number" inputmode="numeric" min="0" placeholder="—" value="${esc(h.minGuests ?? '')}" data-path="${P(...base, 'minGuests')}" data-type="num"></div></label>
      <label class="field" style="grid-column:1/-1"><span>Notes for the study</span><input class="in" value="${esc(h.notes || '')}" placeholder="What they offered verbally, what you liked, date availability…" data-path="${P(...base, 'notes')}" data-type="text"></label>
    </div>
    <div class="menus">${h.menus.map((m) => vMenu(h, m)).join('')}
      ${h.menus.length < 3 ? `<button class="menu add" data-act="addmenu" data-hotel="${h.id}">+ Add menu ${h.menus.length + 1} of 3</button>` : ''}</div>
  </div>`; }).join('')}
  </div>
  ${S.hotels.length ? '' : `<div class="card empty"><h3>No hotels yet</h3><p>Start with the first hotel you visited. You can add as many as you like and compare them all side by side.</p></div>`}
  <div style="margin-top:16px"><button class="btn" data-act="addhotel">+ Add a hotel</button></div>`;
}

// ---------- study ----------
function keyCard() {
  return aiReady ? '' : `<form class="card" data-keyform style="margin-bottom:16px;display:grid;gap:10px">
    <h3>One step before the study can run</h3>
    <p class="small">The study uses Claude to read your menus, and that needs an Anthropic API key. Create one at <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com</a> (Settings → API keys), add a little credit, and paste it here. It is stored only on your server and never shown again. A full study of a few menus costs well under one dollar.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><input class="in" type="password" name="key" placeholder="sk-ant-…" autocomplete="off" style="flex:1;min-width:200px" aria-label="Anthropic API key" required><button class="btn">Save key</button></div></form>`;
}
function label(menuId) {
  const f = findMenu(menuId);
  return f ? { hotel: f.h.name || 'Hotel', menu: f.m.name || 'Menu', full: `${f.h.name || 'Hotel'} — ${f.m.name || 'Menu'}`, ...f } : null;
}
const ul = (arr) => (arr && arr.length ? `<ul class="list">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
function scoreBar(name, v) {
  return `<div class="score"><div><span>${name}</span><b>${Number(v).toFixed(1)}</b></div><div class="bar"><i style="width:${Math.max(0, Math.min(10, v)) * 10}%"></i></div></div>`;
}
function vStudy() {
  const a = S.analysis;
  const head = (extra = '') => `<div class="section-head"><div style="flex:1"><h2>Menu Study</h2>${extra}</div><button class="btn gold" data-act="analyze" ${(a && a.status === 'running') || !aiReady ? 'disabled' : ''}>✦ ${a && a.result ? 'Run again' : 'Run the menu study'}</button></div>${keyCard()}`;
  if (a && a.status === 'running') return head() + `<div class="card empty"><div class="spinner"></div><h3>${esc(a.step || 'Working…')}</h3><p>Reading every menu and comparing dishes and prices. This usually takes one to three minutes. You can leave this page; it keeps going.</p></div>`;
  const err = a && a.status === 'error' && aiReady ? `<div class="notice" style="margin-bottom:14px">The last run did not finish: ${esc(a.error)}</div>` : '';
  if (!a || !a.result) return head() + err + `<div class="card empty"><h3>Your study will appear here</h3><p>Add your hotels and upload their menus in <b>Hotels &amp; Menus</b>. The study reads every menu, compares the dishes and the price per guest, and tells you which option is the best for the money.</p><button class="btn ghost" data-tab="hotels">Go to Hotels &amp; Menus</button></div>`;

  const r = a.result;
  const guests = num(S.settings.guests) || 0;
  const rows = r.ranking.slice().sort((x, y) => x.rank - y.rank).map((x) => ({ ...x, L: label(x.menu_id) })).filter((x) => x.L)
    .map((x) => { const total = menuTotal(x.L.h, x.L.m); return { ...x, total, perGuest: total ? total / Math.max(guests, num(x.L.h.minGuests) || 0, 1) : null }; });
  const stale = S.hotels.flatMap((h) => h.menus).some((m) => (m.file && (!m.extracted || m.extracted.fileId !== m.file.id)) || ((m.file || num(m.pricePerGuest)) && !(a.menuIds || []).includes(m.id))) || guests !== a.guests;
  const win = rows.find((x) => x.menu_id === r.best_overall.menu_id) || rows[0];
  const short = (t, n = 2) => { const parts = String(t || '').split(/(?<=[.!?])\s+/); return parts.slice(0, n).join(' '); };
  const badges = (id) => [[r.best_overall, 'Best choice', ''], [r.best_value, 'Best value', 'green'], [r.best_food, 'Best food', 'blush']].filter(([p]) => p.menu_id === id).map(([, t, c]) => `<span class="pill ${c}">${t}</span>`).join(' ');
  const maxT = Math.max(1, ...rows.map((x) => x.total || 0));
  const COLS = [['cold_mezza', 'Cold mezza'], ['hot_mezza', 'Hot mezza'], ['salads', 'Salads'], ['soups', 'Soups'], ['main_dishes', 'Mains'], ['live_stations', 'Live stations'], ['desserts', 'Desserts']];
  const withCounts = rows.filter((x) => x.L.m.extracted && x.L.m.extracted.counts);
  const colMax = Object.fromEntries(COLS.map(([k]) => [k, Math.max(0, ...withCounts.map((x) => x.L.m.extracted.counts[k] || 0))]));
  const chooseBtn = (m, cls = 'sm') => `<button class="btn ${S.selectedMenu === m.id ? 'gold' : 'ghost'} ${cls}" data-act="choose" data-menu="${m.id}">${S.selectedMenu === m.id ? '✓ Chosen' : 'Choose'}</button>`;

  return head(`<p class="muted">Run by ${esc(names[a.by] || a.by)} ${ago(a.at)} for ${fmt(a.guests)} guests.</p>`) + err +
  (stale ? '<div class="notice gold" style="margin-bottom:14px">Menus, prices or the guest count changed since this study. Run it again to refresh it.</div>' : '') + `
  <div class="card hero"><span class="eyebrow">The short answer</span>
    <h2>${win ? `Book ${esc(win.L.hotel)} · ${esc(win.L.menu)}` : esc(short(r.headline, 1))}</h2>
    ${win ? `<div class="facts"><div><b>${win.perGuest ? fmt(win.perGuest) + ' JOD' : '—'}</b><span>per guest, all in</span></div><div><b>${jod(win.total)}</b><span>total for ${fmt(guests)} guests</span></div><div><b>${Number(win.overall_score).toFixed(1)} / 10</b><span>our score</span></div></div>
    <p style="margin-top:16px">${esc(short(r.best_overall.why, 2))}</p>
    <div style="margin-top:16px"><button class="btn gold" data-act="choose" data-menu="${win.L.m.id}">${S.selectedMenu === win.L.m.id ? '✓ In your budget' : 'Use this in our budget'}</button></div>` : ''}</div>

  <div class="card" style="margin-top:16px"><h3 style="margin-bottom:6px">All your options, best first</h3>
    ${rows.map((x) => `<div class="glance ${x === win ? 'win' : ''}">
      <div class="n">${x.rank}</div>
      <div class="g-main"><div class="g-name"><b>${esc(x.L.hotel)}</b> · ${esc(x.L.menu)} ${badges(x.menu_id)}</div>
        <div class="g-bar"><i style="width:${((x.total || 0) / maxT) * 100}%"></i></div>
        <div class="small muted">${esc(short(x.verdict, 2))}</div></div>
      <div class="g-price"><b>${jod(x.total)}</b><span>${x.perGuest ? fmt(x.perGuest) + ' JOD per guest' : 'no price yet'}</span><span>score ${Number(x.overall_score).toFixed(1)}</span></div>
      <div>${chooseBtn(x.L.m)}</div></div>`).join('')}
    <p class="small muted" style="margin-top:10px">Totals include service charge, sales tax, minimum guest numbers and hall fees where known. The bar shows the cost compared with the most expensive option.</p></div>

  ${(r.questions_to_ask || []).length ? `<div class="card" style="margin-top:16px"><h3>Ask the hotel before you book</h3>${ul(r.questions_to_ask.slice(0, 3))}</div>` : ''}

  <details class="full" style="margin-top:16px" ${fullOpen ? 'open' : ''}><summary class="btn ghost">Show the full study</summary>
  <div class="card" style="margin-top:16px"><h3 style="margin-bottom:8px">The reasoning</h3>${String(r.summary || '').split(/\n+/).map((p) => `<p style="margin-bottom:8px">${esc(p)}</p>`).join('')}</div>

  <div class="grid" style="margin-top:16px">${rows.map((x) => { const ex = x.L.m.extracted; return `<div class="card rank ${x === win ? 'first' : ''}"><div class="n">${x.rank}</div><div>
    <div class="rank-head"><h3>${esc(x.L.hotel)} <span class="pill">${esc(x.L.menu)}</span></h3><span class="price">${jod(x.total)}</span></div>
    <div class="scores">${scoreBar('Overall', x.overall_score)}${scoreBar('Food', x.food_score)}${scoreBar('Variety', x.variety_score)}${scoreBar('Value', x.value_score)}</div>
    <p>${esc(x.verdict)}</p>
    <div class="pc"><div class="pro"><h4>Good</h4>${ul(x.strengths)}</div><div class="con"><h4>Not so good</h4>${ul(x.weaknesses)}</div></div>
    ${ex ? `<details class="dishes" style="margin-top:10px"><summary>What's on this menu</summary>
      ${(ex.courses || []).map((c) => `<div class="course"><b>${esc(c.course)}</b>${esc(c.items.join(' · '))}</div>`).join('')}
      ${ex.beverages?.length ? `<div class="course"><b>Drinks</b>${esc(ex.beverages.join(' · '))}</div>` : ''}
      ${ex.inclusions?.length ? `<div class="course"><b>Included</b>${esc(ex.inclusions.join(' · '))}</div>` : ''}
      ${ex.conditions?.length ? `<div class="course"><b>Conditions</b>${esc(ex.conditions.join(' · '))}</div>` : ''}
      ${ex.reading_notes ? `<div class="course"><b>Double-check with the hotel</b>${esc(ex.reading_notes)}</div>` : ''}</details>` : ''}
  </div></div>`; }).join('')}</div>

  ${withCounts.length ? `<div class="card" style="margin-top:16px"><h3 style="margin-bottom:10px">Number of dishes</h3><div class="tbl-wrap"><table>
    <thead><tr><th>Menu</th>${COLS.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead>
    <tbody>${withCounts.map((x) => `<tr><td>${esc(x.L.full)}</td>${COLS.map(([k]) => { const v = x.L.m.extracted.counts[k] || 0; return `<td class="${v && v === colMax[k] && withCounts.length > 1 ? 'top' : ''}">${v}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></div>` : ''}

  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3 style="margin-bottom:10px">Main differences</h3><div class="diff">${r.key_differences.map((d) => `<div><b>${esc(d.topic)}</b><span class="small">${esc(d.detail)}</span></div>`).join('')}</div></div>
    <div class="grid" style="align-content:start">
      <div class="card"><h3>What to negotiate</h3>${ul(r.negotiation_tips)}</div>
      <div class="card"><h3>All questions for the hotels</h3>${ul(r.questions_to_ask)}</div>
    </div>
  </div>
  ${r.caveats?.length ? `<div class="card" style="margin-top:16px"><h3>Keep in mind</h3>${ul(r.caveats)}</div>` : ''}
  </details>
  <p class="small muted" style="margin-top:14px">Written by AI from the files you uploaded. Confirm prices and terms with the hotel before you sign.</p>`;
}

// ---------- guests & RSVP ----------
let gFilter = 'all', gSearch = '';
const seatsOf = (g) => Math.max(1, num(g.seats) || 1);
const comingOf = (g) => (g.status === 'yes' ? Math.min(seatsOf(g), num(g.attending) || seatsOf(g)) : 0);
function guestStats() {
  const G = S.guests || [];
  return {
    invites: G.length, seats: G.reduce((a, g) => a + seatsOf(g), 0), coming: G.reduce((a, g) => a + comingOf(g), 0),
    declined: G.filter((g) => g.status === 'no').reduce((a, g) => a + seatsOf(g), 0),
    waiting: G.filter((g) => g.status !== 'yes' && g.status !== 'no').reduce((a, g) => a + seatsOf(g), 0),
    replied: G.filter((g) => g.status === 'yes' || g.status === 'no').length,
  };
}
const token = () => { const a = new Uint8Array(9); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_'); };
const newGuest = (name, seats, side, phone) => ({ id: rid(), token: token(), name: String(name).trim().slice(0, 80), seats: Math.max(1, Math.min(50, Math.round(num(seats) || 1))), side: side || 'groom', phone: String(phone || '').trim().slice(0, 30), status: 'pending', attending: null, message: '' });
const rsvpLink = (g) => new URL('rsvp/' + g.token, location.href).href;
function waLink(g) {
  let d = String(g.phone || '').replace(/\D/g, '');
  if (/^07\d{8}$/.test(d)) d = '962' + d.slice(1);
  if (d.startsWith('00')) d = d.slice(2);
  const link = rsvpLink(g);
  const text = `مرحباً ${g.name || ''}،\nيسعدنا دعوتكم لحضور حفل زفافنا. نرجو تأكيد حضوركم عبر الرابط:\n${link}\n\nHello ${g.name || ''},\nWe would love to have you at our wedding. Please let us know if you can come:\n${link}`;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}
function guestVisible(g) {
  const st = g.status === 'yes' ? 'yes' : g.status === 'no' ? 'no' : 'pending';
  return (gFilter === 'all' || gFilter === st) && (!gSearch || (g.name + ' ' + g.phone).toLowerCase().includes(gSearch));
}
function applyGuestFilter() {
  let shown = 0;
  document.querySelectorAll('.guest[data-g]').forEach((el) => { const g = S.guests.find((x) => x.id === el.dataset.g); const v = g && guestVisible(g); el.style.display = v ? '' : 'none'; if (v) shown++; });
  const n = document.getElementById('gNone'); if (n) n.style.display = shown || !S.guests.length ? 'none' : '';
}
function vGuest(g) {
  const base = ['guests', '#' + g.id], st = g.status === 'yes' ? 'yes' : g.status === 'no' ? 'no' : 'pending';
  return `<div class="guest" data-g="${g.id}" ${guestVisible(g) ? '' : 'style="display:none"'}>
    <label class="gc g-name"><span>Name</span><input class="in" value="${esc(g.name)}" placeholder="Name or family" data-path="${P(...base, 'name')}" data-type="text"></label>
    <label class="gc g-side"><span>Side</span><select class="in" data-path="${P(...base, 'side')}" data-type="text"><option value="groom" ${g.side !== 'bride' ? 'selected' : ''}>Groom</option><option value="bride" ${g.side === 'bride' ? 'selected' : ''}>Bride</option></select></label>
    <label class="gc g-seats"><span>Seats</span><input class="in" type="number" inputmode="numeric" min="1" max="50" value="${esc(g.seats ?? 1)}" data-path="${P(...base, 'seats')}" data-type="num"></label>
    <label class="gc g-phone"><span>Phone</span><input class="in" type="tel" value="${esc(g.phone || '')}" placeholder="07…" data-path="${P(...base, 'phone')}" data-type="text"></label>
    <label class="gc g-status"><span>Reply</span><select class="in s-${st}" data-path="${P(...base, 'status')}" data-type="text" data-restyle><option value="pending" ${st === 'pending' ? 'selected' : ''}>Waiting</option><option value="yes" ${st === 'yes' ? 'selected' : ''}>Coming</option><option value="no" ${st === 'no' ? 'selected' : ''}>Not coming</option></select></label>
    <label class="gc g-coming"><span>Coming</span><input class="in" type="number" inputmode="numeric" min="0" max="50" value="${esc(g.attending ?? '')}" placeholder="${st === 'yes' ? seatsOf(g) : '—'}" data-path="${P(...base, 'attending')}" data-type="num"></label>
    <div class="acts"><button class="mini" data-act="g-copy" data-id="${g.id}" title="Copy this guest's RSVP link">Copy link</button><a class="mini wa" style="display:grid;place-items:center;text-decoration:none" href="${esc(waLink(g))}" target="_blank" rel="noopener" title="Send the link on WhatsApp">WhatsApp</a><button class="icon-btn" data-act="del" data-path="${P(...base)}" data-what="${esc(g.name || 'this guest')}" title="Remove">✕</button></div>
    ${g.message ? `<div class="msg">“${esc(g.message)}”${g.respondedAt ? ` · ${ago(g.respondedAt)}` : ''}</div>` : ''}
  </div>`;
}
function vGuests() {
  const st = guestStats();
  const stat = (k, lab, sub) => `<div class="card stat"><div class="k">${lab}</div><div class="v"><span data-sum="g:${k}"></span></div><div class="s">${sub}</div></div>`;
  return `
  <div class="section-head"><div style="flex:1"><h2>Guests &amp; RSVP</h2><p class="muted">Add each person or family once. Everyone gets a personal link to say if they are coming; replies show up here on their own.</p></div>
    <button class="btn ghost" data-act="g-export" ${st.invites ? '' : 'disabled'}>Download list</button></div>
  <div class="grid g3">${stat('seats', 'Invited', `people, in <span data-sum="g:invites"></span> invitations`)}${stat('coming', 'Coming', 'people confirmed')}${stat('waiting', 'Waiting', 'people, no reply yet')}${stat('declined', 'Not coming', 'people')}</div>
  <form class="card gadd" data-guestform style="margin-top:16px">
    <label class="field"><span>Name or family</span><input class="in" name="name" placeholder="e.g. Ahmad Al-Masri and family" required maxlength="80"></label>
    <label class="field"><span>Seats</span><input class="in" name="seats" type="number" inputmode="numeric" min="1" max="50" value="1"></label>
    <label class="field"><span>Side</span><select class="in" name="side"><option value="groom" ${me.user === 'jude' ? '' : 'selected'}>Groom</option><option value="bride" ${me.user === 'jude' ? 'selected' : ''}>Bride</option></select></label>
    <label class="field"><span>WhatsApp number (optional)</span><input class="in" name="phone" type="tel" placeholder="07…"></label>
    <button class="btn">Add guest</button>
  </form>
  <div class="gtools">
    <input class="in" id="gSearch" type="search" placeholder="Search name or phone" value="${esc(gSearch)}" aria-label="Search guests">
    <div class="seg">${[['all', 'All'], ['pending', 'Waiting'], ['yes', 'Coming'], ['no', 'Not coming']].map(([k, l]) => `<button data-act="g-filter" data-v="${k}" aria-pressed="${gFilter === k}">${l}</button>`).join('')}</div>
    <span style="flex:1"></span>
    <button class="btn ghost sm" data-act="g-bulk">Add many at once</button>
    <button class="btn ghost sm" data-act="g-count" ${st.seats ? '' : 'disabled'} title="Use the number of invited people as the guest count for the budget and hotel totals">Use ${fmt(st.seats)} as guest count</button>
  </div>
  <div class="card">
    ${S.guests.length ? `<div class="guest head"><span>Name</span><span>Side</span><span>Seats</span><span>Phone</span><span>Reply</span><span>Coming</span><span></span></div>${S.guests.map(vGuest).join('')}<p id="gNone" class="muted small" style="display:none;padding:14px 0">No guests match this filter.</p>`
      : '<div class="empty" style="padding:28px 10px"><h3>No guests yet</h3><p>Add your first guest above, or use “Add many at once” to paste a whole list.</p></div>'}
  </div>`;
}

// ---------- invitation ----------
const INV_DEF = {
  template: 'emerald', lang: 'both',
  opening_ar: '', families_ar: '', intro_ar: 'نتشرّف بدعوتكم لحضور حفل زفافنا', groom_ar: 'يزن', bride_ar: 'جود',
  date_ar: '', time_ar: '', venue_ar: '', closing_ar: 'ودامت الأفراح حليفة دياركم العامرة', note_ar: '',
  intro_en: 'Together with their families', groom_en: 'Yazan', bride_en: 'Jude', line_en: 'request the pleasure of your company at their wedding',
  date_en: '', time_en: '', venue_en: '', closing_en: '',
};
const INV_THEMES = {
  emerald: { name: 'Emerald', bg: ['#1f3a34', '#2c5046'], ink: '#f3ead7', accent: '#d9b77c', sub: '#cfd9d3' },
  ivory: { name: 'Ivory', bg: ['#fcf8ef', '#f4ead6'], ink: '#2b2a26', accent: '#a9834a', sub: '#6f6a5e' },
  blush: { name: 'Blush', bg: ['#fbefea', '#f3d8cf'], ink: '#4a2f2a', accent: '#b3776a', sub: '#8a6259' },
  navy: { name: 'Navy', bg: ['#14213d', '#20335c'], ink: '#f4efe4', accent: '#e0c08a', sub: '#c9d1e0' },
  minimal: { name: 'Minimal', bg: ['#ffffff', '#ffffff'], ink: '#1d1d1d', accent: '#8a8a8a', sub: '#666666' },
};
function autoDate(lang) {
  if (!S.settings.date) return '';
  const d = new Date(S.settings.date + 'T12:00:00');
  return lang === 'ar' ? d.toLocaleDateString('ar-JO-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
function inv(k) {
  const v = S.invitation[k];
  if (v != null && v !== '') return v;
  if (v === '' && !['date_ar', 'date_en', 'venue_en'].includes(k)) return '';
  if (k === 'date_ar') return autoDate('ar');
  if (k === 'date_en') return autoDate('en');
  if (k === 'venue_en') { const ch = chosen(); return ch ? ch.h.name || '' : ''; }
  return INV_DEF[k];
}
function invBlocks(two) {
  const L = inv('lang'), k = two ? 0.8 : 1, out = [];
  const AR = '"Amiri", "Noto Naskh Arabic", serif', EN = '"Cormorant Garamond", Georgia, serif';
  const add = (t, o) => { if (t && String(t).trim()) out.push({ t: String(t).trim(), ...o, s: o.s * k }); };
  if (L !== 'en') {
    add(inv('opening_ar'), { f: AR, s: 40, c: 'accent', rtl: 1, gap: 26 });
    add(inv('families_ar'), { f: AR, s: 38, c: 'ink', rtl: 1, gap: 14, w: '700' });
    add(inv('intro_ar'), { f: AR, s: 38, c: 'sub', rtl: 1, gap: 20 });
    add([inv('groom_ar'), inv('bride_ar')].filter(Boolean).join('  و  '), { f: '"Aref Ruqaa", "Amiri", serif', s: 124, c: 'accent', rtl: 1, gap: 26, w: '700' });
    add(inv('date_ar'), { f: AR, s: 44, c: 'ink', rtl: 1, gap: 6, w: '700' });
    add(inv('time_ar'), { f: AR, s: 38, c: 'ink', rtl: 1, gap: 6 });
    add(inv('venue_ar'), { f: AR, s: 42, c: 'ink', rtl: 1, gap: 22 });
    add(inv('closing_ar'), { f: AR, s: 34, c: 'sub', rtl: 1, gap: 8 });
    add(inv('note_ar'), { f: AR, s: 28, c: 'sub', rtl: 1, gap: 0 });
  }
  if (L === 'both' && out.length) out.push({ orn: 1, s: 70 });
  if (L !== 'ar') {
    add(inv('intro_en'), { f: EN, s: 36, c: 'sub', gap: 16, w: 'italic 500' });
    add([inv('groom_en'), inv('bride_en')].filter(Boolean).join(' & '), { f: '"Great Vibes", "Cormorant Garamond", cursive', s: 132, c: 'accent', gap: 20 });
    add(inv('line_en'), { f: EN, s: 36, c: 'sub', gap: 26, w: 'italic 500' });
    add(inv('date_en').toUpperCase(), { f: EN, s: 38, c: 'ink', gap: 8, w: '600', ls: 4 });
    add(inv('time_en'), { f: EN, s: 36, c: 'ink', gap: 8, w: '500' });
    add(inv('venue_en'), { f: EN, s: 42, c: 'ink', gap: 20, w: '600' });
    add(inv('closing_en'), { f: EN, s: 32, c: 'sub', gap: 0, w: 'italic 500' });
  }
  return out;
}
function ornament(ctx, x, y, w, color) {
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - 26, y); ctx.moveTo(x + 26, y); ctx.lineTo(x + w, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + 12, y); ctx.lineTo(x, y + 12); ctx.lineTo(x - 12, y); ctx.closePath(); ctx.fill();
  for (const dx of [-w, w]) { ctx.beginPath(); ctx.arc(x + dx, y, 4, 0, 7); ctx.fill(); }
  ctx.restore();
}
function drawInvite() {
  const cv = document.getElementById('invCanvas');
  if (!cv || !S) return;
  const W = cv.width, H = cv.height, ctx = cv.getContext('2d');
  const T = INV_THEMES[inv('template')] || INV_THEMES.emerald;
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, T.bg[0]); g.addColorStop(1, T.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // frame
  ctx.strokeStyle = T.accent; ctx.lineWidth = 4; ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.lineWidth = 1.5; ctx.strokeRect(62, 62, W - 124, H - 124);
  if (inv('template') !== 'minimal') {
    for (const [cx, cy] of [[62, 62], [W - 62, 62], [62, H - 62], [W - 62, H - 62]]) {
      ctx.fillStyle = T.bg[0]; ctx.beginPath(); ctx.arc(cx, cy, 46, 0, 7); ctx.fill();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 46, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 7); ctx.stroke();
      ctx.fillStyle = T.accent; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, 7); ctx.fill();
    }
    ornament(ctx, W / 2, 150, 150, T.accent); ornament(ctx, W / 2, H - 150, 150, T.accent);
  }
  // text: wrap, measure, scale to fit, centre
  const maxW = W - 250, top = 215, avail = H - 2 * top;
  const blocks = invBlocks(inv('lang') === 'both');
  const font = (b, s) => `${b.w || '400'} ${s}px ${b.f}`;
  const layout = (k) => {
    let h = 0; const rows = [];
    for (const b of blocks) {
      if (b.orn) { rows.push({ orn: 1, h: b.s * k }); h += b.s * k; continue; }
      const s = b.s * k; ctx.font = font(b, s);
      if ('letterSpacing' in ctx) ctx.letterSpacing = (b.ls ? b.ls * k : 0) + 'px';
      const lines = []; let cur = '';
      for (const word of b.t.split(/\s+/)) {
        const t = cur ? cur + ' ' + word : word;
        if (cur && ctx.measureText(t).width > maxW) { lines.push(cur); cur = word; } else cur = t;
      }
      if (cur) lines.push(cur);
      const lh = s * (b.rtl ? 1.55 : 1.3);
      for (const ln of lines) { rows.push({ b, s, t: ln, h: lh }); h += lh; }
      rows.push({ h: b.gap * k }); h += b.gap * k;
    }
    return { rows, h };
  };
  let L = layout(1);
  if (L.h < avail * 0.7) L = layout(Math.min(1.4, (avail * 0.78) / L.h));
  if (L.h > avail) L = layout(avail / L.h);
  if (L.h > avail) L = layout((avail / L.h) * (avail / layout(1).h));
  let y = top + (avail - L.h) / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const r of L.rows) {
    if (r.orn) ornament(ctx, W / 2, y + r.h / 2, 110, T.accent);
    else if (r.t) {
      ctx.font = font(r.b, r.s); ctx.fillStyle = T[r.b.c]; ctx.direction = r.b.rtl ? 'rtl' : 'ltr';
      if ('letterSpacing' in ctx) ctx.letterSpacing = (r.b.ls ? r.b.ls * (r.s / r.b.s) : 0) + 'px';
      ctx.fillText(r.t, W / 2, y + r.h / 2);
    }
    y += r.h;
  }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}
function loadInviteFonts() {
  if (!document.fonts) return;
  const ar = 'يزن جود نتشرف بدعوتكم', en = 'Yazan & Jude';
  Promise.all([document.fonts.load('700 40px "Aref Ruqaa"', ar), document.fonts.load('400 40px "Amiri"', ar), document.fonts.load('700 40px "Amiri"', ar),
    document.fonts.load('40px "Great Vibes"', en), document.fonts.load('italic 500 40px "Cormorant Garamond"', en), document.fonts.load('600 40px "Cormorant Garamond"', en)])
    .then(drawInvite, drawInvite);
}
function vInvitation() {
  const tpl = inv('template'), L = inv('lang');
  const f = (k, lab, ph, rtl) => `<label class="field"><span>${lab}</span><input class="in" ${rtl ? 'dir="rtl"' : ''} value="${esc(S.invitation[k] ?? INV_DEF[k] ?? '')}" placeholder="${esc(ph || '')}" data-path="${P('invitation', k)}" data-type="text"></label>`;
  const chip = (k, v) => `<button class="chip" data-act="inv-set" data-k="${k}" data-v="${esc(v)}">${esc(v)}</button>`;
  setTimeout(loadInviteFonts, 0);
  return `
  <div class="section-head"><div style="flex:1"><h2>Invitation card</h2><p class="muted">Design it together, then download it to print or send on WhatsApp. Everything you type is saved.</p></div></div>
  <div class="inv">
    <div class="inv-form">
      <div class="card"><h3>Style</h3>
        <div class="swatches">${Object.entries(INV_THEMES).map(([k, t]) => `<button class="swatch" data-act="inv-set" data-k="template" data-v="${k}" aria-pressed="${tpl === k}"><i style="background:linear-gradient(135deg,${t.bg[0]},${t.bg[1]});--sw:${t.accent}"></i>${t.name}</button>`).join('')}</div>
        <div class="field"><span>Language on the card</span></div>
        <div class="seg">${[['both', 'Arabic & English'], ['ar', 'Arabic only'], ['en', 'English only']].map(([k, l]) => `<button data-act="inv-set" data-k="lang" data-v="${k}" aria-pressed="${L === k}">${l}</button>`).join('')}</div>
      </div>
      ${L !== 'en' ? `<div class="card"><h3>Arabic text <span class="ar">النص العربي</span></h3>
        ${f('opening_ar', 'Opening line (optional)', 'سطر الافتتاح', 1)}
        <div class="chips">${chip('opening_ar', 'بسم الله الرحمن الرحيم')}${chip('opening_ar', 'بكل الحب والفرح')}${chip('opening_ar', 'بفرحة تملأ قلوبنا')}</div>
        ${f('families_ar', 'Families (optional)', 'السيد … وعقيلته   و   السيد … وعقيلته', 1)}
        ${f('intro_ar', 'Invitation line', '', 1)}
        <div class="chips">${chip('intro_ar', 'نتشرّف بدعوتكم لحضور حفل زفافنا')}${chip('intro_ar', 'يتشرّفان بدعوتكم لحضور حفل زفاف ولديهما')}</div>
        <div class="grid g3">${f('groom_ar', 'Groom', '', 1)}${f('bride_ar', 'Bride', '', 1)}</div>
        ${f('date_ar', 'Date', autoDate('ar') || 'الجمعة، 18 حزيران 2027', 1)}
        ${f('time_ar', 'Time', 'الساعة السابعة مساءً', 1)}
        ${f('venue_ar', 'Venue', 'اسم الفندق والقاعة', 1)}
        ${f('closing_ar', 'Closing line', '', 1)}
        ${f('note_ar', 'Small note (optional)', '', 1)}
        <div class="chips">${chip('note_ar', 'جنّة الأطفال منازلهم')}${chip('note_ar', 'حضوركم يزيدنا فرحاً')}</div>
      </div>` : ''}
      ${L !== 'ar' ? `<div class="card"><h3>English text</h3>
        ${f('intro_en', 'First line', '')}
        <div class="grid g3">${f('groom_en', 'Groom', '')}${f('bride_en', 'Bride', '')}</div>
        ${f('line_en', 'Invitation line', '')}
        ${f('date_en', 'Date', autoDate('en') || 'Friday, 18 June 2027')}
        ${f('time_en', 'Time', 'Seven o\'clock in the evening')}
        ${f('venue_en', 'Venue', chosen()?.h.name || 'Hotel and hall name')}
        ${f('closing_en', 'Closing line (optional)', 'Your presence is our joy')}
      </div>` : ''}
    </div>
    <div class="inv-preview">
      <canvas id="invCanvas" width="1080" height="1512" role="img" aria-label="Invitation preview"></canvas>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-act="inv-download" style="flex:1">Download image</button><button class="btn ghost" data-act="inv-share" style="flex:1">Share</button></div>
      <p class="small muted">The date and venue fill in from your wedding date and chosen hotel until you type your own.</p>
    </div>
  </div>`;
}
function inviteBlob() { return new Promise((res) => document.getElementById('invCanvas').toBlob(res, 'image/png')); }

// ---------- uploads ----------
function shrink(file) {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) return resolve(file);
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 2200, k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => resolve(b || file), 'image/jpeg', 0.86);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}
async function upload(file, hotel, menu) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024 && !file.type.startsWith('image/')) return toast('That file is over 20 MB. Please upload a smaller PDF.');
  toast('Uploading ' + file.name + '…', 30000);
  try {
    const blob = await shrink(file);
    adopt(await api('PUT', `upload?hotel=${hotel}&menu=${menu}`, blob, { 'X-Filename': encodeURIComponent(file.name), 'Content-Type': 'application/octet-stream' }));
    toast('Menu uploaded');
  } catch (e) { toast(e.message, 5000); }
  render();
}

// ---------- events ----------
function readInput(el) {
  if (el.dataset.type === 'num') return num(el.value);
  if (el.dataset.type === 'bool3') return el.value === '' ? null : el.value === 'true';
  return el.value;
}
$app.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'gSearch') { gSearch = el.value.trim().toLowerCase(); return applyGuestFilter(); }
  if (el.dataset && 'restyle' in el.dataset) el.className = 'in s-' + el.value;
  if (!el.dataset || !el.dataset.path) return;
  const path = JSON.parse(el.dataset.path), value = readInput(el);
  setLocal(path, value); updateSums();
  const s = document.querySelector('.saved'); if (s) s.textContent = 'Saving…';
  queue(path, value, el.tagName === 'SELECT' || el.type === 'date');
});
$app.addEventListener('change', (e) => {
  const el = e.target;
  if (el.matches('[data-upload]')) return upload(el.files[0], el.dataset.hotel, el.dataset.menu);
  if (el.dataset && el.dataset.path) queue(JSON.parse(el.dataset.path), readInput(el), true);
});
$app.addEventListener('focusout', () => setTimeout(() => {
  const a = document.activeElement;
  if (pendingRender && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) render();
}, 250));
$app.addEventListener('toggle', (e) => {
  if (e.target.matches && e.target.matches('details.full')) { fullOpen = e.target.open; return; }
  const d = e.target.closest && e.target.closest('details[data-cat]');
  if (!d || e.target !== d) return;
  d.open ? openCats.add(d.dataset.cat) : openCats.delete(d.dataset.cat);
  localStorage.setItem('openCats', JSON.stringify([...openCats]));
}, true);
for (const ev of ['dragover', 'dragleave', 'drop']) $app.addEventListener(ev, (e) => {
  const d = e.target.closest && e.target.closest('[data-drop]');
  if (!d) return;
  e.preventDefault();
  d.classList.toggle('over', ev === 'dragover');
  if (ev === 'drop') upload(e.dataTransfer.files[0], d.dataset.hotel, d.dataset.menu);
});
$app.addEventListener('click', async (e) => {
  const tb = e.target.closest('[data-tab]');
  if (tb) { tab = tb.dataset.tab; localStorage.setItem('tab', tab); render(); window.scrollTo(0, 0); return; }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act, who = me.name;
  if (act === 'more') { openMore.has(b.dataset.id) ? openMore.delete(b.dataset.id) : openMore.add(b.dataset.id); return render(); }
  if (act === 'del') {
    if (!b.dataset.quiet && !confirm(`Remove ${b.dataset.what}?`)) return;
    const path = JSON.parse(b.dataset.path);
    if (S.selectedMenu && path[0] === 'hotels') {
      const gone = locate(path).value;
      const ids = gone.menus ? gone.menus.map((m) => m.id) : [gone.id];
      if (ids.includes(S.selectedMenu)) return send([{ path: ['selectedMenu'], value: null }, { op: 'del', path }]);
    }
    return send([{ op: 'del', path, log: b.dataset.quiet ? '' : `removed ${b.dataset.what}` }]);
  }
  if (act === 'additem') {
    const nid = rid(); openMore.delete(nid);
    await send([{ op: 'push', path: ['categories', '#' + b.dataset.cat, 'items'], value: { id: nid, name: '', ar: '', hint: '', cost: null, paid: null, vendor: '', notes: '', quotes: [], custom: true } }]);
    const els = $app.querySelectorAll(`details[data-cat="${b.dataset.cat}"] .row .nm input`); els[els.length - 1]?.focus();
    return;
  }
  if (act === 'addcat') {
    const name = prompt('Name of the new section'); if (!name) return;
    const cid = rid(); openCats.add(cid);
    return send([{ op: 'push', path: ['categories'], value: { id: cid, name: name.slice(0, 60), ar: '', icon: '✨', note: '', custom: true, items: [] }, log: `added the section ${name.slice(0, 60)}` }]);
  }
  if (act === 'addquote') return send([{ op: 'push', path: JSON.parse(b.dataset.path), value: { id: rid(), vendor: '', price: null, note: '' } }]);
  if (act === 'usequote') {
    const base = ['categories', '#' + b.dataset.cat, 'items', '#' + b.dataset.item];
    const it = locate(base).value, q = it.quotes.find((x) => x.id === b.dataset.quote);
    if (num(q.price) == null) return toast('Enter a price for this quote first');
    toast(`${it.name || 'Item'} set to ${fmt(num(q.price))} JOD`);
    return send([{ path: [...base, 'cost'], value: num(q.price) }, { path: [...base, 'vendor'], value: q.vendor || '', log: `chose ${q.vendor || 'a quote'} for ${it.name || 'an item'}` }]);
  }
  if (act === 'addhotel') {
    await send([{ op: 'push', path: ['hotels'], value: { id: rid(), name: '', hall: '', notes: '', taxIncluded: null, serviceCharge: null, salesTax: null, hallFee: null, minGuests: null, menus: [{ id: rid(), name: 'Menu 1', pricePerGuest: null, file: null, extracted: null }] }, log: 'added a hotel' }]);
    const els = $app.querySelectorAll('.hotel .in.name'); els[els.length - 1]?.focus();
    return;
  }
  if (act === 'addmenu') {
    const h = S.hotels.find((x) => x.id === b.dataset.hotel);
    return send([{ op: 'push', path: ['hotels', '#' + h.id, 'menus'], value: { id: rid(), name: 'Menu ' + (h.menus.length + 1), pricePerGuest: null, file: null, extracted: null } }]);
  }
  if (act === 'choose') {
    const on = S.selectedMenu !== b.dataset.menu, L = label(b.dataset.menu);
    return send([{ path: ['selectedMenu'], value: on ? b.dataset.menu : null, log: on ? `chose ${L.full} for the budget` : 'cleared the hotel choice' }]);
  }
  if (act === 'analyze') {
    for (const p of pending.values()) { clearTimeout(p.timer); }
    if (pending.size) { const ops = [...pending.values()].map(({ path, value }) => ({ path, value })); pending.clear(); await send(ops, { render: false }); }
    try { await api('POST', 'analyze'); S.analysis = { ...(S.analysis || {}), status: 'running', step: 'Starting…' }; tab = 'study'; localStorage.setItem('tab', tab); render(); window.scrollTo(0, 0); schedulePoll(); }
    catch (ex) { toast(ex.message); }
    return;
  }
  if (act === 'inv-set') return send([{ path: ['invitation', b.dataset.k], value: b.dataset.v }]);
  if (act === 'inv-download' || act === 'inv-share') {
    drawInvite();
    const blob = await inviteBlob(), name = 'yazan-jude-invitation.png';
    if (act === 'inv-share') {
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Our wedding invitation' }); } catch {} return; }
      toast('Sharing is not available in this browser, so the image was downloaded instead.', 4500);
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return;
  }
  if (act === 'g-filter') { gFilter = b.dataset.v; document.querySelectorAll('[data-act=g-filter]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.v === gFilter)); return applyGuestFilter(); }
  if (act === 'g-copy') {
    const link = rsvpLink(S.guests.find((x) => x.id === b.dataset.id));
    try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch { prompt('Copy this link', link); }
    return;
  }
  if (act === 'g-count') { const n = guestStats().seats; toast(`Guest count set to ${fmt(n)}`); return send([{ path: ['settings', 'guests'], value: n, log: `set the guest count to ${n}` }]); }
  if (act === 'g-export') {
    const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const rows = [['Name', 'Side', 'Seats', 'Phone', 'Reply', 'Coming', 'Message', 'RSVP link'], ...S.guests.map((g) => [g.name, g.side === 'bride' ? 'Bride' : 'Groom', seatsOf(g), g.phone, g.status === 'yes' ? 'Coming' : g.status === 'no' ? 'Not coming' : 'Waiting', comingOf(g), g.message, rsvpLink(g)])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'wedding-guests.csv'; a.click();
    return;
  }
  if (act === 'g-bulk') return bulkGuestsModal();
  if (act === 'account') return accountModal();
  void who;
});

$app.addEventListener('submit', async (e) => {
  const gf = e.target.closest('[data-guestform]');
  if (gf) {
    e.preventDefault();
    const g = newGuest(gf.name.value, gf.seats.value, gf.side.value, gf.phone.value);
    if (!g.name) return;
    await send([{ op: 'push', path: ['guests'], value: g, log: `added ${g.name} to the guest list` }]);
    $app.querySelector('[data-guestform] [name=name]')?.focus();
    return;
  }
  const f = e.target.closest('[data-keyform]');
  if (!f) return;
  e.preventDefault();
  f.querySelector('button').disabled = true;
  try { adopt(await api('POST', 'aikey', { key: f.key.value.trim() })); toast('AI key saved. You can run the study now.', 4000); }
  catch (ex) { toast(ex.message, 5000); }
  render();
});

function bulkGuestsModal() {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<form class="card" style="width:min(520px,100%)"><h3>Add many guests</h3>
    <p class="small muted">One guest or family per line. Add a comma and a number for the seats, and a phone number if you have it.<br>Example: <b>Ahmad Al-Masri and family, 4, 0791234567</b></p>
    <textarea class="in" name="list" rows="9" placeholder="Name, seats, phone" required></textarea>
    <label class="field"><span>Side</span><select class="in" name="side"><option value="groom">Groom</option><option value="bride">Bride</option></select></label>
    <button class="btn">Add them</button><button type="button" class="btn ghost" data-x="close">Cancel</button></form>`;
  document.body.appendChild(m);
  m.addEventListener('click', (e) => { if (e.target === m || e.target.dataset.x === 'close') m.remove(); });
  m.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const list = f.list.value.split(/\n+/).map((l) => l.split(/[,،\t]/).map((x) => x.trim())).filter((c) => c[0]).slice(0, 500)
      .map((c) => { const phone = c.slice(1).find((x) => /^\+?[\d\s-]{7,}$/.test(x)) || ''; const seats = c.slice(1).find((x) => /^\d{1,2}$/.test(x)) || 1; return newGuest(c[0], seats, f.side.value, phone); });
    if (!list.length) return;
    m.remove();
    await send([...list.map((g) => ({ op: 'push', path: ['guests'], value: g })), { path: ['settings', 'guests'], value: S.settings.guests, log: `added ${list.length} guests` }]);
    toast(`${list.length} guests added`);
  });
}

function accountModal() {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<form class="card"><h3>Signed in as ${esc(me.name)}</h3>
    <label class="field"><span>Current password</span><input class="in" type="password" name="current" autocomplete="current-password"></label>
    <label class="field"><span>New password</span><input class="in" type="password" name="next" autocomplete="new-password" minlength="8"></label>
    <button class="btn">Change password</button>
    <button type="button" class="btn ghost" data-x="logout">Sign out</button>
    <button type="button" class="btn ghost" data-x="close">Close</button></form>`;
  document.body.appendChild(m);
  m.addEventListener('click', async (e) => {
    if (e.target === m || e.target.dataset.x === 'close') m.remove();
    if (e.target.dataset.x === 'logout') { await api('POST', 'logout').catch(() => {}); m.remove(); me = null; S = null; renderLogin(); }
  });
  m.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try { await api('POST', 'password', { current: f.current.value, next: f.next.value }); m.remove(); toast('Password changed'); }
    catch (ex) { toast(ex.message, 4000); }
  });
}

// ---------- boot ----------
async function boot() {
  const who = await api('GET', 'me');
  if (!who.user) return renderLogin();
  me = who;
  adopt(await api('GET', 'state'));
  if (!localStorage.getItem('openCats') && S.categories[3]) openCats.add(S.categories[3].id);
  render();
  schedulePoll();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
boot().catch(() => renderLogin());
})();
