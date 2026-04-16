# Infrastructure Design Plan — Unit 3: UploadMenu

## Status: COMPLETE (no questions needed — all infrastructure inherited from Unit 1)

## Steps

- [x] Step 1: Analyze Unit 3 functional + NFR design artifacts
- [x] Step 2: Identify infrastructure needs — all reuse Unit 1; no new services required
- [x] Step 3: Generate infrastructure-design.md
- [x] Step 4: Generate deployment-architecture.md

## Key Finding

Unit 3 introduces no new Cloudflare services. All infrastructure was provisioned in Unit 1. Unit 3 adds:
- Two new Worker routes: `POST /api/admin/menu/preview` and `POST /api/admin/menu`
- New static assets: `src/frontend/admin.html`, `src/frontend/js/admin.js`, `src/frontend/css/admin.css`
- D1 write operations (DELETE + INSERT via `db.batch()`) — same `DB` binding, no wrangler.toml change
- CF Access already covers `/admin` and `/api/admin/*` — no new Access Application needed
- Tesseract.js loaded from CDN — no bundling, no wrangler.toml change
