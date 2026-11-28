# Yazan & Jude — wedding planner

A private web app for planning a wedding in Jordan: a budget checklist with a cost box for every item,
quote comparison per vendor, and a hotel section where each hotel takes up to three menu uploads.
Claude reads the uploaded menus and writes a comparative study with a recommendation.

- `server.js` — HTTP server, logins, JSON storage, uploads (no framework)
- `analysis.js` — menu reading and comparison through the Anthropic API
- `seed.js` — the starting checklist of what a Jordanian wedding usually includes
- `public/` — the interface (plain HTML, CSS and JavaScript)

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
