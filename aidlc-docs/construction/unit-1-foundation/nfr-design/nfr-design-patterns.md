# NFR Design Patterns — Unit 1: Foundation

## Security Patterns

### Chain of Responsibility (Middleware Pipeline)
Every request flows through an ordered chain of middleware before reaching a handler. Each link in the chain has a single responsibility and can short-circuit the chain by returning early.

```
Request
  └── ErrorMiddleware      [catches all errors — outermost]
        └── SecurityMiddleware  [rate limit + headers]
              └── Route Handler  [feature slice]
```

- **ErrorMiddleware** is outermost: it wraps everything so no error can escape to the CF runtime unhandled
- **SecurityMiddleware** runs on every request — rate limiting before body parsing (fail-fast)
- Order is fixed and explicit in `createApp()` — no implicit ordering

### Defense in Depth
No single control is the sole line of defense (SECURITY-11). Multiple independent layers protect admin endpoints:

```
Layer 1: Cloudflare Access (edge)   — blocks unauthenticated HTTP requests entirely
Layer 2: CORS policy (Worker)       — rejects cross-origin preflight from unknown origins
Layer 3: Rate limiting (Worker)     — limits request frequency per IP
Layer 4: Input validation (handler) — rejects malformed request bodies
```

Each layer is independent; a failure or bypass of one does not compromise the others.

### Fail-Safe Defaults (SECURITY-15)
The system defaults to denial on any unexpected condition:
- Rate limit check: if the binding call fails → treat as rate-limited (deny, not allow)
- Error handler: if route throws → return `500` generic response (never propagate exception)
- CORS check: if `Origin` header absent or not in allowlist → reject preflight with `403`

### Security Header Injection
Security headers are applied as a response-phase middleware step — they are never the responsibility of individual route handlers. This guarantees headers are present on **every** response including error responses and static asset responses.

```
Handler returns Response
  └── SecurityMiddleware appends headers to Response
        └── Headers guaranteed regardless of which handler ran
```

---

## Observability Patterns

### Correlation ID Propagation
A UUID v4 is generated at request ingress and propagated through the entire request lifetime via Hono's context object (`c.set('correlationId', id)`). All log calls receive it implicitly through the per-request Logger instance.

```
Request in
  └── generate correlationId = crypto.randomUUID()
  └── c.set('correlationId', correlationId)
  └── logger = createLogger(correlationId)
  └── all middleware and handlers use logger
  └── response includes X-Request-Id: correlationId header
```

### Structured Logging
All log output is machine-parseable JSON. This enables CF Workers Logs (and any future log aggregation tool) to filter, search, and alert on specific fields without regex parsing.

```json
{
  "timestamp": "2026-04-01T12:00:00.000Z",
  "correlationId": "550e8400-e29b-41d4-a716-446655440000",
  "level": "info",
  "message": "Request received",
  "method": "GET",
  "path": "/api/menu"
}
```

---

## Resilience Patterns

### Bulkhead
Rate limiting on `POST /api/admin/menu` isolates admin upload traffic from impacting public read traffic. A burst of admin requests (or an attack) is absorbed by the rate limiter and cannot degrade `GET /api/menu` response times.

### Fail-Fast on Rate Limit
Rate limit check occurs before any request body is read or parsed. This minimises compute wasted on requests that will be rejected, and prevents large body uploads from consuming Worker CPU time unnecessarily.

---

## Performance Patterns

### Stateless Middleware
Both SecurityMiddleware and ErrorMiddleware are pure functions of the request/response — they hold no instance state between requests. This is required for CF Workers (each request may run in a fresh isolate) and enables safe concurrent execution.

### Per-Request Logger Construction
The Logger is constructed per-request (not at module load time) because it is bound to a specific `correlationId`. Module-level singletons are avoided to prevent correlation ID leakage between concurrent requests in the same isolate.
