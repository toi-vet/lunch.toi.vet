# Functional Design Plan — Unit 3: UploadMenu (Admin+OCR)

## Unit Context

- **Endpoint**: `POST /api/admin/menu` (CF Access protected)
- **Feature slices**:
  - `src/worker/features/upload-menu/route.ts` — request handler, orchestrates parse → persist
  - `src/worker/features/upload-menu/parser.ts` — pure fn: OCR text → WeekMenu
  - `src/worker/features/upload-menu/command.ts` — D1 upsert
  - `src/frontend/admin.html` + `admin.js` + `admin.css` — admin upload UI

## Known from prior context

- OCR runs **client-side** in the browser via Tesseract.js (VQ2:D)
- Parsing is **server-side** in `parser.ts` (VQ4:A structured text sent to worker; app design confirms parser.ts in worker)
- Admin area protected by **Cloudflare Access** (Zero Trust) on `/admin` and `/api/admin/*`
- Items with `(v)` in name → `is_vegetarian = true`, `(v)` stripped from display name
- Example menus show: two-column layout (Mon/Tue/Wed left | Thu/Fri right), item line format `{name} {price}`, Friday = notes only (no prices)
- D1 schema: `weeks` + `menu_items` tables (defined in Unit 1 schema.sql)

## Steps

- [x] Step 1: Answer clarifying questions (see below)
- [x] Step 2: Generate business-logic-model.md
- [x] Step 3: Generate business-rules.md
- [x] Step 4: Generate domain-entities.md
- [x] Step 5: Generate frontend-components.md (admin.html + admin.js)

---

## Questions

Please answer all questions below.

---

### Q1: OCR data flow — what does admin.js send to the worker?

The application design places `parser.ts` in the Worker, which means the Worker receives raw Tesseract.js output and parses it server-side.

**A)** admin.js sends the **raw OCR text string** (full Tesseract output) to `POST /api/admin/menu` — the Worker does all parsing  
**B)** admin.js does **lightweight pre-processing** (e.g. splits text by day header lines) and sends a partially structured payload — the Worker refines and validates  
**C)** admin.js fully parses the OCR output into a `WeekMenu` JSON object and sends that — the Worker only validates and stores (no `parser.ts` needed)

[Answer]: A

---

### Q2: Admin review flow — preview before save, or parse-and-save in one step?

FR-02 says the admin reviews extracted data before confirming. Two possible flows:

**A)** **Two-step**: `POST /api/admin/menu/preview` → Worker parses + returns WeekMenu JSON → admin reviews in browser → `POST /api/admin/menu` → Worker saves to D1  
**B)** **One-step**: `POST /api/admin/menu` → Worker parses + saves → returns saved WeekMenu JSON → browser shows the result as confirmation (no separate preview; admin reviews the saved result and can re-upload to correct)  
**C)** **Client-side preview**: Worker only saves; admin.js previews the data locally before POSTing (browser builds the preview UI from the OCR text without a round-trip)

[Answer]: A

---

### Q3: Week overwrite — what happens if a menu for that week already exists?

**A)** **Replace** — DELETE all existing items for that week_id and INSERT the new ones (full replace, no merging)  
**B)** **Reject** — return HTTP 409 Conflict; admin must explicitly delete the old menu first  
**C)** **Merge** — keep existing items and add new ones (likely undesirable, but listing for completeness)

[Answer]: A

---

### Q4: Two-column OCR layout — parser strategy

The example menus have a two-column layout (Mon/Tue/Wed on the left, Thu/Fri on the right). Tesseract.js may read these columns in mixed order depending on image quality.

How should the parser handle day identification?

**A)** **Header detection only** — the parser scans for known Dutch day names (`MAANDAG`, `DINSDAG`, `WOENSDAG`, `DONDERDAG`, `VRIJDAG`) as line anchors, regardless of column order. Any line between two day headers belongs to the preceding day.  
**B)** **Strict top-to-bottom order** — assume Tesseract always outputs days in Mon → Fri order and parse sequentially (simpler, but fragile if Tesseract interleaves columns)  
**C)** **Pre-sort by column** — admin.js passes Tesseract word-level bounding boxes so the parser can reconstruct column order before parsing (more robust, but requires more from the client)

[Answer]: A

---

### Q5: Can the admin edit parsed items before saving?

After the preview is shown (assuming Q2:A), can the admin make inline edits to individual item names or prices in the browser before confirming?

**A)** **No editing** — admin can only approve or reject the entire parsed result. If wrong, they re-upload.  
**B)** **Full inline editing** — admin can edit any field (name, price, vegetarian flag) in a table before confirming  
**C)** **Partial editing** — admin can toggle the vegetarian flag per item but cannot change names or prices

[Answer]: B
