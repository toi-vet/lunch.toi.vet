# Code Summary — Unit 3: UploadMenu

## Files Generated

### Backend — `src/worker/features/upload-menu/`

| File | Description |
|---|---|
| `parser.ts` | Pure function `parseOcrText(text): ParseResult` — day header detection (column-order agnostic), item regex with comma decimal support, `(v)` strip, Dutch date line parsing, note dedup |
| `parser.test.ts` | 16 tests: typical menu, day ordering, item/veg parsing, comma decimal, missing date, note dedup, empty day omission, `(v)` case, date separator variants |
| `command.ts` | `saveWeekMenu(db, weekMenu): Promise<number>` — atomic `db.batch()` with INSERT OR REPLACE week + DELETE items + INSERT all items and note rows |
| `command.test.ts` | 7 tests: batch called once, statement order (week upsert first, delete second), itemCount return, note row shape (name='', price=0), vegetarian flag encoding |
| `route.ts` | `previewMenuHandler` (parse OCR text, no D1) + `saveMenuHandler` (validate + persist); input validation gate on both endpoints |
| `route.test.ts` | 10 tests: preview 200/400/422/no-D1-write; save 200/400 (missing, bad weekId, price range, empty name) |

### Backend — Modified

| File | Change |
|---|---|
| `src/worker/index.ts` | Added `POST /api/admin/menu/preview` route; replaced `POST /api/admin/menu` stub with `saveMenuHandler` |
| `src/worker/shared/middleware/security.ts` | Updated ADMIN CSP from `cdnjs.cloudflare.com` → `cdn.jsdelivr.net`; extended rate limiting to cover `/api/admin/menu/preview` |

### Frontend — `src/frontend/`

| File | Description |
|---|---|
| `admin.html` | 6 state divs (idle/processing/preview/saving/success/error); Tesseract.js CDN with SRI placeholder; `data-testid` on all key elements; `lang="nl"` |
| `js/admin.js` | Full state machine: file validation (MIME + size), Tesseract OCR with progress + cancel, preview/edit render (inline table editing, notes textarea), save flow with error recovery to preview |
| `css/admin.css` | Drop zone, progress bar, edit table with invalid field highlight, day sections, notes textarea, success/error states, responsive mobile |

## Test Coverage

| Layer | Tests | Key scenarios |
|---|---|---|
| Parser | 16 | Typical menu, column order, veg flag, comma decimal, missing date, note dedup, empty day, (v) case, t/m vs tm |
| Command | 7 | Batch atomicity, statement order, note row encoding, veg flag |
| Route | 10 | Preview happy path + validation; save happy path + 4 validation cases |
| **Total Unit 3** | **33** | |
| **Project total** | **58** | (25 Unit 2 + 33 Unit 3) |

## Notable Implementation Details

- **SRI placeholder**: `admin.html` contains a `TODO` comment with the exact `openssl` command to generate the Tesseract.js SRI hash before deploying
- **CSP fixed**: `security.ts` updated from `cdnjs.cloudflare.com` to `cdn.jsdelivr.net` to match the actual CDN used
- **Rate limiting extended**: `security.ts` now covers both `/api/admin/menu` and `/api/admin/menu/preview`
- **Save error recovery**: `admin.js` returns to `preview` state (not `idle`) on save failure — preserves admin edits
- **`parser.ts` reuses `getWeekId()`** from Unit 2 `logic.ts` for consistent ISO week derivation

## Business Rules Implemented

BR-U01 through BR-U15 — all covered. See plan for traceability matrix.
