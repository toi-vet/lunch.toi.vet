# Tech Stack Decisions — Unit 2: GetMenu

All runtime and toolchain decisions are **inherited from Unit 1**. This document records Unit 2-specific decisions only.

## Inherited from Unit 1 (no change)

| Concern | Decision |
|---|---|
| Runtime | Cloudflare Workers (TypeScript) |
| HTTP framework | Hono |
| Database | Cloudflare D1 |
| Language | TypeScript strict mode |
| Toolchain | pnpm, Biome, Vitest, Wrangler |

---

## Unit 2-Specific Decisions

| Concern | Decision | Rationale |
|---|---|---|
| Frontend framework | **Vanilla HTML/CSS/JS** | Confirmed in Application Design (Q3: A). No bundler, no framework — simplest option for a read-only display page with ~100 users |
| JS module format | **ES module** (`type="module"`) | Native browser support; no build step needed; avoids global scope pollution |
| CSS approach | **Plain CSS** (no preprocessor) | Single small file < 10KB; preprocessor adds tooling complexity with no benefit at this scale |
| D1 query pattern | **Single batch SELECT with IN (?, ?)** | Fetches both weeks in one round-trip; no N+1 problem |
| D1 binding access | **Read-only SELECT only** | `query.ts` never calls INSERT/UPDATE/DELETE — least-privilege per SECURITY-06 |
| Caching | **`Cache-Control: public, s-maxage=3600`** | 1-hour edge cache; agreed in functional design (Q3: A) |
| Price locale | **`price.toFixed(2)` with `€` prefix** | `€1.70` format (dot separator) — agreed in functional design (Q4: B) |
| Vegetarian indicator | **🌿 emoji with `aria-label`** | No external image assets; WCAG compliant with `role="img"` + `aria-label="vegetarisch"` |
| Testing scope | **Unit tests for `getWeekId` and `getWeekWindow` only** | Pure functions, easy to test. `getWeekMenus` integration-tested in Unit 3 build-and-test phase |
