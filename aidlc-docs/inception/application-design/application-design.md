# Application Design — Consolidated

## Architecture Style: Vertical Slice

Code is organized by **feature/use case**, not by technical layer. Each feature slice owns its complete vertical: HTTP handler → business logic → database access. Only genuinely cross-cutting concerns (security headers, error handling, logging) live in `shared/`.

**Benefits for this project**:
- Each feature is self-contained and independently navigable
- No artificial layering for a 2-feature application
- `parser.ts` is a pure function — trivial to unit test in isolation
- Adding a new feature = adding a new directory under `features/`

---

## Project Structure

```
src/
  worker/
    index.ts                                # WorkerApp — Hono app, mounts slices
    features/
      get-menu/
        route.ts                            # Handler + week logic (GET /api/menu)
        query.ts                            # D1 read queries
      upload-menu/
        route.ts                            # Handler + validation (POST /api/admin/menu)
        parser.ts                           # Pure fn: OCR text → WeekMenu
        command.ts                          # D1 write queries
    shared/
      middleware/
        security.ts                         # HTTP headers + rate limiting
        error.ts                            # Global error handler
      lib/
        logger.ts                           # Structured logger
      db/
        schema.sql                          # D1 schema
      types.ts                              # Shared types
  frontend/
    index.html                              # Public menu page
    admin.html                              # Admin upload page
    js/
      menu.js                               # Fetch + render menu
      admin.js                              # Tesseract.js + OCR submit
    css/
      menu.css
      admin.css
wrangler.toml
package.json
tsconfig.json
.github/
  workflows/
    deploy.yml                              # CI/CD: lint, test, deploy
```

---

## Feature Slices

### Slice 1: GetMenu
**Path**: `src/worker/features/get-menu/`
**Endpoint**: `GET /api/menu` (public — no auth)

| File | Responsibility |
|---|---|
| `route.ts` | Hono handler; calculates current + upcoming ISO week IDs; shapes response |
| `query.ts` | D1 SELECT: fetch WeekMenu rows for given week IDs |

### Slice 2: UploadMenu
**Path**: `src/worker/features/upload-menu/`
**Endpoint**: `POST /api/admin/menu` (CF Access protected)

| File | Responsibility |
|---|---|
| `route.ts` | Hono handler; validates request body; orchestrates parse → persist |
| `parser.ts` | Pure function: OCR text → WeekMenu (splits days, extracts items, detects `(v)`) |
| `command.ts` | D1 INSERT/REPLACE: upsert week + items |

---

## Component Inventory

| ID | Name | Path | Type |
|---|---|---|---|
| C-01 | GetMenu Route | `features/get-menu/route.ts` | Feature — handler |
| C-02 | GetMenu Query | `features/get-menu/query.ts` | Feature — data access |
| C-03 | UploadMenu Route | `features/upload-menu/route.ts` | Feature — handler |
| C-04 | UploadMenu Parser | `features/upload-menu/parser.ts` | Feature — pure logic |
| C-05 | UploadMenu Command | `features/upload-menu/command.ts` | Feature — data access |
| C-06 | WorkerApp | `index.ts` | Entry point |
| C-07 | SecurityMiddleware | `shared/middleware/security.ts` | Shared middleware |
| C-08 | ErrorMiddleware | `shared/middleware/error.ts` | Shared middleware |
| C-09 | Logger | `shared/lib/logger.ts` | Shared utility |
| C-10 | PublicMenuPage | `frontend/index.html` + `menu.js` | Frontend |
| C-11 | AdminPage | `frontend/admin.html` + `admin.js` | Frontend |

---

## API Endpoints

| Method | Path | Auth | Handler | Description |
|---|---|---|---|---|
| GET | `/api/menu` | None | GetMenu Route | Current + upcoming week menus |
| POST | `/api/admin/menu` | CF Access | UploadMenu Route | Parse raw OCR text and store menu |
| GET | `/` | None | Workers Assets | Public menu page (`index.html`) |
| GET | `/admin` | CF Access | Workers Assets | Admin upload page (`admin.html`) |

---

## D1 Database Schema

```sql
CREATE TABLE weeks (
  week_id       TEXT PRIMARY KEY,   -- "2026-W14"
  week_start    TEXT NOT NULL,      -- "2026-03-30"
  week_end      TEXT NOT NULL,      -- "2026-04-03"
  created_at    TEXT NOT NULL       -- ISO timestamp
);

CREATE TABLE menu_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  week_id       TEXT NOT NULL REFERENCES weeks(week_id) ON DELETE CASCADE,
  day           TEXT NOT NULL,      -- "maandag" | "dinsdag" | "woensdag" | "donderdag" | "vrijdag"
  name          TEXT NOT NULL,      -- display name, (v) already stripped
  price         REAL NOT NULL,      -- euros
  is_vegetarian INTEGER NOT NULL DEFAULT 0,  -- 0 | 1
  notes         TEXT,               -- "No Waste Friday" etc.
  sort_order    INTEGER NOT NULL,   -- preserves OCR line order within a day
  created_at    TEXT NOT NULL
);

CREATE INDEX idx_menu_items_week_day ON menu_items(week_id, day);
```

---

## Security Architecture

| Concern | Implementation | SECURITY Rule |
|---|---|---|
| Admin authentication | Cloudflare Access (Zero Trust) on `/admin` + `/api/admin/*` | SECURITY-08 |
| HTTP security headers | SecurityMiddleware on every response | SECURITY-04 |
| Rate limiting | SecurityMiddleware on admin routes | SECURITY-11 |
| Input validation | UploadMenu Route validates body before parsing | SECURITY-05 |
| SQL injection | Parameterized queries in query.ts and command.ts | SECURITY-05 |
| Error information leakage | ErrorMiddleware returns generic messages; Logger captures details | SECURITY-09, SECURITY-15 |
| Structured logging | Logger with correlation ID on every request | SECURITY-03 |
| Dependency security | lock file + vulnerability scan in CI/CD | SECURITY-10 |
| SRI on CDN assets | Tesseract.js loaded with `integrity` attribute | SECURITY-13 |

---

## Design Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Architecture style | Vertical slice | 2 features — no need for shared layers; parser is trivially testable as pure fn |
| Admin auth | Cloudflare Access | No auth code to maintain; CF handles SSO/email OTP |
| Worker routing | Hono | TypeScript-first, CF Workers native, excellent middleware |
| Frontend framework | Vanilla HTML/CSS/JS | Zero build complexity for a mostly-static read page |
| OCR data contract | Raw text → Worker parses | Parser (pure fn) is server-side testable; browser minimal |
| Project structure | Single package | One `wrangler.toml`, simple CI/CD |

---

## References
- [components.md](components.md) — Component definitions per slice
- [component-methods.md](component-methods.md) — Method signatures and shared types
- [services.md](services.md) — Business logic placement per slice
- [component-dependency.md](component-dependency.md) — Dependency matrix and data flow diagrams
