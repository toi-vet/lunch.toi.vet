# Business Logic Model — Unit: edit-menu

## Overview

Four operations, all admin-only:

| Operation | Endpoint | Input | Output |
|---|---|---|---|
| List weeks | `GET /api/admin/history` | `?page=N` | Paginated week summaries |
| Get week | `GET /api/admin/history/:weekId` | weekId path param | Full WeekMenu |
| Update week | `PUT /api/admin/history/:weekId` | WeekMenu body | Confirmation |
| Delete week | `DELETE /api/admin/history/:weekId` | weekId path param | Confirmation |

---

## Flow 1: List Weeks (Paginated)

### Input
- `page: number` — query param, default 1, min 1

### Algorithm

```
listWeeks(db, page):

  1. VALIDATE
     page = max(1, parseInt(page) || 1)
     limit = 10
     offset = (page - 1) * limit

  2. FETCH TOTAL
     SELECT COUNT(*) as total FROM weeks

  3. FETCH PAGE
     SELECT w.week_id, w.week_start, w.week_end,
            COUNT(mi.id) as item_count
     FROM weeks w
     LEFT JOIN menu_items mi ON mi.week_id = w.week_id
                             AND mi.name != ''   -- exclude note-only rows
     GROUP BY w.week_id
     ORDER BY w.week_id DESC
     LIMIT 10 OFFSET offset

  4. RETURN
     {
       weeks: [{ weekId, weekStart, weekEnd, itemCount }],
       total: number,
       page: number,
       hasMore: (offset + limit) < total
     }
```

---

## Flow 2: Get Week

### Input
- `weekId: string` — path param (e.g. "2026-W14")

### Algorithm

```
getWeek(db, weekId):

  1. VALIDATE weekId format: /^\d{4}-W\d{2}$/
     if invalid → throw AppError(400, "Invalid week ID format")

  2. FETCH WEEK
     SELECT week_id, week_start, week_end
     FROM weeks WHERE week_id = ?
     if not found → throw AppError(404, "Week not found")

  3. FETCH ITEMS
     SELECT day, name, price, is_vegetarian, notes, sort_order
     FROM menu_items
     WHERE week_id = ?
     ORDER BY day, sort_order

  4. RECONSTRUCT WeekMenu
     Group rows by day (DAY_ORDER).
     For each row:
       if name == '' AND notes IS NOT NULL → treat as note string
       else → MenuItem { name, price, isVegetarian: is_vegetarian === 1 }
     Build DayMenu[] preserving day order.

  5. RETURN WeekMenu { weekId, weekStartDate, weekEndDate, days }
```

---

## Flow 3: Update Week

### Input
- `weekId: string` — path param
- `weekMenu: WeekMenu` — request body (admin-edited)

### Algorithm

```
updateWeek(db, weekId, weekMenu):

  1. VALIDATE path param weekId matches /^\d{4}-W\d{2}$/
  2. VALIDATE body weekMenu.weekId === path weekId
     (prevents silently updating wrong week)
  3. VALIDATE weekMenu — same rules as upload-menu save (BR-E03)
  4. CHECK week exists: SELECT 1 FROM weeks WHERE week_id = ?
     if not found → throw AppError(404, "Week not found")

  5. UPSERT WEEK row (week_start, week_end, created_at unchanged)
     UPDATE weeks SET week_start=?, week_end=? WHERE week_id=?

  6. DELETE existing items
     DELETE FROM menu_items WHERE week_id = ?

  7. INSERT new items (identical to upload-menu command.ts)
     for each day in weekMenu.days:
       for each item → INSERT menu_items row
       for each note → INSERT note row (name='', price=0)

  8. RETURN { weekId, weekStartDate, weekEndDate, itemCount }
```

---

## Flow 4: Delete Week

### Input
- `weekId: string` — path param

### Algorithm

```
deleteWeek(db, weekId):

  1. VALIDATE weekId format: /^\d{4}-W\d{2}$/
     if invalid → throw AppError(400, "Invalid week ID format")

  2. CHECK week exists: SELECT 1 FROM weeks WHERE week_id = ?
     if not found → throw AppError(404, "Week not found")

  3. DELETE week
     DELETE FROM weeks WHERE week_id = ?
     (menu_items cascade-deleted via FK ON DELETE CASCADE)

  4. RETURN { weekId, deleted: true }
```

---

## Editor Extraction — editor.js

The following functions are extracted from `admin.js` into a shared `editor.js` module so that both `admin.js` and `history.js` can import them:

| Function | Description |
|---|---|
| `nameImpliesVegetarian(name)` | Regex check for veg/vegetarisch/veganistisch keywords |
| `renderDaySection(dayMenu)` | Builds the editable day card DOM element |
| `renderItemRow(item)` | Builds a single editable item row |
| `collectEditedMenu(weekMeta)` | Reads DOM, validates, and returns a WeekMenu |
| `escapeHtml(s)` | HTML-escapes a string for safe attribute injection |

`admin.js` is updated to import these from `editor.js` instead of defining them inline.

---

## Frontend State Machine — history.js

```
list (initial state)
  ├── [page loads]       → fetch /api/admin/history?page=1 → populate list
  ├── [load more]        → fetch next page → append to list
  ├── [week clicked]     → fetch /api/admin/history/:weekId → editing state
  └── [delete clicked]   → confirm() prompt
        ├── [cancelled]  → stay in list
        └── [confirmed]  → DELETE /api/admin/history/:weekId
              ├── [error]   → show inline error on week row
              └── [success] → remove week row from list

editing
  ├── [back clicked]   → list state (list data preserved, no re-fetch needed)
  ├── [save clicked]   → collectEditedMenu() → validate
        ├── [invalid]  → show validation errors inline
        └── [valid]    → PUT /api/admin/history/:weekId → saving state

saving
  ├── [error]   → editing state (show error banner above editor)
  └── [success] → list state + success flash message
```
