# Logical Components — Unit 1: Foundation

## Component Map

```
CF Edge
  |
  +-- Cloudflare Access          [external — auth gate for /admin/* routes]
  |
  v
Cloudflare Worker Runtime
  |
  +-- WorkerApp (Hono)
  |     |
  |     +-- ErrorMiddleware       [pattern: Chain of Responsibility, outermost]
  |     |     └── catches all throws, logs via Logger, returns generic JSON
  |     |
  |     +-- SecurityMiddleware    [pattern: Chain of Responsibility + Defense in Depth]
  |     |     +-- RateLimiter     [CF binding: RATE_LIMITER — sliding window 20/hr/IP]
  |     |     └── header injector [appends security headers to every response]
  |     |
  |     +-- Route Handlers        [feature slices — Unit 2 and 3]
  |           └── use Logger from context
  |
  +-- Logger (per-request)        [pattern: Structured Logging + Correlation ID]
  |     └── writes JSON to console.log → CF Workers Logs
  |
  +-- crypto.randomUUID()         [platform API — UUID v4 generation]
  |
  v
Cloudflare Workers Logs           [external — log sink, 90-day retention]

Cloudflare D1                     [external — database, bound as env.DB]
CF Workers Rate Limiter           [external — bound as env.RATE_LIMITER]
```

---

## Logical Component Descriptions

### WorkerApp
- **Type**: Hono application instance
- **Responsibility**: Compose middleware and routes; export `fetch` handler
- **Lifecycle**: Created once per isolate startup via `createApp(env)`
- **Inputs**: `Request`, `Env`, `ExecutionContext`
- **Outputs**: `Response`

### ErrorMiddleware
- **Type**: Hono middleware (outermost)
- **Responsibility**: Catch all unhandled errors; log with correlation ID; return safe `{ error, requestId }` JSON
- **Pattern**: Chain of Responsibility terminator; Fail-Safe Defaults
- **State**: Stateless
- **Dependencies**: Logger (from Hono context)

### SecurityMiddleware
- **Type**: Hono middleware
- **Responsibility**: Rate limit check (admin routes) + security header injection (all routes)
- **Pattern**: Chain of Responsibility; Defense in Depth; Fail-Fast
- **State**: Stateless (rate limit state owned by CF binding)
- **Dependencies**: `RATE_LIMITER` binding, `ALLOWED_ORIGIN` env var

### Logger
- **Type**: Per-request utility object
- **Responsibility**: Emit structured JSON log lines to `console.log`
- **Pattern**: Correlation ID Propagation; Structured Logging
- **State**: Holds `correlationId` for the duration of one request; never shared across requests
- **Construction**: `createLogger(correlationId: string): Logger`
- **Log sink**: Cloudflare Workers Logs (captured from `console.log`)

### CF Workers Rate Limiter (binding)
- **Type**: Platform-managed binding (`env.RATE_LIMITER`)
- **Responsibility**: Track and enforce 20 requests/IP/60-min sliding window
- **Configuration**: Declared in `wrangler.toml` under `[[unsafe.bindings]]` or `[rate_limiting]`
- **API**: `env.RATE_LIMITER.limit({ key: clientIp })` → `{ success: boolean }`

### Cloudflare D1 (binding)
- **Type**: Platform-managed binding (`env.DB`)
- **Responsibility**: SQLite database; `weeks` + `menu_items` tables
- **Configuration**: Declared in `wrangler.toml` under `[[d1_databases]]`
- **Schema**: Applied via `wrangler d1 execute DB --file src/worker/shared/db/schema.sql`

### Cloudflare Access (external)
- **Type**: Cloudflare platform service (Zero Trust)
- **Responsibility**: Authenticate requests to `/admin` and `/api/admin/*` before they reach the Worker
- **Configuration**: CF dashboard — Access Application covering the admin routes
- **Worker integration**: None required; CF Access blocks unauthenticated requests at the edge

---

## Configuration Surface

All runtime configuration is externalised — no magic values in source code:

| Config Item | Source | Used By |
|---|---|---|
| `DB` | wrangler.toml D1 binding | query.ts, command.ts |
| `RATE_LIMITER` | wrangler.toml rate limit binding | SecurityMiddleware |
| `ALLOWED_ORIGIN` | wrangler.toml `[vars]` | SecurityMiddleware (CORS) |
| `ENVIRONMENT` | wrangler.toml `[vars]` | Logger (controls debug output) |
| CSP public page | Constant in security.ts | SecurityMiddleware |
| CSP admin page | Constant in security.ts | SecurityMiddleware |
| Rate limit (20/hr) | Constant in wrangler.toml | CF Rate Limiter binding |
