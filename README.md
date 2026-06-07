# Cloudflare Photo Gallery

A fast, modern photography portfolio built with pure HTML/CSS/JS and a
Cloudflare Workers backend. Designed to be hosted free on Cloudflare Pages
with R2 for photo storage and D1 for database.

## Project Structure

```
cloudflare-photo-gallery/
├── index.html              # Homepage: hero slideshow + gallery grid
├── gallery.html            # Dynamic gallery page (renders from URL param)
├── about.html              # About / bio page
├── contact.html            # Contact form (Web3Forms)
├── css/
│   └── style.css           # All styles — dark theme, responsive, animations
├── js/
│   ├── api.js              # Public API client — set WORKER_URL here
│   ├── app.js              # Homepage logic (slideshow, grid)
│   ├── gallery.js          # Gallery page (masonry layout)
│   ├── lightbox.js         # Full-screen viewer with keyboard/swipe/touch
│   └── nav.js              # Navigation and mobile menu
├── admin/                  # Admin panel (login-protected)
│   ├── index.html
│   ├── admin.js
│   └── admin.css
├── worker/                 # Cloudflare Worker API backend
│   ├── src/index.js        # Worker entry point
│   ├── wrangler.toml       # Worker configuration
│   ├── schema.sql          # D1 database schema
│   └── migrations/
├── galleries/              # Placeholder images (replace with your photos)
│   ├── alaska/
│   ├── colorado-northern/
│   └── ...
└── images/
    └── headshot.jpg        # Your profile photo (see images/headshot.txt)
```

## Quick Start

See [SETUP.md](SETUP.md) for the full deployment walkthrough.

1. Fork / clone this repo
2. Configure `js/api.js` with your Worker URL
3. Configure `contact.html` with your Web3Forms access key
4. Deploy the Worker: `cd worker && wrangler deploy`
5. Deploy the frontend to Cloudflare Pages

## Features

- Dark / light theme toggle (respects system preference)
- Masonry gallery grid with lightbox (keyboard, swipe, touch)
- Hero slideshow from favorited images
- Admin panel: create galleries, upload photos, set covers, mark favorites
- AI-generated captions via Anthropic Claude Haiku (optional)
- Contact form via Web3Forms (no server required)
- Photo protection overlay (right-click / drag prevention)
- Responsive mobile layout with hamburger navigation

## Deployment

### Cloudflare Pages (recommended — free)
1. Push to GitHub
2. Cloudflare dashboard → Pages → Create Project → Connect repo
3. Build command: (leave blank)
4. Output directory: /
5. Point your domain DNS to Cloudflare (optional)

### Alternative: Direct Upload
1. Zip the project (excluding node_modules, .wrangler, galleries/)
2. Cloudflare → Pages → Upload Assets → drag-drop

---

## Customization Checklist

- [ ] Update photographer name in all HTML files (`Your Name Photography`)
- [ ] Add your headshot to `images/headshot.jpg`
- [ ] Update bio text in `about.html`
- [ ] Set your `WORKER_URL` in `js/api.js`
- [ ] Add your Web3Forms key to `contact.html`
- [ ] Update `wrangler.toml` with your resource names
- [ ] Set Worker secrets: `ADMIN_PASSWORD`, `JWT_SECRET`, `PHOTOS_BASE_URL`
- [ ] Update `.well-known/security.txt` with your email
- [ ] Update copyright year and name in HTML footers
