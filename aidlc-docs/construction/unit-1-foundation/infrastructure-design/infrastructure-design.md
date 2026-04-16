# Infrastructure Design — Unit 1: Foundation

## Logical Component → Infrastructure Mapping

| Logical Component | Cloudflare Service | Configuration |
|---|---|---|
| WorkerApp (Hono) | Cloudflare Workers | `wrangler.toml` — worker name, compatibility date, entry point |
| Static frontend assets | Cloudflare Workers Assets | `wrangler.toml` — `[assets]` directory pointing to `src/frontend/` |
| D1 database | Cloudflare D1 | `wrangler.toml` — `[[d1_databases]]` binding named `DB` |
| Rate Limiter | CF Workers Rate Limiting | `wrangler.toml` — `[[unsafe.bindings]]` rate limit binding named `RATE_LIMITER` |
| Admin authentication | Cloudflare Access (Zero Trust) | CF dashboard — Access Application covering `/admin` and `/api/admin/*` |
| Log sink | Cloudflare Workers Logs | Automatic — `console.log` in Worker captured by CF platform |
| CI/CD pipeline | GitHub Actions | `.github/workflows/deploy.yml` — lint, test, deploy on `v*` tags |

---

## wrangler.toml (complete Foundation configuration)

```toml
name = "lunch-toi-vet"
main = "src/worker/index.ts"
compatibility_date = "2025-01-01"
compatibility_flags = ["nodejs_compat"]

[assets]
directory = "src/frontend"
binding = "ASSETS"

[[d1_databases]]
binding = "DB"
database_name = "lunch-toi-vet-db"
database_id = "<set after: wrangler d1 create lunch-toi-vet-db>"

[[unsafe.bindings]]
type = "ratelimit"
name = "RATE_LIMITER"
namespace_id = "1001"
simple = { limit = 20, period = 3600 }

[[routes]]
pattern = "lunch.toi.vet"
custom_domain = true

[vars]
ENVIRONMENT = "production"
ALLOWED_ORIGIN = "https://lunch.toi.vet"

[dev]
port = 8787

[env.development.vars]
ENVIRONMENT = "development"
ALLOWED_ORIGIN = "http://localhost:8787"
```

**Notes:**
- `database_id` is populated after running `wrangler d1 create lunch-toi-vet-db` (one-time setup)
- `nodejs_compat` flag enables `crypto.randomUUID()` and other Node.js globals in the Worker
- `[triggers] custom_domains` attaches `lunch.toi.vet` to the Worker — since `toi.vet` is already managed by Cloudflare, CF automatically creates the DNS record on first deploy; no manual DNS step required
- `ALLOWED_ORIGIN` for production set here; can be overridden per environment

---

## D1 Database Setup

**One-time provisioning commands:**
```bash
# Create the D1 database
wrangler d1 create lunch-toi-vet-db

# Apply schema (local dev)
wrangler d1 execute lunch-toi-vet-db --local --file src/worker/shared/db/schema.sql

# Apply schema (production)
wrangler d1 execute lunch-toi-vet-db --remote --file src/worker/shared/db/schema.sql
```

**Migration strategy:** Schema changes applied via `wrangler d1 execute` with versioned SQL files. No ORM migration framework — plain SQL files in `src/worker/shared/db/`.

---

## Cloudflare Access Setup (admin auth — one-time configuration)

Performed in the Cloudflare Zero Trust dashboard:

1. Navigate to **Zero Trust → Access → Applications → Add an application**
2. Application type: **Self-hosted**
3. Application domain: `lunch.toi.vet`
4. Application paths: `/admin`, `/api/admin/*`
5. Session duration: 8 hours
6. Identity provider: email OTP (or connect to company IdP)
7. Policy: **Allow** — email ends with `@<company-domain>`

The Worker receives requests with the `Cf-Access-Jwt-Assertion` header already validated by the CF edge. No token validation code is needed in the Worker itself.

---

## GitHub Actions CI/CD Pipeline

```yaml
# .github/workflows/deploy.yml
name: CI/CD

on:
  push:
    branches: [main]        # run tests on every push to main
  create:
    tags:
      - 'v*'                # deploy only on version tags

jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npx biome ci
      - run: npm audit --audit-level=high
      - run: npx vitest run

  deploy:
    needs: ci
    runs-on: ubuntu-latest
    if: startsWith(github.ref, 'refs/tags/v')
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CF_API_TOKEN }}
```

**GitHub secret required:** `CF_API_TOKEN` — Cloudflare API token with Workers Deploy permission (set in GitHub repo Settings → Secrets).
