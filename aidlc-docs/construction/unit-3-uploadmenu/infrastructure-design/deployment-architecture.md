# Deployment Architecture — Unit 3: UploadMenu

## Request Flow: Admin Upload

```
Admin Browser
  │
  ├── GET /admin                          (admin page)
  │     └── CF Access check
  │           FAIL → CF login redirect
  │           PASS → CF Workers Assets → serves src/frontend/admin.html
  │
  ├── GET /js/admin.js                    (admin JS)
  │     └── CF Workers Assets            → serves src/frontend/js/admin.js
  │
  │   [browser loads Tesseract.js from jsDelivr CDN — SRI verified by browser]
  │
  │   [admin selects image → Tesseract.js runs OCR locally → raw text]
  │
  ├── POST /api/admin/menu/preview        (parse only — no DB write)
  │     └── CF Access check
  │           FAIL → 403
  │           PASS → CF Worker (Hono)
  │                    └── securityMiddleware (rate limit check)
  │                    └── previewMenuHandler
  │                          └── validate ocrText
  │                          └── parser.ts(ocrText) → ParseResult
  │                          └── return PreviewResponse (WeekMenu JSON)
  │
  │   [admin reviews + edits parsed data in browser]
  │
  └── POST /api/admin/menu                (save to D1)
        └── CF Access check
              FAIL → 403
              PASS → CF Worker (Hono)
                       └── securityMiddleware (rate limit check)
                       └── saveMenuHandler
                             └── validate WeekMenu
                             └── command.ts → db.batch([DELETE, INSERT OR REPLACE, INSERT...])
                             └── return SaveMenuResponse
```

---

## Deployment Scope

Unit 3 is deployed as part of the same Worker deployment established in Unit 1. No separate pipeline or environment needed.

```
GitHub push (v* tag)
  └── GitHub Actions: deploy.yml
        ├── npm ci
        ├── biome ci
        ├── npm audit
        ├── vitest run
        └── wrangler deploy
              └── Uploads to Cloudflare Workers
                    ├── Worker script (includes upload-menu routes + parser)
                    └── Static assets (includes admin.html, admin.js, admin.css)
```

---

## Security Boundary

| Path | CF Access | Rate Limiter | D1 Operations |
|---|---|---|---|
| `GET /admin` | Yes | No | None |
| `GET /js/admin.js` | No | No | None |
| `GET /css/admin.css` | No | No | None |
| `POST /api/admin/menu/preview` | Yes | Yes | None (parse only) |
| `POST /api/admin/menu` | Yes | Yes | DELETE + INSERT (batch) |
| `GET /api/menu` | No | No | SELECT (Unit 2) |

---

## Cache Invalidation

After a successful `POST /api/admin/menu`, the newly stored menu will be served by `GET /api/menu` on the next cache miss (within 1 hour per `s-maxage=3600`). For the internal ~100-user audience with weekly uploads, natural expiry is acceptable — no active cache purge is implemented.
