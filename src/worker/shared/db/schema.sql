-- Weeks table: one row per uploaded weekly menu
CREATE TABLE IF NOT EXISTS weeks (
  week_id     TEXT PRIMARY KEY CHECK (week_id GLOB '[0-9][0-9][0-9][0-9]-W[0-9][0-9]'),
  week_start  TEXT NOT NULL,   -- ISO date "YYYY-MM-DD"
  week_end    TEXT NOT NULL,   -- ISO date "YYYY-MM-DD"
  created_at  TEXT NOT NULL    -- ISO timestamp
);

-- Menu items table: one row per item per day
CREATE TABLE IF NOT EXISTS menu_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  week_id       TEXT    NOT NULL REFERENCES weeks(week_id) ON DELETE CASCADE,
  day           TEXT    NOT NULL CHECK (day IN ('maandag','dinsdag','woensdag','donderdag','vrijdag')),
  name          TEXT    NOT NULL,
  price         REAL    NOT NULL CHECK (price >= 0),
  is_vegetarian INTEGER NOT NULL DEFAULT 0 CHECK (is_vegetarian IN (0, 1)),
  notes         TEXT,
  sort_order    INTEGER NOT NULL CHECK (sort_order >= 0),
  created_at    TEXT    NOT NULL
);

-- Index to speed up the common query: fetch all items for a set of week_ids
CREATE INDEX IF NOT EXISTS idx_menu_items_week_day
  ON menu_items (week_id, day, sort_order);
