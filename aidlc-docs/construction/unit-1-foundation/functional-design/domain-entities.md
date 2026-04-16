# Domain Entities — Unit 1: Foundation

## Shared Type Definitions
_Defined in `src/worker/shared/types.ts` — used by all feature slices._

---

### Env
CF Worker environment bindings injected by the Cloudflare runtime.

```typescript
interface Env {
  DB: D1Database           // Cloudflare D1 binding (name: "DB" in wrangler.toml)
  RATE_LIMITER: RateLimit  // CF Workers Rate Limiter binding
  ALLOWED_ORIGIN: string   // e.g. "https://lunch.toi.vet"
  ENVIRONMENT: string      // "production" | "development"
}
```

---

### WeekMenu
A complete week's menu. Top-level entity returned by the API and stored in D1.

```typescript
interface WeekMenu {
  weekId: string        // "2026-W14" — ISO week identifier
  weekStartDate: string // "2026-03-30" — Monday of the week
  weekEndDate: string   // "2026-04-03" — Friday of the week
  days: DayMenu[]       // Ordered Mon→Fri; days with no items may be omitted
}
```

---

### DayMenu
All menu entries for one day of the week.

```typescript
interface DayMenu {
  day: DayOfWeek   // "maandag" | "dinsdag" | "woensdag" | "donderdag" | "vrijdag"
  items: MenuItem[]
  notes: string[]  // Special notes for the day, e.g. "No Waste Friday", "Appel catering"
}
```

---

### MenuItem
A single item on the menu.

```typescript
interface MenuItem {
  name: string          // Display name — (v) already stripped
  price: number         // Price in euros, e.g. 1.70
  isVegetarian: boolean // true if original OCR line contained "(v)"
}
```

---

### DayOfWeek
```typescript
type DayOfWeek =
  | 'maandag'
  | 'dinsdag'
  | 'woensdag'
  | 'donderdag'
  | 'vrijdag'

// Canonical order for display/sort
const DAY_ORDER: DayOfWeek[] = [
  'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag'
]
```

---

### ParseResult
Returned by `upload-menu/parser.ts`. Either a successfully parsed `WeekMenu` or a list of errors.

```typescript
interface ParseResult {
  success: boolean
  weekMenu?: WeekMenu    // Present when success = true
  errors?: ParseError[]  // Present when success = false (or partial parse)
}

interface ParseError {
  line: number    // 1-based line number in the original OCR text
  rawText: string // Original line content
  reason: string  // Human-readable explanation of why parsing failed
}
```

---

## D1 Database Schema
_Defined in `src/worker/shared/db/schema.sql`._

```sql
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
  name          TEXT    NOT NULL CHECK (length(name) > 0),
  price         REAL    NOT NULL CHECK (price >= 0),
  is_vegetarian INTEGER NOT NULL DEFAULT 0 CHECK (is_vegetarian IN (0, 1)),
  notes         TEXT,
  sort_order    INTEGER NOT NULL CHECK (sort_order >= 0),
  created_at    TEXT    NOT NULL
);

-- Index to speed up the common query: fetch all items for a set of week_ids
CREATE INDEX IF NOT EXISTS idx_menu_items_week_day
  ON menu_items (week_id, day, sort_order);
```

### Entity Relationships
```
weeks (1) ──< menu_items (many)
  week_id (PK)     week_id (FK, CASCADE DELETE)
  week_start        day
  week_end          name
  created_at        price
                    is_vegetarian
                    notes
                    sort_order
                    created_at
```
