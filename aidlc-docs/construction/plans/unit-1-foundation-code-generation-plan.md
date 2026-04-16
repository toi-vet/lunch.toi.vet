# Code Generation Plan — Unit 1: Foundation

## Unit Context
- **Unit**: Unit 1 — Foundation
- **Workspace root**: `D:/repos/topicus/lunch.toi.vet`
- **Project type**: Greenfield, single package
- **Code location**: workspace root (never aidlc-docs/)
- **Dependencies**: none (Foundation is built first)
- **Requirements covered**: FR-03, FR-04 (schema), NFR-01 through NFR-04 cross-cutting

## Stories / Requirements Implemented
- [x] FR-03: Admin area and mutating endpoints protected (CF Access config in wrangler.toml)
- [x] FR-04: D1 schema with weeks + menu_items tables, full history retention
- [x] NFR-01: CF Workers + TypeScript project scaffold
- [x] NFR-03: SecurityMiddleware (SECURITY-04, -08, -11), ErrorMiddleware (SECURITY-09/-15), Logger (SECURITY-03)
- [x] NFR-04: TypeScript strict mode, Biome config, Vitest config

---

## Generation Steps

### Step 1 — Project scaffold files
- [x] Create `package.json` — dependencies (hono, wrangler, @cloudflare/workers-types, vitest, @cloudflare/vitest-pool-workers, @biomejs/biome), scripts (dev, deploy, test, lint, typecheck)
- [x] Create `tsconfig.json` — strict mode, ES2022 target, Workers types
- [x] Create `biome.json` — linting + formatting rules
- [x] Create `.gitignore` — node_modules, .wrangler, dist

### Step 2 — wrangler.toml
- [x] Create `wrangler.toml` — full config per infrastructure design (Worker name, entry, assets, D1 binding, Rate Limiter binding, custom domain, vars)

### Step 3 — Shared types
- [x] Create `src/worker/shared/types.ts` — `Env`, `WeekMenu`, `DayMenu`, `MenuItem`, `DayOfWeek`, `DAY_ORDER`, `ParseResult`, `ParseError`

### Step 4 — Logger
- [x] Create `src/worker/shared/lib/logger.ts` — `createLogger(correlationId)`, structured JSON output, log levels
- [x] Create `src/worker/shared/lib/logger.test.ts` — unit tests: correct JSON shape, correlationId propagation, no PII in output

### Step 5 — Error middleware
- [x] Create `src/worker/shared/middleware/error.ts` — Hono error handler middleware, generic responses, logger integration
- [x] Create `src/worker/shared/middleware/error.test.ts` — unit tests: generic message on error, correct status codes, no stack trace in response

### Step 6 — Security middleware
- [x] Create `src/worker/shared/middleware/security.ts` — security headers (both CSP variants), CORS, rate limit check
- [x] Create `src/worker/shared/middleware/security.test.ts` — unit tests: all 5 headers present, correct CSP per route, CORS rejection, rate limit 429

### Step 7 — D1 schema
- [x] Create `src/worker/shared/db/schema.sql` — `weeks` table, `menu_items` table with CHECK constraints and CASCADE, index

### Step 8 — Worker entry point
- [x] Create `src/worker/index.ts` — `createApp(env)`, middleware registration order, route stubs for Unit 2 + 3 (to be filled in), `export default { fetch }`

### Step 9 — CI/CD pipeline
- [x] Create `.github/workflows/deploy.yml` — CI job (npm ci, biome ci, npm audit, vitest run) + deploy job (on v* tags, wrangler-action)

### Step 10 — Vitest config
- [x] Create `vitest.config.ts` — cloudflare pool workers environment, test file patterns

### Step 11 — Code summary documentation
- [x] Create `aidlc-docs/construction/unit-1-foundation/code/code-summary.md` — list of all files created, key decisions, test coverage notes
