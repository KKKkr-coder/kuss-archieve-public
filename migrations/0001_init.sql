-- Kuss's Archive D1 Schema (v1)
-- 所有站点文字、图片、背景、栏目与文章均可由后端管理界面编辑

CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sections (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  vol INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  since TEXT NOT NULL DEFAULT '2026',
  art TEXT NOT NULL DEFAULT 'orbit',
  cover_image_url TEXT,
  paper TEXT NOT NULL DEFAULT '#EFE6D6',
  ink TEXT NOT NULL DEFAULT '#1C1B19',
  accent TEXT NOT NULL DEFAULT '#2140A8',
  accent2 TEXT,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sections_published_order
  ON sections (status, sort_order ASC);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  section_id TEXT NOT NULL,
  title TEXT NOT NULL,
  kicker TEXT,
  date TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT,
  preview_page_1 TEXT NOT NULL DEFAULT '',
  preview_page_2 TEXT NOT NULL DEFAULT '',
  body_markdown TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_posts_published_date
  ON posts (status, date DESC);

CREATE INDEX IF NOT EXISTS idx_posts_section_date
  ON posts (section_id, date DESC);
