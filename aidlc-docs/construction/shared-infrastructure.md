# Shared Infrastructure

All three units deploy to the same single Cloudflare Worker and share the following infrastructure resources. This document is the single source of truth for shared infrastructure — Units 2 and 3 reference it rather than re-specifying these resources.

## Shared Resources

| Resource | Type | Name | Used By |
|---|---|---|---|
| Cloudflare Worker | Workers runtime | `lunch-toi-vet` | All units |
| D1 Database | Cloudflare D1 | `lunch-toi-vet-db` | Unit 1 (schema), Unit 2 (read), Unit 3 (write) |
| Rate Limiter | CF Rate Limiting binding | `RATE_LIMITER` | Unit 1 (Foundation — SecurityMiddleware) |
| Workers Assets | CF Workers Assets | `ASSETS` binding | Unit 2 (public page), Unit 3 (admin page) |
| CF Access Application | Cloudflare Zero Trust | `lunch.toi.vet admin` | Unit 3 (admin routes) |
| CF Workers Logs | Log sink | — | All units (via Logger) |
| GitHub Actions | CI/CD | `deploy.yml` | All units (single pipeline) |

## Deployment Model

All units are built into and deployed as a **single Cloudflare Worker**. There is no microservice separation — the vertical slice architecture is a code organisation pattern, not a deployment boundary.

```
Single wrangler deploy
  └── Deploys: Worker code (all slices) + static assets (all frontend pages)
  └── Uses: shared D1 database, shared Rate Limiter, shared CF Access config
```

## Build Order Dependency

Infrastructure resources are provisioned once (Unit 1 setup) and then shared:

```
Unit 1: Foundation
  └── Provisions D1, wrangler.toml, CI/CD pipeline, CF Access config
        |
        +-- Unit 2: GetMenu    (uses DB binding, ASSETS binding)
        +-- Unit 3: UploadMenu (uses DB binding, RATE_LIMITER binding, CF Access)
```
