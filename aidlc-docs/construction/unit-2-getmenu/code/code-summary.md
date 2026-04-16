# Code Summary — Unit 2: GetMenu

## Files Generated

### Backend — `src/worker/features/get-menu/`

| File | Description |
|---|---|
| `logic.ts` | Pure functions: `getWeekId()` (ISO week calculation) and `getWeekWindow()` (weekend roll-forward, BR-01/BR-02) |
| `logic.test.ts` | 13 unit tests covering Mon/Fri/Sat/Sun date boundaries, year crossover (2025-W52 vs 2026-W01) |
| `query.ts` | `getWeekMenus()` — single parameterized D1 SELECT for both weeks; row assembly into `Map<string, WeekMenu>` with DAY_ORDER sort and note deduplication (BR-03/BR-04/BR-06, SECURITY-05/06) |
| `query.test.ts` | 8 unit tests covering empty results, item assembly, vegetarian flag, day ordering, note deduplication, two-week results, absent week → null |
| `route.ts` | `getMenuHandler()` — wires logic + query, returns JSON with `Cache-Control: public, max-age=3600, s-maxage=3600` (BR-05); no auth (BR-11) |
| `route.test.ts` | 4 integration tests via `createApp().request()`: 200 response, Cache-Control header, null week, no auth required |

### Backend — Modified

| File | Change |
|---|---|
| `src/worker/index.ts` | Replaced `GET /api/menu` stub with `getMenuHandler` import |

### Frontend — `src/frontend/`

| File | Description |
|---|---|
| `index.html` | Public menu page; loading/error/empty/content states; WCAG 2.1 AA attributes (`aria-live`, `role="alert"`, `aria-labelledby`, `lang="nl"`); `data-testid` on all state containers |
| `js/menu.js` | ES module: `init()` → fetch → `renderMenu()` → `renderWeekSection()` → `renderDayArticle()`; Dutch month names, vegetarian emoji (BR-08), price format (BR-07), date range (BR-09), error handling (BR-10) |
| `css/menu.css` | Responsive: single-column mobile (< 600px), two-column grid desktop (≥ 900px); WCAG AA contrast (`#1a1a1a` on `#ffffff`); loading spinner; day article card layout |

## Test Coverage

| Layer | Tests | Key scenarios |
|---|---|---|
| Business logic | 13 | Weekday, weekend roll-forward, year boundary |
| Query layer | 8 | Empty, assembly, veg flag, day order, note dedup, two weeks, absent week |
| Route handler | 4 | HTTP 200, Cache-Control, null week, no auth |
| **Total** | **25** | |

## Business Rules Implemented

BR-01 through BR-12 — all covered. See plan for traceability matrix.

## Security Rules Implemented

SECURITY-05 (parameterized queries), SECURITY-06 (SELECT-only), SECURITY-08 (public endpoint), SECURITY-09 (no stack traces via Unit 1 error handler).
