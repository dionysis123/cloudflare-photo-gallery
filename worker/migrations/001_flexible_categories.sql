-- Migration 001: Remove hardcoded category constraint
-- Allows any category text (new locations, custom areas, etc.)
--
-- Run: wrangler d1 execute your-d1-database-name --file=worker/migrations/001_flexible_categories.sql

PRAGMA foreign_keys = OFF;

CREATE TABLE galleries_new (
  id             TEXT PRIMARY KEY,
  title          TEXT NOT NULL,
  category       TEXT NOT NULL,
  cover_image_id TEXT,
  sort_order     INTEGER DEFAULT 0,
  created_at     TEXT DEFAULT (datetime('now')),
  updated_at     TEXT DEFAULT (datetime('now'))
);

INSERT INTO galleries_new SELECT * FROM galleries;
DROP TABLE galleries;
ALTER TABLE galleries_new RENAME TO galleries;

PRAGMA foreign_keys = ON;
