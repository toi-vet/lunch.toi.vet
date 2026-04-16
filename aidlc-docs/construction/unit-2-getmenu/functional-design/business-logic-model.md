# Business Logic Model — Unit 2: GetMenu

## 1. Week Window Calculation

### Input
- `now: Date` — current UTC date/time (from `new Date()` in the Worker)

### Algorithm
```
dayOfWeek = now.getUTCDay()  // 0=Sunday, 1=Monday, ..., 6=Saturday

IF dayOfWeek === 0 (Sunday) OR dayOfWeek === 6 (Saturday):
  referenceDate = next Monday (now + (8 - dayOfWeek) % 7 days)
ELSE:
  referenceDate = now (Mon–Fri, use today's week)

currentWeekId  = isoWeekId(referenceDate)
upcomingWeekId = isoWeekId(referenceDate + 7 days)
```

### ISO Week ID Formula
```
isoWeekId(date):
  1. Find Thursday of the same ISO week (date + (4 - dayOfWeek + 7) % 7 - 3 days)
  2. year = thursday.getUTCFullYear()
  3. week = Math.ceil(
       (((thursday - new Date(Date.UTC(year, 0, 1))) / 86400000) + 1) / 7
     )
  4. return `${year}-W${String(week).padStart(2, '0')}`
```

**Examples**:
- Monday 2026-03-30 → "2026-W14"
- Friday  2026-04-03 → "2026-W14"
- Saturday 2026-04-04 → roll forward → "2026-W15"
- Sunday  2026-04-05 → roll forward → "2026-W15"

---

## 2. API Request Flow

```
GET /api/menu
│
├── 1. Calculate currentWeekId + upcomingWeekId
├── 2. Query D1: SELECT * FROM menu_items WHERE week_id IN (?, ?)
│         JOIN weeks ON weeks.week_id = menu_items.week_id
│         ORDER BY week_id, day, sort_order
├── 3. Assemble WeekMenu objects from rows
│         Group rows by week_id → day → items
│         Collect notes (rows where is_note = true)  [see domain entities]
├── 4. Build response:
│         { currentWeek: WeekMenu | null, upcomingWeek: WeekMenu | null }
│         null when no rows exist for that week_id
└── 5. Return JSON with Cache-Control: public, max-age=3600
```

---

## 3. D1 Query Strategy

Single parameterized batch query fetching all relevant rows in one round-trip:

```sql
SELECT
  mi.week_id,
  mi.day,
  mi.name,
  mi.price,
  mi.is_vegetarian,
  mi.notes,
  mi.sort_order,
  w.week_start,
  w.week_end
FROM menu_items mi
JOIN weeks w ON w.week_id = mi.week_id
WHERE mi.week_id IN (?, ?)
ORDER BY mi.week_id, mi.day, mi.sort_order
```

The `notes` column on `menu_items` stores day-level notes (e.g. "No Waste Friday"). Items with `name = ''` are treated as note-only rows (no price displayed). See `business-rules.md` BR-06.

**Row-to-WeekMenu assembly** (in-memory, no second query):
```
rows → group by week_id
  → for each week_id, group rows by day (in DAY_ORDER)
    → for each day:
        items = rows where price IS NOT NULL (name + price + isVegetarian)
        notes = rows where notes IS NOT NULL → collect distinct notes strings
  → build WeekMenu { weekId, weekStartDate, weekEndDate, days }
```

---

## 4. Frontend Data Flow

```
Page load
│
├── fetch('/api/menu')
│    ├── Success → render currentWeek (always)
│    │             render upcomingWeek (only if not null)
│    ├── null currentWeek → render empty-state message
│    └── fetch error → render error-state message
│
└── No user interactions required (read-only page)
```

The frontend is static HTML + vanilla JS. No framework, no bundler. The JS file is a single ES module loaded with `<script type="module">`.
