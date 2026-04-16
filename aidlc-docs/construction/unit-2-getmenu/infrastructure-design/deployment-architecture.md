# Deployment Architecture — Unit 2: GetMenu

## Request Flow: Public Menu Page

```
User Browser
  │
  ├── GET /                              (static HTML)
  │     └── CF Workers Assets           → serves src/frontend/index.html
  │
  ├── GET /js/menu.js                    (static JS)
  │     └── CF Workers Assets           → serves src/frontend/js/menu.js
  │
  ├── GET /css/menu.css                  (static CSS)
  │     └── CF Workers Assets           → serves src/frontend/css/menu.css
  │
  └── GET /api/menu                      (dynamic API)
        └── CF Edge Cache
              ├── HIT  → return cached JSON response           (< 10ms)
              └── MISS → CF Worker (Hono)
                           └── get-menu/route.ts
                                 └── getWeekWindow(now)
                                       └── getWeekMenus(DB, weekIds)
                                             └── D1 SELECT query
                                                   └── JSON response
                                                         └── Cache stored at CF edge (1hr TTL)
```

---

## Deployment Scope

Unit 2 is deployed as part of the same Worker deployment that was established in Unit 1. No separate deployment pipeline or environment is needed.

```
GitHub push (v* tag)
  └── GitHub Actions: deploy.yml
        ├── npm ci
        ├── biome ci (lint)
        ├── npm audit
        ├── vitest run
        └── wrangler deploy
              └── Uploads to Cloudflare Workers
                    ├── Worker script (includes get-menu route)
                    └── Static assets (includes index.html, menu.js, menu.css)
```

---

## Environment Topology

```
                    ┌─────────────────────────────┐
                    │      Cloudflare Network      │
                    │                              │
  User Browser ────►│  CF Edge Cache               │
                    │  (lunch.toi.vet)             │
                    │    │                         │
                    │    ├── Static assets (miss)  │
                    │    │     └── Workers Assets  │
                    │    │                         │
                    │    └── /api/menu (miss)      │
                    │          └── Worker Script   │
                    │                └── D1        │
                    │                              │
                    └─────────────────────────────┘
```

---

## Security Boundary

| Path | CF Access | Rate Limiter | Auth in Worker |
|---|---|---|---|
| `GET /` | No | No | None (public) |
| `GET /js/menu.js` | No | No | None (public) |
| `GET /css/menu.css` | No | No | None (public) |
| `GET /api/menu` | No | No | None — intentionally public (SECURITY-08) |
| `GET /admin` | Yes | Yes (Unit 1) | CF Access JWT |
| `POST /api/admin/*` | Yes | Yes (Unit 1) | CF Access JWT |

The public menu path is entirely unauthenticated. CF's global network provides DDoS protection and rate limiting at the infrastructure level for non-admin routes.

---

## Cache Invalidation Strategy

Unit 3 (Admin+OCR) will upload new menus via `POST /api/admin/menu`. After a successful upload, two strategies apply:

1. **Natural expiry** — The 1-hour `s-maxage` means stale data is served for at most 1 hour after an upload. Acceptable for a ~100 user internal tool where menus are uploaded once per week.
2. **Manual purge** (optional, Unit 3 decision) — `wrangler pages deployment tail` or Cloudflare Cache API `caches.default.delete()` can be called post-upload to immediately invalidate the `/api/menu` cache. This decision is deferred to Unit 3 design.
