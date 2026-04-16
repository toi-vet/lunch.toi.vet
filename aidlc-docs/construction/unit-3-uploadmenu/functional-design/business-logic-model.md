# Business Logic Model — Unit 3: UploadMenu

## Overview

Unit 3 has two distinct flows, each backed by its own API endpoint:

| Flow | Endpoint | Input | Output |
|---|---|---|---|
| Preview | `POST /api/admin/menu/preview` | Raw OCR text | Parsed WeekMenu JSON (not saved) |
| Save | `POST /api/admin/menu` | WeekMenu JSON (edited by admin) | Confirmation |

---

## Flow 1: Parse Preview

### Input
- `ocrText: string` — raw Tesseract.js output from the browser

### Algorithm

```
parseOcrText(text):

  1. NORMALIZE
     lines = text.split('\n')
               .map(trim)
               .filter(nonEmpty)

  2. CLASSIFY LINES
     for each line:
       if isDayHeader(line)     → mark as day boundary, set currentDay
       if isDateLine(line)      → capture for week date derivation
       if currentDay set        → append to dayLines[currentDay]
       otherwise                → discard (preamble / footer text)

  3. PARSE DATE LINE (if found)
     "Datum: 30 Maart tm 03 April"
     or "Datum: 30 Maart t/m 03 April"
     → extract startDay, startMonth, endDay, endMonth
     → map Dutch month names to month numbers
     → build weekStartDate (YYYY-MM-DD), weekEndDate (YYYY-MM-DD)
     → derive weekId via getWeekId(weekStartDate)
     If date line not found → return ParseResult with error; weekId cannot be determined

  4. PARSE DAY SECTIONS
     for each day in DAY_ORDER (only days present in dayLines):
       for each line (with index i as sort_order):
         try ITEM_PATTERN: /^(.+?)\s+(\d+[.,]\d{2})\s*$/
           → name = capture[1].trim()
           → price = parseFloat(capture[2].replace(',', '.'))
           → isVegetarian = /\(v\)/i.test(name)
           → name = name.replace(/\s*\(v\)\s*/gi, '').trim()
           → push MenuItem { name, price, isVegetarian, sortOrder: i }
         else (no price match):
           → treat as note string
           → deduplicate within day
       → push DayMenu { day, items, notes } if items.length > 0 OR notes.length > 0

  5. RETURN ParseResult
     { weekMenu: { weekId, weekStartDate, weekEndDate, days }, parseErrors: [] }
```

### Day Header Detection

```
isDayHeader(line):
  normalized = line.toUpperCase().trim()
  return normalized in { 'MAANDAG', 'DINSDAG', 'WOENSDAG', 'DONDERDAG', 'VRIJDAG' }
  // Also accept with minor OCR noise: leading/trailing punctuation stripped
```

Column order is irrelevant — any day header resets `currentDay` regardless of position. This handles Tesseract interleaving Mon/Tue/Wed (left column) with Thu/Fri (right column) in any order.

### Item Line Pattern

```
Regex: /^(.+?)\s+(\d+[.,]\d{2})\s*$/

Example matches:
  "Asperge soep (v) 1.70"    → name="Asperge soep (v)", price=1.70, veg=true → stored as "Asperge soep"
  "Piccolo ham kaas tomaat 2.18" → name="Piccolo ham kaas tomaat", price=2.18, veg=false
  "Luxe broodje brie (v) 3.16"  → name="Luxe broodje brie", price=3.16, veg=true

Non-matches (→ notes):
  "No-Waste Friday!"
  "Fijn weekend toegewenst!"
  "team Appel catering"
```

### Dutch Month Name Mapping

```
Januari=1, Februari=2, Maart=3, April=4, Mei=5, Juni=6,
Juli=7, Augustus=8, September=9, Oktober=10, November=11, December=12
```

---

## Flow 2: Save Menu

### Input
- `weekMenu: WeekMenu` — the (possibly admin-edited) result from the preview flow

### Algorithm

```
saveMenu(db, weekMenu):

  1. VALIDATE
     - weekMenu.weekId matches /^\d{4}-W\d{2}$/
     - weekMenu.weekStartDate, weekEndDate are valid YYYY-MM-DD dates
     - days array is non-empty
     - each item: name non-empty, price ≥ 0 and ≤ 99.99, isVegetarian is boolean
     - sort_order is a non-negative integer
     if validation fails → throw AppError (400)

  2. UPSERT WEEK
     INSERT OR REPLACE INTO weeks (week_id, week_start, week_end, created_at)
     VALUES (?, ?, ?, ?)

  3. DELETE EXISTING ITEMS (full replace — BR-U03)
     DELETE FROM menu_items WHERE week_id = ?

  4. INSERT NEW ITEMS
     for each day in weekMenu.days:
       for each item in day.items:
         INSERT INTO menu_items (week_id, day, name, price, is_vegetarian, notes, sort_order, created_at)
       for each note (stored as item row with price=0, name='', notes=noteText):
         INSERT INTO menu_items (...)
     // Notes stored as dedicated rows with notes column set

  5. RETURN
     { weekId, weekStartDate, weekEndDate, itemCount }
```

---

## Admin UI State Machine

```
idle
  └── [file selected + OCR started]
        └── processing (Tesseract.js running, progress 0–100%)
              ├── [OCR error]         → error state
              └── [OCR complete]
                    └── POST /api/admin/menu/preview
                          ├── [parse error]       → error state
                          └── [parse success]
                                └── preview/edit state
                                      admin edits items inline (Q5:B)
                                      ├── [Opnieuw clicked]   → idle
                                      └── [Bevestigen clicked]
                                            └── saving (POST /api/admin/menu)
                                                  ├── [save error]    → error state
                                                  └── [save success]  → success state
                                                        └── [Nieuw menu clicked] → idle
```

---

## API Endpoints Added by Unit 3

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/admin/menu/preview` | CF Access | Parse OCR text → return WeekMenu (no DB write) |
| `POST` | `/api/admin/menu` | CF Access | Save WeekMenu to D1 (full replace for week) |
