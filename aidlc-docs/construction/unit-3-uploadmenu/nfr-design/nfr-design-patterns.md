# NFR Design Patterns — Unit 3: UploadMenu

## Security Patterns

### CF Access Boundary (SECURITY-08)
The CF edge validates the `Cf-Access-Jwt-Assertion` header on all requests to `/admin` and `/api/admin/*` before they reach the Worker. The Worker trusts this boundary — no JWT re-validation code in `route.ts`.

```
Request to /api/admin/menu/preview
  └── CF Edge: Cf-Access-Jwt-Assertion present + valid?
        NO  → 403 (CF returns before Worker runs)
        YES → Worker executes
```

This is a zero-maintenance auth boundary: no token expiry logic, no secret rotation in application code.

### Input Validation Gate (SECURITY-05)
Both admin endpoints validate input before any business logic executes. Invalid input short-circuits immediately — no D1 calls, no parsing attempted.

```
POST /api/admin/menu/preview
  └── validate: ocrText present? length ≤ 50 000?
        FAIL → 400 Bad Request (no parsing)
        PASS → parser.ts(ocrText) → response

POST /api/admin/menu
  └── validate: weekMenu structure, field types, price range, weekId format
        FAIL → 400 Bad Request (no D1 write)
        PASS → command.ts(weekMenu) → response
```

### SRI Script Integrity (SECURITY-13)
Tesseract.js is loaded from a CDN. The `integrity` attribute pins the exact script content — if the CDN serves a modified file, the browser refuses to execute it.

```html
<script src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"
        integrity="sha384-{HASH}"
        crossorigin="anonymous"></script>
```

### Client-Side Image Guard (SECURITY-13)
`admin.js` validates the selected file before passing it to Tesseract — preventing large or non-image payloads from occupying the browser for extended periods.

```
file selected
  └── file.type in { image/png, image/jpeg, image/webp }?
        NO  → show error, return to idle
  └── file.size ≤ 10 * 1024 * 1024?
        NO  → show error, return to idle
  └── startOcr(file)
```

---

## Performance Patterns

### Pure Function Isolation (`parser.ts`)
The parser has no I/O, no side effects, and is synchronous. This makes it trivially fast and safe to call within the Workers request handler without any `await` overhead.

```
parseOcrText(text: string): ParseResult
  └── in-memory string operations only
  └── no fetch, no D1, no crypto
  └── deterministic — same input always gives same output
  └── typical execution < 5ms for a 100-line menu
```

### Fail-Fast Validation
Validation happens before expensive operations. For the save endpoint, D1 is not touched if the incoming `WeekMenu` is malformed — this prevents unnecessary database load and gives the client a fast, descriptive error.

---

## Resilience Patterns

### Atomic Week Replace via D1 Batch
D1 does not support multi-statement transactions in a single `.prepare()` call, but it does support `db.batch()` — an array of statements executed atomically. The full replace (DELETE + INSERT all rows) is sent as a single batch, preventing a partial-write state where old items are deleted but new items were never inserted.

```
db.batch([
  DELETE FROM menu_items WHERE week_id = ?,
  INSERT INTO weeks (week_id, ...) VALUES (...),   -- OR REPLACE
  INSERT INTO menu_items (...) VALUES (...),        -- row 1
  INSERT INTO menu_items (...) VALUES (...),        -- row 2
  ...
])
  └── all succeed → 200 OK
  └── any fail   → all rolled back → 500 (existing data preserved)
```

### Idempotent Upload
Uploading the same week again produces the same final state in D1 — the `weeks` row uses `INSERT OR REPLACE` and items are fully replaced. Re-uploading to correct a mistake is safe and always leaves D1 in a consistent state.

### Parse Error Tolerance
The parser returns a `parseErrors` array alongside a (possibly partial) `WeekMenu`. Non-fatal issues (unrecognised lines, missing date) are surfaced to the admin as warnings in the preview UI — they do not block the preview response.

```
parseOcrText(text)
  ├── unrecognised line      → push ParseError, continue parsing
  ├── missing date line      → push ParseError, weekId = null (admin must re-upload)
  └── no day sections found  → return ParseResult { success: false }
```

### Save Error Recovery
If `POST /api/admin/menu` fails (D1 error, validation error), the admin UI returns to the **preview/edit state** with the admin's edits preserved — not to idle. The admin can fix issues and retry without repeating the OCR step.

```
saving state
  └── fetch POST /api/admin/menu
        OK    → success state
        ERROR → error state (shows message)
                  └── retry btn → preview state (edits intact)
```

---

## Frontend State Machine Pattern

Six exclusive UI states prevent impossible combinations (e.g. showing a spinner and an edit table simultaneously). Only one state div is `hidden=false` at any time — enforced by `showState()`.

```
idle → processing → preview ⇄ saving → success
                 ↘         ↘
                  error      error
                    ↓          ↓
                   idle      preview (edits preserved)
```

`showState(s)` hides all six divs then reveals the target — O(1) state transition with no CSS class juggling.
