# NFR Design Patterns — Unit 2: GetMenu

## Performance Patterns

### Edge Caching
The `GET /api/menu` response is cacheable at the Cloudflare edge. Setting `Cache-Control: public, s-maxage=3600` instructs CF to serve cached responses for 1 hour, eliminating D1 round-trips for nearly all requests from ~100 users.

```
Request
  └── CF Edge cache hit?
        YES → return cached response (< 10ms)
        NO  → Worker executes → D1 query → response + cache stored at edge
```

- `public` — response may be cached by shared caches (CF edge)
- `s-maxage=3600` — 1-hour TTL at CF edge
- `max-age=0` — browsers do not cache (always fetched from edge, which is fast enough)
- No `Vary: Cookie` — this is a fully public response with no personalisation

### Pure Function Isolation
`getWeekId()` and `getWeekWindow()` are pure functions with no I/O, no side effects, and deterministic output. This pattern enables:
- Easy unit testing with simple date inputs
- Safe inlining into the route handler with no test doubles required
- Zero risk of shared state between concurrent requests

```
getWeekWindow(now: Date) → { currentWeekId, upcomingWeekId }
  └── getWeekId(referenceDate)   [pure — ISO week arithmetic]
  └── getWeekId(referenceDate + 7 days)
```

### Single Round-Trip Query
Both week menus are fetched in a single `WHERE week_id IN (?, ?)` query rather than two separate queries. This halves D1 latency on cache misses and avoids any N+1 query risk regardless of how many days/items exist.

---

## Security Patterns

### Read-Only Query Isolation
`query.ts` contains exclusively `SELECT` statements. The D1 binding (`env.DB`) used by Unit 2 is the same binding used by Unit 3, but `query.ts` never calls `prepare()` with any mutation verb. This is a code-level least-privilege enforcement: even if route.ts were compromised, the `getWeekMenus` function cannot mutate data.

```
GET /api/menu
  └── getWeekMenus(db, weekIds)    [SELECT only]
        └── db.prepare('SELECT ... FROM menu_items ...').bind(id1, id2).all()
              └── Parameterized — no string interpolation (SECURITY-05)
```

---

## Resilience Patterns

### Graceful Degradation (Frontend)
The public page handles three exclusive failure modes without crashing or rendering a broken UI:

```
fetch('/api/menu')
  ├── Network error / non-OK response → show #error-state (Dutch message)
  ├── currentWeek === null            → show #empty-state (Dutch message)
  └── Success                        → show #menu-content
```

Each state is a pre-existing hidden `<div>` that is revealed — no dynamic DOM creation needed for error/empty paths. This ensures the page is always in a defined, user-readable state.

### Progressive Loading
The page renders a visible loading indicator immediately on load (before the fetch resolves). This prevents the appearance of a blank page and gives users feedback that content is incoming.

```
DOMContentLoaded
  └── showState('loading')  ← visible immediately
  └── fetch('/api/menu')
        └── resolve → showState('content') or 'empty' or 'error'
```
