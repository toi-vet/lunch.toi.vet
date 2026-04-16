# NFR Requirements — Unit 2: GetMenu

## Performance (NFR-02)

| Requirement | Target | Implementation |
|---|---|---|
| Page load time | < 2s on standard connection | CF edge serves static assets; API cached at edge (1hr) |
| API response time | < 100ms at CF edge (cache hit) | `Cache-Control: public, s-maxage=3600` |
| API response time | < 500ms (cache miss, D1 query) | Single batch query for both weeks; no N+1 queries |
| Concurrent users | ~100 internal users | CF Workers scale automatically; no provisioning needed |
| Asset size | CSS < 10KB, JS < 15KB | Vanilla JS/CSS, no bundler, no framework |

**Caching strategy**: The `GET /api/menu` response is cached at the Cloudflare edge for 1 hour (`s-maxage=3600`). On cache miss, a single parameterized D1 query fetches both weeks. For ~100 users, even without caching, D1 can handle the load — caching is a performance optimisation, not a scalability requirement.

---

## Security (NFR-03 — applicable rules for Unit 2)

| Rule | Requirement | Implementation |
|---|---|---|
| SECURITY-05 | Parameterized D1 queries — no string interpolation | `db.prepare('... WHERE week_id IN (?, ?)').bind(id1, id2)` |
| SECURITY-06 | Least-privilege D1 binding — read-only for public route | `query.ts` uses only `SELECT`; no `INSERT/UPDATE/DELETE` |
| SECURITY-08 | Public endpoint explicitly unauthenticated | No `Authorization` header check; CF Access does NOT cover `/api/menu` |
| SECURITY-09 | No stack traces in error responses | Error handler (Unit 1) covers this — no additional handling needed |

---

## Accessibility (NFR-05)

WCAG 2.1 AA compliance is required for the public menu page. Key requirements:

| Criterion | Level | Implementation |
|---|---|---|
| 1.1.1 Non-text Content | A | Vegetarian emoji wrapped in `<span role="img" aria-label="vegetarisch">` |
| 1.3.1 Info and Relationships | A | Semantic HTML: `<header>`, `<main>`, `<section>`, `<article>`, `<h1>`–`<h3>`, `<ul>`, `<li>` |
| 1.4.3 Contrast (Minimum) | AA | Text `#1a1a1a` on `#ffffff` — contrast ratio ≥ 7:1 (exceeds AA) |
| 2.4.2 Page Titled | A | `<title>Lunch Menu</title>` |
| 2.4.6 Headings and Labels | AA | Descriptive headings at each level |
| 3.1.1 Language of Page | A | `<html lang="nl">` |
| 4.1.2 Name, Role, Value | A | `aria-labelledby` on week sections; `role="alert"` on error state; `aria-live="polite"` on loading state |

---

## Maintainability / Testability (NFR-04)

| Concern | Requirement | Implementation |
|---|---|---|
| Unit testability | `getWeekId()` and `getWeekWindow()` are pure functions | No side effects, deterministic output — easy to test |
| Query isolation | `getWeekMenus()` only accepts a `D1Database` binding | Mockable in tests via Hono's `app.request()` env injection |
| Frontend testability | No unit tests for vanilla JS frontend | Manual browser testing sufficient for a read-only display page at this scale |

---

## Availability

Unit 2 inherits Cloudflare's global availability guarantees. No additional failover or redundancy design is needed beyond what CF provides. The public menu page degrades gracefully: a fetch error shows a Dutch error message rather than a broken page.
