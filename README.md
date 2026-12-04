# imangulov.uk — Daily Games hub + personal site

**Live:** https://imangulov.uk/ (games hub) · https://imangulov.uk/me/ (personal page)

Every GitHub Pages project site of `ImangulovA` is served at
`https://imangulov.uk/<repo>/`. The domain is a Cloudflare Worker that proxies
this Pages site (see `personal_projects/imangulov-uk/README.md`).
The old address `imangulova.github.io` still answers; `migrate.js` moves each
visitor's localStorage over once and then redirects to the same path on
imangulov.uk (`?stay=1` keeps you on the old address).

## What's here

- `index.html` — the Daily Games hub (moved here from the `ImangulovA/games`
  repo, which now only holds redirect stubs). Registry: `GAMES` at the top of
  the `<script>`; it reads each game's per-day localStorage records directly.
- `inspirations.html` — hand-curated list of other people's games (`PICKS`).
- `me/index.html` — personal page: **About**, **Daily Games**,
  **Interview Preparation**, **Projects**.
- `research/` — standalone research pages.
- `migrate.js`, `migrate.html`, `migrate-merge.js` — the one-time progress move
  from `imangulova.github.io` to `imangulov.uk`.
- `cv.md` — CV in Markdown (source of truth).
- `cv.pdf` — exported CV for download.

## How it's built

Plain static HTML/CSS/JS — a single `index.html` with everything inline, in the
same dark/light visual style as my other projects (chvb-stats, tatarchgk). No
framework, no build tooling, nothing leaves the browser.

## Run locally

Just open the file — no build, no dependencies:

```bash
open index.html          # macOS
# or serve it:
python3 -m http.server 8000   # then visit http://localhost:8000
```

## Deploy

This is my **root GitHub Pages site**: repo `ImangulovA/ImangulovA.github.io`,
served at `imangulova.github.io` and, through the Worker, at `imangulov.uk`.
Push to `main` and Pages publishes it.
**Settings → Pages → Source = Deploy from a branch → `main` / root.**

See [../plan.md](../plan.md) for the broader plan (custom domain, future quiz
site).
