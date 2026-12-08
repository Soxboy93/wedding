#!/usr/bin/env node
// Downloads the gallery's inspiration photos listed in public/ballroom/gallery/ideas.json.
// The photos are Creative Commons / public-domain pictures (mostly from Flickr, found through Openverse);
// only the list is kept in git, so run this once on the server after a fresh checkout:
//   node scripts/fetch-gallery.js
// Needs ImageMagick (`convert`) to make the two sizes the gallery uses. Photos already there are skipped.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const DIR = path.join(__dirname, '..', 'public', 'ballroom', 'gallery');
const OUT = path.join(DIR, 'ideas');
const { ideas } = JSON.parse(fs.readFileSync(path.join(DIR, 'ideas.json'), 'utf8'));
fs.mkdirSync(path.join(OUT, 't'), { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  let got = 0, kept = 0, failed = 0;
  for (const d of ideas) {
    if (!/^[\w-]{1,64}$/.test(d.id) || !/^https:\/\//.test(d.url || '')) { failed++; continue; }
    const full = path.join(OUT, d.id + '.jpg'), thumb = path.join(OUT, 't', d.id + '.jpg');
    if (fs.existsSync(full) && fs.existsSync(thumb)) { kept++; continue; }
    // Flickr serves a 1024 px version next to the listed size
    const m = /^(https:\/\/live\.staticflickr\.com\/\d+\/\d+_[0-9a-f]+)(_[a-z])?\.jpg$/.exec(d.url);
    let buf = null;
    for (const u of [m && m[1] + '_b.jpg', d.url].filter(Boolean)) {
      try {
        const r = await fetch(u, { headers: { 'user-agent': 'wedding-gallery-fetch/1.0' } });
        if (!r.ok) continue;
        const b = Buffer.from(await r.arrayBuffer());
        if (b.length > 12000) { buf = b; break; }
      } catch { /* try the next address */ }
    }
    if (!buf) { failed++; console.log('could not fetch', d.id, d.src || d.url); continue; }
    const tmp = path.join(OUT, d.id + '.tmp');
    fs.writeFileSync(tmp, buf);
    try {
      execFileSync('convert', [tmp + '[0]', '-auto-orient', '-resize', '1400x1400>', '-strip', '-interlace', 'Plane', '-quality', '82', full]);
      execFileSync('convert', [tmp + '[0]', '-auto-orient', '-resize', '480x360^', '-gravity', 'center', '-extent', '480x360', '-strip', '-quality', '76', thumb]);
      got++;
    } catch (e) { failed++; console.log('could not convert', d.id, e.message.split('\n')[0]); }
    fs.rmSync(tmp, { force: true });
    await sleep(250);
  }
  console.log(`${got} downloaded, ${kept} already here, ${failed} failed, ${ideas.length} in the list`);
})();
