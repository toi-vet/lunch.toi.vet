# Units of Work

## Overview

The system decomposes into **3 units** following the vertical slice architecture. Unit 1 provides the shared foundation; Units 2 and 3 are independent feature slices built on top of it.

---

## Unit 1: Foundation

**Purpose**: Establish the complete project scaffold, shared infrastructure, and database schema that all feature slices depend on.

### Responsibilities
- TypeScript project setup (package.json, tsconfig.json, wrangler.toml)
- Hono Worker entry point with middleware registration
- SecurityMiddleware (HTTP headers, rate limiting)
- ErrorMiddleware (global error handler)
- Logger (structured, correlation ID)
- Shared types (`types.ts`)
- D1 database schema (`schema.sql`)
- CI/CD pipeline (GitHub Actions: lint, test, deploy)

### Files to Create
```
package.json
tsconfig.json
wrangler.toml
.github/workflows/deploy.yml
src/worker/index.ts
src/worker/shared/types.ts
src/worker/shared/middleware/security.ts
src/worker/shared/middleware/error.ts
src/worker/shared/lib/logger.ts
src/worker/shared/db/schema.sql
```

### Definition of Done
- `wrangler dev` starts a local Worker without errors
- Security headers present on all responses (verified by test)
- ErrorMiddleware returns generic JSON on unhandled errors
- Logger emits structured JSON with correlation ID
- D1 schema applies cleanly via `wrangler d1 execute`
- CI pipeline runs lint + tests on push

---

## Unit 2: GetMenu (Public Menu Display)

**Purpose**: Implement the public read-only menu feature — the primary user-facing functionality.

### Responsibilities
- `GET /api/menu` endpoint: query D1 for current + upcoming week, return JSON
- Week ID calculation (ISO week numbering)
- Public menu page: fetch API, render days/items/prices/vegetarian badges
- Vanilla HTML/CSS/JS static assets

### Files to Create
```
src/worker/features/get-menu/route.ts
src/worker/features/get-menu/query.ts
src/frontend/index.html
src/frontend/js/menu.js
src/frontend/css/menu.css
```

### Definition of Done
- `GET /api/menu` returns `{ currentWeek, upcomingWeek }` with correct shape
- Returns `null` for weeks with no data (not an error)
- Public page renders all weekdays with items, prices, vegetarian badges
- Handles empty menu (shows "no menu available" message)
- Handles fetch error gracefully (shows error state)
- All security headers present on API and asset responses

---

## Unit 3: UploadMenu (Admin OCR Upload)

**Purpose**: Implement the admin-only feature for uploading and publishing weekly menus via OCR.

### Responsibilities
- `POST /api/admin/menu` endpoint: validate input, parse OCR text, store to D1
- `MenuParserService` (pure function): OCR text → `WeekMenu` (split days, extract items, detect `(v)`)
- Admin upload page: Tesseract.js OCR in-browser, review UI, submit
- Admin static assets (protected by Cloudflare Access at infrastructure level)

### Files to Create
```
src/worker/features/upload-menu/route.ts
src/worker/features/upload-menu/parser.ts
src/worker/features/upload-menu/command.ts
src/frontend/admin.html
src/frontend/js/admin.js
src/frontend/css/admin.css
```

### Definition of Done
- `POST /api/admin/menu` stores a parsed menu to D1 and returns `{ success: true }`
- Returns `{ success: false, errors }` when OCR text cannot be parsed
- `parser.ts` correctly:
  - Splits by Dutch day headers (MAANDAG, DINSDAG, etc.)
  - Extracts item name and price per line
  - Sets `isVegetarian = true` and strips `(v)` from name
  - Identifies special notes (lines without price)
- Admin page runs Tesseract.js, shows raw OCR text, submits to Worker
- Rate limiting applied to POST endpoint
- Input validation rejects oversized or malformed requests

---

## Code Organisation (Greenfield)

```
lunch.toi.vet/                         # repo root
  src/
    worker/                            # CF Worker (TypeScript)
      index.ts                         # Hono app entry point
      features/
        get-menu/                      # Unit 2
          route.ts
          query.ts
        upload-menu/                   # Unit 3
          route.ts
          parser.ts
          command.ts
      shared/                          # Unit 1
        middleware/
          security.ts
          error.ts
        lib/
          logger.ts
        db/
          schema.sql
        types.ts
    frontend/                          # Static assets (served via Workers Assets)
      index.html                       # Unit 2
      admin.html                       # Unit 3
      js/
        menu.js                        # Unit 2
        admin.js                       # Unit 3
      css/
        menu.css                       # Unit 2
        admin.css                      # Unit 3
  wrangler.toml                        # Unit 1
  package.json                         # Unit 1
  tsconfig.json                        # Unit 1
  .github/workflows/deploy.yml         # Unit 1
```
