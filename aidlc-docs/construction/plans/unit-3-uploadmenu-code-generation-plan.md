# Code Generation Plan — Unit 3: UploadMenu

## Unit Context

- **Unit name**: unit-3-uploadmenu
- **Feature**: Admin menu upload — OCR text parsing + D1 write
- **Workspace root**: `D:/repos/topicus/lunch.toi.vet`
- **Code location**: `src/worker/features/upload-menu/` (backend), `src/frontend/` (frontend)
- **Architecture**: Vertical slice — all upload-menu logic in `src/worker/features/upload-menu/`

## Dependencies

- **Unit 1**: `src/worker/shared/types.ts` (WeekMenu, DayMenu, MenuItem, DAY_ORDER, ParseResult, ParseError, Env), `src/worker/index.ts` (stub to replace + preview route to add), middleware chain
- **Unit 2**: `src/worker/features/get-menu/logic.ts` (`getWeekId`) — reused for deriving weekId from date
- **D1 schema**: `weeks` + `menu_items` tables (Unit 1)
- **wrangler.toml**: No changes needed

## Files to Generate

| # | File | Type |
|---|---|---|
| 1 | `src/worker/features/upload-menu/parser.ts` | New |
| 2 | `src/worker/features/upload-menu/parser.test.ts` | New |
| 3 | `src/worker/features/upload-menu/command.ts` | New |
| 4 | `src/worker/features/upload-menu/command.test.ts` | New |
| 5 | `src/worker/features/upload-menu/route.ts` | New |
| 6 | `src/worker/features/upload-menu/route.test.ts` | New |
| 7 | `src/worker/index.ts` | Modify (add preview route, replace save stub) |
| 8 | `src/frontend/admin.html` | New |
| 9 | `src/frontend/js/admin.js` | New |
| 10 | `src/frontend/css/admin.css` | New |
| 11 | `aidlc-docs/construction/unit-3-uploadmenu/code/code-summary.md` | New |

**Total: 11 files (10 created, 1 modified)**

---

## Steps

- [x] **Step 1 — Parser** (`parser.ts` + `parser.test.ts`)
  - `parseOcrText(text): ParseResult` — day header detection, item regex, `(v)` flag, date line, notes
  - Reuses `getWeekId()` from Unit 2 `logic.ts` for weekId derivation
  - Tests: typical menu, missing date, comma decimal, notes-only day (Vrijdag), (v) variants, garbled lines, two-column interleave order

- [x] **Step 2 — Command Layer** (`command.ts` + `command.test.ts`)
  - `saveWeekMenu(db, weekMenu): Promise<number>` — atomic `db.batch()`: INSERT OR REPLACE week, DELETE items, INSERT all items+notes; returns itemCount
  - Tests: mock D1 batch, verify call shape, note rows stored correctly

- [x] **Step 3 — Route Handlers** (`route.ts` + `route.test.ts`)
  - `previewMenuHandler` — validates ocrText (≤ 50 000 chars), calls parser, returns 200/422
  - `saveMenuHandler` — validates WeekMenu fields, calls command, returns 200/400
  - Tests: valid OCR text → 200, oversized input → 400, parse fail → 422, valid save → 200, invalid weekMenu → 400

- [x] **Step 4 — Wire Routes into index.ts**
  - Add `app.post('/api/admin/menu/preview', previewMenuHandler)`
  - Replace `app.post('/api/admin/menu', ...)` stub with `saveMenuHandler`

- [x] **Step 5 — Admin HTML** (`src/frontend/admin.html`)
  - 6 state divs per `frontend-components.md`; Tesseract.js CDN script with SRI placeholder; `data-testid` on all key elements; `<html lang="nl">`

- [x] **Step 6 — Admin JS** (`src/frontend/js/admin.js`)
  - Full state machine: `showState()`, file validation, Tesseract OCR, preview render + inline editing, save flow

- [x] **Step 7 — Admin CSS** (`src/frontend/css/admin.css`)
  - Drop zone, processing state, edit table layout, action buttons, responsive

- [x] **Step 8 — Code Summary** (`aidlc-docs/construction/unit-3-uploadmenu/code/code-summary.md`)

---

## Business Rules Covered

| Rule | Implemented In |
|---|---|
| BR-U01 Day header detection | `parser.ts` |
| BR-U02 Item line pattern + comma decimal | `parser.ts` |
| BR-U03 Vegetarian flag + name strip | `parser.ts` |
| BR-U04 Date line parsing + year inference | `parser.ts` |
| BR-U05 Note deduplication | `parser.ts` |
| BR-U06 Sort order preservation | `parser.ts` |
| BR-U07 Empty days omitted | `parser.ts` |
| BR-U08 Full week replace via batch | `command.ts` |
| BR-U09 Notes as DB rows | `command.ts` |
| BR-U10 Save endpoint validation | `route.ts` |
| BR-U11 Admin auth via CF Access | `index.ts` (no auth middleware on these routes — CF edge handles it) |
| BR-U12 Image validation | `admin.js` |
| BR-U13 ocrText size limit | `route.ts` |
| BR-U14 Rate limiting | `securityMiddleware` (Unit 1) |
| BR-U15 SRI on Tesseract CDN | `admin.html` |
