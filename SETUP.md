# Deployment Setup Guide — Cloudflare Photo Gallery

This guide walks you through deploying the full stack to Cloudflare from scratch.
Everything runs on the free tier.

---

## What You're Deploying

| Part | Service | What It Does |
|------|---------|--------------|
| Static site | Cloudflare Pages | Hosts HTML/CSS/JS |
| API backend | Cloudflare Workers | Handles gallery data + uploads |
| Database | Cloudflare D1 | Stores gallery/image metadata |
| Photo storage | Cloudflare R2 | Stores photo files |

---

## Prerequisites

- [Node.js](https://nodejs.org/) installed (v18+)
- A [Cloudflare account](https://cloudflare.com) (free)
- A [GitHub account](https://github.com) (for Pages auto-deploy)
- Your site code pushed to a GitHub repository

---

## Step 1 — Install Wrangler and Log In

```bash
npm install -g wrangler
wrangler login
```

This opens a browser to authenticate with your Cloudflare account.

---

## Step 2 — Create the R2 Photo Bucket

Choose a bucket name (e.g. `my-photos`) and run:

```bash
wrangler r2 bucket create your-r2-bucket-name
```

Then enable public access:
1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) → **R2** → **your-r2-bucket-name** → **Settings**
2. Under **Public Access**, click **Allow Access**
3. Copy the public URL — it looks like: `https://pub-XXXXXXXXXXXX.r2.dev`

Save that URL — you'll need it in Step 5.

---

## Step 3 — Create the D1 Database

Choose a database name (e.g. `my-gallery`) and run:

```bash
wrangler d1 create your-d1-database-name
```

This prints output like:
```
[[d1_databases]]
binding = "DB"
database_name = "your-d1-database-name"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

Copy the `database_id` value and paste it into `worker/wrangler.toml`:
```toml
[[d1_databases]]
binding = "DB"
database_name = "your-d1-database-name"
database_id = "PASTE_YOUR_ID_HERE"   # <- update this line
```

Also update the `name` and `bucket_name` fields at the top of `worker/wrangler.toml`.

Then run the schema to create the tables:
```bash
wrangler d1 execute your-d1-database-name --file=worker/schema.sql
```

---

## Step 4 — Deploy the Worker

```bash
cd worker
wrangler deploy
```

After deploying, Wrangler prints your Worker URL:
```
https://your-worker-name.YOUR_SUBDOMAIN.workers.dev
```

Save that URL.

---

## Step 5 — Set Worker Secrets

Run each of these and type/paste the value when prompted:

```bash
wrangler secret put ADMIN_PASSWORD
# Enter the password you want for the admin panel

wrangler secret put JWT_SECRET
# Enter any random string of 32+ characters
# You can generate one: openssl rand -base64 32

wrangler secret put PHOTOS_BASE_URL
# Enter your R2 public URL from Step 2
# Example: https://pub-XXXXXXXXXXXX.r2.dev

wrangler secret put SITE_ORIGIN
# Enter your Cloudflare Pages URL (e.g. https://your-project.pages.dev)
# Or your custom domain once live

wrangler secret put ANTHROPIC_API_KEY
# Optional — only needed for AI captions
# Get one at: https://console.anthropic.com
# Skip this if you don't want AI captions (just press Ctrl+C and skip)
```

---

## Step 6 — Update the Frontend API URL

Open `js/api.js` and update line 7:

```javascript
const WORKER_URL = 'https://your-worker-name.YOUR_SUBDOMAIN.workers.dev';
//                  ^ replace with your actual Worker URL from Step 4
```

Save the file and commit + push to GitHub.

---

## Step 7 — Configure the Contact Form

Open `contact.html` and update the Web3Forms access key:

```html
<input type="hidden" name="access_key" value="YOUR_WEB3FORMS_ACCESS_KEY">
```

Get a free key at [web3forms.com](https://web3forms.com), then set domain
restrictions in your Web3Forms dashboard to prevent unauthorized use.

---

## Step 8 — Deploy the Site to Cloudflare Pages

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create**
2. Choose **Pages** → **Connect to Git**
3. Select your GitHub repository
4. Configure the build:
   - **Framework preset**: None
   - **Build command**: *(leave blank)*
   - **Build output directory**: `/` (root)
5. Click **Save and Deploy**

Cloudflare Pages will deploy automatically on every push to `main`.

Your site will be live at: `https://YOUR_PROJECT_NAME.pages.dev`

---

## Step 9 — Access the Admin Panel

Go to: `https://YOUR_PROJECT_NAME.pages.dev/admin/`

Log in with the `ADMIN_PASSWORD` you set in Step 5.

From the admin panel you can:
- Create galleries (Landscape / Underwater / Theme categories)
- Upload photos (drag-and-drop; auto-converts to WebP, creates thumbnails)
- Generate AI captions with Claude Haiku
- Set cover images, reorder photos, mark favorites
- Delete galleries or individual photos

---

## Photo Upload Tips

**Recommended Lightroom export settings:**
- Format: JPEG
- Quality: 85
- Color Space: sRGB
- Resize: Long Edge = 2400px, Resolution = 72

The admin panel handles everything after export:
- Converts JPEG → WebP automatically in the browser
- Creates a 2400px display version and 900px thumbnail
- Both are uploaded to R2

There is no strict size requirement — the admin panel resizes on upload — but starting from 2400px gives you full quality without unnecessarily large uploads.

---

## Custom Domain (Optional)

To use your own domain (e.g. `yourdomain.com`):
1. Add your domain to Cloudflare (free — change your DNS nameservers)
2. Go to **Workers & Pages** → your Pages project → **Custom Domains**
3. Add your domain and follow the prompts

For the Worker API, you can optionally add a custom route:
- Go to **Workers & Pages** → your Worker → **Triggers** → **Custom Domains**
- Add something like `api.yourdomain.com`
- Then update `WORKER_URL` in `js/api.js` to match

---

## Troubleshooting

**Site loads but galleries are empty**
- Check browser console for errors
- Confirm `WORKER_URL` in `js/api.js` matches your deployed Worker URL exactly
- Confirm the Worker is deployed: `wrangler tail` shows live logs

**Admin login fails**
- Confirm `ADMIN_PASSWORD` secret is set: `wrangler secret list`
- Secrets are case-sensitive

**Photos not showing after upload**
- Check that R2 public access is enabled (Step 2)
- Confirm `PHOTOS_BASE_URL` secret matches your R2 public URL exactly (no trailing slash)

**Worker deploy fails**
- Make sure `database_id` is filled in `worker/wrangler.toml`
- Run `wrangler d1 list` to confirm the database exists
