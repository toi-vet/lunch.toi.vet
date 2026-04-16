# Code Generation Plan — Unit 2: GetMenu

## Unit Context

- **Unit name**: unit-2-getmenu
- **Feature**: Public read-only lunch menu display
- **Workspace root**: `D:/repos/topicus/lunch.toi.vet`
- **Code location**: `src/worker/features/get-menu/` (backend), `src/frontend/` (frontend)
- **Architecture**: Vertical slice — all get-menu logic lives in `src/worker/features/get-menu/`

## Dependencies

- **Unit 1 (Foundation)**: `src/worker/shared/types.ts` (WeekMenu, DayMenu, MenuItem, DAY_ORDER, Env), `src/worker/index.ts` (route stub to replace), `src/worker/shared/middleware/error.ts`, `src/worker/shared/middleware/security.ts`
- **D1 schema**: `src/worker/shared/db/schema.sql` — `menu_items` and `weeks` tables
- **wrangler.toml**: No changes needed (Unit 1 already configured DB binding, assets directory, custom domain)

## Files to Generate

| # | File | Type |
|---|---|---|
| 1 | `src/worker/features/get-menu/logic.ts` | New |
| 2 | `src/worker/features/get-menu/logic.test.ts` | New |
| 3 | `src/worker/features/get-menu/query.ts` | New |
| 4 | `src/worker/features/get-menu/query.test.ts` | New |
| 5 | `src/worker/features/get-menu/route.ts` | New |
| 6 | `src/worker/features/get-menu/route.test.ts` | New |
| 7 | `src/worker/index.ts` | Modify (replace route stub) |
| 8 | `src/frontend/index.html` | New (replaces `.gitkeep`) |
| 9 | `src/frontend/js/menu.js` | New |
| 10 | `src/frontend/css/menu.css` | New |
| 11 | `aidlc-docs/construction/unit-2-getmenu/code/code-summary.md` | New |

**Total: 11 files (10 created, 1 modified)**

---

## Steps

- [x] **Step 1 — Business Logic** (`logic.ts` + `logic.test.ts`)
  - `getWeekId(date: Date): string` — ISO week ID calculation
  - `getWeekWindow(now: Date): { currentWeekId, upcomingWeekId }` — weekend roll-forward (BR-01, BR-02)
  - Tests: date boundary cases (Mon/Fri, Sat/Sun roll-forward, year boundary)

- [x] **Step 2 — Query Layer** (`query.ts` + `query.test.ts`)
  - `getWeekMenus(db, weekIds): Promise<Map<string, WeekMenu>>` — parameterized D1 SELECT (SECURITY-05)
  - Row assembly: group by week_id → day (DAY_ORDER), collect items + notes (BR-04, BR-06)
  - Tests: mock D1Database via Hono env injection, verify Map output, null week semantics (BR-03)

- [x] **Step 3 — Route Handler** (`route.ts` + `route.test.ts`)
  - `getMenuRoute(c: Context): Response` — wires `getWeekWindow` → `getWeekMenus` → JSON response
  - Sets `Cache-Control: public, max-age=3600, s-maxage=3600` (BR-05)
  - No auth check (BR-11, SECURITY-08)
  - Tests: via `createApp(env).request('/api/menu')`, mock D1 for cache-miss path

- [x] **Step 4 — Wire Route into index.ts**
  - Replace stub `app.get('/api/menu', ...)` with import from `./features/get-menu/route`

- [x] **Step 5 — Frontend HTML** (`src/frontend/index.html`)
  - Full page per `frontend-components.md`: loading/error/empty/menu-content states
  - WCAG 2.1 AA attributes (BR-08, NFR-05): `aria-live`, `role="alert"`, `aria-labelledby`, `lang="nl"`
  - `data-testid` on all state divs and key interactive containers

- [x] **Step 6 — Frontend JS** (`src/frontend/js/menu.js`)
  - ES module: `init()`, `showState()`, `renderMenu()`, `renderWeekSection()`, `renderDayArticle()`, `formatDateRange()`, `formatPrice()`
  - Dutch month names constant (BR-09), vegetarian emoji (BR-08), price format (BR-07)
  - `data-testid` on dynamically created elements

- [x] **Step 7 — Frontend CSS** (`src/frontend/css/menu.css`)
  - Responsive layout: single-column mobile (< 600px), two-column desktop (≥ 900px)
  - WCAG AA contrast: `#1a1a1a` text on `#ffffff` background
  - Loading spinner, error/empty state styling, day article flex layout

- [x] **Step 8 — Code Summary** (`aidlc-docs/construction/unit-2-getmenu/code/code-summary.md`)
  - List all generated files with descriptions
  - Note test coverage and key business rules implemented

---

## Business Rules Covered

| Rule | Implemented In |
|---|---|
| BR-01 Weekend roll-forward | `logic.ts` `getWeekWindow()` |
| BR-02 ISO week ID format | `logic.ts` `getWeekId()` |
| BR-03 Null semantics | `query.ts` Map return |
| BR-04 Day ordering | `query.ts` row assembly with DAY_ORDER |
| BR-05 Cache-Control header | `route.ts` response headers |
| BR-06 Day notes | `query.ts` notes collection + dedup |
| BR-07 Price display | `menu.js` `formatPrice()` |
| BR-08 Vegetarian indicator | `menu.js` `renderDayArticle()` |
| BR-09 Week date range | `menu.js` `formatDateRange()` |
| BR-10 Frontend error handling | `menu.js` `showState()` |
| BR-11 No auth required | `route.ts` (no middleware applied) |
| BR-12 No query params | `route.ts` (params ignored) |

## Security Rules Covered

| Rule | Implemented In |
|---|---|
| SECURITY-05 Parameterized queries | `query.ts` `.bind()` |
| SECURITY-06 Least-privilege read-only | `query.ts` SELECT only |
| SECURITY-08 Explicitly public endpoint | `route.ts` / `index.ts` (no CF Access middleware) |
| SECURITY-09 No stack traces | Covered by Unit 1 error handler |
