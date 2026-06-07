# Cloudflare Photo Gallery

A self-hosted photography portfolio built entirely on Cloudflare's free tier. Pure
HTML/CSS/JS frontend deployed to Cloudflare Pages, REST API on Cloudflare Workers,
photos stored in R2, and gallery metadata in D1 (SQLite).

<!-- Screenshot placeholder -->
<!-- ![Gallery screenshot](docs/screenshot.png) -->

## Features

- **Masonry gallery grid** with fullscreen lightbox — keyboard arrows, swipe, and touch
- **Hero slideshow** auto-populated from photos you mark as favorites
- **Admin panel** — create galleries, drag-and-drop upload, set covers, reorder photos
- **In-browser image conversion** — uploads automatically convert JPEG to WebP and generate thumbnails
- **AI-generated captions** via Anthropic Claude Haiku (optional)
- **Dark / light mode** that respects the visitor's system preference
- **Contact form** via Web3Forms — no server required
- **Photo protection** — right-click and drag prevention overlay
- **Responsive** — hamburger navigation, fluid grid, swipe support on mobile
- Everything runs on **Cloudflare's free tier** — no monthly hosting bill

## Architecture

```
                  Visitor / Admin Browser
                          |
              +-----------+-----------+
              |                       |
    Cloudflare Pages           Cloudflare Workers
    (HTML / CSS / JS)          (REST API — /api/*)
              |                       |
              |              +--------+--------+
              |              |                 |
              |           Cloudflare D1    Cloudflare R2
              |           (SQLite DB)     (Photo files)
              |           galleries        *.webp images
              |           images           thumbnails
              |
         js/api.js sets WORKER_URL to point at the Worker
```

The frontend is 100% static — no build step required for deployment. The Worker handles
all data mutations. Photos are converted to WebP in the browser before upload and served
directly from R2's public URL.

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) (`npm install -g wrangler`)
- A free [Cloudflare account](https://cloudflare.com)
- A [GitHub account](https://github.com) (for Cloudflare Pages auto-deploy)
- An [Anthropic API key](https://console.anthropic.com) — optional, only for AI captions

## Quick Start

```bash
git clone https://github.com/dionysis123/cloudflare-photo-gallery.git
cd cloudflare-photo-gallery
./setup.sh
```

`setup.sh` will:
1. Install Node dependencies (`vitest`, `jsdom`)
2. Authenticate with Cloudflare via Wrangler
3. Create your R2 bucket and D1 database (interactive prompts)
4. Apply the database schema
5. Set required Worker secrets
6. Optionally deploy the Worker

After setup, complete the two manual steps and deploy:

```bash
# 1. Point the frontend at your Worker
#    Open js/api.js and update line 7:
#    const WORKER_URL = 'https://your-worker-name.your-subdomain.workers.dev';

# 2. Add your Web3Forms key to contact.html (hidden input, access_key)

# 3. Verify everything works
npm test

# 4. Deploy the frontend to Cloudflare Pages (see SETUP.md Step 8)
```

See [SETUP.md](SETUP.md) for the complete step-by-step deployment walkthrough.

## Configuration

Cloudflare Worker secrets are set via `wrangler secret put`, not a `.env` file.
See [.env.example](.env.example) for the full reference.

| Variable | Required | Where | Description |
|---|---|---|---|
| `ADMIN_PASSWORD` | Yes | `wrangler secret` | Admin panel login password |
| `JWT_SECRET` | Yes | `wrangler secret` | 32+ char random string for signing tokens |
| `PHOTOS_BASE_URL` | Yes | `wrangler secret` | R2 public URL (`https://pub-XXX.r2.dev`) |
| `SITE_ORIGIN` | Yes | `wrangler secret` | Pages URL for CORS lockdown |
| `ANTHROPIC_API_KEY` | No | `wrangler secret` | Enables AI captions in admin panel |
| `WORKER_URL` | Yes | `js/api.js` line 7 | Hardcoded in frontend JS, not a secret |
| Web3Forms key | Yes | `contact.html` | Hidden `access_key` input |

Two values are also required in `worker/wrangler.toml`:
- `bucket_name` — your R2 bucket name
- `database_name` and `database_id` — from `wrangler d1 create`

## Development

```bash
npm install             # Install dev dependencies
npm test                # Run all tests (Vitest + jsdom)
npm run test:watch      # Watch mode
npm run test:coverage   # Coverage report (worker/src instrumented)
npm run build           # Copy static files to dist/ (for Pages upload)
```

Tests cover the Worker API, the lightbox UI, and the public API client. The test suite
uses Vitest with jsdom and does not require a live Cloudflare account.

## Project Structure

```
cloudflare-photo-gallery/
├── index.html              # Homepage: hero slideshow + gallery grid
├── gallery.html            # Dynamic gallery page (renders from URL param)
├── about.html              # About / bio page
├── contact.html            # Contact form (Web3Forms)
├── css/style.css           # All styles — dark theme, responsive, animations
├── js/
│   ├── api.js              # Public API client — set WORKER_URL here
│   ├── app.js              # Homepage logic (slideshow, grid)
│   ├── gallery.js          # Gallery page (masonry layout)
│   ├── lightbox.js         # Fullscreen viewer (keyboard/swipe/touch)
│   └── nav.js              # Navigation and mobile menu
├── admin/                  # Admin panel (JWT-protected)
│   ├── index.html
│   ├── admin.js
│   └── admin.css
├── worker/                 # Cloudflare Worker API backend
│   ├── src/index.js        # Worker entry point — all routes
│   ├── wrangler.toml       # Worker config: name, R2, D1 bindings
│   ├── schema.sql          # D1 database schema
│   └── migrations/         # Incremental schema migrations
├── tests/                  # Vitest test suite
├── setup.sh                # One-command bootstrap
├── SETUP.md                # Full deployment walkthrough
├── CLAUDE.md               # Claude Code context file
└── .env.example            # Secret/config reference
```

## Customization Checklist

- [ ] Update photographer name in all HTML files (`Your Name Photography`)
- [ ] Add your headshot to `images/headshot.jpg`
- [ ] Update bio text in `about.html`
- [ ] Set `WORKER_URL` in `js/api.js` line 7
- [ ] Add your Web3Forms key to `contact.html`
- [ ] Update `worker/wrangler.toml` with your resource names
- [ ] Set all required Worker secrets (see Configuration above)
- [ ] Update `.well-known/security.txt` with your email
- [ ] Update copyright year and name in HTML footers

## Using with Claude Code

This project includes a `CLAUDE.md` that gives Claude Code full context — architecture,
commands, key files, and configuration.

```bash
# Install Claude Code if you haven't already
npm install -g @anthropic-ai/claude-code

# Start Claude Code in the project directory — reads CLAUDE.md automatically
claude
```

## Deployment

### Cloudflare Pages (recommended — free, auto-deploys on push)

1. Push this repo to GitHub
2. [Cloudflare dashboard](https://dash.cloudflare.com) → Workers & Pages → Create → Pages → Connect to Git
3. Select your repository
4. Build command: *(leave blank)*
5. Build output directory: `/` (root)
6. Click **Save and Deploy**

Every push to `main` triggers an automatic redeploy.

### Alternative: Direct Upload

```bash
npm run build           # Creates dist/ with static files
# Then drag-drop dist/ in Cloudflare Pages → Upload Assets
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT — see [LICENSE](LICENSE)
