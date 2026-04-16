# Code Summary — Unit 1: Foundation

## Files Created

### Project Root
| File | Purpose |
|---|---|
| `package.json` | pnpm manifest — `packageManager` field pinned to `pnpm@10.7.0`, exact dependency versions (SECURITY-10), dev/test/lint/deploy scripts |
| `tsconfig.json` | TypeScript strict mode, ES2022, `@cloudflare/workers-types`, bundler module resolution |
| `biome.json` | Single linter+formatter config (replaces ESLint+Prettier), `noExplicitAny`, `noConsole` as warn |
| `.gitignore` | Ignores `node_modules/`, `.wrangler/`, `dist/` |
| `wrangler.toml` | CF Worker config — D1 binding, Rate Limiter binding, Assets, custom domain, env vars |
| `vitest.config.ts` | `@cloudflare/vitest-pool-workers` config — tests run in real V8 isolate |
| `.github/workflows/deploy.yml` | CI (biome, audit, vitest) on push to main; deploy on `v*` tags via `wrangler-action` |

### Source — Worker
| File | Purpose |
|---|---|
| `src/worker/index.ts` | `createApp(env)` — wires error + security middleware, route stubs for Unit 2+3 |
| `src/worker/shared/types.ts` | `Env`, `WeekMenu`, `DayMenu`, `MenuItem`, `DayOfWeek`, `DAY_ORDER`, `ParseResult`, `ParseError` |
| `src/worker/shared/lib/logger.ts` | `createLogger(correlationId)` — structured JSON output, per-request construction |
| `src/worker/shared/lib/logger.test.ts` | 5 tests: JSON shape, correlationId propagation, log level, no PII, timestamp format |
| `src/worker/shared/middleware/error.ts` | Outermost middleware — catches all throws, returns generic `500` with `requestId` |
| `src/worker/shared/middleware/error.test.ts` | 4 tests: passthrough, 500 on throw, no stack leak, requestId in body |
| `src/worker/shared/middleware/security.ts` | Rate limit (admin upload only), CORS preflight, 5 security headers, dual CSP |
| `src/worker/shared/middleware/security.test.ts` | 8 tests: all 5 headers, public vs admin CSP, X-Request-Id, CORS reject/accept, rate limit 429 |
| `src/worker/shared/db/schema.sql` | D1 schema — `weeks` + `menu_items` tables, CHECK constraints, CASCADE, index |

### Source — Frontend
| File | Purpose |
|---|---|
| `src/frontend/.gitkeep` | Placeholder — populated by Unit 2 (Public Display) |

## Key Decisions

| Decision | Rationale |
|---|---|
| Error middleware outermost | Guarantees no unhandled error escapes to CF runtime |
| Security headers in response phase | Headers present on ALL responses including errors and stubs |
| Rate limit before body parsing | Fail-fast; prevents large upload bodies consuming Worker CPU on blocked requests |
| Per-request logger construction | Prevents correlationId leakage between concurrent requests in the same isolate |
| `crypto.randomUUID()` for correlationId | Native CF Workers API; no external dependency |
| Route stubs returning 501 | Allows Unit 1 to be tested and deployed without Unit 2/3 code |
| Exact dependency versions | SECURITY-10 compliance — `package-lock.json` is the source of truth |

## Test Coverage Notes

| File | Tests | Coverage Areas |
|---|---|---|
| `logger.test.ts` | 5 | JSON shape, correlationId, log level, PII exclusion, timestamp |
| `error.test.ts` | 4 | Passthrough, 500 response, no stack trace leak, requestId field |
| `security.test.ts` | 8 | All 5 headers, public/admin CSP switch, X-Request-Id, CORS reject/accept, rate limit 429 |

**Total tests**: 17
