# Business Rules — Unit 3: UploadMenu

## Parser Rules

### BR-U01: Day Header Detection
- Lines that exactly match (case-insensitive, trimmed) one of: `MAANDAG`, `DINSDAG`, `WOENSDAG`, `DONDERDAG`, `VRIJDAG` are treated as day section boundaries.
- Any line before the first day header is discarded (title text, decorative content).
- Detection is column-order agnostic — days may appear in any order in the OCR output.

### BR-U02: Item Line Format
- An item line is any line matching `/^(.+?)\s+(\d+[.,]\d{2})\s*$/`.
- The price is the last token on the line, a decimal with exactly 2 decimal places.
- Comma decimal separators are normalized to period (e.g. `3,16` → `3.16`).
- Any line within a day section that does NOT match the item pattern is treated as a note.

### BR-U03: Vegetarian Flag
- Items containing `(v)` (case-insensitive) anywhere in the name are marked `is_vegetarian = true`.
- The `(v)` substring and any surrounding whitespace is stripped from the stored display name.
- Example: `"Asperge soep (v)"` → stored as `"Asperge soep"`, `is_vegetarian = true`.

### BR-U04: Date Line Parsing
- The date line has the pattern: `Datum:\s+{D}\s+{Month}\s+(t\/m|tm)\s+{D}\s+{Month}`.
- Dutch month names are mapped to ISO month numbers (Maart → 3, April → 4, etc.).
- The year is inferred from the current UTC year at upload time. If the end month is earlier than the start month (year wrap), the end date year is incremented.
- If no date line is found, the preview response includes a `parseError` and `weekId` is `null` — the admin must re-upload a clearer image.

### BR-U05: Note Deduplication
- Within a single day section, identical note strings are deduplicated (same rule as Unit 2 BR-06).

### BR-U06: Sort Order Preservation
- Items within a day are assigned `sort_order` equal to their line index within the day's OCR section.
- This preserves the physical top-to-bottom order from the printed menu.

### BR-U07: Days With No Items and No Notes Are Omitted
- If a day section is found in the OCR text but yields zero items and zero notes after parsing, it is not included in the WeekMenu result.

---

## Save / Persistence Rules

### BR-U08: Full Week Replace (Upsert)
- If a menu for the given `week_id` already exists in D1, all existing `menu_items` rows for that week are DELETED before the new items are inserted.
- The `weeks` row is upserted (INSERT OR REPLACE).
- This is an atomic operation: if the INSERT phase fails, the DELETE must be rolled back (handled by D1 transaction or by re-inserting on retry).

### BR-U09: Notes Storage
- Day notes are stored as dedicated rows in `menu_items` with `notes` column set to the note text.
- These rows have `name = ''` and `price = 0` to distinguish them from regular items.
- This is consistent with how Unit 2 reads notes (it reads the `notes` column, not `name`/`price`).

### BR-U10: Admin Edit Constraints
- When the admin edits parsed items before saving (Q5:B), the following validation applies server-side on the save endpoint:
  - `name`: required, non-empty after trim, max 200 characters
  - `price`: required, number ≥ 0, ≤ 99.99, rounded to 2 decimal places
  - `isVegetarian`: boolean
  - `day`: must be one of the 5 canonical Dutch day names
  - `weekId`: must match `/^\d{4}-W\d{2}$/`
  - `weekStartDate`, `weekEndDate`: must be valid ISO dates (YYYY-MM-DD)

---

## Security Rules

### BR-U11: Admin Auth Required
- Both `/api/admin/menu/preview` and `/api/admin/menu` MUST be protected by CF Access.
- Requests without a valid `Cf-Access-Jwt-Assertion` header are rejected by the CF edge before reaching the Worker.
- The Worker MUST NOT implement its own token validation — CF Access handles this.

### BR-U12: Image Validation (Client-Side)
- Before passing the image to Tesseract.js, `admin.js` validates:
  - File type: `image/png`, `image/jpeg`, or `image/webp` only (SECURITY-13)
  - File size: max 10 MB
- Invalid files are rejected with an error message before OCR starts.

### BR-U13: OCR Text Size Limit
- The Worker MUST reject `POST /api/admin/menu/preview` bodies where `ocrText` exceeds 50 000 characters. This prevents oversized payloads from consuming excessive CPU (SECURITY-05).

### BR-U14: Rate Limiting on Admin Endpoints
- Both admin endpoints are covered by the `RATE_LIMITER` binding (20 req/min, from `wrangler.toml`).
- Rate limiting is enforced by the existing `securityMiddleware` from Unit 1 — no additional code needed.

### BR-U15: SRI on Tesseract.js CDN Script
- `admin.html` loads Tesseract.js from a CDN. The `<script>` tag MUST include a `integrity` attribute (SRI hash) and `crossorigin="anonymous"` (SECURITY-13).
