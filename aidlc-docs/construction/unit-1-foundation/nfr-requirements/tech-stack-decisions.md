# Tech Stack Decisions — Unit 1: Foundation

## Runtime & Hosting
| Concern | Decision | Rationale |
|---|---|---|
| Compute | Cloudflare Workers | User requirement; edge-native, zero cold start penalty, global distribution |
| Database | Cloudflare D1 | User requirement; SQLite, CF-native, full history retention |
| Auth (admin) | Cloudflare Access | Decided in Application Design; no auth code in Worker |
| Static assets | Cloudflare Workers Assets | CF-native way to serve frontend files from same Worker |
| Rate limiting | CF Workers Rate Limiter binding | Platform-native; no KV/D1 overhead for counting |

## Language & Framework
| Concern | Decision | Rationale |
|---|---|---|
| Language | TypeScript (strict mode) | Type safety across all slices; CF Workers has first-class TS support via Wrangler |
| HTTP framework | Hono | Decided in Application Design; TypeScript-first, CF Workers optimised, excellent middleware |
| tsconfig target | `ES2022` | Supported natively in V8 isolates; enables modern syntax without transpilation overhead |

## Toolchain
| Concern | Decision | Rationale |
|---|---|---|
| Package manager | pnpm | Faster installs, strict dependency isolation; `pnpm-lock.yaml` satisfies SECURITY-10 lock file requirement |
| Linter + formatter | Biome | Single tool (replaces ESLint + Prettier); fast, minimal config, enforced via `biome ci` in CI |
| Test runner | Vitest + `@cloudflare/vitest-pool-workers` | CF Workers native test environment; tests run in actual V8 isolate with real D1/binding support |
| CI/CD platform | GitHub Actions | Already present in `.github/`; integrates with `wrangler` via `cloudflare/wrangler-action` |
| Deployment trigger | Tagged releases | Explicit control over production; `v*` tag pattern triggers deploy step |

## Dependency Versions (pinned)
All dependencies use exact versions in `package.json` (no `^` or `~` ranges) to satisfy SECURITY-10.

| Package | Purpose |
|---|---|
| `hono` | HTTP framework |
| `wrangler` | CF Workers CLI (dev, deploy, D1 migrations) |
| `@cloudflare/workers-types` | TypeScript types for CF Workers globals |
| `vitest` | Test runner |
| `@cloudflare/vitest-pool-workers` | CF Workers Vitest environment |
| `@biomejs/biome` | Linting and formatting |

## Environment Variables (via `wrangler.toml` / secrets)
| Variable | Type | Purpose |
|---|---|---|
| `DB` | D1 binding | Database access |
| `RATE_LIMITER` | Rate Limiter binding | Admin upload rate limiting |
| `ALLOWED_ORIGIN` | Plain var | CORS allowed origin (e.g. `https://lunch.toi.vet`) |
| `ENVIRONMENT` | Plain var | `"production"` or `"development"` |

Secrets (set via `wrangler secret put`, never in `wrangler.toml`): none required for Foundation unit — CF Access handles admin auth externally.
