# Infrastructure Design — Unit 3: UploadMenu

## Logical Component → Infrastructure Mapping

| Logical Component | Cloudflare Service | Notes |
|---|---|---|
| `POST /api/admin/menu/preview` route | Cloudflare Workers (existing) | New route in same Worker — no new compute |
| `POST /api/admin/menu` route | Cloudflare Workers (existing) | Replaces 501 stub — no new compute |
| `parser.ts` | Cloudflare Workers (existing) | Pure function runs in Worker process — no external service |
| `command.ts` D1 batch | Cloudflare D1 (existing `DB` binding) | Write operations (DELETE + INSERT) — same binding as Unit 2 reads |
| `src/frontend/admin.html` | Cloudflare Workers Assets (existing) | Served at `GET /admin` via `ASSETS` binding |
| `src/frontend/js/admin.js` | Cloudflare Workers Assets (existing) | Served at `GET /js/admin.js` |
| `src/frontend/css/admin.css` | Cloudflare Workers Assets (existing) | Served at `GET /css/admin.css` |
| Tesseract.js OCR library | jsDelivr CDN (external, client-side only) | Loaded by browser — not bundled into Worker; SRI-pinned |
| Admin authentication | Cloudflare Access (existing, Zero Trust) | Already configured for `/admin` + `/api/admin/*` — no changes needed |
| Rate limiting | CF Workers Rate Limiter (existing `RATE_LIMITER` binding) | Already applied to admin routes by `securityMiddleware` |

---

## No New Infrastructure Services Required

| Service | Provisioned In | Unit 3 Action |
|---|---|---|
| Cloudflare Workers | Unit 1 | Reuse — add two new routes |
| Cloudflare D1 (`lunch-toi-vet-db`) | Unit 1 | Reuse — add write operations (same binding) |
| Cloudflare Workers Assets | Unit 1 | Reuse — add 3 admin frontend files to `src/frontend/` |
| Cloudflare Access (Zero Trust) | Unit 1 | Reuse — `/api/admin/*` already protected; no new application needed |
| Rate Limiter (`RATE_LIMITER`) | Unit 1 | Reuse — already applied to admin routes via `securityMiddleware` |
| GitHub Actions CI/CD | Unit 1 | Reuse — Unit 3 files included in same build/deploy |

---

## Route Registration

Unit 3 registers two new routes (replacing the existing 501 stub) in `src/worker/index.ts`:

```
POST /api/admin/menu/preview  →  src/worker/features/upload-menu/route.ts (previewMenuHandler)
POST /api/admin/menu          →  src/worker/features/upload-menu/route.ts (saveMenuHandler)
```

Both routes are downstream of the `securityMiddleware` which applies rate limiting. CF Access at the edge handles authentication before the Worker runs.

---

## Static Asset Serving

Three new files added under `src/frontend/` (already configured as Workers Assets directory):

| File path | Served at URL | Auth |
|---|---|---|
| `src/frontend/admin.html` | `GET /admin` | CF Access (existing policy) |
| `src/frontend/js/admin.js` | `GET /js/admin.js` | None (public URL, but page context is protected) |
| `src/frontend/css/admin.css` | `GET /css/admin.css` | None (public URL) |

> Note: CF Access protects `/admin` (the page). The JS/CSS assets at `/js/admin.js` and `/css/admin.css` are technically publicly reachable URLs, but they contain no secrets — Tesseract.js and DOM manipulation only.

---

## wrangler.toml Changes

**None required.** The existing configuration covers all Unit 3 needs:
- `[assets]` already points to `src/frontend/`
- `[[d1_databases]]` binding `DB` is available to all route handlers
- `[[unsafe.bindings]]` rate limiter already configured
- `[[routes]]` custom domain covers all paths including `/api/admin/*` and `/admin`
