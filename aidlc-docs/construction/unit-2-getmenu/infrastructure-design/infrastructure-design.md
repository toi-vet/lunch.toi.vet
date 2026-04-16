# Infrastructure Design — Unit 2: GetMenu

## Logical Component → Infrastructure Mapping

| Logical Component | Cloudflare Service | Notes |
|---|---|---|
| `GET /api/menu` route handler | Cloudflare Workers (existing) | New route in same Worker — no new compute resource |
| `getWeekMenus()` D1 query | Cloudflare D1 (existing `DB` binding) | Read-only `SELECT` — reuses same binding defined in Unit 1 |
| `getWeekId()` / `getWeekWindow()` | Cloudflare Workers (existing) | Pure functions — run in Worker process; no external service |
| `Cache-Control: public, s-maxage=3600` | Cloudflare Edge Cache | Activated by response header — no `wrangler.toml` config needed |
| `src/frontend/index.html` | Cloudflare Workers Assets (existing) | Static file served at `GET /` via `ASSETS` binding |
| `src/frontend/js/menu.js` | Cloudflare Workers Assets (existing) | Served at `GET /js/menu.js` |
| `src/frontend/css/menu.css` | Cloudflare Workers Assets (existing) | Served at `GET /css/menu.css` |
| Error / empty / loading states | Browser DOM (client-side) | No infrastructure — pure HTML+JS |

---

## No New Infrastructure Services Required

Unit 2 is entirely additive within the existing Worker deployment. All services were provisioned in Unit 1:

| Service | Provisioned In | Unit 2 Action |
|---|---|---|
| Cloudflare Workers | Unit 1 | Reuse — add new route |
| Cloudflare D1 (`lunch-toi-vet-db`) | Unit 1 | Reuse — read-only queries |
| Cloudflare Workers Assets | Unit 1 | Reuse — add frontend files to `src/frontend/` |
| Cloudflare Edge Cache | Unit 1 (infra exists) | Activated by setting `Cache-Control` in route handler |
| Cloudflare Access (Zero Trust) | Unit 1 | Not applicable — `/api/menu` is intentionally public (SECURITY-08) |
| Rate Limiter (`RATE_LIMITER`) | Unit 1 | Not applied to `/api/menu` — public read-only endpoint; CF global DDoS protection is sufficient |
| GitHub Actions CI/CD | Unit 1 | Reuse — Unit 2 files included in same build/deploy |

---

## Route Registration

Unit 2 registers one new route in the existing Hono app (`src/worker/index.ts`):

```
GET /api/menu  →  src/worker/features/get-menu/route.ts
```

No authentication middleware on this route (`/api/menu` is public per FR-02, SECURITY-08).

---

## Static Asset Serving

Cloudflare Workers Assets automatically serves any file placed under `src/frontend/` (configured in Unit 1 `wrangler.toml` as `[assets] directory = "src/frontend"`).

Unit 2 adds three files:

| File path | Served at URL |
|---|---|
| `src/frontend/index.html` | `GET /` (and `GET /index.html`) |
| `src/frontend/js/menu.js` | `GET /js/menu.js` |
| `src/frontend/css/menu.css` | `GET /css/menu.css` |

The Hono router does **not** handle these paths — CF Workers Assets intercepts requests for static files before the Worker script runs.

---

## Edge Caching

CF edge caching for `GET /api/menu` is activated purely in code — no infrastructure configuration required:

```typescript
// In src/worker/features/get-menu/route.ts
return c.json(responseBody, 200, {
  'Cache-Control': 'public, s-maxage=3600, max-age=0',
});
```

- `s-maxage=3600` — CF edge caches the response for 1 hour
- `max-age=0` — browsers do not cache (always fetches from CF edge)
- Cache is automatically invalidated when a new menu is uploaded (Unit 3 will purge or wait for natural expiry)

---

## wrangler.toml Changes

**None required.** The `wrangler.toml` defined in Unit 1 already covers all Unit 2 needs:
- `[assets]` block covers new frontend files
- `[[d1_databases]]` binding `DB` is available to all route handlers
- `[[routes]]` custom domain covers all paths including `/api/menu` and `/`
