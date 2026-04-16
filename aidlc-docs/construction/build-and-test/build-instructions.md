# Build Instructions — lunch.toi.vet

## Prerequisites

| Requirement | Version | Notes |
|---|---|---|
| Node.js | 20.x | LTS — used by GitHub Actions |
| pnpm | 10.7.0 | Specified in `package.json` `packageManager` field |
| Wrangler | 3.109.2 | Installed as devDependency — no global install needed |
| Cloudflare account | — | Required for D1 database creation and deployment |

---

## Step 1 — Install Dependencies

```bash
pnpm install
```

Expected output: `node_modules/` populated from `pnpm-lock.yaml`. No `npm install` — the project uses pnpm.

---

## Step 2 — Type Check

```bash
pnpm typecheck
```

Runs `tsc --noEmit`. Expected: zero errors. Catches type mismatches before running the Worker.

---

## Step 3 — Lint

```bash
pnpm lint
```

Runs Biome in check mode. Expected: zero lint errors, zero format violations.

To auto-fix formatting:
```bash
pnpm lint:fix
```

---

## Step 4 — Local Development Server

```bash
pnpm dev
```

Starts `wrangler dev` on `http://localhost:8787`. The Worker serves both the API and static frontend assets.

**First-time setup** — create and seed the local D1 database:
```bash
# Create the local D1 database (first time only)
pnpm wrangler d1 create lunch-toi-vet-db

# Copy the generated database_id into wrangler.toml [[d1_databases]] database_id field

# Apply schema to local dev database
pnpm wrangler d1 execute lunch-toi-vet-db --local --file src/worker/shared/db/schema.sql
```

After seeding, the public page at `http://localhost:8787/` will show "Geen menu beschikbaar voor deze week" until a menu is uploaded via the admin page.

---

## Step 5 — Production Deploy

Deployment is gated behind CI (tagged releases). To deploy manually:

```bash
# Authenticate with Cloudflare
pnpm wrangler login

# Deploy (requires CF_API_TOKEN or active login)
pnpm deploy
```

**One-time production setup** (before first deploy):
```bash
# Create production D1 database
pnpm wrangler d1 create lunch-toi-vet-db
# → copy the database_id into wrangler.toml

# Apply schema to production
pnpm wrangler d1 execute lunch-toi-vet-db --remote --file src/worker/shared/db/schema.sql
```

---

## Build Artifacts

| Artifact | Location | Notes |
|---|---|---|
| Worker bundle | Cloudflare (no local file) | `wrangler deploy` uploads directly |
| Static assets | `src/frontend/` | Served by Workers Assets — no build step needed |
| Type declarations | `node_modules/@cloudflare/workers-types` | Used at compile time only |

---

## Troubleshooting

### `pnpm dev` fails with Miniflare rate limiter error
- **Cause**: `wrangler.toml` `period` must be `10` or `60` for local dev — not `3600`
- **Status**: Fixed — `wrangler.toml` uses `period = 60`

### `tsc` reports `D1Database` not found
- **Cause**: `@cloudflare/workers-types` not installed or not referenced in `tsconfig.json`
- **Solution**: `pnpm install` then verify `tsconfig.json` has `"types": ["@cloudflare/workers-types"]`

### `wrangler d1 execute` fails with "database not found"
- **Cause**: `database_id` in `wrangler.toml` still has placeholder value `<set after: wrangler d1 create ...>`
- **Solution**: Run `wrangler d1 create lunch-toi-vet-db` and copy the returned ID into `wrangler.toml`
