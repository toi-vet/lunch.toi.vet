# Unit Test Execution Instructions — lunch.toi.vet

## Overview

All unit tests run inside a real Cloudflare Workers V8 isolate via `@cloudflare/vitest-pool-workers`. No mocking of the CF runtime is needed — tests exercise actual Worker APIs.

**Total unit tests: 106** across 4 units.

| Unit | Test Files | Tests |
|---|---|---|
| Unit 1 — Foundation | `logger.test.ts`, `error.test.ts`, `security.test.ts` | 17 |
| Unit 2 — GetMenu | `logic.test.ts`, `query.test.ts`, `route.test.ts` | 25 |
| Unit 3 — UploadMenu | `parser.test.ts`, `command.test.ts`, `route.test.ts` | 33 |
| Unit 4 — EditMenu | `query.test.ts`, `command.test.ts`, `route.test.ts` | 31 |
| **Total** | | **106** |

---

## Prerequisites

- `pnpm install` completed (see `build-instructions.md`)
- No D1 database required — tests use in-process Workers bindings

---

## Run All Unit Tests

```bash
pnpm test
```

Runs `vitest run` with the `@cloudflare/vitest-pool-workers` pool. Expected output: **106 passed, 0 failed**.

---

## Run a Single Unit's Tests

```bash
# Unit 1 — Foundation
pnpm test src/worker/shared

# Unit 2 — GetMenu
pnpm test src/worker/features/get-menu

# Unit 3 — UploadMenu
pnpm test src/worker/features/upload-menu
```

---

## Run with Coverage

```bash
pnpm test --coverage
```

Coverage report generated in `coverage/` directory.

---

## Test Descriptions by Unit

### Unit 1 — Foundation (17 tests)

**`src/worker/shared/lib/logger.test.ts`** (5 tests)
- JSON log output shape
- `correlationId` propagation per-request
- Log level filtering
- No PII in log output
- ISO 8601 timestamp format

**`src/worker/shared/middleware/error.test.ts`** (4 tests)
- Request passes through when no error
- Unhandled throw returns `500` with generic body
- Stack trace not included in response body (SECURITY-09)
- `requestId` field present in error response

**`src/worker/shared/middleware/security.test.ts`** (8 tests)
- All 5 required security headers present on every response (SECURITY-04)
- Public CSP applied to `GET /api/menu` route
- Admin CSP applied to `/admin` route
- `X-Request-Id` header set per request
- CORS preflight rejected from disallowed origin
- CORS preflight accepted from allowed origin
- Rate limit returns `429` after threshold on admin endpoints (SECURITY-11)

---

### Unit 2 — GetMenu (25 tests)

**`src/worker/features/get-menu/logic.test.ts`** (13 tests)
- `getWeekId()` for Monday–Friday returns current week ISO id
- `getWeekId()` for Saturday returns next week ISO id (BR-02)
- `getWeekId()` for Sunday returns next week ISO id (BR-02)
- Year boundary: last week of 2025 vs first week of 2026
- `getWeekWindow()` returns correct `[thisWeek, nextWeek]` pair for all day types

**`src/worker/features/get-menu/query.test.ts`** (8 tests)
- Empty D1 result → both weeks null
- Single item assembled into `WeekMenu`
- Vegetarian flag correctly decoded from `is_vegetarian = 1`
- Days sorted per `DAY_ORDER` constant (BR-04)
- Duplicate notes deduplicated (BR-06)
- Two-week result → two distinct `WeekMenu` objects in map
- Absent week key → `null` (not missing key)

**`src/worker/features/get-menu/route.test.ts`** (4 tests)
- `GET /api/menu` returns `200` with JSON body
- `Cache-Control: public, max-age=3600, s-maxage=3600` header set (BR-05)
- Null week returned as `null` in response (not omitted)
- No auth required — request without credentials returns `200` (BR-11, SECURITY-08)

---

### Unit 3 — UploadMenu (33 tests)

**`src/worker/features/upload-menu/parser.test.ts`** (16 tests)
- Typical 5-day Dutch menu parsed correctly
- Day headers detected column-order agnostic
- Item line with comma decimal (`€ 3,50`) parsed correctly
- `(v)` suffix stripped from item name, `isVegetarian = true`
- `(V)` uppercase variant treated same as `(v)`
- Missing date line → `ParseResult` with `weekId = null`
- Dutch date line (`t/m` separator) parsed to week id
- Date line with `tm` (no slash) also accepted
- Note-only day (e.g., "Vrijdag: Gesloten") parsed as note row
- Duplicate notes within a day deduplicated (BR-U05)
- Empty day (no items after header) omitted from output (BR-U07)
- Garbled/unrecognised lines silently skipped
- Two-column OCR interleave ordering normalised

**`src/worker/features/upload-menu/command.test.ts`** (7 tests)
- `db.batch()` called exactly once (atomic write, BR-U08)
- Statement order: `INSERT OR REPLACE weeks` → `DELETE menu_items` → `INSERT` items
- `itemCount` return value equals number of non-note rows
- Note rows stored with `name = ''`, `price = 0` (BR-U09)
- `is_vegetarian = 1` encoded correctly for vegetarian items
- `is_vegetarian = 0` encoded for non-vegetarian items

**`src/worker/features/upload-menu/route.test.ts`** (10 tests)
- `POST /api/admin/menu/preview` with valid OCR text → `200` with `WeekMenu`
- `POST /api/admin/menu/preview` with empty body → `400`
- `POST /api/admin/menu/preview` with oversized text (> 50 000 chars) → `400` (SECURITY-05, BR-U13)
- `POST /api/admin/menu/preview` with unparseable OCR → `422`
- `POST /api/admin/menu/preview` does not write to D1 (no `db.batch` call)
- `POST /api/admin/menu` with valid `WeekMenu` → `200` with saved item count
- `POST /api/admin/menu` with missing `weekId` → `400`
- `POST /api/admin/menu` with invalid `weekId` format → `400`
- `POST /api/admin/menu` with item price out of range → `400`
- `POST /api/admin/menu` with empty item name → `400`

---

## Interpreting Failures

| Failure Pattern | Likely Cause |
|---|---|
| `Cannot find module '@cloudflare/workers-types'` | Run `pnpm install` |
| `D1Database binding not found` | `vitest.config.ts` Workers config — check `wrangler.toml` binding name matches |
| `TypeError: crypto.randomUUID is not a function` | Test running outside Workers pool — check `vitest.config.ts` uses `@cloudflare/vitest-pool-workers` |
| TypeScript errors in test output | Run `pnpm typecheck` separately to isolate |
