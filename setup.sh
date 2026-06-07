#!/usr/bin/env bash
set -euo pipefail

# cloudflare-photo-gallery — First-time setup
# Usage: ./setup.sh
#
# This script installs dependencies and walks you through the
# one-time Cloudflare resource creation steps.
# Full deployment walkthrough: SETUP.md

echo "=== cloudflare-photo-gallery Setup ==="
echo ""

# ── Prerequisites ─────────────────────────────────────────────────
echo "Checking prerequisites..."

command -v node >/dev/null 2>&1 || { echo "Error: Node.js is required (v18+). Install from https://nodejs.org/"; exit 1; }
node -e "process.exit(parseInt(process.version.slice(1)) < 18 ? 1 : 0)" || {
  echo "Error: Node.js v18 or higher is required. Current: $(node --version)"
  exit 1
}

command -v npm >/dev/null 2>&1 || { echo "Error: npm is required. Install from https://nodejs.org/"; exit 1; }

if ! command -v wrangler >/dev/null 2>&1; then
  echo ""
  echo "Wrangler CLI not found. Installing globally..."
  npm install -g wrangler
  echo "Wrangler installed."
fi

echo "  Node.js: $(node --version)"
echo "  npm:     $(npm --version)"
echo "  wrangler: $(wrangler --version 2>&1 | head -1)"
echo ""

# ── Node dependencies ──────────────────────────────────────────────
echo "Installing Node dependencies..."
npm install
echo "Dependencies installed."
echo ""

# ── Wrangler login ────────────────────────────────────────────────
echo "Checking Wrangler authentication..."
if ! wrangler whoami >/dev/null 2>&1; then
  echo "Not logged in. Opening browser to authenticate with Cloudflare..."
  wrangler login
else
  echo "  Authenticated with Cloudflare."
fi
echo ""

# ── Cloudflare resource setup ─────────────────────────────────────
echo "=== Cloudflare Resource Setup ==="
echo ""
echo "You will need to create three Cloudflare resources:"
echo "  1. R2 bucket   — stores your photo files"
echo "  2. D1 database — stores gallery/image metadata"
echo "  3. Worker      — the API backend"
echo ""
echo "If you have already created these, you can skip the prompts below."
echo ""

# R2 bucket
read -r -p "R2 bucket name (e.g. my-photos): " R2_BUCKET
if [ -n "$R2_BUCKET" ]; then
  echo "Creating R2 bucket: $R2_BUCKET"
  wrangler r2 bucket create "$R2_BUCKET" || echo "  (Bucket may already exist — continuing)"
  echo ""
  echo "  Next: enable public access for this bucket in the Cloudflare dashboard:"
  echo "  dash.cloudflare.com -> R2 -> $R2_BUCKET -> Settings -> Public Access -> Allow Access"
  echo "  Copy the public URL (https://pub-XXX.r2.dev) — you will need it below."
  echo ""

  # Update R2 bucket name in worker/wrangler.toml
  sed -i.bak \
    -e "s/bucket_name = \"your-r2-bucket-name\"/bucket_name = \"$R2_BUCKET\"/" \
    worker/wrangler.toml
  rm -f worker/wrangler.toml.bak
  echo "  worker/wrangler.toml: R2 bucket name updated."
fi

# D1 database
read -r -p "D1 database name (e.g. my-gallery): " D1_NAME
if [ -n "$D1_NAME" ]; then
  echo "Creating D1 database: $D1_NAME"
  D1_OUTPUT=$(wrangler d1 create "$D1_NAME" 2>&1 || true)
  echo "$D1_OUTPUT"
  D1_ID=$(echo "$D1_OUTPUT" | grep -o 'database_id = "[^"]*"' | cut -d'"' -f2 || true)

  if [ -n "$D1_ID" ]; then
    echo ""
    echo "  D1 database ID: $D1_ID"
    echo "  Updating worker/wrangler.toml..."
    sed -i.bak \
      -e "s/database_name = \"your-d1-database-name\"/database_name = \"$D1_NAME\"/" \
      -e "s/database_id = \"YOUR_D1_DATABASE_ID\"/database_id = \"$D1_ID\"/" \
      worker/wrangler.toml
    rm -f worker/wrangler.toml.bak
    echo "  worker/wrangler.toml updated."
  else
    echo ""
    echo "  Could not auto-detect the database ID."
    echo "  Manually copy the database_id from the output above into worker/wrangler.toml."
  fi

  echo ""
  echo "Applying D1 schema..."
  wrangler d1 execute "$D1_NAME" --file=worker/schema.sql
  echo "  Schema applied."
  echo ""
fi

# Worker name
read -r -p "Worker name (e.g. my-gallery-api): " WORKER_NAME
if [ -n "$WORKER_NAME" ]; then
  sed -i.bak \
    -e "s/name = \"your-worker-name\"/name = \"$WORKER_NAME\"/" \
    worker/wrangler.toml
  rm -f worker/wrangler.toml.bak
  echo "  worker/wrangler.toml: worker name updated."
fi
echo ""

# ── Worker secrets ────────────────────────────────────────────────
echo "=== Worker Secrets ==="
echo ""
echo "Set required secrets (press Ctrl+C to skip any optional one):"
echo ""

echo "ADMIN_PASSWORD — your admin panel login password:"
wrangler secret put ADMIN_PASSWORD || true
echo ""

echo "JWT_SECRET — random 32+ char string (generate with: openssl rand -base64 32):"
wrangler secret put JWT_SECRET || true
echo ""

echo "PHOTOS_BASE_URL — your R2 public URL (e.g. https://pub-XXX.r2.dev):"
wrangler secret put PHOTOS_BASE_URL || true
echo ""

echo "SITE_ORIGIN — your Cloudflare Pages URL (e.g. https://your-project.pages.dev):"
wrangler secret put SITE_ORIGIN || true
echo ""

echo "ANTHROPIC_API_KEY — optional, enables AI captions (press Ctrl+C to skip):"
wrangler secret put ANTHROPIC_API_KEY || true
echo ""

# ── Deploy Worker ─────────────────────────────────────────────────
read -r -p "Deploy the Worker now? [y/N]: " DEPLOY_NOW
if [[ "$DEPLOY_NOW" =~ ^[Yy]$ ]]; then
  echo "Deploying Worker..."
  (cd worker && wrangler deploy)
  echo ""
  echo "Worker deployed. Copy the Worker URL printed above."
  echo "Open js/api.js and set WORKER_URL on line 7 to your Worker URL."
fi

echo ""
echo "=== Setup complete! ==="
echo ""
echo "Remaining steps:"
echo "  1. Set WORKER_URL in js/api.js (line 7) to your Worker URL"
echo "  2. Add your Web3Forms key to contact.html (hidden access_key input)"
echo "  3. Run: npm test       (verify all tests pass)"
echo "  4. Deploy to Cloudflare Pages (see SETUP.md Step 8)"
echo "  5. Access admin at: https://your-project.pages.dev/admin/"
echo ""
echo "Full walkthrough: SETUP.md"
echo "Claude Code context: CLAUDE.md"
echo ""
