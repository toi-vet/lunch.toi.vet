# Components

## Architecture Style: Vertical Slice

Code is organized by **feature**, not by technical layer. Each feature slice owns its full stack — HTTP handler, business logic, and database access — in one place. Only genuinely cross-cutting concerns live in `shared/`.

## Project Structure

```
src/
  worker/
    index.ts                          # WorkerApp — Hono entry point, mounts slices
    features/
      get-menu/
        route.ts                      # Handler + week logic (GET /api/menu)
        query.ts                      # D1 read queries
      upload-menu/
        route.ts                      # Handler + input validation (POST /api/admin/menu)
        parser.ts                     # OCR text → WeekMenu
        command.ts                    # D1 write queries
    shared/
      middleware/
        security.ts                   # HTTP security headers + rate limiting
        error.ts                      # Global error handler
      lib/
        logger.ts                     # Structured logger
      db/
        schema.sql                    # D1 schema migrations
      types.ts                        # Shared types (Env, WeekMenu, MenuItem, etc.)
  frontend/
    index.html                        # Public menu page
    admin.html                        # Admin upload page
    js/
      menu.js                         # Public page: fetch + render
      admin.js                        # Admin page: Tesseract.js + submit
    css/
      menu.css
      admin.css
wrangler.toml
package.json
tsconfig.json
.github/workflows/deploy.yml
```

---

## Feature Slices

### Slice 1: GetMenu
**Directory**: `src/worker/features/get-menu/`
**Purpose**: Serve the public read-only menu API.

#### C-01: GetMenu Route (`route.ts`)
**Responsibilities**:
- Hono route handler for `GET /api/menu`
- Calculate ISO week IDs for current and upcoming week
- Call `query.ts` with the week IDs
- Shape and return the JSON response
- Input: none (no query params required)
- Output: `{ currentWeek: WeekMenu | null, upcomingWeek: WeekMenu | null }`

#### C-02: GetMenu Query (`query.ts`)
**Responsibilities**:
- All D1 SELECT queries needed by the get-menu feature
- Fetch one or more weeks by week ID
- Return typed `WeekMenu` objects or `null` if not found

---

### Slice 2: UploadMenu
**Directory**: `src/worker/features/upload-menu/`
**Purpose**: Accept raw OCR text from the admin, parse it, and persist the week's menu.

#### C-03: UploadMenu Route (`route.ts`)
**Responsibilities**:
- Hono route handler for `POST /api/admin/menu`
- Validate request body (required fields, size limits, date format) — SECURITY-05
- Delegate to `parser.ts` → validate result → delegate to `command.ts`
- Return `{ success: true }` or `{ success: false, errors: [...] }`

#### C-04: UploadMenu Parser (`parser.ts`)
**Responsibilities**:
- Parse raw Tesseract.js OCR text into a typed `WeekMenu`
- Split by Dutch day headers (MAANDAG, DINSDAG, etc.)
- Per line: extract item name and price (EUR)
- Detect `(v)` suffix → `isVegetarian = true`, strip from display name
- Detect special notes (lines without a price)
- Return `ParseResult`: either a `WeekMenu` or a list of `ParseError`

#### C-05: UploadMenu Command (`command.ts`)
**Responsibilities**:
- All D1 write queries needed by the upload-menu feature
- Upsert a full week menu (replace existing week if already stored)
- Use parameterized queries only — SECURITY-05

---

## Shared Components

### C-06: WorkerApp (`src/worker/index.ts`)
**Responsibilities**:
- Instantiate Hono app
- Register global middleware (SecurityMiddleware, ErrorMiddleware)
- Mount feature routes: `/api/menu`, `/api/admin/menu`
- Export `app.fetch` as the CF Worker default export

### C-07: SecurityMiddleware (`src/worker/shared/middleware/security.ts`)
**Responsibilities**:
- Set HTTP security headers on every response (CSP, HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy) — SECURITY-04
- Rate limiting on admin routes — SECURITY-11
- CORS restricted to app origin — SECURITY-08

### C-08: ErrorMiddleware (`src/worker/shared/middleware/error.ts`)
**Responsibilities**:
- Outermost Hono middleware — catches all unhandled errors
- Log full error details via Logger — SECURITY-03
- Return generic error response (no stack traces) — SECURITY-09, SECURITY-15

### C-09: Logger (`src/worker/shared/lib/logger.ts`)
**Responsibilities**:
- Structured JSON logging with correlation ID, timestamp, log level — SECURITY-03
- No secrets or PII in output — SECURITY-03

---

## Frontend Components (Static — Vanilla HTML/CSS/JS)

### C-10: PublicMenuPage (`src/frontend/index.html` + `js/menu.js`)
**Responsibilities**:
- Fetch `GET /api/menu` on page load
- Render current and upcoming week sections by day
- Display item name, price, vegetarian badge per item
- Handle loading and error states

### C-11: AdminPage (`src/frontend/admin.html` + `js/admin.js`)
**Responsibilities**:
- File input (drag-and-drop or click) for menu image
- Run Tesseract.js OCR locally in browser
- Display raw OCR text for admin to review before submitting
- POST raw OCR text + week date range to `/api/admin/menu`
- Show success/failure feedback
