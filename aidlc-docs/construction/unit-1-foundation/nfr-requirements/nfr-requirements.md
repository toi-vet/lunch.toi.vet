# NFR Requirements — Unit 1: Foundation

## Performance
- **Worker cold start**: CF Workers use V8 isolates — cold start < 5ms; no JVM/container startup penalty
- **Middleware overhead**: SecurityMiddleware and ErrorMiddleware add negligible latency (synchronous header manipulation only)
- **Rate limiter**: CF Workers Rate Limiter binding — platform-managed, sub-millisecond check
- **Logger**: Synchronous `console.log` — no async I/O; logs drained by CF after response

## Availability
- **Runtime SLA**: Cloudflare Workers platform provides 99.9%+ uptime; no custom HA configuration required
- **D1 availability**: Cloudflare D1 is globally replicated; reads served from regional replicas
- **No SPOF in Foundation**: Middleware and Logger are stateless; no external service calls in the Foundation layer itself
- **Graceful degradation**: ErrorMiddleware ensures a response is always returned, even on unhandled panics

## Scalability
- **Automatic scaling**: CF Workers scale to zero and to thousands of concurrent requests with no configuration
- **Rate limiter ceiling**: 20 requests/IP/hour is well above normal admin usage while guarding against abuse
- **Target load**: ~100 internal users — orders of magnitude below CF Workers capacity

## Security
All applicable SECURITY baseline rules enforced in this unit:

| Rule | Status | Implementation |
|---|---|---|
| SECURITY-03 | **Required** | Structured JSON logger with correlation ID; no PII/secrets in output |
| SECURITY-04 | **Required** | SecurityMiddleware sets all 5 mandatory headers + X-Request-Id on every response |
| SECURITY-08 | **Required** | CORS restricted to `ALLOWED_ORIGIN` env var; no wildcard origins |
| SECURITY-09 | **Required** | ErrorMiddleware returns generic messages; no stack traces in response body |
| SECURITY-10 | **Required** | `package-lock.json` committed; `npm audit` step in CI pipeline |
| SECURITY-11 | **Required** | CF Workers Rate Limiter binding on `POST /api/admin/menu`; 20/hour/IP |
| SECURITY-13 | **Required** | Tesseract.js `<script>` tag on admin.html MUST include `integrity` SRI hash |
| SECURITY-15 | **Required** | ErrorMiddleware catches all errors; fail-closed; resources always released |
| SECURITY-01 | N/A | No custom storage — CF D1 handles encryption at rest natively |
| SECURITY-02 | N/A | No custom load balancers — CF handles all network intermediaries |
| SECURITY-06 | N/A | No IAM policies — CF Access and D1 bindings are platform-managed |
| SECURITY-07 | N/A | No VPC/security groups — CF network is platform-managed |
| SECURITY-12 | N/A | No password-based auth — CF Access handles authentication externally |
| SECURITY-14 | Partial | CF Workers Logs provides log retention; alerting configured in CF dashboard |

## Reliability
- **Error handling**: All unhandled exceptions caught by ErrorMiddleware — application never returns an empty or malformed response
- **Correlation tracing**: Every request has a UUID v4 ID carried through all log lines — enables full request reconstruction from logs
- **Log retention**: Cloudflare Workers Logs retains logs per CF account settings; minimum 90 days configured in CF dashboard (SECURITY-14)
- **Fail-closed**: On any middleware error, a `500` with generic body is returned — no partial or unsafe state exposed

## Maintainability
- **TypeScript strict mode** (`"strict": true` in tsconfig.json) — catches null safety, implicit any, and type mismatches at compile time
- **Biome** for linting and formatting — single config file, enforced in CI (`biome ci`)
- **Vitest** with `@cloudflare/vitest-pool-workers` — tests run in a real Workers runtime, not a Node.js shim
- **Test coverage target**: SecurityMiddleware and Logger must have unit test coverage; ErrorMiddleware must have integration test coverage
- **No magic values**: all configuration (rate limits, allowed origins, CSP domains) from environment variables or constants — never hardcoded in logic

## CI/CD
- **Trigger**: Tagged releases only (e.g. `v1.0.0`) — gives explicit control over production deployments
- **Pipeline steps** (in order):
  1. `npm ci` — reproducible install from lock file
  2. `biome ci` — lint and format check (fails on violation)
  3. `npm audit --audit-level=high` — dependency vulnerability scan (SECURITY-10)
  4. `vitest run` — all tests must pass
  5. `wrangler deploy` — deploy to Cloudflare (only on tag trigger)
- **Branch protection**: `main` branch requires passing CI before merge
