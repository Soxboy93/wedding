'use strict';
// Builds the 3D ballroom designer into one self-contained HTML file that opens from disk,
// with no server and no internet (fonts fall back to Georgia/system fonts offline).
//
//   npm i --no-save esbuild
//   node scripts/build-ballroom.js            -> dist/ballroom-designer.html
//   node scripts/build-ballroom.js --site     -> dist/ballroom-site/ (index.html, app.js and the photos in packs)
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'public', 'ballroom');
const THREE_DIR = path.join(ROOT, 'public', 'vendor', 'three');
const OUT = path.join(ROOT, 'dist', 'ballroom-designer.html');

// the design the standalone builds open with
const DESIGN = JSON.stringify(JSON.parse(fs.readFileSync(path.join(__dirname, 'designs', 'current.json'), 'utf8'))).replace(/</g, '\\u003c');

const threePlugin = {
  name: 'three',
  setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(THREE_DIR, 'three.module.min.js') }));
    b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.join(THREE_DIR, 'addons', a.path.slice('three/addons/'.length)) }));
  },
};

(async () => {
  const js = await esbuild.build({
    entryPoints: [path.join(APP, 'js', 'main.js')], bundle: true, format: 'esm', minify: true, write: false,
    target: 'es2022', plugins: [threePlugin], legalComments: 'none',
  });
  const code = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const photos = {};
  for (const f of fs.readdirSync(path.join(APP, 'photos')).sort()) {
    photos[f] = `data:image/${f.endsWith('.webp') ? 'webp' : 'jpeg'};base64,` + fs.readFileSync(path.join(APP, 'photos', f)).toString('base64');
  }
  let html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(APP, 'ballroom.css'), 'utf8');
  html = html
    .replace(/<link rel="icon"[^>]*>\n?/, '')
    .replace('<link rel="stylesheet" href="ballroom.css">', () => `<style>${css}</style>`)
    .replace(/<script type="importmap">[\s\S]*?<\/script>\n?/, '')
    .replace('<script type="module" src="js/main.js"></script>', () =>
      `<script>window.BALLROOM_STANDALONE=true;window.BALLROOM_DESIGN=${DESIGN};window.BALLROOM_PHOTOS=${JSON.stringify(photos)};</script>\n<script type="module">${code}</script>`);
  if (process.argv.includes('--site')) {
    const dir = path.join(ROOT, 'dist', 'ballroom-site');
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    // packs of about 3 MB, the catalog that opens first at the front; the page fetches them one after the other once the room is up
    const names = Object.keys(photos).sort((a, b) => (b.startsWith('p') - a.startsWith('p')) || (a < b ? -1 : 1)), packs = [[]];
    let size = 0;
    for (const n of names) { if (size > 3e6) { packs.push([]); size = 0; } packs[packs.length - 1].push(n); size += photos[n].length; }
    packs.forEach((p, i) => fs.writeFileSync(path.join(dir, `photos-${i + 1}.js`), `Object.assign(window.BALLROOM_PHOTOS = window.BALLROOM_PHOTOS || {}, ${JSON.stringify(Object.fromEntries(p.map((n) => [n, photos[n]])))});dispatchEvent(new Event('ballroom-photos'));\n`));
    const loader = `(function () { var i = 0; function next() { if (++i > ${packs.length}) return; var s = document.createElement('script'); s.src = 'photos-' + i + '.js'; s.onload = s.onerror = next; document.body.appendChild(s); } addEventListener('load', function () { setTimeout(next, 50); }); })();`;
    fs.writeFileSync(path.join(dir, 'app.js'), js.outputFiles[0].text);
    let page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8')
      .replace(/<link rel="icon"[^>]*>\n?/, '')
      .replace('<link rel="stylesheet" href="ballroom.css">', () => `<style>${css}</style>`)
      .replace(/<script type="importmap">[\s\S]*?<\/script>\n?/, '')
      .replace('</title>', '</title>\n<meta name="claude:search" content="A 3D ballroom wedding designer: a realistic model of a hotel ballroom where you place and dress dining tables, chairs, a kosha stage, dance floor and decor from a furniture catalog. Walk through the room, switch lighting moods, plan seating and print an order list. Similar to an event floor-plan or banquet layout tool.">')
      .replace('<script type="module" src="js/main.js"></script>', () => `<script>window.BALLROOM_STANDALONE=true;window.BALLROOM_DESIGN=${DESIGN};window.BALLROOM_PACKS=true;${loader}</script>\n<script type="module" src="app.js"></script>`);
    fs.writeFileSync(path.join(dir, 'index.html'), page);
    console.log(`dist/ballroom-site: index.html, app.js (${(js.outputFiles[0].text.length / 1024).toFixed(0)} KB), ${Object.keys(photos).length} photos`);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  console.log(`${path.relative(ROOT, OUT)}: ${(html.length / 1048576).toFixed(1)} MB, ${Object.keys(photos).length} photos`);
})().catch((e) => { console.error(e); process.exit(1); });
