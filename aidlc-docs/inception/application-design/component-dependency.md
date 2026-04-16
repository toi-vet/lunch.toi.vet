# Component Dependencies

## Dependency Matrix

| Component | Depends On |
|---|---|
| WorkerApp (C-06) | SecurityMiddleware, ErrorMiddleware, GetMenu route, UploadMenu route |
| SecurityMiddleware (C-07) | Logger |
| ErrorMiddleware (C-08) | Logger |
| GetMenu/route.ts (C-01) | GetMenu/query.ts, Logger |
| GetMenu/query.ts (C-02) | D1 binding |
| UploadMenu/route.ts (C-03) | UploadMenu/parser.ts, UploadMenu/command.ts, Logger |
| UploadMenu/parser.ts (C-04) | _(none — pure function)_ |
| UploadMenu/command.ts (C-05) | D1 binding |
| PublicMenuPage (C-10) | GetMenu route (HTTP GET /api/menu) |
| AdminPage (C-11) | UploadMenu route (HTTP POST /api/admin/menu), Tesseract.js (CDN) |

**Key principle**: No cross-slice dependencies. `get-menu/` and `upload-menu/` are fully independent of each other.

---

## Data Flow: Public Menu Request

```
Browser
  |
  | HTTP GET /api/menu
  v
WorkerApp (Hono)
  |-- ErrorMiddleware   [wraps all handlers]
  |-- SecurityMiddleware [adds headers to response]
  |
  v
get-menu/route.ts
  | getWeekId(today)   -> "2026-W14"
  | getWeekId(today+7) -> "2026-W15"
  |
  v
get-menu/query.ts
  | SELECT week_id, day, name, price, is_vegetarian, notes
  | FROM weeks JOIN menu_items USING (week_id)
  | WHERE week_id IN ('2026-W14', '2026-W15')
  |
  v
Cloudflare D1
  |
  v
Response: { currentWeek: WeekMenu | null, upcomingWeek: WeekMenu | null }
  |
  v
PublicMenuPage renders menu
```

---

## Data Flow: Admin OCR Upload

```
AdminPage (browser)
  |
  | 1. Admin drops menu image
  | 2. Tesseract.js OCR runs locally in browser
  | 3. Raw OCR text displayed for admin review
  | 4. Admin confirms and submits
  |
  | HTTP POST /api/admin/menu
  | { ocrText: string, weekStartDate: string, weekEndDate: string }
  v
Cloudflare Access [JWT validation — rejects unauthenticated requests]
  |
  v
WorkerApp (Hono)
  |-- ErrorMiddleware   [wraps all handlers]
  |-- SecurityMiddleware [rate limit check + response headers]
  |
  v
upload-menu/route.ts
  | Validate: ocrText present, non-empty, <= size limit
  | Validate: weekStartDate/weekEndDate are valid ISO dates
  |
  v
upload-menu/parser.ts  [pure function — no I/O]
  | Split OCR text by day headers
  | Extract items: name, price, isVegetarian
  | Strip (v), detect notes
  | Return ParseResult
  |
  v [if ParseResult.success]
upload-menu/command.ts
  | INSERT OR REPLACE INTO weeks ...
  | INSERT INTO menu_items ...  [parameterized]
  |
  v
Cloudflare D1
  |
  v
Response: { success: true } or { success: false, errors: ParseError[] }
```

---

## Communication Patterns

| Pattern | Where |
|---|---|
| Direct function call | All intra-slice interactions |
| Hono middleware chain | WorkerApp → middleware → route handlers |
| D1 parameterized SQL | query.ts and command.ts → D1 |
| HTTP fetch | Browser → Worker API |
| CF Access JWT header | Platform-enforced; Worker receives pre-validated requests |
| CDN ESM import | AdminPage → Tesseract.js |

---

## External Dependencies

| Dependency | Source | Used By | Purpose |
|---|---|---|---|
| hono | npm | WorkerApp, all routes | HTTP routing + middleware |
| Tesseract.js | CDN (browser) | AdminPage | Client-side OCR |
| Cloudflare D1 | Platform binding | query.ts, command.ts | SQLite database |
| Cloudflare Access | Platform service | Admin routes | Authentication |
| Cloudflare Workers Assets | Platform feature | WorkerApp | Static file serving |
