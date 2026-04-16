# Deployment Architecture — Unit 1: Foundation

## Architecture Diagram

```
Internet
  |
  v
Cloudflare Network (Edge PoPs globally)
  |
  +-- Cloudflare Access (Zero Trust)
  |     Intercepts requests to: /admin, /api/admin/*
  |     Allows only: authenticated users (email policy)
  |     Passes: Cf-Access-Jwt-Assertion header to Worker
  |
  +-- Cloudflare Workers Runtime
  |     Worker: lunch-toi-vet
  |     |
  |     +-- Workers Assets binding (ASSETS)
  |     |     Serves: src/frontend/ static files
  |     |     Routes: GET / -> index.html
  |     |              GET /admin -> admin.html
  |     |              GET /js/*, GET /css/*
  |     |
  |     +-- D1 binding (DB)
  |     |     Database: lunch-toi-vet-db
  |     |     Tables: weeks, menu_items
  |     |
  |     +-- Rate Limiter binding (RATE_LIMITER)
  |           Namespace: 1001
  |           Limit: 20 req/IP/hour (sliding window)
  |
  +-- Cloudflare Workers Logs
        Log retention: 90 days (configured in CF dashboard)
        Log format: structured JSON
```

## Request Routing

| Request | Path | CF Access Gate | Handler |
|---|---|---|---|
| Public menu page | `GET /` | No | Workers Assets → `index.html` |
| Public API | `GET /api/menu` | No | Worker → GetMenu slice |
| Admin page | `GET /admin` | Yes | Workers Assets → `admin.html` |
| Admin API | `POST /api/admin/menu` | Yes | Worker → UploadMenu slice |
| Static assets | `GET /js/*`, `/css/*` | No | Workers Assets |

## Environment Configuration

| Environment | Trigger | ALLOWED_ORIGIN | ENVIRONMENT var |
|---|---|---|---|
| Local dev | `wrangler dev` | `http://localhost:8787` | `development` |
| Production | `v*` git tag → GitHub Actions | `https://lunch.toi.vet` | `production` |

## One-Time Setup Checklist

```
Infrastructure provisioning (done once):
[ ] wrangler d1 create lunch-toi-vet-db               -- creates D1 instance
[ ] Copy database_id into wrangler.toml
[ ] wrangler d1 execute ... --remote --file schema.sql -- applies schema to production
[ ] Configure Cloudflare Access Application in Zero Trust dashboard
[ ] Add CF_API_TOKEN secret to GitHub repository
[ ] Deploy once (wrangler deploy or push a v* tag) -- CF auto-creates
    lunch.toi.vet DNS record because toi.vet is already on Cloudflare;
    no manual DNS step required
```

## Security Compliance Summary (Infrastructure Layer)

| SECURITY Rule | Status | Evidence |
|---|---|---|
| SECURITY-01 | N/A | D1 encryption at rest managed by CF platform |
| SECURITY-02 | N/A | CF network intermediaries managed by CF platform |
| SECURITY-04 | Compliant | SecurityMiddleware applies headers on every response |
| SECURITY-06 | N/A | No IAM policies — CF Access + D1 binding permissions |
| SECURITY-07 | N/A | CF network config is platform-managed |
| SECURITY-08 | Compliant | CF Access gates admin routes; CORS in SecurityMiddleware |
| SECURITY-10 | Compliant | `package-lock.json` committed; `npm audit` in CI pipeline |
| SECURITY-11 | Compliant | CF Rate Limiter binding on `POST /api/admin/menu` |
| SECURITY-14 | Compliant | CF Workers Logs with 90-day retention; alerting configurable in CF dashboard |
