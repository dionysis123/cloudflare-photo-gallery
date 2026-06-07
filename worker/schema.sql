-- Cloudflare Photo Gallery — D1 Database Schema
-- Run: wrangler d1 execute your-d1-database-name --file=schema.sql

CREATE TABLE IF NOT EXISTS galleries (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL,
  cover_image_id TEXT,
  sort_order  INTEGER DEFAULT 0,
  created_at  TEXT DEFAULT (datetime('now')),
  updated_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS images (
  id          TEXT PRIMARY KEY,
  gallery_id  TEXT NOT NULL REFERENCES galleries(id) ON DELETE CASCADE,
  alt_text    TEXT DEFAULT '',
  favorite    INTEGER DEFAULT 0,
  sort_order  INTEGER DEFAULT 0,
  width       INTEGER DEFAULT 0,
  height      INTEGER DEFAULT 0,
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_images_gallery ON images(gallery_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_images_favorites ON images(favorite) WHERE favorite = 1;
