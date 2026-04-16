# Business Rules — Unit 1: Foundation

## BR-01: Correlation ID Generation
- Every HTTP request MUST receive a unique UUID v4 correlation ID at the entry point
- The ID is generated using `crypto.randomUUID()` (available natively in CF Workers)
- The ID MUST appear in every log line emitted during that request's lifetime
- The ID MUST be included in the HTTP response as header `X-Request-Id`
- The ID MUST NOT be used as a security token (it is observability-only)

## BR-02: HTTP Security Headers
Every response (API and static asset) MUST include the following headers:

| Header | Required Value |
|---|---|
| `Content-Security-Policy` | See BR-03 |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `X-Request-Id` | `<correlationId>` (UUID v4) |

## BR-03: Content Security Policy
Two separate CSP policies apply based on the page served.

**Public menu page (`/`):**
```
default-src 'self';
style-src 'self';
script-src 'self';
img-src 'self';
font-src 'self';
connect-src 'self';
frame-ancestors 'none'
```

**Admin page (`/admin`):**
```
default-src 'self';
style-src 'self';
script-src 'self' https://cdnjs.cloudflare.com;
script-src-elem 'self' https://cdnjs.cloudflare.com;
worker-src blob:;
img-src 'self' blob: data:;
font-src 'self';
connect-src 'self' https://cdnjs.cloudflare.com;
frame-ancestors 'none'
```

- `cdnjs.cloudflare.com` is allowed for Tesseract.js and its WASM worker
- `worker-src blob:` is required because Tesseract.js spawns a Web Worker from a blob URL
- `img-src blob: data:` is required for local image preview before upload
- No `unsafe-inline` or `unsafe-eval` permitted on either page

**Note**: Tesseract.js loaded from `cdnjs.cloudflare.com` MUST include the `integrity` (SRI hash) attribute in the `<script>` tag — SECURITY-13.

## BR-04: CORS Policy
- `Access-Control-Allow-Origin` MUST be set to the application's own origin only (never `*`)
- Admin endpoints MUST reject preflight requests from non-allowed origins with `403`
- The allowed origin is configured via an environment variable (`ALLOWED_ORIGIN`) in `wrangler.toml`

## BR-05: Rate Limiting
- Rate limiting applies ONLY to `POST /api/admin/menu`
- Limit: **20 requests per IP per 60-minute sliding window**
- Implementation: CF Workers Rate Limiter binding (`RATE_LIMITER` in `wrangler.toml`)
- On limit exceeded: return `429 Too Many Requests` with body `{ "error": "Too many requests" }`
- Rate limiting check occurs BEFORE any request body parsing

## BR-06: Error Response Format
All error responses from the Worker MUST follow this shape:
```json
{ "error": "<generic human-readable message>", "requestId": "<correlationId>" }
```
- Production responses MUST NOT include stack traces, file paths, or framework version details
- HTTP status codes must be semantically correct (400 for validation, 401/403 for auth, 429 for rate limit, 500 for unexpected)

## BR-07: Log Content Rules
Logs MUST include: `timestamp`, `correlationId`, `level`, `message`.
Logs MUST NOT include:
- Passwords, tokens, or API keys
- Full request bodies (may contain sensitive data)
- Cloudflare Access JWT contents
- Any field that could be PII (full IP addresses should be avoided in production logs)

## BR-08: D1 Schema Constraints
- `week_id` is the primary key of `weeks` — format enforced as `YYYY-WNN` (e.g. `2026-W14`)
- `week_start` and `week_end` are ISO date strings (`YYYY-MM-DD`)
- `day` in `menu_items` MUST be one of: `maandag`, `dinsdag`, `woensdag`, `donderdag`, `vrijdag`
- `price` MUST be a non-negative REAL (euros)
- `is_vegetarian` MUST be `0` or `1` (SQLite boolean)
- `sort_order` MUST be a non-negative INTEGER (preserves OCR line order)
- Deleting a `weeks` row cascades to `menu_items` via `ON DELETE CASCADE`
- No other deletions are performed — full history is retained
