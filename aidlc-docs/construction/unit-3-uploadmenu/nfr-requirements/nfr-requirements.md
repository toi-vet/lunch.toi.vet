# NFR Requirements — Unit 3: UploadMenu

## Performance

| Concern | Target | Rationale |
|---|---|---|
| `POST /api/admin/menu/preview` response | < 50ms | Pure-function parse of OCR text — no I/O, O(n) on text length; ~100 lines typical |
| `POST /api/admin/menu` response | < 500ms | D1 DELETE + INSERT transaction; ~40 rows maximum per week |
| OCR processing (client-side) | 5–30s | Tesseract.js on a typical menu image — acceptable for a once-per-week admin task |
| Admin endpoint throughput | ~1 req/week | Single admin, weekly upload — performance is not a concern |

OCR processing happens entirely in the browser — no server-side inference latency. The Worker only receives text.

---

## Security (applicable rules for Unit 3)

| Rule | Requirement | Implementation |
|---|---|---|
| SECURITY-05 | Input validation on both admin endpoints | `ocrText` max 50 000 chars; `weekMenu` fields validated (name, price range, weekId format) |
| SECURITY-06 | Least-privilege D1 binding | `command.ts` uses `INSERT OR REPLACE` and `DELETE` only for its own week_id; no `DROP`, `ALTER`, or cross-week mutations |
| SECURITY-08 | Both admin endpoints require CF Access auth | CF edge rejects unauthenticated requests before Worker runs; Worker does not re-validate JWT |
| SECURITY-09 | No stack traces in error responses | Unit 1 ErrorMiddleware covers this — no additional handling needed |
| SECURITY-11 | Rate limiting on admin endpoints | Covered by existing `securityMiddleware` + `RATE_LIMITER` binding from Unit 1 |
| SECURITY-12 | No hardcoded admin credentials | CF Access handles all authentication; no API keys or passwords in code |
| SECURITY-13 | SRI on Tesseract.js CDN `<script>`; image type/size validation in browser | `integrity` + `crossorigin="anonymous"` on Tesseract script tag; `admin.js` validates MIME type + 10 MB limit before OCR |
| SECURITY-14 | Log retention | CF Workers Logs captures all Worker errors; repeat failures surfaced via CF dashboard |
| SECURITY-15 | Fail-closed on errors | Unit 1 ErrorMiddleware catches all unhandled exceptions; D1 failures return 500 with generic message |

---

## Testability / Maintainability

| Concern | Requirement | Implementation |
|---|---|---|
| Parser testability | `parser.ts` is a pure function | Input: `string`, output: `ParseResult` — no I/O, no side effects; test with raw OCR strings directly |
| Command testability | `command.ts` accepts `D1Database` binding | Injectable stub in tests (same pattern as Unit 2 `query.ts`) |
| Route testability | Both handlers via `createApp(env).request()` | Hono request injection with mocked D1 (same pattern as Unit 2 `route.test.ts`) |
| Frontend testing | No unit tests for `admin.js` | Manual browser testing sufficient for a once-per-week admin UI at this scale |
| Parser edge case coverage | OCR noise, missing date line, unrecognised lines | Unit tests must cover: missing date, garbled price, day with notes only, `(v)` variants, comma decimal separator |

---

## Availability

Unit 3 inherits CF Workers global availability (99.9%+). Admin uploads are asynchronous from the user's perspective — if the Worker is unavailable, the admin retries manually. No additional HA design needed for a once-per-week operation.

---

## Accessibility (Admin Page)

| Criterion | Level | Implementation |
|---|---|---|
| Keyboard access to file drop zone | A | `role="button"` + `tabindex="0"` + `keydown` handler on `#drop-zone` |
| Progress announced to screen readers | A | `aria-live="polite"` on progress label |
| Error messages announced | A | `role="alert"` on `#error-state` |
| Form inputs labelled | A | `aria-label` on all item inputs in the edit table |
| Language | A | `<html lang="nl">` |

Full WCAG 2.1 AA is desirable but not blocking — admin is a single internal user. Keyboard accessibility and screen reader announcements are required.

---

## No New Dependencies Required

| Concern | Decision |
|---|---|
| Server-side parsing | Pure TypeScript — no additional npm packages |
| Client-side OCR | Tesseract.js loaded from CDN (not bundled) — no change to `package.json` |
| D1 writes | Same `D1Database` binding already configured in `wrangler.toml` |
