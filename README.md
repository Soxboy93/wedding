# Yazan & Jude — wedding planner

A private web app for planning a wedding in Jordan: a budget checklist with a cost box for every item,
quote comparison per vendor, and a hotel section where each hotel takes up to three menu uploads.
Claude reads the uploaded menus and writes a comparative study with a recommendation.

- `server.js` — HTTP server, logins, JSON storage, uploads (no framework)
- `analysis.js` — menu reading and comparison through the Anthropic API
- `seed.js` — the starting checklist of what a Jordanian wedding usually includes
- `public/` — the interface (plain HTML, CSS and JavaScript)
- `public/ballroom/` — the 3D designer for the Grand Ballroom at Grand Hyatt Amman (see below)

## Ballroom 3D designer

Open `/wedding/ballroom/` (or the **Ballroom 3D** link in the planner). It is a realistic 3D model of
the Grand Ballroom (Iris, Jasmine and Orchid, 39.8 × 22.4 m, measured from the hotel's CAD layout of
28 Sep 2022) furnished from the We Plan 2026 catalog: every photo in the catalog is a piece you can place.

- 3D orbit view, floor plan from above, and walk-through at eye height; Bright / Evening / Dance lighting.
- Drag catalog photos onto the floor; click a piece to move, rotate, resize, recolour or swap it.
- Dining tables carry a full setting: seats, chairs, cloth, runner, show plate, glasses, centerpiece,
  flowers, napkins and cutlery — one table or all tables at once.
- Auto layout for a guest count, seating plan from the planner's guest list, order list with catalog
  pages (CSV / print), high-resolution photos, several saved designs (shared through the server when signed in).
- The ceiling height is not on the plans: it defaults to 6 m and can be changed in ⚙ Settings.

Code: `js/room.js` (the hall), `js/models.js` (procedural furniture), `js/catalog.js` (photo → model
mapping), `js/editor.js` (design data, undo, auto layout), `js/scene.js` (rendering), `js/main.js` (UI).
Three.js r180 is vendored in `public/vendor/three/`. Designs are stored in `data/ballroom.json`.

A single offline file (opens from disk, no server) can be built with
`npm i --no-save esbuild && node scripts/build-ballroom.js` → `dist/ballroom-designer.html`.

## Run

```bash
npm install
node server.js
```

The Anthropic API key for the menu study is entered inside the app (or set `ANTHROPIC_API_KEY`).

Opens on `http://127.0.0.1:8790/wedding/`. On first start it creates the two accounts (`yazan`, `jude`)
and writes their starting passwords to `data/initial-passwords.txt`. Everything the app stores lives in `data/`.

Environment: `PORT`, `HOST`, `BASE_PATH` (default `/wedding`), `PUBLIC_HOST` (a domain served at its root; other addresses redirect to it), `DATA_DIR`, `MODEL`, `ANTHROPIC_API_KEY`.
`deploy/wedding.service` is the systemd unit used on the server.
