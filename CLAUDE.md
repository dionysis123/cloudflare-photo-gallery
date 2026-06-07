# cloudflare-photo-gallery

**Stack:** HTML/CSS/JS + Cloudflare Workers + R2 + D1 (SQLite) | **Tests:** Vitest (jsdom)

## What

Self-hosted photography portfolio on Cloudflare's free tier. Static frontend on Pages,
REST API on Workers, photos in R2, metadata in D1. Includes a lightbox gallery,
drag-and-drop admin panel, AI captions via Anthropic, and a contact form via Web3Forms.

## Quick Start

```bash
./setup.sh                      # First-time setup (installs deps, checks tools)
npm test                        # Run all tests
npm run test:coverage           # Coverage report (worker/src only)
npm run build                   # Copy static files to dist/
```

## Commands

```bash
# Dependencies
npm install                     # Install dev dependencies (vitest, jsdom)

# Testing
npm test                        # Run tests once
npm run test:watch              # Watch mode
npm run test:coverage           # Coverage (v8, worker/src instrumented)

# Build & Deploy
npm run build                   # Copy static assets → dist/
cd worker && wrangler deploy    # Deploy Worker API
wrangler d1 execute your-db --file=worker/schema.sql   # Init DB schema

# Wrangler secrets (run from project root or worker/)
wrangler secret put ADMIN_PASSWORD
wrangler secret put JWT_SECRET
wrangler secret put PHOTOS_BASE_URL
wrangler secret put SITE_ORIGIN
wrangler secret put ANTHROPIC_API_KEY   # Optional

# Useful wrangler commands
wrangler tail                   # Stream live Worker logs
wrangler secret list            # List configured secrets
wrangler d1 list                # List D1 databases
wrangler r2 bucket list         # List R2 buckets
```

## Architecture

```
cloudflare-photo-gallery/
├── index.html / gallery.html / about.html / contact.html  # Static pages
├── css/style.css               # All styles (dark theme, responsive)
├── js/
│   ├── api.js                  # Public API client — set WORKER_URL here
│   ├── app.js                  # Homepage: slideshow + gallery grid
│   ├── gallery.js              # Gallery page: masonry layout
│   ├── lightbox.js             # Fullscreen viewer (keyboard/swipe/touch)
│   └── nav.js                  # Navigation + mobile menu
├── admin/                      # Admin panel (JWT-protected)
│   ├── index.html
│   ├── admin.js                # Upload, manage galleries/photos
│   └── admin.css
├── worker/
│   ├── src/index.js            # Worker entry point — all API routes
│   ├── wrangler.toml           # Worker config: name, R2, D1 bindings
│   ├── schema.sql              # D1 table definitions (galleries, images)
│   └── migrations/             # Incremental schema migrations
├── tests/                      # Vitest test suite
├── wrangler.toml               # Root config (Pages assets → dist/)
└── .env.example                # Secret/config reference
```

Browser fetches `js/api.js` → Worker at `WORKER_URL` → D1 for metadata + R2 URLs for photos.
Admin panel uploads convert JPEG to WebP in-browser, then POST to `/api/admin/upload` → R2.
JWT tokens are signed with `JWT_SECRET` and expire after 24 hours.

## Key Files

```
worker/src/index.js     Worker API — auth, galleries CRUD, upload, AI captions
worker/wrangler.toml    Update: name, bucket_name, database_name, database_id
worker/schema.sql       D1 schema — run once to initialize the database
js/api.js               Update WORKER_URL (line 7) to your deployed Worker URL
contact.html            Update Web3Forms access_key hidden input
tests/worker.test.js    Comprehensive Worker unit tests
tests/lightbox.test.js  Lightbox keyboard/swipe behavior tests
```

## Configuration

Secrets are set via `wrangler secret put`, not `.env`. See `.env.example` for all values.

| Variable | Required | Description |
|---|---|---|
| `ADMIN_PASSWORD` | Yes | Admin panel login password |
| `JWT_SECRET` | Yes | 32+ char random string (`openssl rand -base64 32`) |
| `PHOTOS_BASE_URL` | Yes | R2 public URL, e.g. `https://pub-XXX.r2.dev` |
| `SITE_ORIGIN` | Yes | Your Pages URL for CORS lockdown |
| `ANTHROPIC_API_KEY` | No | Enables AI captions in admin panel |
| `WORKER_URL` in `js/api.js` | Yes | Hardcoded in frontend, not a secret |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). All tests must pass before submitting a PR.
